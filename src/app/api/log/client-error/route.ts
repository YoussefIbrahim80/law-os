// POST /api/log/client-error  { feature, action, code?, message? }
//
// §5 client onboarding writes straight from the browser to PostgREST — there is no server route in the
// feature, which is why §8 and §9 got structured logs and this did not. A failed onboarding write showed
// the user a banner and told the operator nothing at all.
//
// This is the missing half: a deliberately tiny sink so a browser-side failure reaches the same
// JSON-line log (and the same ERROR_WEBHOOK_URL) as every server route.
//
// Constraints that make it safe to expose:
//   - AUTHENTICATED ONLY. An anonymous endpoint that forwards attacker-supplied text to the firm's alerting
//     webhook is a relay, not a log.
//   - The tenant is resolved SERVER-SIDE from the session, never taken from the body, so one firm's errors
//     cannot be attributed to another.
//   - `feature` and `action` are matched against a fixed allow-list, and `code` against a strict pattern, so
//     the high-cardinality fields an alerting system groups on cannot be filled with arbitrary text.
//   - `message` is truncated hard. It exists for a Postgres message like "permission denied for table
//     onboarding_steps"; it is NOT a place for form values, so callers pass an error's message and nothing
//     the user typed. Logging PII would be a compliance problem, not a debugging aid.

import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { log, newRequestId } from "@/lib/log";

export const runtime = "nodejs";

/** Only these may appear as `feature`/`action` — the fields a dashboard groups by. */
// ⚠️ These two sets are the server half of the union in src/lib/ui/report-error.ts. A value present in only
// one place is rejected with 400 and the failure it was reporting is lost silently, so widen BOTH together.
const FEATURES = new Set(["onboarding", "onboarding_templates", "court_rules"]);
const ACTIONS = new Set([
  "load",
  "create",
  "toggle_step",
  "save_step",
  "delete_step",
  "move_step",
  "delete",
  "set_default",
  "duplicate",
  // §3 court rules
  "calculate",
  "attach_deadline",
  "create_rule",
  "save_rule",
  "delete_rule",
  "delete_deadline",
]);
const CODE_RE = /^[A-Za-z0-9_]{1,16}$/;
const MAX_MESSAGE = 200;

export async function POST(request: NextRequest) {
  const rid = newRequestId();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    feature?: unknown;
    action?: unknown;
    code?: unknown;
    message?: unknown;
  } | null;

  const feature = typeof body?.feature === "string" && FEATURES.has(body.feature) ? body.feature : null;
  const action = typeof body?.action === "string" && ACTIONS.has(body.action) ? body.action : null;
  if (!feature || !action) {
    return Response.json({ error: "Unknown event.", code: "bad_request" }, { status: 400 });
  }
  const code = typeof body?.code === "string" && CODE_RE.test(body.code) ? body.code : null;
  const message =
    typeof body?.message === "string" ? body.message.slice(0, MAX_MESSAGE) : null;

  // From the SESSION, never the body.
  const { data: tenantId } = await supabase.rpc("get_user_tenant_id");

  log.error("client_error", {
    rid,
    feature,
    action,
    code,
    message,
    tenantId: typeof tenantId === "string" ? tenantId : null,
    userId: user.id,
  });

  // 204: the browser has nothing to do with the answer, and a body would invite callers to branch on it.
  return new Response(null, { status: 204 });
}
