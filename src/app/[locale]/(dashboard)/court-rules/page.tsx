"use client";

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  History,
  Info,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  Trash2,
  Undo2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  COURT_RULE_COLS,
  RULE_DEADLINE_REFS_FETCH_LIMIT,
  getCasesByIds,
  getCourtRuleCalcs,
  getDeadlinesFromRule,
  getFirmCourtRules,
  getIsFirmAdmin,
  getProfiles,
  localizedProfileName,
  searchCases,
  type AuthorProfile,
  type CaseListItem,
  type CourtRuleCalcListRow,
  type CourtRuleListRow,
  type RuleDeadlineRef,
} from "@/lib/supabase/queries";
import {
  BUILT_IN_RULES,
  CALCS_FETCH_LIMIT,
  CORPUS_VERIFIED_AS_OF,
  COURT_CALENDARS,
  DEADLINE_SOURCE_FEATURE,
  FIRM_RULES_FETCH_LIMIT,
  HOLIDAY_YEARS_COVERED,
  JURISDICTIONS,
  MAX_FIRM_RULES,
  RULE_CATEGORIES,
  SUBJECTS,
  caveatsForStoredCalc,
  computeDeadline,
  corpusIsStale,
  daysUntil,
  deadlineSourceKey,
  friendlyRuleError,
  isSafeSourceUrl,
  localizedRuleTitle,
  normalizeSourceUrl,
  subjectOf,
  urgencyClasses,
  urgencyOf,
  type DeadlineResult,
  type DisplayRule,
  type Translator,
  type Jurisdiction,
  type PeriodUnit,
  type RuleCategory,
  type Subject,
} from "@/lib/court-rules";
import { formatIsoDay, formatTimestamp, todayIsoDay } from "@/lib/format-date";
import { useAnnouncer } from "@/lib/ui/announcer";
import { reportClientError } from "@/lib/ui/report-error";
import { BidiText } from "@/components/shared/bidi-text";
import { ConfirmDialog, type ConfirmRequest } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * §3 court rules — the firm's procedural reference, and the calculator that turns a rule into a date on a
 * real matter.
 *
 * Three things about this page are deliberate and easy to undo by accident:
 *
 *  1. THE RULE LIST IS NOT GATED ON THE NETWORK. The verified corpus is a built-in (court-rules-catalogue),
 *     so the rules and the whole calculator work before a single row is read — and keep working if the read
 *     fails. A failed firm-rules load is therefore a NON-BLOCKING banner, not the page's error state:
 *     blanking a working reference database because one supplementary read failed would be strictly worse
 *     for the lawyer in front of it.
 *
 *  2. EVERY DATE COMES FROM computeDeadline. The mock did its own arithmetic inside this component and got
 *     four separate things wrong at once. There is no date maths in this file.
 *
 *  3. WHAT IS UNCERTAIN IS SHOWN. A citation that could not be verified against a primary source is
 *     labelled as such, a deadline computed across a year with no published holiday list says so, and an
 *     hours-based limit says it runs from the time of the event rather than from midnight. A legal
 *     reference that presents its weakest entries exactly like its strongest is the failure that matters
 *     here — a lawyer would rely on both equally.
 */

const FEATURE = "court_rules" as const;

/**
 * A rule as THIS PAGE needs it: `DisplayRule` plus the four facts that only a surface cares about.
 *
 * Declared here rather than in src/lib/court-rules.ts because none of it belongs to the shared contract.
 * `DisplayRule` is what the case Deadlines tab and the calculator agree on — the fields you need to render a
 * rule and compute a date from it. Everything added below exists to answer questions the LIST asks and
 * nothing else asks: who added this, has someone else edited it since I loaded the page, has my firm retired
 * it, and where else can I read the instrument. Pushing them into the shared type would oblige every other
 * consumer to carry four nulls it will never read.
 *
 *  · `updatedAt` is the concurrency token. Null for a built-in, because a built-in cannot change under you —
 *    it is code, and a corrected corpus arrives with a deploy, not with a colleague's save.
 *  · `createdAt` / `createdBy` are the authorship line on a firm card. `createdBy` is a profile ID; naming it
 *    is the page's job (see `authors`), and an id that resolves to nothing renders as "we could not read who",
 *    never as an invented name.
 *  · `extraSources` is the rest of the official sources for the entries whose citation rests on more than one
 *    instrument. Built-ins only — see the field's own docstring in the catalogue for why a firm rule has one
 *    URL column and will keep having one.
 *  · `suppression` is the firm's overlay retiring a built-in it has found to be wrong (00037). Present means
 *    retired; the row carries the reason, which is the whole point of the mechanism.
 */
type PageRule = DisplayRule & {
  updatedAt: string | null;
  createdAt: string | null;
  createdBy: string | null;
  extraSources: readonly { url: string; label: string }[];
  suppression: SuppressionRow | null;
};

/** One `court_rule_suppressions` row (00037), as this page selects it. */
interface SuppressionRow {
  id: string;
  builtin_rule_key: string;
  reason: string;
  created_by: string | null;
  created_at: string;
}

/**
 * "That column is not in the schema" — a real `undefined_column`, or PostgREST's schema-cache miss for one.
 *
 * The page needs its own copy of this predicate because the equivalent in src/lib/supabase/queries.ts is
 * module-private, and the two writes it guards here are WRITES, which that file does not own. It is used for
 * exactly one purpose: the three 00036 provenance columns on `case_deadlines` are added by a migration this
 * repository does not apply automatically, so a database that is one migration behind must still be able to
 * attach a deadline. Losing the provenance is a real loss; losing the deadline is a worse one.
 */
function isMissingColumn(err: { code?: string | null } | null | undefined): boolean {
  return err?.code === "42703" || err?.code === "PGRST204";
}

/**
 * Project one `court_rules` row into the shape the list renders.
 *
 * A FUNCTION rather than an inline `.map`, because there are now three call sites: the merged rule set below,
 * the editor's saved row spliced back into state, and the concurrency re-read that has to compute a deadline
 * from the version it just fetched rather than from the one on screen. Three copies of a projection is three
 * chances for one of them to forget a field — which for `period` would mean computing a date from a stale
 * time limit, the exact failure the re-read exists to prevent.
 */
function projectFirmRule(row: CourtRuleListRow): PageRule {
  return {
    key: row.id,
    rowId: row.id,
    jurisdiction: row.jurisdiction as Jurisdiction,
    category: row.category as RuleCategory,
    // A firm's own rule has no track. `RuleTrack` names divisions of the two free-zone courts and the Dubai
    // rental centre — a closed set of OFFICIAL divisions — so there is nothing here for a firm to pick, and
    // no column for it. Same reasoning as `extraSources` below: real cost, nobody has asked.
    track: null,
    // ⚠️ `subjectOf` is what makes a NULL column and an absent field mean the same thing. Every row written
    // before 00040 carries NULL, deliberately un-backfilled, so this is the common case rather than an edge
    // one — and reading it as "civil_commercial" HERE while the built-in path read it somewhere else is how
    // the same rule would land under two different filters on two different screens.
    subject: subjectOf({ subject: row.subject as Subject | null }),
    titleEn: row.title,
    titleAr: row.title_ar ?? "",
    citation: row.citation ?? "",
    sourceUrl: row.source_url,
    period:
      row.period_value != null && row.period_unit
        ? { value: row.period_value, unit: row.period_unit as PeriodUnit }
        : null,
    // A firm rule states a period or it does not; there is no column in which a firm could explain that its
    // rule states an uncountable one, and inventing a reason on their behalf would be worse than silence.
    notComputable: null,
    isOfficial: false,
    verification: "firm" as const,
    updatedAt: row.updated_at ?? null,
    createdAt: row.created_at ?? null,
    createdBy: row.created_by ?? null,
    // A firm rule has one `source_url` column and no second one. See `BuiltInRule.extraSources`.
    extraSources: [],
    // Only a built-in can be suppressed: a firm's own rule is deleted outright, which is why 00037's key-shape
    // CHECK refuses a UUID.
    suppression: null,
  };
}

/**
 * The one sentence that turns a back-reference count into something a lawyer can act on.
 *
 * Module-level and taking the translator, because TWO surfaces say it — the delete confirmation, whose body
 * is a plain string, and the impact panel, which is a component with its own `t`. Written out twice it would
 * be two places deciding that a NULL count is not a zero, and that is exactly the distinction a later edit
 * would flatten in one copy and not the other.
 *
 * Null when there is nothing to say: a rule with no deadlines behind it needs no warning, and a panel that
 * appears after every edit to report that it found nothing is one a firm learns to dismiss unread.
 */
function impactSentence(count: number | null, t: Translator): string | null {
  if (count === null) return t("impactOnDeadlinesUnknown");
  return count > 0 ? t("impactOnDeadlines", { count }) : null;
}

/**
 * What a re-read of a firm rule found. FOUR outcomes, and the fourth is the one that matters.
 *
 * `.eq("updated_at", …)` on a guarded UPDATE can tell you that your precondition failed. It cannot tell you
 * WHY, and the two reasons need opposite words: a colleague saved over you (review theirs, then save again)
 * and a colleague deleted the rule (there is nothing left to save). Shipping the precondition without the
 * re-read would swap one dishonest message for another — today a colleague's DELETE surfaces as "Could not
 * save. Try again.", advice that can never work.
 *
 * `unknown` is not folded into either. A re-read that failed proves nothing about the row, and the whole
 * point of the asymmetry below is that a durable write must refuse on it while a calculation must not.
 */
type RuleRevalidation =
  | { kind: "unchanged"; row: CourtRuleListRow | null }
  | { kind: "changed"; row: CourtRuleListRow }
  | { kind: "deleted" }
  | { kind: "unknown"; error: { code?: string; message?: string } };

