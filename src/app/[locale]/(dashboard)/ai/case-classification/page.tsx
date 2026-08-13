"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  getCases,
  getCasesByIds,
  searchCases,
  getLookups,
  getLawyersBySpecialization,
  localizedName,
  firstEmbed,
  CASES_FETCH_LIMIT,
  type CaseListItem,
  type LawyerMatch,
} from "@/lib/supabase/queries";
import {
  normalizeClassification,
  MIN_TEXT_CHARS,
  SIMILAR_MATCH_COUNT,
  SIMILAR_MIN_SIMILARITY,
  type CaseClassification,
  type UrgencyLevel,
} from "@/lib/ai/case-classification";
// §3's own answer to "what does the deadline corpus have for this practice area", measured from the
// catalogue rather than restated here. Imported so the disclosure lives where the lawyer actually is: a
// criminal classification is read on THIS page, and /court-rules' scopeNote is on a page they have no
// reason to open. See CASE_TYPE_SUBJECT — a ninth CaseTypeCode fails to compile until it is mapped.
import { courtRuleCoverageForCaseType } from "@/lib/court-rules";
import type { CaseTypeCode } from "@/lib/ai/case-classification";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tags,
  Sparkles,
  CheckCircle,
  MapPin,
  AlertTriangle,
  Users,
  Layers,
  Zap,
  Scale,
  FolderOpen,
  Gavel,
  Loader2,
  Plus,
  Check,
  FileText,
  Star,
  Trophy,
} from "lucide-react";

type Mode = "case" | "text";

// Urgency colour map (UI only; labels localized). Accessed with a fallback so a bad/legacy
// stored urgency can never crash the page (the §6 lesson).
const urgencyConfig: Record<UrgencyLevel, { color: string; bg: string; border: string }> = {
  low: { color: "text-green-700", bg: "bg-green-50", border: "border-green-200" },
  medium: { color: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200" },
  high: { color: "text-orange-700", bg: "bg-orange-50", border: "border-orange-200" },
  critical: { color: "text-red-700", bg: "bg-red-50", border: "border-red-200" },
};
const URGENCY_FALLBACK = urgencyConfig.medium;

export default function CaseClassificationPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  return <CaseClassificationView key={locale} locale={locale} />;
}

