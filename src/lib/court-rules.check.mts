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
  countsShortPeriodInWorkingDays,
  daysUntil,
  parseIsoDay,
  toIsoDay,
  urgencyOf,
  BUILT_IN_RULES,
  COURT_CALENDARS,
  JURISDICTIONS,
  HOLIDAY_YEARS_COVERED,
  PUBLIC_HOLIDAYS,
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

// ── Free-zone short-period rule (RDC 2.13–2.14; ADGM CPR 2016 r. 6(2)) ──────────────────────────
// The substitution itself is confirmed from both rulebooks at source, so it stays. What it has to do as well
// is SAY SO: the rule's own words, the badge on the card and the stored `period_unit` all say calendar days,
// the arithmetic counts working days, and the two statements are both true only if the result reconciles
// them. The caveat is what reconciles them, so it is asserted here alongside every date.
{
  const r = computeDeadline({ eventDate: "2026-01-01", value: 3, unit: "calendar_days", jurisdiction: "difc" })!;
  check("DIFC: a 3-day period counts WORKING days", r.dueDate, "2026-01-06");
  check("...and the substitution is disclosed", r.caveats.includes("short_period_working_days"), true);
}
{
  const r = computeDeadline({ eventDate: "2026-01-01", value: 6, unit: "calendar_days", jurisdiction: "difc" })!;
  check("DIFC: a 6-day period counts EVERY day", r.rawDueDate, "2026-01-07");
  check("...and a 6-day period claims no substitution", r.caveats.includes("short_period_working_days"), false);
}
{
  // 5 is the boundary both rulebooks name ("5 days or less"), so it is the value an off-by-one lands on.
  // Thu 1 Jan 2026 is itself a holiday; the count runs Fri 2, Mon 5, Tue 6, Wed 7, Thu 8 — Friday is a
  // working day at ADGM under r. 2(f), which is the half of the rule an intuition about the Gulf week gets
  // wrong.
  const r = computeDeadline({ eventDate: "2026-01-01", value: 5, unit: "calendar_days", jurisdiction: "adgm" })!;
  check("ADGM: 5 days is the boundary and counts working days", r.dueDate, "2026-01-08");
  check("...and the substitution is disclosed", r.caveats.includes("short_period_working_days"), true);
}
{
  const r = computeDeadline({ eventDate: "2026-01-01", value: 3, unit: "calendar_days", jurisdiction: "dubai" })!;
  check("Onshore has no short-period rule: 3 days is calendar", r.rawDueDate, "2026-01-04");
  check("onshore raises no substitution caveat", r.caveats.includes("short_period_working_days"), false);
}
{
  // THE ONE THAT MATTERS. The period badge on the rule card and the arithmetic in the engine must be the
  // same decision, not two copies of a threshold — the card says "counted in working days" exactly when the
  // date was. Both sides are asked here, across every jurisdiction and every value either rulebook could
  // plausibly straddle, and the check fails the moment someone gives one of them its own copy.
  const disagreements: string[] = [];
  for (const j of JURISDICTIONS) {
    for (let value = 1; value <= 7; value++) {
      const badge = countsShortPeriodInWorkingDays({ value, unit: "calendar_days" }, j);
      const engine = computeDeadline({
        eventDate: "2026-01-01",
        value,
        unit: "calendar_days",
        jurisdiction: j,
      })!.caveats.includes("short_period_working_days");
      if (badge !== engine) disagreements.push(`${j}/${value}`);
    }
  }
  check("the badge and the arithmetic never disagree", disagreements, []);

  // A threshold with no instrument behind it is an unsourced claim, and this corpus's whole standard is that
  // unsourceable behaviour comes out. The pairing is not derivable from either field alone, so assert it.
  const unpaired = JURISDICTIONS.filter(
    (j) =>
      (COURT_CALENDARS[j].shortPeriodWorkingDaysMax > 0) !== (COURT_CALENDARS[j].shortPeriodCitation !== null)
  );
  check("every short-period threshold carries a citation, and vice versa", unpaired, []);
}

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

