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
 * It has since grown two sections that are not about arithmetic, for the same underlying reason. One asserts
 * that a calculation read back out of history carries the same qualifications the calculator gave — the risk
 * there is not a wrong date but a silently more confident one. The other asserts that the corpus verification
 * date is a working mechanism rather than a decoration, because a stale legal citation reads exactly like a
 * fresh one.
 *
 * It has since grown four more, each one a claim the corpus makes that nothing was checking, and each one
 * added only after the claim had already failed in production shape. A verified title too long for the column
 * it is COPIED into, so Add-to-case failed on /en and succeeded on /ar for the same rule. A deadline identity
 * read off a per-forum key, so one federal provision attached itself to a matter five indistinguishable
 * times. A division that a rule's badge names while the rule's own durable text does not, which leaves a
 * 14-day date sitting beside a 28-day one on a matter with nothing to tell them apart six months later. And
 * the forum GROUPING that fixed the second of those, which is a claim about `COURT_CALENDARS` in a different
 * file that two docblocks said in the present tense was asserted HERE, while `deadlineCalendarShape` sat
 * exported with zero callers.
 *
 * ⚠️ ONE OF THOSE FINDINGS WAS IN THIS FILE, AND IT IS THE ONE TO READ BEFORE ADDING AN ASSERTION HERE. The
 * expansion section selected its subject set with `r.key.includes("/ps")`. `abudhabi/a10` is a personal-status
 * rule whose key contains no `/ps`, so the check whose stated purpose is "no personal-status rule lands in a
 * free zone" was reading a set that contained no hand-written rule at all — it would have printed `ok` while
 * a DIFC personal-status entry shipped. An assertion that infers meaning from the SHAPE of a string tests the
 * shape and not the meaning. Nothing here may choose what it is asserting about that way: the fields that
 * CARRY the meaning (`subject`, `provisionId`, `track`) are what to read, and where no such field exists the
 * assertion has to say plainly what it does not cover.
 *
 * Run it under several timezones before trusting a change to the arithmetic:
 *
 *     for TZ in Asia/Dubai America/New_York Pacific/Kiritimati UTC; do TZ=$TZ npx tsx src/lib/court-rules.check.mts; done
 */

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  addDays,
  addMonths,
  caveatsForStoredCalc,
  computeDeadline,
  composeDeadlineDescription,
  corpusIsStale,
  countsShortPeriodInWorkingDays,
  daysUntil,
  deadlineCalendarShape,
  deadlineIdentity,
  deadlineSourceKey,
  isJurisdiction,
  isSafeSourceUrl,
  parseIsoDay,
  ruleIdentity,
  subjectOf,
  toIsoDay,
  CASE_TYPE_SUBJECT,
  courtRuleCoverageForCaseType,
  ruleTitleIsFallback,
  deadlineTitleIsFallback,
  urgencyOf,
  BUILT_IN_RULES,
  DESCRIPTION_OVERHEAD_BUDGET,
  DURABLE_TEXT_LIMITS,
  RULE_TRACKS,
  SUBJECTS,
  CORPUS_STALE_AFTER_DAYS,
  CORPUS_VERIFIED_AS_OF,
  COURT_CALENDARS,
  JURISDICTIONS,
  HOLIDAY_YEARS_COVERED,
  PUBLIC_HOLIDAYS,
} from "./court-rules";
import type { BuiltInRule, DeadlineCaveat, Jurisdiction, PeriodUnit, RuleTrack } from "./court-rules";
// The renderer the description's two interpolated dates actually go through. Imported rather than restated
// for the same reason `isSafeSourceUrl` is: a second expression of "how long is a formatted date" is a second
// thing that can disagree with the product, and the copy that disagrees silently is the one in the test.
import { formatIsoDay } from "./format-date";
// Imported so the assertion below can drive the SHIPPED composer rather than a reconstruction of it.
import { createTranslator } from "next-intl";
import enMessages from "../i18n/messages/en.json" with { type: "json" };
import arMessages from "../i18n/messages/ar.json" with { type: "json" };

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

// ── A stored calculation says what the fresh one said ───────────────────────────────────────────
// `caveatsForStoredCalc` re-derives four of the five qualifications from the columns a `court_rule_calcs`
// row already holds, so the history list can render a past answer as completely as the calculator rendered
// it. The risk it carries is drift: the derivation lives in one function and the engine's own decisions live
// in another, and nothing in the type system ties them together. So the first assertion below is not a
// handful of examples, it is the whole cross-product — if either side ever gains a condition the other does
// not, this fails.
//
// THE UNIT LIST IS KEYED BY `PeriodUnit` SO A SIXTH UNIT CANNOT BE ADDED SILENTLY. As a bare array this
// compiled unchanged when the union grew, so a new unit's branch was simply never crossed with
// `caveatsForStoredCalc` and the assertion stayed green over a gap — the same open closed-set that
// `PROBE_VALUES_BY_UNIT` closes for the divergence sweep further down this file. A `Record` fails to compile
// instead, which is the only form of "you must decide" that survives a hurried edit.
{
  // Values unchanged from when this was a flat array — a `Record` was the point, not new coverage. Changing
  // what is probed in the same edit that changes how it is declared would hide one behind the other.
  const PROBE_PERIODS_BY_UNIT: Record<PeriodUnit, readonly number[]> = {
    calendar_days: [3, 5, 6, 30],
    hours: [6, 48],
    working_days: [3, 10],
    months: [1],
    years: [2],
  };
  const units: readonly (readonly [number, PeriodUnit])[] = (
    Object.entries(PROBE_PERIODS_BY_UNIT) as [PeriodUnit, readonly number[]][]
  ).flatMap(([unit, values]) => values.map((v) => [v, unit] as const));
  // Dates chosen to land on every interesting shape: the New Year holiday, the Eid Al Adha block, a
  // roll-forward onto a Friday, the unannounced-holiday window, and a year with no published list at all.
  const eventDates = ["2026-01-01", "2026-05-21", "2026-08-18", "2026-11-02", "2030-03-01"];

  const drift: string[] = [];
  for (const j of JURISDICTIONS) {
    for (const [value, unit] of units) {
      for (const eventDate of eventDates) {
        const fresh = computeDeadline({ eventDate, value, unit, jurisdiction: j });
        if (!fresh) continue;
        // Exactly the row the calculate path writes, built from the result rather than by hand — a stored
        // row is this and nothing more, which is the claim being tested.
        const derived = caveatsForStoredCalc({
          jurisdiction: j,
          due_date: fresh.dueDate,
          period_value: value,
          period_unit: unit,
          holidays_complete: fresh.holidaysComplete,
        });
        // `rolled_forward` is the one the row cannot carry: it compares the raw date with the final one and
        // only the final one is stored. Everything else must match, IN ORDER, so the two render identically
        // rather than merely agreeing on a set.
        const expected = fresh.caveats.filter((c) => c !== "rolled_forward");
        if (JSON.stringify(derived) !== JSON.stringify(expected)) {
          drift.push(`${j}/${value} ${unit}/${eventDate}: ${JSON.stringify(derived)} ≠ ${JSON.stringify(expected)}`);
        }
      }
    }
  }
  check("a stored row re-derives exactly the caveats the calculation gave", drift, []);
}
{
  // Friday 4 December 2026 — the date the Eid Al Etihad roll-forward above lands on. In Dubai Friday is a
  // working day but a HALF one, so the deadline expires hours before the date implies and the row must say
  // so. This is the assertion that fails if the derivation reads the weekday and forgets the calendar.
  const friday = {
    jurisdiction: "dubai",
    due_date: "2026-12-04",
    period_value: 30,
    period_unit: "calendar_days",
    holidays_complete: true,
  };
  check("a Friday-landing Dubai row raises the half-day caveat", caveatsForStoredCalc(friday), ["half_day"]);
  // The same Friday at the DIFC Registry, which runs Monday to Friday 08:30–16:00. Same weekday, same date,
  // no caveat — the answer comes from `COURT_CALENDARS`, not from the day number.
  check(
    "...but the same Friday at the DIFC does not",
    caveatsForStoredCalc({ ...friday, jurisdiction: "difc" }),
    []
  );
  // Sharjah's four-day week: Friday is not a working day at all there, so a stored row could not legitimately
  // hold this date — and the half-day claim would be wrong twice over if it fired anyway.
  check(
    "...nor does a jurisdiction where Friday is not worked at all",
    caveatsForStoredCalc({ ...friday, jurisdiction: "sharjah" }),
    []
  );
}
{
  // An hours row. The period ran from the MOMENT of the event and the form collected only a date, so the
  // stored date is the earlier of the two days the true expiry could fall on — the qualification is the part
  // of the answer the date column cannot carry, and it survives into the history list.
  check(
    "an hours row keeps the from-the-moment-of-the-event caveat",
    caveatsForStoredCalc({
      jurisdiction: "abudhabi",
      due_date: "2026-01-07",
      period_value: 48,
      period_unit: "hours",
      holidays_complete: true,
    }),
    ["hours_from_event_time"]
  );
  // A DIFC three-day period was counted in working days under RDC 2.13–2.14 although the rule says calendar
  // days, and `period_unit` deliberately stores what the INSTRUMENT says. Without this caveat the history row
  // shows a date the stored unit does not explain.
  check(
    "a short free-zone period keeps the working-days substitution",
    caveatsForStoredCalc({
      jurisdiction: "difc",
      due_date: "2026-01-06",
      period_value: 3,
      period_unit: "calendar_days",
      holidays_complete: true,
    }),
    ["short_period_working_days"]
  );
  // The one caveat that must NOT be re-derived. `HOLIDAY_YEARS_COVERED` only grows, so deriving this would
  // retroactively upgrade an answer that was genuinely uncertain when it was given. It comes off the column.
  check(
    "holidays_unknown comes off the stored column, not off today's table",
    caveatsForStoredCalc({
      jurisdiction: "dubai",
      due_date: "2026-06-02",
      period_value: 3,
      period_unit: "working_days",
      holidays_complete: false,
    }),
    ["holidays_unknown"]
  );
}
{
  // `court_rule_calcs.jurisdiction` is plain TEXT with no CHECK behind it, unlike `court_rules` — so a row
  // written through the API, or by a later release this build has never heard of, can carry a value
  // `COURT_CALENDARS` has no key for. Indexing it unguarded is `undefined.fridayIsHalfDay`, thrown inside a
  // render. The two caveats that need a court calendar are declined; the two that do not are still given.
  check("an unknown jurisdiction is not a jurisdiction", isJurisdiction("ras_al_khaimah"), false);
  check("...nor is an inherited property name", isJurisdiction("toString"), false);
  check("...nor is an empty string or a null", [isJurisdiction(""), isJurisdiction(null)], [false, false]);
  check("a real one is", isJurisdiction("dubai"), true);
  check(
    "a row with an unreadable jurisdiction still reports what it can",
    caveatsForStoredCalc({
      jurisdiction: "ras_al_khaimah",
      due_date: "2026-12-04",
      period_value: 3,
      period_unit: "calendar_days",
      holidays_complete: false,
    }),
    ["holidays_unknown"]
  );
  // ...and an unreadable DUE DATE — a row written before the four-digit-year guard existed — has no weekday
  // to test, so the half-day question is declined rather than thrown on.
  check(
    "a row with an unreadable due date still reports what it can",
    caveatsForStoredCalc({
      jurisdiction: "dubai",
      due_date: "0202-12-04",
      period_value: 6,
      period_unit: "hours",
      holidays_complete: true,
    }),
    ["hours_from_event_time"]
  );
}

