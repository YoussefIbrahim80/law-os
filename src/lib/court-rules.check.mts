/**
 * Regression checks for the §3 deadline engine.
 *
 *     npx tsx src/lib/court-rules.check.mts
 *
 * There is no test framework in this repo and this file does not add one — it is a plain script with
 * assertions, run by hand and in review. It exists because this engine is the one place in the product
 * where a quiet arithmetic mistake becomes a missed filing date, and because the four defects it guards
 * against were all shipped at once in the version it replaced:
 *
 *   1. the answer depended on the reader's timezone,
 *   2. every period was counted in business days,
 *   3. the weekend was the pre-2022 Friday/Saturday,
 *   4. "OVERDUE" appeared at 04:00 Gulf time on the morning a filing was actually due.
 *
 * Run it under several timezones before trusting a change to the arithmetic:
 *
 *     for TZ in Asia/Dubai America/New_York Pacific/Kiritimati UTC; do TZ=$TZ npx tsx src/lib/court-rules.check.mts; done
 */

import {
  addMonths,
  computeDeadline,
  daysUntil,
  parseIsoDay,
  toIsoDay,
  urgencyOf,
  BUILT_IN_RULES,
  JURISDICTIONS,
} from "./court-rules";

let failures = 0;

function check(name: string, got: unknown, want: unknown): void {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}\n         got  ${JSON.stringify(got)}\n         want ${JSON.stringify(want)}`);
  }
}

console.log(`\n§3 deadline engine — TZ=${process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone}\n`);

// ── Timezone independence ───────────────────────────────────────────────────────────────────────
// The headline defect. These expectations are absolute, so running this file under a different TZ is
// itself the test: the same three inputs must produce the same three dates everywhere on earth.
check(
  "5 working days from 2026-08-05 (Dubai)",
  computeDeadline({ eventDate: "2026-08-05", value: 5, unit: "working_days", jurisdiction: "dubai" })?.dueDate,
  "2026-08-12"
);
check(
  "30 calendar days from 2026-01-01 (federal), before roll-forward",
  computeDeadline({ eventDate: "2026-01-01", value: 30, unit: "calendar_days", jurisdiction: "federal" })?.rawDueDate,
  "2026-01-31"
);
check(
  "6-year DIFC limitation from 2026-03-15",
  computeDeadline({ eventDate: "2026-03-15", value: 6, unit: "years", jurisdiction: "difc" })?.rawDueDate,
  "2032-03-15"
);

// ── The day of the triggering event is not counted (Art. 12(1)) ─────────────────────────────────
check(
  "1 calendar day from a Monday is the Tuesday",
  computeDeadline({ eventDate: "2026-01-05", value: 1, unit: "calendar_days", jurisdiction: "federal" })?.dueDate,
  "2026-01-06"
);

// ── Roll-forward onto the next working day ──────────────────────────────────────────────────────
{
  const r = computeDeadline({ eventDate: "2026-01-01", value: 30, unit: "calendar_days", jurisdiction: "federal" })!;
  check("a Saturday deadline rolls to Monday", r.dueDate, "2026-02-02");
  check("the roll is disclosed", r.caveats.includes("rolled_forward"), true);
  check("the raw date is kept for the explanation", r.rawDueDate, "2026-01-31");
}

// ── Free-zone short-period rule (RDC 2.13/2.14 and the ADGM equivalent) ─────────────────────────
check(
  "DIFC: a 3-day period counts WORKING days",
  computeDeadline({ eventDate: "2026-01-01", value: 3, unit: "calendar_days", jurisdiction: "difc" })?.dueDate,
  "2026-01-06"
);
check(
  "DIFC: a 6-day period counts EVERY day",
  computeDeadline({ eventDate: "2026-01-01", value: 6, unit: "calendar_days", jurisdiction: "difc" })?.rawDueDate,
  "2026-01-07"
);
check(
  "Onshore has no short-period rule: 3 days is calendar",
  computeDeadline({ eventDate: "2026-01-01", value: 3, unit: "calendar_days", jurisdiction: "dubai" })?.rawDueDate,
  "2026-01-04"
);

// ── Fixed-length months onshore (Art. 12(5)) vs calendar months in the free zones ───────────────
check(
  "onshore: 1 month is a fixed 30 days",
  computeDeadline({ eventDate: "2026-01-31", value: 1, unit: "months", jurisdiction: "federal" })?.rawDueDate,
  "2026-03-02"
);
check(
  "free zone: 1 month is the equivalent day, clamped",
  computeDeadline({ eventDate: "2026-01-31", value: 1, unit: "months", jurisdiction: "difc" })?.rawDueDate,
  "2026-02-28"
);
check("addMonths clamps 31 Jan + 1", toIsoDay(addMonths(parseIsoDay("2026-01-31")!, 1)), "2026-02-28");

// ── Hours are flagged, never silently treated as midnight-to-midnight days ──────────────────────
{
  const r = computeDeadline({ eventDate: "2026-01-05", value: 48, unit: "hours", jurisdiction: "abudhabi" })!;
  check("48 hours rounds up to 2 days", r.rawDueDate, "2026-01-07");
  check("the hours caveat is raised", r.caveats.includes("hours_from_event_time"), true);
}

// ── Honesty about holiday coverage ──────────────────────────────────────────────────────────────
{
  const r = computeDeadline({ eventDate: "2026-01-01", value: 30, unit: "calendar_days", jurisdiction: "federal" })!;
  const covered = r.caveats.includes("holidays_unknown") === false;
  check(
    "holidaysComplete agrees with the caveat",
    r.holidaysComplete,
    covered
  );
}

// ── daysUntil compares CALENDAR DAYS, not instants ──────────────────────────────────────────────
{
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
  check("today is 0 days away, not -1", daysUntil(today), 0);
  check("urgency(0) is 'today', not 'overdue'", urgencyOf(0), "today");
  check("urgency(-1) is 'overdue'", urgencyOf(-1), "overdue");
}

// ── Bad input is refused, never rolled over into a plausible wrong date ─────────────────────────
check(
  "31 February is refused",
  computeDeadline({ eventDate: "2026-02-31", value: 5, unit: "calendar_days", jurisdiction: "dubai" }),
  null
);
check(
  "a zero period is refused",
  computeDeadline({ eventDate: "2026-01-01", value: 0, unit: "calendar_days", jurisdiction: "dubai" }),
  null
);

// ── Catalogue integrity ─────────────────────────────────────────────────────────────────────────
{
  const keys = BUILT_IN_RULES.map((r) => r.key);
  check("no duplicate rule keys", keys.filter((k, i) => keys.indexOf(k) !== i), []);
  check(
    "every rule has text in both languages",
    BUILT_IN_RULES.filter((r) => !r.titleEn.trim() || !r.titleAr.trim()).map((r) => r.key),
    []
  );
  check(
    "every source URL is http(s)",
    BUILT_IN_RULES.filter((r) => r.sourceUrl && !/^https?:\/\//.test(r.sourceUrl)).map((r) => r.key),
    []
  );
  check(
    "every jurisdiction has at least one rule",
    JURISDICTIONS.filter((j) => !BUILT_IN_RULES.some((r) => r.jurisdiction === j)),
    []
  );
  check(
    "every rule key is prefixed with its own jurisdiction",
    BUILT_IN_RULES.filter((r) => !r.key.startsWith(`${r.jurisdiction}/`)).map((r) => r.key),
    []
  );
  // Every period must be computable — a rule offering "Calculate" that returns null would be a dead button.
  check(
    "every rule with a period computes",
    BUILT_IN_RULES.filter(
      (r) =>
        r.period &&
        !computeDeadline({
          eventDate: "2026-06-01",
          value: r.period.value,
          unit: r.period.unit,
          jurisdiction: r.jurisdiction,
        })
    ).map((r) => r.key),
    []
  );
}

console.log(
  failures === 0 ? `\nALL PASS (${BUILT_IN_RULES.length} rules in the catalogue)\n` : `\n${failures} FAILURE(S)\n`
);
process.exit(failures === 0 ? 0 : 1);
