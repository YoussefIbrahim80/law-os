/**
 * §5 client onboarding — the shared contract between the onboarding page, the templates page, and
 * migration 00025.
 *
 * Two things live here and nowhere else:
 *
 *  1. THE BUILT-IN CHECKLIST. The standard 12-step UAE client-onboarding checklist is defined in CODE,
 *     bilingually, rather than seeded into the database per tenant. A seed would cover the firms that exist
 *     the day the migration runs and silently miss every firm created afterwards, so a new firm would open
 *     the feature to an empty template picker. Defined here it is always available with zero configuration,
 *     and the `onboarding_templates` tables are purely additive on top of it (a firm that wants to change
 *     the standard list duplicates it into an editable template).
 *
 *  2. THE DERIVED VALUES. Progress and status come from the step rows, never from a stored percentage.
 *     The mock page stored `progress: 75` next to a 9-of-12 step list (= 75%) and `progress: 42` next to a
 *     5-of-12 list (= 41.7%), and the list card and the detail bar could disagree because they read
 *     different fields. Deriving in one place makes that disagreement unrepresentable — the same rule §6
 *     applied when it derived the risk LEVEL from the risk SCORE.
 *
 * The step title is firm-authored CONTENT, so it is bilingual by COLUMN (title / title_ar, mirroring
 * clients.name_en / name_ar), not by message file. A checklist created on /en must still read correctly to
 * an Arabic user: step text cannot be re-translated after the fact.
 */
import { friendlyDbError, type Translator } from "./db-error";
export type { Translator } from "./db-error";


// ---------------------------------------------------------------------------------------------
// The built-in checklist
// ---------------------------------------------------------------------------------------------

export interface BuiltInStep {
  titleEn: string;
  titleAr: string;
  /** Days after the onboarding's start date this step is due. Drives the instantiated due dates so a new
   *  checklist does not land with twelve empty date fields for the lawyer to fill in by hand. */
  dueOffsetDays: number;
}

/** Sentinel used in place of a template id when the built-in checklist is chosen. Not a UUID, so it can
 *  never collide with a real `onboarding_templates.id`. */
export const BUILT_IN_TEMPLATE_ID = "built-in";

/** The canonical (English) name stored in `onboarding.template_name` when a checklist is created from the
 *  built-in. Stored canonically and localized at render, per the project's store-English/display-localized
 *  rule — the same reason statuses and expense categories are stored in English. */
// Arabic terminology note: the rest of the app calls a client "موكل" (nav.clients, clients.*, cases.client,
// financials.client, portal, emailToCase). "عميل" is also correct Arabic but reads as a different record type
// when the sidebar says الموكلين and this page says العميل about the same row, so §5 follows the app.
export const BUILT_IN_TEMPLATE_NAME_EN = "Standard client onboarding";
export const BUILT_IN_TEMPLATE_NAME_AR = "التأهيل القياسي للموكلين";

/** The name given to a firm's editable COPY of the built-in checklist. Stored bilingually as data (not
 *  pulled from the message files) because it is content the firm now owns: taking the label from whichever
 *  locale happened to be open would leave the other language blank forever. The suffix keeps the copy
 *  distinguishable from the built-in in the picker, and the firm can rename it. */
export const BUILT_IN_COPY_NAME_EN = `${BUILT_IN_TEMPLATE_NAME_EN} (firm copy)`;
export const BUILT_IN_COPY_NAME_AR = `${BUILT_IN_TEMPLATE_NAME_AR} (نسخة المكتب)`;

/** The most steps one checklist may hold. Enforced by `create_onboarding_from_template` (00025 F) AND by
 *  the statement-level trigger 00029 A adds, so the incremental "Add step" path is bounded by the same
 *  number the create path is. Exported so the page can stop offering the button rather than letting the
 *  write fail. */
export const MAX_STEPS_PER_ONBOARDING = 100;

