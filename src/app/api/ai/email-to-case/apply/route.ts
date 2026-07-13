// POST /api/ai/email-to-case/apply   body: { extractionId, actionKey }
//
// Turns ONE extracted deadline into a REAL task row. This is the step that makes §9 a feature rather than a
// viewer: the mock page had three "Apply" buttons whose suggested actions were display strings, so they
// could never do anything. Here every action the page can apply is a typed object the APP composed
// (normalizeExtraction), and this route re-derives it server-side.
//
// A deadline becomes a row in `tasks` (task_type='deadline'), NOT case_deadlines: /cases/[id] already
// renders tasks, and nothing in src/ reads case_deadlines — a row nobody displays is a fake success.
//
// THE CLIENT CANNOT WRITE A TASK THROUGH THIS ENDPOINT. It sends an actionKey and nothing else; the title,
// the due date and the case all come from the STORED extraction. If the body could carry a title, this
// would be an unauthenticated-in-spirit "insert arbitrary task" API wearing an AI feature's clothes.
//
// CROSS-LANGUAGE DUPLICATES (the bug this route now closes). One extraction row exists per (email,
// LANGUAGE), so the /en and the /ar reading of the same email are two rows with two independent
// applied_actions ledgers — and the ledger's key includes the deadline TITLE, which is commentary and
// differs by language BY DESIGN. Applying the same deadline from each row therefore created the SAME
// real-world obligation on the case twice, once in English and once in Arabic. The task row now carries
// the LANGUAGE-INVARIANT identity of what it came from (source_feature / source_hash / source_key), and
// 00019's partial UNIQUE index makes the second insert IMPOSSIBLE IN THE DATABASE. A 23505 here is not a
// failure: it means the sibling-language row already created this task, so we report it as created.
//
// ERROR CODES: missing_input(400) unauthenticated(401) not_found(404) not_linked(409)
//              bad_action(400) migration_required(503) db_unavailable(503)

import { after } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeExtraction,
  taskActionKey,
  deadlineSourceKeys,
  MAX_TASK_TITLE_CHARS,
  type MatchCandidate,
} from "@/lib/ai/email-to-case";
import { TASK_SOURCE_FEATURE, toActionKeys } from "@/lib/ai/email-to-case-ledger";
import { truncate } from "@/lib/ai/grounding";
import { log, newRequestId } from "@/lib/log";
import { recordFeatureAudit } from "@/lib/ai/usage";

export const runtime = "nodejs";
export const maxDuration = 15;

/** Postgres unique_violation. The only "error" here that means the desired state already exists. */
const PG_UNIQUE_VIOLATION = "23505";

/** The two ways a NOT-YET-APPLIED 00019 shows up on the tasks INSERT: PostgREST rejects the write from its
 *  cached schema (PGRST204, "column not found"), or Postgres itself does (42703, undefined_column). Either
 *  way the source_* columns do not exist. This is an OPERATOR fault, not a user one — see the handler. */
const PG_COLUMN_MISSING = ["PGRST204", "42703"];

/** The task's notes field: where this task came from, in the words of the email it came from. A task that
 *  materializes on a case with no provenance is worse than no task — nobody knows whether to trust it. */
const MAX_NOTES_CHARS = 500;

function provenanceNote(sourceHash: string | null): string {
  // Deliberately carries NO free-standing PII (no sender name, email, or subject). This note SURVIVES both
  // erasure and retention — a task on a live matter is retained work product — so putting the correspondent's
  // name and address here would leave their PII behind after an "erase my data" request, with no product path
  // to remove it (the delete route and the retention prune both, correctly, never touch tasks). The email row
  // itself is the record and IS erasable; the source hash makes this task traceable back to it for support
  // without exposing anyone. The deadline TITLE (task subject) stays as-is — it is the actionable work product.
  const parts = ["Created from an email by AI Email-to-Case."];
  if (sourceHash) parts.push(`Source: ${sourceHash.slice(0, 12)}.`);
  return truncate(parts.join(" "), MAX_NOTES_CHARS);
}

