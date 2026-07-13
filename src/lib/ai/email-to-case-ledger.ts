// §9 — the apply-once ledger, reconciled against the tasks that ACTUALLY EXIST.
//
// SERVER-ONLY. It runs Supabase queries, so it must never be imported by the page. That is exactly why it
// is not part of src/lib/ai/email-to-case.ts: that module is the shared contract imported by the CLIENT
// page (it re-normalizes stored rows in the browser), so a query in it would drag a server-only import into
// the bundle. Same reasoning as lib/ai/usage.ts and lib/ai/embeddings.ts, which the routes import and the
// pages do not.
//
// WHAT THIS FIXES. ai_email_extractions holds ONE ROW PER (email, LANGUAGE). 00021 made the CASE LINK a
// property of the EMAIL — a DB trigger inherits it onto a newly inserted sibling and propagates every
// link/relink/unlink across the siblings — because which case an email belongs to is SOURCE (a fact about
// the correspondence), not COMMENTARY (a fact about the reader).
//
// applied_actions is deliberately NOT propagated by the DB, and it must not be: its keys are taskActionKeys,
// which embed the deadline TITLE, and a title is COMMENTARY — language-specific by design. An EN key is
// meaningless in an AR row. So the ledger cannot be COPIED across siblings; it has to be RE-DERIVED for each
// row from the one thing both languages agree on: the tasks that exist on the linked case, matched by their
// language-invariant source key (tasks.source_hash + tasks.source_key, written by /apply, enforced unique by
// 00019).
//
// RECOMPUTE, NEVER MERGE. The question the ledger answers is "which of THIS row's buttons are already done
// on the case it is linked to RIGHT NOW?" — so the answer is a function of the tasks that exist on the
// CURRENT case, and nothing else. Merging into the stored value would be right for a first link and wrong
// for a relink (the markers from the OLD case would survive onto a case where those tasks do not exist, and
// /apply would then 409 already_applied for a task the lawyer can never create). Recomputing is correct for
// every path — first link, relink, re-confirm, unlink — because in each of them "whatever tasks are on the
// case now" IS the answer. An unlink therefore empties every sibling's ledger: there is no case to have
// applied anything to.
//
// The TASKS THEMSELVES ARE NEVER DELETED here (or anywhere in this feature). A deadline on a live matter is
// the lawyer's work product, and silently deleting a row they can see — and may have reassigned or already
// worked — is worse than leaving a visible one to be removed deliberately. Only the "already applied"
// marker goes, because the marker described a link that no longer exists.

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  normalizeExtraction,
  taskActionKey,
  deadlineSourceKeys,
  type MatchCandidate,
} from "@/lib/ai/email-to-case";
import { log } from "@/lib/log";

/** Must match the value /apply stamps on tasks.source_feature, and the value 00019's partial unique index
 *  is predicated on. */
export const TASK_SOURCE_FEATURE = "email_to_case";