/** The 12 steps the mock page displayed, kept because they are a sensible UAE onboarding sequence, now with
 *  Arabic titles and real due offsets (taken from the staggered dates the mock faked: 18 May -> +0, 19 May
 *  -> +1, and so on). */
export const BUILT_IN_TEMPLATE_STEPS: readonly BuiltInStep[] = [
  // Every title is a masdar (verbal noun), matching the English source's uniform "<noun> <past participle>"
  // shape. A verb sentence here ("اكتمل فحص…") would read as an event that already happened, in a list of
  // pending actions.
  { titleEn: "Conflict check completed", titleAr: "فحص تضارب المصالح", dueOffsetDays: 0 },
  { titleEn: "Engagement letter sent", titleAr: "إرسال خطاب التكليف", dueOffsetDays: 0 },
  { titleEn: "Engagement letter signed", titleAr: "توقيع خطاب التكليف", dueOffsetDays: 1 },
  { titleEn: "Client ID verified (Emirates ID)", titleAr: "التحقق من هوية الموكل (الهوية الإماراتية)", dueOffsetDays: 1 },
  { titleEn: "Company documents collected", titleAr: "تجميع مستندات الشركة", dueOffsetDays: 2 },
  { titleEn: "Retainer payment received", titleAr: "استلام الدفعة المقدمة", dueOffsetDays: 2 },
  { titleEn: "Case file created", titleAr: "إنشاء ملف القضية", dueOffsetDays: 2 },
  { titleEn: "Team members assigned", titleAr: "تعيين أعضاء الفريق", dueOffsetDays: 3 },
  { titleEn: "Client portal access sent", titleAr: "إرسال بيانات الدخول إلى بوابة الموكل", dueOffsetDays: 3 },
  { titleEn: "Welcome package sent", titleAr: "إرسال حزمة الترحيب", dueOffsetDays: 4 },
  { titleEn: "Initial consultation scheduled", titleAr: "جدولة الاستشارة الأولى", dueOffsetDays: 5 },
  { titleEn: "Opening memo drafted", titleAr: "إعداد المذكرة الافتتاحية", dueOffsetDays: 7 },
] as const;

/** The built-in steps in the JSONB shape `create_onboarding_from_template(p_steps => …)` expects. */
export function builtInStepsPayload(): { title: string; title_ar: string; due_offset_days: number }[] {
  return BUILT_IN_TEMPLATE_STEPS.map((s) => ({
    title: s.titleEn,
    title_ar: s.titleAr,
    due_offset_days: s.dueOffsetDays,
  }));
}

// ---------------------------------------------------------------------------------------------
// Row types — mirroring exactly the columns the pages SELECT
// ---------------------------------------------------------------------------------------------

export type OnboardingStatus = "in_progress" | "completed";

export interface OnboardingRow {
  id: string;
  client_id: string | null;
  template_id: string | null;
  /** Immutable English snapshot of the template name at creation time, so deleting a template does not
   *  rewrite history (its id is SET NULL, this survives). */
  template_name: string | null;
  /** The Arabic half of the same snapshot — without it an Arabic reader falls back to English forever once
   *  the template row is gone. */
  template_name_ar: string | null;
  assigned_to: string | null;
  status: string;
  created_at: string;
  /** When the engagement actually began, which is not when the row was typed in. Step due dates are computed
   *  from this, so it is what "Started" must show. */
  start_date: string | null;
  completed_at: string | null;
}

/** One row per onboarding from the `onboarding_progress` view (00025 G.1). */
export interface OnboardingProgressRow {
  onboarding_id: string;
  total: number;
  done: number;
}

export interface OnboardingStepRow {
  id: string;
  onboarding_id: string;
  title: string;
  title_ar: string | null;
  sort_order: number;
  completed: boolean;
  completed_at: string | null;
  assigned_to: string | null;
  due_date: string | null;
  notes: string | null;
}