export async function POST(request: NextRequest) {
  const rid = newRequestId();

  const body = (await request.json().catch(() => null)) as
    | { extractionId?: unknown; actionKey?: unknown }
    | null;
  const extractionId = typeof body?.extractionId === "string" && body.extractionId ? body.extractionId : null;
  const actionKey = typeof body?.actionKey === "string" && body.actionKey ? body.actionKey : null;

  if (!extractionId || !actionKey) {
    return Response.json({ error: "No action specified.", code: "missing_input" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  // RLS-scoped read: another tenant's extraction is invisible, so it 404s. The read is the authorization.
  // grounding_hash is SELECTED because it is what makes a task recognisable as "created from THIS email"
  // across both language rows — it is content-derived (the email text), not row-derived.
  const { data: row, error: rowErr } = await supabase
    .from("ai_email_extractions")
    .select("id, matched_case_id, result, applied_actions, grounding_hash")
    .eq("id", extractionId)
    .maybeSingle();
  if (rowErr) {
    log.error("apply_extraction_load_failed", { rid, code: rowErr.code });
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
    result: unknown;
    applied_actions: unknown;
    grounding_hash: string | null;
  };

  // A task with no case is INVISIBLE in this app — the /tasks page does not read Supabase yet, so the only
  // surface that renders a task is the case detail page. Creating one anyway would be a fake success: the
  // toast says "task created" and the lawyer never sees it again. Force the link first.
  if (!stored.matched_case_id) {
    return Response.json(
      { error: "Link the email to a case before creating a task.", code: "not_linked" },
      { status: 409 }
    );
  }

  // applied_actions is only ADVISORY now — the real duplicate guard is 00019's unique index (below). We
  // deliberately do NOT pre-check it to 409 "already applied": the ledger is per-row and can be STALE after a
  // relink (a sibling row keeps the OLD case's markers until /confirm's best-effort reconcile catches up), so
  // a pre-check would refuse a task the lawyer legitimately needs on the corrected case — over a marker that
  // no longer describes any task on the linked case. Instead we always attempt the insert; if the obligation
  // is truly already a task, the index turns it into a benign 23505 that we report as created. We still read
  // the ledger to keep marking it — the UI reads the tasks table (not this) for applied-state, but a coherent
  // ledger keeps /confirm's reconcile baseline honest.
  const applied = toActionKeys(stored.applied_actions);

  // RE-DERIVE the action from the STORED row. The request body carries only WHICH action, never WHAT it
  // does — so a caller cannot smuggle a title, a due date or a different case through this endpoint.
  const storedCandidates = ((stored.result ?? {}) as { candidates?: MatchCandidate[] }).candidates ?? [];
  const extraction = normalizeExtraction(stored.result, { candidates: storedCandidates });
  const action = extraction.actions.find((a) => a.key === actionKey && a.type === "create_task");
  if (!action || action.type !== "create_task") {
    return Response.json({ error: "That action is not available.", code: "bad_action" }, { status: 400 });
  }

  // The DEADLINE behind the action, not just the action. The action carries the display fields; the
  // deadline carries the SOURCE identity — the (due date, quote) key that the /en row and the /ar row both
  // compute to the same value for the same obligation, which is what 00019's unique index compares.
  //
  // The key can depend on the WHOLE LIST, not the deadline alone: two obligations quoted from one sentence
  // share a due date AND a quote, and are told apart only by an ordinal tiebreak within that (date, quote)
  // group (deadlineSourceKeys). So derive the whole array and index into it. If the actionKey does not
  // resolve, answer the same "not available" the lookup above gives rather than inserting a task with no
  // provenance (which would sit OUTSIDE the index).
  const sourceKeys = deadlineSourceKeys(extraction.deadlines);
  const deadlineIndex = extraction.deadlines.findIndex((d) => taskActionKey(d) === actionKey);
  if (deadlineIndex < 0) {
    return Response.json({ error: "That action is not available.", code: "bad_action" }, { status: 400 });
  }
  const sourceKey = sourceKeys[deadlineIndex];

  // tenant_id is stamped by the set_tenant_id trigger; created_by and assignee_id DEFAULT auth.uid()
  // (00002 lines 86-87), so the task lands on the confirming lawyer. Sending any of them from here would
  // be a client-supplied identity — the exact class of trust the 00004 signup hardening removed.
  //
  // The three source_* columns are the task's PROVENANCE, and they are what 00019's partial unique index
  // (tenant_id, case_id, source_feature, source_hash, source_key) is built on: one case + one source email
  // + one real-world deadline = at most one task, enforced by the DATABASE. source_key is the deadline's
  // (due date, quote) identity — the quote is a SOURCE field the model copies verbatim from the one-language
  // email, so the /en and /ar runs of the same obligation compute the same key and collide. A drifted quote
  // fails SAFE (a distinct key -> a duplicate task the lawyer deletes), never a wrong collision that hides one.
  // NOTE: grounding_hash is written by the extraction route on every row, so it is never null in practice;
  // were it ever null, the index would not fire (NULLs are distinct in a unique index) and the sibling-row
  // guard in /confirm would be the only line of defence. It is not a case the app can produce.
  const { data: task, error: taskErr } = await supabase
    .from("tasks")
    .insert({
      case_id: stored.matched_case_id,
      subject: truncate(action.title, MAX_TASK_TITLE_CHARS),
      due_date: action.dueDate, // null when the email stated no resolvable date — an honest empty, not today's date
      task_type: "deadline",
      status: "pending",
      notes: provenanceNote(stored.grounding_hash),
      source_feature: TASK_SOURCE_FEATURE,
      source_hash: stored.grounding_hash,
      source_key: sourceKey,
    })
    .select("id")
    .maybeSingle();

  // 00019 NOT APPLIED YET. Every other DB guard in this codebase bootstraps on a partially-migrated DB, and
  // this one must too — but bootstrapping here CANNOT mean "insert without the source_* columns": that would
  // drop the duplicate guard, which is the entire reason 00019 exists. There is no safe degraded write, so
  // the only honest move is to refuse and say something TRUE. The generic db_unavailable below would tell the
  // user "please try again shortly", and a retry can NEVER work — an unapplied migration does not heal — so
  // the message would be a lie repeated forever. A distinct code lets the page say what is actually wrong
  // (the feature needs a pending database update; contact an administrator), and log.error because this is an
  // operator's problem to fix, not the user's.
  if (taskErr && PG_COLUMN_MISSING.includes(taskErr.code)) {
    log.error("apply_task_source_columns_missing", { rid, code: taskErr.code });
    return Response.json(
      {
        error: "This feature needs a pending database update. Please contact your administrator.",
        code: "migration_required",
      },
      { status: 503 }
    );
  }

  // THE DUPLICATE IS NOT AN ERROR. 23505 means the unique index refused a second task for this (case,
  // email, deadline) — i.e. the OTHER language's extraction row already created it. The user did nothing
  // wrong and the outcome they wanted is already true, so this must not read as a failure. We mark it
  // applied on THIS row's ledger too (the task genuinely exists, so this row must stop offering the
  // button — otherwise it invites the same dead click forever) and answer 200 with duplicate:true, which
  // the page renders as "Task created", because it WAS created.
  const duplicate = !!taskErr && taskErr.code === PG_UNIQUE_VIOLATION;

  if (!duplicate && (taskErr || !task)) {
    log.error("apply_task_insert_failed", { rid, code: taskErr?.code });
    return Response.json(
      { error: "Could not create the task. Please try again.", code: "db_unavailable", retryAfter: 15 },
      { status: 503, headers: { "Retry-After": "15" } }
    );
  }

  const taskId = duplicate ? null : (task as { id: string }).id;
  if (duplicate) {
    log.info("apply_task_duplicate_of_sibling_language", { rid, code: PG_UNIQUE_VIOLATION });
  }

  // Mark the action applied. Read-modify-write is fine: a concurrent double-apply is made harmless by the
  // unique index (one inserts, the other 23505s), and both writers are the same user on the same row. The
  // ledger no longer PREVENTS a duplicate — the index does — its only job is to keep /confirm's reconcile
  // baseline honest. Append idempotently so a repeat apply cannot grow the array with the same key twice.
  const appliedActions = applied.includes(actionKey) ? applied : [...applied, actionKey];
  const { error: markErr } = await supabase
    .from("ai_email_extractions")
    .update({ applied_actions: appliedActions })
    .eq("id", extractionId);
  if (markErr) {
    // The task EXISTS. Failing the request now would tell the user to retry and create a second one — the
    // very duplicate the marker is there to prevent. So: succeed, and log loudly. Losing the marker is a
    // re-apply risk (the button un-disables on reload), not data loss.
    log.error("apply_mark_applied_failed", { rid, code: markErr.code });
  }

  // Audited on both paths: a person clicked Apply and the row's ledger changed, and a compliance trail that
  // only records the lucky path is not a trail.
  after(async () => {
    await recordFeatureAudit(supabase, "email_to_case", "apply", extractionId);
  });

  return Response.json({ ok: true, taskId, duplicate, appliedActions });
}