// ── The corpus verification date is load-bearing, not decorative ─────────────────────────────────
// A date printed under a list of legal citations reads as "someone checked these", and it goes on reading
// that way for exactly as long as nobody re-checks them. `corpusIsStale` is what turns that line amber on its
// own, so an August build still serving the following June says so without anyone remembering to look.
{
  const verified = parseIsoDay(CORPUS_VERIFIED_AS_OF);
  check("the corpus verification date is a readable calendar day", verified !== null, true);
  // A verification cannot have happened in the future. This catches the ordinary slip of bumping the year on
  // a date nobody re-reads, which would also push the staleness window out by twelve months.
  check("...and is not in the future", (daysUntil(CORPUS_VERIFIED_AS_OF) ?? 1) <= 0, true);
  check("the staleness window is a real window", CORPUS_STALE_AFTER_DAYS > 0, true);

  if (verified) {
    // `corpusIsStale` reads the LOCAL calendar day out of `now`, the same way `daysUntil` does, so a `now`
    // built as a UTC instant would land on the previous day west of Greenwich and move the boundary by one.
    // Noon local on the intended day is unambiguous in every timezone and survives a DST transition.
    const localNoonOn = (d: Date): Date => {
      const [y, m, day] = toIsoDay(d).split("-").map(Number);
      return new Date(y, m - 1, day, 12, 0, 0);
    };
    check("the corpus is fresh on the day it was verified", corpusIsStale(localNoonOn(verified)), false);
    check(
      "...still fresh on the last day of the window",
      corpusIsStale(localNoonOn(addDays(verified, CORPUS_STALE_AFTER_DAYS))),
      false
    );
    check(
      "...and stale the day after it",
      corpusIsStale(localNoonOn(addDays(verified, CORPUS_STALE_AFTER_DAYS + 1))),
      true
    );
    check(
      "...and still stale much later",
      corpusIsStale(localNoonOn(addDays(verified, CORPUS_STALE_AFTER_DAYS * 4))),
      true
    );
  }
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
  // ...and a CITATION, which was bounded above (the 500 below) and not below. An empty one passes every other
  // assertion in this file while rendering a card that states a legal period and names no instrument, and
  // "Add to case" then writes that emptiness into `case_deadlines.source` — a durable row whose whole claim to
  // being more than a note is the citation on it. `sourceUrl` is deliberately NOT asserted here: `BuiltInRule`
  // types it `string | null` and says so ("an official URL that was actually fetched … or null"), so a missing
  // one is a fact about what is published online, while a missing citation is a fact about the entry.
  check(
    "every rule carries a citation",
    BUILT_IN_RULES.filter((r) => !r.citation.trim()).map((r) => r.key),
    []
  );
  // Asked through `isSafeSourceUrl` — the guard the PAGE renders these links behind — rather than through a
  // regex written here. A second expression of "is this URL safe" is a second thing that can disagree with
  // the renderer, and the one that disagrees silently is the one in the test: it would go green on a value
  // the product refuses to link, or worse, stay green on one the product happily links.
  //
  // ⚠️ `extraSources` was covered by NOTHING. `BuiltInRule`'s own docblock says every URL in that field "is
  // rendered through the same `isSafeSourceUrl` guard as `sourceUrl`" — a claim about a second path reaching
  // the same rendering decision, which is exactly the shape this branch has now been bitten by repeatedly
  // (one rule, every path that reaches it). Both paths are asked here, and the offender names the field.
  check(
    "every source URL is one the renderer will link",
    BUILT_IN_RULES.flatMap((r) => [
      ...(r.sourceUrl && !isSafeSourceUrl(r.sourceUrl) ? [`${r.key} sourceUrl`] : []),
      ...(r.extraSources ?? [])
        .filter((s) => !isSafeSourceUrl(s.url))
        .map((s) => `${r.key} extraSources[${s.label}]`),
    ]),
    []
  );
  // A source with no label, or a label with no source, is a link a reader cannot judge before following it.
  check(
    "every extra source carries both a URL and a label",
    BUILT_IN_RULES.flatMap((r) =>
      (r.extraSources ?? []).filter((s) => !s.url.trim() || !s.label.trim()).map((s) => `${r.key} ${s.label}`)
    ),
    []
  );
  check(
    "every jurisdiction has at least one rule",
    JURISDICTIONS.filter((j) => !BUILT_IN_RULES.some((r) => r.jurisdiction === j)),
    []
  );
  // This one reads the shape of a key ON PURPOSE, and it is the opposite of the defect recorded at the top of
  // this file: the key's shape IS the claim being asserted, not a proxy for something else. `builtInRuleKey`
  // used to guarantee it structurally and was deleted as an unused export, so this is now the only thing
  // holding the convention up.
  check(
    "every rule key is prefixed with its own jurisdiction",
    BUILT_IN_RULES.filter((r) => !r.key.startsWith(`${r.jurisdiction}/`)).map((r) => r.key),
    []
  );
  // ...and the same key has to survive into two DATABASE columns, whose constraints are NOT the same and
  // together are stricter than either. `court_rule_suppressions.builtin_rule_key` states the shape in SQL
  // (00037, `~ '^[a-z0-9-]+/[a-z0-9-]+$'` and <= 64); `court_rule_calcs.builtin_rule_key` states only the
  // length (00031 F, <= 64, which 00037 says it is mirroring "on the very same value"). So a key with an
  // underscore, a capital or a second slash reads fine on the page, saves a calculation happily, and then
  // fails 23514 the first time an admin suppresses that rule — a write nothing here exercises, on a rule that
  // had already shipped. The tighter of the two is asserted, because both columns hold the same value.
  check(
    "every rule key fits the shape and length the database stores it in (00037 shape, 00031 F length)",
    BUILT_IN_RULES.filter((r) => !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(r.key) || r.key.length > 64).map(
      (r) => `${r.key} (${r.key.length})`
    ),
    []
  );
  // A PROVISION-WIDE SUPPRESSION IS STORED IN THAT SAME COLUMN, under the `provisionId` rather than a card
  // key — so the identifier the page writes when an admin ticks "also retire this everywhere" has to clear
  // exactly the same constraint. It is asserted here and not only in the page because the value comes from
  // the CATALOGUE: a future provision named with an underscore or a capital would render perfectly, offer
  // the checkbox, and fail 23514 only at the moment an admin used it.
  check(
    "every provisionId fits the same 00037 shape and length, since it is written to that column",
    [...new Set(BUILT_IN_RULES.map((r) => r.provisionId).filter((p): p is string => Boolean(p)))]
      .filter((p) => !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(p) || p.length > 64)
      .map((p) => `${p} (${p.length})`),
    []
  );
  // ...and it must not be mistakable for a card. The two kinds of key share one column and one unique
  // constraint, so a provisionId colliding with a rule key would make one firm's provision-wide retirement
  // indistinguishable from another firm's single-card one — and `allRules` resolves a card by looking up
  // BOTH, so the collision would silently mute a rule nobody retired. `provision/` is safe today only
  // because no jurisdiction is called `provision`; this is the assertion that keeps it that way.
  check(
    "no provisionId collides with a rule key",
    (() => {
      const keys = new Set(BUILT_IN_RULES.map((r) => r.key));
      return [...new Set(BUILT_IN_RULES.map((r) => r.provisionId).filter(Boolean))].filter((p) =>
        keys.has(p as string)
      ) as string[];
    })(),
    []
  );
  // A provision that reaches only one card is a contradiction in terms: `provisionId` exists to say "these
  // entries are the same provision", so a group of one is an identity claim about nothing. It would also make
  // that provisionId a key shape the database can store and no code path can ever write — the scope choice is
  // hidden when a rule has no siblings, so the provision-wide row would be unreachable. `expandOnshore` cannot
  // currently produce one; this fails if that ever changes.
  check(
    "every provision spans at least two cards, so a widening always has something to widen to",
    (() => {
      const bySize = new Map<string, number>();
      for (const r of BUILT_IN_RULES) {
        if (r.provisionId) bySize.set(r.provisionId, (bySize.get(r.provisionId) ?? 0) + 1);
      }
      return [...bySize].filter(([, n]) => n < 2).map(([p, n]) => `${p} (${n})`);
    })(),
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

  // ── The axes added by the coverage pass ───────────────────────────────────────────────────────
  //
  // 🔴 THE ONE THAT MATTERS MOST. `notComputable` says "this rule states a number the engine must not
  // count"; `period` says "count this". A rule carrying both renders a countdown badge and an
  // Add-to-case button directly beneath a caveat saying there is no computable period — and for the
  // lunar entry it would silently count four LUNAR months as four fixed 30-day Gregorian ones, writing
  // a wrong date onto a live matter. The two fields are mutually exclusive by construction and nothing
  // in the type system says so, so it is said here.
  check(
    "no rule is both computable and marked not-computable",
    BUILT_IN_RULES.filter((r) => r.notComputable && r.period).map((r) => r.key),
    []
  );
  // The mirror, and it is not the same assertion. A rule with neither is perfectly legitimate — 22 of
  // the original 46 are plain requirements. What must not happen is a rule whose TEXT states a period
  // while the entry is silent about why it is not computed, because that is indistinguishable from a
  // requirement and reads as an oversight. Enforced for the personal-status corpus specifically, where
  // every entry was classified deliberately as one or the other.
  check(
    "every personal-status rule is either computable or says why not",
    BUILT_IN_RULES.filter((r) => r.subject === "personal_status" && !r.period && !r.notComputable).map(
      (r) => r.key
    ),
    []
  );
  check(
    "every rule's subject is in the closed set",
    BUILT_IN_RULES.filter((r) => r.subject && !SUBJECTS.includes(r.subject)).map((r) => r.key),
    []
  );

  // ── The subject filter renders `t(\`subjects.${s}\`)` for every SUBJECTS value. A value with no message
  // key does not render blank — next-intl THROWS MISSING_MESSAGE and the control prints the key path. That
  // failed for real on this branch (`tCommon("listSeparator")` for a key defined under `courtRules`), so the
  // closed set and its label map are checked against each other rather than assumed to have been edited
  // together. Both locales, because a key added to en.json alone breaks only /ar and only at runtime.
  for (const [loc, bundle] of [
    ["en", enMessages],
    ["ar", arMessages],
  ] as const) {
    const labels = (bundle as { courtRules: { subjects: Record<string, string> } }).courtRules.subjects;
    check(
      `every subject has a ${loc} label`,
      SUBJECTS.filter((s) => !labels[s]?.trim()),
      []
    );
  }

  // ── The cross-feature coverage answer, RECOMPUTED independently and compared with the shipped function.
  // Not a snapshot of today's counts: those change the moment a criminal rule is added, and a test that has
  // to be edited whenever the data is correct teaches people to edit tests. This asserts the INVARIANT —
  // "none" exactly when the mapped subject has no rules — which stays true either side of that change.
  //
  // The map's EXHAUSTIVENESS over CaseTypeCode is enforced by `satisfies` at compile time, deliberately: a
  // ninth practice area should fail the build, not one assertion in a script somebody may not run.
  {
    const disagreements = (Object.keys(CASE_TYPE_SUBJECT) as (keyof typeof CASE_TYPE_SUBJECT)[])
      .map((code) => {
        const got = courtRuleCoverageForCaseType(code);
        const subject = CASE_TYPE_SUBJECT[code];
        const recounted = subject === null ? 0 : BUILT_IN_RULES.filter((r) => subjectOf(r) === subject).length;
        const wantState = recounted === 0 ? "none" : code === "real_estate" ? "partial" : "full";
        return got.ruleCount === recounted && got.state === wantState
          ? null
          : `${code}: got ${got.state}/${got.ruleCount}, recounted ${wantState}/${recounted}`;
      })
      .filter(Boolean);
    check("coverage-for-case-type agrees with an independent recount", disagreements, []);
  }

  // The one snapshot worth keeping, because it is the FINDING this value was added for and its going green
  // is a real event someone must notice: `criminal` exists as a subject precisely so the disclosure can name
  // it while no built-in carries it. When that stops being true the corpus has gained criminal rules, and
  // whoever added them must revisit `scopeNote`, which still says criminal is not covered.
  check(
    "criminal is a declared subject that no built-in carries (see scopeNote when this fails)",
    { declared: SUBJECTS.includes("criminal"), builtIns: BUILT_IN_RULES.filter((r) => subjectOf(r) === "criminal").length },
    { declared: true, builtIns: 0 }
  );

  // ── The two fallback captions. Each arm is asserted, INCLUDING the ones that must stay silent: a caption
  // that renders when both languages exist would be noise on every card, and one that renders on /en for a
  // pre-00044 deadline row would be a claim about a stored string's language that nothing can support.
  check("rule fallback: /ar with no Arabic text captions", ruleTitleIsFallback({ titleEn: "x", titleAr: null }, "ar"), true);
  check("rule fallback: /ar with Arabic text stays silent", ruleTitleIsFallback({ titleEn: "x", titleAr: "س" }, "ar"), false);
  check("rule fallback: /en with no English text captions", ruleTitleIsFallback({ titleEn: "", titleAr: "س" }, "en"), true);
  check("rule fallback: /en with English text stays silent", ruleTitleIsFallback({ titleEn: "x", titleAr: "س" }, "en"), false);
  check("rule fallback: empty on both sides captions nothing", ruleTitleIsFallback({ titleEn: "", titleAr: null }, "ar"), false);
  check("deadline fallback: /ar with no title_ar captions", deadlineTitleIsFallback({ title: "x", title_ar: null }, "ar"), true);
  check("deadline fallback: /ar with title_ar stays silent", deadlineTitleIsFallback({ title: "x", title_ar: "س" }, "ar"), false);
  check(
    "deadline fallback: /en NEVER captions — the language of a pre-00044 title is unknowable, not English",
    [deadlineTitleIsFallback({ title: "س", title_ar: null }, "en"), deadlineTitleIsFallback({ title: "x", title_ar: "س" }, "en")],
    [false, false]
  );
  check(
    "every rule's track is in the closed set",
    BUILT_IN_RULES.filter((r) => r.track && !RULE_TRACKS.includes(r.track)).map((r) => r.key),
    []
  );
  // A track names a division of a specific court, so one appearing under a different court system is a
  // copy-paste that would render an ADGM division badge on a Dubai rule.
  //
  // ⚠️ THIS INFERS A TRACK'S COURT SYSTEM FROM THE TRACK'S NAME, which is the pattern the top of this file
  // warns about, and it is kept only because there is no declared `RuleTrack -> Jurisdiction` mapping to read
  // instead — the convention lives in the naming and nowhere else. What can be done about that is to stop the
  // premise being silent: the next check asserts that EVERY declared track really is prefixed by exactly one
  // court system, so a future track named `rdsc` or `small_claims` fails there rather than making this
  // assertion vacuously true for whatever rule carries it. The durable fix is a map in the catalogue, which
  // this file does not own.
  check(
    "every track belongs to its own jurisdiction",
    BUILT_IN_RULES.filter((r) => r.track && !r.track.startsWith(`${r.jurisdiction}_`)).map((r) => r.key),
    []
  );
  check(
    "every declared track names exactly one court system in its own prefix",
    RULE_TRACKS.filter((t) => JURISDICTIONS.filter((j) => t.startsWith(`${j}_`)).length !== 1),
    []
  );
  // A track in the closed set that no rule carries is a filter option that returns an empty list — the
  // mirror of "every jurisdiction has at least one rule", one level down.
  check(
    "every declared track is carried by at least one rule",
    RULE_TRACKS.filter((t) => !BUILT_IN_RULES.some((r) => r.track === t)),
    []
  );
  // The default that `subjectOf` applies must be the same one the database writes, or a built-in and a
  // firm rule created on the same day land under different filters.
  check("subjectOf defaults an absent subject to civil_commercial", subjectOf({}), "civil_commercial");
  check("subjectOf passes a stated subject through", subjectOf({ subject: "rental" }), "rental");
  // A NULL column is not the same as an absent field, and the reader must treat them identically —
  // firm rows written before 00040 carry NULL.
  check("subjectOf treats a NULL column as absent", subjectOf({ subject: null }), "civil_commercial");

  // ── The federal expansion ─────────────────────────────────────────────────────────────────────
  //
  // A federal provision expanded across the onshore forums must reach ALL of them and NONE of the free
  // zones. Getting this wrong is silent in both directions: a missing forum hides an obligation from
  // one emirate's lawyers, and a spurious DIFC entry asserts that a free-zone court hears personal
  // status, which it does not.
  //
  // ⚠️ THIS SECTION USED TO SELECT ITS OWN SUBJECT SET WITH `r.key.includes("/ps")`, AND THAT IS THE
  // DEFECT IT EXISTS TO CATCH, WEARING THE ASSERTION'S CLOTHES. `abudhabi/a10` carries
  // `subject: "personal_status"` and a key with no `/ps` in it, so "no personal-status rule lands in a
  // free zone" was quantified over a set containing not one hand-written rule — it constrained the
  // generated entries, which cannot land in a free zone because `expandOnshore` never puts them there,
  // and nothing else. It would have printed `ok` beside a DIFC personal-status entry.
  //
  // The two sets are now taken from the two fields that MEAN what is being asserted. `subject` says what
  // a rule governs, so it is what "no personal-status rule" ranges over — every rule, hand-written or
  // generated. `provisionId` says which entries came out of one expansion, so it is what "an expanded
  // provision" ranges over. Neither is derived from key text anywhere below.
  {
    // Onshore vs free zone is a fact about the UAE's courts, restated here rather than imported. A test
    // that derives its expectation from the module under test asserts that a thing equals itself, which
    // is the exact mistake the holiday section above records — so `ONSHORE_FORUMS` in the catalogue stays
    // unexported and this is the independent second statement of it.
    const ONSHORE_FORUMS: readonly Jurisdiction[] = ["dubai", "abudhabi", "sharjah", "rak", "federal"];
    const FREE_ZONE_FORUMS: readonly Jurisdiction[] = ["difc", "adgm"];
    // ...and being a second copy is precisely why it needs a coverage guard. An eighth court system added
    // to `JURISDICTIONS` — this branch exists because a SEVENTH was missing for three years — would
    // otherwise be in neither list and would escape both assertions below without failing either. The §0
    // coverage canon applied to a test fixture: the set has to fail when it stops being closed.
    check(
      "every court system is classified as onshore or free zone",
      JURISDICTIONS.filter((j) => !ONSHORE_FORUMS.includes(j) && !FREE_ZONE_FORUMS.includes(j)),
      []
    );

    const personalStatus = BUILT_IN_RULES.filter((r) => subjectOf(r) === "personal_status");
    check(
      "no personal-status rule lands in a free zone",
      personalStatus.filter((r) => FREE_ZONE_FORUMS.includes(r.jurisdiction)).map((r) => r.key),
      []
    );

    // Grouped by provision, because "reaches every onshore forum" is a claim about a PROVISION and the
    // rules are only its copies. `provisionId` is the one place the fact that five entries came out of
    // one template survives into the built corpus.
    const byProvision = new Map<string, BuiltInRule[]>();
    for (const r of BUILT_IN_RULES) {
      if (!r.provisionId) continue;
      const group = byProvision.get(r.provisionId) ?? [];
      group.push(r);
      byProvision.set(r.provisionId, group);
    }
    // Both directions in one assertion, and deliberately not two: a provision that is MISSING a forum and
    // a provision that has reached a forum it should not are the same editing slip seen from either end,
    // and reporting them together names the provision once with what is wrong with it.
    check(
      "every expanded provision reaches every onshore forum and no others",
      [...byProvision.entries()]
        .map(([provision, group]) => {
          const reached = group.map((r) => r.jurisdiction);
          const missing = ONSHORE_FORUMS.filter((j) => !reached.includes(j));
          const extra = reached.filter((j) => !ONSHORE_FORUMS.includes(j));
          const duplicated = reached.filter((j, i) => reached.indexOf(j) !== i);
          return missing.length || extra.length || duplicated.length
            ? `${provision} missing=[${missing}] extra=[${extra}] duplicated=[${duplicated}]`
            : null;
        })
        .filter((x): x is string => x !== null)
        .sort(),
      []
    );
    // TWO PINNED NUMBERS, both there because every assertion above passes VACUOUSLY on an empty set: a
    // corpus where `expandOnshore` silently stopped running has no groups to be wrong about, and one
    // where `subject` stopped being set has no personal-status rules to place in a free zone. A pin fails
    // when the corpus legitimately grows too, and that is the point — the edit that bumps the number is
    // the one that makes an editor read this section before adding the sixteenth provision.
    check("the expansion actually ran, over all fifteen provisions", byProvision.size, 15);
    // ...and the hand-written half of the axis, which is the half the old `/ps` selection could not see.
    // Naming `abudhabi/a10` here means the day it acquires a sibling, this line is what says so.
    check(
      "the hand-written personal-status rules are exactly the one this file used to be blind to",
      personalStatus.filter((r) => !r.provisionId).map((r) => r.key),
      ["abudhabi/a10"]
    );
    // "An expanded provision reads identically in every forum" now lives with the identity assertions
    // below, where it belongs: it is not a nicety of the expansion, it is the precondition that makes
    // five cards safe to collapse onto one deadline row.
  }
}

// ── The durable copies fit the columns they are copied into ─────────────────────────────────────
//
// A rule's text does not stay on the page. "Add to case" COPIES `titleEn`/`titleAr` into
// `case_deadlines.title` and `court_rule_calcs.rule_title`/`rule_title_ar`, and the citation into
// `case_deadlines.source` — and every one of those columns carries a length CHECK. Nothing in TypeScript
// knows that, so a title long enough to be refused reads exactly like one that is not, right up to the point
// where a lawyer presses the button on a live matter.
//
// THIRTEEN RULES WITH A COMPUTABLE PERIOD ARE OVER THE 300 THE CONSTRAINT USED TO SAY, and the resulting
// failure was worse than a plain error: `*/ps2` is 348 characters in English and 297 in Arabic, so
// Add-to-case FAILED on /en and SUCCEEDED on /ar for the same rule, on the same case, on the same day. Two of
// the fourteen (`dubai/d17`, `abudhabi/a2`) predate this branch, nine arrived with the coverage pass, and the
// last two — `difc/f12` at 445 and `adgm/g12` at 325 in Arabic — arrived with the review fix that wrote each
// rule's DIVISION into its title, which is the section two below this one. A defect that grows while it is
// being fixed is the argument for asserting the bound rather than counting the offenders once.
//
// Migration 00042 widened the copy-target columns to the numbers `DURABLE_TEXT_LIMITS` now mirrors, because
// the 300 was an unbounded-write bound sized for the text box a lawyer TYPES into and these columns receive a
// code-authored, source-verified sentence instead. This section is the other half of that fix: the constant
// is only a mirror, and a mirror nobody looks into is a comment.
//
// 🔴 AND THE FIRST ASSERTION BELOW IS THE OTHER HALF OF *THAT*, ADDED BECAUSE THIS EXACT SECTION HAS ALREADY
// FAILED IN THE ONE WAY IT DID NOT GUARD AGAINST. The constant, the mirror and these three assertions were all
// written naming "migration 00042" in the PAST TENSE — and the migration itself was written by nobody. The
// script printed `ok every rule title fits case_deadlines.title … (1000, migration 00042)` over live
// databases whose CHECKs still said 300, on a corpus this same pass had LENGTHENED past 300 in two more
// places. A green tick over a state the reporter does not observe is the third instance of that class on this
// branch (probes matching the SQL the author wrote rather than what Postgres stores; a migration that printed
// a green tick and rolled itself back), so the assertion has been given something to observe: the migration
// FILE. It is not a database probe — only `/api/health` can say what a given database actually carries — but
// it is the difference between "the number is asserted" and "the number is asserted and the artefact that
// makes it true exists in this repo, under the name these messages give it".
//
// ⚠️ IT RANGES OVER EVERY RULE AND NOT OVER THE ONES THAT CAN REACH THE WRITE TODAY. Only a rule with a
// `period` has an Add-to-case button, so the seven longest PERIODLESS titles — `abudhabi/a10` at 481, the
// five copies of `ps15` at 388, `rak/k6` at 369 — cannot fail today. They are NOT the longest titles in the
// corpus outright: `difc/f12` at 445 is second-longest overall and DOES carry a period, which is why 00042's
// header and RUNBOOK step 4 both name it as the fixture that proves the widening. (This sentence said "the
// seven longest titles in the corpus" and was wrong in the direction that matters — it implied the whole top
// of the length distribution was unreachable, when the second entry in it is the one live failure a reviewer
// is most likely to test.) They are the bug re-arming itself: the
// day one of them gains a period it is live again, and the edit that gives it one is the last edit anybody
// would think to check a length against. Bounding the whole set is this branch's own coverage lesson applied
// to a number instead of to a closed set.
{
  /**
   * The migration these three assertions name, located on disk rather than assumed.
   *
   * ⚠️ IF THIS IS RED, WRITE THE MIGRATION — DO NOT DELETE THIS CHECK, AND DO NOT LOWER THE NUMBERS TO WHAT
   * THE DATABASE HAPPENS TO CARRY. Red here means one specific thing: `DURABLE_TEXT_LIMITS` and the three
   * messages below promise a widening that this repo cannot show you. Every remedy other than shipping
   * 00042 leaves 9+ rules with a computable period unable to be added to a case at all, and leaves the five
   * `ps2` copies failing on /en while succeeding on /ar for the same rule on the same matter.
   *
   * ⚠️ THE FIRST VERSION OF THE CONTENT ASSERTION BELOW WAS THE SAME DEFECT ONE LAYER DOWN, and it declared
   * so itself rather than fixing it ("deliberately WEAK about the file's contents"). It grepped the whole
   * file — comments included — for the bare tokens `case_deadlines_len`, `court_rule_calcs_len`, `\b1000\b`
   * and `\b500\b`. All four appear in 00042's HEADER, which is prose about the widening, so the assertion
   * would have gone green over a file that DESCRIBED the fix and carried no `ALTER TABLE` at all. It also let
   * one `\b1000\b` anywhere in the file stand in for three separate columns (`case_deadlines.title`,
   * `court_rule_calcs.rule_title`, `court_rule_calcs.rule_title_ar`), so a migration that widened the English
   * title column and left `rule_title_ar` at 300 — the exact locale-split shape of the original defect —
   * passed. Declaring a weakness honestly is not the same as not having it, and this branch's whole problem
   * is assertions that pass over states nobody observed.
   *
   * WHAT IT NOW OBSERVES: the SQL with comments stripped, and inside it the two `ALTER TABLE … ADD CONSTRAINT
   * … CHECK (…)` statements themselves — each one preceded by its own unguarded `DROP CONSTRAINT IF EXISTS`,
   * because an `ADD` without the `DROP` cannot widen a constraint that already exists under that name, which
   * is precisely how 00031's guarded row went inert — and inside each CHECK, every column bound named
   * separately against `DURABLE_TEXT_LIMITS`. EVERY occurrence of each, not the first one: every ADD in the
   * file has its bounds read, a DROP that follows the last ADD fails, and a column bounded twice in one CHECK
   * fails on the conjunct that is not the cap.
   *
   * WHAT IT STILL DOES NOT CATCH, stated rather than left to be discovered:
   *   · that the file was APPLIED. Only `/api/health`'s probe over `pg_get_constraintdef` observes a real
   *     database, and 00041's lesson is that even that must read what Postgres STORES rather than what the
   *     author typed. This is the repo-side half only.
   *   · that the SQL PARSES or runs. Nothing here is a Postgres grammar; a statement can match these
   *     patterns and still fail in the Editor.
   *   · a statement that is present but UNREACHED — inside a guard whose condition is false, or after an
   *     abort. A bare `ROLLBACK` is asserted against below because it has no legitimate reading in a
   *     migration and this branch has already shipped one (00041 printed its own green tick and discarded
   *     the transaction); the general case cannot be settled by reading the file, only by `/api/health`.
   *   · that some LATER migration re-narrows either constraint. It reads 00042 and nothing else. Inside
   *     00042 a re-narrowing IS now caught in the two shapes that have a name to be caught by — a second ADD
   *     under the same constraint name, and a trailing DROP — but a narrower CHECK added over the same column
   *     under a DIFFERENT constraint name is invisible to a check keyed on `case_deadlines_len` and
   *     `court_rule_calcs_len`, and no reading of this file can enumerate the names it does not know.
   *   · a rendering of the same bound this file's patterns do not spell — a differently parenthesised
   *     `char_length`, a `length()` synonym, a domain. That fails RED (a missing bound), never green, which
   *     is the safe direction for a check whose job is to refuse to be reassuring.
   */
  /**
   * WHAT ACTUALLY DISCARDS A MIGRATION, as opposed to what the word "ROLLBACK" catches.
   *
   * 🔴 THIS ASSERTION WAS NAMED AFTER AN INCIDENT IT COULD NOT DETECT. It used to test `/\bROLLBACK\b/i`
   * and its own comment cited 00041 by name — and 00041 did NOT contain a ROLLBACK statement. It ended in a
   * `RAISE EXCEPTION`, which in one pasted transaction discards every preceding statement just as
   * completely. The comment beside it then EXEMPTED `RAISE EXCEPTION` on the reasoning that "a self-test
   * that refuses to leave a bad state is right to raise" — true of a verify script, false inside
   * migrations/, where the transaction holds the migration. So the check was green over the exact shape it
   * was written to forbid, in a file whose whole subject is gates that are green over what they cannot see.
   *
   * The rule is not "no RAISE". It is: A RAISE IS SAFE ONLY WHERE THE TRANSACTION HOLDS NOTHING WORTH
   * KEEPING. Both migrations now open with a dependency guard that raises BEFORE any DDL, which is exactly
   * that case — so the predicate has to distinguish position, not presence.
   *
   * WHAT IT CATCHES: a bare ROLLBACK anywhere; and any RAISE EXCEPTION that appears AFTER the first DDL
   * statement in the file and is not inside a function body (a raise inside `CREATE FUNCTION … $$ … $$` runs
   * when the function is CALLED, not when the file is applied, so it cannot discard the migration).
   * WHAT IT DOES NOT CATCH, stated so the next reader does not over-trust it: a raise inside a DO block that
   * is itself positioned before the first DDL but depends on state a later statement creates, and any
   * failure that is not a raise at all (a constraint violation, a missing relation). The health probe and
   * the file's own closing SELECT remain the observers for those.
   */
  const transactionDiscarders = (code: string, fileName: string): string[] => {
    const out: string[] = [];
    if (/\bROLLBACK\b/i.test(code)) out.push(`${fileName} contains a ROLLBACK statement`);

    // Strip dollar-quoted FUNCTION bodies ONLY — a raise inside one fires on CALL, not on APPLY.
    // ⚠️ A `DO $$ … $$` BLOCK IS NOT A FUNCTION BODY: it EXECUTES AT APPLY TIME, so a raise inside one
    // discards the transaction exactly like a bare statement. The first version of this predicate stripped
    // every dollar-quoted region and was therefore blind to `DO $m$ BEGIN RAISE EXCEPTION … END $m$;` — the
    // shape a self-test actually takes, and the shape the mutation test used. Caught by mutating 00042 and
    // watching this stay green, which is the only reason it is right now. Mutate it again before trusting
    // any future edit to it.
    const withoutBodies = code.replace(
      /\$([A-Za-z_][A-Za-z_0-9]*)?\$[\s\S]*?\$\1?\$/g,
      (body, _tag, offset: number) => {
        const preceding = code.slice(0, offset);
        const stmtStart = preceding.lastIndexOf(";");
        const head = preceding.slice(stmtStart + 1);
        return /\bCREATE\s+(OR\s+REPLACE\s+)?FUNCTION\b/i.test(head) ? " " : body;
      }
    );
    const firstDdl = withoutBodies.search(/\b(ALTER TABLE|CREATE TABLE|CREATE INDEX|COMMENT ON|GRANT|REVOKE)\b/i);
    for (const m of withoutBodies.matchAll(/\bRAISE\s+EXCEPTION\b/gi)) {
      if (firstDdl !== -1 && m.index > firstDdl) {
        out.push(
          `${fileName} has a RAISE EXCEPTION at offset ${m.index}, AFTER the first DDL at ${firstDdl} — ` +
          `it would discard the migration, which is how 00041 printed a green tick and applied nothing`
        );
      }
    }
    return out;
  };

  const MIGRATION_PREFIX = "00042";
  const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "supabase", "migrations");

  /**
   * The file with its COMMENTS REMOVED — the whole point of the strengthening, because 00042's header is a
   * long piece of prose that names both constraints and every number, and a grep cannot tell a promise from
   * a statement.
   *
   * String literals are KEPT: they are code (the two `COMMENT ON CONSTRAINT` bodies are values Postgres
   * stores), and the patterns below are anchored on `ALTER TABLE … ADD CONSTRAINT … CHECK (`, which no
   * literal in this file contains. Dollar-quoted bodies (`$do$`, `$c$`, `$$`) are kept whole for the same
   * reason and so that a `--` inside one is not mistaken for a comment start.
   */
  const sqlCodeOnly = (text: string): string => {
    const dollarTag = /\$[A-Za-z_][A-Za-z_0-9]*\$|\$\$/y;
    let out = "";
    let i = 0;
    while (i < text.length) {
      if (text.startsWith("--", i)) {
        const nl = text.indexOf("\n", i);
        if (nl === -1) break;
        out += "\n";
        i = nl + 1;
        continue;
      }
      if (text.startsWith("/*", i)) {
        const end = text.indexOf("*/", i + 2);
        out += " ";
        i = end === -1 ? text.length : end + 2;
        continue;
      }
      if (text[i] === "'") {
        // '' is an escaped quote inside the literal, not the end of it.
        let j = i + 1;
        while (j < text.length) {
          if (text[j] === "'") {
            if (text[j + 1] === "'") j += 2;
            else {
              j += 1;
              break;
            }
          } else j += 1;
        }
        out += text.slice(i, j);
        i = j;
        continue;
      }
      dollarTag.lastIndex = i;
      const tag = dollarTag.exec(text);
      if (tag) {
        const close = text.indexOf(tag[0], i + tag[0].length);
        const end = close === -1 ? text.length : close + tag[0].length;
        out += text.slice(i, end);
        i = end;
        continue;
      }
      out += text[i];
      i += 1;
    }
    return out;
  };
  const widening = readdirSync(MIGRATIONS_DIR).filter(
    (f) => f.startsWith(`${MIGRATION_PREFIX}_`) && f.endsWith(".sql")
  );
  check(
    `migration ${MIGRATION_PREFIX} — the widening these limits mirror — exists in supabase/migrations`,
    widening.length,
    1
  );
  if (widening.length === 1) {
    const sql = readFileSync(join(MIGRATIONS_DIR, widening[0]), "utf8");


    const code = sqlCodeOnly(sql).replace(/\s+/g, " ");

    // The two copy targets, each with the columns 00042 is responsible for and the number each one has to
    // carry. Both numbers come from `DURABLE_TEXT_LIMITS`, so the constant and the SQL cannot drift apart
    // without this going red — which is the whole job, since the constant is what the code believes.
    const COPY_TARGETS = [
      {
        table: "case_deadlines",
        constraint: "case_deadlines_len",
        bounds: [
          ["title", DURABLE_TEXT_LIMITS.title],
          ["description", DURABLE_TEXT_LIMITS.description],
          ["source", DURABLE_TEXT_LIMITS.source],
        ],
      },
      {
        table: "court_rule_calcs",
        constraint: "court_rule_calcs_len",
        // BOTH title columns, named separately. `adgm/g12` is 325 characters in ARABIC, so a widening that
        // moved `rule_title` alone would leave the identical defect with the locales swapped.
        bounds: [
          ["rule_title", DURABLE_TEXT_LIMITS.title],
          ["rule_title_ar", DURABLE_TEXT_LIMITS.title],
        ],
      },
    ] as const;

    const missingStatements: string[] = [];
    const missingBounds: string[] = [];
    for (const target of COPY_TARGETS) {
      // ⚠️ EVERY OCCURRENCE, NOT THE FIRST. This read `code.search(…)` for the DROP and a non-global `.exec`
      // for the ADD, both of which stop at the first hit — so `DROP; ADD(1000); DROP; ADD(300);` in one file
      // satisfied every clause below while the constraint Postgres ends up storing says 300. Same class as
      // the `.replace` above and as 00041's own defect: reading one instance of a thing and reporting on the
      // whole. `matchAll` is used for both so the ordering questions can be asked of the LAST statement as
      // well as the first, and the bounds of every ADD in the file.
      const drops = [
        ...code.matchAll(
          new RegExp(
            `ALTER TABLE (?:public\\.)?${target.table} DROP CONSTRAINT IF EXISTS ${target.constraint} ?;`,
            "gi"
          )
        ),
      ];
      // `[^;]*` cannot leave the statement, and the greedy backtrack to the last `)` lands on the CHECK's own
      // closing parenthesis rather than on `char_length(`'s.
      const adds = [
        ...code.matchAll(
          new RegExp(
            `ALTER TABLE (?:public\\.)?${target.table} ADD CONSTRAINT ${target.constraint} CHECK \\(([^;]*)\\)[^;]*;`,
            "gi"
          )
        ),
      ];
      const firstAdd = adds[0];
      const lastAdd = adds[adds.length - 1];
      if (!firstAdd) missingStatements.push(`${target.constraint}: no ALTER TABLE ${target.table} ADD CONSTRAINT … CHECK (…)`);
      // Order matters and not only presence: an ADD that ran before the DROP would drop the widened
      // constraint and leave the 300 in force, and an ADD with no DROP at all cannot replace a constraint
      // that already exists under that name — the way 00031's own guarded row is inert here.
      else if (drops.length === 0) missingStatements.push(`${target.constraint}: ADD is present with no unguarded DROP CONSTRAINT IF EXISTS before it`);
      else if (!drops.some((d) => d.index < firstAdd.index)) missingStatements.push(`${target.constraint}: DROP comes AFTER the ADD, so the widened constraint is the one dropped`);
      // ...and the tail of the file is the half `search`-the-first could not see: a DROP that follows the
      // LAST ADD leaves the table carrying no such constraint at all, which is not a widening, it is the
      // removal of the bound these three assertions exist to promise.
      else if (drops.some((d) => d.index > lastAdd.index)) missingStatements.push(`${target.constraint}: a DROP CONSTRAINT IF EXISTS follows the last ADD, so the file ends carrying no such constraint`);

      for (const [i, add] of adds.entries()) {
        // Named only when there is more than one, so the message a reader sees in the ordinary case is the
        // one this file has always printed.
        const which = adds.length === 1 ? "" : ` (ADD ${i + 1} of ${adds.length})`;
        for (const [column, cap] of target.bounds) {
          // Tolerant of the `coalesce(col, '')` wrapper the nullable columns need, and of whitespace, but not
          // of a different number: `[^<]*` stops at this term's own comparison operator, so it cannot borrow
          // the cap from a neighbouring clause. The NUMBER is captured rather than matched, and every bound
          // on the column is collected — `char_length(title) <= 1000 AND char_length(title) <= 300` used to
          // pass on the first conjunct while the effective bound was the second one.
          const bounds = [
            ...add[1].matchAll(new RegExp(`char_length\\( *(?:coalesce\\( *)?${column}\\b[^<]*<= *(\\d+)`, "gi")),
          ].map((m) => Number(m[1]));
          if (bounds.length === 0) missingBounds.push(`${target.constraint}.${column} is not bounded at ${cap}${which}`);
          else if (bounds.some((n) => n !== cap))
            missingBounds.push(
              `${target.constraint}.${column} carries bounds [${bounds.join(", ")}] and every one of them has to be ${cap}${which}`
            );
        }
      }
    }
    check(`...and it DROPs then re-ADDs both copy-target constraints under 00031's own names`, missingStatements, []);
    check(`...and every column those CHECKs bound carries the number DURABLE_TEXT_LIMITS mirrors`, missingBounds, []);
    // INSTANCE TWO OF THIS BRANCH'S FAILURE CLASS, GUARDED WHERE IT IS CHEAP TO GUARD: 00041 printed
    // '✅ 00041 OK' and then rolled its own transaction back, so an operator read a green tick off a database
    // that had applied nothing. A statement that matches every pattern above is still inert if the file ends
    // by discarding it. A `ROLLBACK` in a migration is a defect with no legitimate reading, so it is asserted;
    // a `RAISE EXCEPTION` is NOT (a self-test that refuses to leave a bad state is right to raise), which is
    // why the general case is only named in the docblock and left to `/api/health`.
    check(
      `...and nothing in it discards the transaction it vouches for`,
      transactionDiscarders(code, widening[0]),
      []
    );
  }

  /**
   * THE SAME ASSERTION FOR 00044, AND IT EXISTS BECAUSE THE DEFECT REPEATED VERBATIM ONE MIGRATION LATER.
   *
   * The bilingual fix landed COMPLETE in the application — the tolerant SELECT, both write payloads, the
   * renderer, the row types — every site attributing `title_ar`/`description_ar` to a migration, in the past
   * tense, that nobody had written. Exactly what happened to 00042 two rounds earlier, and for exactly the
   * same reason: the decision that required SQL was given to people who owned no SQL. Two instances make it a
   * class, so it gets a check rather than a comment.
   *
   * ⚠️ WHAT THIS DOES NOT OBSERVE, so it cannot become the next false green: it reads a FILE. It says nothing
   * about whether any database has applied it — that is `court_rules_bilingual_deadline_00044` at
   * /api/health — and nothing about whether the application ever WRITES `title_ar`, which only attaching a
   * deadline from /en and reading the case on /ar can show. Three layers, and each one names the two it
   * cannot stand in for.
   */
  const BILINGUAL_PREFIX = "00044";
  const bilingual = readdirSync(MIGRATIONS_DIR).filter(
    (f) => f.startsWith(`${BILINGUAL_PREFIX}_`) && f.endsWith(".sql")
  );
  check(
    `migration ${BILINGUAL_PREFIX} — the bilingual durable columns the renderer reads — exists in supabase/migrations`,
    bilingual.length,
    1
  );
  if (bilingual.length === 1) {
    const code = sqlCodeOnly(readFileSync(join(MIGRATIONS_DIR, bilingual[0]), "utf8")).replace(/\s+/g, " ");
    const gaps: string[] = [];

    if (!/ALTER TABLE (?:public\.)?case_deadlines[^;]*ADD COLUMN IF NOT EXISTS title_ar[^;]*;/i.test(code))
      gaps.push("no ALTER TABLE case_deadlines … ADD COLUMN IF NOT EXISTS title_ar");
    if (!/ALTER TABLE (?:public\.)?case_deadlines[^;]*ADD COLUMN IF NOT EXISTS description_ar[^;]*;/i.test(code))
      gaps.push("no ALTER TABLE case_deadlines … ADD COLUMN IF NOT EXISTS description_ar");

    // ⚠️ EVERY OCCURRENCE, NOT THE FIRST — and this block earned that comment the hard way. It shipped as a
    // WEAKENED COPY of the 00042 block directly above: non-global `.match` for the ADD and for each column's
    // bound, and no ordering assertion at all. So `DROP; ADD(1000); DROP;` or a second narrower ADD or a
    // repeated `<= 300` on the same column all passed while the constraint Postgres ends up storing says
    // something else. Every one of those is a hardening the 00042 block documents as a defect it had to fix,
    // and copying that block without its fixes is how a gate becomes decorative.
    const adds = [
      ...code.matchAll(
        /ALTER TABLE (?:public\.)?case_deadlines ADD CONSTRAINT case_deadlines_bilingual_len CHECK \(([^;]*)\)[^;]*;/gi
      ),
    ];
    const drops = [
      ...code.matchAll(
        /ALTER TABLE (?:public\.)?case_deadlines DROP CONSTRAINT IF EXISTS case_deadlines_bilingual_len ?;/gi
      ),
    ];
    const firstAdd = adds[0];
    const lastAdd = adds[adds.length - 1];
    if (!firstAdd) gaps.push("no ALTER TABLE case_deadlines ADD CONSTRAINT case_deadlines_bilingual_len CHECK (…)");
    else if (drops.length === 0)
      gaps.push("ADD is present with no unguarded DROP CONSTRAINT IF EXISTS before it");
    else if (!drops.some((d) => d.index < firstAdd.index))
      gaps.push("DROP comes AFTER the ADD, so the constraint this file adds is the one dropped");
    else if (drops.some((d) => d.index > lastAdd.index))
      gaps.push("a DROP CONSTRAINT follows the LAST ADD, so the file ends with no bilingual bound in force");
    if (firstAdd) {
      // The LAST ADD is what Postgres stores, so that is the one whose bounds are asserted.
      const bodyText = lastAdd[1];
      for (const [col, want] of [
        ["title_ar", DURABLE_TEXT_LIMITS.title],
        ["description_ar", DURABLE_TEXT_LIMITS.description],
      ] as const) {
        const bounds = [
          ...bodyText.matchAll(new RegExp(`char_length\\([^)]*\\b${col}\\b[^)]*\\)[^<]*<= *([0-9]+)`, "gi")),
        ];
        if (bounds.length === 0) gaps.push(`case_deadlines_bilingual_len does not bound ${col}`);
        // EVERY bound on the column must clear the limit: `<= 1000 AND <= 300` is enforced as 300.
        for (const b of bounds) {
          if (Number(b[1]) < want) gaps.push(`${col} bounded at ${b[1]}, DURABLE_TEXT_LIMITS wants ${want}`);
        }
      }
      // ORDER IS LOAD-BEARING AND IS NOT STYLE. 00042's `constraint_len_cap` finds a column by PLAIN
      // SUBSTRING, and `position('title_ar' in def)` would match inside nothing — but `position('title' in
      // def)` matches INSIDE `title_ar`. So if `description_ar` were written first, a reader asking this
      // constraint for `title_ar` still works, while 00042's reader asking `case_deadlines_len` for `title`
      // is unaffected only because the two _ar columns live in their OWN constraint. Assert the intended
      // order anyway: it is the property section B claims, and an unasserted claim is how this branch fails.
      if (bodyText.search(/\btitle_ar\b/i) > bodyText.search(/\bdescription_ar\b/i))
        gaps.push("description_ar precedes title_ar inside the CHECK; section B states the opposite");
    }
    check(`...and it adds both columns and bounds them at the numbers DURABLE_TEXT_LIMITS mirrors`, gaps, []);
    check(
      `...and nothing in it discards the transaction it vouches for`,
      transactionDiscarders(code, bilingual[0]),
      []
    );
  }

  /**
   * WHAT THE DESCRIPTION COSTS ON TOP OF THE TITLE, RE-MEASURED FROM THE MESSAGE FILES RATHER THAN MIRRORED.
   *
   * The attach handler interpolates the title into `deadlineDescription` and appends every caveat that fired,
   * so the description is always the longer of the two strings and its cap is the real ceiling.
   * `DESCRIPTION_OVERHEAD_BUDGET` is that cost, and it is IMPORTED from court-rules.ts, where the term-by-term
   * derivation lives. It used to be a second `const` here holding 800 while the file that measured it carried
   * 843 — two literals agreeing by hand, in the lenient direction, observed by nothing. One definition now.
   *
   * ⚠️ A CONSTANT THAT MIRRORS A JSON FILE IS EXACTLY THIS BRANCH'S FAILURE CLASS, so the mirror is given
   * something to look into. Every term of that budget is a string in `src/i18n/messages/*.json` that a copy
   * edit can lengthen with no code change anywhere, and the coupling assertion below is one-sided: it can only
   * catch a title cap that outgrew the description cap, never a caveat sentence that outgrew the budget. The
   * block below rebuilds the attach handler's own composition from the live message files and asserts that
   * what it measures still fits the constant, in EVERY locale the app ships. Lengthen a caveat past the budget
   * and this goes red on the commit that does it, rather than on a lawyer's Add-to-case.
   *
   * WHAT IT OBSERVES, precisely: `[forumSentence, deadlineDescription, caveatText].filter(Boolean).join(" ")`
   * — the composition read off court-rules/page.tsx — with an EMPTY title, so the result is the whole string
   * MINUS the title, which is what the budget means. The longest of the seven jurisdiction labels, all five
   * caveats whether or not the engine can raise them together (over-counting is free; the headroom is 157),
   * and the longest date `formatIsoDay` can render.
   *
   * WHAT IT DOES NOT OBSERVE, stated rather than left to be found:
   *   · THE RENDERER. This substitutes into the raw ICU template; next-intl renders it. The two differ only
   *     where ICU quoting applies, and quoting only ever SHRINKS the output, so the measurement is an upper
   *     bound — the safe direction for a bound.
   *   · CLDR. The two dates come from the runtime's own locale data, so Node here and a browser there can
   *     differ by a character or two ("Sep" vs "Sept"), and what this measures is NODE's. ⚠️ THE BUDGET ITSELF
   *     HAS NO ROOM FOR THAT: en measured 843 of 843 exactly when this was written, because 843 IS this
   *     measurement — the printed line below is where to read today's number — and a browser
   *     rendering one character longer writes a description one character over the budget with this still
   *     green. What actually absorbs it is one level up, at the coupling assertion: 2000 − 1000 − 843 = 157
   *     characters at the title CAP, and 676 at the corpus's longest title. `measured <= budget` rather than
   *     `===` is there so a locale that renders SHORTER is not a failure, not because slack exists here.
   *   · THE UNIT THE COLUMN COUNTS IN. Every length in this section is JavaScript's `.length`, which counts
   *     UTF-16 code units, while the CHECK it is measured against counts CHARACTERS (`char_length`). The two
   *     differ only on astral characters — an emoji arriving in a copy edit counts 2 here and 1 in Postgres —
   *     and JS is never the SMALLER of the two, so this over-measures and the bound stays safe. Stated rather
   *     than left to be found, because a reader comparing this number against a `char_length` bound by hand
   *     is comparing two different functions.
   *   · A MESSAGE THIS COMPOSITION DOES NOT NAME. If the attach handler starts appending a sixth part, adding
   *     it here is part of that change. The caveat map below is keyed by `DeadlineCaveat`, so a caveat added
   *     to the union fails tsc here; a whole new PART of the sentence cannot be caught that way.
   */
  {
    const MESSAGES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "i18n", "messages");
    const locales = readdirSync(MESSAGES_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.slice(0, -".json".length))
      .sort();

    /**
     * Which message carries each caveat. Typed as a `Record` over the caveat UNION on purpose: a sixth
     * `DeadlineCaveat` is a compile error here, not a silently shorter measurement. `rolled_forward` is the
     * odd one out because it interpolates a date, which is where two of the budget's characters live.
     */
    const CAVEAT_MESSAGE_KEY: Record<DeadlineCaveat, string> = {
      hours_from_event_time: "caveat_hours_from_event_time",
      holidays_unknown: "caveat_holidays_unknown",
      rolled_forward: "caveatRolledForward",
      half_day: "caveat_half_day",
      short_period_working_days: "caveat_short_period_working_days",
    };

    // Every year this module admits is four digits (`parseIsoDay` floors at 1000 and ceils at 9999), so only
    // the month NAME and the day-of-month length vary between renderings — a leap year and a common year
    // together cover every (month, day) pair there is. Measured, because budgeting these two terms at 20
    // characters apiece is precisely how the number that used to sit here came to be 16 characters wrong.
    const longestRenderedDate = (locale: string): string => {
      let longest = "";
      for (const year of [2024, 2026]) {
        for (
          let day = new Date(Date.UTC(year, 0, 1));
          day.getUTCFullYear() === year;
          day = addDays(day, 1)
        ) {
          const rendered = formatIsoDay(toIsoDay(day), locale);
          if (rendered.length > longest.length) longest = rendered;
        }
      }
      return longest;
    };

    // A MISSING KEY MUST FAIL, NOT SHRINK THE NUMBER. Reading an absent message as "" would quietly measure a
    // shorter description and green-light a budget that reality has already passed — the same shape as every
    // other defect on this branch, inside the check written to close one of them. Placeholders are asserted
    // too: a translation that dropped `{event}` changes both the rendering and this measurement, and only one
    // of those two is anybody's job to notice.
    /**
     * SUBSTITUTE EVERY OCCURRENCE, THE WAY THE RENDERER DOES — and take the value as a FUNCTION replacer.
     *
     * 🔴 THIS READ `.replace("{rule}", "").replace("{event}", date)` UNTIL THIS ROUND.
     * `String.prototype.replace` with a STRING pattern substitutes the FIRST occurrence and leaves the rest
     * standing; next-intl substitutes every one. So a template that names `{event}` twice — an entirely
     * ordinary copy edit ("… Event date {event}. Filed on {event}.") — was measured one whole rendered date
     * SHORT, this budget assertion reserved less than the product actually writes, and the shortfall could
     * only ever surface as a 23514 on a lawyer's Add-to-case. An assertion that under-measures never goes
     * red; it is the quietest form of this branch's signature failure, sitting inside the check written to
     * close another instance of it.
     *
     * ⚠️ IT CHANGES NO NUMBER TODAY. Every placeholder in every shipped locale occurs exactly once right
     * now (measured, not assumed — `{rule}` 1, `{event}` 1 in `deadlineDescription`, `{raw}` 1 in
     * `caveatRolledForward`, in both en and ar), so the number printed below did not move when this landed —
     * ar 754, en 843, before and after. That is the point: the hole is in what happens on the NEXT edit to a
     * .json file, which is a change no reviewer of this file would be looking at.
     *
     * The replacement is a FUNCTION rather than a string on purpose. With a string, `$&`, `` $` ``, `$'` and
     * `$$` inside the VALUE are substitution patterns, so a locale whose rendered date ever contained a `$`
     * would be measured as something other than itself — the same class one layer down. A function replacer
     * has no such syntax.
     */
    const fill = (template: string, placeholder: string, value: string): string =>
      template.replaceAll(placeholder, () => value);

    const missingMessages: string[] = [];
    const measured: { locale: string; overhead: number; date: string }[] = [];
    for (const locale of locales) {
      const bundle = JSON.parse(readFileSync(join(MESSAGES_DIR, `${locale}.json`), "utf8")) as Record<
        string,
        Record<string, unknown>
      >;
      const messages = bundle.courtRules ?? {};
      const text = (key: string, requiredPlaceholders: readonly string[] = []): string => {
        const parts = key.split(".");
        let node: unknown = messages;
        for (const part of parts) node = typeof node === "object" && node !== null ? (node as Record<string, unknown>)[part] : undefined;
        if (typeof node !== "string" || node.length === 0) {
          missingMessages.push(`${locale}: courtRules.${key} is missing`);
          return "";
        }
        for (const placeholder of requiredPlaceholders) {
          if (!node.includes(placeholder)) missingMessages.push(`${locale}: courtRules.${key} no longer carries ${placeholder}`);
        }
        return node;
      };

      const date = longestRenderedDate(locale);
      if (date.length === 0) missingMessages.push(`${locale}: formatIsoDay rendered nothing at all`);

      // The forum sentence the attach handler prepends, at its longest — the label plus the longest of the
      // jurisdiction names, taken from `JURISDICTIONS` so an eighth court system is measured the day it lands.
      const jurisdictionLabel = text("jurisdictionLabel");
      const forumSentence = JURISDICTIONS.map((j) => `${jurisdictionLabel}: ${text(`jurisdictions.${j}`)}.`).reduce(
        (longest, candidate) => (candidate.length > longest.length ? candidate : longest),
        ""
      );
      // The template with the title interpolated as EMPTY: what the sentence costs on top of whatever title
      // goes into it.
      const body = fill(fill(text("deadlineDescription", ["{rule}", "{event}"]), "{rule}", ""), "{event}", date);
      const caveatText = (Object.keys(CAVEAT_MESSAGE_KEY) as DeadlineCaveat[])
        .map((caveat) =>
          caveat === "rolled_forward"
            ? fill(text(CAVEAT_MESSAGE_KEY[caveat], ["{raw}"]), "{raw}", date)
            : text(CAVEAT_MESSAGE_KEY[caveat])
        )
        .join(" ");

      measured.push({
        locale,
        overhead: [forumSentence, body, caveatText].filter(Boolean).join(" ").length,
        date,
      });
    }

    check("every message the description is built from is present, with its placeholders", missingMessages, []);
    // A locale set that came back empty would make the assertion below range over nothing and pass — the
    // vacuity that the `expandOnshore` count and the marker-list guard elsewhere in this file exist to refuse.
    check("...in at least the two locales this product ships", locales.length >= 2, true);
    check(
      `the measured description overhead still fits DESCRIPTION_OVERHEAD_BUDGET (${DESCRIPTION_OVERHEAD_BUDGET}, court-rules.ts)`,
      measured.filter((m) => m.overhead > DESCRIPTION_OVERHEAD_BUDGET).map((m) => `${m.locale} measured ${m.overhead}`),
      []
    );
    console.log(
      `       (overhead ${measured
        .map((m) => `${m.locale} ${m.overhead}`)
        .join(", ")} of ${DESCRIPTION_OVERHEAD_BUDGET}; longest date ${measured
        .map((m) => `${m.locale} "${m.date}"`)
        .join(", ")})`
    );

    /**
     * AND NOW DRIVE THE REAL FUNCTION, which is the half `composeDeadlineDescription`'s docblock claimed and
     * nothing did. Everything above RECONSTRUCTS the composition from the raw ICU templates: it proves the
     * MESSAGES are small enough, and it would go on passing if the handler stopped joining the parts the way
     * this script believes it does. That is "the test rebuilt what it believed the handler does" — the exact
     * shape of unobserved claim this branch has now produced eight times, and it was sitting inside the
     * comment that boasted of fixing it.
     *
     * So: build a real next-intl translator per locale, call the SHIPPED function on the longest rule, and
     * hold its output to the same budget. An edit to the handler — a part added, a separator changed, a
     * caveat no longer dropped when empty — now falsifies this.
     *
     * The overhead is measured as `output.length - interpolatedTitle.length`, because the title is the one
     * part that is not this function's cost and is bounded separately by DURABLE_TEXT_LIMITS.title.
     */
    const longest = BUILT_IN_RULES.filter((r) => r.period).sort(
      (a, b) => Math.max(b.titleEn.length, b.titleAr.length) - Math.max(a.titleEn.length, a.titleAr.length)
    )[0];
    const driven: string[] = [];
    const drivenNote: string[] = [];
    if (!longest) driven.push("no period-bearing rule to drive the composer with");
    else {
      const computed = computeDeadline({
        eventDate: "2026-03-02",
        value: longest.period!.value,
        unit: longest.period!.unit,
        jurisdiction: longest.jurisdiction,
      });
      if (!computed) driven.push(`computeDeadline returned null for ${longest.key}`);
      else {
        for (const locale of ["en", "ar"] as const) {
          const messages = locale === "en" ? enMessages : arMessages;
          const t = createTranslator({
            locale,
            messages: messages as Record<string, unknown>,
            namespace: "courtRules",
          }) as unknown as Parameters<typeof composeDeadlineDescription>[0]["t"];
          const out = composeDeadlineDescription({
            t,
            locale,
            rule: longest,
            computed,
            eventDate: "2026-03-02",
          });
          const titleLen = (locale === "ar" ? longest.titleAr : longest.titleEn).length;
          const overhead = out.length - titleLen;
          drivenNote.push(`${locale} ${overhead}`);
          if (out.length > DURABLE_TEXT_LIMITS.description)
            driven.push(`${locale}: composed ${out.length} > description cap ${DURABLE_TEXT_LIMITS.description}`);
          if (overhead > DESCRIPTION_OVERHEAD_BUDGET)
            driven.push(`${locale}: SHIPPED composer overhead ${overhead} > budget ${DESCRIPTION_OVERHEAD_BUDGET}`);
          // ⚠️ THE BUDGET COMPARISON ALONE IS SLACK — difc/f12 raises few caveats, so the driven overhead is
          // ~62/79 against a budget of 843 and a dropped part would never trip it. These two containment
          // checks are what make an edit to the handler actually falsifiable: the composition must still
          // carry the rule's own statement and the event date it was computed from. What they still do NOT
          // catch: a change to the SEPARATOR between parts, or a caveat that stops being appended.
          if (!out.includes(locale === "ar" ? longest.titleAr : longest.titleEn))
            driven.push(`${locale}: composed description no longer contains the rule's own title`);
          if (!out.includes(formatIsoDay("2026-03-02", locale)))
            driven.push(`${locale}: composed description no longer names the event date`);
        }
      }
    }
    check(
      `the SHIPPED composeDeadlineDescription stays inside the same budget (driven, not reconstructed)`,
      driven,
      []
    );
    if (drivenNote.length) console.log(`       (driven overhead ${drivenNote.join(", ")} on ${longest?.key})`);
  }

  const overLongTitles = BUILT_IN_RULES.filter(
    (r) => r.titleEn.length > DURABLE_TEXT_LIMITS.title || r.titleAr.length > DURABLE_TEXT_LIMITS.title
  ).map((r) => `${r.key} en=${r.titleEn.length} ar=${r.titleAr.length} period=${r.period ? "yes" : "no"}`);
  check(
    `every rule title fits case_deadlines.title and court_rule_calcs.rule_title/_ar (${DURABLE_TEXT_LIMITS.title}, migration 00042)`,
    overLongTitles,
    []
  );

  // `case_deadlines.source` receives the CITATION, and it is the same class of copied corpus value on a
  // sibling column of the same constraint — `rak/k6`'s citation is 344 characters and was over the old 300
  // already, reachable the moment that rule gains a period or a second instrument lands on one that has one.
  check(
    `every citation fits case_deadlines.source (${DURABLE_TEXT_LIMITS.source}, migration 00042)`,
    BUILT_IN_RULES.filter((r) => r.citation.length > DURABLE_TEXT_LIMITS.source).map(
      (r) => `${r.key} ${r.citation.length}`
    ),
    []
  );

  // THE COUPLING, ASSERTED AGAINST THE CAP AND NOT AGAINST TODAY'S LONGEST TITLE.
  //
  // 🔴 IT READ `longestTitle + BUDGET <= description` UNTIL THIS ROUND, UNDER A COMMENT SAYING IT "fails on a
  // long new title and on a raised title cap alike". IT COULD NOT. `DURABLE_TEXT_LIMITS.title` appears nowhere
  // in that expression, so raising the cap to 1200 left this green on a corpus whose longest title is 481,
  // while a rule written up to the new cap would produce a 2043-character description that `case_deadlines`
  // refuses with 23514 on a column no lawyer typed into. A comment claiming a coverage the expression does not
  // have is this branch's signature defect, and it was sitting inside the section written to name that defect.
  //
  // The cap is what the next title may legally grow to, so the cap is what has to fit. The corpus's own worst
  // case is still PRINTED below — it is the headroom a reader wants — but it is not what is asserted, because
  // a corpus number cannot fail on a change to a number that is not in it.
  const longestTitle = Math.max(...BUILT_IN_RULES.flatMap((r) => [r.titleEn.length, r.titleAr.length]));
  check(
    `a title AT the cap still leaves room for the description built around it (${DURABLE_TEXT_LIMITS.title} + ${DESCRIPTION_OVERHEAD_BUDGET} <= ${DURABLE_TEXT_LIMITS.description})`,
    DURABLE_TEXT_LIMITS.title + DESCRIPTION_OVERHEAD_BUDGET <= DURABLE_TEXT_LIMITS.description,
    true
  );
  // Printed rather than merely asserted, because the number that matters here is the HEADROOM and a green
  // tick hides how much of it is left. 481 of 1000 when this was written.
  console.log(
    `       (longest title ${longestTitle}/${DURABLE_TEXT_LIMITS.title}, longest citation ${Math.max(
      ...BUILT_IN_RULES.map((r) => r.citation.length)
    )}/${DURABLE_TEXT_LIMITS.source}, description at the title cap ${
      DURABLE_TEXT_LIMITS.title + DESCRIPTION_OVERHEAD_BUDGET
    }/${DURABLE_TEXT_LIMITS.description}, at the corpus's longest title ${
      longestTitle + DESCRIPTION_OVERHEAD_BUDGET
    })`
  );
}

