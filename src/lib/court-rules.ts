/**
 * §3 court rules — the shared contract between the court-rules page, the case Deadlines tab, and
 * migration 00031.
 *
 * Three things live here and nowhere else:
 *
 *  1. THE DEADLINE ENGINE. Every date computation in the feature goes through `computeDeadline`. The mock
 *     page had its own 22-line version, and it was wrong in four independent ways at once — see the block
 *     comment above the engine. A deadline calculator in a legal product is the one place where "roughly
 *     right" is indistinguishable from a missed filing, so the arithmetic is written once, in UTC, with the
 *     unit and the jurisdiction as explicit inputs rather than assumptions. `caveatsForStoredCalc` is the
 *     read-back side of the same decision: a calculation pulled out of history says what a fresh one said.
 *
 *  2. THE JURISDICTION CONFIGURATION. Which days are non-working, and which public holidays are known for
 *     which years. Both are FACTS ABOUT THE WORLD that change, so they are data with a recorded coverage
 *     window — not a hardcoded array that silently stops being true (the mock's holiday list covered 2026
 *     only and skipped nothing at all from 2027 onward, without saying so). `corpusIsStale` applies that
 *     same standard to the rule corpus itself: a verification date that ages past its window reports it,
 *     rather than sitting on the page as a number nobody re-reads.
 *
 *  3. THE ERROR CODES the 00031 constraints and triggers raise, mapped to translation keys.
 *
 * The verified rule corpus itself is in `./court-rules-catalogue`, kept separate only for length.
 */

import { friendlyDbError, type Translator } from "./db-error";
import { CORPUS_VERIFIED_AS_OF } from "./court-rules-catalogue";
import type {
  Jurisdiction,
  NotComputableReason,
  PeriodUnit,
  RuleCategory,
  RuleTrack,
  Subject,
} from "./court-rules-catalogue";

export type { Translator } from "./db-error";
export type {
  BuiltInRule,
  Jurisdiction,
  NotComputableReason,
  PeriodUnit,
  RuleCategory,
  RuleTrack,
  Subject,
} from "./court-rules-catalogue";
// `builtInRuleKey` and `rulesForJurisdiction` used to be re-exported here and were never called from
// anywhere — the catalogue writes literal keys ("dubai/d1") and the page filters by jurisdiction inline.
// They are gone rather than kept "in case": an unused export reads as a supported way to do something, and
// the invariant `builtInRuleKey` would have guaranteed structurally is asserted in court-rules.check.mts
// instead ("every rule key is prefixed with its own jurisdiction").
export {
  BUILT_IN_RULES,
  JURISDICTIONS,
  RULE_CATEGORIES,
  RULE_TRACKS,
  SUBJECTS,
  subjectOf,
} from "./court-rules-catalogue";

/**
 * The day the corpus was last checked against primary sources, re-exported rather than left in the
 * catalogue.
 *
 * The page imports the corpus from THIS module and never from `./court-rules-catalogue` — that is the whole
 * point of the projection layer, so that a screen never has to know whether a rule came from the built-in
 * list or from a `court_rules` row. A provenance date reachable only through the file the page does not
 * import is a date the page cannot render, and one that no reader would find. It travels with the rules.
 *
 * It is a plain `YYYY-MM-DD` string, so `parseIsoDay` reads it and `corpusIsStale` below judges it.
 */
export { CORPUS_VERIFIED_AS_OF };

// ---------------------------------------------------------------------------------------------
// UTC calendar-day arithmetic
// ---------------------------------------------------------------------------------------------

/**
 * Every function below works on a DATE — a calendar day — not an instant, and does so entirely in UTC.
 *
 * This is the fix for the defect that made the mock's answer depend on the reader's laptop. Its loop parsed
 * `new Date("2026-08-05")` (UTC midnight), then asked `getDay()` for the weekday (LOCAL) and
 * `toISOString()` for the holiday lookup (UTC). In any negative-offset timezone those two read different
 * calendar days, so the weekend test and the holiday test disagreed with each other:
 *
 *     TZ=Asia/Dubai        "2026-08-05" + 5  ->  August 12, 2026
 *     TZ=America/New_York  "2026-08-05" + 5  ->  August 11, 2026
 *
 * Same rule, same event date, two different legal deadlines. Doing all of it in UTC removes the second
 * clock entirely: there is only ever one calendar day in play.
 */

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * The only years this module will compute with, and the two ends are justified differently.
 *
 * The CEILING is a fact about the format, not a policy. `YYYY-MM-DD` carries four year digits, `ISO_DAY` and
 * `formatIsoDay` both require exactly four, and Postgres stores a DATE far beyond that without complaint. So
 * a due date in year 10005 — which a six-year DIFC limitation from an event in 9999 genuinely produces — is a
 * value every screen in the product renders as an empty string and `daysUntil` reports as unknown. That is a
 * deadline sitting on a live matter that nothing can display, which is worse than no deadline at all.
 *
 * The FLOOR is a judgement, and it is the one that matters in practice. A browser date input has no lower
 * bound unless one is set and it zero-pads whatever is typed, so a slipped keystroke in "2026" arrives as the
 * perfectly well-formed "0202-09-06". Every step after that is individually valid — it parses, it computes,
 * it rolls forward, it saves — and the result is a deadline overdue by six hundred thousand days: absurd to a
 * human, invisible to the code. There is no year below 1000 this engine could be right about in any case. The
 * weekend arrays describe the working week as it has been since 2022, the fixed-length-month rule comes from
 * a 2022 decree, and the holiday table covers a single year. A date that old is not an old matter, it is a
 * typo, and the honest answer to a typo is to refuse it rather than to compute from it with full confidence.
 *
 * Enforced in `parseIsoDay`, which is the one gate every date enters this module through, and again on the
 * RESULT in `computeDeadline`, because an in-range event date plus a long period can leave the range on its
 * own. Those two are the only ways a date reaches a `court_rule_calcs` or `case_deadlines` row, so both
 * refusals surface as the "check that date" error the calculator and the attach dialog already render, at the
 * moment the lawyer can still fix it — rather than as a blank field on the case tab weeks later.
 */
const MIN_ISO_YEAR = 1000;
const MAX_ISO_YEAR = 9999;

/** Is this day one the whole product can carry — store it, parse it back, and render it? See the range
 *  above. Used on the way in and on the way out, so there is one answer rather than two. */
function isDisplayableDay(d: Date): boolean {
  const y = d.getUTCFullYear();
  return y >= MIN_ISO_YEAR && y <= MAX_ISO_YEAR;
}

/** Parse a `YYYY-MM-DD` calendar day into a UTC-midnight Date, or null if it is not one.
 *
 *  Rejects out-of-range component values rather than letting `Date.UTC` roll them over — "2026-02-31"
 *  would otherwise silently become 3 March, and a deadline computed from a date the user never entered is
 *  worse than one that refuses to compute. A year outside `MIN_ISO_YEAR`–`MAX_ISO_YEAR` is refused for the
 *  same reason: it is a well-formed string that no answer built from it could be true of. */
export function parseIsoDay(value: string | null | undefined): Date | null {
  if (!value) return null;
  const m = ISO_DAY.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== mo - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  if (!isDisplayableDay(dt)) return null;
  return dt;
}

/** Format a UTC-midnight Date back to `YYYY-MM-DD`.
 *
 *  The YEAR is padded, not only the month and the day. It used to be interpolated raw, so a Date in year 202
 *  came back as "202-09-06" — a string that every consumer of this module then rejects, because `ISO_DAY`,
 *  `parseIsoDay` and `formatIsoDay` all require exactly four year digits. The calculator printed "Deadline:"
 *  with nothing after it beside a perfectly correct "overdue by 666,173 days", and Add-to-case wrote that
 *  same string into a Postgres `date` column, which accepts it happily. Padding makes the output well-formed
 *  for every year this module admits; keeping the year inside that range is the job of `parseIsoDay` and of
 *  the result guard in `computeDeadline`. */
