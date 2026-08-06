/**
 * Report a browser-side failure to the server log.
 *
 * The §5 pages write directly to PostgREST, so nothing they do passes through a server route — which meant
 * a failing write produced a banner for the user and no signal at all for whoever operates the app. This
 * sends the SHAPE of the failure (which feature, which action, the Postgres/PostgREST code) to
 * /api/log/client-error, which drops it into the same JSON-line log and ERROR_WEBHOOK_URL as every route.
 *
 * Deliberately unawaited and never throwing: telling the operator is strictly secondary to telling the
 * user, so a beacon that fails, or a browser that navigates away mid-flight, must not affect the handler
 * that called it. `keepalive` lets it survive the navigation.
 *
 * NEVER pass anything the user typed. `message` is for an error's own text; step titles, notes and client
 * names are the firm's data and do not belong in an operations log.
 */
/**
 * The allow-list, ONCE.
 *
 * The route validates `feature`/`action` against a fixed set, because they are the high-cardinality fields
 * an alerting dashboard groups on and must not be fillable with arbitrary text. That set used to be written
 * out twice — a TypeScript union here and two `Set` literals in the route — held together by a comment
 * asking whoever widened one to remember the other.
 *
 * TypeScript could only ever catch that in ONE direction. Adding a value to the route's Set without adding
 * it to the union is a compile error at the call site; adding it to the union without the Set compiles
 * cleanly and is rejected at runtime with a 400 — losing exactly the failure report it was added to send,
 * silently, which is the direction that matters. Deriving both from these arrays makes the two halves the
 * same object rather than two objects a comment asks you to keep in step.
 */
export const ERROR_FEATURES = ["onboarding", "onboarding_templates", "court_rules"] as const;

export const ERROR_ACTIONS = [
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
  "update_deadline",
] as const;

export type ErrorFeature = (typeof ERROR_FEATURES)[number];
export type ErrorAction = (typeof ERROR_ACTIONS)[number];

export function reportClientError(
  feature: ErrorFeature,
  action: ErrorAction,
  err: { code?: string | null; message?: string | null } | null | undefined
): void {
  try {
    void fetch("/api/log/client-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        feature,
        action,
        code: err?.code ?? null,
        message: err?.message ?? null,
      }),
    }).catch(() => {});
  } catch {
    /* fetch unavailable — never throw from the reporter */
  }
}