export interface OnboardingTemplateRow {
  id: string;
  name_en: string;
  name_ar: string | null;
  is_default: boolean;
  created_at: string;
}

export interface OnboardingTemplateStepRow {
  id: string;
  template_id: string;
  title_en: string;
  title_ar: string | null;
  sort_order: number;
  default_due_offset_days: number | null;
}

// ---------------------------------------------------------------------------------------------
// Derived values — computed from the step rows, never stored
// ---------------------------------------------------------------------------------------------

export interface OnboardingProgress {
  done: number;
  total: number;
  /** 0-100, rounded. 0 for an empty checklist: no steps means nothing has been done, not everything. */
  pct: number;
  complete: boolean;
}

/** The single source of truth for "how far along is this checklist". Both the list card and the detail bar
 *  call this, so they cannot disagree the way the mock's stored percentage disagreed with its own steps. */
export function computeProgress(steps: readonly { completed: boolean }[]): OnboardingProgress {
  const total = steps.length;
  const done = steps.reduce((n, s) => n + (s.completed ? 1 : 0), 0);
  return {
    done,
    total,
    pct: progressPct({ done, total }),
    // An empty checklist is NOT complete — "0 of 0 done" is something still to fill in, and calling it
    // finished would be a false green. This matches the DB trigger in 00025 E.2 exactly; if the two ever
    // disagree the page would contradict the status badge the database computed.
    complete: total > 0 && done === total,
  };
}

/** A step title in the reader's language, falling back to whichever language the firm actually authored.
 *  Mirrors `localizedName` for the title/title_ar column pair. */
export function localizedStepTitle(
  step: { title?: string | null; title_ar?: string | null },
  locale: string
): string {
  if (locale === "ar") return step.title_ar || step.title || "";
  return step.title || step.title_ar || "";
}

/** Same, for a TEMPLATE step, whose canonical column is `title_en` rather than `title`. */
export function localizedTemplateStepTitle(
  step: { title_en?: string | null; title_ar?: string | null },
  locale: string
): string {
  if (locale === "ar") return step.title_ar || step.title_en || "";
  return step.title_en || step.title_ar || "";
}

/** The next sort_order for a step appended to a list.
 *
 *  MAX + 1, never `list.length`: deriving a sequence from array length collides after a delete (remove the
 *  middle step of three and the next append reuses the last one's order). Returns 1 for an empty list. */
export function nextSortOrder(steps: readonly { sort_order: number }[]): number {
  return steps.reduce((max, s) => Math.max(max, Number.isFinite(s.sort_order) ? s.sort_order : 0), 0) + 1;
}

/** Percentage complete from a done/total pair, for a list card that already has the counts and does not
 *  need the whole step rows. Same rounding as computeProgress, in one place, so a card and a detail bar can
 *  never disagree by a percentage point. */
export function progressPct(p: { done: number; total: number }): number {
  return p.total === 0 ? 0 : Math.round((p.done / p.total) * 100);
}

/** Completion rate as a percentage of all checklists ever started, or null when the firm has none — a firm
 *  with no onboardings has no rate, and rendering 0% would assert that every checklist failed. */
export function completionRate(completed: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((completed / total) * 100);
}

// ---------------------------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------------------------

/**
 * SQLSTATEs raised by `create_onboarding_from_template` (00025 F). The CODE is the contract; the English
 * message that travels with it is for the server log, never for the user — a wording tweak in the migration
 * must not change what the lawyer reads, and an English string cannot be localized.
 *
 * PostgREST has no mapping for a custom SQLSTATE class, so these land on its catch-all HTTP 400, which is the
 * right shape anyway. supabase-js preserves `error.code` regardless, and the page keys off that. (PostgREST's
 * PT-prefixed codes could pin a specific status, but only by spending the code itself, which would cost the
 * ability to tell "client deleted" from "template deleted".) The UI validates existence before calling, so
 * every one of these is a genuine race rather than an expected path.
 */