export function toIsoDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${String(d.getUTCFullYear()).padStart(4, "0")}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

/** A new Date `n` calendar days after `d`. Never mutates its argument. */
export function addDays(d: Date, n: number): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n));
}

/**
 * A new Date `n` months after `d`, clamped to the end of the target month.
 *
 * `Date.UTC(2026, 0 + 1, 31)` for "31 January + 1 month" rolls over to 3 March, which is not what any
 * limitation period means. Every jurisdiction that counts in months treats the equivalent day of the later
 * month as the end, falling back to that month's last day when it has no such date.
 */
export function addMonths(d: Date, n: number): Date {
  const targetMonth = d.getUTCMonth() + n;
  const firstOfTarget = new Date(Date.UTC(d.getUTCFullYear(), targetMonth, 1));
  const daysInTarget = new Date(
    Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth() + 1, 0)
  ).getUTCDate();
  return new Date(
    Date.UTC(
      firstOfTarget.getUTCFullYear(),
      firstOfTarget.getUTCMonth(),
      Math.min(d.getUTCDate(), daysInTarget)
    )
  );
}

/** Whole calendar days from `from` to `to`. Both are UTC midnights, so this is exact — no rounding, and no
 *  dependence on the hour the question is asked. */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

// ---------------------------------------------------------------------------------------------
// Jurisdiction configuration
// ---------------------------------------------------------------------------------------------

/**
 * Non-working weekdays per court system, as `getUTCDay()` numbers (0 = Sunday … 6 = Saturday).
 *
 * The mock hardcoded `dayOfWeek !== 5 && dayOfWeek !== 6` — Friday and Saturday — for all six jurisdictions.
 * That is the UAE weekend as it was BEFORE 1 January 2022, so the shipped calculator skipped Fridays that
 * are working days and counted Sundays that are not.
 *
 * Populated from `COURT_CALENDARS` below rather than inline, so the working week and the holiday coverage
 * for a jurisdiction are stated in one place.
 */
export interface CourtCalendar {
  /** `getUTCDay()` values that are NOT working days for this court. */
  weekend: readonly number[];
  /**
   * Periods of AT MOST this many days are counted in WORKING days even when the rule is expressed in
   * calendar days; longer periods count every day. 0 disables the rule.
   *
   * This is not a refinement anyone would guess — it is written into both free-zone rulebooks, and in the
   * same terms. RDC 2.13/2.14: a period of 5 days or less excludes non-business days, a period of 6 days or
   * more counts "both normal working days in the DIFC and non-working days". ADGM Court Procedure Rules 2016
   * r. 6(2) is the same rule in the same terms, and it names the days itself rather than through a defined
   * term: "Where the specified period is 5 days or less and includes a Saturday, Sunday or a public holiday,
   * that day does not count." That is exactly the `weekend` array plus the holiday table below. Friday is
   * therefore counted at ADGM even though it is a half day there. Without this rule a 3-day DIFC period
   * computed in plain calendar days can land on a weekend and come out one or two days short of the real
   * limit.
   *
   * ⚠️ THIS PASSAGE USED TO CITE "r. 2(f)" FOR THE BUSINESS-DAY DEFINITION. THERE IS NO SUCH PARAGRAPH.
   * Rule 2 is "Scope and objective" and runs (1)–(4) with no lettered sub-paragraphs; the definition is at
   * r. 3(1)(f) ("'business day' means any day other than a Saturday, Sunday or a public holiday"), inside
   * rule 3's "In these Rules –" list. Corrected in place rather than swapped, because the citation was wrong
   * in a way that reads as right: a rule number of plausible shape, in the correct instrument, pointing at a
   * definition that genuinely exists somewhere else in it. The engine's BEHAVIOUR was never affected — and
   * could not have been, because r. 6(2) does not depend on the defined term at all. `business day` occurs
   * exactly once in the whole 125-page instrument, in its own definition, and is never used operationally;
   * `working day` occurs zero times. So r. 3(1)(f) is corroboration for what `weekend` holds, not the
   * provision the arithmetic runs on.
   */
  shortPeriodWorkingDaysMax: number;
  /**
   * The instrument the short-period rule comes from, rendered in the methodology panel. It lives here rather
   * than in the copy because it is a fact about a rulebook, and a rule number sitting in a translation file is
   * a rule number that gets translated. Non-null exactly when `shortPeriodWorkingDaysMax` is greater than zero
   * — a threshold with no instrument behind it is the kind of unsourced claim this corpus exists to keep out,
   * and `court-rules.check.mts` asserts the pairing.
   */
  shortPeriodCitation: string | null;
  /**
   * Onshore, a month is a FIXED 30 days and a year a fixed 365 — Art. 12(5) of Federal Decree-Law No. 42 of
   * 2022 says so expressly — not the equivalent day of the later calendar month. The two diverge by up to
   * three days, which is the whole margin on a short limitation period.
   *
   * `true` means fixed-length; `false` means calendar months (the free zones, whose rules say nothing of the
   * kind and where the ordinary common-law reading applies).
   */
  fixedLengthMonths: boolean;
  /**
   * Friday is a working day here, but a HALF day — the filing counter shuts around 11:30 rather than at the
   * end of the afternoon. A deadline that lands on a Friday therefore expires several hours earlier than the
   * date alone suggests, which is worth telling a lawyer who is planning to file that morning.
   *
   * False where Friday is a full working day (the DIFC Registry runs Monday to Friday 08:30–16:00) and,
   * trivially, where Friday is not a working day at all (Sharjah's four-day week).
   */
  fridayIsHalfDay: boolean;
}

/**
 * Weekend days are `getUTCDay()` values: 0 = Sunday, 6 = Saturday.
 *
 * All six moved off the pre-2022 Friday/Saturday weekend the mock hardcoded, effective 1 January 2022.
 * (There is no numbered decree to cite for that change — the official portal records only a December 2021
 * government announcement, so do not invent one.)
 *
 * Sharjah is the outlier: the emirate moved its government to a FOUR-day week, weekend Friday to Sunday, and
 * its courts follow it — the Sharjah Judiciary Platform publishes Monday–Thursday only, with Friday absent.
 * That is now coherent rather than surprising, because Sharjah's courts LEFT the federal system. Three Emiri
 * Decrees of 23 OCTOBER 2024, all published in the Sharjah Official Gazette, did it: No. 70 of 2024 created
 * the Judicial Council, No. 71 of 2024 the Judicial Department, and No. 72 of 2024 the Public Prosecution.
 * Sharjah Law No. 7 of 2025 on the organisation of the judicial authority, dated 6 May 2025, then regulates
 * them and is in force from 1 June 2025 (Art. 89); its own preamble cites all three decrees by number.
 *
 * ⚠️ THIS PASSAGE PREVIOUSLY SAID "Emiri Decrees of 31 October 2024" AND NAMED NO NUMBERS. The date was
 * wrong by eight days and was carried with no source behind it, in a corpus whose whole standard is that an
 * unsourced claim does not ship — and the missing numbers were the reason nobody could check the date. The
 * gazette gives both, and the decrees are internally consistent about it: the signature block on No. 70
 * reads "الأربعاء: 20 ربيع الثاني 1446ه الموافق: 23 أكتوبر 2024م", and 20 Rabi II 1446 does fall on
 * Wednesday 23 October 2024.
 *
 * ⚠️ Before June 2025 these were federal courts, so a deadline back-computed for an older Sharjah matter
 * should not silently assume the three-day weekend.
 *
 * The short-period rule is a free-zone feature only — RDC 2.13/2.14 in the DIFC and ADGM Court Procedure
 * Rules 2016 r. 6(2). Onshore, Art. 12 of Federal Decree-Law No. 42 of 2022 makes computation plain
 * calendar days with no short-period exception, so the threshold is 0 for the four onshore systems and the
 * working-day periods there are the ones the instrument itself expresses in working days.
 */
