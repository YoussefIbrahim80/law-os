// POST /api/ai/contract-review/upload  (multipart/form-data)
//
// Server-mediated upload for the real Documents Library. The browser sends the raw PDF/DOCX file; this
// route stores it in a PRIVATE Supabase Storage bucket and records a `documents` row. Access is
// mediated by the server on purpose so we need ZERO storage-object RLS policies: the file lives under
// a tenant-prefixed path and is only ever reachable through the download route, which re-checks the
// caller can see the documents row (RLS) before signing a URL.
//
// That arrangement puts the whole weight of tenant separation on the SHAPE of the key, since nothing in
// Storage itself is enforcing anything — which is why the key is minted (below) and validated (in the
// read routes) by the single shared rule in @/lib/storage-key, and why the database carries the same
// rule as a CHECK constraint. A key here is an opaque identifier, never a path to be walked.
//
// The SERVICE-ROLE client (bypasses RLS) writes the object + the row, so tenant_id and uploaded_by are
// stamped EXPLICITLY from the authenticated caller (the set_tenant_id trigger can't fire without an
// auth.uid()). The caller's own tenant is resolved via the RLS client's get_user_tenant_id() RPC.

import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { log, newRequestId } from "@/lib/log";
import { buildContractStoragePath, contractStoragePath, CONTRACTS_BUCKET } from "@/lib/storage-key";

export const runtime = "nodejs";
export const maxDuration = 60;

const BUCKET = CONTRACTS_BUCKET;
const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const EXT_CONTENT_TYPE: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

// Ensure the private bucket exists (once per server process). Idempotent.
let bucketReady = false;
async function ensureBucket(service: ReturnType<typeof createServiceClient>) {
  if (bucketReady) return;
  const { data } = await service.storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await service.storage.createBucket(BUCKET, {
      public: false,
      fileSizeLimit: MAX_FILE_BYTES,
    });
    if (error && !/exist/i.test(error.message)) throw error;
  }
  bucketReady = true;
}

