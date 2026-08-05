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
import { contentDir, contentLang } from "@/lib/ai/bidi";
import { formatIsoDay, todayIsoDay } from "@/lib/format-date";
import { useAnnouncer } from "@/lib/ui/announcer";
import { reportClientError } from "@/lib/ui/report-error";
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
  const [migrationRequired, setMigrationRequired] = useState(false);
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
  const [saveFailed, setSaveFailed] = useState(false);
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
    setMigrationRequired(d.rules.migrationRequired || d.history.migrationRequired);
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

  const matchesQuery = useCallback(
    (r: DisplayRule) => {
      const raw = query.trim();
      if (!raw) return true;
      const q = raw.toLowerCase();
      // Both languages are searched whatever the page locale: a firm working in Arabic still cites
      // instruments by their English names, and vice versa. The Arabic side is matched without case-folding
      // because Arabic has no case, and toLowerCase() on it is a no-op that only costs an allocation.
      return r.titleEn.toLowerCase().includes(q) || r.titleAr.includes(raw) || r.citation.toLowerCase().includes(q);
    },
    [query]
  );

  const visible = useMemo(
    () => allRules.filter((r) => r.jurisdiction === jurisdiction && matchesQuery(r)),
    [allRules, jurisdiction, matchesQuery]
  );

  /**
   * How many rules the current search matches in the OTHER jurisdictions.
   *
   * The tabs scope the search, so without this a lawyer searching "cassation" on the DIFC tab is told
   * "no rules found" while matches sit one tab away — the §5 lesson about a search reporting no match with
   * no caveat, in a different costume.
   */
  const elsewhere = useMemo(() => {
    if (!query.trim()) return 0;
    return allRules.filter((r) => r.jurisdiction !== jurisdiction && matchesQuery(r)).length;
  }, [allRules, jurisdiction, matchesQuery, query]);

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
    setSaveFailed(false);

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
        // Exactly one of these is set; 00031 C's CHECK enforces that at least one is.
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
      setSaveFailed(true);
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
    setSaveFailed(false);
  }, []);

  const selectRuleForCalculator = useCallback(
    (rule: DisplayRule) => {
      setSelectedKey(rule.key);
      setResult(null);
      setSaveFailed(false);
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
  const firmCount = firmRules === null || migrationRequired || loadError ? null : firmRules.length;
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

      {migrationRequired && (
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
                {/* Each panel renders ITS OWN jurisdiction. The mock mapped over the six courts but every
                    panel rendered lists derived from `selectedCourt`, so five of the six were wrong — latent
                    only because Base UI unmounts hidden panels (TabsPanel keepMounted defaults to false). */}
                <h2 ref={listHeadingRef} tabIndex={-1} className="sr-only focus-visible:ring-2">
                  {t("rulesFor", { jurisdiction: jurisdictionLabel(j) })}
                </h2>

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
                        setSaveFailed(false);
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

function DeadlineReadout({ result, saveFailed }: { result: DeadlineResult; saveFailed: boolean }) {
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
          {t("calcNotSaved")}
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
        {t(`urgency.${urgency}`, { days: Math.abs(remaining) })}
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
  const [eventDate, setEventDate] = useState(defaultEventDate);
  const [searchFailed, setSearchFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Debounced server-side case search, so a firm past the flat-dropdown cap can still reach any case.
  useEffect(() => {
    let cancelled = false;
    const handle = setTimeout(() => {
      searchCases(supabase, caseQuery, 25)
        .then((rows) => {
          if (cancelled) return;
          setCases(rows);
          setSearchFailed(false);
        })
        .catch(() => {
          if (cancelled) return;
          // A FAILED search must never render as "no matching cases" — that presents a wrong output as fact.
          setCases([]);
          setSearchFailed(true);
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

  const caseItems = Object.fromEntries(cases.map((c) => [c.id, `${c.file_number} — ${c.subject}`]));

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
    const { error } = await supabase.from("case_deadlines").insert({
      case_id: caseId,
      title,
      description: t("deadlineDescription", {
        rule: rule.titleEn || rule.titleAr,
        event: eventDate,
      }),
      due_date: computed.dueDate,
      deadline_type: rule.category,
      source: rule.citation || null,
      status: "pending",
      source_feature: DEADLINE_SOURCE_FEATURE,
      source_key: deadlineSourceKey(rule.key, eventDate),
    });

    if (error) {
      setSaving(false);
      // 23505 is the 00031 D duplicate guard. From the lawyer's point of view nothing failed: the deadline
      // they asked for is on the case. Reporting an error here would teach them to distrust a correct result.
      if (error.code === "23505") {
        onDone(t("announceDeadlineAlreadyThere"));
        return;
      }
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
            {searchFailed ? (
              <p className="text-xs text-red-700 dark:text-red-300" role="alert">
                {t("errorCaseSearch")}
              </p>
            ) : cases.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t("noCases")}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="cr-case">{t("caseLabel")}</Label>
            {/* Base UI <SelectValue> renders the raw VALUE unless the root is given an items map — our
                values are UUIDs, so without it the trigger shows a UUID. */}
            <Select items={caseItems} value={caseId} onValueChange={(v) => setCaseId(v ?? "")}>
              <SelectTrigger id="cr-case">
                <SelectValue placeholder={t("casePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {cases.map((c) => (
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

const RULE_SELECT_COLS =
  "id, title, title_ar, description, description_ar, citation, source_url, jurisdiction, category, period_value, period_unit, is_official, created_at";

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
    if (sourceUrl.trim() && !isSafeSourceUrl(sourceUrl.trim())) {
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
      title: titleEn.trim() || titleAr.trim(),
      title_ar: titleAr.trim() || null,
      citation: citation.trim() || null,
      source_url: sourceUrl.trim() || null,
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
        ? supabase.from("court_rules").insert(payload).select(RULE_SELECT_COLS).single()
        : supabase.from("court_rules").update(payload).eq("id", rule!.rowId!).select(RULE_SELECT_COLS).single();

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
function BidiText({
  text,
  className,
  as: As = "p",
  title,
}: {
  text: string;
  className?: string;
  as?: "p" | "span";
  title?: string;
}) {
  if (!text) return null;
  return (
    <As className={className} dir={contentDir(text)} lang={contentLang(text)} title={title}>
      {text}
    </As>
  );
}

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

