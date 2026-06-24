"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getClients, localizedName, type ClientOption } from "@/lib/supabase/queries";
import { normalizeAnalysis, type CaseAnalysis } from "@/lib/ai/case-summary";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  FileText,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CheckCircle,
  AlertTriangle,
  Shield,
  CalendarClock,
  ArrowRight,
  ArrowLeft,
  FileDown,
  Loader2,
} from "lucide-react";

interface CaseRow {
  id: string;
  file_number: string;
  subject: string;
  status: string;
  filing_date: string | null;
  caseTypeName: string;
  courtName: string;
  clientName: string;
  // The latest summary IN THE CURRENT PAGE LOCALE (null if none exists yet in this
  // language, even when one exists in the other language).
  summary: CaseAnalysis | null;
  // True if the case has a summary in ANY language. Drives the "summarized" visual
  // state (green check / badge) so a case done in English still reads as summarised
  // on /ar, and opening it there lazily fills in the Arabic version.
  hasAnySummary: boolean;
}

// Timeline dot colour by event type. Crucially NOT accessed without a fallback —
// an unknown type used to crash the page (cfg.color on undefined).
const timelineTypeConfig: Record<string, { color: string }> = {
  filing: { color: "bg-blue-500" },
  hearing: { color: "bg-purple-500" },
  order: { color: "bg-amber-500" },
  milestone: { color: "bg-gray-400" },
};
const TIMELINE_FALLBACK = { color: "bg-gray-400" };

export default function CaseSummariesPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  // Remount the view on locale change (key={locale}). A locale switch then becomes a
  // clean reload in the new language rather than an in-place refetch over state that
  // still holds the other language — so there is no wrong-language flash, no summary
  // generated for the old locale leaking into the new view, and no carried-over spinner.
  return <CaseSummariesView key={locale} locale={locale} />;
}