export const COURT_CALENDARS: Record<Jurisdiction, CourtCalendar> = {
  // Dubai Courts: Mon–Thu 08:00–15:00, Fri 08:00–11:30 (the court's own contact page).
  dubai: {
    weekend: [6, 0],
    shortPeriodWorkingDaysMax: 0,
    shortPeriodCitation: null,
    fixedLengthMonths: true,
    fridayIsHalfDay: true,
  },
  // ADJD: Mon–Thu 08:00–14:30, Fri 08:00–11:30.
  abudhabi: {
    weekend: [6, 0],
    shortPeriodWorkingDaysMax: 0,
    shortPeriodCitation: null,
    fixedLengthMonths: true,
    fridayIsHalfDay: true,
  },
  // DIFC Courts Registry: Mon–Fri 08:30–16:00 — Friday is a FULL working day here.
  difc: {
    weekend: [6, 0],
    shortPeriodWorkingDaysMax: 5,
    shortPeriodCitation: "Rules of the DIFC Courts, RDC 2.13–2.14",
    fixedLengthMonths: false,
    fridayIsHalfDay: false,
  },
  // ADGM Courts Registry: Mon–Thu 08:30–17:00, Fri 08:30–13:00.
  adgm: {
    weekend: [6, 0],
    shortPeriodWorkingDaysMax: 5,
    shortPeriodCitation: "ADGM Court Procedure Rules 2016, r. 6(2)",
    fixedLengthMonths: false,
    fridayIsHalfDay: true,
  },
  // Sharjah: four-day week, Mon–Thu 07:30–15:30. Friday is not a working day at all.
  sharjah: {
    weekend: [5, 6, 0],
    shortPeriodWorkingDaysMax: 0,
    shortPeriodCitation: null,
    fixedLengthMonths: true,
    fridayIsHalfDay: false,
  },
  // Ras Al Khaimah: Sat–Sun weekend with a Friday half day, i.e. the same shape as Dubai and Abu Dhabi and
  // NOT Sharjah's four-day week — worth stating because RAK is the other northern emirate with its own
  // judiciary and the instinct is to pair it with Sharjah.
  //
  // ⚠️ SOURCED BY REFERENCE, NOT VERBATIM, and the difference is recorded rather than smoothed over. The
  // official federal portal states Saturday and Sunday as the weekend for the federal government sector and
  // then says local governments including Ras Al Khaimah "have adopted a similar work week system". So the
  // claim rests on the word "similar" in a sentence about several emirates at once, not on a RAK court
  // publishing its own hours — and RAK's own Courts Department page still shows the PRE-2022 Sunday–Thursday
  // week, which cannot be right and is why it was not used. This is the weakest calendar entry in the table
  // and the first to re-check if a RAK deadline is ever disputed.
  rak: {
    weekend: [6, 0],
    shortPeriodWorkingDaysMax: 0,
    shortPeriodCitation: null,
    fixedLengthMonths: true,
    fridayIsHalfDay: true,
  },
  federal: {
    weekend: [6, 0],
    shortPeriodWorkingDaysMax: 0,
    shortPeriodCitation: null,
    fixedLengthMonths: true,
    fridayIsHalfDay: true,
  },
};

/**
 * Public holidays by Gregorian year, as `YYYY-MM-DD`.
 *
 * Keyed by year with an explicit coverage set, because the absence of a year is a REAL and reportable state.
 * The mock's list held 2026 only; a deadline landing in 2027 therefore skipped no holidays at all and the UI
 * said nothing about it — a working-day count that is quietly too short is the failure mode that costs a
 * filing. `computeDeadline` reports `holidaysComplete: false` instead, and the page says so.
 *
 * Lunar (Hijri) holidays are only fixed near the date by moon sighting, so a future year's Islamic dates are
 * an estimate even when published — `HOLIDAY_PENDING_WINDOWS` records the stretches where a holiday is
 * expected but not yet announced, and a period crossing one carries the same caveat an uncovered year does.
 */
/**
 * The PUBLIC/FEDERAL sector calendar, which is the one the courts keep. It differs from the private-sector
 * calendar — in 2026 the public sector's Eid Al Adha started a day earlier (Mon 25 May, not Tue 26 May) —
 * and a court deadline follows the court's own closure, not an employer's.
 *
 * Statutory basis: Cabinet Resolution No. 27 of 2024, in force 1 January 2025. Seven occasions: New Year
 * (1 Jan, fixed), Eid Al Fitr (1–3 Shawwal, plus 30 Ramadan when Ramadan runs 30 days), Arafah Day
 * (9 Dhu Al Hijjah), Eid Al Adha (10–12 Dhu Al Hijjah), Hijri New Year (1 Muharram), the Prophet's Birthday
 * (12 Rabi' Al Awwal) and Eid Al Etihad (2–3 December, fixed).
 *
 * ⚠️ The list the mock shipped got 6 of its 13 dates wrong and omitted 6 real holidays, in BOTH directions:
 * it skipped five ordinary working days as though they were holidays (30 May, 26–27 Jun, 7 Jul, 17 Sep,
 * 1 Dec) and counted Arafah Day, three days of Eid Al Adha, the first day of Eid Al Fitr and the Hijri New
 * Year as working days. Deadlines computed across late May 2026 were wrong by up to three days.
 *
 * ⚠️ Commemoration Day (30 Nov / 1 Dec) is NOT a public holiday. It is a day of remembrance, and it is
 * absent from the official list. The mock's `2026-12-01` came from that confusion.
 */
export const PUBLIC_HOLIDAYS: Record<number, readonly string[]> = {
  2026: [
    "2026-01-01", // New Year's Day
    // Eid Al Fitr. The Shawwal crescent was not sighted on 18 March, so Ramadan ran its full 30 days and
    // 19 March (30 Ramadan) is itself a holiday under the Cabinet Resolution.
    "2026-03-19",
    "2026-03-20",
    "2026-03-21",
    "2026-03-22",
    // Arafah Day + Eid Al Adha. The public sector observed from Monday 25 May.
    "2026-05-25",
    "2026-05-26",
    "2026-05-27",
    "2026-05-28",
    "2026-05-29",
    "2026-06-15", // Hijri New Year 1448 (the holiday was set for the 15th even though the Fatwa Council
    //               declared 1 Muharram to be the 16th — the observed closure is what a deadline follows)
    "2026-12-02", // Eid Al Etihad
    "2026-12-03",
  ],
};

/** Years for which a published, announced holiday list is held. A computation touching any other year
 *  raises `holidays_unknown` rather than silently skipping nothing — which is what the mock did for every
 *  date from 2027 onward. */
export const HOLIDAY_YEARS_COVERED: readonly number[] = [2026];

/**
 * Windows where a holiday is EXPECTED but has not been announced, so the list above is incomplete for those
 * dates even though the year is otherwise covered.
 *
 * Islamic holidays are fixed by moon sighting and announced only weeks ahead, so "we have a list for 2026"
 * and "we know every 2026 holiday" are different claims. The Prophet's Birthday 2026 (12 Rabi' Al Awwal,
 * expected 24–25 August) was still unannounced when this corpus was compiled. A period crossing the window
 * gets the same caveat an uncovered year gets, because the answer carries the same uncertainty.
 *
 * A second, subtler reason to distrust a hardcoded list: Cabinet Resolution 27/2024 lets the Cabinet MOVE a
 * public holiday to the start or end of the working week. Only the Eid holidays are non-transferable — so
 * even the fixed-date entries above can shift, and this table needs a human once a year.
 */
export const HOLIDAY_PENDING_WINDOWS: readonly { from: string; to: string; note: string }[] = [
  { from: "2026-08-20", to: "2026-08-31", note: "Prophet's Birthday 1448 — not announced when compiled" },
];

