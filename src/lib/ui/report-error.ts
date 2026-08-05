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
export function reportClientError(
  feature: "onboarding" | "onboarding_templates" | "court_rules",
  action:
    | "load"
    | "create"
    | "toggle_step"
    | "save_step"
    | "delete_step"
    | "move_step"
    | "delete"
    | "set_default"
    | "duplicate"
    // §3 court rules
    | "calculate"
    | "attach_deadline"
    | "create_rule"
    | "save_rule"
    | "delete_rule"
    | "delete_deadline",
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