// ── Hours round DOWN, and say that they are approximate ─────────────────────────────────────────
// A period in hours runs from the MOMENT of the event and the form collects only a date, so the true expiry
// falls on one of two days. Rounding down picks the earlier: showing a date before the real limit costs an
// early filing, showing one after costs the filing.
//
// ⚠️ 48 is a MULTIPLE of 24, and multiples of 24 are exactly the values where rounding up and rounding down
// agree. This suite tested only that value, which is why it went on passing while `Math.ceil` was returning
// a date LATER than the true limit for every other input. Always test a value the two directions disagree on.
{
  const r = computeDeadline({ eventDate: "2026-01-05", value: 48, unit: "hours", jurisdiction: "abudhabi" })!;
  check("48 hours is 2 whole days", r.rawDueDate, "2026-01-07");
  check("the hours caveat is raised", r.caveats.includes("hours_from_event_time"), true);
}
{
  // 6 hours from an event on the 5th expires ON the 5th for any event before 18:00 — never the 6th.
  const r = computeDeadline({ eventDate: "2026-01-05", value: 6, unit: "hours", jurisdiction: "abudhabi" })!;
  check("a sub-day period does not roll into tomorrow", r.rawDueDate, "2026-01-05");
}
{
  // 36 hours is day+1, not day+2.
  const r = computeDeadline({ eventDate: "2026-01-05", value: 36, unit: "hours", jurisdiction: "abudhabi" })!;
  check("36 hours is 1 whole day, not 2", r.rawDueDate, "2026-01-06");
}

// ── The holiday table is actually CONSULTED ─────────────────────────────────────────────────────
// ⚠️ Every assertion in this section must FAIL if PUBLIC_HOLIDAYS is emptied. Before these existed, none
// did: replacing `isHoliday`'s body with `return false` — deleting the whole table's effect — still printed
// ALL PASS, and so did forcing `holidaysCoverRange` either way. The one check that mentioned holidays was
// tautological, re-deriving `holidaysComplete` from the same caveat array the engine sets it from, so it
// asserted that a thing equals itself.
//
// That matters because `docs/court-rules.md` says this table "needs a human once a year". The failure mode
// of a half-done annual edit is a deadline that is quietly too SHORT, reported with full confidence — which
// is the exact mock defect this feature was built to fix.
{
  // Eid Al Adha 2026: the public sector closed Mon 25 – Fri 29 May. A 3-working-day period from Thu 21 May
  // must step over that whole block plus the weekend. With no holiday table it would land on Tue 26 May.
  const r = computeDeadline({ eventDate: "2026-05-21", value: 3, unit: "working_days", jurisdiction: "dubai" })!;
  check("a working-day count steps over the Eid Al Adha block", r.dueDate, "2026-06-02");
}
{
  // Eid Al Etihad, Wed 2 – Thu 3 Dec 2026. A calendar-day period landing on the 2nd must roll past BOTH days
  // to Friday the 4th, which is a working day in Dubai (the weekend here is Sat/Sun). Without the holiday
  // table the answer stays on the 2nd, a day the registry is shut.
  const r = computeDeadline({ eventDate: "2026-11-02", value: 30, unit: "calendar_days", jurisdiction: "dubai" })!;
  check("a deadline landing on a holiday rolls forward", r.rawDueDate, "2026-12-02");
  check("...past the whole holiday block", r.dueDate, "2026-12-04");
  check("...and the roll is disclosed", r.caveats.includes("rolled_forward"), true);
  // Friday is a working day in Dubai but a HALF one — the filing counter shuts around 11:30, so the limit
  // expires hours earlier than the date alone implies, and the result must say so.
  check("...and a Friday landing raises the half-day caveat", r.caveats.includes("half_day"), true);
}
{
  // An UNCOVERED year must say so rather than silently skipping nothing.
  const r = computeDeadline({ eventDate: "2030-03-01", value: 10, unit: "working_days", jurisdiction: "dubai" })!;
  check("an uncovered year raises the caveat", r.caveats.includes("holidays_unknown"), true);
  check("...and holidaysComplete follows it", r.holidaysComplete, false);
}
{
  // ...but a unit that never consults intervening days must NOT be warned about a gap it cannot have used.
  // 60 calendar days from 1 Aug 2026 lands on 30 Sep, nowhere near the 20–31 Aug pending window.
  const r = computeDeadline({ eventDate: "2026-08-01", value: 60, unit: "calendar_days", jurisdiction: "dubai" })!;
  check("a calendar-day period is not warned about a mid-span gap", r.caveats.includes("holidays_unknown"), false);
  check("...and its date is unaffected", r.dueDate, "2026-09-30");
}
{
  // A working-day count DOES consult every intervening day, so the same window is a real caveat for it.
  const r = computeDeadline({ eventDate: "2026-08-18", value: 5, unit: "working_days", jurisdiction: "dubai" })!;
  check("a working-day count IS warned about a mid-span gap", r.caveats.includes("holidays_unknown"), true);
}