export default function CourtRulesPage() {
  const t = useTranslations("courtRules");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const supabase = useMemo(() => createClient(), []);
  const { message: announcement, announce } = useAnnouncer();

  // ---- server state -------------------------------------------------------------------------
  /** null = not read yet. Distinguished from [] so the stat card can render "—" rather than a fabricated 0. */
  const [firmRules, setFirmRules] = useState<CourtRuleListRow[] | null>(null);
  const [firmTruncated, setFirmTruncated] = useState(false);
  /**
   * How many court_rules rows this tenant holds IN TOTAL — official ones included. A second number about the
   * same table, because the page makes two different claims about it and they are not the same quantity.
   *
   * The list above is filtered to `is_official = false` for a documented reason (see `getFirmCourtRules`):
   * a row created out of band must not render with the "Firm rule" badge and working Edit/Delete buttons.
   * Its length is therefore the right number for the "Your firm's rules" card — and the WRONG one for the
   * cap, because 00031 F's trigger carries no such predicate. It refuses the insert when the tenant's TOTAL
   * count would pass MAX_FIRM_RULES. A firm holding 480 authored rules beside 30 imported official ones is
   * at the cap; `atRuleCap` computed from the filtered length said it was not, so "Add rule" stayed enabled
   * and opened an editor whose save could only ever come back CR001 — precisely the dead end the flag exists
   * to prevent. Counting the same rows the trigger counts is what makes the affordance agree with the rule.
   *
   * null = we could not read it. The affordance then disengages rather than inventing either answer: the
   * database is the enforcement point, and a wrongly DISABLED "Add rule" would lock out a firm with room.
   */
  const [ruleRowCount, setRuleRowCount] = useState<number | null>(null);
  const [calcs, setCalcs] = useState<CourtRuleCalcListRow[]>([]);
  const [calcsLoaded, setCalcsLoaded] = useState(false);
  const [calcsTruncated, setCalcsTruncated] = useState(false);
  /** Whether the history read FAILED, as distinct from returning nothing. `calcsLoaded` says the read
   *  finished; this says how. Without it a failed read is indistinguishable from an empty history. */
  const [calcsFailed, setCalcsFailed] = useState(false);
  /**
   * Two reads, two flags. These were ONE piece of state ORed together, which meant a problem with the
   * history table alone — a missing grant on it, or PGRST205 while the schema cache catches up, both of
   * which `getCourtRuleCalcs` tolerates on purpose — blanked the "Your firm's rules" card to "—" while the
   * firm's rules were rendering perfectly well underneath it. Worse, `atRuleCap` was derived from that
   * count, so it silently disengaged and "Add rule" stayed enabled at the cap. (The cap has its own count
   * now — see `ruleRowCount` — so that second consequence no longer follows from this flag.)
   *
   * Both reads already return their own flag; the page just threw the distinction away.
   *
   * The split held only for the codes the two readers TOLERATE. Every other failure is a rejection, and the
   * loader joined the two reads with `Promise.all`, which surfaces the first rejection and discards the
   * other result — so a history read that threw took the firm's rules down with it and the whole split
   * lapsed on exactly the path it was written for. `fetchAll` settles the reads independently now; the
   * flags below are only half of keeping two surfaces apart.
   */
  const [rulesMigrationRequired, setRulesMigrationRequired] = useState(false);
  const [calcsMigrationRequired, setCalcsMigrationRequired] = useState(false);
  /**
   * 42501 — a missing GRANT or an RLS denial — kept apart from the migration flags above, because the two
   * send the reader (and whoever they escalate to) after entirely different things: one is a schema that has
   * not been applied, the other is a permission on a schema that has. Both are permanent for this user, so
   * neither is worded as a retry. `sharedDbErrorKey` has drawn this line for the write paths since it was
   * extracted; the reads used to fold 42501 into `migrationRequired` and lose it.
   */
  const [rulesNotPermitted, setRulesNotPermitted] = useState(false);
  const [calcsNotPermitted, setCalcsNotPermitted] = useState(false);
  const [loading, setLoading] = useState(true);
  /** Non-blocking — see (1) in the header comment. */
  const [loadError, setLoadError] = useState<string | null>(null);
  /** A failed WRITE, in its own channel so it can never blank a healthy list (the §5 three-channel rule). */
  const [actionError, setActionError] = useState<string | null>(null);
  /**
   * A write that SUCCEEDED, and what the reader can do to check it.
   *
   * The sighted user and the screen-reader user were told different things about the same event: `announce`
   * spoke every outcome into the live region and the screen showed nothing at all, so a lawyer who attached a
   * deadline saw the dialog close and had no confirmation anywhere that a row had been written. This is fed
   * from the SAME `onDone` call the announcement is made from — one call site, so the two can neither drift
   * nor disagree — and it is not auto-dismissed: a confirmation that removes itself on a timer is one a
   * reader who looked away has no way to get back.
   */
  const [actionNotice, setActionNotice] = useState<{
    message: string;
    /** Where to go and see the thing that was written, when there is such a place. */
    verify?: { href: string; label: string };
  } | null>(null);
  /**
   * The suppressions (00037) this firm holds, keyed by catalogue key — or null when the question could not be
   * asked at all, which is the normal state until the migration is applied.
   *
   * Null is NOT an empty map. An empty map is a firm that has retired nothing; null is a page that cannot
   * tell, and the difference decides whether the suppress affordance is offered. Offering it against a table
   * that does not exist would produce a button whose only possible outcome is an error.
   */
  const [suppressions, setSuppressions] = useState<Map<string, SuppressionRow> | null>(null);
  /**
   * Colleagues' names, for the authorship lines. Empty map = the read failed or returned nothing; an id with
   * no entry renders as "could not be read", never as a name this page made up. See `localizedProfileName`,
   * which refuses to invent the placeholder for the same reason.
   */
  const [authors, setAuthors] = useState<Map<string, AuthorProfile>>(new Map());
  /** Admin-only per 00037, and `null` means we could not tell — in which case the control is SHOWN and the
   *  database refuses it, because hiding it on an unread role silently strips a real admin of a permission
   *  they have (the §5 rule, verbatim). */
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  /**
   * Whether the built-in corpus has gone past its verification window.
   *
   * Held in STATE and set from an effect, default false, rather than computed during render. `corpusIsStale`
   * reads the clock, and this page is a client component that Next renders on the server first — so a build
   * serving either side of the threshold would produce one answer in the server HTML and the other in the
   * browser, which React reports as a hydration mismatch and repaints. Defaulting to the reassuring value and
   * escalating after mount is the safe direction of that trade: the amber line appears a frame late rather
   * than the page flickering.
   */
  const [corpusStale, setCorpusStale] = useState(false);

  // ---- view state ---------------------------------------------------------------------------
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>("dubai");
  /**
   * The subject filter, and it is a FILTER rather than a second row of tabs on purpose.
   *
   * Tabs are spent on the court system, which is the first question a lawyer answers and the one the whole
   * corpus is organised around. A second tab strip would read as a second navigation of equal weight and
   * would multiply out — seven court systems times four subjects is twenty-eight states to reason about,
   * most of them empty.
   *
   * "all" is the default and is NOT one of the SUBJECTS values, deliberately: an unfiltered view is the
   * absence of a choice, not a fifth kind of matter. Keeping it outside the enum is what stops it leaking
   * into a rule's own `subject` field, where it would mean nothing.
   */
  const [subjectFilter, setSubjectFilter] = useState<Subject | "all">("all");
  const [query, setQuery] = useState("");
  /**
   * The query the LIST filters on, deferred from the one the box shows.
   *
   * The merged set is up to 546 rules (46 built-in plus a 500-rule cap), each keystroke re-runs the partition
   * and re-renders every card in the active tab, and the input is the one control on this page where a
   * dropped frame is felt directly. `useDeferredValue` lets the character land immediately and the list catch
   * up, instead of the two being one synchronous unit of work.
   */
  const deferredQuery = useDeferredValue(query);

  // ---- calculator ---------------------------------------------------------------------------
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [eventDate, setEventDate] = useState("");
  /** Tagged with the rule and date it belongs to, so a stale result can never render under a new selection
   *  (the §5 "tag an async result with its identity" rule, applied to a synchronous one for the same
   *  reason: the readout must not outlive the inputs that produced it). */
  const [result, setResult] = useState<{
    key: string;
    eventDate: string;
    value: DeadlineResult;
    /** True when the rule could not be re-read before computing, so we cannot say the period this date came
     *  from is the current one. Rendered as a caveat beside the others rather than as an error — see
     *  `handleCalculate`. */
    unconfirmed: boolean;
  } | null>(null);
  /**
   * The message shown when the RESULT was computed but its history row could not be written — null when
   * there is nothing to say.
   *
   * This was a boolean rendering one fixed string, and it was the only write on the page that skipped
   * `friendlyRuleError`. Every distinct cause therefore collapsed into "This result was calculated but could
   * not be saved to your history." — wording that reads as a transient glitch. A firm at the history cap got
   * that, forever, while the copy that would have explained it sat in both locales with no reachable call
   * site. Holding the mapped message instead makes every arm of `courtRuleErrorKey` reachable from here.
   */
  const [saveFailed, setSaveFailed] = useState<string | null>(null);
  const [calculating, setCalculating] = useState(false);

  // ---- dialogs ------------------------------------------------------------------------------
  /** The rule being attached, and OPTIONALLY the case and event date to start from — set when the attach was
   *  opened from the impact panel, i.e. as the repair of a deadline computed from a superseded version. */
  const [attachFor, setAttachFor] = useState<{
    rule: PageRule;
    initialCase: CaseListItem | null;
    initialEventDate: string | null;
  } | null>(null);
  const [editing, setEditing] = useState<{ mode: "create" | "edit"; rule: PageRule | null } | null>(null);
  const [suppressFor, setSuppressFor] = useState<PageRule | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  /**
   * What a correction has already put on real matters.
   *
   * A court rule is not the end of its own story: attaching it wrote a `case_deadlines` row whose date was
   * computed ONCE, and correcting the period afterwards moves nothing that is already on a matter. So the
   * firm is told, at the moment of the correction, which matters are still carrying the old answer — with a
   * route to each one that re-attaches the rule and lets the EXISTING 23505 repair rewrite the date. No
   * second UPDATE path to `case_deadlines` is opened here: two writers of one column is how the repair and
   * the insert come to disagree about what a deadline row should contain.
   */
  const [impact, setImpact] = useState<{
    rule: PageRule;
    /** Whether the rule still EXISTS. After a correction each affected matter gets a re-attach that runs the
     *  repair; after a delete there is nothing to re-attach, so the same matters become plain links. */
    mode: "corrected" | "deleted";
    /** Null means the count could not be READ. A count that failed is not a count of zero, and on this
     *  screen the difference is between "nothing is affected" and "we did not look". */
    count: number | null;
    truncated: boolean;
    rows: RuleDeadlineRef[];
    cases: Map<string, CaseListItem>;
  } | null>(null);

  const listHeadingRef = useRef<HTMLHeadingElement>(null);
  /** The banner stack, scrolled into view when it gains something to say. Never focused — see the effect. */
  const noticeRef = useRef<HTMLDivElement>(null);
  /** The calculator column, so selecting a rule produces a visible response below `lg`, where it renders
   *  AFTER the entire rule list. */
  const calculatorRef = useRef<HTMLDivElement>(null);

  // -------------------------------------------------------------------------------------------
  // Load — fetch reads, apply writes, and never the two in one function.
  //
  // React 19's react-hooks/set-state-in-effect flags ANY call in an effect body to a function that writes
  // state, and the rule is not flow-sensitive, so a parameter guard does not satisfy it. Splitting the load
  // into fetch (reads, no setState) and apply (setState, no reads) makes the mount effect's body perform no
  // state update at all, while the imperative reload composes the same two halves.
  // -------------------------------------------------------------------------------------------
  /**
   * The tenant's TOTAL court_rules count — the quantity 00031 F's cap trigger measures. See `ruleRowCount`.
   *
   * A HEAD request, so no row ever crosses the wire, and the select list names `id` and nothing else on
   * purpose: every other column this feature reads is added or renamed by 00031, and naming one of those
   * would make this count fail with 42703 on the un-migrated database the list read is written to survive.
   */
  const countAllRules = useCallback(async () => {
    const { count, error } = await supabase
      .from("court_rules")
      .select("id", { count: "exact", head: true });
    if (error) throw error;
    return count ?? null;
  }, [supabase]);

  /**
   * This firm's suppressions of built-in rules (00037).
   *
   * TOLERANT to the point of silence, and deliberately so: 00037 is a migration this repository does not
   * apply for you, so on every database that is behind it this read fails with PGRST205 and the correct
   * product behaviour is that nothing about the page changes. There is no banner for it. A firm that has
   * never suppressed a rule and a firm whose database lacks the table see the same screen — the rules — and
   * the only difference is that the second is not offered a control whose sole possible outcome is an error.
   *
   * 42501 is folded in here rather than reported separately, unlike the two reads above. The distinction
   * those draw exists because the firm's OWN ROWS are missing from a list that claims to show them, and the
   * remedies differ; here there is no list making a claim, so a permission fault and an absent table produce
   * the same honest UI. Returning null (rather than an empty map) is what carries "not asked".
   */
  const fetchSuppressions = useCallback(async (): Promise<Map<string, SuppressionRow> | null> => {
    const { data, error } = await supabase
      .from("court_rule_suppressions")
      .select("id, builtin_rule_key, reason, created_by, created_at");
    if (error) return null;
    const rows = (data ?? []) as SuppressionRow[];
    return new Map(rows.map((r) => [r.builtin_rule_key, r]));
  }, [supabase]);

  /**
   * FIVE reads, settled INDEPENDENTLY.
   *
   * This was `Promise.all`, which rejects as soon as any one of its inputs does and drops the results that
   * had already arrived. A rejection from the history read — anything outside the codes `getCourtRuleCalcs`
   * tolerates: a dropped connection, a statement timeout, a 5xx, an expired JWT — therefore threw away firm
   * rules that had loaded perfectly well, and one failed supplementary read blanked the firm's own rules
   * from every tab and its count to "—". `allSettled` returns one outcome per read, so each failure can only
   * disable the surface that depends on it.
   */
  const fetchAll = useCallback(
    async () =>
      Promise.allSettled([
        getFirmCourtRules(supabase, FIRM_RULES_FETCH_LIMIT),
        countAllRules(),
        getCourtRuleCalcs(supabase, CALCS_FETCH_LIMIT),
        // The two additions settle beside the others rather than in their own effect, so a reload — the
        // refresh button, the return-to-tab check — brings every one of them forward together. A suppression
        // a colleague added while the tab was hidden is exactly as stale as a period they corrected.
        fetchSuppressions(),
        getProfiles(supabase),
      ]),
    [supabase, countAllRules, fetchSuppressions]
  );

  const applyAll = useCallback(
    ([rules, ruleCount, history, suppressed, profiles]: Awaited<ReturnType<typeof fetchAll>>) => {
      // ---- the firm's own rules. `loadError` is worded about THESE, so only these may set it. ----
      if (rules.status === "fulfilled") {
        setFirmRules(rules.value.rows);
        setFirmTruncated(rules.value.truncated);
        setRulesMigrationRequired(rules.value.migrationRequired);
        setRulesNotPermitted(rules.value.notPermitted);
        // Cleared on SUCCESS, not in a prologue: the mount path has no prologue, so without this a failed
        // first load would keep its banner over rows that have since loaded fine.
        setLoadError(null);
      } else {
        const err = rules.reason as { code?: string; message?: string };
        setLoadError(friendlyRuleError(err, t, "errorLoad"));
        // BOTH the mount path and the retry path report. The mount read is the one most likely to fail and
        // least likely to be retried — the omission fixed in d66e7c7 on the §5 page.
        reportClientError(FEATURE, "load", err);
      }

      // ---- the cap counter ----
      if (ruleCount.status === "fulfilled") {
        setRuleRowCount(ruleCount.value);
      } else {
        // No banner: the only thing this number drives is one button's disabled state, and there is nothing
        // honest to tell a lawyer about a count they never see. Unknown leaves "Add rule" enabled and the
        // trigger refuses with CR001, which `friendlyRuleError` already renders as the cap message — the
        // same outcome as before this count existed, rather than a new way to be locked out.
        setRuleRowCount(null);
        reportClientError(FEATURE, "load", ruleCount.reason as { code?: string; message?: string });
      }

      // ---- calculation history ----
      if (history.status === "fulfilled") {
        setCalcs(history.value.rows);
        setCalcsTruncated(history.value.truncated);
        setCalcsMigrationRequired(history.value.migrationRequired);
        setCalcsNotPermitted(history.value.notPermitted);
        setCalcsFailed(false);
      } else {
        setCalcsFailed(true);
        reportClientError(FEATURE, "load", history.reason as { code?: string; message?: string });
      }

      // ---- suppressions ----
      // `fetchSuppressions` resolves with null rather than rejecting on the faults it tolerates, so a
      // rejection here is something else entirely and is treated the same way: not asked.
      setSuppressions(suppressed.status === "fulfilled" ? suppressed.value : null);

      // ---- who is who ----
      // Swallowed on failure, and NOT reported: an unresolvable author renders as "could not be read", which
      // is already the honest sentence, and a firm whose profiles read is refused would otherwise send a
      // beacon on every load of a page that is working. The two lists above are the ones whose absence is a
      // fact about the firm's data; a missing NAME is a fact about a label.
      setAuthors(
        profiles.status === "fulfilled"
          ? new Map(profiles.value.map((p) => [p.id, p as AuthorProfile]))
          : new Map()
      );
      // The history card has to be told the read is OVER, not just how it went, and that is true down BOTH
      // branches — which is why it sits outside them. It lived in the success applier alone, so a rejection
      // left the card rendering "Loading…" inside a role="status" live region, permanently: a screen-reader
      // user was told the panel was still loading forever, and a sighted user was never told the history
      // read had failed at all, because the only banner on screen is worded about firm rules.
      setCalcsLoaded(true);
      setLoading(false);
    },
    [t]
  );

  /**
   * The whole fetch STEP failed, as opposed to one read inside it.
   *
   * `allSettled` absorbs each read's rejection, so reaching this needs something outside them to throw and
   * it should not happen. It stays because the alternative to a catch that never fires is a page pinned on
   * "Loading…" with an unhandled rejection in the console the first time one does — and because every
   * surface is genuinely unknown here, which is the one case where failing all of them at once is correct.
   */
  const applyLoadError = useCallback(
    (e: unknown) => {
      const err = e as { code?: string; message?: string };
      setLoadError(friendlyRuleError(err, t, "errorLoad"));
      setRuleRowCount(null);
      setCalcsLoaded(true);
      setCalcsFailed(true);
      // Not asked, so not claimed — the same reason `fetchSuppressions` answers with null.
      setSuppressions(null);
      setLoading(false);
      reportClientError(FEATURE, "load", err);
    },
    [t]
  );

  useEffect(() => {
    let cancelled = false;
    fetchAll()
      .then((d) => {
        if (!cancelled) applyAll(d);
      })
      .catch((e) => {
        if (!cancelled) applyLoadError(e);
      });
    // Who am I? Read separately and swallowed separately, exactly as the §5 templates page does it: failing
    // to resolve the role must degrade one affordance, never the rule list. `null` keeps the control visible
    // and lets 00037's admin guard refuse the write, because that is where the rule is actually enforced.
    getIsFirmAdmin(supabase)
      .then((v) => {
        if (!cancelled) setIsAdmin(v);
      })
      .catch(() => {
        if (!cancelled) setIsAdmin(null);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchAll, applyAll, applyLoadError, supabase]);

  /**
   * The corpus freshness verdict, computed after mount for the hydration reason on `corpusStale`.
   *
   * Recomputed on nothing else. The window is 180 days wide; a tab left open across the day it closes is not
   * a case worth a timer, and a timer that fires once a day in every open tab is a cost paid by everyone for
   * a state almost nobody will be sitting in when it flips.
   *
   * Applied through a resolved promise rather than called straight in the effect body, for the same reason
   * the loader above is split into fetch and apply: `react-hooks/set-state-in-effect` flags any state write
   * reachable from an effect body and is not flow-sensitive, so the write has to happen in a callback. It is
   * a synchronous computation wearing the asynchronous shape the rule requires, and the `cancelled` guard is
   * not decoration — the microtask can land after an unmount.
   */
  useEffect(() => {
    let cancelled = false;
    Promise.resolve(corpusIsStale()).then((v) => {
      if (!cancelled) setCorpusStale(v);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      applyAll(await fetchAll());
    } catch (e) {
      applyLoadError(e);
    }
  }, [fetchAll, applyAll, applyLoadError]);

  /**
   * SHRINK THE WINDOW. Re-read the firm's rules when the tab comes back after a while away.
   *
   * The page read `court_rules` once, on mount, and never again — so on a shared 500-rule catalogue the
   * snapshot a lawyer calculates from could be a whole working day old, and nothing on screen would say so.
   * The guarded write below is what makes a stale save IMPOSSIBLE; this is what makes it RARE, which is the
   * other half of the job: a precondition that fires constantly is a feature nobody can use.
   *
   * Thirty seconds, because the cost of being wrong is asymmetric. Refreshing after a glance at another tab
   * is a wasted round trip; not refreshing after an hour at lunch is a calculation from yesterday's period.
   *
   * SKIPPED WHILE A DIALOG IS OPEN, and that exclusion is the important line here. Splicing fresh rows into
   * state under an open editor would swap the record the form is editing — or under the attach dialog, the
   * rule whose date is on screen — without the user having asked for anything. Both dialogs do their own
   * re-read at the moment it matters, which is a targeted question about one row rather than a list-wide
   * replacement, so nothing is lost by staying out of their way.
   */
  useEffect(() => {
    // `document` does not exist during the server render; this whole effect is browser-only by construction,
    // but the guard states it rather than relying on effects never running there.
    if (typeof document === "undefined") return;
    let hiddenSince: number | null = document.visibilityState === "hidden" ? Date.now() : null;
    const HIDDEN_MS_BEFORE_REFRESH = 30_000;

    const refreshIfStale = () => {
      // A dialog owns the screen: leave it alone. See above.
      if (editing || attachFor || suppressFor) return;
      if (hiddenSince === null || Date.now() - hiddenSince < HIDDEN_MS_BEFORE_REFRESH) return;
      hiddenSince = null;
      void reload();
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        // Only the FIRST hide starts the clock. A tab hidden, briefly shown by the OS, and hidden again must
        // not have its stopwatch reset by the intermediate event.
        hiddenSince ??= Date.now();
        return;
      }
      refreshIfStale();
    };
    // `focus` as well as `visibilitychange`, because a browser window can be behind another window without
    // the document ever being "hidden" — on that path the visibility event never fires and only focus does.
    const onFocus = () => {
      hiddenSince ??= Date.now();
      refreshIfStale();
    };
    const onBlur = () => {
      hiddenSince ??= Date.now();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
    };
  }, [reload, editing, attachFor, suppressFor]);

  /**
   * Re-read ONE firm rule and say what has happened to it since the caller last saw it.
   *
   * The heart of the concurrency work, and the reason it is a shared helper rather than three inline reads:
   * the three callers need the same four answers and must give them DIFFERENT weight, which is only visible
   * as a decision if the question is asked in one place.
   *
   * A built-in short-circuits to `unchanged` with no round trip. Its content lives in the deployed bundle, so
   * there is nothing a colleague could have done to it while this tab was open, and paying a request per
   * calculation to establish that would be a cost with no possible finding.
   */
  const revalidateRule = useCallback(
    async (rule: PageRule): Promise<RuleRevalidation> => {
      if (!rule.rowId) return { kind: "unchanged", row: null };
      const { data, error } = await supabase
        .from("court_rules")
        .select(COURT_RULE_COLS)
        .eq("id", rule.rowId)
        // `maybeSingle`, not `single`: a deleted row is an ANSWER here, not an error, and routing it through
        // PGRST116 would put "the rule is gone" and "the read failed" back into one branch — which is the
        // whole distinction this function exists to draw.
        .maybeSingle();
      if (error) return { kind: "unknown", error };
      if (!data) return { kind: "deleted" };
      const row = data as CourtRuleListRow;
      // Compared as values, including null-to-null. `updated_at` is written by 00002 §5's BEFORE UPDATE
      // trigger and never by this app, so it moves if and only if somebody saved.
      return (row.updated_at ?? null) !== rule.updatedAt
        ? { kind: "changed", row }
        : { kind: "unchanged", row };
    },
    [supabase]
  );

  /** Put a freshly-read row back into the list. One writer for "the server's version wins", used by every
   *  path that learns of a change: the editor, the calculator's re-read and the attach dialog's. */
  const spliceFirmRule = useCallback((row: CourtRuleListRow) => {
    setFirmRules((prev) => (prev ?? []).map((r) => (r.id === row.id ? row : r)));
  }, []);

  /** Drop a rule a colleague has deleted. Deliberately does NOT touch `ruleRowCount`: the cap counts rows
   *  this tab has not seen either, and decrementing it for someone else's delete would make the affordance
   *  disagree with the trigger in the other direction. The next reload settles it. */
  const dropFirmRule = useCallback((rowId: string) => {
    setFirmRules((prev) => (prev ?? []).filter((r) => r.id !== rowId));
  }, []);

  // -------------------------------------------------------------------------------------------
  // The merged rule set: the verified built-in corpus plus whatever the firm has added.
  // -------------------------------------------------------------------------------------------
  const allRules: PageRule[] = useMemo(() => {
    const builtIn: PageRule[] = BUILT_IN_RULES.map((r) => ({
      key: r.key,
      rowId: null,
      jurisdiction: r.jurisdiction,
      category: r.category,
      track: r.track ?? null,
      // Through `subjectOf` rather than `r.subject ?? "civil_commercial"` inline, so the built-in path and
      // the firm-row path below apply the SAME default from the same function — the §5 canon about one rule
      // needing one enforcement point, applied to a default.
      subject: subjectOf(r),
      titleEn: r.titleEn,
      titleAr: r.titleAr,
      citation: r.citation,
      sourceUrl: r.sourceUrl,
      period: r.period,
      notComputable: r.notComputable ?? null,
      isOfficial: true,
      verification: r.verification,
      // A built-in cannot be edited or authored, so it has no concurrency token and no author. Stating that
      // as null rather than leaving the field off is what lets every renderer below read one shape.
      updatedAt: null,
      createdAt: null,
      createdBy: null,
      extraSources: r.extraSources ?? [],
      // `suppressions` null (the table is not there, or not readable) means NOT SUPPRESSED as far as the UI
      // is concerned. That is the correct default in both directions: a firm with no answer sees the corpus
      // it has always seen, and no rule is muted on the strength of a question nobody could ask.
      suppression: suppressions?.get(r.key) ?? null,
    }));
    const firm: PageRule[] = (firmRules ?? []).map(projectFirmRule);
    return [...builtIn, ...firm];
  }, [firmRules, suppressions]);

  /** The query normalised ONCE per keystroke rather than once per rule. `trim()`/`toLowerCase()` inside the
   *  predicate ran ~1,100 times per keystroke at the cap, across two full passes of the merged set.
   *
   *  Built from the DEFERRED query: the filtering is the expensive half and the typing is the half that must
   *  stay responsive. */
  const normalizedQuery = useMemo(() => {
    const raw = deferredQuery.trim();
    return raw ? { raw, lower: raw.toLowerCase() } : null;
  }, [deferredQuery]);

  const matchesQuery = useCallback(
    (r: PageRule) => {
      if (!normalizedQuery) return true;
      const { raw, lower } = normalizedQuery;
      // Both languages are searched whatever the page locale: a firm working in Arabic still cites
      // instruments by their English names, and vice versa. The Arabic side is matched without case-folding
      // because Arabic has no case, and toLowerCase() on it is a no-op that only costs an allocation.
      return (
        r.titleEn.toLowerCase().includes(lower) ||
        r.titleAr.includes(raw) ||
        r.citation.toLowerCase().includes(lower)
      );
    },
    [normalizedQuery]
  );

  /**
   * ONE pass, partitioned: the rules matching the search in the active jurisdiction, and a count of those
   * matching it elsewhere. These were two independent `filter` calls over the same array computing
   * complementary halves of the same partition.
   */
  const { visible, elsewhere } = useMemo(() => {
    const inTab: PageRule[] = [];
    let other = 0;
    for (const r of allRules) {
      if (!matchesQuery(r)) continue;
      // The subject filter narrows the TAB, not the search. `elsewhere` answers "your search also matched in
      // another court system", and a rule excluded by the subject control is one the reader has deliberately
      // set aside rather than one they might want to go and find — counting it would send them tab-hunting
      // for something they just filtered out.
      if (subjectFilter !== "all" && r.subject !== subjectFilter) continue;
      if (r.jurisdiction === jurisdiction) inTab.push(r);
      else other++;
    }
    // With no query every rule "matches", so a count of the other jurisdictions' rules would be a number
    // about nothing — the notice it feeds only makes sense as "your SEARCH also matched elsewhere".
    return { visible: inTab, elsewhere: normalizedQuery ? other : 0 };
  }, [allRules, jurisdiction, matchesQuery, normalizedQuery, subjectFilter]);

  // `elsewhere` above is how many rules the current search matches in the OTHER jurisdictions. The tabs
  // scope the search, so without it a lawyer searching "cassation" on the DIFC tab is told "no rules found"
  // while matches sit one tab away — the §5 lesson about a search reporting no match with no caveat, in a
  // different costume.

  const selectedRule = useMemo(
    () => allRules.find((r) => r.key === selectedKey) ?? null,
    [allRules, selectedKey]
  );

  // -------------------------------------------------------------------------------------------
  // Calculate — compute, show, then record.
  // -------------------------------------------------------------------------------------------
  // Declared BEFORE `handleCalculate` because that handler now calls it (a rule deleted underneath the
  // calculator has nothing left to compute from). A `const` referenced from a dependency array it is
  // declared after is a temporal-dead-zone throw during render, not a lint warning.
  const clearCalculator = useCallback(() => {
    setSelectedKey(null);
    setEventDate("");
    setResult(null);
    setSaveFailed(null);
  }, []);

  const handleCalculate = useCallback(async () => {
    if (!selectedRule?.period || !eventDate || calculating) return;
    setCalculating(true);
    setActionError(null);
    setSaveFailed(null);

    /**
     * CHECK THE RULE FIRST — but do not let the check stand between the lawyer and an answer.
     *
     * This is the softer half of the asymmetry the attach dialog states in full. A calculation is a READING:
     * it puts a date on the screen, and the lawyer decides what to do with it. So a rule that has changed is
     * recomputed from the current version (showing a date from a period we know to be superseded would be
     * the whole defect), a rule that has been deleted stops the calculation because there is nothing left to
     * compute from, and a re-read that FAILED does not block anything at all. Refusing to calculate on a
     * flaky connection trades a rare race for routine blocked work, on a page whose entire premise is that
     * it keeps working when the network does not.
     *
     * What the unknown case gets instead is a caveat, sitting with the other four the engine produces —
     * because "this may not be the current period" is exactly the kind of thing this feature was rebuilt to
     * say out loud rather than to decide silently on the reader's behalf.
     */
    let rule = selectedRule;
    let unconfirmed = false;
    if (rule.rowId) {
      const check = await revalidateRule(rule);
      if (check.kind === "deleted") {
        dropFirmRule(rule.rowId);
        setActionError(t("errorRuleDeleted"));
        clearCalculator();
        setCalculating(false);
        return;
      }
      if (check.kind === "changed") {
        spliceFirmRule(check.row);
        rule = projectFirmRule(check.row);
        // A colleague can also REMOVE the time limit — turning a deadline into a plain requirement. There is
        // then no date to compute, and the panel re-renders into its empty state as soon as the splice lands.
        if (!rule.period) {
          setActionError(t("errorRuleChanged"));
          setResult(null);
          setCalculating(false);
          return;
        }
        setActionError(t("errorRuleChanged"));
      }
      if (check.kind === "unknown") unconfirmed = true;
    }
    if (!rule.period) {
      setCalculating(false);
      return;
    }

    const computed = computeDeadline({
      eventDate,
      value: rule.period.value,
      unit: rule.period.unit,
      jurisdiction: rule.jurisdiction,
    });
    if (!computed) {
      setActionError(t("errorBadDate"));
      setCalculating(false);
      return;
    }
    // Shown BEFORE the write is attempted. The answer is what the user asked for; a history table that
    // cannot be written must not swallow it (§8's "a failed save must not lose the work").
    setResult({ key: rule.key, eventDate, value: computed, unconfirmed });
    announce(t("announceCalculated", { date: formatIsoDay(computed.dueDate, locale) }));

    // An UNCONFIRMED result is shown but deliberately NOT recorded.
    //
    // `unconfirmed` means the revalidation read failed, so we do not know whether the rule this was computed
    // from is still current. Showing it anyway is the right call — hard-failing a calculation on a flaky
    // network trades a rare race for routinely blocked work, and the readout says plainly that it could not
    // be confirmed. Persisting it is not: `court_rule_calcs` has no column for this caveat and
    // `caveatsForStoredCalc` can only re-derive from the columns that exist, so the row would render in the
    // firm-wide history with exactly the confidence of a verified one, its one qualification stripped off by
    // being written down. That is the same argument this feature already makes for storing
    // `holidays_complete` rather than re-deriving it — the row records what was known when it was said —
    // applied to the caveat that arrived later. The alternative is a schema change to carry one boolean;
    // until that is worth doing, not writing the row is the honest option, and the user is told.
    if (unconfirmed) {
      setSaveFailed(t("calcNotSaved"));
      return;
    }

    const { data, error } = await supabase
      .from("court_rule_calcs")
      .insert({
        rule_id: rule.rowId,
        // Exactly one of these is set. The database enforces that at least one is via 00032's BEFORE INSERT
        // trigger (CR003) — NOT a CHECK, which is what 00031 used and what made a used firm rule
        // undeletable, because the FK's later ON DELETE SET NULL re-evaluated it.
        builtin_rule_key: rule.rowId ? null : rule.key,
        // Every field below comes from `rule`, which is the version the date was actually computed from —
        // the re-read one when a colleague had saved, the selected one otherwise. Reading them off
        // `selectedRule` instead would snapshot the SUPERSEDED period into the history row beside a due date
        // computed from the corrected one, and a stored calculation whose columns cannot reproduce its own
        // answer is worse than no history at all: `caveatsForStoredCalc` re-derives from exactly these
        // columns.
        rule_title: rule.titleEn || rule.titleAr,
        rule_title_ar: rule.titleAr || null,
        jurisdiction: rule.jurisdiction,
        event_date: eventDate,
        due_date: computed.dueDate,
        period_value: rule.period.value,
        period_unit: rule.period.unit,
        holidays_complete: computed.holidaysComplete,
      })
      .select(
        "id, rule_id, builtin_rule_key, rule_title, rule_title_ar, jurisdiction, event_date, due_date, period_value, period_unit, holidays_complete, created_by, created_at"
      )
      .single();

    if (error) {
      // `calcNotSaved` is the FALLBACK now, not the only outcome: it still describes the situation (the
      // answer stands, the history row does not), but a recognised code gets its own specific copy.
      setSaveFailed(friendlyRuleError(error, t, "calcNotSaved"));
      reportClientError(FEATURE, "calculate", error);
    } else if (data) {
      setCalcs((prev) => [data as CourtRuleCalcListRow, ...prev].slice(0, CALCS_FETCH_LIMIT));
      // A row came back from court_rule_calcs, which is a stronger statement about that table than the read
      // that failed earlier: it exists, this user may write it, and PostgREST's schema cache knows it. The
      // flags were written only by the loader and cleared only by a whole successful load, so a single
      // failed read left the panel claiming the history could not be loaded for the rest of the session —
      // and because that branch is tested BEFORE `calcs.length`, every calculation saved afterwards was
      // invisible. Evidence that contradicts a stored claim has to retire it.
      setCalcsFailed(false);
      setCalcsMigrationRequired(false);
      setCalcsNotPermitted(false);
    }
    setCalculating(false);
  }, [
    selectedRule,
    eventDate,
    calculating,
    supabase,
    t,
    announce,
    locale,
    revalidateRule,
    spliceFirmRule,
    dropFirmRule,
    clearCalculator,
  ]);

  const selectRuleForCalculator = useCallback((rule: PageRule) => {
    setSelectedKey(rule.key);
    setResult(null);
    setSaveFailed(null);
    setEventDate((prev) => prev || todayIsoDay());
    // TELL THE USER SOMETHING HAPPENED. The calculator is the third column of a `lg:grid-cols-3`, so on a
    // laptop it is beside the list and the selection is obvious — and below `lg` the grid collapses to one
    // column and the calculator renders AFTER the entire rule list, hundreds of rules down. Pressing
    // "Calculate deadline" there produced no visible response whatsoever: the panel that changed was off
    // screen, and nothing scrolled.
    //
    // `block: "nearest"` rather than "start", so on the wide layout — where the panel is already in view —
    // the page does not jump to prove it. Focus follows to the date input because that is the next thing the
    // lawyer has to fill in, which also makes the transition legible to a keyboard and screen-reader user
    // rather than only to a sighted one. The frame's delay is not optional: the input is rendered inside
    // `selectedRule?.period`, so it does not exist in the DOM until this state change has painted.
    requestAnimationFrame(() => {
      calculatorRef.current?.scrollIntoView({ block: "nearest" });
      document.getElementById("cr-event-date")?.focus();
    });
  }, []);

  // -------------------------------------------------------------------------------------------
  // Authorship, and what a rule has already put on real matters
  // -------------------------------------------------------------------------------------------
  /**
   * "Added by X on DATE", or the honest version when X cannot be named.
   *
   * Never invents a name. `localizedProfileName` returns null rather than a placeholder precisely so that
   * this decision is made on a surface — and there are three distinct ways to arrive at the null: the row
   * predates authorship stamping, the colleague's profile has been deleted (`created_by` is
   * ON DELETE SET NULL), or the profiles read failed. All three mean the same thing to the reader, which is
   * that this line cannot tell them who to ask, and `addedByUnknown` says exactly that instead of printing
   * an untranslated "unknown" as though it were somebody's name.
   */
  const authorLine = useCallback(
    (createdBy: string | null, createdAt: string | null): string | null => {
      if (!createdAt) return null;
      const date = formatTimestamp(createdAt, locale);
      if (!date) return null;
      const name = createdBy ? localizedProfileName(authors.get(createdBy) ?? null, locale) : null;
      return name ? t("addedBy", { name, date }) : t("addedByUnknown", { date });
    },
    [authors, locale, t]
  );

  /**
   * What this rule is already responsible for, with the matters named.
   *
   * Resolves rather than rejects, and answers with a NULL count on every failure path, because the caller is
   * about to say something to a lawyer about their live filing dates and the only two honest things to say
   * are a number we read and "we could not look". A thrown read that silently became zero would turn an
   * unread table into an all-clear on the one screen where the consequence is a deadline nobody revisits.
   */
  const readImpact = useCallback(
    async (rule: PageRule, mode: "corrected" | "deleted") => {
      const empty = {
        rule,
        mode,
        count: null as number | null,
        truncated: false,
        rows: [] as RuleDeadlineRef[],
        cases: new Map<string, CaseListItem>(),
      };
      try {
        const refs = await getDeadlinesFromRule(supabase, rule.key, RULE_DEADLINE_REFS_FETCH_LIMIT);
        if (refs.count === null) {
          // BEACON THE UNKNOWN. `getDeadlinesFromRule` degrades quietly by design, which is right for the
          // screen and wrong for the operator: a firm whose grant on `case_deadlines` was revoked would see
          // a soft "could not be read" on every correction while nothing at all reached the log. The two
          // tolerated faults are re-labelled with the codes that produced them so the report says which.
          reportClientError(FEATURE, "load", {
            code: refs.notPermitted ? "42501" : refs.migrationRequired ? "42703" : null,
            message: "court-rules back-reference count unavailable",
          });
        }
        // Names for the matters. One extra read, bounded by the ids we already hold, and its own failure is
        // survivable: an unnamed case still gets a row, because "3 deadlines are affected" is the load-bearing
        // half of the sentence and the file numbers are the convenience.
        const caseIds = Array.from(new Set(refs.rows.map((r) => r.case_id)));
        let cases = new Map<string, CaseListItem>();
        if (caseIds.length > 0) {
          try {
            cases = new Map((await getCasesByIds(supabase, caseIds)).map((c) => [c.id, c]));
          } catch (e) {
            reportClientError(FEATURE, "load", e as { code?: string; message?: string });
          }
        }
        return { rule, mode, count: refs.count, truncated: refs.truncated, rows: refs.rows, cases };
      } catch (e) {
        reportClientError(FEATURE, "load", e as { code?: string; message?: string });
        return empty;
      }
    },
    [supabase]
  );

  // -------------------------------------------------------------------------------------------
  // Firm rule delete
  // -------------------------------------------------------------------------------------------
  const requestDelete = useCallback(
    async (rule: PageRule) => {
      if (!rule.rowId) return;
      const rowId = rule.rowId;
      // READ BEFORE ASKING. The impact belongs in the question, not in the answer: a lawyer who has already
      // pressed Delete and been told afterwards that eleven matters depended on the rule has been informed
      // of something they can no longer act on. It costs one round trip before the dialog opens.
      const found = await readImpact(rule, "deleted");
      setImpact(found);
      // `deleteRuleBody` is a fixed sentence with no placeholders, and `ConfirmDialog` takes a plain string,
      // so the naming happens by composition here. Which rule and whose it was are the two facts that make
      // this dialog answerable on a 500-rule shared catalogue: "Delete this rule?" over a generic consequence
      // is a question about an object the reader cannot see, since the card behind the dialog is covered.
      const body = [
        localizedRuleTitle(rule, locale),
        authorLine(rule.createdBy, rule.createdAt),
        t("deleteRuleBody"),
        impactSentence(found.count, t),
      ]
        .filter(Boolean)
        .join(" ");
      setConfirm({
        title: t("deleteRuleTitle"),
        body,
        confirmLabel: tCommon("delete"),
        onConfirm: async () => {
          setConfirm(null);
          setActionError(null);
          const { error } = await supabase.from("court_rules").delete().eq("id", rowId);
          if (error) {
            setActionError(friendlyRuleError(error, t));
            reportClientError(FEATURE, "delete_rule", error);
            return;
          }
          setFirmRules((prev) => (prev ?? []).filter((r) => r.id !== rowId));
          // The cap counter tracks the table, so every write that changes the row count has to move it —
          // both of them, here and in the editor's create branch. A counter refreshed only by a full reload
          // would leave "Add rule" disabled after the deletion that made room for one. Unknown stays
          // unknown: a count we could not read is not a count we may decrement.
          setRuleRowCount((n) => (n === null ? null : Math.max(0, n - 1)));
          if (selectedKey === rule.key) clearCalculator();
          announce(t("announceRuleDeleted"));
          // The deleted card held focus. Without moving it deliberately the AlertDialog restores focus to a
          // trigger that has just unmounted, dropping the user to <body> at the top of the document.
          requestAnimationFrame(() => listHeadingRef.current?.focus());
        },
      });
    },
    [supabase, t, tCommon, announce, selectedKey, clearCalculator, readImpact, authorLine, locale]
  );

  // -------------------------------------------------------------------------------------------
  // Suppressing a built-in rule the firm has found to be wrong (00037)
  // -------------------------------------------------------------------------------------------
  /**
   * Retire a built-in for this firm, with the reason that is also the bug report against the shipped corpus.
   *
   * The corpus is CODE, so a correction is a deploy. Until one ships, a firm that has found an error can add
   * a corrected rule beside the wrong one but cannot remove it — and the wrong one renders above the
   * correction without a "Firm rule" badge, which makes it read as the authoritative of the two. This is the
   * mechanism that closes that gap, and the reason is required for the same reason the badge exists: a rule
   * that vanishes with no explanation sends the next colleague looking for it.
   */
  const suppressRule = useCallback(
    async (rule: PageRule, reason: string): Promise<string | null> => {
      const { data, error } = await supabase
        .from("court_rule_suppressions")
        .insert({ builtin_rule_key: rule.key, reason: reason.trim() })
        .select("id, builtin_rule_key, reason, created_by, created_at")
        .single();
      if (error) {
        reportClientError(FEATURE, "create", error);
        return friendlyRuleError(error, t);
      }
      const row = data as SuppressionRow;
      // A row came back, so the table exists and this user may write it — evidence that retires the "not
      // asked" state a failed load left behind, the same way a successful calculation retires the history
      // panel's failure flags. Without this the first suppression on a page whose suppressions read had
      // failed would be written and then rendered as though it had not happened.
      setSuppressions((prev) => {
        const next = new Map<string, SuppressionRow>(prev ?? undefined);
        next.set(row.builtin_rule_key, row);
        return next;
      });
      // A suppressed rule cannot be calculated from, so it must not stay selected in the calculator — the
      // panel would go on offering a date from a rule the firm has just said is wrong.
      setSelectedKey((k) => (k === rule.key ? null : k));
      announce(t("announceRuleSuppressed"));
      return null;
    },
    [supabase, t, announce]
  );

  /** Put a suppressed rule back. DELETE of the row, not a flag on it: 00037 has no `is_active` precisely so
   *  that "suppressed" cannot come to live in two places and disagree with itself. */
  const restoreRule = useCallback(
    async (rule: PageRule) => {
      setActionError(null);
      const { error } = await supabase
        .from("court_rule_suppressions")
        .delete()
        .eq("builtin_rule_key", rule.key);
      if (error) {
        setActionError(friendlyRuleError(error, t));
        reportClientError(FEATURE, "delete", error);
        return;
      }
      setSuppressions((prev) => {
        if (!prev) return prev;
        const next = new Map(prev);
        next.delete(rule.key);
        return next;
      });
      announce(t("announceRuleRestored"));
    },
    [supabase, t, announce]
  );

  // -------------------------------------------------------------------------------------------
  // Derived counts. Every one is computed — the mock's were literals, and the first of them
  // ("Total Rules 42") disagreed with its own array of 51.
  // -------------------------------------------------------------------------------------------
  // The official corpus is in code, so its size is knowable with no network at all — that card is never a
  // dash. The firm's own count is a different claim: a degraded read (00031 not applied, or a failure)
  // leaves us not knowing whether the firm has none or whether we could not see them, and rendering 0 for
  // the second would be a fabricated fact about their data. There is deliberately no combined "total": a
  // number labelled Total must not be missing an addend it cannot see.
  // Derived from the RULES read only. The history read's health says nothing about how many rules the firm
  // has, and folding it in here is what blanked this card while the rules were on screen.
  const firmCount =
    firmRules === null || rulesMigrationRequired || rulesNotPermitted || loadError
      ? null
      : firmRules.length;
  // NOT derived from the card above it, though the two were one number for most of this feature's life. The
  // card counts the firm's OWN rules; the cap counts every row the tenant holds. See `ruleRowCount` for what
  // that difference cost.
  const atRuleCap = ruleRowCount !== null && ruleRowCount >= MAX_FIRM_RULES;

  const byCategory = useMemo(() => {
    const m = new Map<RuleCategory, PageRule[]>();
    for (const c of RULE_CATEGORIES) m.set(c, []);
    for (const r of visible) m.get(r.category)?.push(r);
    return m;
  }, [visible]);

  const jurisdictionLabel = useCallback((j: Jurisdiction) => t(`jurisdictions.${j}`), [t]);
  /** Base UI renders the raw value unless the root is handed a label map — the single most repeated bug in
   *  this codebase. Includes "all", which is not a `Subject`, because the trigger has to render it too. */
  const subjectFilterItems = useMemo(
    () => ({
      all: t("subjectAll"),
      ...Object.fromEntries(SUBJECTS.map((s) => [s, t(`subjects.${s}`)])),
    }),
    [t]
  );

  /**
   * The card's handlers, hoisted and stable.
   *
   * `RuleCard` is memoised, and a memoised component handed a fresh arrow function per prop per render is a
   * memoised component that re-renders every time anyway — the optimisation would be pure ceremony. So the
   * card takes the RULE as an argument instead of closing over it: five identities for the whole list rather
   * than five per card, across up to 546 of them.
   */
  const openAttach = useCallback((rule: PageRule) => {
    setAttachFor({ rule, initialCase: null, initialEventDate: null });
  }, []);
  const openEdit = useCallback((rule: PageRule) => setEditing({ mode: "edit", rule }), []);
  const openSuppress = useCallback((rule: PageRule) => setSuppressFor(rule), []);

  /**
   * Bring the banner stack into view when it gains something to report.
   *
   * The banners sit above the fold, and every write that produces one is triggered from a dialog or from a
   * card that can be a long way down the list — so the confirmation, or the refusal, was frequently rendered
   * off screen. `block: "nearest"` scrolls only as far as it must, so nothing moves when the stack is already
   * visible, and focus is deliberately left alone (see the ref's comment).
   */
  const noticeSignature = `${actionError ?? ""}|${actionNotice?.message ?? ""}`;
  useEffect(() => {
    if (!noticeSignature.replace("|", "")) return;
    noticeRef.current?.scrollIntoView({ block: "nearest" });
  }, [noticeSignature]);

  return (
    <div className="space-y-6">
      {/* PERSISTENT live region: outside every conditional branch, so it cannot unmount at the moment it has
          something to say. */}
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
            <p className="text-muted-foreground">{t("subtitle")}</p>
          </div>
          {/* HOW OLD IS THIS CORPUS. The rules are application code, so a superseded instrument stays on this
              page until somebody redeploys — and nothing said when they were last checked against their
              sources. A date printed under a list of legal citations reads as reassurance for exactly as long
              as nobody re-checks them, which is precisely when it stops being true, so the line escalates
              itself: muted while the verification is inside its window, amber once it is not. */}
          <CorpusFreshness stale={corpusStale} />
          {/* WHERE THE WORDS CAME FROM, which is a different question from how well the CITATION was checked.
              The verification note on each card grades the citation; this grades the text. An entry can be
              primary-verified and still carry an unofficial English rendering beside an Arabic sentence this
              product composed, and a reader quoting either without opening the instrument is relying on
              something nobody claimed. It sits with the rules rather than with the calculator because the
              list is where the words are read. */}
          <p className="text-xs text-muted-foreground max-w-2xl">{t("textProvenance")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatCard icon={BookOpen} label={t("statOfficialRules")} value={BUILT_IN_RULES.length} />
          <StatCard icon={Scale} label={t("statJurisdictions")} value={JURISDICTIONS.length} />
          <StatCard icon={Pencil} label={t("statFirmRules")} value={firmCount} />
          {/* The manual half of shrinking the staleness window. The automatic check only fires on returning
              to the tab; a lawyer who knows a colleague has just corrected a rule should not have to switch
              away and back to see it. Icon-only, so it sits beside the count it refreshes without competing
              with the primary action — the label is on `aria-label` and `title` both, since the first is for
              a screen reader and the second is the sighted user's only explanation. */}
          <Button
            size="sm"
            variant="outline"
            onClick={reload}
            aria-label={t("refreshFirmRules")}
            title={t("refreshFirmRules")}
            aria-disabled={loading}
            className={loading ? "opacity-50" : undefined}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          </Button>
          <Button
            size="sm"
            // AT THE CAP, SAY SO. This was a silent no-op explained only by a `title` tooltip — invisible on
            // touch, invisible to a keyboard user, and invisible to a screen reader, which reads the button as
            // ordinary and then reports nothing at all when it is pressed. Pressing it now states the reason
            // through the same error channel every other refusal on this page uses, and the reason is also
            // rendered as visible text below (see `cr-rule-cap`), because `aria-describedby` pointing at
            // something nobody can see is an explanation only half the users get.
            onClick={() =>
              atRuleCap ? setActionError(t("errorTooManyRules")) : setEditing({ mode: "create", rule: null })
            }
            aria-disabled={atRuleCap}
            aria-describedby={atRuleCap ? "cr-rule-cap" : undefined}
            className={atRuleCap ? "opacity-50" : undefined}
          >
            <Plus className="w-4 h-4 me-1" aria-hidden="true" />
            {t("addRule")}
          </Button>
        </div>
      </div>

      {atRuleCap && (
        <p id="cr-rule-cap" className="text-xs text-amber-800 dark:text-amber-300 text-end">
          {t("errorTooManyRules")}
        </p>
      )}

      {/* The whole banner stack in one scroll target. `scrollIntoView` is called on a transition into having
          something to say, and NOT paired with a focus move: the message is already spoken through the live
          region, so stealing focus would interrupt a screen-reader user mid-sentence and drop a keyboard user
          out of whatever they were doing to read a confirmation they did not ask to be taken to. */}
      <div ref={noticeRef} className="space-y-6 empty:hidden">
      {(rulesMigrationRequired || calcsMigrationRequired) && (
        <Banner tone="warning" icon={ShieldAlert}>
          {t("errorMigrationRequired")}
        </Banner>
      )}
      {/* Its own banner, not a second reason to show the one above. A 42501 is a permission on a schema that
          IS applied, and telling the operator a migration is missing sends them to re-run something that
          would change nothing while the grant or the policy that actually refused stays as it is.
          `errorNotPermittedRead` rather than `errorNotPermitted`: this is a LOAD, and "you do not have
          permission to do that" names an action the lawyer did not take. Its wording mirrors the migration
          banner beside it ("Part of this feature …") because they report the same shape of fault. */}
      {(rulesNotPermitted || calcsNotPermitted) && (
        <Banner tone="warning" icon={ShieldAlert}>
          {t("errorNotPermittedRead")}
        </Banner>
      )}
      {loadError && (
        <Banner tone="warning" icon={AlertTriangle} onRetry={reload} retryLabel={tCommon("retry")}>
          {/* Worded as a PARTIAL failure: the built-in rules on screen are unaffected, and telling the user
              the page failed when most of it did not would be its own kind of wrong. */}
          {t("errorFirmRulesUnavailable")}
        </Banner>
      )}
      {actionError && (
        <Banner
          tone="error"
          icon={AlertTriangle}
          onDismiss={() => setActionError(null)}
          dismissLabel={tCommon("close")}
        >
          {actionError}
        </Banner>
      )}
      {/* THE SUCCESS CHANNEL, and it is not decoration. Every outcome of "Add to case" used to be spoken into
          the live region and shown nowhere: the dialog closed and a sighted lawyer had no confirmation
          anywhere on screen that a row had been written — least of all on the path where the deadline was
          REPAIRED to a different date than the one they had just read. Same string, one call site, so the two
          audiences cannot be told different things. No `role`: the live region has already announced this,
          and a second announcement from `role="status"` reads it twice. */}
      {actionNotice && (
        <Banner
          tone="success"
          icon={CheckCircle2}
          onDismiss={() => setActionNotice(null)}
          dismissLabel={tCommon("close")}
        >
          <span>{actionNotice.message}</span>
          {actionNotice.verify && (
            <>
              {" "}
              <Link
                href={actionNotice.verify.href}
                className="underline font-medium hover:no-underline"
                aria-label={`${t("caseLabel")}: ${actionNotice.verify.label}`}
              >
                {actionNotice.verify.label}
              </Link>
            </>
          )}
        </Banner>
      )}
      </div>

      {/* What a correction has already left on real matters — see `impact`. */}
      {impact && (
        <ImpactPanel
          impact={impact}
          onDismiss={() => setImpact(null)}
          onReapply={(caseItem, eventDate) =>
            setAttachFor({ rule: impact.rule, initialCase: caseItem, initialEventDate: eventDate })
          }
        />
      )}

      <div className="relative">
        <Search
          className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none"
          aria-hidden="true"
        />
        <Input
          type="search"
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="ps-10"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {/* ONE heading, outside the panels, holding the ONE ref.
              It used to live inside `TabsContent` — so all six panels rendered an <h2> carrying the SAME
              `listHeadingRef`. On a tab switch the outgoing panel stays mounted a frame longer than the
              incoming one takes to attach, and React's ref detach for the unmounting node then runs AFTER
              that attach and blanks it. The ref was never restored, so `listHeadingRef.current?.focus()`
              after deleting a rule became a silent no-op and dropped the user to <body> — exactly what the
              comment on that call says it prevents. A ref that six elements share has no owner; hoisting it
              out gives it one. */}
          {/* VISIBLE WHEN IT HOLDS FOCUS. It is the landing point after a rule is deleted, and as a plain
              `sr-only` element it was a focus stop a sighted keyboard user could not see: focus vanished from
              the page, the next Tab came from somewhere unexplained, and a sighted screen-reader user got a
              spoken heading with no visual counterpart. `focus-visible:not-sr-only` un-hides it for exactly
              the moment it matters, and it needs its own background and padding because an `sr-only` element
              has none — un-hiding it without them puts unstyled text over whatever it is clipped against. */}
          <h2
            ref={listHeadingRef}
            tabIndex={-1}
            className="sr-only focus-visible:not-sr-only focus-visible:inline-block focus-visible:rounded-md focus-visible:bg-background focus-visible:px-2 focus-visible:py-1 focus-visible:text-sm focus-visible:font-semibold focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t("rulesFor", { jurisdiction: jurisdictionLabel(jurisdiction) })}
          </h2>
          <Tabs value={jurisdiction} onValueChange={(v) => setJurisdiction((v as Jurisdiction) ?? "dubai")}>
            {/* `flex-wrap` and `h-auto` because SEVEN tabs no longer fit on one line. Measured, not guessed:
                at a 1500px viewport the strip rendered 811px wide inside a 789px column, so the last tab —
                Federal, whose label now also names three emirates — hung over the column edge and under the
                calculator panel beside it. `TabsList` ships `inline-flex w-fit` with a fixed height, which
                is right for the four or five tabs every other page has and wrong the moment a set grows.
                A closed set gaining a member breaks more than the code that enumerates it. */}
            {/* `justify-start` because once the strip wraps, `TabsList`'s own `justify-center` centres the
                orphaned last tab on its own row, which reads as a heading rather than a sibling of the six
                above it. Logical, not `justify-left`, so it flips with the page on /ar. */}
            <TabsList className="flex-wrap h-auto justify-start">
              {JURISDICTIONS.map((j) => (
                <TabsTrigger key={j} value={j}>
                  {jurisdictionLabel(j)}
                </TabsTrigger>
              ))}
            </TabsList>

            {/* 🔴 WHAT THIS CORPUS DOES NOT COVER, rendered where the choice is made.

                A closed picker makes "we do not cover this" and "this does not apply to you" LOOK THE SAME.
                A family lawyer picks Dubai, gets a confidently correct appeal figure, and never learns that
                the periods actually governing their matter live in a different statute — because nothing on
                the screen distinguishes a deadline we have from one we never had. The defect was never that
                the coverage was narrow; covering civil procedure only is a legitimate scope. The defect was
                SILENCE about it.

                Deliberately here rather than beside `textProvenance` in the header, although both are
                disclosures about the same corpus. That one is about where the WORDS came from and belongs
                next to the words. This one is about which QUESTIONS have answers, so it belongs against the
                control that asks them — the moment a lawyer picks a court system is the moment they form an
                expectation about what they will find under it.

                Its last clause is the load-bearing one: absence here is not evidence of inapplicability.
                Without that sentence the list still reads as exhaustive, just shorter. */}
            <p className="mt-3 text-xs text-muted-foreground max-w-3xl">{t("scopeNote")}</p>

            {/* The subject control. Sits under the scope line rather than above it because the line is what
                makes the control legible: knowing that personal status is covered and criminal is not is
                what tells a reader what this filter can and cannot do for them.

                `items` map given explicitly — Base UI's SelectValue renders the raw VALUE otherwise, which
                here would print "civil_commercial" at the reader. */}
            <div className="mt-3 flex items-center gap-2">
              {/* ⚠️ `w-auto` IS LOAD-BEARING AND MUST NOT BE TIDIED AWAY. The shared `Label` carries `w-full`,
                  added during the §F RTL pass so a label above a field fills its column and aligns to the
                  start. Every other use of it in this file is exactly that — a label STACKED above an input
                  inside `space-y-2`. This is the only one in a flex ROW beside its control, and there `w-full`
                  makes the label consume all 789px of the column and push the select clean out of the grid
                  cell: the trigger rendered at x=1077 against a column ending at x=1069, underneath the
                  calculator panel, visible but unclickable. Playwright reported it as "intercepts pointer
                  events", which reads like a test problem and was not one. */}
              <Label htmlFor="cr-subject" className="w-auto text-xs text-muted-foreground shrink-0">
                {t("subjectFilterLabel")}
              </Label>
              <Select
                items={subjectFilterItems}
                value={subjectFilter}
                onValueChange={(v) => setSubjectFilter((v as Subject | "all") ?? "all")}
              >
                <SelectTrigger id="cr-subject" className="h-8 w-auto min-w-44 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("subjectAll")}</SelectItem>
                  {SUBJECTS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(`subjects.${s}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {JURISDICTIONS.map((j) => (
              <TabsContent key={j} value={j} className="space-y-6 mt-4">
                {/* Rendered only for the ACTIVE jurisdiction, and stated as such.
                    The comment here used to claim "each panel renders ITS OWN jurisdiction" while the body
                    below rendered `visible`/`byCategory`, both filtered by the `jurisdiction` STATE — the
                    mock's structure, not the fix for it. It happens to look right today only because Base UI
                    unmounts hidden panels (TabsPanel keepMounted defaults to false), so the one panel that
                    renders is the one whose `j` equals the state. That is an accident of a library default
                    holding up a claim the code does not make: turn keepMounted on and five of six panels are
                    wrong again. The guard makes the dependency explicit instead of implied. */}
                {j !== jurisdiction ? null : (
                <>
                {/* WHAT THE BADGES MEAN, stated once, directly under the tab strip and above the cards that
                    carry them. The three graded levels only ever appear on the cards they qualify, so a
                    reader who has not happened to scroll past an unverified rule has no way to learn that
                    "verified" is a scale at all — and a scale a reader cannot see is a distinction that does
                    not exist for them. Collapsed by default because it is reference material, not a warning;
                    the warnings are on the individual cards where they apply. It renders inside the active
                    panel, which is the one place that is both under the tabs and rendered exactly once. */}
                <details className="rounded-md border p-3">
                  <summary className="text-sm font-medium text-foreground cursor-pointer">
                    {t("verificationLegendTitle")}
                  </summary>
                  <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                    <li>{t("verificationLegend.primary")}</li>
                    <li>{t("verificationLegend.secondary")}</li>
                    <li className="text-amber-800 dark:text-amber-300">
                      {t("verificationLegend.unverified")}
                    </li>
                    <li>{t("verificationLegend.firm")}</li>
                  </ul>
                </details>

                {firmTruncated && (
                  /* ABOVE the no-results branch, never inside the has-results one: a search that finds
                     nothing BECAUSE the match is past the cap is the single case this notice exists for, and
                     it is exactly the case §5 shipped it unable to render in. */
                  <Banner tone="warning" icon={Info}>
                    {t("firmRulesTruncated", { limit: FIRM_RULES_FETCH_LIMIT })}
                  </Banner>
                )}

                {loading && firmRules === null && (
                  <p className="text-sm text-muted-foreground flex items-center gap-2" role="status">
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    {t("loadingFirmRules")}
                  </p>
                )}

                {visible.length === 0 ? (
                  <div className="text-center py-12 space-y-2">
                    <p className="text-sm text-muted-foreground">
                      {/* `normalizedQuery`, not `query`: the list is filtered on the DEFERRED value, so
                          reading the live one here can say "no rules match your search" during the frame
                          before the search has been applied — a sentence about a filter that has not run. */}
                      {normalizedQuery ? t("noMatches") : t("noRules")}
                    </p>
                    {elsewhere > 0 && (
                      <p className="text-sm text-muted-foreground">
                        {t("matchesElsewhere", { count: elsewhere })}
                      </p>
                    )}
                  </div>
                ) : (
                  RULE_CATEGORIES.map((category) => {
                    const rules = byCategory.get(category) ?? [];
                    if (rules.length === 0) return null;
                    return (
                      <section key={category} className="space-y-3">
                        <h3 className="text-sm font-semibold flex items-center gap-2 text-foreground">
                          <CategoryIcon category={category} />
                          {t(`categories.${category}`)} ({rules.length})
                        </h3>
                        <div className="space-y-2">
                          {rules.map((rule) => (
                            <RuleCard
                              key={rule.key}
                              rule={rule}
                              isSelected={selectedKey === rule.key}
                              authorLine={authorLine(rule.createdBy, rule.createdAt)}
                              // `null` shows the control and lets 00037's admin guard decide, `false` hides
                              // it — the §5 rule about a role we could not read.
                              canSuppress={suppressions !== null && isAdmin !== false}
                              onCalculate={selectRuleForCalculator}
                              onAttach={openAttach}
                              onEdit={openEdit}
                              onDelete={requestDelete}
                              onSuppress={openSuppress}
                              onRestore={restoreRule}
                            />
                          ))}
                        </div>
                      </section>
                    );
                  })
                )}
                </>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </div>

        <div ref={calculatorRef} className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="w-4 h-4" aria-hidden="true" />
                {t("calculatorTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedRule?.period ? (
                <>
                  <div className="p-3 bg-muted/50 rounded-md space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">{t("selectedRule")}</p>
                    <BidiText className="text-sm text-foreground" text={localizedRuleTitle(selectedRule, locale)} />
                    <Badge variant="outline" className="text-xs mt-1">
                      {t(`periodUnits.${selectedRule.period.unit}`, { count: selectedRule.period.value })}
                    </Badge>
                    {/* The second of the three provenance surfaces. A rule read on a card and then selected
                        here loses its citation entirely on the way across, so the panel that produces the
                        date said nothing at all about what the date rests on. */}
                    <RuleProvenance rule={selectedRule} />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cr-event-date">{t("eventDate")}</Label>
                    <Input
                      id="cr-event-date"
                      type="date"
                      value={eventDate}
                      onChange={(e) => {
                        setEventDate(e.target.value);
                        setResult(null);
                        setSaveFailed(null);
                      }}
                    />
                    <p className="text-xs text-muted-foreground">{t("eventDateHint")}</p>
                  </div>

                  <Button
                    className={`w-full ${!eventDate || calculating ? "opacity-50" : ""}`}
                    onClick={handleCalculate}
                    aria-disabled={!eventDate || calculating}
                  >
                    {calculating ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      t("calculate")
                    )}
                  </Button>

                  {result && result.key === selectedRule.key && result.eventDate === eventDate && (
                    <DeadlineReadout
                      result={result.value}
                      saveFailed={saveFailed}
                      unconfirmed={result.unconfirmed}
                    />
                  )}

                  <Button variant="outline" size="sm" className="w-full" onClick={clearCalculator}>
                    {t("clearSelection")}
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">{t("calculatorEmpty")}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <History className="w-4 h-4" aria-hidden="true" />
                {t("recentCalculations")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {calcsTruncated && (
                <p className="text-xs text-muted-foreground">
                  {t("historyTruncated", { limit: CALCS_FETCH_LIMIT })}
                </p>
              )}
              {!calcsLoaded ? (
                <p className="text-xs text-muted-foreground" role="status">
                  {tCommon("loading")}
                </p>
              ) : calcsFailed ? (
                /* Its OWN failure branch. Without one, a failed history read rendered the "Loading…" line
                   above forever — inside a live region, so a screen reader was told the panel was still
                   loading indefinitely — while the only banner on screen talked about firm rules. Saying
                   nothing about a list that failed is how an empty list and a broken one become the same
                   thing on screen. */
                <p className="text-xs text-amber-800 dark:text-amber-300" role="alert">
                  {t("errorHistoryUnavailable")}
                </p>
              ) : calcs.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-3">{t("noCalculations")}</p>
              ) : (
                calcs.map((c) => (
                  <CalcRow
                    key={c.id}
                    calc={c}
                    // This panel is the FIRM's history, not the reader's — the heading says so — and a shared
                    // list of dates with no author is a list where a colleague cannot tell their own working
                    // from someone else's, and where a wrong stored date has nobody to ask about it.
                    authorLine={authorLine(c.created_by, c.created_at)}
                  />
                ))
              )}
            </CardContent>
          </Card>

          <MethodologyCard
            jurisdiction={jurisdiction}
            jurisdictionLabel={jurisdictionLabel}
            corpusStale={corpusStale}
          />
        </div>
      </div>

      {attachFor && (
        <AttachToCaseDialog
          rule={attachFor.rule}
          initialCase={attachFor.initialCase}
          defaultEventDate={
            // A repair from the impact panel names the event date the affected deadline was computed FROM,
            // and it has to win: re-attaching under a different event date is a different obligation under
            // `deadlineSourceKey`, so it would insert a second row rather than repairing the first.
            attachFor.initialEventDate ??
            (result?.key === attachFor.rule.key ? result.eventDate : eventDate || todayIsoDay())
          }
          revalidate={revalidateRule}
          onRuleRefreshed={spliceFirmRule}
          onRuleDeleted={dropFirmRule}
          supabase={supabase}
          onClose={() => setAttachFor(null)}
          onDone={(msg, verify) => {
            setAttachFor(null);
            // ONE call site feeding BOTH audiences. These were two separate mechanisms with one of them
            // missing: the announcement existed and the visible confirmation did not, so what a sighted
            // lawyer was told and what a screen-reader user was told could not even be compared.
            setActionNotice({ message: msg, verify });
            announce(msg);
          }}
          onError={(msg, err) => {
            setActionError(msg);
            reportClientError(FEATURE, "attach_deadline", err);
          }}
        />
      )}

      {editing && (
        <RuleEditorDialog
          mode={editing.mode}
          rule={editing.rule}
          defaultJurisdiction={jurisdiction}
          supabase={supabase}
          onRuleRefreshed={spliceFirmRule}
          onRuleDeleted={(rowId) => {
            dropFirmRule(rowId);
            setEditing(null);
            setActionError(t("errorRuleDeleted"));
            if (selectedKey === rowId) clearCalculator();
          }}
          onClose={() => setEditing(null)}
          onSaved={(row, savedMode, materialChange) => {
            setEditing(null);
            setFirmRules((prev) =>
              savedMode === "create"
                ? [row, ...(prev ?? [])]
                : (prev ?? []).map((r) => (r.id === row.id ? row : r))
            );
            // A CORRECTION IS NOT THE END OF THE STORY. Changing the period, its unit or the jurisdiction
            // changes what the rule MEANS, and every deadline already computed from it is still carrying the
            // old answer — `deadlineSourceKey` deliberately excludes the period, so nothing moved. The other
            // edits (a typo in the citation, a better Arabic wording) change no date and warrant no warning:
            // an impact panel that appeared on every save is one nobody would read by the third time.
            if (materialChange) {
              void readImpact(projectFirmRule(row), "corrected").then(setImpact);
            }
            // The other half of keeping the cap counter honest — see the delete handler. An edit rewrites a
            // row rather than adding one, so only a create moves it.
            if (savedMode === "create") setRuleRowCount((n) => (n === null ? null : n + 1));
            // A rule's IDENTITY survives an edit of its content — `key` is the row id — so the calculator's
            // staleness guard (`result.key === selectedRule.key && result.eventDate === eventDate`) does not
            // notice that the period underneath it just changed. Editing "30 calendar days" to 60 re-rendered
            // the badge as "60 calendar days" directly above a date computed from the discarded 30, and a
            // jurisdiction change did the same silently, since the panel does not show jurisdiction at all.
            //
            // Discard the result rather than recompute it: the lawyer asked for a date from the OLD rule, and
            // quietly swapping in a different one under the same readout is the failure in another costume.
            if (result?.key === row.id) {
              setResult(null);
              setSaveFailed(null);
            }
            announce(savedMode === "create" ? t("announceRuleAdded") : t("announceRuleSaved"));
          }}
          onError={(msg, err, failedMode) => {
            setActionError(msg);
            reportClientError(FEATURE, failedMode === "create" ? "create_rule" : "save_rule", err);
          }}
        />
      )}

      {suppressFor && (
        <SuppressRuleDialog
          rule={suppressFor}
          locale={locale}
          onClose={() => setSuppressFor(null)}
          onSuppress={suppressRule}
          onDone={() => setSuppressFor(null)}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          body={confirm.body}
          confirmLabel={confirm.confirmLabel}
          cancelLabel={tCommon("cancel")}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------------------------
// Rule card
// -----------------------------------------------------------------------------------------------

/**
 * A rule's PROVENANCE: its citation, every official source behind it, how far that citation was checked, and
 * whether it is the firm's own or ours.
 *
 * Extracted because it had exactly one call site — this card — and three surfaces need it. The one that
 * mattered was the attach dialog: that is where a lawyer commits a date to a matter, and it showed the rule's
 * title and its citation as bare text with no link, no verification grading and no firm badge. So the single
 * screen in this feature that performs a DURABLE, shared, consequential write was the screen that said least
 * about what the write rests on, while the browsing surface said the most. Provenance belongs at the point of
 * commitment first and everywhere else second.
 *
 * `memo` on the card above means this is re-rendered only when its rule changes, and it holds no state.
 */
function RuleProvenance({ rule }: { rule: PageRule }) {
  const t = useTranslations("courtRules");
  return (
    <>
      <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1">
        <BidiText as="span" text={rule.citation} />
        {isSafeSourceUrl(rule.sourceUrl) && (
          <a
            href={rule.sourceUrl!}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline hover:text-foreground"
          >
            {t("officialSource")}
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        )}
        {/* THE REST OF THE SOURCES. A citation naming two instruments had one link, and the reader was handed
            whichever happened to be written into the field first with no route at all to the other — on
            federal/fe4 the missing one was the live page behind the claim most likely to expire. Every URL
            crosses the SAME `isSafeSourceUrl` guard as the singular one: this is a new path reaching the same
            rendering decision, so it takes the existing check rather than acquiring its own. The label names
            an instrument and is deliberately not translated, exactly like the citation beside it. */}
        {rule.extraSources.filter((s) => isSafeSourceUrl(s.url)).map((s) => (
          <a
            key={s.url}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline hover:text-foreground"
            title={s.label}
          >
            <BidiText as="span" text={s.label} />
            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
          </a>
        ))}
        {!rule.isOfficial && (
          <Badge variant="secondary" className="text-xs">
            {t("firmRuleBadge")}
          </Badge>
        )}
      </p>
      <VerificationNote verification={rule.verification} />
    </>
  );
}

/**
 * One rule in the list.
 *
 * MEMOISED, and the callbacks it takes are rule-arity for that reason: the merged set runs to 546 rules at
 * the cap and every keystroke in the search box re-renders the whole active tab. See `openAttach` and its
 * neighbours in the page body for the other half of the arrangement.
 */
const RuleCard = memo(function RuleCard({
  rule,
  isSelected,
  authorLine,
  canSuppress,
  onCalculate,
  onAttach,
  onEdit,
  onDelete,
  onSuppress,
  onRestore,
}: {
  rule: PageRule;
  isSelected: boolean;
  /** "Added by X on DATE", already resolved and localized — or null when there is nothing to say. */
  authorLine: string | null;
  canSuppress: boolean;
  onCalculate: (rule: PageRule) => void;
  onAttach: (rule: PageRule) => void;
  onEdit: (rule: PageRule) => void;
  onDelete: (rule: PageRule) => void;
  onSuppress: (rule: PageRule) => void;
  onRestore: (rule: PageRule) => void;
}) {
  const t = useTranslations("courtRules");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const primary = localizedRuleTitle(rule, locale);
  // The rule's text in the OTHER language, shown as a secondary line. In UAE onshore courts the Arabic text
  // is the operative one, so a firm reading /en still benefits from seeing it — and vice versa for a firm on
  // /ar citing an English-named instrument.
  const secondary = locale === "ar" ? rule.titleEn : rule.titleAr;
  const suppressed = rule.suppression !== null;

  return (
    <div
      className={`border rounded-md p-4 space-y-2 transition-colors hover:bg-muted/30 ${
        isSelected ? "border-primary ring-1 ring-primary" : ""
      } ${suppressed ? "opacity-60" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-1 min-w-0">
          <BidiText className="text-sm font-medium text-foreground" text={primary} />
          {secondary && secondary !== primary && (
            <BidiText className="text-sm text-muted-foreground" text={secondary} />
          )}
          <RuleProvenance rule={rule} />
          {/* WHY A RULE THAT PLAINLY STATES A NUMBER HAS NO CALCULATE BUTTON.

              Without this line a court-set ceiling ("the court fixes a period not exceeding 30 days")
              renders identically to "Arabic is the language of the courts" — and a lawyer who can see the
              30 in the text concludes the feature simply has not got to it yet, then reaches for a
              calculator that will happily count 30 days from an event the statute never nominated.

              Page-locale commentary, so not routed through BidiText: it is a sentence written in the
              interface language with nothing in it that can be the other one. */}
          {rule.notComputable && (
            <p className="text-xs text-muted-foreground flex items-start gap-1">
              <Info className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                <span className="font-medium text-foreground">{t("notComputableLabel")}</span>{" "}
                {t(`notComputable.${rule.notComputable}`)}
              </span>
            </p>
          )}
          {/* A SUPPRESSED RULE STAYS VISIBLE AND SEARCHABLE. Hiding it would send the next colleague looking
              for a rule they know exists and finding nothing — which is how a firm ends up re-adding the very
              rule it retired. The reason is rendered because the reason IS the record: it is simultaneously
              the explanation to a colleague and the firm's bug report against the shipped corpus. */}
          {rule.suppression && (
            <p className="text-xs text-amber-800 dark:text-amber-300 flex items-start gap-1">
              <EyeOff className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
              {/* NOT routed through BidiText, although it contains firm-authored text. `suppressedBadge` is a
                  page-locale SENTENCE with the reason interpolated into it, and `contentDir` decides
                  direction by script majority — so a long Arabic reason inside the English sentence would
                  flip the whole line, and the verdict would flip back as soon as somebody shortened the
                  reason. That is the exact case its own docstring warns against, and the same reasoning the
                  case Deadlines tab records for the deadline description. Commentary inherits the page it
                  was written for. */}
              {t("suppressedBadge", { reason: rule.suppression.reason })}
            </p>
          )}
          {/* WHO PUT THIS HERE, AND WHEN WAS IT LAST TOUCHED. On a shared 500-rule catalogue whose periods
              drive filing dates, that is the difference between a correction somebody can chase and an
              anonymous number nobody dares change. Page-locale commentary, so it is NOT routed through
              BidiText: the sentence is written in the interface language and only the name inside it is
              content — and `contentDir` decides by script majority, so a short Arabic name inside an English
              sentence (or the reverse) would flip the whole line. */}
          {authorLine && <p className="text-xs text-muted-foreground">{authorLine}</p>}
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          {rule.period && (
            <Badge variant="outline" className="text-xs">
              {t(`periodUnits.${rule.period.unit}`, { count: rule.period.value })}
            </Badge>
          )}
          {/* WHICH DIVISION OF THE COURT THIS PERIOD BELONGS TO.

              The badge exists because ADGM has five response periods and DIFC four acknowledgment periods,
              and before the track field a lawyer reading any one of them had nothing to tell them it was not
              the only one. It is NOT the whole fix, and must not be treated as one: the division is also
              written into the rule's own title, because a badge lives on a screen while
              `case_deadlines.title` outlives every screen that made it. Provenance has to survive to the
              point of commitment. */}
          {rule.track && (
            <Badge variant="secondary" className="text-xs font-normal">
              {t(`tracks.${rule.track}`)}
            </Badge>
          )}
          {/* Beside where the firm badge now renders, and only for a rule that CAN be updated. A built-in has
              no update to report: it changes with a deployment, which is what the corpus verification date at
              the top of the page speaks to instead. */}
          {rule.updatedAt && (
            <span className="text-xs text-muted-foreground">
              {t("updatedOn", { date: formatTimestamp(rule.updatedAt, locale) })}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {/* Both deadline actions are ABSENT, not disabled, on a rule with no period — most procedural and
            service rules are requirements rather than time limits, and a greyed-out "Calculate" on 24 of
            them is 24 invitations to wonder what is broken.
            A SUPPRESSED rule takes the same treatment for the same reason, and it is the stronger case: the
            firm has recorded that this rule is wrong, so offering a disabled "Calculate" beside it invites
            someone to work out how to re-enable it. There is nothing to enable — the answer is to restore the
            rule or to use the corrected one. */}
        {rule.period && !suppressed && (
          <>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() => onCalculate(rule)}
            >
              <Calendar className="w-3 h-3 me-1" aria-hidden="true" />
              {t("calculateDeadline")}
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onAttach(rule)}>
              <Plus className="w-3 h-3 me-1" aria-hidden="true" />
              {t("addToCase")}
            </Button>
          </>
        )}
        {rule.rowId && (
          <>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs"
              onClick={() => onEdit(rule)}
              aria-label={`${tCommon("edit")}: ${primary}`}
            >
              <Pencil className="w-3 h-3 me-1" aria-hidden="true" />
              {tCommon("edit")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs text-red-700 dark:text-red-300"
              onClick={() => onDelete(rule)}
              aria-label={`${tCommon("delete")}: ${primary}`}
            >
              <Trash2 className="w-3 h-3 me-1" aria-hidden="true" />
              {tCommon("delete")}
            </Button>
          </>
        )}
        {/* Suppression is the built-in's counterpart to Delete, and only that: a firm rule is removed
            outright, which is why 00037's key-shape CHECK refuses a UUID. Absent — not disabled — when the
            00037 table is out of reach, because a control whose only possible outcome is an error is worse
            than no control. */}
        {!rule.rowId && canSuppress && (
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs"
            onClick={() => (suppressed ? onRestore(rule) : onSuppress(rule))}
            aria-label={`${suppressed ? t("unsuppressRule") : t("suppressRule")}: ${primary}`}
          >
            {suppressed ? (
              <Undo2 className="w-3 h-3 me-1" aria-hidden="true" />
            ) : (
              <EyeOff className="w-3 h-3 me-1" aria-hidden="true" />
            )}
            {suppressed ? t("unsuppressRule") : t("suppressRule")}
          </Button>
        )}
      </div>
    </div>
  );
});

/** How far a shipped citation was verified. Silent for a firm's own rule (not ours to vouch for) and for a
 *  primary-source one (the default expectation); loud only where a lawyer would otherwise over-rely. */
function VerificationNote({ verification }: { verification: DisplayRule["verification"] }) {
  const t = useTranslations("courtRules");
  if (verification === "firm" || verification === "primary") return null;
  const warn = verification === "unverified";
  return (
    <p
      className={`text-xs flex items-start gap-1 ${
        warn ? "text-amber-800 dark:text-amber-300" : "text-muted-foreground"
      }`}
    >
      {warn ? (
        <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
      ) : (
        <Info className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
      )}
      {t(`verification.${verification}`)}
    </p>
  );
}

// -----------------------------------------------------------------------------------------------
// Calculator readout
// -----------------------------------------------------------------------------------------------

function DeadlineReadout({
  result,
  saveFailed,
  unconfirmed,
}: {
  result: DeadlineResult;
  saveFailed: string | null;
  /** The rule could not be re-read before this was computed — see `handleCalculate`. */
  unconfirmed: boolean;
}) {
  const t = useTranslations("courtRules");
  const locale = useLocale();
  const urgency = urgencyOf(result.daysRemaining);

  return (
    <div className="space-y-2">
      <div className={`p-3 rounded-md border ${urgencyClasses(urgency)}`}>
        <div className="flex items-center gap-2">
          {urgency === "later" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span className="text-sm font-medium">
            {t("deadlineIs", { date: formatIsoDay(result.dueDate, locale) })}
          </span>
        </div>
        <p className="text-xs mt-1">
          {t(`urgency.${urgency}`, { days: Math.abs(result.daysRemaining) })}
        </p>
      </div>

      {(result.caveats.length > 0 || unconfirmed) && (
        <ul className="space-y-1">
          {result.caveats.map((c) => (
            <li key={c} className="text-xs text-amber-800 dark:text-amber-300 flex items-start gap-1">
              <Info className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
              {c === "rolled_forward"
                ? t("caveatRolledForward", { raw: formatIsoDay(result.rawDueDate, locale) })
                : t(`caveat_${c}`)}
            </li>
          ))}
          {/* WITH the engine's caveats, not above them as a separate alarm. It is the same KIND of statement:
              something about this answer is less certain than the date alone suggests. Rendering it as an
              error would say the calculation failed, which it did not — only the confirmation that the rule
              behind it is still current. */}
          {unconfirmed && (
            <li className="text-xs text-amber-800 dark:text-amber-300 flex items-start gap-1">
              <Info className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
              {t("caveatUnconfirmed")}
            </li>
          )}
        </ul>
      )}

      {saveFailed && (
        <p className="text-xs text-amber-800 dark:text-amber-300 flex items-start gap-1" role="alert">
          <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
          {saveFailed}
        </p>
      )}

      {/* The disclaimer belongs on the RESULTS surface, not only on the input one — this is where the lawyer
          is actually reading, and where an unhedged date would be relied on (the §8 rule). */}
      <p className="text-xs text-muted-foreground">{t("disclaimer")}</p>
    </div>
  );
}

function CalcRow({ calc, authorLine }: { calc: CourtRuleCalcListRow; authorLine: string | null }) {
  const t = useTranslations("courtRules");
  const locale = useLocale();
  const title = locale === "ar" ? calc.rule_title_ar || calc.rule_title : calc.rule_title;
  const remaining = daysUntil(calc.due_date);
  const urgency = urgencyOf(remaining);
  // ALL of them, re-derived from the columns the row already holds. This panel used to show exactly one of
  // the five — the holiday one, because it is the only caveat with a stored column — so a calculation pulled
  // out of history read as a MORE CONFIDENT answer than the same calculation had been when it was given: the
  // hours-based rounding, the working-day substitution and the Friday half-day all silently dropped off.
  // A shorter version of an answer that omits its qualifications is not shorter, it is different.
  const caveats = caveatsForStoredCalc(calc);

  return (
    <div className="flex items-start justify-between gap-2 p-2 border rounded-md text-xs">
      <div className="space-y-0.5 min-w-0">
        <BidiText className="font-medium truncate text-foreground" text={title} title={title} />
        <p className="text-muted-foreground">
          {t("calcSummary", {
            event: formatIsoDay(calc.event_date, locale),
            due: formatIsoDay(calc.due_date, locale),
          })}
        </p>
        {caveats.length > 0 && (
          // The SHORT wordings, not the calculator's. A history row is a reminder of an answer already read
          // in full; five paragraphs stacked under each of fifty rows is a panel nobody scrolls.
          <ul className="space-y-0.5">
            {caveats.map((c) => (
              <li key={c} className="text-amber-800 dark:text-amber-300">
                {t(`caveatShort.${c}`)}
              </li>
            ))}
          </ul>
        )}
        {authorLine && <p className="text-muted-foreground">{authorLine}</p>}
      </div>
      <Badge variant="outline" className={`text-xs shrink-0 ${urgencyClasses(urgency)}`}>
        {/* `remaining` is null when the stored date cannot be parsed, and that case has no day count to
            interpolate. It used to come back as 0 — the value that means "due today" — so a corrupt row
            rendered a red "Due today" badge: an urgent deadline invented by a bug. */}
        {remaining === null ? t("urgency.unknown") : t(`urgency.${urgency}`, { days: Math.abs(remaining) })}
      </Badge>
    </div>
  );
}

// -----------------------------------------------------------------------------------------------
// Methodology — show the working.
// -----------------------------------------------------------------------------------------------

function MethodologyCard({
  jurisdiction,
  jurisdictionLabel,
  corpusStale,
}: {
  jurisdiction: Jurisdiction;
  jurisdictionLabel: (j: Jurisdiction) => string;
  corpusStale: boolean;
}) {
  const t = useTranslations("courtRules");
  const locale = useLocale();
  const calendar = COURT_CALENDARS[jurisdiction];
  const weekendNames = calendar.weekend.map((d) => t(`weekdays.${d}`)).join(t("listSeparator"));
  const years = [...HOLIDAY_YEARS_COVERED].sort((a, b) => a - b);
  /**
   * The covered years, formatted by `Intl` rather than glued together with a dash.
   *
   * `${a}–${b}` is a bidirectional trap: an en dash is neutral, so inside the RTL run of an Arabic sentence
   * the two Western-digit years around it are laid out right-to-left and "2026–2027" renders as "2027–2026".
   * A coverage window stated backwards is not a cosmetic problem on a page about deadlines. `formatRange`
   * knows the locale's own range separator and its direction, and `useGrouping: false` stops a YEAR being
   * printed as "2,026".
   *
   * The single-year case is kept separate on purpose: `formatRange(x, x)` is specified to render an
   * approximation ("~2026"), which would tell the reader we are unsure which year the holiday table covers.
   */
  const numberFormat = new Intl.NumberFormat(locale === "ar" ? "ar" : locale, { useGrouping: false });
  const yearRange =
    years.length === 0
      ? null
      : years.length === 1
        ? numberFormat.format(years[0])
        : numberFormat.formatRange(years[0], years[years.length - 1]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <Info className="w-4 h-4" aria-hidden="true" />
          {t("methodologyTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs text-muted-foreground">
        <p>{t("methodStartsNextDay")}</p>
        <p>{t("methodRollForward")}</p>
        <p>{t("methodWeekend", { jurisdiction: jurisdictionLabel(jurisdiction), days: weekendNames })}</p>
        <p>
          {yearRange
            ? t("methodHolidays", { years: yearRange })
            : t("methodHolidaysNone")}
        </p>
        {/* The SECOND of the two disclosure sites, and the reason there are two: this panel is the page's
            answer to "where do these dates come from", and the age of the corpus is part of that answer. It
            sits directly above the disclaimer because the two qualify the same thing — the disclaimer says
            confirm every deadline against the instrument, and this says how long it has been since anyone
            here did.
            Deliberately NOT added to the calculator readout as a third site: a line repeated on every single
            result is what trains a reader to stop reading caveats, which would cost the four qualifications
            that ARE specific to the answer in front of them. */}
        <div className="pt-1 border-t">
          <CorpusFreshness stale={corpusStale} />
        </div>
        <p>{t("disclaimer")}</p>
      </CardContent>
    </Card>
  );
}

// -----------------------------------------------------------------------------------------------
// Attach a computed deadline to a real case
// -----------------------------------------------------------------------------------------------

function AttachToCaseDialog({
  rule: ruleProp,
  initialCase,
  defaultEventDate,
  supabase,
  revalidate,
  onRuleRefreshed,
  onRuleDeleted,
  onClose,
  onDone,
  onError,
}: {
  rule: PageRule;
  /** Pre-selected when the dialog was opened as the REPAIR of an affected deadline, so the lawyer does not
   *  have to find the matter the impact panel just named for them. */
  initialCase: CaseListItem | null;
  defaultEventDate: string;
  supabase: SupabaseClient;
  revalidate: (rule: PageRule) => Promise<RuleRevalidation>;
  onRuleRefreshed: (row: CourtRuleListRow) => void;
  onRuleDeleted: (rowId: string) => void;
  onClose: () => void;
  onDone: (message: string, verify?: { href: string; label: string }) => void;
  onError: (message: string, err: { code?: string; message?: string }) => void;
}) {
  const t = useTranslations("courtRules");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  /**
   * The rule this dialog is working from, which is NOT simply the prop.
   *
   * When the pre-write check finds that a colleague has corrected the rule, the dialog adopts the corrected
   * version and shows the recomputed date beside the old one — so the state has to be able to move under the
   * prop. Seeded from the prop and replaced only by that path.
   */
  const [rule, setRule] = useState<PageRule>(ruleProp);
  const [caseQuery, setCaseQuery] = useState("");
  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [caseId, setCaseId] = useState(initialCase?.id ?? "");
  /** The case actually chosen, kept whole. The search result set is replaced on every keystroke, so the id
   *  alone is not enough to keep rendering a label for it — see `pickerCases`. */
  const [selectedCase, setSelectedCase] = useState<CaseListItem | null>(initialCase);
  const [eventDate, setEventDate] = useState(defaultEventDate);
  const [searchFailed, setSearchFailed] = useState(false);
  /** Has the first search come back yet? Three states, not two — see the render branch below. */
  const [searched, setSearched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  /**
   * The refusal shown when the rule changed under the dialog: the date the lawyer was shown, and the date the
   * CURRENT rule produces, side by side — plus the fact that the insert did not happen.
   *
   * A `case_deadlines` row is the durable, shared, consequential artefact this whole feature exists to
   * produce, so an unverified assumption must not be made here. That is the asymmetry with `handleCalculate`,
   * which does NOT block: a calculation is a reading the lawyer interprets, and a write is a claim the firm
   * then relies on for weeks. Requiring an explicit second press is what turns "we silently used a different
   * period" into a decision somebody made.
   */
  const [changedWarning, setChangedWarning] = useState<{ oldDate: string; newDate: string } | null>(null);

  const CASE_SEARCH_LIMIT = 25;

  // Debounced server-side case search, so a firm past the flat-dropdown cap can still reach any case.
  useEffect(() => {
    let cancelled = false;
    const handle = setTimeout(() => {
      // Ask for one past the display limit, so "there are more" is distinguishable from "that is all".
      searchCases(supabase, caseQuery, CASE_SEARCH_LIMIT + 1)
        .then((rows) => {
          if (cancelled) return;
          setCases(rows);
          setSearchFailed(false);
          setSearched(true);
        })
        .catch(() => {
          if (cancelled) return;
          // A FAILED search must never render as "no matching cases" — that presents a wrong output as fact.
          setCases([]);
          setSearchFailed(true);
          setSearched(true);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [supabase, caseQuery]);

  const computed = useMemo(
    () =>
      rule.period
        ? computeDeadline({
            eventDate,
            value: rule.period.value,
            unit: rule.period.unit,
            jurisdiction: rule.jurisdiction,
          })
        : null,
    [rule, eventDate]
  );

  /** Whether the search came back saturated — i.e. there are more matches than the dropdown is showing. */
  const caseSearchTruncated = cases.length > CASE_SEARCH_LIMIT;
  const shownCases = caseSearchTruncated ? cases.slice(0, CASE_SEARCH_LIMIT) : cases;

  /**
   * The options: the current search results PLUS the case already chosen, even when the search has moved on.
   *
   * Both the option list and the label map were built from the search results alone, and `caseId` was never
   * cleared when those results were replaced. So: pick "2026/501", then edit the search box to check another
   * file number, and the chosen case leaves both — Base UI's `resolveSelectedLabel` falls back to
   * `stringifyAsLabel(value)`, so the trigger renders a bare UUID, the case is no longer in the dropdown to
   * re-select or verify, and "Add to case" still writes the deadline onto that original matter. A procedural
   * deadline attached to a case the screen will not name is the kind of wrong that is only found later.
   *
   * The sibling picker in ai/case-classification does exactly this re-injection, with a comment saying why.
   */
  const pickerCases = useMemo(() => {
    if (!selectedCase || shownCases.some((c) => c.id === selectedCase.id)) return shownCases;
    return [selectedCase, ...shownCases];
  }, [shownCases, selectedCase]);

  const caseItems = useMemo(
    () => Object.fromEntries(pickerCases.map((c) => [c.id, `${c.file_number} — ${c.subject}`])),
    [pickerCases]
  );

  /**
   * Where to go and see the row that was just written.
   *
   * A confirmation that a deadline was added is a claim about a table the lawyer cannot see from here, and on
   * the repair path it is a claim that a date they were shown has been REPLACED by a different one. Handing
   * them the matter closes that loop.
   *
   * `?tab=deadlines` is a hint, not a contract: the case page holds its open tab in local state today, so the
   * link lands on the matter either way and gains the deeper target for free if that page ever reads the
   * parameter. A link that works now and works better later is preferable to no link.
   *
   * Null when the case cannot be NAMED. `selectedCase` is what carries the file number, and a bare "open the
   * case" link with no label is not a verification affordance — the reader would have to open it to find out
   * which matter it is, which is the question the link was supposed to answer.
   */
  const verifyLink = (): { href: string; label: string } | undefined =>
    selectedCase
      ? {
          href: `/${locale}/cases/${selectedCase.id}?tab=deadlines`,
          label: selectedCase.file_number,
        }
      : undefined;

  const handleSave = async () => {
    if (saving) return;
    if (!caseId) {
      setFormError(t("errorPickCase"));
      return;
    }
    if (!computed) {
      setFormError(t("errorBadDate"));
      return;
    }
    setSaving(true);
    setFormError(null);

    /**
     * REFUSE THE WRITE ON ANYTHING BUT A CONFIRMED-CURRENT RULE.
     *
     * The strict half of the asymmetry. Three of the four outcomes stop here — changed, deleted, and could
     * not tell — and the reason "could not tell" is grouped with the other two is that this branch is the one
     * place in the feature where a wrong answer becomes a durable fact on somebody's matter that nothing will
     * revisit. A calculation nobody can confirm can be shown with a caveat; a deadline nobody can confirm
     * cannot be written with one, because the caveat lives on a screen that closes and the date does not.
     *
     * The re-confirm is what makes the changed case usable rather than merely blocked: the recomputed date is
     * shown beside the one the lawyer was reading, `rule` adopts the current version, and a second press
     * writes THAT — an explicit decision, made with both numbers visible.
     */
    if (rule.rowId && !changedWarning) {
      const check = await revalidate(rule);
      if (check.kind === "deleted") {
        onRuleDeleted(rule.rowId);
        setSaving(false);
        setFormError(t("errorRuleDeleted"));
        return;
      }
      if (check.kind === "changed") {
        onRuleRefreshed(check.row);
        const fresh = projectFirmRule(check.row);
        setRule(fresh);
        setSaving(false);
        const recomputed = fresh.period
          ? computeDeadline({
              eventDate,
              value: fresh.period.value,
              unit: fresh.period.unit,
              jurisdiction: fresh.jurisdiction,
            })
          : null;
        // A colleague can also have REMOVED the time limit. There is then no new date to offer and no
        // deadline to attach at all, so this reports the change and stops rather than inviting a second press
        // that could only fail.
        if (!recomputed) {
          setFormError(t("errorRuleChanged"));
          return;
        }
        setChangedWarning({ oldDate: computed.dueDate, newDate: recomputed.dueDate });
        return;
      }
      if (check.kind === "unknown") {
        setSaving(false);
        const msg = friendlyRuleError(check.error, t);
        setFormError(msg);
        onError(msg, check.error);
        return;
      }
    }

    const title = localizedRuleTitle(rule, locale) || rule.titleEn || rule.titleAr;
    const sourceKey = deadlineSourceKey(rule.key, eventDate);
    // The caveats travel with the deadline. `case_deadlines` stores a bare date, and a date cannot say that
    // the limit runs from the TIME of the event, or that it expires at midday because the court's Friday
    // counter shuts early. The dialog warns about both; the durable row a colleague reads weeks later did
    // not, so the least certain results reached the case tab looking exactly like the most certain ones.
    // The sibling history table stores `holidays_complete` for precisely this reason.
    const caveatText = computed.caveats
      .map((c) =>
        c === "rolled_forward"
          ? t("caveatRolledForward", { raw: formatIsoDay(computed.rawDueDate, locale) })
          : t(`caveat_${c}`)
      )
      .join(" ");
    const description = [
      t("deadlineDescription", {
        // The rule in the READER'S language, and the date in the reader's format. This interpolated the raw
        // English title and a bare `YYYY-MM-DD` into a sentence written in whichever locale the attaching
        // lawyer was working in, so an Arabic description carried an English rule name and an ISO date that
        // no other date on the product is rendered as. `localizedRuleTitle` is the same fallback every other
        // surface uses, and `formatIsoDay` the same formatter.
        //
        // Neither touches `source_key`. That value is the deduplication identity, it is built from the raw
        // event date, and localizing it would make the same obligation added from /en and from /ar two
        // different rows — the §9 cross-language identity trap, in a feature with no model call in it.
        rule: localizedRuleTitle(rule, locale) || rule.titleEn || rule.titleAr,
        event: formatIsoDay(eventDate, locale) || eventDate,
      }),
      caveatText,
    ]
      .filter(Boolean)
      .join(" ");

    /**
     * PROVENANCE TRAVELS WITH THE DEADLINE (00036).
     *
     * On the case Deadlines tab a trainee's typed note and a primary-verified federal article render as the
     * same grey line with no source to click, because the row recorded none of what this page knew when it
     * wrote it. These three columns are the fix, and they are written from `rule` — the version that was
     * actually verified moments ago, not the one the dialog opened on.
     *
     * `source_url` goes through `isSafeSourceUrl` before it is STORED, not only before it is rendered. The
     * column carries its own scheme CHECK, but that constraint is added NOT VALID, so a row that predates it
     * is not covered — and a stored `javascript:` URL rendered as a link on the case tab is a stored-XSS
     * vector aimed at a colleague. Refusing it on the way in means the tab can trust what it reads.
     */
    const provenance = {
      source_origin: rule.isOfficial ? "builtin" : "firm",
      source_url: isSafeSourceUrl(rule.sourceUrl) ? rule.sourceUrl : null,
      source_verification: rule.verification,
    };
    const base = {
      case_id: caseId,
      title,
      description,
      due_date: computed.dueDate,
      deadline_type: rule.category,
      source: rule.citation || null,
      status: "pending",
      source_feature: DEADLINE_SOURCE_FEATURE,
      source_key: sourceKey,
    };

    // 00036 IS NOT APPLIED EVERYWHERE. Migrations here are applied by hand, so a database one behind would
    // reject this insert outright with 42703/PGRST204 and the lawyer would lose the deadline over a field
    // that only enriches it. Retry without the three columns: losing the provenance is a real loss, losing
    // the filing date is a worse one. The same fallback guards the repair below — see the note there.
    let { error } = await supabase.from("case_deadlines").insert({ ...base, ...provenance });
    if (isMissingColumn(error)) {
      ({ error } = await supabase.from("case_deadlines").insert(base));
    }

    if (error) {
      // 23505 is the 00031 D duplicate guard: a row for this rule and this event date is already on this
      // case. USUALLY that means a double-click, and reporting an error would teach the lawyer to distrust a
      // correct result — but "usually" was doing far too much work here.
      //
      // A rule's identity survives an edit of its CONTENT (`rule.key` is the row UUID, or a catalogue
      // literal that a corrected period ships unchanged). So the other way to reach this branch is: the rule
      // was wrong, someone fixed it from 30 days to 60, and they are re-attaching it to put the corrected
      // date on the matter. The insert collided, the dialog announced "That deadline is already on this
      // case", and the case kept the date computed from the period that was WRONG — affirmatively confirmed
      // to the person who had just corrected it. There is no other UPDATE path to this table, so nothing
      // ever repaired it.
      //
      // Read the stored row and compare. Same date: it really was a duplicate, say so. Different date: the
      // obligation moved, so update it and say THAT instead. Two round trips only on the collision path.
      if (error.code === "23505") {
        const { data: existing, error: readErr } = await supabase
          .from("case_deadlines")
          .select("id, due_date, status")
          .eq("case_id", caseId)
          .eq("source_feature", DEADLINE_SOURCE_FEATURE)
          .eq("source_key", sourceKey)
          .maybeSingle();

        // THREE outcomes, not two: repaired, genuinely already correct, and COULD NOT TELL.
        //
        // The third was folded into the second. Everything hung off one condition — read succeeded AND a row
        // came back AND its date differs — and every other combination fell through to "That deadline is
        // already on this case", announced as a success. So a verification SELECT that failed (a statement
        // timeout, a dropped connection, an expired JWT, a 42501 after a grant change) or that matched no row
        // at all confirmed a stored date NOBODY had read, on the one path where the stored date is under
        // suspicion — the exact failure this branch was written to remove, surviving on its error arm, with
        // no banner and no beacon. A verification that did not happen cannot license the claim the
        // verification was for.
        if (readErr || !existing) {
          setSaving(false);
          // `errorDuplicateUnverified` is the FALLBACK: it says the deadline is on the case but its date may
          // not be the one on screen, and points at the Deadlines tab, which is what the lawyer can act on
          // when nothing more specific is known. A recognised code (a lost grant, a missing migration) is
          // more useful than that, and `friendlyRuleError` prefers it.
          const msg = friendlyRuleError(readErr, t, "errorDuplicateUnverified");
          setFormError(msg);
          onError(
            msg,
            readErr ?? {
              code: error.code,
              message: "duplicate reported but no stored deadline could be read back",
            }
          );
          return;
        }

        if (existing.due_date !== computed.dueDate) {
          // A completion refers to an obligation, not to a row. Once the due date moves, "done" was ticked
          // against a date that no longer exists — so leaving `status` alone made a corrected deadline
          // reappear as Done against the NEW, later, still-unmet date, with the urgency countdown on the
          // case tab suppressed because the case page renders a done deadline as settled. The status is
          // reset unconditionally rather than only when it reads 'done': 'cancelled' is the same claim about
          // the same superseded obligation, and re-attaching the rule is an affirmative act of putting this
          // deadline back on the matter. One write, one enforcement point, no second path to keep in step.
          const wasSettled = existing.status !== "pending";
          // `.select().single()` is not decoration. supabase-js reports `{ error: null }` for an UPDATE that
          // matched NO row, so between the read above and this write the deadline could be deleted — directly,
          // or by its case cascading — and this branch would announce the corrected date while nothing at all
          // was stored. That is the same "reported as done while the matter keeps the wrong answer" shape this
          // whole branch exists to remove, merely behind a race rather than a certainty. Asking for the row
          // back turns the empty match into PGRST116, which lands on the error path below. The rule editor
          // already writes this way; this call site was the one that did not.
          //
          // `deadline_type` is written too. The INSERT sets it from `rule.category`, so leaving it out meant a
          // rule whose category had been corrected kept the superseded classification while everything else on
          // the row was repaired. Nothing renders that column today, which is exactly why it would have gone
          // unnoticed until something did.
          //
          // THE PROVENANCE GOES HERE TOO, and this is the second call site of the pair the comment above is
          // about. The insert writes the three 00036 columns; a repair that omitted them would leave a
          // deadline whose date, title, source and category had all been corrected still carrying the
          // ORIGINAL rule's origin and verification — and this is precisely the path a corrected rule takes,
          // so the stalest possible provenance would sit on the freshest possible date. That is the same
          // one-object-two-writers shape the note above records for `deadline_type`, one field along.
          const repair = {
            title,
            description,
            due_date: computed.dueDate,
            deadline_type: rule.category,
            source: rule.citation || null,
            status: "pending",
          };
          let updErr: { code?: string; message?: string } | null = null;
          {
            const first = await supabase
              .from("case_deadlines")
              .update({ ...repair, ...provenance })
              .eq("id", existing.id)
              .select("id")
              .single();
            updErr = first.error;
            // Same fallback as the insert, and needed for the same reason — plus one specific to this path:
            // PGRST116 (no row matched) must NOT be retried, because retrying a write that legitimately
            // matched nothing would turn a race we detect into one we hide. `isMissingColumn` matches only
            // the two schema codes.
            if (isMissingColumn(updErr)) {
              const retry = await supabase
                .from("case_deadlines")
                .update(repair)
                .eq("id", existing.id)
                .select("id")
                .single();
              updErr = retry.error;
            }
          }
          setSaving(false);
          if (updErr) {
            const msg = friendlyRuleError(updErr, t);
            setFormError(msg);
            onError(msg, updErr);
            return;
          }
          const updated = t("announceDeadlineUpdated", { date: formatIsoDay(computed.dueDate, locale) });
          // Reopening a deadline someone had closed is a change to THEIR work, so it is announced rather
          // than done quietly — a lawyer who ticked this off needs to know it is outstanding again.
          onDone(wasSettled ? `${updated} ${t("announceDeadlineReopened")}` : updated, verifyLink());
          return;
        }

        setSaving(false);
        onDone(t("announceDeadlineAlreadyThere"), verifyLink());
        return;
      }
      setSaving(false);
      const msg = friendlyRuleError(error, t);
      setFormError(msg);
      onError(msg, error);
      return;
    }
    setSaving(false);
    onDone(t("announceDeadlineAdded", { date: formatIsoDay(computed.dueDate, locale) }), verifyLink());
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("addToCaseTitle")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="p-3 bg-muted/50 rounded-md space-y-1">
            <BidiText className="text-sm text-foreground" text={localizedRuleTitle(rule, locale)} />
            {/* THE FIRST of the three provenance surfaces, and the one that made the extraction necessary.
                This dialog writes a permanent row onto a matter; it showed the citation as bare text with no
                link, no verification grading and no firm badge, so the screen where a rule is COMMITTED said
                less about it than the screen where it is merely browsed. */}
            <RuleProvenance rule={rule} />
            {/* And the provenance of the WORDS, here as well as in the page header, because `handleSave`
                writes the localized rule title straight into `case_deadlines.title` — a durable row a
                colleague reads weeks later, stripped of the citation that qualified it. The person choosing
                to create that row is the person who needs to know the English is an unofficial rendering and
                the Arabic was written for this product. */}
            <p className="text-xs text-muted-foreground">{t("textProvenance")}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="cr-case-search">{tCommon("search")}</Label>
            <Input
              id="cr-case-search"
              value={caseQuery}
              onChange={(e) => setCaseQuery(e.target.value)}
              placeholder={t("caseSearchPlaceholder")}
            />
            {/* THREE states, not two. `searchFailed` already separated failure from empty, but nothing
                separated NOT-YET-LOADED from empty: `cases` starts [] and the search is debounced 250ms, so
                every open of this dialog stated as fact — for the debounce plus a round trip, longer on a
                slow connection — that the firm has no matching cases. A definite claim about someone's data,
                made before any of it was read. */}
            {searchFailed ? (
              <p className="text-xs text-red-700 dark:text-red-300" role="alert">
                {t("errorCaseSearch")}
              </p>
            ) : !searched ? (
              <p className="text-xs text-muted-foreground" role="status">
                {tCommon("loading")}
              </p>
            ) : cases.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t("noCases")}</p>
            ) : caseSearchTruncated ? (
              /* The third capped list in this feature, and the only one that had no notice — while the two
                 beside it (firm rules, history) both carry one. A saturated result set looked identical to a
                 complete one. */
              <p className="text-xs text-muted-foreground">
                {t("caseSearchTruncated", { limit: CASE_SEARCH_LIMIT })}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="cr-case">{t("caseLabel")}</Label>
            {/* Base UI <SelectValue> renders the raw VALUE unless the root is given an items map — our
                values are UUIDs, so without it the trigger shows a UUID. */}
            <Select
              items={caseItems}
              value={caseId}
              onValueChange={(v) => {
                const id = v ?? "";
                setCaseId(id);
                // Remember the whole case, not just its id: the search results it came from are replaced on
                // the next keystroke, and the label has to survive that.
                setSelectedCase(pickerCases.find((c) => c.id === id) ?? null);
                // The re-confirm was granted for a specific write. Change the matter and it is a different
                // write, so the confirmation is withdrawn and the pre-write check runs again — otherwise a
                // press confirmed against one case would carry over to another.
                setChangedWarning(null);
              }}
            >
              <SelectTrigger id="cr-case">
                <SelectValue placeholder={t("casePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {pickerCases.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.file_number} — {c.subject}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="cr-attach-date">{t("eventDate")}</Label>
            <Input
              id="cr-attach-date"
              type="date"
              value={eventDate}
              onChange={(e) => {
                setEventDate(e.target.value);
                // Same reasoning as the case picker: a new event date is a different obligation under
                // `deadlineSourceKey`, and the numbers in the warning describe the old one.
                setChangedWarning(null);
              }}
            />
          </div>

          {/* THE RE-CONFIRM. Both dates, side by side, and the fact that nothing has been written yet. A
              dialog that silently swapped in the corrected period would be the same defect wearing the fix's
              clothes: the lawyer would have read one date and the matter would carry another. */}
          {changedWarning && (
            <div
              className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
              role="alert"
            >
              <p className="font-medium">{t("attachRuleChangedTitle")}</p>
              <p className="text-xs mt-1">
                {t("attachRuleChangedBody", {
                  newDate: formatIsoDay(changedWarning.newDate, locale),
                  oldDate: formatIsoDay(changedWarning.oldDate, locale),
                })}
              </p>
            </div>
          )}

          {computed ? (
            <div className="rounded-md border p-3 text-sm">
              <p className="text-foreground">
                {t("deadlineIs", { date: formatIsoDay(computed.dueDate, locale) })}
              </p>
              {computed.caveats.length > 0 && (
                <ul className="mt-1 space-y-1">
                  {computed.caveats.map((c) => (
                    <li key={c} className="text-xs text-amber-800 dark:text-amber-300">
                      {c === "rolled_forward"
                        ? t("caveatRolledForward", { raw: formatIsoDay(computed.rawDueDate, locale) })
                        : t(`caveat_${c}`)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="text-xs text-amber-800 dark:text-amber-300">{t("errorBadDate")}</p>
          )}

          {formError && (
            <p className="text-sm text-red-700 dark:text-red-300" role="alert">
              {formError}
            </p>
          )}

          <DialogFooter className="gap-3 sm:gap-3">
            <Button
              className={`flex-1 ${saving ? "opacity-50" : ""}`}
              aria-disabled={saving}
              onClick={handleSave}
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : t("addToCase")}
            </Button>
            <Button variant="outline" onClick={onClose}>
              {tCommon("cancel")}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// -----------------------------------------------------------------------------------------------
// Firm rule editor
// -----------------------------------------------------------------------------------------------

const PERIOD_UNITS: readonly PeriodUnit[] = [
  "calendar_days",
  "working_days",
  "hours",
  "months",
  "years",
] as const;

function RuleEditorDialog({
  mode,
  rule,
  defaultJurisdiction,
  supabase,
  onRuleRefreshed,
  onRuleDeleted,
  onClose,
  onSaved,
  onError,
}: {
  mode: "create" | "edit";
  rule: PageRule | null;
  defaultJurisdiction: Jurisdiction;
  supabase: SupabaseClient;
  onRuleRefreshed: (row: CourtRuleListRow) => void;
  onRuleDeleted: (rowId: string) => void;
  onClose: () => void;
  /** `materialChange` is true when the saved diff touched the period, its unit or the jurisdiction — the
   *  three fields that change what the rule MEANS and therefore what every deadline already computed from it
   *  should have said. See the impact panel. */
  onSaved: (row: CourtRuleListRow, mode: "create" | "edit", materialChange: boolean) => void;
  onError: (message: string, err: { code?: string; message?: string }, mode: "create" | "edit") => void;
}) {
  const t = useTranslations("courtRules");
  const tCommon = useTranslations("common");

  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>(rule?.jurisdiction ?? defaultJurisdiction);
  const [category, setCategory] = useState<RuleCategory>(rule?.category ?? "filing");
  // Seeded from the rule being edited, and from the DEFAULT on create — never from "all", which is a filter
  // state and not a subject. A firm row written before 00040 arrives here already defaulted by `subjectOf`
  // in `projectFirmRule`, so the form shows what the filter shows rather than an empty control.
  const [subject, setSubject] = useState<Subject>(rule?.subject ?? "civil_commercial");
  const [titleEn, setTitleEn] = useState(rule?.titleEn ?? "");
  const [titleAr, setTitleAr] = useState(rule?.titleAr ?? "");
  const [citation, setCitation] = useState(rule?.citation ?? "");
  const [sourceUrl, setSourceUrl] = useState(rule?.sourceUrl ?? "");
  const [periodValue, setPeriodValue] = useState(rule?.period ? String(rule.period.value) : "");
  const [periodUnit, setPeriodUnit] = useState<PeriodUnit | "">(rule?.period?.unit ?? "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  /**
   * The concurrency token this form is editing AGAINST, and the version of the rule its diff is measured
   * from. Both move when the dialog adopts a colleague's save.
   *
   * `updatedAt` is what the guarded UPDATE sends as its precondition. It starts as the value the LIST was
   * holding, which may already be minutes old, and is replaced by the re-read below — that is what shrinks
   * the conflict window from the lifetime of the tab to the lifetime of the dialog.
   */
  const [baseUpdatedAt, setBaseUpdatedAt] = useState<string | null>(rule?.updatedAt ?? null);
  const [baseRule, setBaseRule] = useState<PageRule | null>(rule);
  // Mirrored for the same reason as `formRef`: `applyCurrent` needs the CURRENT baseline to diff against,
  // and taking it as a dependency would rebuild the callback every time it sets a new one.
  const baseRuleRef = useRef<PageRule | null>(rule);
  useEffect(() => {
    baseRuleRef.current = baseRule;
  });
  /**
   * The live form values, mirrored into a ref.
   *
   * `applyCurrent` below has to compare what is on screen against the baseline it was seeded from, and it is
   * called from an effect. Reading the state variables directly would put all eight in that callback's
   * dependency array, so the effect would re-run — and re-fetch — on every keystroke. A ref updated during
   * render keeps the callback stable while still letting it see what the user has actually typed.
   */
  const formRef = useRef({
    jurisdiction, category, titleEn, titleAr, citation, sourceUrl, periodValue, periodUnit,
  });
  // Synced in an effect, not during render: writing a ref while rendering is what `react-hooks/refs`
  // forbids, and under concurrent rendering a render that is thrown away would otherwise leave the ref
  // holding values no user ever saw. No dependency array — it must track EVERY render. `applyCurrent` only
  // reads this after an awaited round trip, so it always sees a committed value.
  useEffect(() => {
    formRef.current = {
      jurisdiction, category, titleEn, titleAr, citation, sourceUrl, periodValue, periodUnit,
    };
  });

  /**
   * Which fields did the COLLEAGUE change, out of the ones the user had also edited?
   *
   * Rendered so the conflict is reviewable. `errorRuleChanged` tells the user their copy was superseded;
   * without this they are told to "review it and save again" with nothing to review, which is what made the
   * first version of this fix ineffective — see `applyCurrent`.
   */
  const [conflictFields, setConflictFields] = useState<string[]>([]);
  const markDirty = useCallback(() => {}, []);

  /**
   * SEED THE FORM FROM THE SERVER, not from the list.
   *
   * The list is a snapshot taken when the page loaded, and on a shared catalogue it can be hours old. Opening
   * the editor on it means the payload carries every field as it was THEN — so correcting a typo in the
   * citation would send a stale `period_value` along with it and silently undo a colleague's correction,
   * without either of them ever seeing a conflict. The guarded write below makes that impossible; this makes
   * it unlikely, by shrinking the window a conflict can open in from the tab's lifetime to the dialog's.
   *
   * Fetch and apply are split, and the apply is guarded on `dirtyRef`: the read is one round trip, and a user
   * who has already started typing must keep what they typed. It falls back to the cached values on failure
   * rather than blocking the edit — the precondition still protects the write, so the cost of a failed
   * re-read is a conflict the user is told about at save time instead of at open time.
   */
  // Hoisted to a scalar rather than read off `rule` inside the callback. Reading `rule.rowId` in the body
  // makes the React Compiler infer a dependency on the whole `rule` object, which does not match the
  // narrower `rule?.rowId` in the dep array, and it then declines to optimise the component at all
  // (react-hooks/preserve-manual-memoization). The id is the only thing the fetch needs.
  const editRowId = mode === "edit" ? rule?.rowId ?? null : null;

  const fetchCurrent = useCallback(async () => {
    if (!editRowId) return null;
    const { data, error } = await supabase
      .from("court_rules")
      .select(COURT_RULE_COLS)
      .eq("id", editRowId)
      .maybeSingle();
    if (error || !data) return null;
    return data as CourtRuleListRow;
  }, [supabase, editRowId]);

  /**
   * Adopt a colleague's version of the rule, FIELD BY FIELD.
   *
   * The first version of this adopted the token unconditionally and held every field back whenever the form
   * was dirty. That is precisely backwards, and it disarmed the guard it was part of. The payload sends all
   * eight fields, so a form still holding mount-time values for the seven the user never looked at, now
   * carrying the colleague's token, passes the precondition and overwrites their correction — reported as a
   * successful save. Two different routes reached it: typing one character during the open-time round trip,
   * and the PGRST116 branch after a first save was correctly refused. The token has to travel WITH the
   * values it vouches for, or it vouches for nothing.
   *
   * So the merge is three-way, measured against the baseline the form was seeded from — which is the only
   * thing that can distinguish "the user changed this" from "the user never touched it":
   *
   *   • form value === old baseline  → the user did not touch it → take the colleague's value.
   *   • form value !== old baseline  → the user edited it → keep theirs. If the colleague changed the SAME
   *     field, that is a real conflict: keep the user's edit (never discard typing) but name the field so
   *     they can see what they are about to overwrite before pressing Save again.
   *
   * Only then is the token adopted, and by then every field on screen is either the user's deliberate edit
   * or the colleague's current value. There is nothing stale left for it to vouch for.
   */
  const applyCurrent = useCallback(
    (row: CourtRuleListRow | null) => {
      if (!row) return;
      const fresh = projectFirmRule(row);
      const prev = baseRuleRef.current;
      const form = formRef.current;

      if (prev) {
        const clashes: string[] = [];
        const reconcile = <T,>(
          field: string,
          formValue: T,
          prevValue: T,
          freshValue: T,
          setter: (v: T) => void
        ) => {
          const userEdited = formValue !== prevValue;
          const theyEdited = freshValue !== prevValue;
          if (!userEdited) setter(freshValue);
          else if (theyEdited) clashes.push(field);
        };

        reconcile("jurisdiction", form.jurisdiction, prev.jurisdiction, fresh.jurisdiction, setJurisdiction);
        reconcile("category", form.category, prev.category, fresh.category, setCategory);
        reconcile("titleEn", form.titleEn, prev.titleEn, fresh.titleEn, setTitleEn);
        reconcile("titleAr", form.titleAr, prev.titleAr, fresh.titleAr, setTitleAr);
        reconcile("citation", form.citation, prev.citation, fresh.citation, setCitation);
        reconcile("sourceUrl", form.sourceUrl, prev.sourceUrl ?? "", fresh.sourceUrl ?? "", setSourceUrl);
        reconcile(
          "periodValue",
          form.periodValue,
          prev.period ? String(prev.period.value) : "",
          fresh.period ? String(fresh.period.value) : "",
          setPeriodValue
        );
        reconcile(
          "periodUnit",
          form.periodUnit,
          prev.period?.unit ?? "",
          fresh.period?.unit ?? "",
          setPeriodUnit as (v: PeriodUnit | "") => void
        );
        setConflictFields(clashes);
      } else {
        // No baseline to measure against (a create, or a first seed): take the server's version wholesale.
        setJurisdiction(fresh.jurisdiction);
        setCategory(fresh.category);
        setSubject(fresh.subject);
        setTitleEn(fresh.titleEn);
        setTitleAr(fresh.titleAr);
        setCitation(fresh.citation);
        setSourceUrl(fresh.sourceUrl ?? "");
        setPeriodValue(fresh.period ? String(fresh.period.value) : "");
        setPeriodUnit(fresh.period?.unit ?? "");
      }

      setBaseRule(fresh);
      setBaseUpdatedAt(row.updated_at ?? null);
      onRuleRefreshed(row);
    },
    [onRuleRefreshed]
  );

  useEffect(() => {
    let cancelled = false;
    fetchCurrent().then((row) => {
      if (!cancelled) applyCurrent(row);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchCurrent, applyCurrent]);

  const jurisdictionItems = Object.fromEntries(JURISDICTIONS.map((j) => [j, t(`jurisdictions.${j}`)]));
  const categoryItems = Object.fromEntries(RULE_CATEGORIES.map((c) => [c, t(`categories.${c}`)]));
  const subjectItems = Object.fromEntries(SUBJECTS.map((s) => [s, t(`subjects.${s}`)]));
  const unitItems: Record<string, string> = {
    "": t("periodNone"),
    ...Object.fromEntries(PERIOD_UNITS.map((u) => [u, t(`periodUnitNames.${u}`)])),
  };

  const handleSave = async () => {
    if (saving) return;
    // Validated here AND in the database (00031 B). The page is the affordance; the CHECK constraints are
    // the enforcement, because a direct PostgREST call with the public anon key never sees this function.
    if (!titleEn.trim() && !titleAr.trim()) {
      setFormError(t("errorTitleRequired"));
      return;
    }
    // Normalise rather than merely accept/reject. The database's CHECK is `~ '^https?://[^[:space:]]+$'`,
    // and Postgres `~` is case-SENSITIVE and rejects whitespace — while `new URL()` lowercases the scheme
    // and percent-encodes spaces. So `HTTPS://www.difccourts.ae/rules`, which is what copying a link out of
    // several browsers gives you, passed the client check and was then refused by the database with 23514,
    // surfacing as the field-less "Something in that rule is not valid." — and `errorBadUrl`, the message
    // written for exactly this, could never fire. Storing the PARSED form makes the two agree by
    // construction instead of by two validators being kept in step by hand.
    const normalizedUrl = sourceUrl.trim() ? normalizeSourceUrl(sourceUrl) : null;
    if (sourceUrl.trim() && !normalizedUrl) {
      setFormError(t("errorBadUrl"));
      return;
    }
    const value = periodValue.trim() === "" ? null : Number(periodValue);
    if (value !== null && (!Number.isInteger(value) || value <= 0 || value > 3650)) {
      setFormError(t("errorBadPeriod"));
      return;
    }
    // A period is a (magnitude, unit) pair or it is nothing — half of one is unrenderable.
    if ((value === null) !== (periodUnit === "")) {
      setFormError(t("errorPeriodPair"));
      return;
    }

    setSaving(true);
    setFormError(null);

    const payload = {
      // `title` is the ENGLISH column, and it holds English or it holds nothing.
      //
      // It used to be `titleEn.trim() || titleAr.trim()`, which copied the Arabic text into it for an
      // Arabic-only rule. That is not merely untidy: the read-back maps `titleEn: r.title`, so re-opening
      // Edit pre-filled the LTR "Rule text (English)" box with Arabic, and a lawyer who then corrected only
      // the Arabic box saved with `titleEn` still holding the SUPERSEDED text — rewriting `title` to it.
      // From that point /en rendered the old wording of the rule, /ar rendered the new one, the card printed
      // both as primary and secondary lines, a deadline attached from /en was titled with the stale text,
      // and `rule_title` snapshotted it into history. For a rule whose text carries the period ("appeal
      // within 60 days"), that is a wrong procedural statement on the English surface with nothing to
      // signal it.
      //
      // `title` is NOT NULL but '' is storable, and 00031's CHECK only requires text in ONE language, so an
      // empty English column is a legal row. The cross-language fallback belongs at RENDER time, where
      // `localizedRuleTitle` already does it, not baked into storage where it cannot be undone.
      title: titleEn.trim(),
      title_ar: titleAr.trim() || null,
      citation: citation.trim() || null,
      source_url: normalizedUrl,
      jurisdiction,
      category,
      // Always written, never left to the column default. The default exists for a row this app did not
      // create; a row this dialog DID create has an answer, because the field is on the form and the form
      // starts at civil_commercial. Relying on the default here would make an edit that clears the field
      // indistinguishable from one that never had it.
      subject,
      period_value: value,
      period_unit: periodUnit === "" ? null : periodUnit,
      // Never TRUE from this dialog: "official" means the verified built-in corpus, and a firm marking its
      // own note as official would launder an unverified rule into one the UI vouches for.
      is_official: false,
    };

    /**
     * THE PRECONDITION. `updated_at` is written by the database's own BEFORE UPDATE trigger and never by this
     * app, so it is a token the client cannot forge and the server always moves — which makes it exactly the
     * right thing to match on.
     *
     * `.is` rather than `.eq` for a NULL token: PostgREST renders `.eq(col, null)` as `col=eq.null`, and SQL
     * equality against NULL is never true, so a row whose `updated_at` is null (possible — the column is
     * nullable) would fail its own precondition every time and the rule would become permanently unsavable.
     * The two operators are not interchangeable and the failure is invisible in the happy case.
     */
    const guarded = () => {
      const q = supabase.from("court_rules").update(payload).eq("id", rule!.rowId!);
      return baseUpdatedAt === null ? q.is("updated_at", null) : q.eq("updated_at", baseUpdatedAt);
    };

    const { data, error } =
      mode === "create"
        ? await supabase.from("court_rules").insert(payload).select(COURT_RULE_COLS).single()
        : await guarded().select(COURT_RULE_COLS).single();

    if (error) {
      /**
       * PGRST116 — no row came back — means the precondition failed, and that is ALL it means. Two entirely
       * different things produce it, and they need opposite words: a colleague saved over this rule (review
       * theirs and save again) or a colleague deleted it (there is nothing to save into). The precondition
       * cannot tell them apart, which is why shipping it alone would have replaced one dishonest message
       * with another — today a colleague's DELETE surfaces as "Could not save. Try again.", advice that can
       * never work.
       *
       * So ask. One extra round trip, only on the conflict path.
       */
      if (mode === "edit" && error.code === "PGRST116") {
        const { data: current, error: readErr } = await supabase
          .from("court_rules")
          .select(COURT_RULE_COLS)
          .eq("id", rule!.rowId!)
          .maybeSingle();

        if (!readErr && current) {
          // Changed. The dialog STAYS OPEN carrying everything the user typed — losing their work to report a
          // conflict would be its own data loss — and adopts the colleague's version through the SAME
          // three-way merge the open-time seed uses.
          //
          // Routing through `applyCurrent` rather than setting the baseline directly is the whole fix. The
          // direct version adopted the token while leaving the form holding mount-time values for every
          // field the user had not edited, so the second press passed the precondition and silently reverted
          // the colleague — a lost update reported as a successful save, which is the defect this branch is
          // guarding against, one step further along. The merge takes their values for the fields the user
          // never touched, keeps the user's edits, and names any field both of them changed.
          const row = current as CourtRuleListRow;
          setSaving(false);
          applyCurrent(row);
          setFormError(t("errorRuleChanged"));
          return;
        }
        if (!readErr && !current) {
          // Deleted. There is no version to reconcile with and nothing a second press could accomplish, so
          // the dialog closes and the parent drops the rule and states what happened.
          setSaving(false);
          onRuleDeleted(rule!.rowId!);
          return;
        }
        // The re-read itself failed, so we still do not know which of the two happened — and saying either
        // would be a guess. Fall through to the generic mapping, which at least reports the code we did get.
        setSaving(false);
        const msg = friendlyRuleError(readErr, t);
        setFormError(msg);
        onError(msg, readErr ?? error, mode);
        return;
      }
      setSaving(false);
      const msg = friendlyRuleError(error, t);
      setFormError(msg);
      onError(msg, error, mode);
      return;
    }
    setSaving(false);
    const row = data as CourtRuleListRow;
    // Does this save change what the rule MEANS? Only three fields do — the period, its unit and the
    // jurisdiction, which between them decide every date the rule produces. Measured against `baseRule`, the
    // version this form was actually editing (the re-read one where there was one), so adopting a colleague's
    // change and then saving on top of it reports the diff from THEIR version rather than from a stale one.
    // A create has nothing behind it to have changed.
    const materialChange =
      mode === "edit" &&
      baseRule !== null &&
      (payload.period_value !== (baseRule.period?.value ?? null) ||
        payload.period_unit !== (baseRule.period?.unit ?? null) ||
        payload.jurisdiction !== baseRule.jurisdiction);
    onSaved(row, mode, materialChange);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? t("addRule") : t("editRule")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cr-jur">{t("jurisdictionLabel")}</Label>
              <Select
                items={jurisdictionItems}
                value={jurisdiction}
                onValueChange={(v) => {
                  markDirty();
                  setJurisdiction((v as Jurisdiction) ?? "dubai");
                }}
              >
                <SelectTrigger id="cr-jur">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JURISDICTIONS.map((j) => (
                    <SelectItem key={j} value={j}>
                      {t(`jurisdictions.${j}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cr-cat">{t("categoryLabel")}</Label>
              <Select
                items={categoryItems}
                value={category}
                onValueChange={(v) => {
                  markDirty();
                  setCategory((v as RuleCategory) ?? "filing");
                }}
              >
                <SelectTrigger id="cr-cat">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RULE_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {t(`categories.${c}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {/* WITHOUT THIS FIELD THE SUBJECT FILTER WOULD BE HALF A FEATURE. A firm could see that the
                built-in corpus separates personal status from civil and commercial, and could never file its
                own rule as anything but the default — so its rules would sit under "Civil & commercial"
                whatever they were about, and the filter would quietly lie about them. A control that reads a
                column nobody can write is the same defect as a button that does nothing. */}
            <div className="space-y-2">
              <Label htmlFor="cr-subject-edit">{t("subjectFilterLabel")}</Label>
              <Select
                items={subjectItems}
                value={subject}
                onValueChange={(v) => {
                  markDirty();
                  setSubject((v as Subject) ?? "civil_commercial");
                }}
              >
                <SelectTrigger id="cr-subject-edit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUBJECTS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(`subjects.${s}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Paired EN/AR inputs, each pinned to its own direction — the §5 template-editor pattern. A firm
              may author in one language only; the renderer falls back rather than showing a blank. */}
          <div className="space-y-2">
            <Label htmlFor="cr-title-en">{t("ruleTextEn")}</Label>
            <Textarea
              id="cr-title-en"
              dir="ltr"
              rows={2}
              maxLength={300}
              value={titleEn}
              onChange={(e) => {
                markDirty();
                setTitleEn(e.target.value);
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cr-title-ar">{t("ruleTextAr")}</Label>
            <Textarea
              id="cr-title-ar"
              dir="rtl"
              rows={2}
              maxLength={300}
              value={titleAr}
              onChange={(e) => {
                markDirty();
                setTitleAr(e.target.value);
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cr-citation">{t("citationLabel")}</Label>
              {/* `dir="auto"`, not `ltr`. A citation is normally a Latin-script instrument name, which is
                  why the field was pinned — but a firm authoring its own rule may perfectly well cite in
                  Arabic, and a hard `ltr` puts their trailing punctuation and bracketed article numbers at
                  the wrong end of the line while they type it. `auto` lets the first strong character in the
                  field decide, which gets both cases right without the page having to know which one it is.
                  The paired title boxes above stay PINNED, and that is not an inconsistency: each of those is
                  a named language column, so its direction is a fact about the field rather than about its
                  contents. */}
              <Input
                id="cr-citation"
                dir="auto"
                maxLength={300}
                value={citation}
                onChange={(e) => {
                  markDirty();
                  setCitation(e.target.value);
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cr-url">{t("sourceUrlLabel")}</Label>
              <Input
                id="cr-url"
                type="url"
                dir="ltr"
                maxLength={500}
                placeholder="https://"
                value={sourceUrl}
                onChange={(e) => {
                  markDirty();
                  setSourceUrl(e.target.value);
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cr-period-value">{t("periodValueLabel")}</Label>
              <Input
                id="cr-period-value"
                type="number"
                min={1}
                max={3650}
                value={periodValue}
                onChange={(e) => {
                  markDirty();
                  setPeriodValue(e.target.value);
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cr-period-unit">{t("periodUnitLabel")}</Label>
              <Select
                items={unitItems}
                value={periodUnit}
                onValueChange={(v) => {
                  markDirty();
                  setPeriodUnit((v as PeriodUnit | "") ?? "");
                }}
              >
                <SelectTrigger id="cr-period-unit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">{t("periodNone")}</SelectItem>
                  {PERIOD_UNITS.map((u) => (
                    <SelectItem key={u} value={u}>
                      {t(`periodUnitNames.${u}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{t("periodHint")}</p>

          {formError && (
            <p className="text-sm text-red-700 dark:text-red-300" role="alert">
              {formError}
            </p>
          )}

          {/* Name the fields the colleague changed that this form is about to overwrite. `errorRuleChanged`
              tells the user their copy was superseded and to "review it and save again" — without this there
              is nothing to review, which is exactly why the first version of the conflict handling did not
              actually prevent the lost update it was written for. Fields the user never touched are already
              reconciled silently by the merge; only a genuine two-sided clash reaches here. */}
          {conflictFields.length > 0 && (
            <p className="text-sm text-amber-800 dark:text-amber-300" role="alert">
              {t("errorRuleChangedFields", {
                fields: conflictFields
                  .map((f) =>
                    t(
                      (
                        {
                          jurisdiction: "jurisdictionLabel",
                          category: "categoryLabel",
                          subject: "subjectFilterLabel",
                          titleEn: "ruleTextEn",
                          titleAr: "ruleTextAr",
                          citation: "citationLabel",
                          sourceUrl: "sourceUrlLabel",
                          periodValue: "periodValueLabel",
                          periodUnit: "periodUnitLabel",
                        } as Record<string, string>
                      )[f] ?? f
                    )
                  )
                  .join(tCommon("listSeparator")),
              })}
            </p>
          )}

          <DialogFooter className="gap-3 sm:gap-3">
            <Button
              className={`flex-1 ${saving ? "opacity-50" : ""}`}
              aria-disabled={saving}
              onClick={handleSave}
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : tCommon("save")}
            </Button>
            <Button variant="outline" onClick={onClose}>
              {tCommon("cancel")}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// -----------------------------------------------------------------------------------------------
// Small shared pieces
// -----------------------------------------------------------------------------------------------

/**
 * A block of rule text, laid out by ITS OWN script rather than the page's.
 *
 * Rule text is bilingual by column and falls back to whichever language the firm authored, so a card on /en
 * can legitimately be showing Arabic. `contentDir` decides direction from the text's own letters and
 * `contentLang` switches the screen reader's speech engine with it (WCAG 3.1.2). Applied ONLY to rule
 * content — labels, headings and counts are page-locale commentary and inherit the page.
 */

/** A KPI tile. Renders an em dash — never 0 — for a value that has not been read: "we do not know yet" and
 *  "the firm has none" are different claims, and a fabricated zero is the more alarming of the two. */
function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof BookOpen;
  label: string;
  value: number | null;
}) {
  return (
    <Card size="sm">
      <CardContent className="flex items-center gap-2 py-0">
        <Icon className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-sm font-semibold text-foreground">{value === null ? "—" : value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function CategoryIcon({ category }: { category: RuleCategory }) {
  const Icon = category === "filing" ? Calendar : category === "procedural" ? BookOpen : AlertTriangle;
  return <Icon className="w-4 h-4" aria-hidden="true" />;
}

function Banner({
  tone,
  icon: Icon,
  children,
  role,
  onRetry,
  retryLabel,
  onDismiss,
  dismissLabel,
}: {
  tone: "warning" | "error" | "success";
  icon: typeof AlertTriangle;
  children: React.ReactNode;
  /**
   * Overrides the tone's default. Defaults matter more than the override here: a warning or an error is an
   * `alert`, and a SUCCESS gets no role at all.
   *
   * That last one is the deliberate part. The page already owns a persistent `aria-live="polite"` region and
   * every success on it is announced through that region — so putting `role="status"` on the visible banner
   * would make a screen reader read the same sentence twice, once from each live region. Colour and an icon
   * carry it for a sighted reader; the announcement carries it for everyone else; neither needs the other's
   * mechanism.
   */
  role?: "alert" | "status";
  onRetry?: () => void;
  retryLabel?: string;
  onDismiss?: () => void;
  dismissLabel?: string;
}) {
  const classes =
    tone === "error"
      ? "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
      : tone === "success"
        ? // Green, and paired with a tick — never colour alone (WCAG 1.4.1) — with a dark variant, because
          // `bg-green-50 text-green-600` is the mock's invisible-on-dark combination this feature already
          // fixed once in `urgencyClasses`.
          "border-green-300 bg-green-50 text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200"
        : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200";
  const resolvedRole = role ?? (tone === "success" ? undefined : "alert");
  return (
    <div role={resolvedRole} className={`flex items-start gap-2 rounded-md border p-3 text-sm ${classes}`}>
      <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
      <div className="flex-1">{children}</div>
      {onRetry && retryLabel && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
      {onDismiss && (
        <Button variant="ghost" size="sm" onClick={onDismiss} aria-label={dismissLabel}>
          <span aria-hidden="true">×</span>
        </Button>
      )}
    </div>
  );
}

/**
 * When the built-in corpus was last checked against its sources — and whether that was too long ago.
 *
 * ONE component for both wordings, so the two sites that show it cannot come to say different things about
 * the same date. Muted with an information icon inside the window, amber with a warning icon outside it,
 * mirroring `VerificationNote` exactly: the same visual grammar for the same kind of statement, which is what
 * lets a reader learn the grammar once.
 */
function CorpusFreshness({ stale }: { stale: boolean }) {
  const t = useTranslations("courtRules");
  const locale = useLocale();
  const date = formatIsoDay(CORPUS_VERIFIED_AS_OF, locale);
  // `corpusIsStale` fails LOUD — an unparseable constant reads as stale — and `formatIsoDay` returns an empty
  // string for the same input. Rendering the stale sentence with a blank date would be a warning about
  // nothing, so the whole line is withheld and the amber note the caller shows elsewhere is not undermined by
  // a broken one beside it.
  if (!date) return null;
  return (
    <p
      className={`text-xs flex items-start gap-1 ${
        stale ? "text-amber-800 dark:text-amber-300" : "text-muted-foreground"
      }`}
    >
      {stale ? (
        <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
      ) : (
        <Info className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
      )}
      {stale ? t("corpusStale", { date }) : t("corpusVerified", { date })}
    </p>
  );
}

/**
 * The event date a `case_deadlines` row was computed from, recovered from its `source_key`.
 *
 * The key is `<ruleKey>@<eventDate>` by construction, and it is built by `deadlineSourceKey` — so the prefix
 * is rebuilt with that same function here rather than by writing "@", for the reason `getDeadlinesFromRule`
 * gives: the separator has exactly one definition, and a change to the key format must not leave this
 * quietly returning null forever. The `YYYY-MM-DD` test is not paranoia either; this value is about to be
 * used to pre-fill a date input whose result gets written to a matter.
 */
function eventDateFromSourceKey(sourceKey: string | null, ruleKey: string): string | null {
  if (!sourceKey) return null;
  const prefix = deadlineSourceKey(ruleKey, "");
  if (!sourceKey.startsWith(prefix)) return null;
  const rest = sourceKey.slice(prefix.length);
  return /^\d{4}-\d{2}-\d{2}$/.test(rest) ? rest : null;
}

/**
 * What a correction or a deletion has left behind on real matters.
 *
 * The panel exists because a deadline is computed ONCE, at attach time, and a rule corrected afterwards moves
 * nothing — `deadlineSourceKey` deliberately excludes the period, so re-attaching collides rather than
 * creating a second row. Telling the firm "3 deadlines still carry the old date" without telling them WHICH
 * would be a warning with no action attached to it, so the matters are named.
 *
 * THE REPAIR GOES THROUGH THE EXISTING WRITE. Each affected matter opens the attach dialog pre-filled with
 * that case and that event date; saving there collides with 23505 and the repair branch already in
 * `handleSave` rewrites the stored date, its status, its category and its provenance in one place. Adding a
 * second UPDATE path from this panel would be a second writer of `case_deadlines` that would have to be kept
 * in step with the first by hand — which is the mistake this branch has now paid for five times.
 *
 * After a DELETE there is no rule left to re-attach, so the same rows become plain links to the matter: the
 * deadlines survive their rule, and somebody has to go and look at them.
 */
function ImpactPanel({
  impact,
  onDismiss,
  onReapply,
}: {
  impact: {
    rule: PageRule;
    mode: "corrected" | "deleted";
    count: number | null;
    truncated: boolean;
    rows: RuleDeadlineRef[];
    cases: Map<string, CaseListItem>;
  };
  onDismiss: () => void;
  onReapply: (caseItem: CaseListItem, eventDate: string) => void;
}) {
  const t = useTranslations("courtRules");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  // Nothing downstream and nothing unknown — so nothing to say. A panel that appears after every edit to
  // report that it found nothing is a panel a firm learns to dismiss without reading.
  if (impact.count === 0) return null;

  return (
    <Banner
      tone="warning"
      icon={AlertTriangle}
      onDismiss={onDismiss}
      dismissLabel={tCommon("close")}
    >
      <div className="space-y-2">
        <p>{impactSentence(impact.count, t)}</p>
        {impact.truncated && (
          <p className="text-xs">{t("caseDeadlinesTruncated", { limit: RULE_DEADLINE_REFS_FETCH_LIMIT })}</p>
        )}
        <ul className="flex flex-wrap gap-2">
          {impact.rows.map((ref) => {
            const c = impact.cases.get(ref.case_id) ?? null;
            const eventDate = eventDateFromSourceKey(ref.source_key, impact.rule.key);
            // The file number is DATA, so it is the label — no invented UI string, and nothing to translate.
            // A matter whose row could not be read keeps its due date as the label rather than showing a raw
            // UUID, which would name nothing a lawyer recognises.
            const label = c ? c.file_number : formatIsoDay(ref.due_date, locale);
            return (
              <li key={ref.id}>
                {impact.mode === "corrected" && c && eventDate ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => onReapply(c, eventDate)}
                    aria-label={`${t("addToCase")}: ${label}`}
                  >
                    <Plus className="w-3 h-3 me-1" aria-hidden="true" />
                    {label}
                  </Button>
                ) : (
                  <Link
                    href={`/${locale}/cases/${ref.case_id}?tab=deadlines`}
                    className="inline-flex items-center gap-1 text-xs underline hover:no-underline"
                    aria-label={`${t("caseLabel")}: ${label}`}
                  >
                    {label}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Banner>
  );
}

/**
 * Retire a built-in rule for this firm, with a reason.
 *
 * The reason is required in the DIALOG and in the DATABASE both (00037's `reason_present` CHECK), and that
 * duplication is the point rather than an oversight: the dialog is one of two paths to the table, the other
 * being any direct PostgREST call with the public anon key. A reason that is only required by a form is not
 * required.
 */
function SuppressRuleDialog({
  rule,
  locale,
  onClose,
  onSuppress,
  onDone,
}: {
  rule: PageRule;
  locale: string;
  onClose: () => void;
  /** Resolves with a message when the write failed, or null when it succeeded. */
  onSuppress: (rule: PageRule, reason: string) => Promise<string | null>;
  onDone: () => void;
}) {
  const t = useTranslations("courtRules");
  const tCommon = useTranslations("common");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSave = async () => {
    if (saving) return;
    if (!reason.trim()) {
      setFormError(t("errorSuppressReasonRequired"));
      return;
    }
    setSaving(true);
    setFormError(null);
    const failure = await onSuppress(rule, reason);
    setSaving(false);
    if (failure) {
      setFormError(failure);
      return;
    }
    onDone();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("suppressRuleTitle")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="p-3 bg-muted/50 rounded-md space-y-1">
            <BidiText className="text-sm text-foreground" text={localizedRuleTitle(rule, locale)} />
            <RuleProvenance rule={rule} />
          </div>
          <p className="text-sm text-muted-foreground">{t("suppressRuleBody")}</p>
          <div className="space-y-2">
            <Label htmlFor="cr-suppress-reason">{t("suppressReasonLabel")}</Label>
            {/* `dir="auto"`, like the citation field: the reason is prose a firm writes in whichever language
                it works in, and it is rendered back to colleagues on the muted card. */}
            <Textarea
              id="cr-suppress-reason"
              dir="auto"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-describedby="cr-suppress-hint"
            />
            <p id="cr-suppress-hint" className="text-xs text-muted-foreground">
              {t("suppressReasonHint")}
            </p>
          </div>

          {formError && (
            <p className="text-sm text-red-700 dark:text-red-300" role="alert">
              {formError}
            </p>
          )}

          <DialogFooter className="gap-3 sm:gap-3">
            <Button
              className={`flex-1 ${saving ? "opacity-50" : ""}`}
              aria-disabled={saving}
              onClick={handleSave}
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                t("suppressRule")
              )}
            </Button>
            <Button variant="outline" onClick={onClose}>
              {tCommon("cancel")}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