/**
 * Is this string one of the six court systems `COURT_CALENDARS` describes?
 *
 * Exported, and a type predicate rather than a boolean, because the database does not answer this question
 * uniformly. `court_rules.jurisdiction` carries a CHECK constraint (00031 B) listing exactly these six, so a
 * rule row's value is safe to index with. `court_rule_calcs.jurisdiction` is plain TEXT with no CHECK — the
 * column was written to record what a calculation was performed under, and nothing has ever narrowed it — so
 * a history row can perfectly legally hold a seventh value written straight through the API, or the name of
 * a jurisdiction a later release adds and an older client does not know.
 *
 * `COURT_CALENDARS[thatValue]` is then `undefined` at runtime while TypeScript, having been handed a
 * `Jurisdiction` by a cast somewhere upstream, believes it is a `CourtCalendar`. The next property access
 * throws inside a render. Every read of a stored jurisdiction goes through this guard first, so the failure
 * is a caveat we decline to derive rather than a page that will not paint.
 *
 * `hasOwnProperty` rather than `in`: `in` walks the prototype chain, so "toString" and "constructor" would
 * both come back true and take a rule's worth of nonsense straight into the lookup.
 */
export function isJurisdiction(value: string | null | undefined): value is Jurisdiction {
  return value != null && Object.prototype.hasOwnProperty.call(COURT_CALENDARS, value);
}

function isWeekend(d: Date, jurisdiction: Jurisdiction): boolean {
  return COURT_CALENDARS[jurisdiction].weekend.includes(d.getUTCDay());
}

function isHoliday(d: Date): boolean {
  return (PUBLIC_HOLIDAYS[d.getUTCFullYear()] ?? []).includes(toIsoDay(d));
}

function isWorkingDay(d: Date, jurisdiction: Jurisdiction): boolean {
  return !isWeekend(d, jurisdiction) && !isHoliday(d);
}

/** Whether we hold a published holiday list for every year the computation touched. A working-day count
 *  across an uncovered year is still the best available answer, but it is a weaker one, and a result that
 *  did not say so would present as more certain than it is. */