export const ONBOARDING_ERROR_CODES = {
  templateNotFound: "OB001",
  clientNotFound: "OB002",
  noSteps: "OB003",
  tooManySteps: "OB004",
  assigneeNotFound: "OB005",
  /** swap_onboarding_step_order() refused: the two ids are not steps of the same checklist. Reachable
   *  only from stale rows (a step deleted in another tab), so the advice is "reload", not "retry". */
  notSiblings: "OB006",
  /** Only a firm admin may change which template is the default (00029 D). */
  adminOnly: "OB007",
} as const;

/** Map a Postgres error code to a translation key in the `onboarding` namespace. Returns null when the code
 *  is not one we have specific copy for, so the caller falls back to its generic message rather than
 *  inventing a reason.
 *
 *  Only codes that mean something SPECIFIC to onboarding belong here. The codes whose meaning is the same in
 *  every feature — the missing-schema family (42703 / PGRST204 / PGRST205 / 42883 / PGRST202), the missing
 *  GRANT or RLS denial (42501) and the retryable transaction failures (40P01 / 40001) — are deliberately
 *  ABSENT: they are shared knowledge about Postgres, and `sharedDbErrorKey` in db-error.ts is their single
 *  home. This file used to keep its own copy of that table, which is precisely how the same table in
 *  court-rules.ts came to be missing 42501 for months — a gap in one copy is invisible from the copy that
 *  has the arm, so the only safe number of copies is one.
 *
 *  Re-adding an arm here for a shared code would not merely duplicate it, it would OVERRIDE it, because
 *  `friendlyDbError` runs this mapper first and only falls through to the shared table on null. Do that only
 *  when onboarding genuinely means something different by the code than the rest of the app does — which is
 *  the case for 23505 below, and for nothing else so far. */
export function onboardingErrorKey(code: string | null | undefined): string | null {
  switch (code) {
    case ONBOARDING_ERROR_CODES.templateNotFound:
      return "errorTemplateNotFound";
    case ONBOARDING_ERROR_CODES.clientNotFound:
      return "errorClientNotFound";
    case ONBOARDING_ERROR_CODES.noSteps:
      return "errorNoSteps";
    case ONBOARDING_ERROR_CODES.tooManySteps:
      return "errorTooManySteps";
    case ONBOARDING_ERROR_CODES.assigneeNotFound:
      return "errorAssigneeNotFound";
    case ONBOARDING_ERROR_CODES.notSiblings:
      return "errorStale";
    case ONBOARDING_ERROR_CODES.adminOnly:
      return "errorAdminOnly";
    // The migration-required family, 42501 and the retryable transaction failures used to be listed here.
    // They now come from `sharedDbErrorKey`, which classifies them identically and, unlike this copy, also
    // covers 42501 — see the note above the function for why that is not a matter of taste. The deadlock
    // case is still genuinely reachable from onboarding (the step-tick path locks child-then-parent while a
    // checklist delete locks parent-then-child, so Postgres correctly aborts one side); it is the advice
    // that is shared, not the situation.
    //
    // The one-default-per-firm partial unique index, hit when two people set a default at the same instant.
    // The invariant held; the loser just needs to repeat the click.
    case "23505":
      return "errorConflict";
    default:
      return null;
  }
}

/**
 * Turn a Postgres/PostgREST error into copy a lawyer can act on.
 *
 * The onboarding-specific codes are mapped by `onboardingErrorKey`; the codes whose meaning is the same
 * everywhere come from `sharedDbErrorKey`. They used to be copied into both this file and court-rules.ts,
 * and the copy in court-rules.ts was missing 42501 — a gap that is invisible from the file that has it.
 */
export function friendlyError(
  err: { code?: string | null; message?: string } | null | undefined,
  t: Translator,
  fallbackKey: "errorSave" | "errorLoad" | "errorLoadSteps" = "errorSave"
): string {
  return friendlyDbError(err, t, onboardingErrorKey, fallbackKey);
}
