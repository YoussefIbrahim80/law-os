// Minimal structured (JSON-line) logger for the server routes.
//
// Replaces bare `console.error("string", e)` so a multi-tenant deploy can correlate a firm's failed
// request to its logs (tenantId + action + requestId + code) and aggregate on error codes. Emits one
// JSON object per line to stdout/stderr — pick it up with the host's log drain, or wire an error tracker
// (Sentry etc.) at the single hook point below when a DSN is configured. No external dependency.

type LogContext = Record<string, unknown>;

function emit(level: "info" | "warn" | "error", event: string, ctx?: LogContext): void {
  let line: string;
  try {
    line = JSON.stringify({ level, event, ts: new Date().toISOString(), ...ctx });
  } catch {
    line = JSON.stringify({ level, event, ts: new Date().toISOString(), ctxError: "unserializable" });
  }
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
  // Error-tracker hook: when ERROR_WEBHOOK_URL is set, forward error events to an external collector
  // (Sentry webhook / log-drain HTTP endpoint / on-call alert) so spend/audit/security degradations don't
  // sit unseen in stdout. Fire-and-forget — never affects the request. The context we log is codes + ids
  // only (no contract text / PII / secrets), so forwarding the same line is safe.
  if (level === "error" && process.env.ERROR_WEBHOOK_URL) {
    try {
      void fetch(process.env.ERROR_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: line,
      }).catch(() => {});
    } catch {
      /* fetch unavailable / bad URL — never throw from the logger */
    }
  }
}

export const log = {
  info: (event: string, ctx?: LogContext) => emit("info", event, ctx),
  warn: (event: string, ctx?: LogContext) => emit("warn", event, ctx),
  error: (event: string, ctx?: LogContext) => emit("error", event, ctx),
};

/** Short correlation id for one request, threaded through a route's log lines. */
export function newRequestId(): string {
  return crypto.randomUUID().slice(0, 8);
}