function holidaysCoverRange(from: Date, to: Date): boolean {
  const first = Math.min(from.getUTCFullYear(), to.getUTCFullYear());
  const last = Math.max(from.getUTCFullYear(), to.getUTCFullYear());
  for (let y = first; y <= last; y++) {
    if (!HOLIDAY_YEARS_COVERED.includes(y)) return false;
  }
  // A covered year can still contain an unannounced holiday — see HOLIDAY_PENDING_WINDOWS.
  const a = Math.min(from.getTime(), to.getTime());
  const b = Math.max(from.getTime(), to.getTime());
  for (const w of HOLIDAY_PENDING_WINDOWS) {
    const wFrom = parseIsoDay(w.from);
    const wTo = parseIsoDay(w.to);
    if (!wFrom || !wTo) continue;
    if (wFrom.getTime() <= b && wTo.getTime() >= a) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------------------------
// The engine
// ---------------------------------------------------------------------------------------------

export interface DeadlineInput {
  /** The triggering event — a judgment, a service, a notification — as `YYYY-MM-DD`. */
  eventDate: string;
  value: number;
  unit: PeriodUnit;
  jurisdiction: Jurisdiction;
}

export type DeadlineCaveat =
  /** The period runs in HOURS from the moment of the event, and only a date was supplied. */
  | "hours_from_event_time"
  /** No published holiday list for at least one year the period spans. */
  | "holidays_unknown"
  /** The computed date fell on a non-working day and was moved to the next working day. */
  | "rolled_forward"
  /** The deadline lands on a Friday, when the court counter closes around midday. */
  | "half_day"
  /** The period is short enough that the court's rules count it in working days, though the rule states it
   *  in calendar days. */
  | "short_period_working_days";

export interface DeadlineResult {
  /** The due date, `YYYY-MM-DD`. */
  dueDate: string;
  /** The date the arithmetic produced BEFORE any roll-forward, for the methodology panel. */
  rawDueDate: string;
  /** Whole calendar days from today to the due date. Negative when the date has passed, 0 on the day
   *  itself. Never derived from a clock time — see `daysUntil`. */
  daysRemaining: number;
  /** Everything about this result that is less certain than the date alone suggests. */
  caveats: readonly DeadlineCaveat[];
  /** Convenience for persistence: false when `holidays_unknown` is present. */
  holidaysComplete: boolean;
}

/**
 * Does this rule's period get counted in WORKING days despite being expressed in calendar days?
 *
 * Exported because the answer has to be given in three places at once — the arithmetic in `computeDeadline`,
 * the period badge on the rule card, and the methodology panel — and a badge that reads "3 calendar days"
 * beside a date counted in working days is the disagreement this function exists to make impossible. The
 * engine calls it too, so there is one decision, not a copy of one.
 */
export function countsShortPeriodInWorkingDays(
  period: RulePeriod | null | undefined,
  jurisdiction: Jurisdiction
): boolean {
  if (!period || period.unit !== "calendar_days") return false;
  const max = COURT_CALENDARS[jurisdiction].shortPeriodWorkingDaysMax;
  return max > 0 && period.value <= max;
}

/**
 * Compute a deadline from a triggering event.
 *
 * FOUR decisions, each of which the mock got wrong:
 *
 *  1. THE UNIT IS AN INPUT, not an assumption. The mock counted BUSINESS days for every rule, but only one
 *     of the 51 says "working days" — so "appeal within 30 days" was computed as 30 business days, about 42
 *     calendar days, six weeks after the window had actually closed. `unit` now comes from the rule.
 *
 *  2. THE DAY OF THE EVENT IS NOT COUNTED. A period runs from the day AFTER the triggering event, so a
 *     judgment on the 1st with a 30-day appeal window is due on the 31st, not the 30th. (The mock's loop
 *     happened to get this right for working days; the calendar-day path did not exist.)
 *
 *  3. A DEADLINE FALLING ON A NON-WORKING DAY ROLLS FORWARD to the next working day. This applies to
 *     calendar-day periods too — it is about when the court is open to receive the filing, not about how the
 *     days were counted.
 *
 *  4. NOTHING IS DERIVED FROM THE CURRENT TIME except `daysRemaining`, and that compares two calendar days.
 *     The mock subtracted `Date.now()` from a UTC-midnight instant, so at 04:00 Gulf time on the due date
 *     the difference went negative and the page printed "OVERDUE" on the morning of the deadline.
 *
 * Returns null for an unparseable or out-of-range event date, a non-positive period, or a due date that falls
 * outside the years `YYYY-MM-DD` can carry — the caller validates first, so this is a guard, not an expected
 * path, and every caller already renders the null as "check that date".
 */
export function computeDeadline(input: DeadlineInput): DeadlineResult | null {
  const start = parseIsoDay(input.eventDate);
  if (!start) return null;
  if (!Number.isFinite(input.value) || input.value <= 0) return null;

  const caveats: DeadlineCaveat[] = [];
  let raw: Date;
  // Did the arithmetic CONSULT the holiday table across the whole period, or only at the end? A working-day
  // count reads it on every intervening day, so a gap anywhere in the span changes the answer. Every other
  // unit counts days blind and touches the table only in the roll-forward at the bottom — so for those, a
  // gap in the middle of the span cannot move the result and must not raise a caveat. See the
  // `holidaysCoverRange` call below.
  let countsHolidaysThroughout = false;

  switch (input.unit) {
    case "working_days": {
      // Step forward one calendar day at a time, counting only days the court is open. The bound is a
      // safety net, not a rule: 3650 working days is more than a decade, so hitting it means the input was
      // absurd rather than that the loop is slow.
      let cursor = start;
      let counted = 0;
      let guard = 0;
      while (counted < input.value && guard < 40_000) {
        cursor = addDays(cursor, 1);
        guard++;
        if (isWorkingDay(cursor, input.jurisdiction)) counted++;
      }
      raw = cursor;
      countsHolidaysThroughout = true;
      break;
    }
    case "hours": {
      // A period in hours runs from the MOMENT of the event, and the form collects only a date. So the true
      // expiry is unknowable here: for an event at hour `t` it falls on day offset floor((t + value) / 24),
      // which for any value that is not a whole multiple of 24 is one of TWO days.
      //
      // Round DOWN, to the earlier of the two. That is the safe direction for a deadline: showing a date
      // earlier than the true limit costs an early filing, showing a later one costs the filing. The code
      // here used `Math.ceil`, which always picks the LATER day — a 6-hour limit on the 5th was displayed
      // as due the 6th, when it had in fact expired on the 5th for any event before 18:00. The comment
      // claimed the opposite of what the arithmetic did, which is why it survived review.
      //
      // `hours_from_event_time` is not decoration: it is the part of the answer the date cannot carry. To
      // remove the ambiguity rather than round it away, the form would have to collect an event TIME.
      raw = addDays(start, Math.floor(input.value / 24));
      caveats.push("hours_from_event_time");
      break;
    }
    case "months":
      raw = COURT_CALENDARS[input.jurisdiction].fixedLengthMonths
        ? addDays(start, input.value * 30)
        : addMonths(start, input.value);
      break;
    case "years":
      raw = COURT_CALENDARS[input.jurisdiction].fixedLengthMonths
        ? addDays(start, input.value * 365)
        : addMonths(start, input.value * 12);
      break;
    case "calendar_days":
    default: {
      // The free-zone short-period rule: a calendar-day period at or under the threshold is counted in
      // working days instead. See CourtCalendar.shortPeriodWorkingDaysMax.
      //
      // The caveat is the point, not decoration. The rule's own words say calendar days, the badge on the
      // card says calendar days and `court_rule_calcs.period_unit` stores 'calendar_days' — all three
      // correctly report what the INSTRUMENT specifies. The arithmetic then correctly reports what the COURT
      // counts. Those are two different true statements, and a lawyer reading a date two days later than the
      // badge implies, with nothing on the page reconciling them, will read one of them as a bug. The result
      // says so instead.
      //
      // `period_unit` deliberately still stores 'calendar_days'. It records the rule, not the method, and the
      // method is re-derivable from a stored calc row: (jurisdiction, period_value, period_unit) is exactly
      // the input `countsShortPeriodInWorkingDays` takes. That stops being true the day the threshold becomes
      // firm-editable rather than a fact about a rulebook, and on that day it has to be persisted — the way
      // `holidays_complete` already is, for the same reason.
      //
      // The probe is built with the LITERAL unit rather than `input.unit`, so an unrecognised unit string
      // falling through to `default:` keeps taking the plain calendar-day path it takes today.
      if (countsShortPeriodInWorkingDays({ value: input.value, unit: "calendar_days" }, input.jurisdiction)) {
        let cursor = start;
        let counted = 0;
        while (counted < input.value) {
          cursor = addDays(cursor, 1);
          if (isWorkingDay(cursor, input.jurisdiction)) counted++;
        }
        raw = cursor;
        countsHolidaysThroughout = true;
        caveats.push("short_period_working_days");
      } else {
        raw = addDays(start, input.value);
      }
      break;
    }
  }

  // Roll forward off weekends and holidays. A working-days count already lands on a working day, so this
  // only ever moves the other units — but it is applied uniformly rather than branching, because "the
  // court must be open" is a property of the due date, not of how it was reached.
  //
  // Art. 12 ¶4 of Federal Decree-Law No. 42 of 2022: "If the last day of the time limit falls on a public
  // holiday, the time limit shall be automatically extended to the first following business day." Only the
  // LAST day is affected — intervening holidays and weekends are counted normally in a calendar-day period,
  // which is why this runs once at the end rather than inside the loop.
  //
  // ⚠️ One interpretive point, flagged rather than hidden: the text says "public holiday" but makes the
  // target "the first following BUSINESS day". Whether an ordinary weekend is itself a "public holiday"
  // that triggers the extension is not resolved on the face of the provision. Treating weekends as
  // non-business days here is the safer reading — the target being a business day implies a deadline cannot
  // validly land on a day the registry is shut, and onshore courts are closed Sat-Sun — and it is the
  // reading a UAE-qualified lawyer should confirm before a firm relies on it.
  let due = raw;
  let rollGuard = 0;
  while (!isWorkingDay(due, input.jurisdiction) && rollGuard < 30) {
    due = addDays(due, 1);
    rollGuard++;
  }
  if (due.getTime() !== raw.getTime()) caveats.push("rolled_forward");

  // The other end of the range check in `parseIsoDay`, and it has to be here rather than there: the event
  // date can be entirely reasonable and the ANSWER still leave the four-digit year — a six-year limitation
  // from 9999, or a roll-forward off 31 December 9999. `toIsoDay` would emit "10005-01-01", which `ISO_DAY`
  // then refuses, so the date would render as an empty string on every screen and `daysUntil` would report
  // it as unknown, while sitting on the matter as a real row. Refusing here means both write paths — the
  // calculator and the attach dialog — surface it as the "check that date" error they already render for an
  // unparseable one. Only `due` is tested: the period is positive, so start ≤ raw ≤ due, and the floor was
  // already enforced on `start`.
  if (!isDisplayableDay(due)) return null;

  // A Friday deadline in a jurisdiction with a Friday half-day expires hours earlier than the date implies.
  if (due.getUTCDay() === 5 && COURT_CALENDARS[input.jurisdiction].fridayIsHalfDay) caveats.push("half_day");

  // Only warn about holiday coverage over the span the arithmetic actually READ. A working-day count
  // consults the table on every intervening day, so it needs coverage from the event to the due date. Every
  // other unit counts days blind and consults it only in the roll-forward above, so it needs coverage only
  // over [raw, due] — the window where a holiday can still move the answer.
  //
  // Scanning the full span for every unit made the caveat fire on results it could not affect: a 60
  // calendar-day period from 1 Aug 2026 lands on 30 Sep, nowhere near the 20–31 Aug pending window, yet the
  // span brushed that window and the result was reported — and PERSISTED, via `holidays_complete` — as
  // uncertain. 13 of the 24 period-bearing built-ins count calendar days, so the false warning was the
  // common case, and a caveat list that cries wolf is one a lawyer learns to skim past.
  if (!holidaysCoverRange(countsHolidaysThroughout ? start : raw, due)) caveats.push("holidays_unknown");

  return {
    dueDate: toIsoDay(due),
    rawDueDate: toIsoDay(raw),
    daysRemaining: daysUntilDate(due),
    caveats,
    holidaysComplete: !caveats.includes("holidays_unknown"),
  };
}

/** Whole calendar days from today to a due date already known to be valid. Split out from `daysUntil` so the
 *  engine, which builds its own date, never has to route through a parse that can fail. */
function daysUntilDate(due: Date, now: Date = new Date()): number {
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  return daysBetween(today, due);
}

/**
 * Whole calendar days from today until `isoDay`. 0 means "due today", negative means overdue, and NULL means
 * the stored date could not be read at all.
 *
 * "Today" is the user's LOCAL calendar day, then compared as a calendar day — never as an instant. The mock
 * did `Math.ceil((utcMidnight - Date.now()) / 86400000)`, which crosses zero at 04:00 Gulf time on the due
 * date and printed OVERDUE for the whole working day the filing was actually due.
 *
 * The null matters. This returned 0 on a parse failure — the same value that means "due today" — so an
 * unreadable date rendered as an urgent red "Due today" badge: a deadline fabricated out of a bug. A sentinel
 * that collides with a real, meaningful value is not a sentinel; callers must render the unknown case as
 * unknown.
 *
 * `computeDeadline` no longer PRODUCES an unreadable date — a result outside the four-digit year range is
 * refused at the moment it is computed rather than stored — but this function reads whatever is in the
 * database, including rows written before that guard and rows written straight through the API, so the null
 * path stays and stays exercised.
 */
export function daysUntil(isoDay: string, now: Date = new Date()): number | null {
  const due = parseIsoDay(isoDay);
  if (!due) return null;
  return daysUntilDate(due, now);
}

/** Urgency band for a due date, so the badge colour, the icon and the wording all come from one decision.
 *  `overdue` is its own band rather than a negative `soon`: a passed deadline is a different thing to say,
 *  not a more urgent shade of the same thing. */
export type Urgency = "overdue" | "today" | "soon" | "near" | "later" | "unknown";

export function urgencyOf(daysRemaining: number | null): Urgency {
  // A date we could not read is its own band. It must never share one with "due today", which is what the
  // old 0-sentinel made it — see `daysUntil`.
  if (daysRemaining === null || !Number.isFinite(daysRemaining)) return "unknown";
  if (daysRemaining < 0) return "overdue";
  if (daysRemaining === 0) return "today";
  if (daysRemaining < 7) return "soon";
  if (daysRemaining <= 14) return "near";
  return "later";
}

/**
 * Tailwind classes for an urgency band.
 *
 * Here rather than in a page because the court-rules list and the case Deadlines tab both render the same
 * badge, and two copies of a colour decision drift — the same reason `computeProgress` is shared in §5.
 *
 * Colour is never the only carrier (WCAG 1.4.1): every caller pairs these with an icon and words. Dark-mode
 * variants throughout — the mock's `bg-green-50 text-green-600` is invisible on a dark background.
 */
export function urgencyClasses(u: Urgency): string {
  switch (u) {
    case "overdue":
    case "today":
      return "text-red-800 bg-red-50 border-red-300 dark:text-red-200 dark:bg-red-950/50 dark:border-red-900";
    case "soon":
    case "near":
      return "text-amber-900 bg-amber-50 border-amber-300 dark:text-amber-200 dark:bg-amber-950/50 dark:border-amber-900";
    // Neutral, NOT the green default. Green on this page means "there is time", which is a claim — and the
    // one thing an unreadable date cannot support.
    case "unknown":
      return "text-muted-foreground bg-muted border-border";
    default:
      return "text-green-900 bg-green-50 border-green-300 dark:text-green-200 dark:bg-green-950/50 dark:border-green-900";
  }
}

// ---------------------------------------------------------------------------------------------
// Corpus freshness
// ---------------------------------------------------------------------------------------------

/**
 * How long a verification of the corpus stays good before the product should say so out loud.
 *
 * Six months is a judgement, not a rule anyone published, and it is set by what actually moves underneath
 * these citations. Federal Decree-Law No. 22 of 2025 replaced four articles of the Civil Procedure Law with
 * effect from 1 January 2026; Federal Decree-Law No. 20 of 2025 replaced fifteen articles of the Companies
 * Law. Neither touched an article this corpus relies on, which is luck as much as anything, and the interval
 * between those two amendments was well under a year. Half a year is short enough that a legislative change
 * is unlikely to sit unnoticed for a second cycle, and long enough that the notice is not background noise a
 * reader learns to skip — which is the failure mode of every warning that fires too often.
 *
 * The holiday table has the same problem and is handled the same way: `HOLIDAY_YEARS_COVERED` states the
 * span the data is good for instead of trusting that someone remembers to extend it.
 */
export const CORPUS_STALE_AFTER_DAYS = 180;

/**
 * Has the corpus gone longer than `CORPUS_STALE_AFTER_DAYS` without a verification pass?
 *
 * The point of this function is that `CORPUS_VERIFIED_AS_OF` should not be decorative. A date printed under a
 * list of legal citations is read as reassurance — someone checked these — and it goes on reading that way
 * for exactly as long as nobody re-checks them, which is precisely when it stops being true. A build that
 * shipped in August and is still serving in the following June is the case that matters, because nothing
 * about it looks wrong: the page renders, the rules render, the date renders. Turning the line amber on its
 * own is what makes an un-redeployed build visible to the lawyer relying on it, without anyone having to
 * remember to go and look.
 *
 * `now` is injectable so the check script can stand either side of the threshold. The comparison runs through
 * `daysUntilDate`, which is the same calendar-day-to-calendar-day subtraction every other date in this module
 * uses — never a difference of instants, so the answer does not flip somewhere in the small hours of the day
 * the window closes.
 *
 * FAILS LOUD. An unparseable date returns TRUE — stale — rather than false. The alternative is the worst
 * outcome available: a typo in the constant, or a future edit that puts a month name or an empty string
 * there, would silently disable the only mechanism telling anyone the citations have not been looked at. A
 * corpus we cannot date is a corpus we cannot vouch for, and those two should read the same on the page.
 */
export function corpusIsStale(now: Date = new Date()): boolean {
  const verified = parseIsoDay(CORPUS_VERIFIED_AS_OF);
  if (!verified) return true;
  // `daysUntilDate` counts FORWARD to its argument, so a past verification date comes back negative and the
  // age of the corpus is that value negated. Written as a comparison against the negative threshold to keep
  // the arithmetic in one direction.
  return daysUntilDate(verified, now) < -CORPUS_STALE_AFTER_DAYS;
}

// ---------------------------------------------------------------------------------------------
// Rule helpers
// ---------------------------------------------------------------------------------------------

/** A rule's period, whether it came from the built-in catalogue or a firm row. Null when the rule is a
 *  requirement rather than a deadline — which is most of them, and why "Calculate" and "Add to case" must
 *  be absent rather than disabled-and-mysterious on those cards. */
export interface RulePeriod {
  value: number;
  unit: PeriodUnit;
}

/** The shape both the built-in catalogue and a `court_rules` row are projected into for rendering, so the
 *  list, the calculator and the case-attach dialog never branch on where a rule came from. */
export interface DisplayRule {
  /** Stable identity. A built-in key ("dubai/d1") or a firm row's UUID — the two can never collide because
   *  a UUID has no slash. */
  key: string;
  /** The firm row's id, or null for a built-in. Drives edit/delete and the calc-history FK. */
  rowId: string | null;
  jurisdiction: Jurisdiction;
  category: RuleCategory;
  /** The division or track within the court, where it has more than one. Null for every onshore CPL rule. */
  track: RuleTrack | null;
  /** What kind of matter the rule governs. Already defaulted through `subjectOf`, so this is never null and
   *  every renderer can read it directly rather than each re-deciding what an absent value means. */
  subject: Subject;
  titleEn: string;
  titleAr: string;
  citation: string;
  sourceUrl: string | null;
  period: RulePeriod | null;
  /** Why a rule that plainly states a number nevertheless has no computable period. Null when there is
   *  simply no period — the two are different claims and the card renders them differently. */
  notComputable: NotComputableReason | null;
  /** True for the verified official corpus, false for a rule the firm added. */
  isOfficial: boolean;
  /** How far the citation was verified. Only meaningful for built-ins; a firm's own rule is the firm's. */
  verification: RuleVerification;
}

/** How much confidence the shipped citation carries. Rendered, not hidden: a legal reference database that
 *  cannot distinguish "we read the article" from "we could not find this instrument" is worse than one that
 *  admits it, because a lawyer would rely on both equally. */
export type RuleVerification =
  /** Checked against the instrument's own text on an official source. */
  | "primary"
  /** Corroborated by a reputable secondary source but not the instrument itself. */
  | "secondary"
  /** Could not be verified — shown with a warning and never presented as authority. */
  | "unverified"
  /** Firm-authored: not ours to verify. */
  | "firm";

/** A rule's title in the reader's language, falling back to whichever language exists. Mirrors
 *  `localizedName` and `localizedStepTitle` for the title/title_ar pair. */
export function localizedRuleTitle(
  rule: { titleEn?: string | null; titleAr?: string | null },
  locale: string
): string {
  if (locale === "ar") return rule.titleAr || rule.titleEn || "";
  return rule.titleEn || rule.titleAr || "";
}

/** A firm rule row as the page selects it.
 *
 *  `description`/`description_ar` are NOT here, and are no longer selected. 00031 B added both columns
 *  (2000 characters each) and nothing ever produced or consumed them: no editor field, no payload key, no
 *  renderer, and `DisplayRule` has no description at all — yet every firm-rules load pulled them. Dropped
 *  from the read rather than wired up, because a rule's text and its citation already carry the meaning and
 *  a third free-text field with no UI is a schema promise the product does not keep. The columns remain in
 *  the database; adding them back to a select is one line if a description field is ever designed. */
export interface CourtRuleRow {
  id: string;
  title: string;
  title_ar: string | null;
  citation: string | null;
  source_url: string | null;
  jurisdiction: string;
  category: string;
  /** Added by 00040. NULL on every row written before it — which means "the firm never said", NOT
   *  "civil_commercial". `subjectOf` is the one place that turns absence into the default. */
  subject: string | null;
  period_value: number | null;
  period_unit: string | null;
  is_official: boolean | null;
  created_at: string;
}

/** One row of the `case_deadlines` table as the case Deadlines tab selects it. */
export interface CaseDeadlineRow {
  id: string;
  case_id: string;
  title: string;
  description: string | null;
  due_date: string;
  deadline_type: string | null;
  source: string | null;
  status: string;
  created_at: string;
}

/** One stored calculation. */
export interface CourtRuleCalcRow {
  id: string;
  rule_id: string | null;
  builtin_rule_key: string | null;
  rule_title: string;
  rule_title_ar: string | null;
  jurisdiction: string;
  event_date: string;
  due_date: string;
  period_value: number;
  period_unit: string;
  holidays_complete: boolean;
  created_at: string;
}

/**
 * The caveats a STORED calculation carries, re-derived from the columns the row already holds.
 *
 * A calculation in the history list is the same answer the calculator gave, and it has to read as the same
 * answer. `computeDeadline` returns four or five qualifications alongside the date — this period is counted
 * in working days although the rule says calendar days, this deadline lands on a half day, we do not hold a
 * holiday list for the year it crosses — and every one of them is part of what makes the date safe to rely
 * on. A history row that shows the date stripped of them is not a shorter version of the answer, it is a more
 * confident one, and confidence is the thing this whole feature was rebuilt to stop overstating.
 *
 * FOUR OF THE FIVE ARE DERIVED HERE RATHER THAN STORED, AND ONE IS STORED. That split is the decision worth
 * explaining, because the obvious move — add a `caveats` column and write the array — is the wrong one:
 *
 *   · `hours_from_event_time`, `short_period_working_days` and `half_day` are pure functions of columns the
 *     row already has. `period_unit` says whether the period ran in hours. `(period_value, period_unit,
 *     jurisdiction)` is exactly the input `countsShortPeriodInWorkingDays` takes, so the free-zone
 *     substitution re-derives exactly. `due_date` plus the jurisdiction's calendar answers the half day.
 *     Persisting them would create a second source of truth for a fact the first source already carries —
 *     and worse, it would FREEZE it. Two of the three depend on court practice, not on the instrument:
 *     the RDC/ADGM threshold, and whether the Friday counter really shuts at 11:30. When one of those is
 *     corrected in `COURT_CALENDARS`, every stored row should start telling the truth immediately. A written
 *     column would go on repeating the old claim, and there would be no way to tell which rows were written
 *     before the correction.
 *
 *   · `holidays_unknown` is the exception and it must stay persisted, for the mirror-image reason.
 *     `HOLIDAY_YEARS_COVERED` only ever GROWS. Re-deriving this caveat would mean that the moment 2027 is
 *     added to the table, every 2027 calculation ever given retroactively becomes certain — including the
 *     ones printed, attached to a matter and relied on while the answer genuinely was not certain. The row
 *     records what we knew when we said it, which is the only honest thing a history row can record. The
 *     `holidays_complete` column exists precisely so this one does not move.
 *
 *   · `rolled_forward` is NOT derivable and is deliberately not surfaced. It compares the raw arithmetic
 *     result with the final date, and only the final date is stored — there is no `raw_due_date` column.
 *     Guessing it backwards from the due date is not possible either: a date landing on a working day tells
 *     you nothing about whether it was rolled there. Omitting a qualification is a real loss, but it is the
 *     mildest of the five (the date is right either way; the roll only explains how it got there), and
 *     inventing it would be worse than missing it. If it is ever wanted, it wants a column, not a heuristic.
 *
 * Caveats come back in the same order `computeDeadline` pushes them, so a history row and a fresh result
 * render identically rather than merely containing the same items. `court-rules.check.mts` asserts the two
 * agree across every jurisdiction and unit, which is what stops this function and the engine drifting apart.
 */
export function caveatsForStoredCalc(
  calc: Pick<
    CourtRuleCalcRow,
    "jurisdiction" | "due_date" | "period_value" | "period_unit" | "holidays_complete"
  >
): DeadlineCaveat[] {
  const caveats: DeadlineCaveat[] = [];

  // See `isJurisdiction`: unlike `court_rules`, this column has no CHECK behind it, so the stored string is
  // not known to be one of the six. Where it is not, the two caveats that need a court calendar are simply
  // not derivable — and the honest response to a row we cannot read is to say less about it, not to pick a
  // calendar for it. The other two do not depend on the jurisdiction at all and are still reported.
  const jurisdiction = isJurisdiction(calc.jurisdiction) ? calc.jurisdiction : null;

  if (calc.period_unit === "hours") caveats.push("hours_from_event_time");

  // The cast is safe in the only direction that matters: `countsShortPeriodInWorkingDays` opens by demanding
  // the literal "calendar_days" and returns false for anything else, so a `period_unit` this module has never
  // heard of takes the same path an ordinary working-day period takes — no substitution claimed.
  if (
    jurisdiction &&
    countsShortPeriodInWorkingDays(
      { value: calc.period_value, unit: calc.period_unit as PeriodUnit },
      jurisdiction
    )
  ) {
    caveats.push("short_period_working_days");
  }

  // `parseIsoDay` returns null for a due date outside the four-digit year range or otherwise unreadable.
  // Rows written before that guard existed can still hold one, and a stored row is read, never re-validated,
  // so this has to tolerate it rather than assert. An unreadable date has no weekday to test.
  const due = parseIsoDay(calc.due_date);
  if (due && jurisdiction && due.getUTCDay() === 5 && COURT_CALENDARS[jurisdiction].fridayIsHalfDay) {
    caveats.push("half_day");
  }

  if (!calc.holidays_complete) caveats.push("holidays_unknown");

  return caveats;
}

/**
 * The `source_key` written onto a `case_deadlines` row, and the value 00031's partial unique index
 * dedupes on.
 *
 * It identifies the OBLIGATION rather than the click: the same rule computed from the same event date onto
 * the same case is the same deadline however many times it is submitted, so a double-click, a retry after a
 * timeout, or the same lawyer doing it twice all collapse to one row. A different event date is a genuinely
 * different obligation and must not collapse — which is why the date is part of the key.
 *
 * Deliberately NOT keyed on the rule's TITLE: the title is bilingual, so keying on it would make the same
 * obligation added from /en and from /ar two different rows — the §9 cross-language identity trap, in a
 * feature with no model call anywhere near it.
 */
export const DEADLINE_SOURCE_FEATURE = "court_rules";

/**
 * ⚠️ The key deliberately does NOT include the period or the computed due date, and that has a consequence
 * the caller must handle.
 *
 * A rule's identity survives an edit of its content: a firm rule's key is its row UUID, and a built-in's is
 * a catalogue literal that a period correction ships unchanged. So when a rule is corrected from 30 days to
 * 60 and re-attached to the same case with the same event date, the key is identical, the unique index
 * refuses the insert with 23505, and the case keeps the OLD due date.
 *
 * Putting the due date in the key would make that a second row instead — two deadlines for one obligation,
 * the stale one still wrong and now also unexplained. The obligation really is "this rule, from this event",
 * so the key is right and the CALLER owes the repair: on 23505 it must compare the stored due date with the
 * computed one and UPDATE when they differ, rather than reporting "already there". See the attach handler in
 * court-rules/page.tsx.
 */
export function deadlineSourceKey(ruleKey: string, eventDate: string): string {
  return `${ruleKey}@${eventDate}`;
}

// ---------------------------------------------------------------------------------------------
// Row caps
// ---------------------------------------------------------------------------------------------

/** The most firm rules one tenant may hold, enforced by the statement-level trigger in 00031 F. Exported so
 *  the page can stop offering "Add rule" rather than letting the write fail. */
export const MAX_FIRM_RULES = 500;

/** Explicit bound on the firm-rules read, for the reason every other list in this codebase carries one:
 *  without it PostgREST applies its own `db-max-rows` and truncates SILENTLY — no error, no flag.
 *
 *  Equal to MAX_FIRM_RULES on purpose: the cap means a complete list is at most this long. The readers ask
 *  for one MORE than the limit they are given and slice, so "I received a full page" and "there is more"
 *  stay distinguishable — comparing `rows.length >= limit` conflates them. */
export const FIRM_RULES_FETCH_LIMIT = MAX_FIRM_RULES;

/** Explicit bound on the calculation-history read. */
export const CALCS_FETCH_LIMIT = 50;

/** Explicit bound on the per-case deadlines read. */
export const CASE_DEADLINES_FETCH_LIMIT = 200;

// ---------------------------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------------------------

/**
 * SQLSTATEs raised by this feature's triggers — CR001 in 00031 F, CR003 in 00032, CR004 in 00033 C. CR002 is
 * no longer raised anywhere: 00033 B replaced the rejecting history cap with a ring buffer that trims instead.
 * It stays in this table because an older database still carries 00031's version. The CODE is the
 * contract; the English message travelling with it is for the server log, never the user — it cannot be
 * localized, and a wording tweak in the migration must not change what a lawyer reads.
 */
export const COURT_RULE_ERROR_CODES = {
  tooManyRules: "CR001",
  tooManyCalcs: "CR002",
  /** A calculation was inserted without naming the rule it came from (00032). Not reachable from the UI —
   *  the page always sends one of the two id columns — so this is a direct-API guard. */
  calcRuleMissing: "CR003",
  /** One case has reached the maximum number of attached deadlines (00033 C, 500 per case). */
  tooManyDeadlines: "CR004",
  /** A firm has suppressed the maximum number of built-in rules (00037). The blank/missing reason is NOT a
   *  SQLSTATE — it is the `reason_present` CHECK, which arrives as 23514 and maps to `errorInvalid` like
   *  every other constraint refusal. This code was briefly mapped to that message instead, which meant a
   *  firm at the cap was told to "enter a reason" for a reason it had already entered. */
  tooManySuppressions: "CR005",
  /** Only an admin may suppress or restore a built-in rule (00037). Covers INSERT and DELETE both, per the
   *  00030 lesson that an admin guard covering one verb is not an admin guard. */
  suppressNotAdmin: "CR006",
  /** A stored suppression is immutable (00037): its reason cannot be rewritten after the fact, or the
   *  record of why becomes whatever the last person to touch it preferred. */
  suppressImmutable: "CR007",
} as const;

/** Map a Postgres/PostgREST error code to a key in the `courtRules` namespace. Returns null when there is no
 *  specific copy, so the caller falls back to its generic message rather than inventing a reason. */
export function courtRuleErrorKey(code: string | null | undefined): string | null {
  switch (code) {
    case COURT_RULE_ERROR_CODES.tooManyRules:
      return "errorTooManyRules";
    // Kept mapped although 00033 B made the history cap self-relieving, so this is no longer raised by
    // ordinary use. A code that stops being reachable is not a code that stops being possible: an older
    // database still carries 00031's rejecting version of the trigger.
    case COURT_RULE_ERROR_CODES.tooManyCalcs:
      return "errorTooManyCalcs";
    case COURT_RULE_ERROR_CODES.tooManyDeadlines:
      return "errorTooManyDeadlines";
    case COURT_RULE_ERROR_CODES.calcRuleMissing:
      return "errorInvalid";
    // 00037's three guards. Without these the suppression flow falls through to the generic "could not save,
    // try again" — advice that can never work for any of them: a non-admin retrying stays a non-admin, a firm
    // at the cap stays at the cap, and an immutable row stays immutable. `suppressImmutable` is mapped to the
    // not-permitted copy rather than a fourth string because from the user's side it IS a permission fact:
    // the reason cannot be rewritten, by them or by anyone.
    case COURT_RULE_ERROR_CODES.tooManySuppressions:
      return "errorTooManySuppressions";
    case COURT_RULE_ERROR_CODES.suppressNotAdmin:
      return "errorSuppressNotAdmin";
    case COURT_RULE_ERROR_CODES.suppressImmutable:
      return "errorNotPermitted";
    // A CHECK constraint refused the row. The page validates the same rules first, so reaching this means
    // either a race or a direct API call — "check what you entered" is the honest advice either way.
    case "23514":
      return "errorInvalid";
    // The duplicate guard on Add-to-Case (00031 D). This is NOT the caller's whole answer: because a rule's
    // identity survives an edit of its content, a duplicate can mean either "already there and correct" or
    // "already there and now wrong". The caller reads the stored row back and decides — repairing it, or
    // reporting that it could not tell. This key is the fallback for the paths that never get that far.
    case "23505":
      return "errorDuplicate";
    // Everything else falls through to `sharedDbErrorKey`: the migration-required codes (42703 / PGRST204 /
    // PGRST205 / 42883 / PGRST202), the not-permitted one (42501) and the genuinely retryable ones (40P01 /
    // 40001) mean the same thing in every feature, so they are stated once rather than copied here. This
    // table is only for what is specific to court rules.
    default:
      return null;
  }
}

/** Turn a Postgres/PostgREST error into copy a lawyer can act on. The court-rules codes are mapped here;
 *  everything shared with the rest of the app (migration-required, not-permitted, retryable) comes from
 *  `sharedDbErrorKey`, so a gap in one feature's table cannot exist in only one feature. */
export function friendlyRuleError(
  err: { code?: string | null; message?: string } | null | undefined,
  t: Translator,
  /** A key in the `courtRules` namespace. Not narrowed to the two generic ones: the calculate path's
   *  fallback is `calcNotSaved`, which says the answer survived even though the history row did not — a
   *  different and more useful thing than "could not save". */
  fallbackKey: string = "errorSave"
): string {
  return friendlyDbError(err, t, courtRuleErrorKey, fallbackKey);
}

/**
 * Is a firm-entered source URL safe to render as a link?
 *
 * The database enforces this too (00031 B, `court_rules_source_url_scheme`) and the database is the
 * enforcement point — but a row can predate the constraint, which is added NOT VALID, so the renderer must
 * not assume. An unconstrained href on a page listing firm-authored rows is a stored-XSS vector:
 * `javascript:...` executes in the reader's session.
 */
export function isSafeSourceUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * The form of a source URL that the DATABASE will accept, or null if there is none.
 *
 * `isSafeSourceUrl` above answers a different question — "is this safe to render as a link?" — and it is
 * deliberately more permissive, because it also judges rows written before 00031's constraint existed.
 * This one is for the WRITE path, and it has to agree with 00031 B exactly:
 *
 *     source_url ~ '^https?://[^[:space:]]+$'
 *
 * Postgres `~` is CASE-SENSITIVE and rejects whitespace anywhere. `new URL()` is neither: it lowercases the
 * scheme and percent-encodes spaces, so `HTTPS://www.difccourts.ae/rules` — the form you get from copying a
 * link out of many browsers — passed the client check and was then refused by the database with 23514,
 * surfacing as "Something in that rule is not valid. Check what you entered.", with no field named. The
 * purpose-built `errorBadUrl` copy was the message that could never fire.
 *
 * Returning the PARSED form rather than a yes/no is what makes the two agree: the caller stores this string,
 * so the scheme is already lowercased and the whitespace already encoded by the time Postgres sees it.
 */
export function normalizeSourceUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const normalized = parsed.toString();
    // `new URL` encodes spaces in the path and query, but not every whitespace form in every position —
    // check the finished string against the constraint's own condition rather than trusting the parser.
    if (/\s/.test(normalized)) return null;
    return normalized;
  } catch {
    return null;
  }
}