function CaseSummariesView({ locale }: { locale: string }) {
  const t = useTranslations("caseSummaries");
  const tStatus = useTranslations("cases.statuses");
  const supabase = createClient();

  const [cases, setCases] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [generatingIds, setGeneratingIds] = useState<Set<string>>(new Set());
  const [exportingIds, setExportingIds] = useState<Set<string>>(new Set());
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});
  const [unsavedIds, setUnsavedIds] = useState<Set<string>>(new Set());

  const statusText = (s: string) => (tStatus.has(s) ? tStatus(s) : s.replace(/_/g, " "));
  const riskLabel = (level: string) =>
    t.has(`riskLevels.${level}`) ? t(`riskLevels.${level}`) : level;

  // Fetch real cases + their latest persisted summary. Returns rows; the effect
  // owns the loading/error state so we can apply a stale-response guard.
  const fetchCases = useCallback(async (): Promise<CaseRow[]> => {
    // Load summaries tolerantly: if the `language` column doesn't exist yet (migration
    // 00006 not applied), a SELECT naming it errors, which would crash the whole page —
    // so retry without it and keep loading. Such rows then have no language and are
    // treated as unknown (they never match a locale, so they regenerate on open).
    const fetchSummaries = async () => {
      const withLang = await supabase
        .from("ai_summaries")
        .select("case_id, result, language, created_at")
        .order("created_at", { ascending: false });
      if (!withLang.error) return withLang;
      return supabase
        .from("ai_summaries")
        .select("case_id, result, created_at")
        .order("created_at", { ascending: false });
    };

    const [
      { data: caseData, error: caseErr },
      { data: partyData, error: partyErr },
      clientList,
      { data: summaryData, error: summaryErr },
    ] = await Promise.all([
      supabase
        .from("cases")
        .select(
          "id, file_number, subject, status, filing_date, case_type:case_type_id(name_en,name_ar), court:court_id(name_en,name_ar)"
        )
        .order("created_at", { ascending: false }),
      supabase.from("case_parties").select("case_id, party_id").eq("party_type", "client").order("created_at", { ascending: true }),
      getClients(supabase),
      fetchSummaries(),
    ]);

    if (caseErr) throw caseErr;
    if (partyErr) throw partyErr;
    if (summaryErr) throw summaryErr;

    const clientById = new Map<string, ClientOption>(clientList.map((c) => [c.id, c]));
    const clientByCase = new Map<string, string>();
    (partyData ?? []).forEach((p) => {
      if (!clientByCase.has(p.case_id)) clientByCase.set(p.case_id, p.party_id);
    });

    // summaryData is ordered created_at desc, so the first matching row per case is the
    // latest. Keep TWO things: the latest summary in the CURRENT locale (what we render),
    // and whether the case has a summary in any language (the "summarised" state).
    // `language` is absent from the type on the no-column fallback path, so widen the row.
    const summaryRows = (summaryData ?? []) as Array<{
      case_id: string;
      result: unknown;
      language?: string | null;
    }>;
    const summaryByCase = new Map<string, CaseAnalysis>();
    const casesWithAnySummary = new Set<string>();
    summaryRows.forEach((s) => {
      casesWithAnySummary.add(s.case_id);
      // EXACT language match only. A legacy/unknown-language row (NULL, or no column
      // pre-migration) deliberately matches no locale, so it never renders as the wrong
      // language — the case still shows as summarised and the current locale's version is
      // generated on demand when opened.
      if (s.language === locale && s.result && !summaryByCase.has(s.case_id)) {
        summaryByCase.set(s.case_id, normalizeAnalysis(s.result));
      }
    });

    return (caseData ?? []).map((c) => {
      const clientId = clientByCase.get(c.id) ?? null;
      const client = clientId ? clientById.get(clientId) : null;
      const ct = Array.isArray(c.case_type) ? c.case_type[0] : c.case_type;
      const court = Array.isArray(c.court) ? c.court[0] : c.court;
      return {
        id: c.id,
        file_number: c.file_number,
        subject: c.subject,
        status: c.status,
        filing_date: c.filing_date,
        caseTypeName: localizedName(ct, locale),
        courtName: localizedName(court, locale),
        clientName: client ? localizedName(client, locale) || client.name_en || client.name_ar || "" : "",
        summary: summaryByCase.get(c.id) ?? null,
        hasAnySummary: casesWithAnySummary.has(c.id),
      };
    });
  }, [supabase, locale]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchCases()
      .then((rows) => {
        if (active) setCases(rows);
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
  }, [fetchCases, t]);

  // autoExpand=false is used by the lazy fill-on-open path: the card is already open, so
  // a completed generation must not re-open it if the user has since collapsed it.
  const handleGenerate = async (caseId: string, autoExpand = true) => {
    if (generatingIds.has(caseId)) return; // guard double-clicks: avoid double spend + duplicate row
    setGeneratingIds((prev) => new Set(prev).add(caseId));
    setCardErrors((prev) => {
      const next = { ...prev };
      delete next[caseId];
      return next;
    });
    try {
      const res = await fetch("/api/ai/case-summaries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // locale is fixed for this mounted view (the page remounts on locale change), so
        // the result is always in the current language — no mid-flight stale-locale risk.
        body: JSON.stringify({ caseId, locale }),
      });
      // A non-JSON body (e.g. a gateway 504 HTML page) must not throw a raw
      // SyntaxError over our friendly message.
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 429) {
          const seconds = typeof data?.retryAfter === "number" ? data.retryAfter : 60;
          throw new Error(t("rateLimited", { seconds }));
        }
        throw new Error(data?.error || t("errorGenerate"));
      }

      // Responses are keyed by caseId, so concurrent generations never overwrite
      // each other's results — no stale-response guard needed here.
      const analysis = normalizeAnalysis(data?.analysis);
      setCases((prev) =>
        prev.map((c) => (c.id === caseId ? { ...c, summary: analysis, hasAnySummary: true } : c))
      );
      if (autoExpand) setExpandedId(caseId);
      setUnsavedIds((prev) => {
        const next = new Set(prev);
        if (data?.saved) next.delete(caseId);
        else next.add(caseId);
        return next;
      });
    } catch (e) {
      setCardErrors((prev) => ({
        ...prev,
        [caseId]: e instanceof Error ? e.message : t("errorGenerate"),
      }));
    } finally {
      setGeneratingIds((prev) => {
        const next = new Set(prev);
        next.delete(caseId);
        return next;
      });
    }
  };

  const handleExport = async (c: CaseRow) => {
    if (!c.summary) return;
    setExportingIds((prev) => new Set(prev).add(c.id));
    setCardErrors((prev) => {
      const next = { ...prev };
      delete next[c.id];
      return next;
    });
    try {
      // Dynamic import keeps the heavy PDF library out of the initial bundle.
      const { downloadCaseSummaryPdf } = await import("@/components/case-summary-pdf");
      await downloadCaseSummaryPdf({
        analysis: c.summary,
        meta: {
          fileNumber: c.file_number,
          subject: c.subject,
          client: c.clientName,
          court: c.courtName,
          caseType: c.caseTypeName,
          status: statusText(c.status),
          filingDate: c.filing_date || "",
        },
        labels: {
          pdfTitle: t("pdfTitle"),
          executiveSummary: t("executiveSummary"),
          keyFacts: t("keyFacts"),
          legalIssues: t("legalIssues"),
          relevantLaws: t("relevantLaws"),
          statusNextSteps: t("statusNextSteps"),
          riskAssessment: t("riskAssessment"),
          timeline: t("timeline"),
          riskLevel: riskLabel(c.summary.riskAssessment.level),
          scoreLabel: t("scoreLabel"),
          disclaimer: t("disclaimer"),
          riskEstimate: t("riskEstimate"),
        },
        locale,
        fileName: `case-summary-${c.file_number.replace(/[^\w-]/g, "_")}.pdf`,
      });
    } catch (e) {
      console.error(e);
      setCardErrors((prev) => ({ ...prev, [c.id]: t("errorExport") }));
    } finally {
      setExportingIds((prev) => {
        const next = new Set(prev);
        next.delete(c.id);
        return next;
      });
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  // Opening a card that is summarised in another language but NOT the current one
  // lazily generates the current-language version on demand. We only do this when
  // EXPANDING (not collapsing), when nothing is in flight, and when there is no prior
  // error for this card (so a failed call shows a manual retry instead of auto-retrying
  // on every toggle). The first-ever summary for a case stays a manual Generate click.
  const openCard = (c: CaseRow) => {
    const willExpand = expandedId !== c.id;
    toggleExpand(c.id);
    if (willExpand && !c.summary && c.hasAnySummary && !generatingIds.has(c.id) && !cardErrors[c.id]) {
      handleGenerate(c.id, false); // already expanding; don't force re-open on completion
    }
  };

  const DirArrow = locale === "ar" ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <FileText className="w-5 h-5 text-white" />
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
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center gap-2 py-20 text-gray-500">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>{t("loading")}</span>
        </div>
      )}

      {/* Load error */}
      {!loading && error && (
        <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded p-4">{error}</div>
      )}

      {/* Empty */}
      {!loading && !error && cases.length === 0 && (
        <div className="text-center py-20 text-gray-500">
          <FileText className="w-10 h-10 mx-auto mb-3 text-gray-300" />
          <p>{t("empty")}</p>
        </div>
      )}

      {/* Cases List */}
      {!loading && !error && cases.length > 0 && (
        <div className="space-y-4">
          {cases.map((c) => {
            const generating = generatingIds.has(c.id);
            return (
              <Card key={c.id} className={expandedId === c.id ? "border-black" : ""}>
                {/* Case Header Row */}
                <div
                  className={`flex items-center justify-between p-5 ${c.hasAnySummary ? "cursor-pointer" : ""}`}
                  onClick={() => c.hasAnySummary && openCard(c)}
                >
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        c.hasAnySummary ? "bg-black" : "bg-gray-100"
                      }`}
                    >
                      {c.hasAnySummary ? (
                        <CheckCircle className="w-5 h-5 text-white" />
                      ) : (
                        <FileText className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono text-gray-400" dir="ltr">
                          {c.file_number}
                        </span>
                        {c.caseTypeName && (
                          <Badge variant="outline" className="text-[10px]">
                            {c.caseTypeName}
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${
                            c.hasAnySummary
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-gray-50 text-gray-500 border-gray-200"
                          }`}
                        >
                          {c.hasAnySummary ? t("summaryGenerated") : t("notGenerated")}
                        </Badge>
                      </div>
                      <div className="text-sm font-semibold text-gray-900 mt-1 truncate">{c.subject}</div>
                      <div className="text-xs text-gray-500 mt-0.5 flex flex-wrap gap-x-1">
                        {[
                          c.clientName ? <span key="cl">{c.clientName}</span> : null,
                          c.courtName ? <span key="co">{c.courtName}</span> : null,
                          c.filing_date ? (
                            <span key="fd">
                              {t("filed")} <span dir="ltr">{c.filing_date}</span>
                            </span>
                          ) : null,
                        ]
                          .filter(Boolean)
                          .map((node, i) => (
                            <span key={i} className="flex gap-x-1">
                              {i > 0 && <span aria-hidden>·</span>}
                              {node}
                            </span>
                          ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 ms-4">
                    {generating ? (
                      <Button disabled className="gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {t("generating")}
                      </Button>
                    ) : c.summary ? (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5"
                          disabled={exportingIds.has(c.id)}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleExport(c);
                          }}
                        >
                          {exportingIds.has(c.id) ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <FileDown className="w-4 h-4" />
                          )}
                          {exportingIds.has(c.id) ? t("exporting") : t("exportPdf")}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleGenerate(c.id);
                          }}
                        >
                          <Sparkles className="w-4 h-4" />
                          {t("regenerate")}
                        </Button>
                        {expandedId === c.id ? (
                          <ChevronUp className="w-5 h-5 text-gray-400" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-gray-400" />
                        )}
                      </>
                    ) : c.hasAnySummary ? (
                      // Summarised in the OTHER language only. Opening the card lazily
                      // generates this language's version, so the row just needs to look
                      // expandable.
                      expandedId === c.id ? (
                        <ChevronUp className="w-5 h-5 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-gray-400" />
                      )
                    ) : (
                      <Button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleGenerate(c.id);
                        }}
                        className="gap-2 bg-black hover:bg-gray-800 text-white"
                      >
                        <Sparkles className="w-4 h-4" />
                        {t("generate")}
                      </Button>
                    )}
                  </div>
                </div>

                {/* Per-card error / unsaved warning */}
                {cardErrors[c.id] && (
                  <div className="mx-5 mb-4 -mt-1 text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
                    {cardErrors[c.id]}
                  </div>
                )}
                {unsavedIds.has(c.id) && (
                  <div className="mx-5 mb-4 -mt-1 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                    {t("notSaved")}
                  </div>
                )}

                {/* Expanded Summary Content */}
                {expandedId === c.id && c.summary && (
                  <CardContent className="px-5 pb-6 pt-0">
                    <Separator className="mb-6" />

                    {/* AI disclaimer */}
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 mb-6 text-xs text-amber-800">
                      <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <span>{t("disclaimer")}</span>
                    </div>

                    <div className="grid grid-cols-12 gap-6">
                      {/* Main Content */}
                      <div className="col-span-8 space-y-6">
                        {/* Executive Summary */}
                        {c.summary.executiveSummary && (
                          <div>
                            <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-black" />
                              {t("executiveSummary")}
                            </h3>
                            <div className="p-4 rounded-lg bg-gray-50 border">
                              <p className="text-sm text-gray-700 leading-relaxed">
                                {c.summary.executiveSummary}
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Key Facts */}
                        {c.summary.keyFacts.length > 0 && (
                          <div>
                            <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-black" />
                              {t("keyFacts")}
                            </h3>
                            <div className="space-y-2">
                              {c.summary.keyFacts.map((fact, i) => (
                                <div
                                  key={i}
                                  className="flex items-start gap-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors"
                                >
                                  <div className="w-6 h-6 rounded-full bg-black text-white flex items-center justify-center flex-shrink-0 text-xs font-bold">
                                    {i + 1}
                                  </div>
                                  <p className="text-sm text-gray-700 leading-relaxed">{fact}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Legal Issues */}
                        {c.summary.legalIssues.length > 0 && (
                          <div>
                            <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-black" />
                              {t("legalIssues")}
                            </h3>
                            <div className="space-y-2">
                              {c.summary.legalIssues.map((issue, i) => (
                                <div
                                  key={i}
                                  className="flex items-start gap-3 p-3 rounded-lg bg-amber-50 border border-amber-200"
                                >
                                  <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                                  <p className="text-sm text-amber-800 leading-relaxed">{issue}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Relevant Laws & Precedents */}
                        {c.summary.relevantLaws.length > 0 && (
                          <div>
                            <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-black" />
                              {t("relevantLaws")}
                            </h3>
                            <div className="rounded-lg border overflow-hidden">
                              <table className="w-full">
                                <thead>
                                  <tr className="bg-gray-50 border-b">
                                    <th className="text-start text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                                      {t("colLaw")}
                                    </th>
                                    <th className="text-start text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                                      {t("colArticle")}
                                    </th>
                                    <th className="text-start text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                                      {t("colRelevance")}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {c.summary.relevantLaws.map((law, i) => (
                                    <tr key={i} className="border-b last:border-b-0 hover:bg-gray-50">
                                      <td className="px-4 py-3 text-sm font-medium text-gray-900">{law.law}</td>
                                      <td className="px-4 py-3 text-sm font-mono text-gray-600">{law.article}</td>
                                      <td className="px-4 py-3 text-sm text-gray-600">{law.relevance}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {/* Current Status & Next Steps */}
                        {(c.summary.currentStatus || c.summary.nextSteps.length > 0) && (
                          <div>
                            <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-black" />
                              {t("statusNextSteps")}
                            </h3>
                            {c.summary.currentStatus && (
                              <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 mb-4">
                                <p className="text-sm text-blue-800 leading-relaxed">{c.summary.currentStatus}</p>
                              </div>
                            )}
                            <div className="space-y-2">
                              {c.summary.nextSteps.map((step, i) => (
                                <div key={i} className="flex items-start gap-3 p-3 rounded-lg border">
                                  <DirArrow className="w-4 h-4 text-black flex-shrink-0 mt-0.5" />
                                  <p className="text-sm text-gray-700 leading-relaxed">{step}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Sidebar */}
                      <div className="col-span-4 space-y-6">
                        {/* Risk Assessment */}
                        <Card
                          className={`border-2 ${
                            c.summary.riskAssessment.level === "low"
                              ? "border-emerald-200"
                              : c.summary.riskAssessment.level === "medium"
                              ? "border-amber-200"
                              : "border-red-200"
                          }`}
                        >
                          <CardHeader className="pb-3">
                            <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                              <Shield className="w-4 h-4" />
                              {t("riskAssessment")}
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="flex flex-col items-center mb-4">
                              <div
                                className={`w-20 h-20 rounded-full border-4 flex items-center justify-center mb-2 ${
                                  c.summary.riskAssessment.level === "low"
                                    ? "border-emerald-500"
                                    : c.summary.riskAssessment.level === "medium"
                                    ? "border-amber-500"
                                    : "border-red-500"
                                }`}
                              >
                                <div className="text-center">
                                  <div className="text-2xl font-bold">{c.summary.riskAssessment.score}</div>
                                  <div className="text-[9px] text-gray-500 uppercase" dir="ltr">
                                    /100
                                  </div>
                                </div>
                              </div>
                              <Badge
                                className={`text-xs mt-1 ${
                                  c.summary.riskAssessment.level === "low"
                                    ? "bg-emerald-100 text-emerald-700"
                                    : c.summary.riskAssessment.level === "medium"
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-red-100 text-red-700"
                                }`}
                              >
                                {riskLabel(c.summary.riskAssessment.level)}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-gray-600 text-center font-medium">{t("scoreLabel")}</p>
                            <p className="text-[10px] text-gray-400 text-center mb-2">{t("riskEstimate")}</p>
                            {c.summary.riskAssessment.summary && (
                              <p className="text-xs text-gray-600 text-center mb-4 leading-relaxed">
                                {c.summary.riskAssessment.summary}
                              </p>
                            )}
                            {c.summary.riskAssessment.risks.length > 0 && (
                              <>
                                <Separator className="my-3" />
                                <div className="space-y-2">
                                  {c.summary.riskAssessment.risks.map((risk, i) => (
                                    <div key={i} className="flex items-start gap-2 p-2 rounded-lg bg-gray-50">
                                      <div
                                        className={`w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5 ${
                                          risk.severity === "high"
                                            ? "bg-red-500"
                                            : risk.severity === "medium"
                                            ? "bg-amber-500"
                                            : "bg-emerald-500"
                                        }`}
                                      />
                                      <span className="text-xs text-gray-600 leading-relaxed">{risk.risk}</span>
                                    </div>
                                  ))}
                                </div>
                              </>
                            )}
                          </CardContent>
                        </Card>

                        {/* Timeline */}
                        {c.summary.timeline.length > 0 && (
                          <Card>
                            <CardHeader className="pb-3">
                              <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                                <CalendarClock className="w-4 h-4" />
                                {t("timeline")}
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="space-y-0">
                                {c.summary.timeline.map((event, i) => {
                                  const cfg = timelineTypeConfig[event.type] ?? TIMELINE_FALLBACK;
                                  return (
                                    <div key={i} className="flex items-start gap-3 relative">
                                      {i < c.summary!.timeline.length - 1 && (
                                        <div className="absolute start-[7px] top-5 bottom-0 w-px bg-gray-200" />
                                      )}
                                      <div className={`w-4 h-4 rounded-full flex-shrink-0 mt-0.5 ${cfg.color}`} />
                                      <div className="pb-4 min-w-0">
                                        <div className="text-[10px] font-mono text-gray-400">{event.date}</div>
                                        <div className="text-xs text-gray-700 leading-relaxed mt-0.5">
                                          {event.event}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </CardContent>
                          </Card>
                        )}
                      </div>
                    </div>
                  </CardContent>
                )}

                {/* Summarised in another language only: lazily filling this language.
                    openCard() auto-triggers generation; this shows the in-progress
                    state, or a manual retry if a prior attempt errored. */}
                {expandedId === c.id && !c.summary && c.hasAnySummary && (
                  <CardContent className="px-5 pb-6 pt-0">
                    <Separator className="mb-6" />
                    <div className="flex flex-col items-center justify-center gap-3 py-8 text-gray-500">
                      {generating ? (
                        <>
                          <Loader2 className="w-6 h-6 animate-spin" />
                          <span className="text-sm">{t("generating")}</span>
                        </>
                      ) : (
                        <Button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleGenerate(c.id, false);
                          }}
                          className="gap-2 bg-black hover:bg-gray-800 text-white"
                        >
                          <Sparkles className="w-4 h-4" />
                          {t("generate")}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