// ── The holiday DATA is internally consistent ───────────────────────────────────────────────────
// Declaring a year covered without listing its holidays is the specific half-done edit that produces a
// confidently-wrong short deadline: `holidaysCoverRange` returns true, no caveat is raised, and nothing is
// skipped. Neither half of the pair is checkable from the other, so assert the pairing itself.
{
  const declaredButEmpty = HOLIDAY_YEARS_COVERED.filter((y) => (PUBLIC_HOLIDAYS[y]?.length ?? 0) === 0);
  check("every covered year has a non-empty holiday list", declaredButEmpty, []);

  const listedButNotDeclared = Object.keys(PUBLIC_HOLIDAYS)
    .map(Number)
    .filter((y) => !HOLIDAY_YEARS_COVERED.includes(y));
  check("every year with a holiday list is declared covered", listedButNotDeclared, []);

  const malformed = Object.entries(PUBLIC_HOLIDAYS).flatMap(([year, days]) =>
    days.filter((d) => !parseIsoDay(d) || !d.startsWith(`${year}-`))
  );
  check("every holiday is a valid date inside its own year", malformed, []);
}

// ── daysUntil compares CALENDAR DAYS, not instants ──────────────────────────────────────────────
{
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
  check("today is 0 days away, not -1", daysUntil(today), 0);
  check("urgency(0) is 'today', not 'overdue'", urgencyOf(0), "today");
  check("urgency(-1) is 'overdue'", urgencyOf(-1), "overdue");
  // An unreadable date is its own state. Returning 0 here made it collide with "due today", so a corrupt
  // row rendered an urgent red badge for a deadline that does not exist.
  check("an unparseable date is null, not 0", daysUntil("10005-12-31"), null);
  check("urgency(null) is 'unknown', not 'today'", urgencyOf(null), "unknown");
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

// ── Every year this module emits is four digits, and every year it accepts is a real one ────────
// A date input has no lower bound unless one is set and it zero-pads what is typed, so "2026" mistyped as
// "202" arrives as the well-formed "0202-09-06". Every step after that used to succeed — it parsed, it
// computed, it saved — while `toIsoDay` emitted a three-digit year that `ISO_DAY` and `formatIsoDay` both
// refuse, so the screen showed "Deadline:" with nothing after it beside "overdue by 666,173 days", and the
// same string went onto a live matter as a perfectly valid Postgres date.
{
  // The formatter is now total over the years the module admits: pad the year, not only the month and day.
  // This one fails on the raw interpolation that shipped.
  check("toIsoDay pads a short year", toIsoDay(new Date(Date.UTC(202, 8, 6))), "0202-09-06");
  check("toIsoDay round-trips through parseIsoDay", toIsoDay(parseIsoDay("2026-09-06")!), "2026-09-06");

  // ...and a year no answer could be true of is refused at the boundary rather than computed from.
  check("a mistyped year is refused, not computed", parseIsoDay("0202-09-06"), null);
  check(
    "...on the calculate path",
    computeDeadline({ eventDate: "0202-09-06", value: 30, unit: "calendar_days", jurisdiction: "dubai" }),
    null
  );
  check("...and reading one back is unknown, not overdue", daysUntil("0202-09-06"), null);
  // The floor itself is admitted, not refused: a guard that quietly moved the boundary a year in would be a
  // second bug wearing the first one's clothes.
  check("the floor year itself is accepted", toIsoDay(parseIsoDay("1000-01-01")!), "1000-01-01");
  check("the ceiling year itself is accepted", toIsoDay(parseIsoDay("9999-12-31")!), "9999-12-31");
}
{
  // The other end, which no input validation could catch: the event date is reasonable and the ANSWER leaves
  // the four-digit range. A six-year DIFC limitation from 9999 lands in 10005, which `ISO_DAY` refuses — so
  // it would render as a blank date on every screen while sitting on the matter as a real row.
  check(
    "a result past the four-digit year range is refused",
    computeDeadline({ eventDate: "9999-01-01", value: 6, unit: "years", jurisdiction: "difc" }),
    null
  );
  // ...but only the ones that actually leave it. A far-future date that still fits must compute normally,
  // otherwise the guard is just a smaller ceiling than it claims.
  check(
    "a far-future result inside the range still computes",
    computeDeadline({ eventDate: "9990-01-01", value: 6, unit: "years", jurisdiction: "difc" })?.rawDueDate,
    "9996-01-01"
  );
}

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