export async function POST(request: NextRequest) {
  const rid = newRequestId();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  // AI opt-out BEFORE any work: an AI-disabled tenant can't use this feature at all, and this needs no
  // file. (The rate-limit gate is applied AFTER file validation below so a malformed/oversized request
  // can't burn a token.) This still moves the trust boundary server-side — a client uploads before the
  // review route's own gates, and this also covers a client calling the upload route directly.
  const { data: tenantRow, error: aiEnabledErr } = await supabase.from("tenants").select("ai_enabled").maybeSingle();
  if (aiEnabledErr) {
    // Fail CLOSED on a real read error (can't confirm the firm's AI consent); open only pre-migration.
    const columnMissing = aiEnabledErr.code === "42703" || aiEnabledErr.code === "PGRST204" || aiEnabledErr.code === "PGRST202";
    if (!columnMissing) {
      log.error("upload_ai_enabled_check_failed", { rid, code: aiEnabledErr.code });
      return Response.json(
        { error: "AI is temporarily unavailable. Please try again shortly.", code: "consent_unavailable" },
        { status: 503, headers: { "Retry-After": "15" } }
      );
    }
  } else if (tenantRow && (tenantRow as { ai_enabled?: boolean }).ai_enabled === false) {
    return Response.json(
      { error: "AI features are disabled for your firm. Contact your administrator.", code: "ai_disabled" },
      { status: 403 }
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Invalid upload.", code: "bad_form" }, { status: 400 });
  }
  const file = form.get("file");
  const caseId = typeof form.get("caseId") === "string" && form.get("caseId") ? String(form.get("caseId")) : null;
  if (!(file instanceof File)) {
    return Response.json({ error: "No file provided.", code: "no_file" }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return Response.json({ error: "File is too large (max 15 MB).", code: "file_too_large" }, { status: 400 });
  }
  const name = file.name || "contract";
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (!EXT_CONTENT_TYPE[ext]) {
    return Response.json({ error: "Unsupported file type (PDF, DOCX only).", code: "bad_type" }, { status: 400 });
  }

  // Rate limit only a VALID upload (denial-of-wallet on Storage): checked AFTER file validation so a
  // malformed/oversized/bad-type request can't consume the per-minute contract_upload budget and 429 a
  // later legitimate upload. A DISTINCT p_action so a normal upload+review pair doesn't double-spend one
  // bucket. Fail CLOSED except the pre-migration codes (the route boots before 00005).
  const { data: rlData, error: rlErr } = await supabase.rpc("check_ai_rate_limit", { p_action: "contract_upload" });
  const rl = rlData as { allowed?: boolean; retry_after?: number } | null;
  if (rlErr) {
    const preMigration = rlErr.code === "42883" || rlErr.code === "42P01" || rlErr.code === "PGRST202";
    if (!preMigration) {
      log.error("upload_rate_limit_failed", { rid, code: rlErr.code });
      return Response.json(
        { error: "AI is temporarily unavailable. Please try again shortly.", code: "rate_limit_unavailable", retryAfter: 30 },
        { status: 503, headers: { "Retry-After": "30" } }
      );
    }
  } else if (rl && rl.allowed === false) {
    const retryAfter = typeof rl.retry_after === "number" ? rl.retry_after : 60;
    return Response.json(
      { error: "Rate limit exceeded. Please slow down.", code: "rate_limited", retryAfter },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  // Resolve the caller's tenant (SECURITY DEFINER RPC on the RLS client).
  const { data: tenantId, error: tenantErr } = await supabase.rpc("get_user_tenant_id");
  if (tenantErr || !tenantId || typeof tenantId !== "string") {
    log.error("upload_get_tenant_failed", { rid, code: tenantErr?.code });
    return Response.json({ error: "Could not resolve your firm.", code: "no_tenant" }, { status: 500 });
  }

  let service;
  try {
    service = createServiceClient();
  } catch (e) {
    log.error("upload_service_init_failed", { rid, err: e instanceof Error ? e.message : String(e) });
    return Response.json({ error: "Storage is not configured.", code: "storage_unconfigured" }, { status: 500 });
  }

  try {
    await ensureBucket(service);
  } catch (e) {
    log.error("upload_bucket_ensure_failed", { rid, err: e instanceof Error ? e.message : String(e) });
    return Response.json({ error: "Storage is unavailable.", code: "storage_unavailable" }, { status: 502 });
  }

  // Mint the key through the SAME module the download + delete routes validate with, and mint it there
  // rather than by string concatenation here. This route is the only writer of storage_path anywhere in
  // the product, so it is the one place where the writer's idea of a legal key and the readers' idea of
  // one could quietly drift apart — and a drift means rows this route happily creates that every reader
  // then refuses to serve, discovered by a user rather than by us. buildContractStoragePath composes the
  // key and runs it back through the readers' validator, so the disagreement fails here, at upload time.
  // Migration 00035's CHECK constraint holds the same shape at the database, which is what makes this a
  // consistency guarantee rather than a convention.
  const key = buildContractStoragePath(tenantId, ext);
  if (!key.ok) {
    // Unreachable in normal operation: ext is already restricted to the EXT_CONTENT_TYPE keys above and
    // tenantId came from get_user_tenant_id(), so the only way here is a tenant id that is not a canonical
    // UUID — which would mean something is wrong upstream, not with this request. Refuse rather than store
    // a path no reader will accept.
    log.error("upload_object_key_invalid", { rid, reason: key.reason });
    return Response.json({ error: "Could not store the file.", code: "upload_failed" }, { status: 502 });
  }
  const objectKey = key.objectKey;
  const storagePath = contractStoragePath(key);
  const bytes = await file.arrayBuffer();

  const { error: upErr } = await service.storage
    .from(BUCKET)
    .upload(objectKey, bytes, { contentType: EXT_CONTENT_TYPE[ext], upsert: false });
  if (upErr) {
    log.error("upload_storage_upload_failed", { rid, code: upErr.message });
    return Response.json({ error: "Could not store the file.", code: "upload_failed" }, { status: 502 });
  }

  // Drop a caseId that isn't the caller's own (this read is RLS-scoped to the tenant). The service-role
  // insert below bypasses RLS, so without this a client could attach the file to another tenant's case.
  let linkedCaseId = caseId;
  if (linkedCaseId) {
    const { data: c } = await supabase.from("cases").select("id").eq("id", linkedCaseId).maybeSingle();
    if (!c) linkedCaseId = null;
  }

  const { data: doc, error: docErr } = await service
    .from("documents")
    .insert({
      tenant_id: tenantId,
      case_id: linkedCaseId,
      name,
      file_type: ext,
      storage_path: storagePath,
      size_bytes: file.size,
      uploaded_by: user.id,
    })
    .select("id")
    .maybeSingle();

  if (docErr || !doc) {
    log.error("upload_documents_insert_failed", { rid, code: docErr?.code });
    // Roll back the orphaned object; log if the rollback ITSELF fails so the orphan is detectable in ops
    // (a rare double-fault leaves a file with no row — the only way it can happen after this route).
    const { error: rmErr } = await service.storage.from(BUCKET).remove([objectKey]);
    if (rmErr) log.error("upload_rollback_remove_failed", { rid, objectKey, err: rmErr.message });
    return Response.json({ error: "Could not record the document.", code: "record_failed" }, { status: 502 });
  }

  return Response.json({ documentId: (doc as { id: string }).id, name, storagePath });
}
