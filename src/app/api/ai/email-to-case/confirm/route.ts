// POST /api/ai/email-to-case/confirm   body: { extractionId, caseId | null }
//
// The HUMAN CONFIRM. This is the ONLY writer of ai_email_extractions.matched_case_id: the extraction route
// resolves the model's "C2" back to a real case id and shows it as a SUGGESTION, but nothing is linked
// until a person says so here — at any confidence, including 100. A wrong link buries an opposing party's
// deadline in the wrong file, which is the kind of mistake that ends up in front of a regulator, so the
// model gets to propose and a lawyer gets to decide.
//
// A null caseId UNLINKS. That is not an edge case to be defended against, it is the correction path: the
// lawyer confirmed the wrong case and is fixing it. Relinking to a DIFFERENT case also clears the
// apply-once ledger (applied_actions), because those actions happened on the OLD case — see below.
//
// No rate limit and no token cap here — this is a plain DB write that costs nothing. Gating it would only
// punish the careful user who re-links twice.
//
// THE LINK BELONGS TO THE EMAIL, NOT TO THE LANGUAGE IT WAS READ IN (00021). The same email exists as one
// row PER LANGUAGE, and which case it belongs to is a SOURCE fact — a property of the correspondence, not of
// who is looking at it — so all of an email's rows must agree. That invariant is now enforced in the
// DATABASE: a BEFORE INSERT trigger makes a new sibling INHERIT the link, and an AFTER UPDATE trigger
// PROPAGATES a link / relink / unlink (NULL included — an unlink is equally an assertion) to the siblings.
// This route therefore writes matched_case_id on ONE row and the siblings follow. It does not fan the link
// out itself.
//
// WHAT IT MUST STILL DO ITSELF IS THE LEDGER. applied_actions is NOT propagated by the DB and must not be:
// its keys embed the deadline TITLE, which is COMMENTARY and language-specific by design, so an EN key means
// nothing in an AR row. A ledger cannot be copied across languages — it has to be RE-DERIVED per row from
// the tasks that ACTUALLY EXIST on the linked case, matched by their language-invariant source key. So on
// every link, relink and unlink we reconcile EVERY row of this email, not just the one the request named.
// Otherwise the /ar twin of a link confirmed on /en would still offer live "Create task" buttons for
// deadlines the /en row already turned into tasks. The click would be harmless (00019's unique index refuses
// the second task and /apply reports it as created), but a button whose only possible outcome is a bounce is
// exactly the dead control this feature exists not to have.
//
// ERROR CODES: missing_input(400) unauthenticated(401) not_found(404) case_not_found(404)
//              db_unavailable(503)

import { after } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { reconcileAppliedActions, toActionKeys } from "@/lib/ai/email-to-case-ledger";
import { log, newRequestId } from "@/lib/log";
import { recordFeatureAudit } from "@/lib/ai/usage";

export const runtime = "nodejs";
export const maxDuration = 15;

