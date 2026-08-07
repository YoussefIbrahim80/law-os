// POST /api/ai/contract-review/delete  — erase a stored contract review (right-to-erasure / matter purge).
//
// Removes the contract_reviews row (which CASCADEs its clause_embeddings vectors), and — when the review's
// uploaded file is no longer referenced by any other review — also removes the Storage object + documents
// row, since Postgres FKs cannot reach Supabase Storage. RLS scopes every read/write to the caller's
// tenant; the service-role client is used ONLY for the Storage object + documents delete, and only after
// an RLS read confirms the document belongs to the caller's tenant AND its stored path validates as a
// complete §8 object key sitting in that same tenant's folder (@/lib/storage-key — a prefix check is not
// enough, and the module explains why at length).

import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { log, newRequestId } from "@/lib/log";
import { recordAudit } from "@/lib/ai/usage";
import { CONTRACTS_BUCKET, parseContractObjectKey } from "@/lib/storage-key";

export const runtime = "nodejs";
const BUCKET = CONTRACTS_BUCKET;

export async function POST(request: NextRequest) {
  const rid = newRequestId();
  const body = (await request.json().catch(() => null)) as { reviewId?: unknown } | null;
  const reviewId = typeof body?.reviewId === "string" && body.reviewId ? body.reviewId : "";
  if (!reviewId) {
    return Response.json({ error: "No review specified.", code: "missing_input" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  // RLS-scoped load: a review outside the caller's tenant simply isn't found (404), which is also the
  // authorization check for the delete below.
  const { data: rev, error: loadErr } = await supabase
    .from("contract_reviews")
    .select("id, document_id")
    .eq("id", reviewId)
    .maybeSingle();
  if (loadErr) {
    log.error("delete_review_load_failed", { rid, code: loadErr.code });
    return Response.json({ error: "Could not load the review.", code: "load_failed" }, { status: 502 });
  }
  if (!rev) {
    return Response.json({ error: "Review not found.", code: "not_found" }, { status: 404 });
  }
  const documentId = (rev as { document_id: string | null }).document_id;

  // Delete the review (RLS DELETE policy scopes to the tenant) — cascades clause_embeddings.
  const { error: delErr } = await supabase.from("contract_reviews").delete().eq("id", reviewId);
  if (delErr) {
    log.error("delete_review_failed", { rid, code: delErr.code });
    return Response.json({ error: "Could not delete the review.", code: "delete_failed" }, { status: 502 });
  }
  await recordAudit(supabase, "delete", reviewId, documentId);

  // If the review's uploaded file is no longer referenced by ANY review, erase it too (object + row).
  if (documentId) {
    const { count } = await supabase
      .from("contract_reviews")
      .select("id", { count: "exact", head: true })
      .eq("document_id", documentId);
    if ((count ?? 0) === 0) {
      const { data: doc } = await supabase
        .from("documents")
        .select("storage_path, tenant_id")
        .eq("id", documentId)
        .maybeSingle();
      // Only erase a §8-uploaded object that is genuinely ours to erase. The path is validated as a WHOLE
      // KEY (same rule as the download route, from the one shared module) rather than by its leading
      // segment: storage_path is writable by any tenant member through PostgREST, and the client doing the
      // removal is the service-role one, so a first-segment check saying "starts in your folder" was never
      // the same statement as "is your object" — `contracts/<caller>/../<victim>/<uuid>.pdf` satisfies the
      // former. `storage.remove()` puts its paths in the request BODY, so unlike the download route this
      // call is not traversable today, but the guard was wrong here too and the reason it is harmless is a
      // detail of the SDK we neither own nor control. A malformed or foreign path now simply fails the
      // match and we touch nothing, which is the safe direction: a review can be erased without us
      // deleting a file we could not identify.
      const row = doc as { storage_path?: string | null; tenant_id?: string | null } | null;
      const key = parseContractObjectKey(row?.storage_path, row?.tenant_id);
      // A missing row yields reason "empty" from the parse above, so `ok` already implies `doc` — there is
      // no separate null check to keep in step.
      if (key.ok) {
        try {
          const service = createServiceClient();
          const { error: rmErr } = await service.storage.from(BUCKET).remove([key.objectKey]);
          if (rmErr) log.error("delete_review_object_remove_failed", { rid, objectKey: key.objectKey, err: rmErr.message });
          const { error: docDelErr } = await supabase.from("documents").delete().eq("id", documentId);
          if (docDelErr) log.error("delete_review_document_row_failed", { rid, code: docDelErr.code });
        } catch (e) {
          log.error("delete_review_service_init_failed", { rid, err: e instanceof Error ? e.message : String(e) });
        }
      } else if (key.reason !== "empty" && key.reason !== "not_contracts") {
        // Not an error the caller can act on — the review itself is already deleted and the response is
        // still 200 — but a §8-shaped path that fails validation is either corruption or a planted row,
        // and ops should be able to see that it happened.
        log.warn("delete_review_storage_path_rejected", { rid, documentId, reason: key.reason });
      }
    }
  }

  return Response.json({ ok: true });
}
