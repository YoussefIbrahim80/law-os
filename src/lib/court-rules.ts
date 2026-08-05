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
 *     unit and the jurisdiction as explicit inputs rather than assumptions.
 *
 *  2. THE JURISDICTION CONFIGURATION. Which days are non-working, and which public holidays are known for
 *     which years. Both are FACTS ABOUT THE WORLD that change, so they are data with a recorded coverage
 *     window — not a hardcoded array that silently stops being true (the mock's holiday list covered 2026
 *     only and skipped nothing at all from 2027 onward, without saying so).
 *
 *  3. THE ERROR CODES the 00031 constraints and triggers raise, mapped to translation keys.
 *
 * The verified rule corpus itself is in `./court-rules-catalogue`, kept separate only for length.
 */

import type { Jurisdiction, PeriodUnit, RuleCategory } from "./court-rules-catalogue";

export type { BuiltInRule, Jurisdiction, PeriodUnit, RuleCategory } from "./court-rules-catalogue";
export {
  BUILT_IN_RULES,
  JURISDICTIONS,
  RULE_CATEGORIES,
  builtInRuleKey,
  rulesForJurisdiction,
} from "./court-rules-catalogue";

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

/** Parse a `YYYY-MM-DD` calendar day into a UTC-midnight Date, or null if it is not one.
 *
 *  Rejects out-of-range component values rather than letting `Date.UTC` roll them over — "2026-02-31"
 *  would otherwise silently become 3 March, and a deadline computed from a date the user never entered is
 *  worse than one that refuses to compute. */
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
  return dt;
}

/** Format a UTC-midnight Date back to `YYYY-MM-DD`. */
export function toIsoDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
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
   * more counts "both normal working days in the DIFC and non-working days". The ADGM Court Procedure Rules
   * take the identical approach. Without it a 3-day DIFC period computed in plain calendar days can land on
   * a weekend and come out one or two days short of the real limit.
   */
  shortPeriodWorkingDaysMax: number;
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
 * That is now coherent rather than surprising, because Sharjah's courts LEFT the federal system: Emiri
 * Decrees of 31 October 2024 created a Sharjah Judicial Council and Department, and Sharjah Judicial
 * Authority Law No. 7 of 2025 regulates them. ⚠️ Before ~2025 those were federal courts, so a deadline
 * back-computed for an older Sharjah matter should not silently assume the three-day weekend.
 *
 * The short-period rule is a free-zone feature only — RDC 2.13/2.14 in the DIFC and the equivalent in the
 * ADGM Court Procedure Rules. Onshore, Art. 12 of Federal Decree-Law No. 42 of 2022 makes computation plain
 * calendar days with no short-period exception, so the threshold is 0 for the four onshore systems and the
 * working-day periods there are the ones the instrument itself expresses in working days.
 */