// ── What a deadline is keyed on, and what may safely share a key ────────────────────────────────
//
// `deadlineSourceKey` is the identity the 00031 D unique index dedupes `case_deadlines` on, and it was being
// built from `rule.key` — the PER-FORUM identity. `expandOnshore` fans one federal provision into five
// identical entries, so attaching `dubai/ps5` and then `federal/ps5` to the same matter from the same event
// date produced two rows with the same title, the same citation and the same due date that the index could
// not refuse, because the keys differed. On the case's Deadlines tab there was then nothing whatever to tell
// the two rows apart. `ruleIdentity` resolves which identity a caller wants; these assertions cover the two
// conditions that make handing five cards one identity SAFE rather than merely tidier.
{
  check("an identity prefers the provision over the rule row", ruleIdentity({ key: "dubai/ps5", provisionId: "provision/ps5" }), "provision/ps5");
  check("...and falls back to the key when there is no provision", ruleIdentity({ key: "dubai/d1" }), "dubai/d1");
  // The page's firm-rule projection sets `provisionId: null` rather than omitting it — a firm rule is one row
  // in one court system, so its key already IS its provision. An absent field and a NULL column must mean the
  // same thing here for the same reason they must in `subjectOf`.
  check("...and treats a NULL provision as absent", ruleIdentity({ key: "some-uuid", provisionId: null }), "some-uuid");

  const carriers = BUILT_IN_RULES.filter((r) => r.provisionId);
  const keys = new Set(BUILT_IN_RULES.map((r) => r.key));
  // CONDITION ONE — THE NAMESPACE CANNOT COLLIDE. A `provisionId` that equalled some rule's key would make
  // that rule's deadlines and the provision's the same row. Built-in keys start with a `Jurisdiction` and
  // firm keys are row UUIDs with no slash at all, so `provision/…` is reachable by nothing else — but that is
  // an argument, and an argument is not a check.
  check(
    "every provision identity sits in its own namespace",
    carriers.filter((r) => !r.provisionId!.startsWith("provision/")).map((r) => r.key),
    []
  );
  check(
    "no provision identity collides with a rule key",
    [...new Set(carriers.map((r) => r.provisionId!))].filter((p) => keys.has(p)).sort(),
    []
  );
  // ...and `deadlineSourceKey` joins the identity to the event date with an "@", which the page splits back
  // off by prefix in `eventDateFromSourceKey`. An identity containing an "@" would parse back as a different
  // date, or as none, and the re-apply button on the corrections panel would go dead.
  check(
    "no identity contains the character the source key joins on",
    [...keys, ...carriers.map((r) => r.provisionId!)].filter((id) => id.includes("@")).sort(),
    []
  );
  check("the source key is the identity, the separator and the date", deadlineSourceKey("provision/ps5", "2026-06-01"), "provision/ps5@2026-06-01");

  // CONDITION TWO — AND IT IS THE ONE THAT MAKES SHARING SAFE. Five entries may collapse onto one deadline
  // row only because they are identical in everything that row COPIES: the two titles, the citation, the
  // category and the period. This is the assertion that used to compare `titleEn` alone, selected by key
  // text; it now ranges over the whole copied tuple and takes its groups from `provisionId`.
  //
  // ⚠️ THE DUE DATE IS NOT IN THE TUPLE, AND CANNOT BE. It is computed from the period AND the forum's court
  // calendar, and Sharjah's is a four-day week where the other four onshore forums run Sat/Sun weekends — so
  // the same provision and event date can genuinely produce a different date on the Sharjah tab.
  //
  // 🔴 THIS COMMENT USED TO CALL THAT "the intended behaviour ... last tab wins, visibly", AND IT WAS WRONG.
  // Under a bare provision identity the Sharjah attach collided with 23505 on a row computed from a DIFFERENT
  // calendar, and the attach handler's repair branch — which exists to rewrite a date left stale by a
  // CORRECTED rule — could not tell the two apart: it UPDATEd a stored filing date three days later and reset
  // a completed deadline to pending, under a message saying the deadline was updated. That is not "last tab
  // wins, visibly", it is a stored legal date moving with nothing on screen saying which forum moved it, and
  // court-rules/page.tsx now names it the defect ("this feature's own canon in reverse"). Two files in one
  // tree said opposite things about the same scenario; this was the stale one.
  //
  // WHAT ACTUALLY HOLDS NOW: a deadline is keyed by `deadlineIdentity`, which qualifies the provision with the
  // forum GROUP, so Sharjah keys separately from the four Sat/Sun forums and the collision cannot arise. The
  // tuple below is therefore still the right set — it covers everything a deadline COPIES — and the due date
  // is handled by the key instead. The section immediately below asserts the grouping that makes that true.
  const tupleOf = (r: BuiltInRule) =>
    JSON.stringify([r.titleEn, r.titleAr, r.citation, r.category, r.period, r.subject ?? null, r.track ?? null]);
  const provisionTuples = new Map<string, Set<string>>();
  for (const r of carriers) {
    const seen = provisionTuples.get(r.provisionId!) ?? new Set<string>();
    seen.add(tupleOf(r));
    provisionTuples.set(r.provisionId!, seen);
  }
  check(
    "rules sharing one identity are identical in everything a deadline copies",
    [...provisionTuples.entries()].filter(([, seen]) => seen.size !== 1).map(([p, seen]) => `${p} (${seen.size} variants)`).sort(),
    []
  );
}

