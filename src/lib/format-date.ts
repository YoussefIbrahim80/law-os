/**
 * Locale-aware date formatting shared by the dashboard pages.
 *
 * Both helpers encode a bug that has been fixed twice in this codebase, so they live in one place now:
 *
 *  - A date is NEVER forced to `dir="ltr"`. Doing so on an Arabic locale scrambles it — the §8 bug that
 *    rendered "62026/7/". The month-NAME format ("6 يوليو 2026") reads correctly without any direction
 *    override, which numeric d/m/y does not.
 *  - A DATE-ONLY value is parsed and formatted in UTC. `new Date("2026-08-01")` is UTC midnight, so
 *    formatting it in a negative-offset timezone renders 31 July — and a due date that shows a day early is
 *    a missed deadline.
 */

/** A stored TIMESTAMP (created_at, completed_at), in a month-name format. */
export function formatTimestamp(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar" : locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

/** A DATE-ONLY value (`YYYY-MM-DD`: a due date, a start date), formatted in UTC. */
export function formatIsoDay(value: string, locale: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return "";
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar" : locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/**
 * Today as `YYYY-MM-DD` from LOCAL calendar parts.
 *
 * NOT `toISOString().slice(0, 10)`: that is the UTC date, which in the Gulf (UTC+4) is yesterday for the
 * four hours after midnight local — so a checklist started today would be stored as having started
 * yesterday, and every offset-derived due date with it.
 */
export function todayIsoDay(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
