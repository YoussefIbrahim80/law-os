// POST /api/ai/contract-review/document
//
// Returns a short-lived signed URL to a stored contract file so the browser can download + re-extract
// its text (for reviewing a library document that has no prior review). AUTHORIZATION is the RLS read:
// we look the document up through the caller's RLS client, so a document from another tenant simply
// isn't found (404). Only after that check does the SERVICE-ROLE client sign the object URL.

import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { log } from "@/lib/log";
import { recordAudit } from "@/lib/ai/usage";

export const runtime = "nodejs";
export const maxDuration = 30;

const BUCKET = "contracts";
const SIGNED_URL_TTL = 120; // seconds

export async function POST(request: NextRequest) {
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
    log.error("document_load_failed", { code: error.code });
    return Response.json({ error: "Could not load the document.", code: "load_failed" }, { status: 502 });
  }
  if (!doc) {
    return Response.json({ error: "Document not found.", code: "not_found" }, { status: 404 });
  }
  const storagePath = (doc as { storage_path: string }).storage_path ?? "";
  if (!storagePath.startsWith(`${BUCKET}/`)) {
    // Legacy/seeded documents point at files that were never uploaded to Storage.
    return Response.json({ error: "This document has no downloadable file.", code: "no_file" }, { status: 404 });
  }
  const objectKey = storagePath.slice(BUCKET.length + 1);

  // Bind the signed object to the caller's OWN tenant. The RLS read above proves this documents ROW
  // belongs to the caller, but objectKey is derived from a caller-controllable storage_path — without
  // this check a user could plant a row in their own tenant whose storage_path points at ANOTHER
  // tenant's object and have the service-role client (which bypasses RLS + Storage policies) sign a URL
  // for it. RLS guarantees doc.tenant_id is the caller's tenant, so requiring the object to sit under
  // that tenant prefix (contracts/<tenant_id>/…, exactly how upload/route.ts writes it) closes the gap.
  const rowTenantId = (doc as { tenant_id: string | null }).tenant_id;
  if (!rowTenantId || objectKey.split("/")[0] !== rowTenantId) {
    return Response.json({ error: "Document not found.", code: "not_found" }, { status: 404 });
  }

  let service;
  try {
    service = createServiceClient();
  } catch (e) {
    log.error("document_service_init_failed", { err: e instanceof Error ? e.message : String(e) });
    return Response.json({ error: "Storage is not configured.", code: "storage_unconfigured" }, { status: 500 });
  }

  const { data: signed, error: signErr } = await service.storage.from(BUCKET).createSignedUrl(objectKey, SIGNED_URL_TTL);
  if (signErr || !signed?.signedUrl) {
    log.error("document_sign_failed", { code: signErr?.message });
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