// ── CONDITION THREE — two forums may share a deadline key only if they compute the same DATE ─────
//
// The other half of the tuple assertion above, and the half that was a paragraph rather than a check until
// this round. `deadlineIdentity` qualifies a provision with a forum-GROUP token from `DEADLINE_FORUM_GROUPS`
// (dubai/abudhabi/rak/federal = one group, sharjah its own, difc and adgm their own), and that grouping is a
// CLAIM ABOUT A DIFFERENT TABLE: `computeDeadline` is a pure function of the event date, the period and
// `COURT_CALENDARS[jurisdiction]`, so forums may share a key only while their calendar entries agree.
//
// 🔴 IT WAS ASSERTED BY NOTHING, WHILE TWO DOCBLOCKS IN court-rules.ts SAID IN THE PRESENT TENSE THAT THIS
// FILE ASSERTED IT ("court-rules.check.mts is where that becomes an assertion rather than a paragraph").
// `deadlineCalendarShape` was exported with zero callers. That is this branch's signature failure — a claim
// of correctness nothing observes — aimed at the fix for the collision defect itself, and the consequence is
// concrete: correct `COURT_CALENDARS.rak` (a weekend, `fixedLengthMonths`, the Friday half-day) without
// moving `rak` out of `onshore5`, and two forums under ONE key compute different dates again. Attach
// `dubai/ps2` and then `rak/ps2` to one matter from one event date, the second INSERT collides with 23505 on
// the 00031 D unique index, and the repair branch reads a different stored date, concludes the RULE was
// corrected, and moves a filing date. Exactly the defect the grouping was introduced to remove, re-armed by
// an edit two files away, with the guard existing only as a sentence.
//
// ⚠️ THE TOKEN IS READ BACK OUT OF `deadlineIdentity`, NOT OUT OF `DEADLINE_FORUM_GROUPS`. The constant is
// module-private, but that is not the reason: what ends up inside a live `source_key` is whatever
// `deadlineIdentity` builds, and asserting over the constant would test the table the key is supposed to come
// from rather than the key. If the two ever disagree, the value on the row is the one that matters.
{
  const PROBE_PROVISION = "provision/calendar-shape-probe";
  const probeIdentity = (j: Jurisdiction) =>
    deadlineIdentity({ key: `${j}/probe`, provisionId: PROBE_PROVISION, jurisdiction: j });

  // The shape below only means anything if the key is group-qualified AT ALL. Asserted first, because a
  // `deadlineIdentity` that stopped appending the token would leave the pair loop reading one token for
  // everything — which fails loudly here, and is why the fallback below is deliberately a single shared
  // marker rather than a per-forum one.
  // The three assertions here report the VALUE rather than a bare `false`. A `FAIL … got false want true` on
  // an identity tells a reader that something is wrong with the key and nothing about what the key now is,
  // which is the first question — and on this branch the answer has twice been "it lost its suffix" and once
  // "two forums that must not share one now do".
  const SHAPED = "provision/calendar-shape-probe#<token>";
  check(
    "a deadline identity is the provision qualified by a forum-group token",
    /^provision\/calendar-shape-probe#[a-z0-9]+$/.test(probeIdentity("dubai")) ? SHAPED : probeIdentity("dubai"),
    SHAPED
  );
  // ...and only if the grouping is NON-TRIVIAL. Seven forums in seven groups would satisfy every pair check
  // vacuously while quietly abandoning the five-identical-rows fix, so the two facts the design rests on are
  // pinned by name: the Sat/Sun onshore forums really do share a key, and Sharjah's four-day week really does
  // keep it out. Neither is a legal statement; both are what `DEADLINE_FORUM_GROUPS` exists to say.
  check("dubai and federal share one deadline key", probeIdentity("federal"), probeIdentity("dubai"));
  check(
    "sharjah does not share dubai's",
    probeIdentity("sharjah") === probeIdentity("dubai") ? `both ${probeIdentity("dubai")}` : "separate keys",
    "separate keys"
  );

  const groups = new Map<string, Jurisdiction[]>();
  for (const j of JURISDICTIONS) {
    const id = probeIdentity(j);
    // `lastIndexOf`, because the token is a SUFFIX: `deadlineIdentity` appends `#<group>` to an identity it
    // does not otherwise constrain. `indexOf` read the first `#`, so an identity that ever carried one of its
    // own would have handed this loop a token with the tail of the identity glued to its front — harmless for
    // the fixed probe provision here, and the wrong method for the question either way. The same
    // first-occurrence assumption is what made the overhead measurement above under-count and the migration
    // grep above read one statement of several; this is the third place in this file it appeared.
    const token = id.includes("#") ? id.slice(id.lastIndexOf("#") + 1) : "(unqualified)";
    groups.set(token, [...(groups.get(token) ?? []), j]);
  }

  // Every PAIR, not every group against a representative: the failure message has to name which two forums
  // disagree and print both shapes, because the next person's question is not "is it broken" but "which one
  // drifted, and in which field".
  const drifted: string[] = [];
  for (const [token, forums] of groups) {
    for (let a = 0; a < forums.length; a++) {
      for (let b = a + 1; b < forums.length; b++) {
        const shapeA = deadlineCalendarShape(forums[a]);
        const shapeB = deadlineCalendarShape(forums[b]);
        if (shapeA !== shapeB) {
          drifted.push(`${token}: ${forums[a]} ${shapeA} != ${forums[b]} ${shapeB}`);
        }
      }
    }
  }
  check("forums sharing a deadline key have identical court calendars", drifted, []);

  // ⚠️ AND THE SAME QUESTION ASKED OF THE ASSERTION ABOVE: what wrong state would still let IT print success?
  // One — `deadlineCalendarShape` builds its string from four named fields, so a field ADDED to
  // `COURT_CALENDARS` later and not added to the shape is invisible to it. The shape would match, the tokens
  // would stay, and the dates would diverge. So the grouping is also asserted against the thing it is really
  // a claim about: `computeDeadline` itself, over every event date of a holiday-covered year and every period
  // form the ENGINE can be asked for. This is the assertion that cannot be fooled by a stale mirror; the shape
  // one stays because it is what NAMES the drifted field when this fires.
  //
  // 🔴 AND IT SHIPPED WITH THE SAME DEFECT IT WAS WRITTEN TO CLOSE. The hand-written list below used to hold
  // calendar_days, working_days, months and hours under a comment saying it covered "every period form the
  // corpus uses" — while `difc/f1` carries `{ value: 6, unit: "years" }` and NO built-in rule uses `months`
  // at all. So the sweep was narrower than its own sentence in the direction that matters (`computeDeadline`
  // has a `case "years":` branch, reading `fixedLengthMonths` off the very table this section polices, and
  // the sweep never evaluated it) and wider in the direction that does not. A divergence in year arithmetic
  // between two grouped forums — a six-year onshore limitation period is the obvious way to reach one — would
  // have passed silently, which is defect 7 re-opened inside the fix for defect 4.
  //
  // MEASURED RATHER THAN RESTATED, both directions, because a list of units is a closed set and this branch's
  // own coverage canon says a closed set has to fail when it stops being closed:
  //
  //   · WHAT THE CORPUS USES, over `BUILT_IN_RULES` at the time of writing: `calendar_days` (71 rules, values
  //     7/10/14/15/21/28/30), `working_days` (11, values 3/7/10/21), `hours` (2, both 24) and `years` (1,
  //     `difc/f1` at 6). `months` is used by no built-in rule — but it is a `PeriodUnit`, the firm-rule
  //     editor offers all five, and 00031's CHECK admits all five, so a firm rule CAN carry one.
  //   · WHAT IS SWEPT: every distinct (value, unit) the corpus actually carries — DERIVED, so a new rule
  //     widens the sweep on the commit that adds it and nothing has to remember — UNION the boundary values
  //     below, which cover the cases no corpus rule happens to sit on.
  //
  // The boundary table is a `Record<PeriodUnit, …>`: a SIXTH unit added to the union is a compile error here,
  // not a quietly narrower sweep. That is the part that could not have been got wrong twice.
  const PROBE_VALUES_BY_UNIT: Record<PeriodUnit, readonly number[]> = {
    // 3 and 6 sit either side of the free-zone short-period threshold; 5 is the boundary itself; 30 is the
    // ordinary onshore period and the one most likely to roll forward off a holiday block.
    calendar_days: [1, 3, 5, 6, 30],
    working_days: [1, 5],
    // 6 and 36 are NOT multiples of 24 — the values where rounding down and rounding up disagree, and the
    // shape of input that hid the `Math.ceil` defect this file records at the hours section.
    hours: [6, 36, 48],
    // Onshore counts a month as a fixed 30 days and the free zones as the equivalent calendar day, so this is
    // a unit where two forums in one group genuinely could diverge if `fixedLengthMonths` drifted.
    months: [1, 12],
    // The unit the hand-written list omitted. `years` reads `fixedLengthMonths` too (365 days vs +12 months),
    // so it is a second, independent way for that one field to split a group.
    years: [1, 6],
  };
  const probeKey = (p: { value: number; unit: PeriodUnit }) => `${p.value} ${p.unit}`;
  const PROBE_PERIODS: ReadonlyArray<{ value: number; unit: PeriodUnit }> = [
    ...new Map(
      [
        ...BUILT_IN_RULES.flatMap((r) => (r.period ? [{ value: r.period.value, unit: r.period.unit }] : [])),
        ...(Object.entries(PROBE_VALUES_BY_UNIT) as [PeriodUnit, readonly number[]][]).flatMap(([unit, values]) =>
          values.map((value) => ({ value, unit }))
        ),
      ].map((p) => [probeKey(p), p] as const)
    ).values(),
    // Ordered so two runs on two machines report the same divergence first. Compared with `<` rather than
    // `localeCompare`, which reads the runtime's default locale — the output of this file is diffed BETWEEN
    // runs (that is how the timezone matrix is checked), so nothing in it may depend on the environment.
  ].sort((a, b) => (probeKey(a) < probeKey(b) ? -1 : probeKey(a) > probeKey(b) ? 1 : 0));

  // A unit whose boundary list was emptied would type-check and sweep nothing — the marker-list vacuity from
  // the track section, one file down. Asserted against the units actually swept rather than against the table,
  // so it covers the derived half too.
  const sweptUnits = new Set(PROBE_PERIODS.map((p) => p.unit));
  check(
    "every period unit the engine accepts is exercised by the divergence sweep",
    (Object.keys(PROBE_VALUES_BY_UNIT) as PeriodUnit[]).filter((u) => !sweptUnits.has(u)),
    []
  );
  const SWEEP_YEAR = HOLIDAY_YEARS_COVERED[0];
  const answerOf = (j: Jurisdiction, eventDate: string, p: { value: number; unit: PeriodUnit }) => {
    const r = computeDeadline({ eventDate, value: p.value, unit: p.unit, jurisdiction: j });
    // The whole answer, not just the date: the caveats are copied into `case_deadlines.description`, so two
    // forums that agree on the date and disagree on the caveats still write different rows.
    return r === null ? "null" : JSON.stringify([r.dueDate, r.rawDueDate, [...r.caveats].sort()]);
  };
  const diverged: string[] = [];
  // TWO PINS, because EVERY failure mode of this sweep is silence. An empty `groups`, a group with one forum
  // in it, an empty `PROBE_PERIODS`, a `SWEEP_YEAR` that no date matches — each leaves `diverged` empty and
  // prints `ok`, and the same is true of an engine that answered `null` to everything, since "null" equals
  // "null". So the sweep counts what it actually evaluated and refuses both.
  let comparisons = 0;
  const uncomputed: string[] = [];
  for (const [token, forums] of groups) {
    for (let a = 0; a < forums.length; a++) {
      for (let b = a + 1; b < forums.length; b++) {
        for (const p of PROBE_PERIODS) {
          for (let day = new Date(Date.UTC(SWEEP_YEAR, 0, 1)); day.getUTCFullYear() === SWEEP_YEAR; day = addDays(day, 1)) {
            const eventDate = toIsoDay(day);
            const answerA = answerOf(forums[a], eventDate, p);
            const answerB = answerOf(forums[b], eventDate, p);
            comparisons++;
            if (answerA === "null" || answerB === "null") {
              // Every probe here is a positive period on a real date inside the four-digit range, so a refusal
              // is a defect in the engine and not a shape this sweep is entitled to skip past.
              uncomputed.push(`${token}: ${forums[a]}/${forums[b]} on ${eventDate} + ${probeKey(p)}`);
              break;
            }
            if (answerA !== answerB) {
              // FIRST divergence per pair and period, not every one: 365 lines of the same finding buries it.
              diverged.push(
                `${token}: ${forums[a]} vs ${forums[b]} on ${eventDate} + ${p.value} ${p.unit} — ${answerA} != ${answerB}`
              );
              break;
            }
          }
        }
      }
    }
  }
  check(`forums sharing a deadline key compute the same answer, every day of ${SWEEP_YEAR}`, diverged, []);
  check("...on a period every forum could actually compute", uncomputed.slice(0, 5), []);
  // The pin. `onshore5` holds four forums, so six pairs × the swept periods × every day of the year; the
  // number is printed rather than compared to a literal because it MUST move when the corpus gains a period
  // form or a forum joins a group, and a literal here would only ever be a second thing to update. What is
  // asserted is that it is not zero — the state in which everything above this line is true of nothing.
  check("the divergence sweep actually compared something", comparisons > 0, true);
  // Printed, not merely asserted, for the same reason the length headroom is: a green tick hides WHICH forums
  // are currently welded together, and that is the fact an editor of COURT_CALENDARS needs in front of them.
  // The shape is [weekend, shortPeriodWorkingDaysMax, fixedLengthMonths, fridayIsHalfDay].
  console.log(
    `       (${comparisons.toLocaleString("en-US")} comparisons: ${PROBE_PERIODS.length} period forms over ${
      sweptUnits.size
    } units, every day of ${SWEEP_YEAR})`
  );
  for (const [token, forums] of groups) {
    console.log(`       (${token}: ${forums.join(", ")} — ${deadlineCalendarShape(forums[0])})`);
  }
}

