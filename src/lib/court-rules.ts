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
// The renderer every date in this feature goes through, including the two interpolated into a stored
// `case_deadlines.description` by `composeDeadlineDescription`. Imported rather than restated: a second
// expression of "how a date is written" is a second thing that can disagree with the screen, and the copy
// that disagrees silently is the one nobody looks at. The module is pure — no React, no next-intl — so this
// file stays importable from a plain Node script.
import { formatIsoDay } from "./format-date";
// `BUILT_IN_RULES` is imported as a VALUE here as well as re-exported below, and the two are not the same
// thing: `export { X } from "…"` forwards a name without ever binding it locally, so the catalogue was
// reachable through this module by every other file and not by this one. The superseded-key helpers at the
// foot of the file need the actual array — they answer "which OTHER catalogue entries state this same
// provision", which is a question only the catalogue can answer.
import { BUILT_IN_RULES, CORPUS_VERIFIED_AS_OF, subjectOf } from "./court-rules-catalogue";
import type { CaseTypeCode } from "./ai/case-classification";
import type {
  BuiltInRule,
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
 * The mock hardcoded `dayOfWeek !== 5 && dayOfWeek !== 6` — Friday and Saturday — for every jurisdiction it
 * shipped, which was six of the seven now in the table below. That is the UAE weekend as it was BEFORE
 * 1 January 2022, so the shipped calculator skipped Fridays that are working days and counted Sundays that
 * are not.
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
 * All seven moved off the pre-2022 Friday/Saturday weekend the mock hardcoded, effective 1 January 2022.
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
 * calendar days with no short-period exception, so the threshold is 0 for the five onshore systems and the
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
 * Is this string one of the seven court systems `COURT_CALENDARS` describes?
 *
 * Exported, and a type predicate rather than a boolean, because the database does not answer this question
 * uniformly. `court_rules.jurisdiction` carries a CHECK constraint listing exactly these seven — written by
 * 00039, which restated the six-value version 00031 B had shipped — so a rule row's value is safe to index
 * with ON A DATABASE THAT HAS 00039. Before it, the seventh value is one this code offers and the database
 * refuses; `friendlyRuleError` names that case rather than letting it read as bad input.
 * `court_rule_calcs.jurisdiction` is plain TEXT with no CHECK — the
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
  // uncertain. 71 of the 85 period-bearing built-ins are expressed in calendar days (measured over
  // BUILT_IN_RULES: 71 calendar_days, 11 working_days, 2 hours, 1 years), so the false warning was the common
  // case, and a caveat list that cries wolf is one a lawyer learns to skim past. That read "13 of the 24"
  // until the §3.1 corpus growth was measured against it — the ratio held, the numbers did not, and a stale
  // count in the confident register of a measured one is the defect this branch has now produced four times.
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

/** One row of the `case_deadlines` table as the case Deadlines tab selects it.
 *
 *  `title_ar`/`description_ar` are the 00044 pair, and the two columns beside them no longer mean quite what
 *  their names suggest — see `localizedDeadlineTitle` for the whole of it. In short: from 00044 onward
 *  `title` holds ENGLISH (or the only language a firm rule has) and `title_ar` the Arabic, so the row can be
 *  read in either language. On a row written BEFORE 00044 `title` holds whichever language the person who
 *  attached it was working in and `title_ar` is NULL.
 *
 *  ⚠️ NO MIGRATION BACKFILLS THAT, AND THIS PARAGRAPH USED TO OVERSTATE WHY. It said the row "cannot be
 *  reconstructed" because nothing ever recorded which locale wrote it, and that is true of the LOCALE and
 *  false of the TEXT: re-attaching the same rule at the same event date puts the rule's own English and
 *  Arabic side by side with the stored value, and a stored `title` that byte-equals the rule's `titleAr` is
 *  one specific known string sitting in the wrong column — an observation, not a guess about a script. The
 *  attach handler in court-rules/page.tsx repairs exactly that, in both directions, and only where 00044's
 *  columns exist to move the Arabic into. What stays true is that nothing repairs a row NOBODY re-attaches,
 *  which is why the reader's fallback below is still one-sided.
 *
 *  Both are `| null` rather than optional, and a degraded read (a database without 00044) must still produce
 *  them as `null` rather than as absent: a caller that has to distinguish "the column is missing" from "the
 *  column is empty" would need a flag, and there is nothing for it to decide — both fall back to `title`. */
export interface CaseDeadlineRow {
  id: string;
  case_id: string;
  title: string;
  title_ar: string | null;
  description: string | null;
  description_ar: string | null;
  due_date: string;
  deadline_type: string | null;
  source: string | null;
  status: string;
  created_at: string;
}

/**
 * A stored deadline's title in the reader's language — and NOT the same fallback shape as
 * `localizedRuleTitle` above, which is the point of it being a separate function.
 *
 * `localizedRuleTitle` falls back in BOTH directions, because a `court_rules` row genuinely has two title
 * columns and either can be empty. A `case_deadlines` row does not: `title` is NOT NULL, and on a row written
 * before 00044 it may itself hold Arabic. So an en-side fallback to `title_ar` could only ever swap one
 * Arabic string for another, while the ar-side fallback is the one that rescues something.
 *
 * The four cases, verified rather than asserted — none is worse than what the tab did before 00044:
 *
 *     row                              /en renders            /ar renders
 *     legacy, attached from /en        title (English)   ✓    title (English)      = today
 *     legacy, attached from /ar        title (Arabic)    = today  title (Arabic)   ✓
 *     written from 00044 onward        title (English)   ✓    title_ar (Arabic)    ✓
 *     firm rule with no Arabic title   title (English)   ✓    title (English)      = today
 *
 * This is byte-for-byte the fallback `CalcRow` already applies to `court_rule_calcs.rule_title`/`rule_title_ar`
 * (court-rules/page.tsx), which is the sibling durable copy in this same feature and has carried both columns
 * since 00031. `case_deadlines` was the one that was missed.
 *
 * ⚠️ IT STAYS INSIDE `BidiText` AT THE CALL SITE. Bilingual columns do not make the rendered string's script
 * predictable: a legacy row can be either language and a firm rule's `title` can be Arabic, so the direction
 * still has to be decided from the text.
 */
export function localizedDeadlineTitle(
  row: { title: string; title_ar?: string | null },
  locale: string
): string {
  if (locale === "ar") return row.title_ar || row.title;
  return row.title;
}

/** The same choice for the description, which is this product's own commentary rather than copied source
 *  text — and nullable on both sides, because a row can legitimately carry no description at all and the
 *  caller renders nothing rather than an empty paragraph. Same asymmetry and same reason as the title. */
export function localizedDeadlineDescription(
  row: { description: string | null; description_ar?: string | null },
  locale: string
): string | null {
  if (locale === "ar") return row.description_ar || row.description;
  return row.description;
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
  // not known to be one of the seven. Where it is not, the two caveats that need a court calendar are simply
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
 * It identifies the OBLIGATION rather than the click: the same provision computed from the same event date
 * onto the same case is the same deadline however many times it is submitted, so a double-click, a retry
 * after a timeout, or the same lawyer doing it twice all collapse to one row. A different event date is a
 * genuinely different obligation and must not collapse — which is why the date is part of the key.
 *
 * "The same provision" and "the same rule row" are not the same claim, and reading the key off the row was
 * a defect: see `ruleIdentity` below, which is what resolves the one from the other.
 *
 * Deliberately NOT keyed on the rule's TITLE: the title is bilingual, so keying on it would make the same
 * obligation added from /en and from /ar two different rows — the §9 cross-language identity trap, in a
 * feature with no model call anywhere near it.
 */
export const DEADLINE_SOURCE_FEATURE = "court_rules";

/**
 * WHICH COURT SYSTEMS COUNT A PERIOD IDENTICALLY — the grouping a shared deadline identity is allowed to span.
 *
 * `computeDeadline` is a pure function of the event date, the period and `COURT_CALENDARS[jurisdiction]`; the
 * holiday table is national and takes no jurisdiction at all. So two forums whose calendar entries agree
 * ALWAYS return the same date for the same provision, and two whose entries differ sometimes do not. Sharjah
 * is the one that differs onshore — a four-day week, weekend Friday to Sunday, against Saturday/Sunday for
 * Dubai, Abu Dhabi, Ras Al Khaimah and the federal courts — and it is not a theoretical difference: measured
 * over the fifteen expanded personal-status provisions, seven of them (every one that carries a period) give
 * Sharjah a different due date on 52 or 53 of the 365 possible 2026 event dates. The gap is three days on
 * fifty or fifty-one of those, four days on one — and TEN days on one, the event dates whose Dubai answer is
 * Friday 22 May 2026: Dubai counts that Friday as a working day, Sharjah does not, and Sharjah's next opening
 * is the far side of the 25-29 May holiday run and the weekend after it, so it lands on Monday 1 June.
 * ("by up to three days" stood here until the distribution was actually measured rather than assumed from the
 * length of a weekend. Three is the COMMON gap, not the worst one, and the worst one is what a duplicate on a
 * matter costs.)
 *
 * ⚠️ THESE TOKENS ARE IDENTITIES, NOT DESCRIPTIONS, and the difference decides how to edit this table. The
 * value ends up inside `source_key` on live `case_deadlines` rows, so:
 *   · a forum whose calendar is CORRECTED moves to a different token (or gets a new one) — it never keeps a
 *     token whose group it no longer computes like;
 *   · a token is never renamed and never redefined, because that silently re-points every row already
 *     written under it;
 *   · moving a forum orphans the rows it wrote under its old token. That degrades to a visible duplicate on
 *     the next re-attach, which is the safe direction — see `deadlineIdentity`. `supersededDeadlineIdentities`
 *     does NOT soften this: it adopts a row written under a superseded PER-FORUM key (`dubai/ps2@…`), which
 *     is a shape that records its forum and so can be attributed with certainty. A RE-TOKENED group leaves
 *     rows under `provision/ps2#onshore5@…`, an identity whose forum is exactly the thing that changed
 *     meaning, so nothing may adopt it. This bullet still stands as written.
 *
 * `onshore5`/`onshore4` name the two onshore working weeks (five-day and four-day). Sharjah IS onshore and is
 * deliberately not in `onshore5`. The two free zones keep their own tokens: they share Dubai's weekend but
 * not its counting rules (RDC 2.13/2.14 and ADGM r. 6(2) count short periods in working days, and neither
 * treats a month as a fixed 30 days), so a group spanning them would be wrong for a reason no weekend shows.
 * Nothing shares a provision with them today — `expandOnshore` covers onshore forums only — and the entries
 * exist so that the day something does, it is already correct.
 *
 * `deadlineCalendarShape` below is the machine-checkable other half: the grouping is a CLAIM about
 * `COURT_CALENDARS`, and a claim about a table two files apart is exactly the invariant this feature has
 * already watched drift twice.
 */
const DEADLINE_FORUM_GROUPS: Record<Jurisdiction, string> = {
  dubai: "onshore5",
  abudhabi: "onshore5",
  rak: "onshore5",
  federal: "onshore5",
  sharjah: "onshore4",
  difc: "difc",
  adgm: "adgm",
};

/**
 * Everything about a court's calendar that can change what an attached deadline SAYS: the working week, the
 * short-period rule, whether a month is a fixed 30 days, and the Friday half-day (which does not move the
 * date but does add a caveat, and the caveats are copied into `case_deadlines.description`).
 *
 * Not an identity and never stored — this is the value a test compares. Two forums may share a
 * `DEADLINE_FORUM_GROUPS` token only if this string matches; `court-rules.check.mts` is where that becomes an
 * assertion rather than a paragraph. `shortPeriodCitation` is left out because it is rendered in the
 * methodology panel and never written onto a row, and it is already pinned to `shortPeriodWorkingDaysMax`.
 */
export function deadlineCalendarShape(jurisdiction: Jurisdiction): string {
  const c = COURT_CALENDARS[jurisdiction];
  return JSON.stringify([
    [...c.weekend].sort((a, b) => a - b),
    c.shortPeriodWorkingDaysMax,
    c.fixedLengthMonths,
    c.fridayIsHalfDay,
  ]);
}

/**
 * WHICH OBLIGATION A CARD IS ABOUT — the provision, not the card.
 *
 * A rule's `key` is per-FORUM (`dubai/ps5`, `federal/ps5`), and for almost everything that is exactly right:
 * a suppression, a calculation history row, the selected card and a React list key all want the Dubai entry
 * and the Federal one kept apart, because a lawyer standing on the Dubai tab is asking a Dubai question.
 *
 * A DEADLINE is the exception, and the reason is that the forum is a property of the CASE rather than of the
 * obligation — and a case is heard in one forum. `expandOnshore` fans one federal provision into five
 * identical entries; attaching two of them to the same matter from the same event date produced two
 * `case_deadlines` rows with the same title, the same citation and the same due date, which the 00031 D
 * unique index could not refuse because it dedupes on `source_key` and the key differed. On the case's
 * Deadlines tab there was then nothing at all to tell the two rows apart.
 *
 * Read from an explicit `provisionId` field and NEVER parsed out of the key. Inferring a provision from key
 * text is the shape of the bug that already let `abudhabi/a10` — a personal-status rule whose key contains
 * no `/ps` — slip past the expansion assertions in court-rules.check.mts.
 *
 * THE FALLBACK IS THE SAFE DIRECTION, DELIBERATELY. A built-in whose `provisionId` someone forgets, and
 * every firm rule (one row, one court system, so its key already IS its provision), degrade to today's
 * behaviour: a visible duplicate. Never to a hidden refusal, which is the failure a too-broad key would
 * produce and the one a lawyer cannot see.
 *
 * ⚠️ THIS IS NO LONGER THE WHOLE OF WHAT A `case_deadlines` ROW IS KEYED ON. `deadlineIdentity` below is, and
 * it exists because the provision alone turned out to be too broad. Nothing may build a `source_key` from
 * this function directly.
 *
 * Structural parameter type rather than `BuiltInRule` or `DisplayRule`, mirroring `subjectOf`, so the page's
 * projection can hand it either shape without the two having to converge first.
 */
export function ruleIdentity(rule: { key: string; provisionId?: string | null }): string {
  return rule.provisionId ?? rule.key;
}

/**
 * WHAT A `case_deadlines` ROW IS KEYED ON — the provision, qualified by the forums that compute it
 * identically. This is the value `deadlineSourceKey` must be handed, and the only one.
 *
 * ⚠️ THE PROVISION ALONE IS TOO BROAD, which is why this function is not just `ruleIdentity`. Five copies of
 * one provision are one obligation but not always one DATE: Sharjah's four-day week rolls a due date forward
 * where the other four onshore forums do not (see `DEADLINE_FORUM_GROUPS` for the measurement — seven of the
 * fifteen expanded provisions, on 52 or 53 event dates a year, usually by three days and once by ten). Under
 * a bare provision key, attaching `sharjah/ps2` to a matter that already carried `dubai/ps2` from the same
 * event date collided
 * on the 00031 D unique index, and the attach handler's repair branch — which exists to rewrite a date left
 * stale by a CORRECTED rule — read a different date and UPDATED it: a stored filing date moved three days
 * later and a completed deadline was reset to pending, under a message saying "deadline updated", which is
 * true and is not what happened. A canonical key must never be broad enough to merge two genuinely different
 * answers; where perfect is impossible the SAFE failure is the visible duplicate, never the silent overwrite.
 *
 * Qualifying by the forum GROUP rather than by the forum keeps the whole of the fix it corrects — the four
 * Sat/Sun onshore forums still collapse onto one row, so the five-identical-rows defect above stays fixed for
 * four of the five tabs — and it buys the repair branch a property it did not have: with the calendar pinned
 * by the key, two attaches that collide were computed from the same calendar, so a difference in the stored
 * date can only come from the RULE having changed. That is precisely the case the repair exists for, so it is
 * no longer an inference.
 *
 * ⚠️ "VISIBLE" IS LOAD-BEARING IN THAT TRADE-OFF, AND IT COSTS SOMETHING ELSEWHERE TO BUY. Two keys mean the
 * Sharjah copy and the Dubai copy of one provision can both sit on one matter, and they agree on the due date
 * far more often than they differ — 313 of the 365 2026 event dates for `provision/ps2`, whose five expanded
 * copies also carry byte-identical titles and citations. A duplicate a reader cannot attribute is not
 * meaningfully more visible than a silent overwrite, so the attach handler in `court-rules/page.tsx` leads
 * `case_deadlines.description` with the court system the date was counted under. The forum is a fact about
 * the ROW, not about the law, so it goes in the commentary column and never onto the verified `title` or
 * `source` — see the comment at that call site for why the three 00036 provenance columns could not carry it.
 *
 * `jurisdiction` is REQUIRED, unlike everything else here, and that is the point: there is no safe default
 * for it, so the type refuses the call rather than inventing one. Every caller holds a whole rule anyway.
 *
 * ⚠️ THE KEY FORMAT CHANGED TWICE, NOTHING BACKFILLS, AND ONE OF THE TWO OLD SHAPES CAN BE ADOPTED ON
 * RE-ATTACH WHILE THE OTHER NEVER CAN. Three formats have reached `case_deadlines.source_key`:
 *
 *     `dubai/ps2@<date>`             the rule's own per-forum key, written before deadlines were keyed on
 *                                    the provision at all. THE FORUM IS IN THE KEY.
 *     `provision/ps2@<date>`         the bare provision, written between that change and the forum-group
 *                                    qualifier. THE FORUM IS RECORDED NOWHERE.
 *     `provision/ps2#onshore5@<date>` what this function builds today.
 *
 * `supersededDeadlineIdentities` below draws the line between the first two, and `court-rules/page.tsx`
 * acts on it: on an affirmative re-attach the handler looks for rows on that case under a superseded key for
 * the same provision and the same event date, and ADOPTS one — rewriting its `source_key` to the canonical
 * shape and applying the same repair the 23505 branch applies — when and only when the stored key names a
 * forum in this rule's own calendar group. That set is generated FORWARD out of the catalogue (scan
 * `BUILT_IN_RULES` for siblings sharing this `provisionId`), never parsed back out of the stored string, for
 * the reason `expandOnshore` gives. Because the forum is then known with certainty, the repair branch's
 * soundness argument holds unchanged: case, provision, event date and calendar are all pinned, so a
 * difference in the stored date can only come from the rule having changed.
 *
 * The bare `provision/ps2@<date>` shape is DETECTED and DISCLOSED and never adopted. Adopting it would merge
 * two genuinely different answers — the exact defect the forum-group qualifier was added to prevent — and
 * nothing on the row can rule that out: no column records a forum, and the forum sentence in `description`
 * shipped with the qualifier rather than before it, so those rows do not carry it (see
 * `composeDeadlineDescription`). Recovering it by re-computing the date does not work either — over 2026 the
 * two onshore calendars give `ps2` the SAME date on 313 of 365 event dates. Two adoptable rows on one case are
 * left alone for the same reason: choosing a survivor destroys a stored legal deadline.
 *
 * BOTH CASES ARE DISCLOSED TWICE OVER, and the two disclosures are not interchangeable. On the attach dialog
 * the handler tells the person attaching, in wording that follows which case it is — `legacyDeadlineSuperseded`
 * where the leftover's key names a forum in this calendar group (so it certainly IS an earlier copy) and the
 * hedged `deadlineMaybeSuperseded` where it does not. On the case's Deadlines tab every row in the pair carries
 * `deadlineMaybeSuperseded` beside the Delete button, which is the surface a COLLEAGUE meets weeks later and
 * the only one that can act. `supersededDeadlineIds` in cases/[id]/page.tsx is the reader that finds them, and
 * `canonicalDeadlineIdentity` below is the vocabulary it asks in.
 *
 * NO MIGRATION REWRITES ANY OF THIS, and that is a decision rather than an omission. (1) The bare shape is
 * not translatable at all, for the paragraph above. (2) Even the translatable shape frequently maps two rows
 * onto ONE canonical key — `dubai/ps2@D` and `federal/ps2@D` on one matter both become
 * `provision/ps2#onshore5@D`, and those pairs are precisely what a backfill would find, because the
 * five-identical-rows defect is what made this change necessary. The rewrite would then violate the 00031 D
 * unique index and force the migration either to DELETE a stored legal deadline or to leave it under its old
 * key, buying nothing it costs.
 */
export function deadlineIdentity(rule: {
  key: string;
  provisionId?: string | null;
  jurisdiction: Jurisdiction;
}): string {
  if (!rule.provisionId) return ruleIdentity(rule);
  // "#" and not "/" or "@": "/" already separates a forum from a local id in every built-in key, and "@" is
  // what `deadlineSourceKey` joins on and `eventDateFromSourceKey` splits back off. Neither is a LIKE
  // wildcard either, which `getDeadlinesFromRule` prefix-matches with.
  return `${ruleIdentity(rule)}#${DEADLINE_FORUM_GROUPS[rule.jurisdiction]}`;
}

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
 *
 * ⚠️ THE FIRST ARGUMENT IS AN IDENTITY, NOT `rule.key`. It comes from `deadlineIdentity` above — the parameter
 * is named for that so the next reader who reaches for `deadlineSourceKey(rule.key, …)` is stopped here
 * rather than at review. `ruleIdentity` is NOT the right source either: it answers which OBLIGATION a card is
 * about, and a stored deadline is keyed on the obligation AND the court calendar it was counted against. The
 * one caller that legitimately passes a bare string is `getDeadlinesFromRule` in supabase/queries.ts, which
 * builds the `<identity>@` prefix for a LIKE and is handed the resolved identity by its own caller.
 */
export function deadlineSourceKey(identity: string, eventDate: string): string {
  return `${identity}@${eventDate}`;
}

/**
 * The separator `deadlineSourceKey` joins on, read OFF that function rather than restated as a literal.
 *
 * `deadlineSourceKey("", "")` is the whole of the separator and nothing else, so this cannot drift from it:
 * changing the join changes this in the same edit. Every reader below asks for it here rather than typing
 * "@", which is the same move `getDeadlinesFromRule` and `eventDateFromSourceKey` already make by rebuilding
 * their prefix through `deadlineSourceKey` instead of concatenating one.
 */
const SOURCE_KEY_SEPARATOR = deadlineSourceKey("", "");

/**
 * THE INVERSE OF `deadlineSourceKey` WHEN THE IDENTITY IS NOT KNOWN IN ADVANCE — split a stored key back into
 * the identity and the event date it was built from, or null when it is not one this module wrote.
 *
 * ⚠️ THIS IS NOT THE ONLY READER OF THE KEY SHAPE, AND CLAIMING SO WOULD BE FALSE. `eventDateFromSourceKey`
 * in court-rules/page.tsx answers a DIFFERENT question — "does this key belong to THIS identity, and if so
 * what is its tail" — which it can answer by rebuilding the known prefix and testing `startsWith`, and it is
 * only ever handed a firm rule. This function is for the case that has no candidate identity to test against:
 * the case Deadlines tab holds a page of rows written by several rules and has to ask each one what it IS.
 * What the two share is `SOURCE_KEY_SEPARATOR` above, so neither restates the join.
 *
 * SPLITTING AT THE FIRST SEPARATOR is safe rather than merely conventional. A built-in key is
 * `<jurisdiction>/<localId>` and a provision identity is `provision/<localId>`, neither of which contains an
 * "@"; a firm rule's identity is its row UUID, which is hex digits and hyphens; a forum-group token is a bare
 * word; and an ISO calendar day has none either. So the first one is the one `deadlineSourceKey` put there.
 * (`court-rules.check.mts` already asserts the `provision/` namespace cannot collide with a rule key; the
 * matching assertion for "@" is listed in this change's open questions, because that file is not mine.)
 *
 * Returns null rather than a partial answer when there is no separator at all, or when the tail is not a
 * `YYYY-MM-DD` day — a stored key written by something other than this feature is a value we cannot read, and
 * every caller renders that as "no claim" rather than guessing at half of it. The date is checked for SHAPE
 * only, not through `parseIsoDay`: callers compare it against another stored key's tail, so what matters is
 * that two rows agree, not that the day is one the engine would compute with. A row whose date is out of the
 * engine's range is still a row a lawyer can see a duplicate of.
 */
export function deadlineIdentityOfSourceKey(
  sourceKey: string | null | undefined
): { identity: string; eventDate: string } | null {
  if (!sourceKey) return null;
  const at = sourceKey.indexOf(SOURCE_KEY_SEPARATOR);
  // `<= 0` and not `< 0`: a key with an empty identity ("@2026-03-01") names no rule at all, and treating it
  // as one would group every such row together.
  if (at <= 0) return null;
  const identity = sourceKey.slice(0, at);
  const eventDate = sourceKey.slice(at + SOURCE_KEY_SEPARATOR.length);
  if (!ISO_DAY.test(eventDate)) return null;
  return { identity, eventDate };
}

/**
 * Three lookups over `BUILT_IN_RULES`, built ONCE at module load rather than scanned per call.
 *
 * `PROVISION_SIBLINGS` answers "which other catalogue entries state this same provision" — the question
 * `expandOnshore`'s output makes askable and nothing else can. `BUILT_IN_BY_KEY` answers "is this stored
 * identity a rule key I recognise, and if so which". `PROVISION_OF_CANONICAL` answers the same question about
 * the identity this build WRITES rather than about a rule key, and it exists because without it the read side
 * was blind to the commonest live pair on a matter — see `canonicalDeadlineIdentity`'s third bullet. The
 * alternative to all three is a linear pass over 150 rules on every attach and on every rendered deadline row
 * on the case tab (capped at `CASE_DEADLINES_FETCH_LIMIT`, so up to 200 of them per load); the maps cost one
 * pass at import and nothing after.
 *
 * All three are module-private. What leaves this file is the three functions below, which is deliberate: a
 * caller holding the raw grouping would be one edit away from parsing a provision out of key text, and that
 * is the inference this feature bans by name. `provisionSiblingKeys` hands out KEYS rather than the grouping
 * for the same reason — a key is a value to compare, not a structure to take apart.
 *
 * `PROVISION_OF_CANONICAL` IS MANY-TO-ONE AND THAT IS NOT A COLLISION. All four `onshore5` copies of one
 * provision build the same canonical identity, so they overwrite each other in this map with the value they
 * agree on — the provision they all came from. Two DIFFERENT provisions can never build the same canonical
 * identity, because the provision is a literal prefix of it (see `deadlineIdentity`).
 */
const BUILT_IN_BY_KEY = new Map<string, BuiltInRule>();
const PROVISION_SIBLINGS = new Map<string, BuiltInRule[]>();
const PROVISION_OF_CANONICAL = new Map<string, string>();
for (const rule of BUILT_IN_RULES) {
  BUILT_IN_BY_KEY.set(rule.key, rule);
  if (!rule.provisionId) continue;
  const siblings = PROVISION_SIBLINGS.get(rule.provisionId);
  if (siblings) siblings.push(rule);
  else PROVISION_SIBLINGS.set(rule.provisionId, [rule]);
  PROVISION_OF_CANONICAL.set(deadlineIdentity(rule), rule.provisionId);
}

/**
 * THE KEYS AN OLDER BUILD WOULD HAVE WRITTEN FOR THIS RULE, split by whether the row they identify can be
 * ATTRIBUTED to a court calendar or only SUSPECTED of belonging to one.
 *
 * The three formats and which build wrote each are listed in `deadlineIdentity`'s docblock above; in short,
 * `dubai/ps2` is the rule's own key (before deadlines were keyed on the provision), `provision/ps2` is the
 * bare provision (before the forum-group qualifier), and `provision/ps2#onshore5` is today's.
 *
 *   · `adoptable` — the per-forum keys of the siblings that share this rule's `provisionId` AND this rule's
 *     `DEADLINE_FORUM_GROUPS` token. A row under one of these was computed against a calendar identical to
 *     this one's, so re-keying it to the canonical identity asserts nothing that was not already true. This
 *     rule's OWN key is in the set, and is the member most likely to actually be there.
 *   · `unattributable` — the bare `provision/<localId>` shape, which is DETECT-ONLY and must never be
 *     adopted. The forum was never recorded on such a row in any column, and the forum sentence in
 *     `description` shipped with the qualifier rather than before it (see `composeDeadlineDescription`), so
 *     there is nothing on the row to recover it from. Adopting it would merge a Sharjah answer into a Dubai
 *     one, which is the precise defect the qualifier was added to prevent.
 *
 * BOTH SETS ARE GENERATED FORWARD FROM THE CATALOGUE AND NEVER PARSED BACK OUT OF A STORED KEY. That is the
 * same rule `expandOnshore` states and `abudhabi/a10` already broke once: a provision inferred from key text
 * is a provision nobody verified. It also means the caller compares stored keys by exact string equality and
 * never by prefix, pattern or split.
 *
 * A RULE WITH NO `provisionId` GETS TWO EMPTY SETS, which is what keeps every firm rule and the 75
 * non-expanded built-ins off this path entirely — and it is a fact, not a shortcut: a rule with no provision
 * has always keyed its deadlines on its own key, so `deadlineIdentity` returns for it exactly what the first
 * build returned, and nothing about it was ever superseded. The caller can therefore skip its lookup query
 * outright, which it does.
 *
 * CROSS-GROUP SIBLINGS ARE DELIBERATELY EXCLUDED. A `sharjah/ps2@D` row met while attaching from Dubai is not
 * a superseded copy of anything: it is a legitimately different obligation-date under BOTH the old key and
 * the new one, because Sharjah's four-day week rolls the answer forward where Dubai's does not. It is not
 * adopted and not flagged.
 *
 * A PROVISION ADDED TO `expandOnshore` LATER RE-ARMS THE IDENTICAL TRANSITION and is covered here
 * automatically, because the sibling set is read off `BUILT_IN_RULES` at load rather than written down. A
 * hardcoded list would have cost the same to write and would have gone stale at the next addition — this
 * branch's ninth-instance defect, a second expression of the catalogue.
 */
export function supersededDeadlineIdentities(rule: {
  key: string;
  provisionId?: string | null;
  jurisdiction: Jurisdiction;
}): { adoptable: string[]; unattributable: string[] } {
  if (!rule.provisionId) return { adoptable: [], unattributable: [] };
  const group = DEADLINE_FORUM_GROUPS[rule.jurisdiction];
  const adoptable = new Set<string>([rule.key]);
  for (const sibling of PROVISION_SIBLINGS.get(rule.provisionId) ?? []) {
    if (DEADLINE_FORUM_GROUPS[sibling.jurisdiction] === group) adoptable.add(sibling.key);
  }
  return { adoptable: [...adoptable], unattributable: [ruleIdentity(rule)] };
}

/**
 * THE OTHER CARDS STATING THIS SAME PROVISION — their catalogue keys, this rule's own excluded.
 *
 * Unlike `supersededDeadlineIdentities` above, this is NOT filtered to a calendar group, and the difference
 * is the difference between the two questions. A deadline is keyed on the obligation AND the calendar it was
 * counted against, so a cross-group sibling is a legitimately different answer and must not be adopted. A
 * SUPPRESSION is a claim about the LAW — "this statement of the rule is wrong" — and a wrong statement of law
 * is wrong in Sharjah for the same reason it is wrong in Dubai. Every copy is in scope of the question, which
 * is exactly why the answer matters: a `builtin_rule_key` of `dubai/ps2` retires ONE card and leaves four
 * byte-identical copies of the same sentence live and attachable.
 *
 * SO THE FIRM IS ASKED WHICH IT MEANS, and the answer is the key that gets written — `dubai/ps2` for this
 * card, or the `provisionId` itself (`provision/ps2`) for the provision wherever it is listed. No migration
 * was needed for the second: `provision/ps2` already satisfies 00037's key-shape CHECK, and it cannot collide
 * with a catalogue key because `provision` is not a member of `JURISDICTIONS`.
 *
 * ⚠️ AN EARLIER VERSION OF THIS DOCSTRING SAID "the page cannot fix that without a schema change it does not
 * own". That was FALSE, and it was load-bearing — it is why the scope question was deferred as a schema
 * problem rather than answered as the product question it was. `authenticated` has held INSERT and DELETE on
 * `court_rule_suppressions` since 00037:188. What was missing was a decision, not a column. Kept visible
 * because a wrong reason for a deferral outlives the deferral.
 *
 * EMPTY for every rule with no `provisionId`, which is every firm rule and the 75 non-expanded built-ins.
 * That is a fact and not a shortcut: a card with no provision states its own obligation, so retiring it
 * retires the whole of what it says, and there is nothing to disclose.
 *
 * ⚠️ THE HAND-WRITTEN DUPLICATES ARE DELIBERATELY NOT HERE, and that is `expandOnshore`'s judgement rather
 * than an oversight of this function. `dubai/d1` and `sharjah/s1` state the same article in wording that
 * DIFFERS between tabs, nothing has verified them as one obligation, and they carry no `provisionId` for
 * precisely that reason. Suppressing one of those genuinely retires only the sentence it carries.
 */
export function provisionSiblingKeys(rule: { key: string; provisionId?: string | null }): string[] {
  if (!rule.provisionId) return [];
  return (PROVISION_SIBLINGS.get(rule.provisionId) ?? [])
    .map((sibling) => sibling.key)
    .filter((key) => key !== rule.key);
}

/**
 * THE READ SIDE: given an identity taken off a stored `source_key`, what does it group with?
 *
 * The case Deadlines tab has to decide whether two rows on one matter are the same obligation, and it must
 * NOT do that by comparing titles — the Sharjah copy and the Dubai copy of one provision carry byte-identical
 * titles and citations and are two legitimately different obligation-dates. Grouping on what this returns
 * preserves that distinction, because the forum group is part of the canonical identity.
 *
 * Three answers, and the middle one is the honest refusal:
 *
 *   · A KNOWN RULE KEY (`dubai/ps2`) canonicalises to what `deadlineIdentity` builds for that rule today.
 *     Two rows resolving to the same non-null `canonical` on the same event date are one obligation stored
 *     twice, with certainty.
 *   · A KNOWN PROVISION (`provision/ps2`) canonicalises to NULL, and carries the provision instead. This is
 *     the intermediate shape: it CANNOT be canonicalised, because the forum group is exactly the fact it
 *     omits, and null is the honest answer rather than a guess. A caller may say two such rows MAY be the
 *     same obligation; it may not say they are.
 *   · A CANONICAL IDENTITY THIS BUILD ITSELF WROTE (`provision/ps2#onshore5`) is its own canonical AND
 *     carries the provision it was built from.
 *
 *     ⚠️ THAT SECOND HALF USED TO BE MISSING, AND IT BLINDED THIS FUNCTION TO THE COMMONEST PAIR ON A LIVE
 *     MATTER. The paragraph here said today's canonical keys "group with nothing but a byte-identical twin"
 *     because the 00031 D unique index dedupes them — which is true and answers the wrong question. The pair
 *     that actually accumulates is a canonical row BESIDE a bare `provision/ps2@<date>` one, and it is
 *     produced by the attach handler working exactly as designed: it finds the bare row, correctly refuses to
 *     adopt it (nothing on it records a forum), inserts the canonical row, and discloses the leftover. With
 *     the provision withheld here, the reader had no way to relate the two rows it had just been told to
 *     compare. The provision comes from `PROVISION_OF_CANONICAL`, generated FORWARD out of the catalogue by
 *     running `deadlineIdentity` over it — never by splitting the stored string at its "#".
 *   · ANYTHING ELSE — a firm rule's UUID, a key a later release retired — is its own canonical with NO
 *     provision, and so groups with nothing but a byte-identical twin. That is correct for both: a firm rule
 *     is one row and one court system, so its key already IS its provision, and a retired key is one this
 *     build can say nothing about at all.
 */
export function canonicalDeadlineIdentity(
  identity: string
): { canonical: string | null; provision: string | null } {
  const rule = BUILT_IN_BY_KEY.get(identity);
  if (rule) return { canonical: deadlineIdentity(rule), provision: rule.provisionId ?? null };
  if (PROVISION_SIBLINGS.has(identity)) return { canonical: null, provision: identity };
  return { canonical: identity, provision: PROVISION_OF_CANONICAL.get(identity) ?? null };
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
// Durable text limits
// ---------------------------------------------------------------------------------------------

/**
 * The lengths the DURABLE COPIES of a rule's text must fit in, mirroring `case_deadlines_len` and
 * `court_rule_calcs_len` as widened by migration 00042.
 *
 * THESE BOUND COPIED CORPUS TEXT, NOT TYPED INPUT, and that distinction is the whole reason the numbers
 * differ from the editor's. 00031 F set every one of its caps at 300 to bound an unbounded direct PostgREST
 * write, and 300 was chosen to mirror the `maxLength={300}` on the two fields a lawyer TYPES. But
 * `case_deadlines.title` and `court_rule_calcs.rule_title` never receive typed input: they receive a COPY of
 * a code-authored, source-verified statement of law. FOURTEEN built-in rules with a computable period already
 * exceeded 300 — `difc/f12`, `adgm/g12` and `adgm/g16` in BOTH languages, and ten more in English only
 * (`dubai/d17`, `dubai/d19`, `abudhabi/a2`, `adgm/g3`, `rak/k5` and all five copies of `ps2`), which made
 * Add-to-case fail on /en and succeed on /ar for the SAME rule — so a bound sized for a text box was silently
 * refusing verified sentences. Twenty titles exceed 300 across the whole corpus; the other seven sit on rules
 * with no computable period, so they cannot reach a durable row today — see the paragraph below, which is why
 * the cap is sized to the corpus rather than to those fourteen.
 * The firm editor's own 300 is a different bound on a different column and deliberately stays.
 *
 * ⚠️ THAT COUNT WAS "eleven" HERE UNTIL 00042 WAS ACTUALLY WRITTEN AND THE CORPUS REMEASURED. Eleven is what
 * you get by naming `adgm/g16` and the five `ps2` copies and stopping; the remeasure — `titleEn.length > 300
 * || titleAr.length > 300`, filtered to rules carrying a `period` — returns fourteen, which is the figure
 * 00042 and `court-rules.check.mts` both use. A count stated in the register of a verified fact, by a file
 * whose whole subject is verified facts, is worse than no count at all.
 *
 * `title` CLEARS THE WHOLE CORPUS AND NOT MERELY THE RULES THAT HAVE A PERIOD TODAY. The longest built-in
 * title is 481 characters (`abudhabi/a10`, English) on a rule with no period, so it cannot reach a durable
 * row at all right now — and the day someone gives that rule a period the bug re-arms. Sizing to the whole
 * set rather than to the reachable subset is this branch's own coverage lesson applied to a number.
 *
 * `title` IS ALSO COUPLED TO `description`, AND RAISING ONE WITHOUT THE OTHER JUST MOVES THE FAILURE. The
 * attach handler interpolates the title into `deadlineDescription` and appends every caveat that fired, so
 * the description is always the longer string. What that costs on top of the title is
 * `DESCRIPTION_OVERHEAD_BUDGET` below, measured at 843: 1000 + 843 = 1843 sits under the 2000 `description`
 * cap, so even a title AT the cap cannot produce a description the column refuses.
 *
 * ⚠️ SINCE 00044 EACH OF THESE TWO NUMBERS BOUNDS **FOUR** COLUMNS, NOT TWO. `case_deadlines` gained
 * `title_ar` and `description_ar` so a stored deadline can be read in either language, and their bound is
 * carried by a SEPARATE constraint, `case_deadlines_bilingual_len` (00044), not by `case_deadlines_len`
 * (00042). Two reasons, both structural rather than stylistic: 00036 B set that precedent on this exact table
 * with `case_deadlines_source_url_len`, so re-running 00042 cannot silently restore a definition missing the
 * `_ar` clauses; and 00042's `constraint_len_cap()` locates a column inside the stored definition by plain
 * substring, where `position('title' in def)` matches inside `title_ar` — keeping the pair in their own
 * constraint removes that ordering hazard instead of documenting it. The numbers are deliberately the SAME
 * for both languages: `titleAr` is a copy of the same source-verified sentence, and the Arabic description
 * overhead is smaller than the English one (754 against 843), so the English side stays the binding one.
 *
 * Changing a number here without shipping the matching migration is exactly the drift this constant exists
 * to prevent: the check script would go green while the database refused the row.
 */
export const DURABLE_TEXT_LIMITS = {
  /** `case_deadlines.title`, `case_deadlines.title_ar` (00044) and both `court_rule_calcs` title columns. */
  title: 1000,
  /** `case_deadlines.source`, which receives the rule's CITATION — `rak/k6`'s is already 344. */
  source: 500,
  /** `case_deadlines.description` and `case_deadlines.description_ar` (00044). Unchanged by 00042; stated
   *  here because `title` is bounded by it. */
  description: 2000,
} as const;

/**
 * WHAT A `case_deadlines.description` COSTS ON TOP OF THE TITLE INTERPOLATED INTO IT — the number that keeps
 * `DURABLE_TEXT_LIMITS.title` and `DURABLE_TEXT_LIMITS.description` in step, and the reason raising `title`
 * alone would not fix anything: it would move the same 23514 one column along, onto a field the lawyer never
 * filled in.
 *
 * MEASURED, NOT BUDGETED, and every term is written out here so the next reader re-measures a table rather
 * than re-deriving a composition: every one of them is a string in `src/i18n/messages/{en,ar}.json` that a
 * copy edit can move. The composition is the attach handler's, read off it —
 * `[forumSentence, deadlineDescription, caveatText].filter(Boolean).join(" ")`, with the title interpolated
 * into the middle part, so what follows is the whole of the string MINUS that title.
 *
 *     term                                        en    ar
 *     forum sentence (longest label, `federal`)    62    63
 *     `deadlineDescription` minus `{rule}`         43    49   (44/48-char template, `{event}` rendered)
 *     the five caveats                            732   636   (263+132+135+103+99 / 229+124+111+89+83)
 *     the four spaces joining those caveats         4     4
 *     the two spaces joining the three parts        2     2
 *     TOTAL                                       843   754
 *
 * English is the binding side, so the constant is 843. Two details that are easy to get wrong and were:
 *
 *   · A DATE IS INTERPOLATED TWICE — into `deadlineDescription` and into `caveatRolledForward` — and both are
 *     rendered by `formatIsoDay`, not printed as ISO. Measured across every day from 2020 to 2032, the
 *     longest rendering is 12 characters in English ("Jan 10, 2020") and 14 in Arabic ("10 فبراير 2020").
 *     This paragraph said 859/766 until that was measured; the difference is exactly the two dates budgeted
 *     at 20 apiece instead of read off `Intl`. Those two terms are the only ones NOT owned by this
 *     repository — they come from the runtime's CLDR data, so a locale-data change can move them by a
 *     character or two without any commit here. That is what the 157 characters of headroom absorb.
 *   · ALL FIVE CAVEATS ARE COUNTED whether or not the engine can raise all five at once. A bound that is only
 *     right about reachable combinations stops being right the day a combination becomes reachable, and
 *     over-counting here is free: the headroom at the title cap is 157 characters.
 *
 * ⚠️ WHAT THIS CONSTANT DOES AND DOES NOT PROVE. It is OBSERVED, not merely asserted: `court-rules.check.mts`
 * rebuilds the attach handler's exact composition from `src/i18n/messages/*.json` in every locale and compares
 * the measured worst case against this number, so lengthening a caveat string turns that assertion RED rather
 * than silently moving the truth. This paragraph used to say the opposite — that nothing recomputed it and
 * that the closure it wanted was exactly such a recomputation. That closure was taken; the text is corrected
 * here rather than deleted, because a constant whose docblock understates its own enforcement is how a real
 * red gets discounted as a known gap.
 *
 * The measurement is exact, so THE HEADROOM AGAINST THE CHECK IS ZERO — it reads `843 of 843`. That is the
 * safe direction (it fails closed and loudly instead of overflowing `case_deadlines.description`), but it
 * means routine copy edits can fire it. When they do, raise this number AND the mirrored `843` in migration
 * 00042 together: nothing reconciles those two, because Postgres cannot read the message files.
 *
 * What is still NOT observed: the two rendered dates come from the runtime's CLDR data rather than from this
 * repository, so a locale-data change can move them without any commit here — that is what the 157 characters
 * of headroom against the 2000 cap absorb, not the zero headroom against the check.
 *
 * Exported because this bound belongs to the same set as `DURABLE_TEXT_LIMITS` and is MIRRORED OUTSIDE THIS
 * FILE in two places that enforce it: `court-rules.check.mts` asserts `longest title + this <= description`,
 * and migration 00042's `court_rules_durable_len_ok()` enforces the same coupling as a SQL predicate over the
 * two live constraints. Both must carry the number above. A mirror holding a SMALLER value is the dangerous
 * direction and the one that was here: it green-lights a `title` cap that the description cannot actually
 * absorb, and every reporting layer stays green while Add-to-case fails on a column no user typed into.
 *
 * ⚠️ SINCE 00044 BOTH LOCALES ARE COMPOSED ON EVERY ATTACH, so "English is the binding side" stopped being a
 * statement about which locale the lawyer happened to be in and became a statement about which of two strings
 * this handler always writes is longer. That makes the constant MORE load-bearing, not less: before, an /ar
 * attach only ever produced the 754-character Arabic overhead, and the English figure bounded a string that
 * particular write never built. The check script measures every locale in `src/i18n/messages/` and takes the
 * worst, which is why it did not need changing.
 */
export const DESCRIPTION_OVERHEAD_BUDGET = 843;

/**
 * THE `case_deadlines.description` SENTENCE — the attach handler's own composition, extracted here so that
 * ONE expression of it produces both language columns.
 *
 * It lived inline in court-rules/page.tsx until 00044 made the handler write `description` AND
 * `description_ar` on the same row. Writing the two compositions out separately is precisely how the forum
 * sentence, or a caveat, or the date format ends up in one language and not the other — a divergence nothing
 * on the screen could show, because no reader ever sees both columns at once. This branch has now paid five
 * times for one rule enforced at two call sites (00026, 00029, 00030, the error beacon, and `deadline_type`
 * in the repair block); a function called twice with different arguments is the cheapest possible version of
 * "one enforcement point".
 *
 * IT LIVES IN THIS FILE, NOT ON THE PAGE, for a second reason: `court-rules.check.mts` rebuilds this exact
 * composition from the message files to prove `DESCRIPTION_OVERHEAD_BUDGET` above, and a page marked
 * `"use client"` is not importable from a plain Node script. The reconstruction there is still the primary
 * measurement — it reads the raw ICU templates and does not need a translator — and the script ALSO DRIVES
 * THIS FUNCTION directly, with a real next-intl translator per locale, holding its output to the same budget
 * and asserting the result still carries the rule's own statement and the event date. That is what turns
 * "the test rebuilt what it believed the handler does" into something an edit to the handler falsifies.
 *
 * This paragraph previously said the script "can also" do that. It could, and it did not — the export existed
 * and nothing imported it, which is this branch's signature defect sitting inside the comment that boasted of
 * curing it. Written in the present tense now because it is now true; check `composeDeadlineDescription` in
 * court-rules.check.mts before trusting this sentence again.
 *
 * THE THREE PARTS, in order, joined by single spaces with the empty ones dropped:
 *
 *  1. WHICH COURT SYSTEM the date was counted under. First, because on the case Deadlines tab it is the only
 *     thing that tells two otherwise identical rows apart: `deadlineIdentity` qualifies the key by forum
 *     GROUP, so the Sharjah copy of a provision and the Dubai copy are two keys and both can sit on one
 *     matter, carrying byte-identical titles and citations and agreeing on the due date most of the year.
 *     It goes in a FIELD and never on the title: `title` and `source` receive a copy of a source-verified
 *     statement of law and its citation, and appending a court system to either would make the durable legal
 *     record say something the instrument does not. `description` is this product's own commentary.
 *  2. THE RULE AND THE EVENT DATE, from the `deadlineDescription` message, with the title in the target
 *     language and the date through `formatIsoDay` rather than as a bare `YYYY-MM-DD`.
 *  3. EVERY CAVEAT THAT FIRED. A date cannot say that the limit runs from the TIME of the event, or that it
 *     expires at midday because the court's Friday counter shuts early. The dialog warns about both; the
 *     durable row a colleague reads weeks later did not, so the least certain results reached the case tab
 *     looking exactly like the most certain ones.
 *
 * ⚠️ GUARDED BY `isJurisdiction`, WHICH IS NOT CEREMONY ON A FIELD TYPESCRIPT ALREADY CALLS `Jurisdiction`.
 * `projectFirmRule` builds that field with `row.jurisdiction as Jurisdiction` — a cast over a value only
 * 00039's CHECK constrains — and next-intl renders a message it has no entry for as its own key path. Without
 * the guard a firm row carrying an eighth value would write the literal string
 * "courtRules.jurisdictions.<whatever>" into a durable legal record. The fallback is to say NOTHING about the
 * forum: `.filter(Boolean)` drops the empty string and the deadline still attaches. An absent claim about
 * which court counted the days is honest; an invented one is not.
 *
 * ⚠️ LENGTH. The result is copied into `case_deadlines.description` / `description_ar`, capped at
 * `DURABLE_TEXT_LIMITS.description` (2000, 00042 and 00044). Everything this adds ON TOP of the interpolated
 * title is `DESCRIPTION_OVERHEAD_BUDGET` above — 843 on /en, 754 on /ar — so against a title capped at 1000
 * the worst case is 1843 and even a title at the cap cannot produce a description the column refuses.
 *
 * `t` AND `locale` ARE PASSED SEPARATELY AND MUST AGREE. There is no way to read a locale back off a
 * next-intl translator, and the date formatter needs one: handing this the page's `t` with the string "ar"
 * would render Arabic dates inside English sentences. The two call sites pass a matched pair each.
 */
export function composeDeadlineDescription(args: {
  t: Translator;
  locale: string;
  rule: { jurisdiction: string; titleEn?: string | null; titleAr?: string | null };
  computed: DeadlineResult;
  eventDate: string;
}): string {
  const { t, locale, rule, computed, eventDate } = args;
  const forumSentence = isJurisdiction(rule.jurisdiction)
    ? `${t("jurisdictionLabel")}: ${t(`jurisdictions.${rule.jurisdiction}`)}.`
    : "";
  const caveatText = computed.caveats
    .map((c) =>
      c === "rolled_forward"
        ? t("caveatRolledForward", { raw: formatIsoDay(computed.rawDueDate, locale) })
        : t(`caveat_${c}`)
    )
    .join(" ");
  return [
    forumSentence,
    t("deadlineDescription", {
      // The rule in the TARGET language and the date in that language's format. Neither touches `source_key`:
      // that value is the deduplication identity, built from the raw event date, and localizing it would make
      // the same obligation added from /en and from /ar two different rows — the §9 cross-language identity
      // trap, in a feature with no model call in it.
      rule: localizedRuleTitle(rule, locale) || rule.titleEn || rule.titleAr || "",
      event: formatIsoDay(eventDate, locale) || eventDate,
    }),
    caveatText,
  ]
    .filter(Boolean)
    .join(" ");
}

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

/**
 * The one CHECK refusal that is not the user's fault, and the only thing that can tell them apart is the
 * constraint's NAME.
 *
 * `JURISDICTIONS` gained "rak" unconditionally, so the seventh tab and the seventh option in the editor's
 * Select render on every deployment — including one where 00039 has not been pasted into the SQL editor yet.
 * The six-value CHECK 00031 B shipped then refuses the row with 23514, which maps to `errorInvalid`: "Something
 * in that rule is not valid. Check what you entered." There is no field to correct and no way to succeed. The
 * observed recovery, from 00039's own header, is that the lawyer re-files the rule under `federal` — whose
 * cassation route goes to the Federal Supreme Court, which does not hear Ras Al Khaimah appeals.
 *
 * So: when 23514 names the jurisdiction constraint, say that the DATABASE is behind rather than that the
 * input is wrong. `errorMigrationRequired` already exists and already says the right thing ("needs a database
 * update that has not been applied. Contact your administrator"), so this adds no string and no Arabic.
 *
 * ⚠️ MATCHING ON MESSAGE TEXT IS FRAGILE AND IS ONLY ALLOWED HERE BECAUSE IT CANNOT MAKE ANYTHING WORSE.
 * The CODE is the contract; this reads the English message Postgres composes ("... violates check constraint
 * \"court_rules_jurisdiction_check\""), which is not a stable interface. If PostgREST ever stops forwarding
 * it, or the constraint is renamed, the test simply stops matching and the message falls back to today's
 * `errorInvalid` — the behaviour this is an improvement on, never a regression. It is a NARROWING of a
 * generic message, not a new source of truth. The constraint name is the same in 00031 B and 00039, which is
 * what makes one test cover both the too-old database and any later widening.
 *
 * ⚠️ AND THIS IS WHERE IT STOPS — A DECISION, NOT AN UNFINISHED JOB. What stood here said the message was
 * "NOT the whole fix" and named the editor gating its Select on a health probe as the real one. That is
 * RETRACTED, and retracted in place rather than quietly deleted, because a standing "more is needed" that
 * nothing will ever act on or contradict is itself a claim no one observes — the failure this branch has
 * produced seven times in other costumes. Three reasons, the second of which is the decisive one.
 *
 * FIRST, THE PAGE CANNOT SEE THIS AT ALL. `court_rules_coverage_ok()` is the only thing that reads the
 * stored constraint definition, and 00041 ends with `REVOKE ALL … FROM PUBLIC, anon, authenticated` plus
 * `GRANT EXECUTE … TO service_role`. `/api/health` answers an anonymous caller with `{ ok }` alone; its
 * detailed body needs the `x-health-secret` header, which is EMBED_CORPUS_SECRET and must never reach a
 * browser. The page runs the ANON client under RLS. So gating is not a page change — it is a new
 * authenticated server route whose entire job is to relay one boolean, plus a fetch on every load of a page
 * that already issues four. The page's one precedent for reading schema state off an ordinary query,
 * `subjectAxis`, works only because 00040 adds a COLUMN and a column is visible in the row that comes back.
 * A CHECK constraint has no shape in a returned row. There is no read that answers this question.
 *
 * SECOND, HIDING THE OPTION MAKES THE DANGEROUS OUTCOME MORE LIKELY, NOT LESS. 00039's header records what
 * the lawyer actually does when Ras Al Khaimah is not on offer: re-files the rule under `federal`, whose
 * cassation route goes to the Federal Supreme Court, which does not hear Ras Al Khaimah appeals. A greyed
 * out option explains nothing and leaves substitution as the obvious next move; the sentence this function
 * produces is the thing that sends them to their administrator instead. The tab is not a candidate either,
 * for a plainer reason — it carries 21 built-in RAK rules that need no migration whatsoever. Reading is not
 * writing, and a database that cannot store a firm's RAK rule can still show a lawyer RAK's rules.
 *
 * THIRD, THE EXPOSURE IT WOULD BUY OFF IS NARROW AND ALREADY OBSERVED THREE WAYS. It is exactly a database
 * bootstrapped from the ORIGINAL six-value 00031 that carries this code and not 00039 — not a fresh one
 * (00031 B ships the seven values, and `court_rules_coverage_ok()` proves it by reading the stored
 * definition rather than trusting the file), and not the live one. Inside that window READS are untouched
 * (the corpus is code, not rows), CALCULATE is untouched (`court_rule_calcs.jurisdiction` is plain TEXT
 * with no CHECK, by 00031's own design) and Add-to-case is untouched (`case_deadlines` has no jurisdiction
 * column at all). The one thing that fails is authoring a FIRM rule under `rak` — and when it does, the
 * lawyer reads the migration message, the editor's `onError` beacons `create_rule`/`save_rule` through
 * `reportClientError` into the server's JSON-line log (and on to ERROR_WEBHOOK_URL where an operator has set
 * one — the log line exists either way), and `/api/health` reports `court_rules_coverage_00039: false`,
 * which `.every(Boolean)` carries into `migrationsComplete: false`.
 * A gate would be a fourth observer of a condition three already report, and the only one of the four that
 * can itself be wrong: a relay that errors or is slow must either hide a working court system (dishonest in
 * the direction of section two) or assume applied, which is today's behaviour with a network call in front.
 *
 * THE ACCEPTED COST, stated so it is not discovered later as a surprise: on such a database, a lawyer who
 * tries to author a RAK rule is stopped once, by a message that names the operator rather than the field.
 *
 * ⚠️ ONE IMPRECISION, NOT GLOSSED. This maps EVERY 23514 naming that constraint to "the database is behind",
 * including one raised by a direct API call storing an invented jurisdiction against a fully migrated
 * database — which would be told to contact its administrator about a value it made up itself. Unreachable
 * from the UI in either direction, which is why it is tolerable: before 00039 the only value the form can
 * send that this constraint refuses is `rak`, a true positive; after it, the form's seven values and the
 * constraint's seven values are the same set, so no false positive is reachable from the page at all.
 */
function isUnappliedJurisdictionCheck(
  err: { code?: string | null; message?: string } | null | undefined
): boolean {
  return err?.code === "23514" && (err.message ?? "").includes("court_rules_jurisdiction_check");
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
  // Ahead of the code table because this needs the MESSAGE, and `friendlyDbError`'s mapper only ever sees
  // the code. `t.has` guards the lookup for the same reason every other lookup in that function does: a
  // caller's namespace need not define every key a mapper can name.
  if (isUnappliedJurisdictionCheck(err) && t.has("errorMigrationRequired")) {
    return t("errorMigrationRequired");
  }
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

// ---------------------------------------------------------------------------------------------
// What this corpus covers, answered for the OTHER feature that asks
// ---------------------------------------------------------------------------------------------

/**
 * The §3 subject a §7 practice area maps onto, or `null` where this corpus has no subject for it at all.
 *
 * WHY THIS EXISTS, and it is the COVERAGE canon's own instruction: *diff every enum against every other enum
 * describing the same domain*. §7 sorts a case into eight practice areas; §3 files rules under five
 * subjects; and for four of the eight the honest answer is "nothing here". Until this map, that answer lived
 * only in `scopeNote` on /court-rules — a page the lawyer reading a criminal classification has no reason to
 * open. **A closed picker makes "we do not cover this" indistinguishable from "this does not apply to you",**
 * and the disclosure was on the wrong side of the product.
 *
 * `satisfies` rather than a bare annotation, so adding a ninth `CaseTypeCode` fails THIS FILE to compile
 * rather than silently defaulting the new area to "covered". The map is the enforcement point; the count
 * below is the measurement.
 */
export const CASE_TYPE_SUBJECT = {
  civil: "civil_commercial",
  commercial: "civil_commercial",
  family: "personal_status",
  criminal: "criminal",
  /** Dubai landlord-and-tenant only — see `courtRuleCoverageForCaseType`, which reports this as PARTIAL. */
  real_estate: "rental",
  labor: null,
  administrative: null,
  execution: null,
} satisfies Record<CaseTypeCode, Subject | null>;

/** What a §7 practice area can actually draw on here. */
export interface CaseTypeCoverage {
  /** `full` — rules exist and answer the area. `partial` — rules exist but answer only a slice of it.
   *  `none` — no subject, or a subject no built-in carries. */
  state: "full" | "partial" | "none";
  /** Where to point the /court-rules matter-type filter, when there is anywhere to point it. */
  subject: Subject | null;
  /** MEASURED from the corpus on every call, never asserted in a comment. */
  ruleCount: number;
}

/**
 * How much of this corpus speaks to a §7 practice area.
 *
 * COUNTED, NOT CLAIMED. `ruleCount` walks `BUILT_IN_RULES` through `subjectOf`, so the day criminal rules are
 * added this function starts reporting `full` for them and every caller's warning disappears on its own. A
 * hardcoded "criminal is empty" would have to be found and edited by whoever adds the first rule, and would
 * go on lying until they did — the same staleness `CORPUS_VERIFIED_AS_OF` exists to defeat.
 *
 * ⚠️ This is NOT the COVERAGE canon's forbidden move. Deriving the SET from your own rows makes a blind spot
 * permanent, because a query over what you loaded can never surface an absence. Here the set is DECLARED —
 * `CaseTypeCode` and `Subject` are both closed, and the map above is exhaustive by `satisfies` — and the
 * count only reveals which declared member is empty. The enum states the space; the corpus states the fill.
 *
 * `real_estate` is deliberately `partial` and not `full`: `rental` is Dubai landlord-and-tenant procedure,
 * which is a slice of real-estate practice rather than the whole of it. Reporting it `full` would be the
 * more comfortable lie, and exactly the kind this canon exists to stop.
 */
export function courtRuleCoverageForCaseType(code: CaseTypeCode): CaseTypeCoverage {
  const subject = CASE_TYPE_SUBJECT[code] as Subject | null;
  if (subject === null) return { state: "none", subject: null, ruleCount: 0 };
  const ruleCount = BUILT_IN_RULES.filter((r) => subjectOf(r) === subject).length;
  if (ruleCount === 0) return { state: "none", subject, ruleCount: 0 };
  return { state: code === "real_estate" ? "partial" : "full", subject, ruleCount };
}

// ---------------------------------------------------------------------------------------------
// Saying so when a title is showing the other language
// ---------------------------------------------------------------------------------------------

/**
 * Is the title this locale renders a FALLBACK to the other language?
 *
 * `localizedRuleTitle` falls back silently, and that is the right storage decision — 00031's CHECK requires
 * text in one language only, and baking the fallback into the column is what let a superseded English string
 * be rewritten from the Arabic box. But a silent fallback on screen leaves an /ar reader looking at an
 * English legal statement with nothing to say whether the firm never wrote an Arabic version or something
 * failed. `BidiText` fixes the DIRECTION of that string; it cannot say why it is there.
 *
 * Callers render one short line. The point is not decoration: this is a procedural statement a lawyer may
 * act on, and "there is no Arabic text for this rule" is a materially different thing to read than an
 * unexplained English sentence in an Arabic interface.
 */
export function ruleTitleIsFallback(
  rule: { titleEn?: string | null; titleAr?: string | null },
  locale: string
): boolean {
  return locale === "ar" ? !rule.titleAr && !!rule.titleEn : !rule.titleEn && !!rule.titleAr;
}

/**
 * The same question for a durable `case_deadlines` row — and it is answerable in ONE direction only.
 *
 * On /ar the row either has `title_ar` or it does not, so the fallback is visible in the data. On /en there
 * is nothing to detect: `title` is NOT NULL and always rendered, and a row written before 00044 holds
 * whatever language its attacher was using, with no column recording which. Claiming to detect that would be
 * a guess about a stored string's language, which is exactly what `BidiText`'s script-majority heuristic is
 * for and exactly what must not drive a factual caption.
 *
 * So this returns false on /en by construction, and the docstring is where that asymmetry is recorded rather
 * than a caller wondering later why the English side never shows the note.
 */
export function deadlineTitleIsFallback(
  row: { title: string; title_ar?: string | null },
  locale: string
): boolean {
  return locale === "ar" && !row.title_ar && !!row.title;
}
