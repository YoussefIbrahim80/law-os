// POST /api/ai/email-to-case/delete   body: { extractionId }
//
// ERASE one stored extraction — the right-to-erasure / matter-purge path for §9.
//
// WHY THIS EXISTS AT ALL. ai_email_extractions.raw_email holds the VERBATIM correspondence: a client's own
// words, an opposing party's words, their addresses, their sender name. §8 was the first feature to persist
// a client's document and it shipped consent + audit + a delete route + a retention prune together, because
// the three are one story: a firm that can be asked "delete everything you hold about me" cannot answer with
// a consent checkbox. §9 persists the same class of material. It had the consent record and the audit trail
// and no way to delete anything — a compliance surface that is present at the front and hollow at the back.
// This is the back.
//
// WHAT IT DOES NOT TOUCH — deliberately, and load-bearing:
//   • The CASE the email was linked to. matched_case_id's ON DELETE SET NULL runs on the CASES side (delete a
//     case -> the extraction's link is nulled). Nothing cascades the other way, and no table has an FK to
//     ai_email_extractions at all (verified against the schema), so this DELETE reaches exactly one row.
//   • The TASKS that /apply already created on that case. They carry only source_feature/source_hash/
//     source_key — provenance strings, not a foreign key — so they survive by construction. That is the
//     intent, not an oversight: a task on a live case is a lawyer's work product and may already have been
//     reassigned, rescheduled or partly done. Erasing the email must not silently remove a deadline from a
//     matter. Deleting the task is a separate, deliberate act on /tasks.
//
// The row's DISAPPEARANCE is what erases the PII: raw_email and result live in the row, so one DELETE takes
// both. Nothing is soft-deleted — an "erasure" that keeps the text in a deleted_at column is not an erasure.
//
// ERROR CODES: missing_input(400) unauthenticated(401) not_found(404) delete_failed(502)

import { after } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { log, newRequestId } from "@/lib/log";
import { recordFeatureAudit } from "@/lib/ai/usage";

export const runtime = "nodejs";
export const maxDuration = 15;

export async function POST(request: NextRequest) {
  const rid = newRequestId();

  const body = (await request.json().catch(() => null)) as { extractionId?: unknown } | null;
  const extractionId =
    typeof body?.extractionId === "string" && body.extractionId ? body.extractionId : null;
  if (!extractionId) {
    return Response.json({ error: "No email specified.", code: "missing_input" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  // THE RLS READ IS THE AUTHORIZATION. The id comes from the client, so it is a claim, not a fact: another
  // tenant's extraction is simply invisible through this client and comes back empty, so it 404s exactly
  // like a row that never existed — which also means this endpoint cannot be used to probe whether an id
  // exists somewhere else. There is no separate "may I?" check to forget, because the read IS the check.
  const { data: row, error: loadErr } = await supabase
    .from("ai_email_extractions")
    .select("id")
    .eq("id", extractionId)
    .maybeSingle();
  if (loadErr) {
    log.error("delete_extraction_load_failed", { rid, code: loadErr.code });
    return Response.json(
      { error: "Could not delete the email.", code: "delete_failed" },
      { status: 502 }
    );
  }
  if (!row) {
    return Response.json({ error: "That extraction no longer exists.", code: "not_found" }, { status: 404 });
  }

  // .select() the deleted row back. A DELETE that RLS refuses is NOT an error in PostgREST — it matches zero
  // rows and returns 204, so an unchecked delete would answer "Deleted" while raw_email sat untouched in the
  // table. Erasure is the one operation that must never be reported optimistically, so we make the database
  // tell us what it actually removed. Zero rows here means someone else deleted it between the read and the
  // write (or a DELETE policy is missing) — either way this request erased nothing and must not claim it did.
  const { data: deleted, error: delErr } = await supabase
    .from("ai_email_extractions")
    .delete()
    .eq("id", extractionId)
    .select("id");
  if (delErr) {
    log.error("delete_extraction_failed", { rid, code: delErr.code });
    return Response.json(
      { error: "Could not delete the email.", code: "delete_failed" },
      { status: 502 }
    );
  }
  if (!deleted || deleted.length === 0) {
    return Response.json({ error: "That extraction no longer exists.", code: "not_found" }, { status: 404 });
  }

  // WHO ERASED WHAT, AND WHEN — the one record that must OUTLIVE the erasure. The audit row keeps only the
  // extraction's id (contract_review_audit.review_id is a plain UUID with no FK, so it does not dangle and
  // nothing cascades it away), never the email text: an audit trail that quotes the material it says was
  // deleted would defeat the deletion it exists to evidence.
  //
  // after() so a slow audit write cannot delay the user's response, and best-effort inside recordFeatureAudit
  // so it can never fail the request — the deletion has already happened and is not reversible by a log.
  after(async () => {
    await recordFeatureAudit(supabase, "email_to_case", "delete", extractionId);
  });

  return Response.json({ ok: true });
}
