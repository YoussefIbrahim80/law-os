"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  History,
  Info,
  Loader2,
  Pencil,
  Plus,
  Scale,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  COURT_RULE_COLS,
  getCourtRuleCalcs,
  getFirmCourtRules,
  searchCases,
  type CaseListItem,
} from "@/lib/supabase/queries";
import {
  BUILT_IN_RULES,
  CALCS_FETCH_LIMIT,
  COURT_CALENDARS,
  DEADLINE_SOURCE_FEATURE,
  FIRM_RULES_FETCH_LIMIT,
  HOLIDAY_YEARS_COVERED,
  JURISDICTIONS,
  MAX_FIRM_RULES,
  RULE_CATEGORIES,
  computeDeadline,
  daysUntil,
  deadlineSourceKey,
  friendlyRuleError,
  isSafeSourceUrl,
  localizedRuleTitle,
  normalizeSourceUrl,
  urgencyClasses,
  urgencyOf,
  type CourtRuleCalcRow,
  type CourtRuleRow,
  type DeadlineResult,
  type DisplayRule,
  type Jurisdiction,
  type PeriodUnit,
  type RuleCategory,
} from "@/lib/court-rules";
import { formatIsoDay, todayIsoDay } from "@/lib/format-date";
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

export default function CourtRulesPage() {
  const t = useTranslations("courtRules");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const supabase = useMemo(() => createClient(), []);
  const { message: announcement, announce } = useAnnouncer();

  // ---- server state -------------------------------------------------------------------------
  /** null = not read yet. Distinguished from [] so the stat card can render "—" rather than a fabricated 0. */
  const [firmRules, setFirmRules] = useState<CourtRuleRow[] | null>(null);
  const [firmTruncated, setFirmTruncated] = useState(false);
  const [calcs, setCalcs] = useState<CourtRuleCalcRow[]>([]);
  const [calcsLoaded, setCalcsLoaded] = useState(false);
  const [calcsTruncated, setCalcsTruncated] = useState(false);
  /** Whether the history read FAILED, as distinct from returning nothing. `calcsLoaded` says the read
   *  finished; this says how. Without it a failed read is indistinguishable from an empty history. */
  const [calcsFailed, setCalcsFailed] = useState(false);
  /**
   * Two reads, two flags. These were ONE piece of state ORed together, which meant a problem with the
   * history table alone — a missing grant on it, or PGRST205 while the schema cache catches up, both of
   * which `getCourtRuleCalcs` tolerates on purpose — blanked the "Your firm's rules" card to "—" while the
   * firm's rules were rendering perfectly well underneath it. Worse, `atRuleCap` is derived from that count,
   * so it silently disengaged and "Add rule" stayed enabled at the cap.
   *
   * Both reads already return their own flag; the page just threw the distinction away.
   */
  const [rulesMigrationRequired, setRulesMigrationRequired] = useState(false);
  const [calcsMigrationRequired, setCalcsMigrationRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  /** Non-blocking — see (1) in the header comment. */
  const [loadError, setLoadError] = useState<string | null>(null);
  /** A failed WRITE, in its own channel so it can never blank a healthy list (the §5 three-channel rule). */
  const [actionError, setActionError] = useState<string | null>(null);

  // ---- view state ---------------------------------------------------------------------------
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>("dubai");
  const [query, setQuery] = useState("");

  // ---- calculator ---------------------------------------------------------------------------
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [eventDate, setEventDate] = useState("");
  /** Tagged with the rule and date it belongs to, so a stale result can never render under a new selection
   *  (the §5 "tag an async result with its identity" rule, applied to a synchronous one for the same
   *  reason: the readout must not outlive the inputs that produced it). */
  const [result, setResult] = useState<{ key: string; eventDate: string; value: DeadlineResult } | null>(null);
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
  const [attachFor, setAttachFor] = useState<DisplayRule | null>(null);
  const [editing, setEditing] = useState<{ mode: "create" | "edit"; rule: DisplayRule | null } | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const listHeadingRef = useRef<HTMLHeadingElement>(null);

  // -------------------------------------------------------------------------------------------
  // Load — fetch reads, apply writes, and never the two in one function.
  //
  // React 19's react-hooks/set-state-in-effect flags ANY call in an effect body to a function that writes
  // state, and the rule is not flow-sensitive, so a parameter guard does not satisfy it. Splitting the load
  // into fetch (reads, no setState) and apply (setState, no reads) makes the mount effect's body perform no
  // state update at all, while the imperative reload composes the same two halves.
  // -------------------------------------------------------------------------------------------
  const fetchAll = useCallback(async () => {
    const [rules, history] = await Promise.all([
      getFirmCourtRules(supabase, FIRM_RULES_FETCH_LIMIT),
      getCourtRuleCalcs(supabase, CALCS_FETCH_LIMIT),
    ]);
    return { rules, history };
  }, [supabase]);

  const applyAll = useCallback((d: { rules: Awaited<ReturnType<typeof getFirmCourtRules>>; history: Awaited<ReturnType<typeof getCourtRuleCalcs>> }) => {
    setFirmRules(d.rules.rows);
    setFirmTruncated(d.rules.truncated);
    setCalcs(d.history.rows);
    setCalcsTruncated(d.history.truncated);
    setCalcsLoaded(true);
    setCalcsFailed(false);
    setRulesMigrationRequired(d.rules.migrationRequired);
    setCalcsMigrationRequired(d.history.migrationRequired);
    // Cleared on SUCCESS, not in a prologue: the mount path has no prologue, so without this a failed first
    // load would keep its banner over rows that have since loaded fine.
    setLoadError(null);
    setLoading(false);
  }, []);

  const applyLoadError = useCallback(
    (e: unknown) => {
      const err = e as { code?: string; message?: string };
      setLoadError(friendlyRuleError(err, t, "errorLoad"));
      setLoading(false);
      // The history card has to be told the read is OVER, not just that it failed. `setCalcsLoaded(true)`
      // lived only in the success applier, so any rejection outside the tolerated PostgREST code list — a
      // dropped connection, a 5xx, an expired JWT, a statement timeout — left the card rendering "Loading…"
      // inside a role="status" live region, permanently. A screen-reader user was told the panel was still
      // loading forever, and a sighted user was never told the history read had failed at all, because the
      // only banner on screen is worded about firm rules.
      //
      // It also hid later successes: a calculation made afterwards IS prepended to `calcs`, but only a
      // successful applyAll ever flipped the flag, so the new row stayed invisible.
      setCalcsLoaded(true);
      setCalcsFailed(true);
      // BOTH the mount path and the retry path report. The mount read is the one most likely to fail and
      // least likely to be retried — the omission fixed in d66e7c7 on the §5 page.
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
    return () => {
      cancelled = true;
    };
  }, [fetchAll, applyAll, applyLoadError]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      applyAll(await fetchAll());
    } catch (e) {
      applyLoadError(e);
    }
  }, [fetchAll, applyAll, applyLoadError]);

  // -------------------------------------------------------------------------------------------
  // The merged rule set: the verified built-in corpus plus whatever the firm has added.
  // -------------------------------------------------------------------------------------------
  const allRules: DisplayRule[] = useMemo(() => {
    const builtIn: DisplayRule[] = BUILT_IN_RULES.map((r) => ({
      key: r.key,
      rowId: null,
      jurisdiction: r.jurisdiction,
      category: r.category,
      titleEn: r.titleEn,
      titleAr: r.titleAr,
      citation: r.citation,
      sourceUrl: r.sourceUrl,
      period: r.period,
      isOfficial: true,
      verification: r.verification,
    }));
    const firm: DisplayRule[] = (firmRules ?? []).map((r) => ({
      key: r.id,
      rowId: r.id,
      jurisdiction: r.jurisdiction as Jurisdiction,
      category: r.category as RuleCategory,
      titleEn: r.title,
      titleAr: r.title_ar ?? "",
      citation: r.citation ?? "",
      sourceUrl: r.source_url,
      period:
        r.period_value != null && r.period_unit
          ? { value: r.period_value, unit: r.period_unit as PeriodUnit }
          : null,
      isOfficial: false,
      verification: "firm" as const,
    }));
    return [...builtIn, ...firm];
  }, [firmRules]);

  /** The query normalised ONCE per keystroke rather than once per rule. `trim()`/`toLowerCase()` inside the
   *  predicate ran ~1,100 times per keystroke at the cap, across two full passes of the merged set. */
  const normalizedQuery = useMemo(() => {
    const raw = query.trim();
    return raw ? { raw, lower: raw.toLowerCase() } : null;
  }, [query]);

  const matchesQuery = useCallback(
    (r: DisplayRule) => {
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
    const inTab: DisplayRule[] = [];
    let other = 0;
    for (const r of allRules) {
      if (!matchesQuery(r)) continue;
      if (r.jurisdiction === jurisdiction) inTab.push(r);
      else other++;
    }
    // With no query every rule "matches", so a count of the other jurisdictions' rules would be a number
    // about nothing — the notice it feeds only makes sense as "your SEARCH also matched elsewhere".
    return { visible: inTab, elsewhere: normalizedQuery ? other : 0 };
  }, [allRules, jurisdiction, matchesQuery, normalizedQuery]);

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
  const handleCalculate = useCallback(async () => {
    if (!selectedRule?.period || !eventDate || calculating) return;
    setCalculating(true);
    setActionError(null);
    setSaveFailed(null);

    const computed = computeDeadline({
      eventDate,
      value: selectedRule.period.value,
      unit: selectedRule.period.unit,
      jurisdiction: selectedRule.jurisdiction,
    });
    if (!computed) {
      setActionError(t("errorBadDate"));
      setCalculating(false);
      return;
    }
    // Shown BEFORE the write is attempted. The answer is what the user asked for; a history table that
    // cannot be written must not swallow it (§8's "a failed save must not lose the work").
    setResult({ key: selectedRule.key, eventDate, value: computed });
    announce(t("announceCalculated", { date: formatIsoDay(computed.dueDate, locale) }));

    const { data, error } = await supabase
      .from("court_rule_calcs")
      .insert({
        rule_id: selectedRule.rowId,
        // Exactly one of these is set. The database enforces that at least one is via 00032's BEFORE INSERT
        // trigger (CR003) — NOT a CHECK, which is what 00031 used and what made a used firm rule
        // undeletable, because the FK's later ON DELETE SET NULL re-evaluated it.
        builtin_rule_key: selectedRule.rowId ? null : selectedRule.key,
        rule_title: selectedRule.titleEn || selectedRule.titleAr,
        rule_title_ar: selectedRule.titleAr || null,
        jurisdiction: selectedRule.jurisdiction,
        event_date: eventDate,
        due_date: computed.dueDate,
        period_value: selectedRule.period.value,
        period_unit: selectedRule.period.unit,
        holidays_complete: computed.holidaysComplete,
      })
      .select(
        "id, rule_id, builtin_rule_key, rule_title, rule_title_ar, jurisdiction, event_date, due_date, period_value, period_unit, holidays_complete, created_at"
      )
      .single();

    if (error) {
      // `calcNotSaved` is the FALLBACK now, not the only outcome: it still describes the situation (the
      // answer stands, the history row does not), but a recognised code gets its own specific copy.
      setSaveFailed(friendlyRuleError(error, t, "calcNotSaved"));
      reportClientError(FEATURE, "calculate", error);
    } else if (data) {
      setCalcs((prev) => [data as CourtRuleCalcRow, ...prev].slice(0, CALCS_FETCH_LIMIT));
    }
    setCalculating(false);
  }, [selectedRule, eventDate, calculating, supabase, t, announce, locale]);

  const clearCalculator = useCallback(() => {
    setSelectedKey(null);
    setEventDate("");
    setResult(null);
    setSaveFailed(null);
  }, []);

  const selectRuleForCalculator = useCallback(
    (rule: DisplayRule) => {
      setSelectedKey(rule.key);
      setResult(null);
      setSaveFailed(null);
      setEventDate((prev) => prev || todayIsoDay());
    },
    []
  );

  // -------------------------------------------------------------------------------------------
  // Firm rule delete
  // -------------------------------------------------------------------------------------------
  const requestDelete = useCallback(
    (rule: DisplayRule) => {
      if (!rule.rowId) return;
      const rowId = rule.rowId;
      setConfirm({
        title: t("deleteRuleTitle"),
        body: t("deleteRuleBody"),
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
          if (selectedKey === rule.key) clearCalculator();
          announce(t("announceRuleDeleted"));
          // The deleted card held focus. Without moving it deliberately the AlertDialog restores focus to a
          // trigger that has just unmounted, dropping the user to <body> at the top of the document.
          requestAnimationFrame(() => listHeadingRef.current?.focus());
        },
      });
    },
    [supabase, t, tCommon, announce, selectedKey, clearCalculator]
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
  const firmCount = firmRules === null || rulesMigrationRequired || loadError ? null : firmRules.length;
  const atRuleCap = firmCount !== null && firmCount >= MAX_FIRM_RULES;

  const byCategory = useMemo(() => {
    const m = new Map<RuleCategory, DisplayRule[]>();
    for (const c of RULE_CATEGORIES) m.set(c, []);
    for (const r of visible) m.get(r.category)?.push(r);
    return m;
  }, [visible]);

  const jurisdictionLabel = useCallback((j: Jurisdiction) => t(`jurisdictions.${j}`), [t]);

  return (
    <div className="space-y-6">
      {/* PERSISTENT live region: outside every conditional branch, so it cannot unmount at the moment it has
          something to say. */}
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
          <p className="text-muted-foreground">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatCard icon={BookOpen} label={t("statOfficialRules")} value={BUILT_IN_RULES.length} />
          <StatCard icon={Scale} label={t("statJurisdictions")} value={JURISDICTIONS.length} />
          <StatCard icon={Pencil} label={t("statFirmRules")} value={firmCount} />
          <Button
            size="sm"
            onClick={() => !atRuleCap && setEditing({ mode: "create", rule: null })}
            aria-disabled={atRuleCap}
            title={atRuleCap ? t("errorTooManyRules") : undefined}
            className={atRuleCap ? "opacity-50" : undefined}
          >
            <Plus className="w-4 h-4 me-1" aria-hidden="true" />
            {t("addRule")}
          </Button>
        </div>
      </div>

      {(rulesMigrationRequired || calcsMigrationRequired) && (
        <Banner tone="warning" icon={ShieldAlert}>
          {t("errorMigrationRequired")}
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
          <h2 ref={listHeadingRef} tabIndex={-1} className="sr-only focus-visible:ring-2">
            {t("rulesFor", { jurisdiction: jurisdictionLabel(jurisdiction) })}
          </h2>
          <Tabs value={jurisdiction} onValueChange={(v) => setJurisdiction((v as Jurisdiction) ?? "dubai")}>
            <TabsList>
              {JURISDICTIONS.map((j) => (
                <TabsTrigger key={j} value={j}>
                  {jurisdictionLabel(j)}
                </TabsTrigger>
              ))}
            </TabsList>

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
                      {query.trim() ? t("noMatches") : t("noRules")}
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
                              onCalculate={() => selectRuleForCalculator(rule)}
                              onAttach={() => setAttachFor(rule)}
                              onEdit={() => setEditing({ mode: "edit", rule })}
                              onDelete={() => requestDelete(rule)}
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

        <div className="space-y-4">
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
                    <DeadlineReadout result={result.value} saveFailed={saveFailed} />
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
                calcs.map((c) => <CalcRow key={c.id} calc={c} />)
              )}
            </CardContent>
          </Card>

          <MethodologyCard jurisdiction={jurisdiction} jurisdictionLabel={jurisdictionLabel} />
        </div>
      </div>

      {attachFor && (
        <AttachToCaseDialog
          rule={attachFor}
          defaultEventDate={
            result?.key === attachFor.key ? result.eventDate : eventDate || todayIsoDay()
          }
          supabase={supabase}
          onClose={() => setAttachFor(null)}
          onDone={(msg) => {
            setAttachFor(null);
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
          onClose={() => setEditing(null)}
          onSaved={(row, savedMode) => {
            setEditing(null);
            setFirmRules((prev) =>
              savedMode === "create"
                ? [row, ...(prev ?? [])]
                : (prev ?? []).map((r) => (r.id === row.id ? row : r))
            );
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

function RuleCard({
  rule,
  isSelected,
  onCalculate,
  onAttach,
  onEdit,
  onDelete,
}: {
  rule: DisplayRule;
  isSelected: boolean;
  onCalculate: () => void;
  onAttach: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("courtRules");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const primary = localizedRuleTitle(rule, locale);
  // The rule's text in the OTHER language, shown as a secondary line. In UAE onshore courts the Arabic text
  // is the operative one, so a firm reading /en still benefits from seeing it — and vice versa for a firm on
  // /ar citing an English-named instrument.
  const secondary = locale === "ar" ? rule.titleEn : rule.titleAr;

  return (
    <div
      className={`border rounded-md p-4 space-y-2 transition-colors hover:bg-muted/30 ${
        isSelected ? "border-primary ring-1 ring-primary" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-1 min-w-0">
          <BidiText className="text-sm font-medium text-foreground" text={primary} />
          {secondary && secondary !== primary && (
            <BidiText className="text-sm text-muted-foreground" text={secondary} />
          )}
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
          </p>
          <VerificationNote verification={rule.verification} />
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          {rule.period && (
            <Badge variant="outline" className="text-xs">
              {t(`periodUnits.${rule.period.unit}`, { count: rule.period.value })}
            </Badge>
          )}
          {!rule.isOfficial && (
            <Badge variant="secondary" className="text-xs">
              {t("firmRuleBadge")}
            </Badge>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {/* Both deadline actions are ABSENT, not disabled, on a rule with no period — most procedural and
            service rules are requirements rather than time limits, and a greyed-out "Calculate" on 24 of
            them is 24 invitations to wonder what is broken. */}
        {rule.period && (
          <>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onCalculate}>
              <Calendar className="w-3 h-3 me-1" aria-hidden="true" />
              {t("calculateDeadline")}
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={onAttach}>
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
              onClick={onEdit}
              aria-label={`${tCommon("edit")}: ${primary}`}
            >
              <Pencil className="w-3 h-3 me-1" aria-hidden="true" />
              {tCommon("edit")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs text-red-700 dark:text-red-300"
              onClick={onDelete}
              aria-label={`${tCommon("delete")}: ${primary}`}
            >
              <Trash2 className="w-3 h-3 me-1" aria-hidden="true" />
              {tCommon("delete")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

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

function DeadlineReadout({ result, saveFailed }: { result: DeadlineResult; saveFailed: string | null }) {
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

      {result.caveats.length > 0 && (
        <ul className="space-y-1">
          {result.caveats.map((c) => (
            <li key={c} className="text-xs text-amber-800 dark:text-amber-300 flex items-start gap-1">
              <Info className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
              {c === "rolled_forward"
                ? t("caveatRolledForward", { raw: formatIsoDay(result.rawDueDate, locale) })
                : t(`caveat_${c}`)}
            </li>
          ))}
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

function CalcRow({ calc }: { calc: CourtRuleCalcRow }) {
  const t = useTranslations("courtRules");
  const locale = useLocale();
  const title = locale === "ar" ? calc.rule_title_ar || calc.rule_title : calc.rule_title;
  const remaining = daysUntil(calc.due_date);
  const urgency = urgencyOf(remaining);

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
        {!calc.holidays_complete && (
          <p className="text-amber-800 dark:text-amber-300">{t("caveatHolidaysShort")}</p>
        )}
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
}: {
  jurisdiction: Jurisdiction;
  jurisdictionLabel: (j: Jurisdiction) => string;
}) {
  const t = useTranslations("courtRules");
  const calendar = COURT_CALENDARS[jurisdiction];
  const weekendNames = calendar.weekend.map((d) => t(`weekdays.${d}`)).join(t("listSeparator"));
  const years = [...HOLIDAY_YEARS_COVERED].sort((a, b) => a - b);
  const yearRange =
    years.length === 0
      ? null
      : years.length === 1
        ? String(years[0])
        : `${years[0]}–${years[years.length - 1]}`;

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
        <p className="pt-1 border-t">{t("disclaimer")}</p>
      </CardContent>
    </Card>
  );
}

// -----------------------------------------------------------------------------------------------
// Attach a computed deadline to a real case
// -----------------------------------------------------------------------------------------------

function AttachToCaseDialog({
  rule,
  defaultEventDate,
  supabase,
  onClose,
  onDone,
  onError,
}: {
  rule: DisplayRule;
  defaultEventDate: string;
  supabase: SupabaseClient;
  onClose: () => void;
  onDone: (message: string) => void;
  onError: (message: string, err: { code?: string; message?: string }) => void;
}) {
  const t = useTranslations("courtRules");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const [caseQuery, setCaseQuery] = useState("");
  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [caseId, setCaseId] = useState("");
  /** The case actually chosen, kept whole. The search result set is replaced on every keystroke, so the id
   *  alone is not enough to keep rendering a label for it — see `pickerCases`. */
  const [selectedCase, setSelectedCase] = useState<CaseListItem | null>(null);
  const [eventDate, setEventDate] = useState(defaultEventDate);
  const [searchFailed, setSearchFailed] = useState(false);
  /** Has the first search come back yet? Three states, not two — see the render branch below. */
  const [searched, setSearched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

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
      t("deadlineDescription", { rule: rule.titleEn || rule.titleAr, event: eventDate }),
      caveatText,
    ]
      .filter(Boolean)
      .join(" ");

    const { error } = await supabase.from("case_deadlines").insert({
      case_id: caseId,
      title,
      description,
      due_date: computed.dueDate,
      deadline_type: rule.category,
      source: rule.citation || null,
      status: "pending",
      source_feature: DEADLINE_SOURCE_FEATURE,
      source_key: sourceKey,
    });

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
          .select("id, due_date")
          .eq("case_id", caseId)
          .eq("source_feature", DEADLINE_SOURCE_FEATURE)
          .eq("source_key", sourceKey)
          .maybeSingle();

        if (!readErr && existing && existing.due_date !== computed.dueDate) {
          const { error: updErr } = await supabase
            .from("case_deadlines")
            .update({ title, description, due_date: computed.dueDate, source: rule.citation || null })
            .eq("id", existing.id);
          setSaving(false);
          if (updErr) {
            const msg = friendlyRuleError(updErr, t);
            setFormError(msg);
            onError(msg, updErr);
            return;
          }
          onDone(t("announceDeadlineUpdated", { date: formatIsoDay(computed.dueDate, locale) }));
          return;
        }
        setSaving(false);
        onDone(t("announceDeadlineAlreadyThere"));
        return;
      }
      setSaving(false);
      const msg = friendlyRuleError(error, t);
      setFormError(msg);
      onError(msg, error);
      return;
    }
    setSaving(false);
    onDone(t("announceDeadlineAdded", { date: formatIsoDay(computed.dueDate, locale) }));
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
            <BidiText className="text-xs text-muted-foreground" text={rule.citation} />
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
              onChange={(e) => setEventDate(e.target.value)}
            />
          </div>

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
  onClose,
  onSaved,
  onError,
}: {
  mode: "create" | "edit";
  rule: DisplayRule | null;
  defaultJurisdiction: Jurisdiction;
  supabase: SupabaseClient;
  onClose: () => void;
  onSaved: (row: CourtRuleRow, mode: "create" | "edit") => void;
  onError: (message: string, err: { code?: string; message?: string }, mode: "create" | "edit") => void;
}) {
  const t = useTranslations("courtRules");
  const tCommon = useTranslations("common");

  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>(rule?.jurisdiction ?? defaultJurisdiction);
  const [category, setCategory] = useState<RuleCategory>(rule?.category ?? "filing");
  const [titleEn, setTitleEn] = useState(rule?.titleEn ?? "");
  const [titleAr, setTitleAr] = useState(rule?.titleAr ?? "");
  const [citation, setCitation] = useState(rule?.citation ?? "");
  const [sourceUrl, setSourceUrl] = useState(rule?.sourceUrl ?? "");
  const [periodValue, setPeriodValue] = useState(rule?.period ? String(rule.period.value) : "");
  const [periodUnit, setPeriodUnit] = useState<PeriodUnit | "">(rule?.period?.unit ?? "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const jurisdictionItems = Object.fromEntries(JURISDICTIONS.map((j) => [j, t(`jurisdictions.${j}`)]));
  const categoryItems = Object.fromEntries(RULE_CATEGORIES.map((c) => [c, t(`categories.${c}`)]));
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
      period_value: value,
      period_unit: periodUnit === "" ? null : periodUnit,
      // Never TRUE from this dialog: "official" means the verified built-in corpus, and a firm marking its
      // own note as official would launder an unverified rule into one the UI vouches for.
      is_official: false,
    };

    const q =
      mode === "create"
        ? supabase.from("court_rules").insert(payload).select(COURT_RULE_COLS).single()
        : supabase.from("court_rules").update(payload).eq("id", rule!.rowId!).select(COURT_RULE_COLS).single();

    const { data, error } = await q;
    setSaving(false);
    if (error) {
      const msg = friendlyRuleError(error, t);
      setFormError(msg);
      onError(msg, error, mode);
      return;
    }
    onSaved(data as CourtRuleRow, mode);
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
                onValueChange={(v) => setJurisdiction((v as Jurisdiction) ?? "dubai")}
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
                onValueChange={(v) => setCategory((v as RuleCategory) ?? "filing")}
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
              onChange={(e) => setTitleEn(e.target.value)}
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
              onChange={(e) => setTitleAr(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cr-citation">{t("citationLabel")}</Label>
              <Input
                id="cr-citation"
                maxLength={300}
                value={citation}
                onChange={(e) => setCitation(e.target.value)}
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
                onChange={(e) => setSourceUrl(e.target.value)}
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
                onChange={(e) => setPeriodValue(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cr-period-unit">{t("periodUnitLabel")}</Label>
              <Select
                items={unitItems}
                value={periodUnit}
                onValueChange={(v) => setPeriodUnit((v as PeriodUnit | "") ?? "")}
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
  onRetry,
  retryLabel,
  onDismiss,
  dismissLabel,
}: {
  tone: "warning" | "error";
  icon: typeof AlertTriangle;
  children: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  onDismiss?: () => void;
  dismissLabel?: string;
}) {
  const classes =
    tone === "error"
      ? "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
      : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200";
  return (
    <div role="alert" className={`flex items-start gap-2 rounded-md border p-3 text-sm ${classes}`}>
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

