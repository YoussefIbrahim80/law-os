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
// ERROR CODES: missing_input(400) unauthenticated(401) not_found(404) not_linked(409)
//              already_applied(409) bad_action(400) db_unavailable(503)

import { after } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { normalizeExtraction, MAX_TASK_TITLE_CHARS, type MatchCandidate } from "@/lib/ai/email-to-case";
import { truncate } from "@/lib/ai/grounding";
import { isNotStated } from "@/lib/ai/bidi";
import { log, newRequestId } from "@/lib/log";
import { recordFeatureAudit } from "@/lib/ai/usage";

export const runtime = "nodejs";
export const maxDuration = 15;

/** The task's notes field: where this task came from, in the words of the email it came from. A task that
 *  materializes on a case with no provenance is worse than no task — nobody knows whether to trust it. */
const MAX_NOTES_CHARS = 500;

function provenanceNote(e: { senderName: string; senderEmail: string; subject: string }): string {
  const sender = [e.senderName, isNotStated(e.senderEmail) || !e.senderEmail ? "" : `<${e.senderEmail}>`]
    .filter((s) => s && !isNotStated(s))
    .join(" ");
  const parts = ["Created from an email by AI Email-to-Case."];
  if (sender) parts.push(`From: ${sender}`);
  if (e.subject && !isNotStated(e.subject)) parts.push(`Subject: ${e.subject}`);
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
  const { data: row, error: rowErr } = await supabase
    .from("ai_email_extractions")
    .select("id, matched_case_id, result, applied_actions")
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

  // applied_actions is the idempotency marker. Without it a page reload (or a double click, or a retried
  // request) creates the SAME deadline as a second task on the case, and duplicate deadlines are how a
  // firm ends up doing the work twice or trusting the wrong date.
  const applied: string[] = Array.isArray(stored.applied_actions)
    ? (stored.applied_actions as unknown[]).filter((v): v is string => typeof v === "string")
    : [];
  if (applied.includes(actionKey)) {
    return Response.json(
      { error: "That task has already been created.", code: "already_applied", appliedActions: applied },
      { status: 409 }
    );
  }

  // RE-DERIVE the action from the STORED row. The request body carries only WHICH action, never WHAT it
  // does — so a caller cannot smuggle a title, a due date or a different case through this endpoint.
  const storedCandidates = ((stored.result ?? {}) as { candidates?: MatchCandidate[] }).candidates ?? [];
  const extraction = normalizeExtraction(stored.result, { candidates: storedCandidates });
  const action = extraction.actions.find((a) => a.key === actionKey && a.type === "create_task");
  if (!action || action.type !== "create_task") {
    return Response.json({ error: "That action is not available.", code: "bad_action" }, { status: 400 });
  }

  // tenant_id is stamped by the set_tenant_id trigger; created_by and assignee_id DEFAULT auth.uid()
  // (00002 lines 86-87), so the task lands on the confirming lawyer. Sending any of them from here would
  // be a client-supplied identity — the exact class of trust the 00004 signup hardening removed.
  const { data: task, error: taskErr } = await supabase
    .from("tasks")
    .insert({
      case_id: stored.matched_case_id,
      subject: truncate(action.title, MAX_TASK_TITLE_CHARS),
      due_date: action.dueDate, // null when the email stated no resolvable date — an honest empty, not today's date
      task_type: "deadline",
      status: "pending",
      notes: provenanceNote(extraction),
    })
    .select("id")
    .maybeSingle();

  if (taskErr || !task) {
    log.error("apply_task_insert_failed", { rid, code: taskErr?.code });
    return Response.json(
      { error: "Could not create the task. Please try again.", code: "db_unavailable", retryAfter: 15 },
      { status: 503, headers: { "Retry-After": "15" } }
    );
  }

  const taskId = (task as { id: string }).id;

  // Mark the action applied. Read-modify-write is acceptable here: the 409 above already blocks the
  // double-apply this could otherwise race with, and both writers would be the same user on the same row.
  const appliedActions = [...applied, actionKey];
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

  after(async () => {
    await recordFeatureAudit(supabase, "email_to_case", "apply", extractionId);
  });

  return Response.json({ ok: true, taskId, appliedActions });
}
