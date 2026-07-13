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
// LINKING ALSO RECONCILES THE LEDGER WITH REALITY. The same email exists as TWO extraction rows (one per
// language), each with its own apply-once ledger — so a deadline the /en row already turned into a task is
// still offered as a live "Create task" button on the /ar row. The click is now harmless (00019's unique
// index refuses the second task and /apply reports it as already created), but offering a button that
// cannot do anything is a lie the UI tells. So on every link we ask the CASE which of this email's
// deadlines already became tasks on it, and mark those applied on this row before answering.
//
// ERROR CODES: missing_input(400) unauthenticated(401) not_found(404) case_not_found(404)
//              db_unavailable(503)

import { after } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeExtraction,
  taskActionKey,
  deadlineSourceKeys,
  type MatchCandidate,
} from "@/lib/ai/email-to-case";
import { log, newRequestId } from "@/lib/log";
import { recordFeatureAudit } from "@/lib/ai/usage";

export const runtime = "nodejs";
export const maxDuration = 15;

/** Must match the value /apply stamps on tasks.source_feature. */
const TASK_SOURCE_FEATURE = "email_to_case";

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
  // result + grounding_hash are SELECTED for the reconciliation below: `result` carries the deadlines this
  // row knows about, and grounding_hash is the email's identity ACROSS both language rows — which is what
  // makes "did the other language already create this task?" answerable at all.
  const { data: row, error: rowErr } = await supabase
    .from("ai_email_extractions")
    .select("id, matched_case_id, applied_actions, result, grounding_hash")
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
  // case, so a deadline applied to the WRONG case leaves "create_task#0" marked forever and /apply then
  // 409s already_applied for the CORRECTED case — the lawyer could never create the task where it belongs,
  // which is the exact scenario the correction path exists for. Moving the email to another case means none
  // of those actions have happened on THAT case, so the markers do not apply to it.
  //
  // HONEST TRADE-OFF: the task already created on the wrong case is NOT deleted. Silently deleting a row a
  // lawyer can see — and may have reassigned or already worked — is worse than leaving a visible one to be
  // removed deliberately. Clearing the marker only re-enables applying to the corrected case.
  //
  // Re-confirming the SAME case does not reset (a double-click on Confirm must not re-arm the very
  // duplicate the ledger prevents), and neither does an UNLINK: null is not "a different case", and the
  // usual correction is a direct relink. The residual gap is unlink-then-relink-to-the-same-case, which
  // re-arms the buttons; keying the ledger per case (a schema change) is the complete fix.
  const previousCaseId = (row as { matched_case_id: string | null }).matched_case_id;
  const relinkedToDifferentCase = caseId !== null && caseId !== previousCaseId;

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
  // guessed at by the client.
  let appliedActions = relinkedToDifferentCase
    ? []
    : ((row as { applied_actions?: unknown }).applied_actions as unknown[] | null ?? []).filter(
        (v): v is string => typeof v === "string"
      );

  // ---------------------------------------------------------------------------------------------------
  // RECONCILE THE LEDGER WITH THE TASKS THAT ACTUALLY EXIST ON THIS CASE.
  //
  // The tasks may have been created from the SIBLING-LANGUAGE row of this same email — a task created from
  // the /en row is just as real on the case when the lawyer is reading /ar, and offering to create it again
  // is offering a button whose only possible outcome is a duplicate:true bounce from /apply.
  //
  // ORDER IS LOAD-BEARING, and the two rules compose exactly because of it:
  //   1. the UPDATE above already CLEARED the ledger if this was a relink to a DIFFERENT case (those
  //      applications happened on the OLD case, so they say nothing about this one);
  //   2. this lookup then RE-POPULATES it from the tasks that genuinely exist ON THE NEW CASE.
  // Clearing first and re-deriving second means the ledger always describes THIS case, never a previous one.
  //
  // Cross-language identity is the SOURCE key (due date + ordinal within that date — no model-written text,
  // so it is identical in both languages); the ledger's own key is taskActionKey (it includes the title, so
  // it is per-row). This route is the only place both are needed at once: read by one key, write by the
  // other. The source key is a function of the WHOLE deadline list (the ordinal disambiguates obligations
  // that share a date), so it is computed once for the array and read positionally — never per deadline.
  //
  // BEST-EFFORT BY DESIGN. A failure here must not fail the link — the link is the user's actual request,
  // and the guarantee against duplicates is 00019's unique index plus /apply's 23505 handler, not this.
  // The worst case of a failed lookup is a button that bounces, not a duplicate deadline.
  if (caseId && row) {
    const groundingHash = (row as { grounding_hash?: string | null }).grounding_hash ?? null;
    const storedResult = (row as { result?: unknown }).result;
    if (groundingHash) {
      const { data: taskRows, error: tasksErr } = await supabase
        .from("tasks")
        .select("source_key")
        .eq("case_id", caseId)
        .eq("source_feature", TASK_SOURCE_FEATURE)
        .eq("source_hash", groundingHash);

      if (tasksErr) {
        log.warn("confirm_applied_reconcile_failed", { rid, code: tasksErr.code });
      } else {
        const existingKeys = new Set(
          ((taskRows ?? []) as { source_key: string | null }[])
            .map((t) => t.source_key)
            .filter((k): k is string => typeof k === "string" && k.length > 0)
        );

        if (existingKeys.size > 0) {
          const storedCandidates =
            ((storedResult ?? {}) as { candidates?: MatchCandidate[] }).candidates ?? [];
          const extraction = normalizeExtraction(storedResult, { candidates: storedCandidates });

          // sourceKeys[i] is the language-invariant key of deadlines[i]; taskActionKey(deadlines[i]) is the
          // button THIS row offers for it. Walking them together is the whole translation: "a task with this
          // source key already exists on the case" -> "mark this row's button applied".
          const sourceKeys = deadlineSourceKeys(extraction.deadlines);
          const merged = new Set(appliedActions);
          extraction.deadlines.forEach((d, i) => {
            if (existingKeys.has(sourceKeys[i])) merged.add(taskActionKey(d));
          });

          if (merged.size !== appliedActions.length) {
            const next = [...merged];
            const { error: mergeErr } = await supabase
              .from("ai_email_extractions")
              .update({ applied_actions: next })
              .eq("id", extractionId);
            if (mergeErr) {
              // The link SUCCEEDED. Persisting the reconciled ledger did not, so we neither fail the request
              // nor claim a state the row does not hold — return the ledger as actually stored.
              log.warn("confirm_applied_merge_persist_failed", { rid, code: mergeErr.code });
            } else {
              appliedActions = next;
            }
          }
        }
      }
    }
  }

  return Response.json({ ok: true, matchedCaseId: caseId, appliedActions });
}