/** applied_actions comes back as JSONB — coerce it without trusting its shape. */
export function toActionKeys(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

/** Set equality on two key lists (order is meaningless in a ledger). Used to skip a no-op write. */
function sameKeys(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sa = new Set(a);
  return b.every((k) => sa.has(k));
}

type LedgerRow = { id: string; result: unknown; applied_actions: unknown };

/**
 * Recompute the apply-once ledger of an email's extraction rows from the tasks that exist on `caseId`.
 *
 * @param groundingHash the email's identity ACROSS languages (the hash of the capped text) — the siblings
 *                      are exactly the rows that share it (RLS already scopes the read to the tenant, which
 *                      is the other half of 00021's sibling key).
 * @param caseId        the case the email is linked to RIGHT NOW, or null (an unlink — every ledger empties).
 * @param rowIds        restrict to these rows; omit to reconcile EVERY language row of this email.
 *
 * @returns rowId -> the ledger AS ACTUALLY STORED after this call. A row whose write failed maps to its
 *          previous value, never to the value we wanted: a caller returns this to the page, and claiming a
 *          state the row does not hold would leave the UI and the database disagreeing about what is done.
 *          A row missing from the map is one we could not reconcile at all — the caller keeps what it had.
 *
 * BEST-EFFORT BY CONTRACT. Every failure path here logs and degrades; none throws. The caller's real request
 * is the LINK (or the extraction), and failing it because a bookkeeping read blipped would be a worse
 * outcome than the symptom this prevents. And the symptom is bounded: the guarantee against a duplicate task
 * is 00019's unique index plus /apply's 23505 handler, not this ledger. The worst case of a failed
 * reconciliation is a button that bounces ("Task created" via duplicate:true), not a duplicate deadline.
 */
export async function reconcileAppliedActions(
  supabase: SupabaseClient,
  args: { groundingHash: string; caseId: string | null; rid: string; rowIds?: string[] }
): Promise<Map<string, string[]>> {
  const { groundingHash, caseId, rid, rowIds } = args;
  const out = new Map<string, string[]>();
  if (!groundingHash) return out;
  if (rowIds && rowIds.length === 0) return out;

  // 1. The rows to reconcile. Every sibling by default: a link confirmed on /en has to leave the /ar row
  //    honest too, and that row is not the one the request named.
  let query = supabase
    .from("ai_email_extractions")
    .select("id, result, applied_actions")
    .eq("grounding_hash", groundingHash)
    // Normally 2 sibling rows (en/ar); bound it defensively against an accumulation of duplicate
    // (hash, language) rows from a concurrent-insert race.
    .limit(24);
  if (rowIds) query = query.in("id", rowIds);
  const { data, error: rowsErr } = await query;
  if (rowsErr) {
    log.warn("email_ledger_rows_load_failed", { rid, code: rowsErr.code });
    return out;
  }
  const siblings = (data ?? []) as LedgerRow[];
  if (!siblings.length) return out;

  // 2. The obligations that ALREADY became a task on the linked case. source_key is language-invariant
  //    (due date + ordinal within that date — no model-written text), which is the whole reason a task
  //    created from the /en row is recognisable from the /ar row.
  //    An UNLINK skips this read entirely: with no case there is nothing to have applied anything to, so the
  //    set is empty and every ledger below empties with it.
  const existingKeys = new Set<string>();
  if (caseId) {
    const { data: taskRows, error: tasksErr } = await supabase
      .from("tasks")
      .select("source_key")
      .eq("case_id", caseId)
      .eq("source_feature", TASK_SOURCE_FEATURE)
      .eq("source_hash", groundingHash);
    if (tasksErr) {
      // Includes the pre-00019 DB (42703 / PGRST204: the source_* columns do not exist). Degrading to
      // "leave every ledger as it is" is the safe answer there: we cannot know what exists, so we assert
      // nothing. Wiping the ledgers on this path would re-arm buttons for tasks that DO exist.
      log.warn("email_ledger_tasks_load_failed", { rid, code: tasksErr.code });
      return out;
    }
    for (const t of (taskRows ?? []) as { source_key: string | null }[]) {
      if (typeof t.source_key === "string" && t.source_key) existingKeys.add(t.source_key);
    }
  }

  // 3. Per row: translate "this obligation has a task" into "this row's button is spent".
  //
  //    sourceKeys[i] is the language-invariant identity of deadlines[i]; taskActionKey(deadlines[i]) is the
  //    button THIS row offers for it. Walking them together is the entire translation. The source key is a
  //    function of the WHOLE deadline list (the ordinal disambiguates two obligations sharing a date), so it
  //    is computed once for the array and read positionally — never per deadline.
  for (const row of siblings) {
    const stored = toActionKeys(row.applied_actions);
    // Provisional: what the row holds today. Overwritten below only if the write actually lands.
    out.set(row.id, stored);

    const candidates = ((row.result ?? {}) as { candidates?: MatchCandidate[] }).candidates ?? [];
    const extraction = normalizeExtraction(row.result, { candidates });
    const sourceKeys = deadlineSourceKeys(extraction.deadlines);
    const next = [
      ...new Set(
        extraction.deadlines.flatMap((d, i) => (existingKeys.has(sourceKeys[i]) ? [taskActionKey(d)] : []))
      ),
    ];

    if (sameKeys(stored, next)) continue;

    const { error: updErr } = await supabase
      .from("ai_email_extractions")
      .update({ applied_actions: next })
      .eq("id", row.id);
    if (updErr) {
      // One sibling's bookkeeping failing must not fail the caller's request, and must not make the caller
      // lie about the row either — leave the map holding what the row still holds.
      log.warn("email_ledger_persist_failed", { rid, code: updErr.code });
      continue;
    }
    out.set(row.id, next);
  }

  return out;
}