export async function POST(request: NextRequest) {
  const rid = newRequestId();

  const body = (await request.json().catch(() => null)) as
    | { extractionId?: unknown; caseId?: unknown }
    | null;
  const extractionId = typeof body?.extractionId === "string" && body.extractionId ? body.extractionId : null;
  // Anything that is not a non-empty string (null, undefined, "") means UNLINK.
  const caseId = typeof body?.caseId === "string" && body.caseId ? body.caseId : null;

  if (!extractionId) {
    return Response.json({ error: "No extraction specified.", code: "missing_input" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  // The RLS read IS the authorization: another tenant's extraction is not visible, so it comes back empty
  // and we answer 404 — the same answer a genuinely missing row gets, which also means the endpoint cannot
  // be used to probe whether an id exists elsewhere.
  // grounding_hash is SELECTED because it is the email's identity ACROSS its language rows — the key the
  // ledger reconciliation below needs to find the siblings and the tasks they created. (The extraction
  // `result` is deliberately NOT selected here: reconcileAppliedActions loads every sibling's result itself,
  // this row's included, and pulling that JSONB blob twice would be waste.)
  const { data: row, error: rowErr } = await supabase
    .from("ai_email_extractions")
    .select("id, matched_case_id, applied_actions, grounding_hash")
    .eq("id", extractionId)
    .maybeSingle();
  if (rowErr) {
    log.error("confirm_extraction_load_failed", { rid, code: rowErr.code });
    return Response.json(
      { error: "The database is temporarily unavailable. Please try again shortly.", code: "db_unavailable", retryAfter: 15 },
      { status: 503, headers: { "Retry-After": "15" } }
    );
  }
  if (!row) {
    return Response.json({ error: "That extraction no longer exists.", code: "not_found" }, { status: 404 });
  }

  const stored = row as {
    id: string;
    matched_case_id: string | null;
    applied_actions: unknown;
    grounding_hash: string | null;
  };

  // TENANT-VALIDATE the case before writing it into an FK. The client supplies this id, so it is a claim,
  // not a fact — read it back through the RLS client and let a foreign or deleted case simply not resolve.
  // (RLS would reject the write anyway; this turns a raw constraint error into an honest, localizable 404.)
  if (caseId) {
    const { data: caseRow, error: caseErr } = await supabase
      .from("cases")
      .select("id")
      .eq("id", caseId)
      .maybeSingle();
    if (caseErr) {
      log.error("confirm_case_lookup_failed", { rid, code: caseErr.code });
      return Response.json(
        { error: "The database is temporarily unavailable. Please try again shortly.", code: "db_unavailable", retryAfter: 15 },
        { status: 503, headers: { "Retry-After": "15" } }
      );
    }
    if (!caseRow) {
      return Response.json({ error: "That case no longer exists.", code: "case_not_found" }, { status: 404 });
    }
  }

  // RELINKING TO A DIFFERENT CASE CLEARS THE APPLY-ONCE LEDGER. applied_actions is keyed by ACTION, not by
  // case, so a deadline applied to the WRONG case leaves its marker set forever and /apply then 409s
  // already_applied for the CORRECTED case — the lawyer could never create the task where it belongs, which
  // is the exact scenario the correction path exists for. Moving the email to another case means none of
  // those actions have happened on THAT case, so the markers do not apply to it.
  //
  // The reconciliation below RE-DERIVES this row's ledger from the tasks on the new case anyway, so the
  // clear is not the mechanism — it is the CONSERVATIVE BASELINE for the path where the reconciliation
  // cannot run (a DB blip; it is best-effort by design). Left uncleared on that path, the row would keep
  // markers describing a case it is no longer linked to, and a false "already applied" BLOCKS a task the
  // lawyer legitimately needs; a false "not applied" only re-arms a button whose click is caught by 00019's
  // unique index and reported as created. Of the two ways to be wrong, only one is recoverable.
  //
  // HONEST TRADE-OFF: the task already created on the wrong case is NOT deleted (here or in the
  // reconciliation). Silently deleting a row a lawyer can see — and may have reassigned or already worked —
  // is worse than leaving a visible one to be removed deliberately. Clearing the marker only re-enables
  // applying to the corrected case.
  const previousCaseId = stored.matched_case_id;
  const relinkedToDifferentCase = caseId !== null && caseId !== previousCaseId;

  // ONE row is written. The 00021 AFTER UPDATE trigger propagates matched_case_id to this email's sibling
  // language rows (including a NULL — an unlink is an assertion about the email, not about the reader), so
  // the app never fans the link out by hand.
  const { error: updErr } = await supabase
    .from("ai_email_extractions")
    .update(
      relinkedToDifferentCase ? { matched_case_id: caseId, applied_actions: [] } : { matched_case_id: caseId }
    )
    .eq("id", extractionId);
  if (updErr) {
    log.error("confirm_link_update_failed", { rid, code: updErr.code });
    return Response.json(
      { error: "Could not link the email to that case. Please try again.", code: "db_unavailable", retryAfter: 15 },
      { status: 503, headers: { "Retry-After": "15" } }
    );
  }

  // Who linked which email to which case, and when. Linking correspondence to a matter is exactly the kind
  // of act a firm has to be able to reconstruct later.
  after(async () => {
    await recordFeatureAudit(supabase, "email_to_case", caseId ? "link" : "unlink", extractionId);
  });

  // The ledger AS WRITTEN ABOVE — a relink that cleared it and a re-confirm that did not must not be
  // guessed at by the client. This is the FALLBACK the answer degrades to if the reconciliation below cannot
  // run: it is what the row actually holds, which is the only thing we are entitled to report.
  let appliedActions = relinkedToDifferentCase ? [] : toActionKeys(stored.applied_actions);

  // ---------------------------------------------------------------------------------------------------
  // RECONCILE EVERY LANGUAGE ROW OF THIS EMAIL AGAINST THE TASKS THAT ACTUALLY EXIST ON THE LINKED CASE.
  //
  // EVERY row, not just this one — that is the whole point. The DB propagated the LINK to the siblings, so
  // the /ar twin of a link confirmed on /en is now linked too; but its LEDGER is untouched and therefore
  // stale, and it would go on offering live "Create task" buttons for deadlines the /en row already turned
  // into tasks. The click is safe (00019's unique index refuses the duplicate and /apply reports "Task
  // created"), but a button that can only bounce is a dead control, and this feature does not ship those.
  //
  // RECOMPUTE, NOT MERGE. The ledger answers "which of this row's buttons are already done ON THE CASE IT IS
  // LINKED TO NOW?", so the answer is derived from the tasks that exist on THAT case and from nothing else.
  // That is correct on a first link, on a relink to a different case (where the right answer may well be
  // "none"), and on a re-confirm. Merging would be right only for the first of those.
  //
  // An UNLINK (caseId === null) empties every sibling's ledger: with no case, nothing has been applied to
  // anything. The TASKS ARE NOT DELETED — a deadline on a live matter is the lawyer's work product, and
  // removing it is a deliberate act, not a side effect of correcting a link. Only the "already applied"
  // marker goes, because it described a link that no longer exists.
  //
  // BEST-EFFORT: a failure to reconcile a sibling (or this row) must not fail the LINK, which is what the
  // user actually asked for. reconcileAppliedActions logs and degrades, and it returns each row's ledger AS
  // ACTUALLY STORED — so a failed write leaves us reporting what the row holds rather than what we wanted it
  // to hold.
  if (stored.grounding_hash) {
    const ledgers = await reconcileAppliedActions(supabase, {
      groundingHash: stored.grounding_hash,
      caseId,
      rid,
    });
    const mine = ledgers.get(extractionId);
    if (mine) appliedActions = mine;
  }

  return Response.json({ ok: true, matchedCaseId: caseId, appliedActions });
}
