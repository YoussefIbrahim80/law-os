// POST /api/ai/contract-review/document
//
// Returns a short-lived signed URL to a stored contract file so the browser can download + re-extract
// its text (for reviewing a library document that has no prior review). AUTHORIZATION is the RLS read:
// we look the document up through the caller's RLS client, so a document from another tenant simply
// isn't found (404). Only after that check does the SERVICE-ROLE client sign the object URL.
//
// The RLS read is only half of it, though, and the weaker half. It proves the ROW is the caller's; it
// says nothing about the object that row's storage_path points at, and that column is writable by any
// tenant member through PostgREST. So the path is separately validated as a whole key by
// @/lib/storage-key before the service-role client — which bypasses RLS and Storage policies both — is
// allowed to see it. See that module for what the old first-segment check let through.

import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { log, newRequestId } from "@/lib/log";
import { recordAudit } from "@/lib/ai/usage";
import { CONTRACTS_BUCKET, parseContractObjectKey } from "@/lib/storage-key";

export const runtime = "nodejs";
export const maxDuration = 30;

const BUCKET = CONTRACTS_BUCKET;
const SIGNED_URL_TTL = 120; // seconds

export async function POST(request: NextRequest) {
  const rid = newRequestId();
  const body = (await request.json().catch(() => null)) as { documentId?: unknown } | null;
  const documentId = typeof body?.documentId === "string" && body.documentId ? body.documentId : "";
  if (!documentId) {
    return Response.json({ error: "No document specified.", code: "missing_input" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  // RLS scopes this read to the caller's tenant — a foreign document just isn't found.
  const { data: doc, error } = await supabase
    .from("documents")
    .select("id, name, file_type, storage_path, tenant_id")
    .eq("id", documentId)
    .maybeSingle();
  if (error) {
    log.error("document_load_failed", { rid, code: error.code });
    return Response.json({ error: "Could not load the document.", code: "load_failed" }, { status: 502 });
  }
  if (!doc) {
    return Response.json({ error: "Document not found.", code: "not_found" }, { status: 404 });
  }
  // Validate the stored path as a WHOLE KEY before it goes anywhere near Storage. storage_path is
  // attacker-writable (RLS on `documents` constrains tenant_id, not this column), and the client below is
  // the SERVICE-ROLE one, which bypasses RLS and Storage policies alike — so this string, and nothing
  // else, decides which object gets signed.
  //
  // The previous guard here compared only the FIRST SEGMENT to the row's tenant and claimed that pinned
  // the object inside the caller's folder. It did not. @supabase/storage-js interpolates the key raw into
  // `${url}/object/sign/contracts/${key}`, and the WHATWG URL parser collapses dot segments before the
  // request leaves the process, so `contracts/<caller>/../<victim>/<uuid>.pdf` started in the right
  // folder, passed, and then resolved to the victim's object — or, with one more `..`, out of the bucket
  // entirely. parseContractObjectKey instead matches the entire path against the exact three-segment
  // shape upload/route.ts writes and then compares the tenant segment for equality, so the segment count
  // is pinned and a traversal has nowhere to live. Migration 00035's CHECK enforces the same shape in the
  // database, so a regression here is still not exploitable.
  const rowTenantId = (doc as { tenant_id: string | null }).tenant_id;
  const key = parseContractObjectKey((doc as { storage_path: string | null }).storage_path, rowTenantId);
  if (!key.ok) {
    // Legacy/seeded documents point at files that were never uploaded to Storage — a real, expected state
    // worth naming for the user. A path that CLAIMS to be a §8 upload but is malformed or foreign is a
    // different thing: it is either corruption or an attempt, and it gets the same opaque 404 as a
    // document from another tenant so a prober learns nothing from the difference.
    if (key.reason === "empty" || key.reason === "not_contracts") {
      return Response.json({ error: "This document has no downloadable file.", code: "no_file" }, { status: 404 });
    }
    log.warn("document_storage_path_rejected", { rid, documentId, reason: key.reason });
    return Response.json({ error: "Document not found.", code: "not_found" }, { status: 404 });
  }
  const objectKey = key.objectKey;

  let service;
  try {
    service = createServiceClient();
  } catch (e) {
    log.error("document_service_init_failed", { rid, err: e instanceof Error ? e.message : String(e) });
    return Response.json({ error: "Storage is not configured.", code: "storage_unconfigured" }, { status: 500 });
  }

  const { data: signed, error: signErr } = await service.storage.from(BUCKET).createSignedUrl(objectKey, SIGNED_URL_TTL);
  if (signErr || !signed?.signedUrl) {
    log.error("document_sign_failed", { rid, code: signErr?.message });
    return Response.json({ error: "Could not prepare the download.", code: "sign_failed" }, { status: 502 });
  }

  // Audit the signed-URL issuance — access to privileged client material.
  await recordAudit(supabase, "download", null, documentId);

  return Response.json({
    url: signed.signedUrl,
    name: (doc as { name: string }).name,
    fileType: (doc as { file_type: string }).file_type,
  });
}

// DELETE /api/ai/contract-review/document — erase a stored contract FILE that never became a review (or
// whose review is already gone). PDPL right-to-erasure for an orphaned upload: the review-delete path
// only reaches files via a reviewId, so a failed-review upload would otherwise be unreachable in-product.
// Authorization + the whole-key validation mirror POST; a document still referenced by a review is
// refused (erase it via the review so the two stay consistent).
export async function DELETE(request: NextRequest) {
  const rid = newRequestId();
  const body = (await request.json().catch(() => null)) as { documentId?: unknown } | null;
  const documentId = typeof body?.documentId === "string" && body.documentId ? body.documentId : "";
  if (!documentId) {
    return Response.json({ error: "No document specified.", code: "missing_input" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  const { data: doc, error } = await supabase
    .from("documents")
    .select("id, storage_path, tenant_id")
    .eq("id", documentId)
    .maybeSingle();
  if (error) {
    log.error("document_delete_load_failed", { rid, code: error.code });
    return Response.json({ error: "Could not load the document.", code: "load_failed" }, { status: 502 });
  }
  if (!doc) {
    return Response.json({ error: "Document not found.", code: "not_found" }, { status: 404 });
  }

  // Refuse if a review still points at this document — deleting the file under a live review would leave a
  // dangling reference. The review-delete path handles that case (and unreferences the doc first).
  const { count: refCount, error: refErr } = await supabase
    .from("contract_reviews")
    .select("id", { head: true, count: "exact" })
    .eq("document_id", documentId);
  if (refErr) {
    log.error("document_delete_ref_check_failed", { rid, code: refErr.code });
    return Response.json({ error: "Could not delete the document.", code: "delete_failed" }, { status: 502 });
  }
  if ((refCount ?? 0) > 0) {
    return Response.json(
      { error: "This document is used by a saved review. Delete the review instead.", code: "document_in_use" },
      { status: 409 }
    );
  }

  const rowTenantId = (doc as { tenant_id: string | null }).tenant_id;
  const key = parseContractObjectKey((doc as { storage_path: string | null }).storage_path, rowTenantId);

  // Remove the Storage object first, through the SAME whole-key validation as POST. `storage.remove()`
  // sends its paths in the JSON BODY rather than the URL, so the dot-segment collapse that makes the
  // download path exploitable does not apply here TODAY and this call is not currently traversable. The
  // guard was still wrong in exactly the same way, and "not exploitable because of how the SDK happens to
  // frame this one request" is not a property this route controls or can keep — a switch to a
  // URL-carrying endpoint, or an SDK that starts encoding paths differently, would turn a delete into a
  // cross-tenant erasure with no warning. One rule, enforced identically on every path that reaches
  // Storage.
  if (key.ok) {
    try {
      const service = createServiceClient();
      const { error: rmErr } = await service.storage.from(BUCKET).remove([key.objectKey]);
      if (rmErr) log.warn("document_object_remove_failed", { rid, msg: rmErr.message });
    } catch (e) {
      log.error("document_delete_service_init_failed", { rid, err: e instanceof Error ? e.message : String(e) });
      return Response.json({ error: "Storage is not configured.", code: "storage_unconfigured" }, { status: 500 });
    }
  } else if (key.reason !== "empty" && key.reason !== "not_contracts") {
    // A legacy/seeded row (no object of ours to remove) falls through to the row delete, exactly as
    // before — erasure of the record must still work for it. A path that claims to be a §8 upload but is
    // malformed or foreign is refused outright instead: we will not delete a row whose file we could not
    // safely identify, because that would strand the object with nothing left pointing at it.
    log.warn("document_storage_path_rejected", { rid, documentId, reason: key.reason });
    return Response.json({ error: "Document not found.", code: "not_found" }, { status: 404 });
  }

  // Delete the DB row through the RLS client (tenant-scoped) so we can never remove another tenant's row.
  const { error: delErr } = await supabase.from("documents").delete().eq("id", documentId);
  if (delErr) {
    log.error("document_row_delete_failed", { rid, code: delErr.code });
    return Response.json({ error: "Could not delete the document.", code: "delete_failed" }, { status: 502 });
  }

  await recordAudit(supabase, "delete", null, documentId);
  return Response.json({ ok: true });
}