function CaseClassificationView({ locale }: { locale: string }) {
  const t = useTranslations("caseClassification");
  const tStatus = useTranslations("cases.statuses");
  const supabase = createClient();

  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [caseTypeLabels, setCaseTypeLabels] = useState<Record<string, string>>({});
  const [classByCase, setClassByCase] = useState<Map<string, CaseClassification>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<Mode>("case");

  // Case mode.
  const [selectedCaseId, setSelectedCaseId] = useState<string>("");
  // The selected case's row, remembered independently of the loaded list / search results so its
  // label + tags survive clearing the search (it may be outside the newest-page window).
  const [selectedCaseRow, setSelectedCaseRow] = useState<CaseListItem | null>(null);
  // Server-side case search (so a firm with more than CASES_FETCH_LIMIT cases can reach ANY case).
  const [caseSearch, setCaseSearch] = useState("");
  const [caseSearchResults, setCaseSearchResults] = useState<CaseListItem[]>([]);
  const [caseSearching, setCaseSearching] = useState(false);
  const [classifyingCase, setClassifyingCase] = useState(false);
  const [caseError, setCaseError] = useState<string | null>(null);
  const [unsavedIds, setUnsavedIds] = useState<Set<string>>(new Set());
  // Tagged with the case it was fetched for, so a switch to another case (before the RPC returns)
  // reads as "not ready" rather than showing the previous case's precedents under the new one.
  const [caseSimilar, setCaseSimilar] = useState<{ caseId: string; rows: SimilarRaw[] } | null>(null);

  // Text mode.
  const [pastedText, setPastedText] = useState("");
  const [textResult, setTextResult] = useState<CaseClassification | null>(null);
  const [classifyingText, setClassifyingText] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [textSimilarRaw, setTextSimilarRaw] = useState<SimilarRaw[]>([]);

  // Shared (matched lawyers for the active result). Tagged with the category they were fetched for,
  // so switching to a case/text with a DIFFERENT category reads as "loading" rather than briefly
  // painting the previous category's lawyers under the new result (mirrors caseSimilar's guard).
  const [lawyerMatch, setLawyerMatch] = useState<{ category: string; rows: LawyerMatch[] } | null>(null);

  const statusText = (s: string) => (tStatus.has(s) ? tStatus(s) : s.replace(/_/g, " "));
  const urgencyLabel = (u: string) => (t.has(`urgency.${u}`) ? t(`urgency.${u}`) : u);
  const categoryLabel = (code: string) => caseTypeLabels[code] ?? code;

  const selectedCase = useMemo(() => {
    if (!selectedCaseId) return null;
    if (selectedCaseRow?.id === selectedCaseId) return selectedCaseRow;
    return (
      cases.find((c) => c.id === selectedCaseId) ??
      caseSearchResults.find((c) => c.id === selectedCaseId) ??
      null
    );
  }, [cases, caseSearchResults, selectedCaseRow, selectedCaseId]);
  const caseResult = selectedCaseId ? classByCase.get(selectedCaseId) ?? null : null;

  // The classification currently displayed (and its similar set), depending on the mode.
  const activeResult = mode === "case" ? caseResult : textResult;
  // Case-mode similar is "ready" only when its tag matches the selected case; otherwise the RPC is
  // still in flight (or stale) -> treat as loading, never render another case's rows.
  const caseSimilarReady = mode === "case" && !!caseSimilar && caseSimilar.caseId === selectedCaseId;
  const activeSimilarRows = useMemo<SimilarRaw[]>(
    () => (mode === "case" ? (caseSimilarReady ? caseSimilar?.rows ?? [] : []) : textSimilarRaw),
    [mode, caseSimilarReady, caseSimilar, textSimilarRaw]
  );
  const similarLoading = mode === "case" && !!caseResult && !caseSimilarReady;
  const activeCategory = activeResult?.primaryCategory ?? null;
  // Matched lawyers are "ready" only when the category they were fetched for matches the active one;
  // otherwise the fetch for the new category is still in flight -> show loading, never stale rows.
  const lawyersReady = !!lawyerMatch && lawyerMatch.category === activeCategory;
  const lawyers = lawyersReady ? lawyerMatch.rows : [];
  const lawyersLoading = !!activeCategory && !lawyersReady;

  // ----- initial load -----
  const fetchAll = useCallback(async () => {
    const fetchLocaleClassifications = async (): Promise<{ case_id: string; result: unknown }[]> => {
      // Explicit bound so the read can't silently truncate at PostgREST's db-max-rows cap (1000 by
      // default) and drop "Classified" badges. The view is DISTINCT ON (case_id, language) so its
      // row count is one-per-classified-case; cap it at the same window getCases loads.
      const view = await supabase
        .from("latest_ai_classifications")
        .select("case_id, result")
        .eq("language", locale)
        .order("created_at", { ascending: false })
        .limit(CASES_FETCH_LIMIT);
      if (!view.error) return (view.data ?? []) as { case_id: string; result: unknown }[];
      // Fallback (the view is unavailable — pre-00008, or a transient PostgREST schema-cache miss).
      // This reads the NON-deduplicated base table (every re-classification is its own row), so unlike
      // the view's exact one-row-per-case window we over-fetch (5x the case window): otherwise a few
      // heavily re-classified cases could fill the window and push other classified cases' newest row
      // out of it, wrongly showing them "Not classified". The `id` DESC tiebreaker mirrors the view so
      // a same-created_at tie deterministically keeps the NEWEST row; the JS dedup below keeps the
      // first (newest) row seen per case. This is a degraded best-effort path — the view is correct.
      const base = await supabase
        .from("ai_classifications")
        .select("case_id, result")
        .eq("language", locale)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(CASES_FETCH_LIMIT * 5);
      if (!base.error) return (base.data ?? []) as { case_id: string; result: unknown }[];
      // Prior classifications only PRE-FILL the "already classified" badges — they are an
      // enhancement, not the core feature (the case selector comes from getCases). So degrade on
      // ANY error rather than rejecting the whole page load: 42703 is just the pre-00008 "no
      // language column" case, but a stale PostgREST schema-cache miss right after the migration
      // (PGRST-prefixed), RLS, or a transient blip must not blank the working selector too.
      console.error("prior classifications load failed (degrading):", base.error.message);
      return [];
    };

    const [caseRows, lookups, classRows] = await Promise.all([
      getCases(supabase),
      getLookups(supabase),
      fetchLocaleClassifications(),
    ]);

    const labels: Record<string, string> = {};
    for (const ct of lookups.caseTypes) labels[ct.code] = localizedName(ct, locale) || ct.name_en;

    const byCase = new Map<string, CaseClassification>();
    for (const r of classRows) {
      if (r.result && !byCase.has(r.case_id)) byCase.set(r.case_id, normalizeClassification(r.result));
    }
    return { caseRows, labels, byCase };
  }, [supabase, locale]);

  useEffect(() => {
    let active = true;
    fetchAll()
      .then(({ caseRows, labels, byCase }) => {
        if (!active) return;
        setCases(caseRows);
        setCaseTypeLabels(labels);
        setClassByCase(byCase);
      })
      .catch((e) => {
        console.error(e);
        if (active) setError(t("errorLoad"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAll, t]);

  // ----- server-side case search (debounced) -----
  useEffect(() => {
    const q = caseSearch.trim();
    // Empty query -> pickerCases falls back to `cases`; any stale results are simply ignored, so
    // there's nothing to clear synchronously here (which the set-state-in-effect rule forbids).
    if (!q) return;
    let active = true;
    const handle = setTimeout(() => {
      setCaseSearching(true);
      searchCases(supabase, q, 25)
        .then((rows) => {
          if (active) setCaseSearchResults(rows);
        })
        .catch((e) => {
          console.error("case search failed:", e);
          if (active) setCaseSearchResults([]);
        })
        .finally(() => {
          if (active) setCaseSearching(false);
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(handle);
    };
  }, [caseSearch, supabase]);

  // ----- matched lawyers for the active category (both modes) -----
  useEffect(() => {
    if (!activeCategory) return;
    let active = true;
    (async () => {
      try {
        const rows = await getLawyersBySpecialization(supabase, activeCategory);
        if (active) setLawyerMatch({ category: activeCategory, rows });
      } catch (e) {
        console.error("lawyer match failed (degrading):", e);
        if (active) setLawyerMatch({ category: activeCategory, rows: [] });
      }
    })();
    return () => {
      active = false;
    };
  }, [activeCategory, supabase]);

  // ----- case-mode similar cases (text-mode similar comes from the classify response) -----
  useEffect(() => {
    if (mode !== "case" || !selectedCaseId || !caseResult) return;
    let active = true;
    (async () => {
      try {
        const { data, error: rpcErr } = await supabase.rpc("match_similar_cases", {
          p_case_id: selectedCaseId,
          p_match_count: SIMILAR_MATCH_COUNT,
          p_min_similarity: SIMILAR_MIN_SIMILARITY,
        });
        if (!active) return;
        if (rpcErr) {
          console.error("similar-case lookup failed (degrading):", rpcErr.message);
          setCaseSimilar({ caseId: selectedCaseId, rows: [] });
          return;
        }
        setCaseSimilar({
          caseId: selectedCaseId,
          rows: ((data ?? []) as SimilarRaw[]).map((r) => ({ case_id: r.case_id, similarity: r.similarity })),
        });
      } catch (e) {
        if (active) {
          console.error("similar-case lookup failed (degrading):", e);
          setCaseSimilar({ caseId: selectedCaseId, rows: [] });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [mode, selectedCaseId, caseResult, supabase]);

  // The kNN RPC searches the WHOLE embedding corpus, so a similar case can be OLDER than the
  // newest-CASES_FETCH_LIMIT window `cases` holds. Resolve any such ids on demand (a handful at
  // most) so they aren't silently dropped from the panel — they'd otherwise just vanish.
  const [extraCasesById, setExtraCasesById] = useState<Map<string, CaseListItem>>(new Map());
  useEffect(() => {
    const have = new Set(cases.map((c) => c.id));
    const missing = activeSimilarRows
      .map((r) => r.case_id)
      .filter((id) => id && !have.has(id) && !extraCasesById.has(id));
    if (!missing.length) return;
    let active = true;
    getCasesByIds(supabase, missing)
      .then((rows) => {
        if (!active || !rows.length) return;
        setExtraCasesById((prev) => {
          const next = new Map(prev);
          for (const c of rows) next.set(c.id, c);
          return next;
        });
      })
      .catch((e) => console.error("similar-case resolve failed (degrading):", e));
    return () => {
      active = false;
    };
  }, [activeSimilarRows, cases, extraCasesById, supabase]);

  // Resolve similar case ids to display rows: the loaded list first, then the on-demand fetches.
  const similar = useMemo(() => {
    const byId = new Map(cases.map((c) => [c.id, c]));
    return activeSimilarRows
      .map((r) => {
        const c = byId.get(r.case_id) ?? extraCasesById.get(r.case_id);
        if (!c) return null;
        return {
          id: c.id,
          file_number: c.file_number,
          subject: c.subject,
          status: c.status,
          caseTypeName: localizedName(firstEmbed(c.case_type), locale),
          similarity: Math.max(0, Math.min(100, Math.round((r.similarity ?? 0) * 100))),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [activeSimilarRows, cases, extraCasesById, locale]);

  // Tags the user can apply (case mode only). currentTags = the selected case's existing tags.
  const currentTags = useMemo(
    () => (mode === "case" ? selectedCase?.tags ?? [] : []),
    [mode, selectedCase]
  );
  const suggestableTags = useMemo(() => {
    if (!activeResult) return [];
    const current = new Set(currentTags.map((x) => x.toLowerCase()));
    const seen = new Set<string>();
    return activeResult.suggestedTags.filter((tag) => {
      const key = tag.toLowerCase();
      if (current.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [activeResult, currentTags]);

  const handleClassifyCase = async () => {
    if (!selectedCaseId || classifyingCase) return;
    setClassifyingCase(true);
    setCaseError(null);
    try {
      // Re-classify (caseResult already present) forces a fresh completion; a first classify lets the
      // server return a cached result if the content is unchanged.
      const data = await postClassify({ caseId: selectedCaseId, locale, force: !!caseResult }, t);
      const cls = normalizeClassification(data?.classification);
      setClassByCase((prev) => new Map(prev).set(selectedCaseId, cls));
      setUnsavedIds((prev) => {
        const next = new Set(prev);
        if (data?.saved) next.delete(selectedCaseId);
        else next.add(selectedCaseId);
        return next;
      });
    } catch (e) {
      setCaseError(e instanceof Error ? e.message : t("errorGenerate"));
    } finally {
      setClassifyingCase(false);
    }
  };

  const handleClassifyText = async () => {
    if (pastedText.trim().length < MIN_TEXT_CHARS || classifyingText) return;
    setClassifyingText(true);
    setTextError(null);
    try {
      const data = await postClassify({ text: pastedText.trim(), locale }, t);
      setTextResult(normalizeClassification(data?.classification));
      setTextSimilarRaw(
        Array.isArray(data?.similar)
          ? (data.similar as SimilarRaw[]).map((r) => ({ case_id: r.case_id, similarity: r.similarity }))
          : []
      );
    } catch (e) {
      setTextError(e instanceof Error ? e.message : t("errorGenerate"));
      setTextResult(null);
    } finally {
      setClassifyingText(false);
    }
  };

  // Write confirmed tags onto the selected case (case mode only). Returns true on success.
  const applyTags = async (toAdd: string[]): Promise<boolean> => {
    if (!selectedCaseId || !toAdd.length) return false;
    // Re-read the row's CURRENT tags right before writing and merge onto THAT, not the snapshot
    // loaded at page mount: tags is a whole-array overwrite, so without the re-read any tag added
    // to this case elsewhere (another tab, the case-detail page) since load would be clobbered.
    const { data: fresh, error: readErr } = await supabase
      .from("cases")
      .select("tags")
      .eq("id", selectedCaseId)
      .maybeSingle();
    if (readErr) {
      console.error("apply tags: re-read failed:", readErr.message);
      return false;
    }
    const existing: string[] = Array.isArray(fresh?.tags)
      ? (fresh.tags as unknown[]).filter((x): x is string => typeof x === "string")
      : [];
    const seen = new Set(existing.map((x) => x.toLowerCase()));
    const merged = [...existing];
    for (const tag of toAdd) {
      const key = tag.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(tag);
      }
    }
    // Persist only if there's actually something new (all-already-present is still a success).
    // NB: this is still a whole-array overwrite, so a tiny TOCTOU window remains between the
    // re-read above and this write (a fully atomic merge would need a SQL array_union RPC). The
    // window is now two sequential awaits instead of the whole mount→apply span — good enough here.
    if (merged.length > existing.length) {
      const { error: updErr } = await supabase.from("cases").update({ tags: merged }).eq("id", selectedCaseId);
      if (updErr) {
        console.error("apply tags failed:", updErr.message);
        return false;
      }
    }
    setCases((prev) => prev.map((c) => (c.id === selectedCaseId ? { ...c, tags: merged } : c)));
    return true;
  };

  const resetActive = () => {
    if (mode === "case") {
      setSelectedCaseId("");
      setCaseError(null);
    } else {
      setPastedText("");
      setTextResult(null);
      setTextSimilarRaw([]);
      setTextError(null);
    }
  };

  // Options shown in the selector: search results while searching, else the newest page. Always
  // include the currently-selected case so its label renders in the closed trigger + stays a valid
  // item even after the search that surfaced it is cleared.
  const pickerCases = useMemo(() => {
    const base = caseSearch.trim() ? caseSearchResults : cases;
    if (selectedCase && !base.some((c) => c.id === selectedCase.id)) return [selectedCase, ...base];
    return base;
  }, [caseSearch, caseSearchResults, cases, selectedCase]);

  const caseItems = useMemo(
    () =>
      Object.fromEntries(
        // Wrap the Latin file number in LTR isolates (U+2066…U+2069) so it doesn't bidi-reorder
        // against an Arabic subject in the closed Select trigger. (Browser HTML only.)
        pickerCases.map((c) => [c.id, `\u2066${c.file_number}\u2069 — ${c.subject}`])
      ) as Record<string, string>,
    [pickerCases]
  );

  const hasInput =
    (mode === "case" && !!selectedCaseId) || (mode === "text" && (!!pastedText || !!textResult));
  const inputError = mode === "case" ? caseError : textError;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <Tags className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{t("title")}</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                {t("beta")}
              </Badge>
            </div>
            <p className="text-sm text-gray-500">{t("subtitle")}</p>
          </div>
        </div>
        {hasInput && (
          <Button variant="outline" className="gap-2" onClick={resetActive}>
            <Tags className="w-4 h-4" />
            {t("newClassification")}
          </Button>
        )}
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-20 text-gray-500">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>{t("loading")}</span>
        </div>
      )}

      {!loading && error && (
        <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded p-4">{error}</div>
      )}

      {!loading && !error && (
        <>
          {/* Mode toggle */}
          <div className="inline-flex rounded-lg border p-1 bg-gray-50">
            <button
              type="button"
              onClick={() => setMode("case")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === "case" ? "bg-white shadow-sm text-gray-900" : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <FolderOpen className="w-4 h-4" />
              {t("modeCase")}
            </button>
            <button
              type="button"
              onClick={() => setMode("text")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === "text" ? "bg-white shadow-sm text-gray-900" : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <FileText className="w-4 h-4" />
              {t("modeText")}
            </button>
          </div>

          {/* Case-mode input */}
          {mode === "case" &&
            (cases.length === 0 ? (
              <div className="text-center py-16 text-gray-500">
                <FolderOpen className="w-10 h-10 mx-auto mb-3 text-gray-300" />
                <p>{t("empty")}</p>
              </div>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FolderOpen className="w-5 h-5 text-gray-500" />
                    {t("selectCaseLabel")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Input
                    value={caseSearch}
                    onChange={(e) => setCaseSearch(e.target.value)}
                    placeholder={t("searchCasesPlaceholder")}
                    aria-label={t("searchCasesPlaceholder")}
                  />
                  <Select
                    items={caseItems}
                    value={selectedCaseId}
                    onValueChange={(v) => {
                      const id = v ?? "";
                      setSelectedCaseId(id);
                      setSelectedCaseRow(pickerCases.find((c) => c.id === id) ?? null);
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={t("selectCasePlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {pickerCases.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          <span dir="ltr" className="font-mono text-xs text-gray-400">
                            {c.file_number}
                          </span>
                          {"  "}
                          {c.subject}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {caseSearch.trim() && (
                    <p className="text-xs text-gray-400">
                      {caseSearching ? t("searching") : t("searchResults", { count: pickerCases.length })}
                    </p>
                  )}

                  {selectedCaseId ? (
                    <div className="flex items-center justify-between">
                      {caseResult ? (
                        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]">
                          {t("classified")}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-gray-50 text-gray-500 border-gray-200 text-[10px]">
                          {t("notClassified")}
                        </Badge>
                      )}
                      <Button
                        className="gap-2 bg-black hover:bg-gray-800 text-white"
                        onClick={handleClassifyCase}
                        disabled={classifyingCase}
                      >
                        {classifyingCase ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        {classifyingCase ? t("classifying") : caseResult ? t("reclassify") : t("classify")}
                      </Button>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400">{t("selectPrompt")}</p>
                  )}
                </CardContent>
              </Card>
            ))}

          {/* Text-mode input */}
          {mode === "text" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="w-5 h-5 text-gray-500" />
                  {t("pasteLabel")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  placeholder={t("pastePlaceholder")}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  rows={8}
                  className="resize-none"
                />
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-400">{t("pasteHint")}</p>
                  <Button
                    className="gap-2 bg-black hover:bg-gray-800 text-white"
                    onClick={handleClassifyText}
                    disabled={classifyingText || pastedText.trim().length < MIN_TEXT_CHARS}
                  >
                    {classifyingText ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {classifyingText ? t("classifying") : t("classify")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Input error + unsaved/ad-hoc notes */}
          {inputError && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">{inputError}</div>
          )}
          {mode === "case" && unsavedIds.has(selectedCaseId) && (
            <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
              {t("notSaved")}
            </div>
          )}
          {mode === "text" && textResult && (
            <div className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded p-2">
              {t("textNotSaved")}
            </div>
          )}

          {/* Results */}
          {activeResult && (
            <>
              <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{t("disclaimer")}</span>
              </div>

              <div className="grid grid-cols-12 gap-6">
                {/* Primary category */}
                <div className="col-span-4">
                  <Card className="h-full">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                        <Layers className="w-4 h-4" />
                        {t("primaryCategory")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <div>
                        <div className="text-xl font-bold mb-2">{categoryLabel(activeResult.primaryCategory)}</div>
                        <div className="flex items-center gap-2 mb-1">
                          <Progress value={activeResult.primaryConfidence} className="h-2 flex-1" />
                          <span className="text-sm font-semibold text-gray-700" dir="ltr">
                            {activeResult.primaryConfidence}%
                          </span>
                        </div>
                        <p className="text-xs text-gray-400">{t("confidence")}</p>
                        {/* THE CROSS-FEATURE DISCLOSURE. This page can confidently tell a lawyer "this is a
                            criminal matter" while the deadline calculator has nothing at all for criminal
                            procedure — and neither feature is wrong on its own, which is why no per-feature
                            review of either could surface it. A closed picker makes "we do not cover this"
                            indistinguishable from "this does not apply to you"; that is the defect, and it
                            is SILENCE rather than narrowness.

                            Driven by a COUNT over the catalogue, not by a list of empty areas kept here: the
                            day criminal rules are added this block stops rendering by itself. */}
                        {(() => {
                          const cov = courtRuleCoverageForCaseType(
                            activeResult.primaryCategory as CaseTypeCode
                          );
                          if (cov.state === "full") return null;
                          return (
                            <p className="mt-3 text-xs text-amber-800 dark:text-amber-300">
                              {t(
                                cov.state === "none"
                                  ? "coverageNone"
                                  : "coveragePartial",
                                { category: categoryLabel(activeResult.primaryCategory) }
                              )}{" "}
                              <a
                                href={`/${locale}/court-rules`}
                                className="underline underline-offset-2 font-medium"
                              >
                                {t("coverageLink")}
                              </a>
                            </p>
                          );
                        })()}
                      </div>
                      {activeResult.subCategory && (
                        <>
                          <Separator />
                          <div>
                            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                              {t("subCategory")}
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-base font-semibold">{activeResult.subCategory}</span>
                              <Badge variant="outline" className="text-xs font-mono" dir="ltr">
                                {activeResult.subConfidence}%
                              </Badge>
                            </div>
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Jurisdiction */}
                <div className="col-span-4">
                  <Card className="h-full">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                        <MapPin className="w-4 h-4" />
                        {t("jurisdiction")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-md bg-gray-100 flex items-center justify-center flex-shrink-0">
                          <Gavel className="w-6 h-6 text-gray-600" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-base font-bold">{activeResult.jurisdiction}</div>
                          <div className="text-xs text-gray-400">{t("recommendedForum")}</div>
                        </div>
                      </div>
                      {activeResult.jurisdictionDetail && (
                        <>
                          <Separator />
                          <p className="text-sm text-gray-600 leading-relaxed">{activeResult.jurisdictionDetail}</p>
                        </>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Urgency */}
                <div className="col-span-4">
                  {(() => {
                    const u = urgencyConfig[activeResult.urgency] ?? URGENCY_FALLBACK;
                    return (
                      <Card className={`h-full border-2 ${u.border}`}>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                            <Zap className="w-4 h-4" />
                            {t("urgencyLevel")}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="flex items-center gap-3">
                            <div className={`w-12 h-12 rounded-md ${u.bg} flex items-center justify-center flex-shrink-0`}>
                              <AlertTriangle className={`w-6 h-6 ${u.color}`} />
                            </div>
                            <Badge className={`text-sm px-3 py-1 ${u.bg} ${u.color}`}>
                              {urgencyLabel(activeResult.urgency)}
                            </Badge>
                          </div>
                          {activeResult.urgencyReasoning && (
                            <>
                              <Separator />
                              <div>
                                <div className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                                  {t("reasoning")}
                                </div>
                                <p className="text-sm text-gray-600 leading-relaxed">{activeResult.urgencyReasoning}</p>
                              </div>
                            </>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })()}
                </div>
              </div>

              <div className="grid grid-cols-12 gap-6">
                {/* Suggested team */}
                <div className="col-span-5">
                  <Card className="h-full border-black">
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Users className="w-5 h-5 text-gray-500" />
                        {t("suggestedTeam")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {activeResult.staffingRationale && (
                        <div className="p-4 rounded-lg bg-gray-50 border">
                          <div className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                            {t("staffing")}
                          </div>
                          <p className="text-sm text-gray-600 leading-relaxed">{activeResult.staffingRationale}</p>
                        </div>
                      )}

                      {lawyersLoading ? (
                        <div className="flex items-center gap-2 py-4 text-gray-500 text-sm">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {t("lawyersLoading")}
                        </div>
                      ) : lawyers.length === 0 ? (
                        <p className="text-sm text-gray-400 py-2">{t("lawyersEmpty")}</p>
                      ) : (
                        <div className="space-y-3">
                          {lawyers.map((lw, i) => {
                            const name =
                              localizedName({ name_en: lw.full_name_en, name_ar: lw.full_name_ar }, locale) ||
                              lw.full_name_en;
                            return (
                              <div key={lw.id} className="p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                                <div className="flex items-center gap-3 mb-3">
                                  <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center text-sm font-bold flex-shrink-0">
                                    {initials(name)}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="text-sm font-semibold truncate">{name}</div>
                                    <div className="text-xs text-gray-500">{i === 0 ? t("topMatch") : t("suggested")}</div>
                                  </div>
                                </div>
                                <div className="grid grid-cols-4 gap-2 text-center">
                                  <Stat label={t("casesInArea")} value={String(lw.casesInCategory)} />
                                  <Stat label={t("totalCases")} value={String(lw.totalCases)} />
                                  <Stat
                                    label={t("winRate")}
                                    value={lw.winRate == null ? "—" : `${lw.winRate}%`}
                                    icon={<Trophy className="w-3 h-3 text-amber-500" />}
                                  />
                                  <Stat
                                    label={t("rating")}
                                    value={lw.rating == null ? "—" : lw.rating.toFixed(1)}
                                    icon={<Star className="w-3 h-3 text-amber-500" />}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Similar past cases */}
                <div className="col-span-7">
                  <Card className="h-full">
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Scale className="w-5 h-5 text-gray-500" />
                        {t("similarCases")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {similarLoading ? (
                        <div className="flex items-center gap-2 py-4 text-gray-500 text-sm">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {t("similarLoading")}
                        </div>
                      ) : similar.length === 0 ? (
                        <p className="text-sm text-gray-400 py-2">{t("similarEmpty")}</p>
                      ) : (
                        similar.map((sc) => (
                          <div
                            key={sc.id}
                            className="flex items-start gap-4 p-4 rounded-lg border hover:bg-gray-50 transition-colors"
                          >
                            <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                              <FolderOpen className="w-4 h-4 text-gray-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                                <span className="text-xs font-mono text-gray-400" dir="ltr">
                                  {sc.file_number}
                                </span>
                                {sc.caseTypeName && (
                                  <Badge variant="outline" className="text-[10px]">
                                    {sc.caseTypeName}
                                  </Badge>
                                )}
                              </div>
                              <div className="text-sm font-medium text-gray-900 truncate">{sc.subject}</div>
                              <div className="text-xs text-gray-500 mt-1">
                                {t("statusLabel")}: {statusText(sc.status)}
                              </div>
                            </div>
                            <div className="flex-shrink-0 text-center">
                              <div className="w-12 h-12 rounded-full border-2 border-gray-200 flex items-center justify-center">
                                <span className="text-xs font-bold" dir="ltr">
                                  {sc.similarity}%
                                </span>
                              </div>
                              <div className="text-[9px] text-gray-400 uppercase mt-1">{t("similar")}</div>
                            </div>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>

              {/* Tags */}
              {mode === "case" && selectedCase ? (
                <TagApply
                  key={`${selectedCaseId}|${activeResult.primaryCategory}|${activeResult.suggestedTags.join(",")}`}
                  suggestableTags={suggestableTags}
                  currentTags={currentTags}
                  onApply={applyTags}
                />
              ) : (
                activeResult.suggestedTags.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Tags className="w-5 h-5 text-gray-500" />
                        {t("suggestedTags")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {activeResult.suggestedTags.map((tag, i) => (
                          <Badge key={`${tag}-${i}`} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-xs text-gray-400">{t("tagsTextNote")}</p>
                    </CardContent>
                  </Card>
                )
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

interface SimilarRaw {
  case_id: string;
  similarity: number;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="p-2 rounded-lg bg-gray-50">
      <div className="flex items-center justify-center gap-1">
        {icon}
        <span className="text-base font-bold" dir="ltr">
          {value}
        </span>
      </div>
      <div className="text-[9px] text-gray-500 uppercase leading-tight mt-0.5">{label}</div>
    </div>
  );
}

/** Tag confirm-chips + apply (case mode). Mounted with key={classification identity} so its
 *  selection + banners reset on a case switch AND a same-case reclassify, but not on Apply.
 *  Tracks only EXPLICIT de-selections (default = all suggestions checked). */
function TagApply({
  suggestableTags,
  currentTags,
  onApply,
}: {
  suggestableTags: string[];
  currentTags: string[];
  onApply: (toAdd: string[]) => Promise<boolean>;
}) {
  const t = useTranslations("caseClassification");
  const [deselected, setDeselected] = useState<Set<string>>(new Set());
  const [applying, setApplying] = useState(false);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const toggle = (tag: string) =>
    setDeselected((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });

  const toAdd = suggestableTags.filter((tag) => !deselected.has(tag));

  const apply = async () => {
    if (applying || !toAdd.length) return;
    setApplying(true);
    setErrMsg(null);
    try {
      const ok = await onApply(toAdd);
      if (ok) setAppliedMsg(t("applied"));
      else setErrMsg(t("errorApply"));
    } finally {
      setApplying(false);
    }
  };

  return (
    <Card className="border-black">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Tags className="w-5 h-5 text-gray-500" />
          {t("applyTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-gray-500">{t("applyDescription")}</p>

        {currentTags.length > 0 && (
          <div>
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">{t("currentTags")}</div>
            <div className="flex flex-wrap gap-2">
              {currentTags.map((tag, i) => (
                <Badge key={`${tag}-${i}`} className="gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Check className="w-3 h-3" />
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">{t("suggestedTags")}</div>
          {suggestableTags.length === 0 ? (
            <p className="text-sm text-gray-400">{t("noNewTags")}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {suggestableTags.map((tag) => {
                const on = !deselected.has(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggle(tag)}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs transition-colors ${
                      on
                        ? "bg-black text-white border-black"
                        : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    {on ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    {tag}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {errMsg && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">{errMsg}</div>}

        <div className="flex items-center justify-between gap-3">
          {appliedMsg ? (
            <div className="flex items-center gap-2 text-sm text-emerald-700">
              <CheckCircle className="w-4 h-4" />
              {appliedMsg}
            </div>
          ) : (
            <span />
          )}
          <Button
            className="gap-2 bg-black hover:bg-gray-800 text-white"
            onClick={apply}
            disabled={applying || toAdd.length === 0}
          >
            {applying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {applying ? t("applying") : t("apply")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** POST helper shared by both classify modes: defensive JSON parse + code→localized message. */
async function postClassify(
  payload: { caseId?: string; text?: string; locale: string; force?: boolean },
  t: ReturnType<typeof useTranslations>
): Promise<{ classification?: unknown; saved?: boolean; similar?: unknown }> {
  const res = await fetch("/api/ai/case-classification", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 429) {
      const seconds = typeof data?.retryAfter === "number" ? data.retryAfter : 60;
      throw new Error(t("rateLimited", { seconds }));
    }
    const byCode: Record<string, string> = {
      ai_not_configured: "errorNotConfigured",
      unauthenticated: "errorAuth",
      case_not_found: "errorNotFound",
      case_load_failed: "errorLoadCase",
      data_load_failed: "errorLoadCase",
      refused: "errorRefused",
      ai_disabled: "errorAiDisabled",
      rate_limit_unavailable: "errorRateLimitUnavailable",
    };
    const key =
      (typeof data?.code === "string" && byCode[data.code]) ||
      (res.status === 404 ? "errorNotFound" : res.status === 422 ? "errorRefused" : "errorGenerate");
    throw new Error(t(key));
  }
  return data ?? {};
}
