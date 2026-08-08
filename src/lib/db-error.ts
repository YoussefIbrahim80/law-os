/**
 * Turning a Postgres/PostgREST error into copy a lawyer can act on — the part that is the same everywhere.
 *
 * The CODE is the contract; the English message that travels with it is a LAST resort, not the primary
 * channel. It cannot be localized, so on /ar it drops raw database text ("column … does not exist",
 * "deadlock detected") into an RTL panel, and it changes with any database tweak.
 *
 * §5 and §3 each grew their own copy of this — `friendlyError` in onboarding.ts and `friendlyRuleError` in
 * court-rules.ts — with a byte-identical `Translator` type and bodies differing in two tokens, plus the same
 * 42703/PGRST204/PGRST205/42883/PGRST202/40P01/40001 arms duplicated with their comments. Duplicating the
 * SHAPE is harmless; duplicating the CODE TABLE is not, because the arms are shared knowledge about
 * Postgres, and a gap in one copy is invisible from the other. That is not hypothetical: §3's mapper was
 * missing `42501`, so a lost table GRANT told the user "Could not save. Try again." on a fault that never
 * heals — while the read path in the same feature already classified 42501 as permanent.
 *
 * The FEATURE-SPECIFIC part stays with the feature: each passes its own `mapper`, because CR001/CR002/CR004
 * mean nothing outside court rules and 23505 means something different in each.
 */

/** The minimum of next-intl's translator this needs. Typed structurally so the module stays free of a
 *  React/next-intl import and can be called from a page, a helper, or a plain script. */
export type Translator = {
  (key: string, values?: Record<string, string | number | Date>): string;
  has: (key: string) => boolean;
};

/**
 * The codes whose meaning is the same in every feature.
 *
 * Split by what the user should DO about it, which is the only distinction that changes their next action:
 *
 *  - MIGRATION_REQUIRED — a missing column (42703 / PGRST204), table (PGRST205) or function (42883 /
 *    PGRST202). A permanent operator fault: telling the user to "try again shortly" sends them into a retry
 *    loop over a schema that will never heal on its own (the §9 lesson).
 *  - NOT_PERMITTED — 42501, which is either a missing GRANT or an RLS denial. Also permanent for this user,
 *    and deliberately NOT worded as a migration: an RLS denial is not a missing migration, and sending an
 *    administrator after one would send them after the wrong thing.
 *  - RETRYABLE — 40P01 (deadlock) and 40001 (serialization failure). Genuinely transient, which is the
 *    opposite advice to both of the above.
 */
export function sharedDbErrorKey(code: string | null | undefined): string | null {
  switch (code) {
    case "42703":
    case "PGRST204":
    case "PGRST205":
    case "42883":
    case "PGRST202":
      return "errorMigrationRequired";
    case "42501":
      return "errorNotPermitted";
    case "40P01":
    case "40001":
      return "errorRetry";
    default:
      return null;
  }
}

/**
 * Render an error as localized copy.
 *
 * `mapper` runs FIRST so a feature can give a shared code a more specific meaning in its own context; the
 * shared table is the fallback, not an override.
 *
 * `t.has` guards every lookup because the caller's namespace may not define every key a mapper can name
 * (`onboarding.templates` deliberately carries only a few). A missing key would otherwise render next-intl's
 * fallback — the raw key path — which is worse than the English message it replaced.
 */
export function friendlyDbError(
  err: { code?: string | null; message?: string } | null | undefined,
  t: Translator,
  mapper: (code: string | null | undefined) => string | null,
  fallbackKey: string = "errorSave"
): string {
  const key = err ? (mapper(err.code) ?? sharedDbErrorKey(err.code)) : null;
  if (key && t.has(key)) return t(key);
  if (t.has(fallbackKey)) return t(fallbackKey);
  return err?.message ?? "";
}