// ── The division a rule belongs to is written into the rule's own text ──────────────────────────
//
// `RuleTrack`'s docblock declares this load-bearing and says why: the track drives a badge and a filter, and
// both of those live on a SCREEN. `titleEn`/`titleAr` are what `court_rule_calcs.rule_title` and
// `case_deadlines.title` COPY, and those rows outlive every screen that made them. A deadline attached from
// the ADGM Employment rule has to say Employment on the row, or in six months it is an unattributed 14-day
// date sitting beside a 28-day one with nothing to tell them apart. Provenance must survive to the point of
// commitment; a badge does not travel and a title does.
//
// It was declared and enforced by nothing, and FOUR of twenty entries breached it — `g17` carried
// `adgm_small_claims` while its title named only the Commercial and Civil Division, so the badge said one
// thing and the durable row said the opposite.
//
// ⚠️ WHAT THIS DOES AND DOES NOT CATCH, PRECISELY. It is a vocabulary test, not a proof. Each track lists the
// phrasings that count as naming its scope, in both languages, and a rule passes if its title contains one of
// them. So it CATCHES: a title that names no scope at all, a title that names only a DIFFERENT track's scope
// (the `g17` defect exactly), and a title translated into Arabic with the scope clause dropped — the
// asymmetry no English-reading reviewer would see. It does NOT catch a title that names the right division
// and then states the wrong period, or one that names its scope in a truthful phrasing nobody added to the
// table below (which fails, loudly and wrongly, and the fix is to add the phrasing rather than to weaken the
// entry). It cannot be made complete: a division's name can be spelled several truthful ways and `dubai_rdsc`
// is named by its Centre rather than by a Division.
//
// ⚠️ THE WEAKEST PASSING ENTRY IS `dubai/d21`, which names the forum only as "the Centre" / "المركز" — enough
// for a reader who already knows which Centre, and less than d19 and d20 give. It is admitted rather than
// failed because the row also carries the citation, and because rewriting a verified title to satisfy a test
// is the wrong direction of fit. Recorded here so the concession is visible rather than buried in the table.
//
// ⚠️ AND ONE RULE IS EXEMPT BY NAME, WHICH IS WHY THERE IS A LIST BELOW AND NOT A LOOSER MATCHER. `difc/f13`
// carries `difc_general` and its title names only "RDC 44.80" — a bare rule number, which the marker table
// deliberately refuses. The catalogue's refusal to give it f12's scope sentence is the correct call (the
// sentence would be an unsourceable legal negative about Part 53) and this assertion is also correct, so the
// two are irreconcilable and one of them has to say so out loud. It is done as a per-rule entry carrying its
// own reason and a pointer to the catalogue, because that is auditable in a diff: adding `RDC 44.80` to the
// marker table instead would have made this check pass for ANY Part 44 rule whatever, forever, including the
// ones not written yet — the green-tick-over-an-unenforced-invariant failure that this branch has now
// produced three times. Two guards below keep the list from rotting into a general escape hatch: an exemption
// dies when its rule's track changes, and it dies when the title stops needing it.
{
  const TRACK_TITLE_MARKERS: Record<RuleTrack, { en: readonly string[]; ar: readonly string[] }> = {
    adgm_commercial_civil: { en: ["Commercial and Civil Division"], ar: ["دائرة المنازعات التجارية والمدنية"] },
    adgm_fast_track: { en: ["Fast Track"], ar: ["المسار السريع"] },
    adgm_small_claims: { en: ["Small Claims Division"], ar: ["دائرة الدعاوى الصغيرة"] },
    adgm_employment: { en: ["Employment Division"], ar: ["دائرة المنازعات العمالية"] },
    adgm_real_property: { en: ["Real Property Division"], ar: ["دائرة المنازعات العقارية"] },
    // The RESIDUAL DIFC route, which has no division of its own to name — so what counts is the sentence that
    // does the same work: saying that this is the general rule and something else has its own, or naming the
    // Part the period comes from and what it yields to. A bare "RDC 44.80" is deliberately NOT in this list:
    // a rule number tells a reader where the period was found, not which claims it governs, and admitting it
    // would make this entry pass for any Part 44 rule whatever.
    difc_general: { en: ["general rule", "Part 44"], ar: ["القاعدة العامة", "الجزء 44"] },
    difc_probate: { en: ["probate claim"], ar: ["تصفية التركات"] },
    difc_part8: { en: ["Part 8"], ar: ["الجزء 8"] },
    difc_sct: { en: ["Small Claims Tribunal"], ar: ["محكمة الدعاوى الصغيرة"] },
    dubai_rdsc: { en: ["Rental Disputes Settlement Centre", "the Centre"], ar: ["مركز فض المنازعات الإيجارية", "المركز"] },
  };
  // A track with an empty marker list would pass every rule carrying it while looking like a covered one —
  // the green tick over an unenforced invariant, one level down inside the enforcement itself.
  check(
    "every track's marker list actually contains markers",
    RULE_TRACKS.filter(
      (t) => TRACK_TITLE_MARKERS[t].en.length === 0 || TRACK_TITLE_MARKERS[t].ar.length === 0
    ),
    []
  );

  /** Which of a rule's two titles fail to name the scope its own track declares. Empty means it passes. */
  const missingScopeIn = (r: BuiltInRule): string[] => {
    const markers = TRACK_TITLE_MARKERS[r.track!];
    return [
      markers.en.some((m) => r.titleEn.toLowerCase().includes(m.toLowerCase())) ? null : "en",
      markers.ar.some((m) => r.titleAr.includes(m)) ? null : "ar",
    ].filter((x): x is string => x !== null);
  };

  /**
   * THE RULES THIS INVARIANT DOES NOT REACH, NAMED ONE BY ONE, EACH WITH THE SOURCING DECISION THAT PUT IT
   * HERE. Not a loosened matcher, not a dropped track, not a shorter marker list — because a weakened matcher
   * makes the check green over every FUTURE rule that breaches the invariant too, and nobody reviewing a diff
   * can see that it did. An entry here has a key, a track and a reason, and adding one is a paragraph a
   * reviewer has to read and agree with.
   *
   * ⚠️ THE ASYMMETRY THAT PRODUCED THE FIRST ENTRY IS WORTH UNDERSTANDING BEFORE ADDING A SECOND. The
   * invariant asks a title to state its own scope. Stating a scope is a POSITIVE claim when the rule has a
   * division to name, and it can always be sourced from the instrument that creates the division. But where a
   * track is the RESIDUAL one — `difc_general` is "Part 44, minus whatever has its own Part" — the same
   * sentence is a claim about what a rule does NOT govern, and that has to be sourced from the special
   * provision it yields to. Where no such provision exists, the honest sentence cannot be written at all, and
   * the corpus's standing rule is that an unsourced legal negative must not be shipped onto a card that is
   * COPIED into `case_deadlines.title` and outlives the screen that made it. That is a limit of the corpus,
   * not of the check, and it is recorded here rather than papered over in the marker table.
   */
  const TRACK_SCOPE_EXEMPT: readonly { key: string; track: RuleTrack; why: string }[] = [
    {
      key: "difc/f13",
      track: "difc_general",
      why:
        "f13 is the RESPONDENT's limb of the appeal whose APPELLANT's limb is f12. f12 carries the scope " +
        "sentence, and it is quoted, not inferred: RDC 44.3 makes Part 44 subject to any special provision " +
        "for a particular category of appeal, and Part 53 is one — it puts the appellant's notice on an " +
        "appeal from the Small Claims Tribunal at 14 days (RDC 53.107, shipped as f14). The equivalent " +
        "sentence for a respondent would be the claim that a respondent on an SCT appeal is likewise outside " +
        "Part 44, and THAT is what cannot be sourced. " +
        "⚠️ THIS ENTRY PREVIOUSLY GAVE A REASON THAT A PRIMARY-SOURCE RE-READ DISPROVED. It said Part 53 " +
        "'contains NO respondent's period at all, so 44.3 has nothing specific to yield to'. Part 53 does " +
        "contain one: RDC 53.117 requires the Court of First Instance to send 'directions for the filing of " +
        "the respondent's submissions in opposition, usually within 7 days of the order granting permission " +
        "to appeal'. What remains genuinely unsettled is narrower and is a question the instruments do not " +
        "answer: whether 53.117(2)'s 'submissions in opposition' and a 44.79 'respondent's notice' are the " +
        "same document. Part 44's own vocabulary treats them as different (44.14 is pre-permission " +
        "opposition; 44.75-44.86 is the respondent's notice), yet 53.117(2) borrows 44.80(2)(a)'s trigger " +
        "and sits where 44.73 sits in the timeline. Neither Part mentions the other. " +
        "SO THE EXEMPTION STANDS, FOR A BETTER REASON THAN IT HAD: writing the scope sentence would ship an " +
        "unsourced legal negative into a title that is copied into case_deadlines.title and outlives the " +
        "screen. And the card is safe without it — f13 opens 'Where the Court gives no direction', which is " +
        "RDC 44.79(1)'s own residual, so a court-directed 7 days displaces the 21 without this corpus having " +
        "to assert which Part governs. " +
        "The remedy if it ever becomes sourceable is to write the sentence into f13's two titles and DELETE " +
        "this entry — which the staleness assertion below will then require.",
    },
  ];
  const exemptKeys = new Set(TRACK_SCOPE_EXEMPT.map((e) => e.key));

  // GUARD ONE — an exemption is granted to a rule ON a track, and it expires when either changes. Pinning the
  // track matters: the whole defect this section exists for was `g17` carrying one track while its title named
  // another, so an exemption that survived a track edit would be the same bug wearing this list as cover.
  check(
    "every scope exemption still names a rule that exists and carries the track it was granted against",
    TRACK_SCOPE_EXEMPT.filter((e) => {
      const rule = BUILT_IN_RULES.find((r) => r.key === e.key);
      return !rule || rule.track !== e.track;
    }).map((e) => `${e.key} (${e.track})`),
    []
  );

  // GUARD TWO — and it expires when it stops being needed. A title that has since been given a sourceable
  // scope sentence must lose its exemption, or the list quietly becomes a place where rules go to stop being
  // checked. This is the assertion that keeps the list SHORT rather than merely honest.
  check(
    "no scope exemption shadows a title that now names its scope on its own",
    TRACK_SCOPE_EXEMPT.filter((e) => {
      const rule = BUILT_IN_RULES.find((r) => r.key === e.key && r.track === e.track);
      return rule !== undefined && missingScopeIn(rule).length === 0;
    }).map((e) => `${e.key} no longer needs its exemption`),
    []
  );

  const unscoped = BUILT_IN_RULES.filter((r) => r.track && !exemptKeys.has(r.key))
    .map((r) => {
      const missing = missingScopeIn(r);
      return missing.length ? `${r.key} (${r.track}) missing in ${missing.join("+")}` : null;
    })
    .filter((x): x is string => x !== null);
  // The exempt count is IN THE ASSERTION NAME, not hidden in a comment: the one line an operator reads has to
  // say that this invariant is enforced over all but one of the twenty track-carrying rules, not over all of
  // them. A count in the name also means growing the list edits the check's own output, where it is seen.
  check(
    `every track-carrying title names its own scope, in both languages (${TRACK_SCOPE_EXEMPT.length} named exemption${
      TRACK_SCOPE_EXEMPT.length === 1 ? "" : "s"
    })`,
    unscoped,
    []
  );
  console.log(
    `       (exempt, with reasons above: ${TRACK_SCOPE_EXEMPT.map((e) => `${e.key} [${e.track}]`).join(", ")})`
  );
}

console.log(
  failures === 0 ? `\nALL PASS (${BUILT_IN_RULES.length} rules in the catalogue)\n` : `\n${failures} FAILURE(S)\n`
);
process.exit(failures === 0 ? 0 : 1);