export const COURT_CALENDARS: Record<Jurisdiction, CourtCalendar> = {
  // Dubai Courts: Mon–Thu 08:00–15:00, Fri 08:00–11:30 (the court's own contact page).
  dubai: { weekend: [6, 0], shortPeriodWorkingDaysMax: 0, fixedLengthMonths: true, fridayIsHalfDay: true },
  // ADJD: Mon–Thu 08:00–14:30, Fri 08:00–11:30.
  abudhabi: { weekend: [6, 0], shortPeriodWorkingDaysMax: 0, fixedLengthMonths: true, fridayIsHalfDay: true },
  // DIFC Courts Registry: Mon–Fri 08:30–16:00 — Friday is a FULL working day here.
  difc: { weekend: [6, 0], shortPeriodWorkingDaysMax: 5, fixedLengthMonths: false, fridayIsHalfDay: false },
  // ADGM Courts Registry: Mon–Thu 08:30–17:00, Fri 08:30–13:00.
  adgm: { weekend: [6, 0], shortPeriodWorkingDaysMax: 5, fixedLengthMonths: false, fridayIsHalfDay: true },
  // Sharjah: four-day week, Mon–Thu 07:30–15:30. Friday is not a working day at all.
  sharjah: { weekend: [5, 6, 0], shortPeriodWorkingDaysMax: 0, fixedLengthMonths: true, fridayIsHalfDay: false },
  federal: { weekend: [6, 0], shortPeriodWorkingDaysMax: 0, fixedLengthMonths: true, fridayIsHalfDay: true },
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
  | "half_day";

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
 * Returns null only for an unparseable event date or a non-positive period — the caller validates first, so
 * this is a guard, not an expected path.
 */
export function computeDeadline(input: DeadlineInput): DeadlineResult | null {
  const start = parseIsoDay(input.eventDate);
  if (!start) return null;
  if (!Number.isFinite(input.value) || input.value <= 0) return null;

  const caveats: DeadlineCaveat[] = [];
  let raw: Date;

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
      break;
    }
    case "hours": {
      // A period in hours runs from the MOMENT of the event, and the form collects a date. Rounding up to
      // whole days is the safe direction for display (it never shows a later date than the true limit), but
      // the honest thing is to say so — a 48-hour injunction window is not "two days from midnight".
      raw = addDays(start, Math.ceil(input.value / 24));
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
      const shortMax = COURT_CALENDARS[input.jurisdiction].shortPeriodWorkingDaysMax;
      if (shortMax > 0 && input.value <= shortMax) {
        let cursor = start;
        let counted = 0;
        while (counted < input.value) {
          cursor = addDays(cursor, 1);
          if (isWorkingDay(cursor, input.jurisdiction)) counted++;
        }
        raw = cursor;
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

  // A Friday deadline in a jurisdiction with a Friday half-day expires hours earlier than the date implies.
  if (due.getUTCDay() === 5 && COURT_CALENDARS[input.jurisdiction].fridayIsHalfDay) caveats.push("half_day");

  if (!holidaysCoverRange(start, due)) caveats.push("holidays_unknown");

  return {
    dueDate: toIsoDay(due),
    rawDueDate: toIsoDay(raw),
    daysRemaining: daysUntil(toIsoDay(due)),
    caveats,
    holidaysComplete: !caveats.includes("holidays_unknown"),
  };
}

/**
 * Whole calendar days from today until `isoDay`. 0 means "due today", negative means overdue.
 *
 * "Today" is the user's LOCAL calendar day, then compared as a calendar day — never as an instant. The mock
 * did `Math.ceil((utcMidnight - Date.now()) / 86400000)`, which crosses zero at 04:00 Gulf time on the due
 * date and printed OVERDUE for the whole working day the filing was actually due.
 */
export function daysUntil(isoDay: string, now: Date = new Date()): number {
  const due = parseIsoDay(isoDay);
  if (!due) return 0;
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  return daysBetween(today, due);
}

/** Urgency band for a due date, so the badge colour, the icon and the wording all come from one decision.
 *  `overdue` is its own band rather than a negative `soon`: a passed deadline is a different thing to say,
 *  not a more urgent shade of the same thing. */
export type Urgency = "overdue" | "today" | "soon" | "near" | "later";

export function urgencyOf(daysRemaining: number): Urgency {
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
    default:
      return "text-green-900 bg-green-50 border-green-300 dark:text-green-200 dark:bg-green-950/50 dark:border-green-900";
  }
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
  titleEn: string;
  titleAr: string;
  citation: string;
  sourceUrl: string | null;
  period: RulePeriod | null;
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

/** A firm rule row as the page selects it. */
export interface CourtRuleRow {
  id: string;
  title: string;
  title_ar: string | null;
  description: string | null;
  description_ar: string | null;
  citation: string | null;
  source_url: string | null;
  jurisdiction: string;
  category: string;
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
 *  without it PostgREST applies its own `db-max-rows` and truncates SILENTLY — no error, no flag. */
export const FIRM_RULES_FETCH_LIMIT = 500;

/** Explicit bound on the calculation-history read. */
export const CALCS_FETCH_LIMIT = 50;

/** Explicit bound on the per-case deadlines read. */
export const CASE_DEADLINES_FETCH_LIMIT = 200;

// ---------------------------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------------------------

/**
 * SQLSTATEs raised by 00031's triggers. The CODE is the contract; the English message travelling with it is
 * for the server log, never the user — it cannot be localized, and a wording tweak in the migration must not
 * change what a lawyer reads.
 */
export const COURT_RULE_ERROR_CODES = {
  tooManyRules: "CR001",
  tooManyCalcs: "CR002",
  /** A calculation was inserted without naming the rule it came from (00032). Not reachable from the UI —
   *  the page always sends one of the two id columns — so this is a direct-API guard. */
  calcRuleMissing: "CR003",
} as const;

/** Map a Postgres/PostgREST error code to a key in the `courtRules` namespace. Returns null when there is no
 *  specific copy, so the caller falls back to its generic message rather than inventing a reason. */
export function courtRuleErrorKey(code: string | null | undefined): string | null {
  switch (code) {
    case COURT_RULE_ERROR_CODES.tooManyRules:
      return "errorTooManyRules";
    case COURT_RULE_ERROR_CODES.tooManyCalcs:
      return "errorTooManyCalcs";
    case COURT_RULE_ERROR_CODES.calcRuleMissing:
      return "errorInvalid";
    // A CHECK constraint refused the row. The page validates the same rules first, so reaching this means
    // either a race or a direct API call — "check what you entered" is the honest advice either way.
    case "23514":
      return "errorInvalid";
    // The duplicate guard on Add-to-Case (00031 D). Not a failure from the user's point of view: the
    // deadline they asked for is on the case. The caller reports success and says it was already there.
    case "23505":
      return "errorDuplicate";
    // The migration has not been applied: a missing column (42703 / PGRST204), table (PGRST205) or function
    // (42883 / PGRST202). A PERMANENT operator fault — telling the user to "try again shortly" sends them
    // into a retry loop over a schema that will never heal on its own (the §9 lesson).
    case "42703":
    case "PGRST204":
    case "PGRST205":
    case "42883":
    case "PGRST202":
      return "errorMigrationRequired";
    // Transient and genuinely retryable, which is the opposite advice to the case above.
    case "40P01":
    case "40001":
      return "errorRetry";
    default:
      return null;
  }
}

/** The minimum of next-intl's translator this module needs, typed structurally so it stays free of a
 *  React/next-intl import (the §5 pattern). */
export type Translator = {
  (key: string, values?: Record<string, string | number | Date>): string;
  has: (key: string) => boolean;
};

/** Turn a Postgres/PostgREST error into copy a lawyer can act on. `t.has` guards the lookup so a namespace
 *  missing a key renders the fallback rather than next-intl's raw key path. */
export function friendlyRuleError(
  err: { code?: string | null; message?: string } | null | undefined,
  t: Translator,
  fallbackKey: "errorSave" | "errorLoad" = "errorSave"
): string {
  const key = err ? courtRuleErrorKey(err.code) : null;
  if (key && t.has(key)) return t(key);
  if (t.has(fallbackKey)) return t(fallbackKey);
  return err?.message ?? "";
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
