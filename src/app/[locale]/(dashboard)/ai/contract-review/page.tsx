"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getCases, type CaseListItem } from "@/lib/supabase/queries";
import {
  MIN_CONTRACT_CHARS,
  normalizeReview,
  displayOverviewValue,
  contentDir,
  type ContractReview,
  type ClauseCategory,
  type ClauseStatus,
} from "@/lib/ai/contract-review";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Upload,
  FileText,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Shield,
  Users,
  DollarSign,
  Clock,
  Scale,
  Sparkles,
  Download,
  Eye,
  Pen,
  ListChecks,
  ChevronRight,
  ChevronLeft,
  Zap,
  Gavel,
  Lightbulb,
  Lock,
  Loader2,
  Library,
  History,
  Briefcase,
  Trash2,
  Info,
} from "lucide-react";

// ---------- config maps (client-side; the model emits a category code, not a React node) ----------

const CATEGORY_ICON: Record<ClauseCategory, React.ComponentType<{ className?: string }>> = {
  parties: Users,
  scope: FileText,
  payment: DollarSign,
  term_termination: Clock,
  liability: Shield,
  confidentiality: Eye,
  ip: Lightbulb,
  force_majeure: Zap,
  dispute_resolution: Scale,
  governing_law: Gavel,
  warranties: CheckCircle,
  data_protection: Lock,
  other: FileText,
};

const STATUS_CONFIG: Record<
  ClauseStatus,
  { color: string; badgeColor: string; dotColor: string; icon: React.ComponentType<{ className?: string }> }
> = {
  approved: {
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    badgeColor: "bg-emerald-600 text-white",
    dotColor: "bg-emerald-500",
    icon: CheckCircle,
  },
  "needs-revision": {
    color: "bg-amber-50 text-amber-700 border-amber-200",
    badgeColor: "bg-amber-500 text-white",
    dotColor: "bg-amber-500",
    icon: AlertTriangle,
  },
  critical: {
    color: "bg-red-50 text-red-700 border-red-200",
    badgeColor: "bg-red-600 text-white",
    dotColor: "bg-red-500",
    icon: XCircle,
  },
};

const RISK_LEVEL_TEXT: Record<string, string> = {
  high: "text-red-600",
  medium: "text-amber-600",
  low: "text-emerald-600",
  good: "text-emerald-600",
};

function ringColor(score: number): string {
  if (score >= 67) return "border-red-500";
  if (score >= 34) return "border-amber-500";
  return "border-emerald-500";
}

// ---------- row types ----------

interface DocRow {
  id: string;
  name: string;
  file_type: string;
  created_at: string;
}
interface RecentReviewRow {
  id: string;
  document_name: string | null;
  document_id: string | null;
  case_id: string | null;
  created_at: string;
}
interface SimilarClause {
  clause_id: string;
  review_id: string;
  document_name: string | null;
  case_id: string | null;
  clause_title: string | null;
  clause_text: string | null;
  language: string | null;
  similarity: number;
}

const ACCEPT = ".pdf,.docx";
const MAX_FILE_BYTES = 15 * 1024 * 1024;

export default function ContractReviewPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  // Remount on locale switch so no stale-locale state (a review in the other language, a phantom
  // spinner) leaks across /en <-> /ar. Kills a whole class of locale-switch bugs at once (§6 lesson).
  return <ContractReviewView key={locale} locale={locale} />;
}

function ContractReviewView({ locale }: { locale: string }) {
  const t = useTranslations("contractReview");
  const supabase = useMemo(() => createClient(), []);
  const isRtl = locale === "ar";

  // input
  const [inputMode, setInputMode] = useState<"paste" | "upload">("paste");
  const [pastedText, setPastedText] = useState("");
  const [fileObj, setFileObj] = useState<File | null>(null);
  const [extractedText, setExtractedText] = useState("");
  const [fileName, setFileName] = useState("");
  const [uploadedDocId, setUploadedDocId] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [caseId, setCaseId] = useState("");
  const [cases, setCases] = useState<CaseListItem[]>([]);

  // review
  const [analyzing, setAnalyzing] = useState(false);
  const [review, setReview] = useState<ContractReview | null>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [reviewDocName, setReviewDocName] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  const [cached, setCached] = useState(false);
  const reviewingRef = useRef(false);

  // review UI
  const [activeTab, setActiveTab] = useState("clause-review");
  const [selectedClause, setSelectedClause] = useState(0);
  const [exporting, setExporting] = useState(false);

  // Similar clauses, TAGGED by clause index: the result is "ready" only when similar.index matches the
  // selected clause. Loading is DERIVED from that tag (never a flag set synchronously in the effect),
  // so a stale response never renders under another clause and there's no cascading-render setState.
  const [similar, setSimilar] = useState<{ index: number; matches: SimilarClause[]; error: boolean }>({
    index: -1,
    matches: [],
    error: false,
  });
  // Per-clause result cache (keyed by clause index within the current review) so re-selecting a clause
  // or flipping tabs doesn't re-bill an embedding call. Cleared whenever a new review is loaded.
  const similarCache = useRef<Map<number, SimilarClause[]>>(new Map());

  // lists
  const [documents, setDocuments] = useState<DocRow[]>([]);
  const [recentReviews, setRecentReviews] = useState<RecentReviewRow[]>([]);
  const [showLibrary, setShowLibrary] = useState(false);
  const [openingDoc, setOpeningDoc] = useState<string | null>(null);
  const [listsError, setListsError] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");

  // trust / compliance / admin
  const [consentAck, setConsentAck] = useState(true); // assume acked until localStorage says otherwise (avoids a flash)
  const [confirmState, setConfirmState] = useState<
    { title: string; body: string; confirmLabel: string; danger?: boolean; onConfirm: () => void } | null
  >(null);
  const [quotaPct, setQuotaPct] = useState<number | null>(null);
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [togglingAi, setTogglingAi] = useState(false);
  const CONSENT_KEY = "cr_ai_consent_ack_v1";

  const effectiveText = (extractedText.trim() ? extractedText : pastedText).trim();
  const canReview = !analyzing && !extracting && effectiveText.length >= MIN_CONTRACT_CHARS;

  // Case lookup so Recent Reviews can name the linked case (the list stores only case_id). Built from
  // the same `cases` already loaded for the picker — a review whose case is beyond the fetch cap (or
  // unlinked) simply shows no case, never a raw UUID.
  const casesById = useMemo(() => {
    const map = new Map<string, CaseListItem>();
    for (const c of cases) map.set(c.id, c);
    return map;
  }, [cases]);

  const statusLabel = (s: ClauseStatus) => (t.has(`status.${s}`) ? t(`status.${s}`) : s);
  const categoryLabel = (c: ClauseCategory) => (t.has(`category.${c}`) ? t(`category.${c}`) : c);
  const riskLabel = (lvl: string) => (t.has(`risk.${lvl}`) ? t(`risk.${lvl}`) : lvl);
  // Localize the "(not stated)" sentinel for display so an unstated overview field doesn't leak the
  // English literal into the Arabic UI (the value is stored as the English sentinel by design).
  const ovVal = (v: string) => displayOverviewValue(v, t("notStated"));

  // ----- initial lists -----
  const loadLists = useCallback(async () => {
    const [docsRes, reviewsRes, caseRows] = await Promise.all([
      supabase
        .from("documents")
        .select("id, name, file_type, created_at")
        .like("storage_path", "contracts/%")
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("contract_reviews")
        .select("id, document_name, document_id, case_id, created_at")
        .eq("language", locale)
        .order("created_at", { ascending: false })
        .limit(20),
      getCases(supabase).catch(() => [] as CaseListItem[]),
    ]);
    // Surface a real fetch failure instead of resolving to [] (which would render as "empty library").
    if (docsRes.error || reviewsRes.error) throw docsRes.error ?? reviewsRes.error;
    return {
      docs: (docsRes.data ?? []) as DocRow[],
      reviews: (reviewsRes.data ?? []) as RecentReviewRow[],
      caseRows,
    };
  }, [supabase, locale]);

  useEffect(() => {
    let active = true;
    loadLists()
      .then(({ docs, reviews, caseRows }) => {
        if (!active) return;
        setDocuments(docs);
        setRecentReviews(reviews);
        setCases(caseRows);
        setListsError(false);
      })
      .catch((e) => {
        if (!active) return;
        console.error("contract-review lists load failed:", e);
        setListsError(true);
      });
    return () => {
      active = false;
    };
  }, [loadLists]);

  const refreshLists = useCallback(() => {
    loadLists()
      .then(({ docs, reviews }) => {
        setDocuments(docs);
        setRecentReviews(reviews);
        setListsError(false);
      })
      // A background refresh (after a review) keeps the already-loaded lists on failure — don't flip to
      // the error state and mask valid data. Only the initial load drives listsError (empty vs error).
      .catch((e) => console.error("contract-review lists refresh failed:", e));
  }, [loadLists]);

  const refreshQuota = useCallback(() => {
    fetch("/api/ai/contract-review/usage")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.capTokens === "number" && d.capTokens > 0 && typeof d.usedTokens === "number") {
          setQuotaPct(Math.min(100, Math.round((d.usedTokens / d.capTokens) * 100)));
        }
      })
      .catch(() => {});
  }, []);

  // ----- consent ack (localStorage), daily-budget usage, firm AI status + admin role -----
  useEffect(() => {
    let active = true;
    refreshQuota();
    (async () => {
      let acked = false;
      try {
        acked = localStorage.getItem(CONSENT_KEY) === "1";
      } catch {
        acked = false;
      }
      if (active) setConsentAck(acked);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active || !user) return;
      const [tRes, pRes] = await Promise.all([
        supabase.from("tenants").select("ai_enabled").maybeSingle(),
        supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
      ]);
      if (!active) return;
      const en = (tRes.data as { ai_enabled?: boolean } | null)?.ai_enabled;
      setAiEnabled(en === false ? false : true);
      setIsAdmin((pRes.data as { role?: string } | null)?.role === "admin");
    })();
    return () => {
      active = false;
    };
  }, [supabase, refreshQuota]);

  const acknowledgeConsent = () => {
    try {
      localStorage.setItem(CONSENT_KEY, "1");
    } catch {
      /* private mode: keep it acked for this session anyway */
    }
    setConsentAck(true);
    // Persist a tamper-proof, per-user acceptance record for the firm's PDPL evidence. Best-effort — the
    // localStorage flag remains the UX gate; this only adds an auditable record server-side.
    void fetch("/api/ai/contract-review/consent", { method: "POST" }).catch(() => {});
  };

  // ----- file extraction -----
  const extractToken = useRef(0);
  const handleFile = useCallback(
    async (file: File) => {
      setInputError(null);
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (!["pdf", "docx"].includes(ext)) {
        setInputError(t("unsupportedType"));
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setInputError(t("fileTooLarge"));
        return;
      }
      const token = ++extractToken.current;
      setFileObj(file);
      setFileName(file.name);
      setUploadedDocId(null);
      setPastedText("");
      setExtractedText("");
      setExtracting(true);
      try {
        const { extractTextFromFile } = await import("@/lib/contract-extract");
        const text = await extractTextFromFile(file);
        if (token !== extractToken.current) return; // a newer file superseded this one
        if (!text) {
          setInputError(t("extractEmpty"));
          setFileObj(null);
          setFileName("");
        } else {
          setExtractedText(text);
        }
      } catch (e) {
        console.error("extraction failed:", e);
        if (token !== extractToken.current) return;
        setInputError(t("extractError"));
        setFileObj(null);
        setFileName("");
      } finally {
        if (token === extractToken.current) setExtracting(false);
      }
    },
    [t]
  );

  // ----- run a review -----
  const runReview = useCallback(
    async (force: boolean) => {
      if (reviewingRef.current) return;
      const text = effectiveText;
      if (!text) {
        setInputError(t("errorMissingInput"));
        return;
      }
      if (text.length < MIN_CONTRACT_CHARS) {
        setInputError(t("errorTooShort"));
        return;
      }
      reviewingRef.current = true;
      setAnalyzing(true);
      setInputError(null);
      setTruncated(false);
      setNotSaved(false);
      setCached(false);

      const docName = fileName || (locale === "ar" ? "عقد ملصوق" : "Pasted contract");
      let documentId = uploadedDocId;

      try {
        // Upload a freshly-chosen file first (so the Documents Library has the real file), unless it's
        // already stored (uploadedDocId set from a prior upload or a library doc).
        if (fileObj && !documentId) {
          const fd = new FormData();
          fd.append("file", fileObj);
          if (caseId) fd.append("caseId", caseId);
          const upRes = await fetch("/api/ai/contract-review/upload", { method: "POST", body: fd });
          const upData = await upRes.json().catch(() => null);
          if (!upRes.ok || !upData?.documentId) {
            // Surface the real reason (403 ai_disabled / 429 rate_limited) from the now-gated upload
            // route instead of a generic upload error.
            setInputError(!upRes.ok ? messageForError(upRes, upData, t) : t("errorUpload"));
            return;
          }
          documentId = upData.documentId as string;
          setUploadedDocId(documentId);
        }

        const res = await fetch("/api/ai/contract-review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, documentId, documentName: docName, caseId: caseId || undefined, locale, force }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setInputError(messageForError(res, data, t));
          return;
        }
        const rv = normalizeReview(data.review).review;
        setReview(rv);
        setReviewId(typeof data.reviewId === "string" ? data.reviewId : null);
        setReviewDocName(docName);
        setTruncated(data.truncated === true);
        setNotSaved(data.saved === false);
        setCached(data.cached === true);
        setSelectedClause(0);
        setActiveTab("clause-review");
        similarCache.current.clear();
        setSimilar({ index: -1, matches: [], error: false });
        // Announce completion to assistive tech (the analyzing live region unmounts on completion).
        setAnnounce(t("reviewComplete", { count: rv.clauses.length, risk: rv.riskScore }));
        refreshLists();
        refreshQuota();
      } catch (e) {
        console.error("contract review failed:", e);
        setInputError(t("errorGenerate"));
      } finally {
        setAnalyzing(false);
        reviewingRef.current = false;
      }
    },
    [effectiveText, fileName, fileObj, uploadedDocId, caseId, locale, t, refreshLists, refreshQuota]
  );

  // ----- load a stored review (recent reviews / a library doc with an existing review) -----
  const loadStoredReview = useCallback(
    async (id: string) => {
      const { data, error } = await supabase
        .from("contract_reviews")
        .select("id, document_name, result, source_text, case_id, document_id")
        .eq("id", id)
        .maybeSingle();
      if (error || !data || !(data as { result?: unknown }).result) {
        setInputError(t("errorGenerate"));
        return;
      }
      const row = data as {
        id: string;
        document_name: string | null;
        result: unknown;
        source_text: string | null;
        case_id: string | null;
        document_id: string | null;
      };
      const rv = normalizeReview(row.result, { sourceText: row.source_text ?? undefined }).review;
      setReview(rv);
      setAnnounce(t("reviewComplete", { count: rv.clauses.length, risk: rv.riskScore }));
      setReviewId(row.id);
      setReviewDocName(row.document_name ?? "");
      // Record the access (reopening privileged material) for the audit trail. Best-effort, non-blocking.
      void fetch("/api/ai/contract-review/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "view", reviewId: row.id, documentId: row.document_id }),
      }).catch(() => {});
      setTruncated((row.result as { truncated?: unknown })?.truncated === true);
      setNotSaved(false);
      setCached(false);
      // Clear any stale input-state error (e.g. a prior failed Review) so the review-state banner
      // doesn't show it over a correctly-loaded review.
      setInputError(null);
      // Restore the input SOURCE so Re-review re-runs on the SAME contract (not an empty/stale paste
      // box) under the original name + case/document link. source_text was persisted by the route.
      const src = typeof row.source_text === "string" ? row.source_text : "";
      setExtractedText(src);
      setPastedText("");
      setFileObj(null);
      setFileName(row.document_name ?? "");
      setUploadedDocId(row.document_id ?? null);
      setCaseId(row.case_id ?? "");
      setInputMode(src ? "upload" : "paste");
      setSelectedClause(0);
      setActiveTab("clause-review");
      similarCache.current.clear();
      setSimilar({ index: -1, matches: [], error: false });
    },
    [supabase, t]
  );

  // ----- open a library document -----
  const openLibraryDoc = useCallback(
    async (doc: DocRow) => {
      setOpeningDoc(doc.id);
      setInputError(null);
      try {
        const existing = recentReviews.find((r) => r.document_id === doc.id);
        if (existing) {
          await loadStoredReview(existing.id);
          return;
        }
        // No prior review in this language -> download + extract, then it's ready to review.
        const res = await fetch("/api/ai/contract-review/document", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ documentId: doc.id }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.url) {
          setInputError(messageForError(res, data, t));
          return;
        }
        // Check the download succeeded: a failed/expired signed URL returns an error body that
        // extraction would otherwise turn into empty text + a misleading "no text extracted" message.
        const dlRes = await fetch(data.url as string);
        if (!dlRes.ok) {
          setInputError(t("errorDownload"));
          return;
        }
        const blob = await dlRes.blob();
        const file = new File([blob], doc.name, { type: blob.type });
        const { extractTextFromFile } = await import("@/lib/contract-extract");
        const text = await extractTextFromFile(file);
        if (!text) {
          setInputError(t("extractEmpty"));
          return;
        }
        setExtractedText(text);
        setFileName(doc.name);
        setUploadedDocId(doc.id);
        setFileObj(null);
        setPastedText("");
        setInputMode("upload");
      } catch (e) {
        console.error("open library doc failed:", e);
        setInputError(t("errorGenerate"));
      } finally {
        setOpeningDoc(null);
      }
    },
    [recentReviews, loadStoredReview, t]
  );

  // ----- new review (reset) -----
  const handleNewReview = () => {
    setReview(null);
    setReviewId(null);
    setInputMode("paste");
    setReviewDocName("");
    setPastedText("");
    setFileObj(null);
    setExtractedText("");
    setFileName("");
    setUploadedDocId(null);
    setCaseId("");
    setInputError(null);
    setTruncated(false);
    setNotSaved(false);
    setCached(false);
    setSelectedClause(0);
    setActiveTab("clause-review");
    similarCache.current.clear();
    setSimilar({ index: -1, matches: [], error: false });
  };

  // Switch the paste/upload toggle, clearing the OTHER mode's input so effectiveText can't act on a
  // hidden value (an uploaded/extracted file) while the user sees an empty paste box.
  const switchMode = (m: "paste" | "upload") => {
    setInputMode(m);
    setInputError(null);
    if (m === "paste") {
      setFileObj(null);
      setExtractedText("");
      setFileName("");
      setUploadedDocId(null);
    } else {
      setPastedText("");
    }
  };

  // ----- delete a stored review (erasure) -----
  const doDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch("/api/ai/contract-review/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewId: id }),
      });
      if (!res.ok) {
        setInputError(t("errorDelete"));
        return;
      }
      if (reviewId === id) handleNewReview(); // the deleted review is on screen -> reset
      refreshLists();
    } catch {
      setInputError(t("errorDelete"));
    } finally {
      setDeletingId(null);
    }
  };
  const askDelete = (id: string) =>
    setConfirmState({
      title: t("deleteConfirmTitle"),
      body: t("deleteConfirmBody"),
      confirmLabel: t("delete"),
      danger: true,
      onConfirm: () => {
        setConfirmState(null);
        void doDelete(id);
      },
    });

  // ----- erase an uploaded document FILE (orphaned upload / right-to-erasure) -----
  const doDeleteDocument = async (id: string) => {
    setDeletingDocId(id);
    try {
      const res = await fetch("/api/ai/contract-review/document", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: id }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { code?: string } | null;
        setInputError(data?.code === "document_in_use" ? t("documentInUse") : t("errorDeleteDoc"));
        return;
      }
      if (uploadedDocId === id) setUploadedDocId(null);
      refreshLists();
    } catch {
      setInputError(t("errorDeleteDoc"));
    } finally {
      setDeletingDocId(null);
    }
  };
  const askDeleteDocument = (doc: DocRow) =>
    setConfirmState({
      title: t("deleteDocConfirmTitle"),
      body: t("deleteDocConfirmBody", { name: doc.name }),
      confirmLabel: t("delete"),
      danger: true,
      onConfirm: () => {
        setConfirmState(null);
        void doDeleteDocument(doc.id);
      },
    });
  const askReReview = () =>
    setConfirmState({
      title: t("reReviewConfirmTitle"),
      body: t("reReviewConfirmBody"),
      confirmLabel: t("reReview"),
      onConfirm: () => {
        setConfirmState(null);
        void runReview(true);
      },
    });

  // ----- admin: toggle the firm's AI kill switch -----
  const toggleAi = async () => {
    if (togglingAi || aiEnabled === null) return;
    setTogglingAi(true);
    try {
      const res = await fetch("/api/admin/ai-enabled", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !aiEnabled }),
      });
      if (res.ok) setAiEnabled(!aiEnabled);
    } catch {
      /* ignore */
    } finally {
      setTogglingAi(false);
    }
  };

  // ----- export PDF -----
  const handleExport = async () => {
    if (!review || exporting) return;
    setInputError(null);
    setExporting(true);
    try {
      const { downloadContractReviewPdf } = await import("@/components/contract-review-pdf");
      await downloadContractReviewPdf({
        review,
        documentName: reviewDocName || "Contract",
        locale,
        truncated,
        // Keep Unicode letters/digits (Arabic contract names must survive) — \w would strip them all,
        // collapsing every Arabic name to a single "_" and colliding across downloads.
        fileName: `contract-review-${(reviewDocName || "contract").replace(/[^\p{L}\p{N}_-]+/gu, "_")}.pdf`,
        labels: {
          pdfTitle: t("title"),
          notStated: t("notStated"),
          truncatedNotice: t("truncatedNotice"),
          overview: t("contractOverview"),
          overviewFields: {
            contractType: t("overview.contractType"),
            parties: t("overview.parties"),
            term: t("overview.term"),
            totalValue: t("overview.totalValue"),
            governingLaw: t("overview.governingLaw"),
            disputeResolution: t("overview.disputeResolution"),
          },
          riskScore: t("riskScore"),
          redlineChanges: t("proposedRedlines"),
          del: t("del"),
          add: t("add"),
          clauseReview: t("clauseReview"),
          aiAnalysis: t("aiAnalysis"),
          suggestedRevision: t("suggestedRevision"),
          riskWarning: t("riskWarning"),
          keyActions: t("keyActions"),
          clauseWord: t("clauseLabel"),
          disclaimer: t("disclaimer"),
          statusLabels: {
            approved: t("status.approved"),
            "needs-revision": t("status.needs-revision"),
            critical: t("status.critical"),
          },
        },
      });
      // Complete the access/export audit trail — the PDF is generated client-side, so the server would
      // otherwise have no record of who exported privileged material. Best-effort, never blocks the export.
      if (reviewId) {
        void fetch("/api/ai/contract-review/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "export", reviewId }),
        }).catch(() => {});
      }
    } catch (e) {
      console.error("export failed:", e);
      setInputError(t("errorExport"));
    } finally {
      setExporting(false);
    }
  };

  // ----- similar precedent clauses for the selected clause (debounced, guarded) -----
  useEffect(() => {
    if (!review || activeTab !== "clause-review") return;
    const clause = review.clauses[selectedClause];
    if (!clause) return;
    // Serve a previously-fetched clause from the cache — no fetch, no re-bill, no rate-limit hit.
    const cached = similarCache.current.get(selectedClause);
    if (cached) {
      setSimilar({ index: selectedClause, matches: cached, error: false });
      return;
    }
    let active = true;
    // No synchronous setState here: the debounce delay + the "index !== selectedClause" render check
    // already show the loading state until this fetch resolves and tags the result with this index.
    const handle = setTimeout(async () => {
      try {
        const res = await fetch("/api/ai/contract-review/similar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: clause.originalText, title: clause.title, reviewId }),
        });
        const data = await res.json().catch(() => null);
        if (!active) return;
        if (res.ok && Array.isArray(data?.matches)) {
          const matches = data.matches as SimilarClause[];
          // Cache only SUCCESSES so a rate-limited (429) clause can be retried on the next selection.
          similarCache.current.set(selectedClause, matches);
          setSimilar({ index: selectedClause, matches, error: false });
        } else {
          // A failed lookup (429 rate limit, 5xx) must NOT read as "no precedents found" — that would
          // present wrong output as fact for clauses that may well have stored precedents.
          setSimilar({ index: selectedClause, matches: [], error: true });
        }
      } catch (e) {
        console.error("similar clauses failed:", e);
        if (active) setSimilar({ index: selectedClause, matches: [], error: true });
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(handle);
    };
  }, [review, selectedClause, activeTab, reviewId]);

  // ----- derived stats -----
  const stats = useMemo(() => {
    const c = review?.clauses ?? [];
    return {
      total: c.length,
      approved: c.filter((x) => x.status === "approved").length,
      revisions: c.filter((x) => x.status === "needs-revision").length,
      critical: c.filter((x) => x.status === "critical").length,
    };
  }, [review]);

  const selected = review?.clauses[Math.min(selectedClause, (review?.clauses.length ?? 1) - 1)] ?? null;
  const BackChevron = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="space-y-6">
      {/* Persistent polite live region: announces review completion (clause count + risk) to assistive
          tech, since the "analyzing" live region unmounts the moment results render. */}
      <div className="sr-only" role="status" aria-live="polite">
        {announce}
      </div>
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{t("title")}</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">{t("beta")}</Badge>
            </div>
            <p className="text-sm text-gray-500">{t("subtitle")}</p>
          </div>
        </div>
        {review && (
          <div className="flex items-center gap-2">
            <Button variant="outline" className="gap-2" onClick={handleNewReview}>
              <Upload className="w-4 h-4" />
              {t("newReview")}
            </Button>
            <Button variant="outline" className="gap-2" onClick={askReReview} disabled={analyzing}>
              <Sparkles className="w-4 h-4" />
              {t("reReview")}
            </Button>
            <Button className="gap-2 bg-black hover:bg-gray-800 text-white" onClick={handleExport} disabled={exporting}>
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {exporting ? t("exporting") : t("exportSuggestions")}
            </Button>
          </div>
        )}
      </div>

      {/* Notices */}
      {review && cached && (
        <div className="text-xs text-gray-600 bg-gray-50 border rounded-md px-3 py-2">{t("cachedNotice")}</div>
      )}
      {review && truncated && (
        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
          {t("truncatedNotice")}
        </div>
      )}
      {review && notSaved && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">{t("notSaved")}</div>
      )}
      {/* Errors raised while a review is on screen (Re-review 429/502, PDF export failure) — the input
          card and its inline error are unmounted in this state, so surface them here instead. */}
      {review && inputError && (
        <div role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
          {inputError}
        </div>
      )}

      {/* Input state */}
      {!review && !analyzing && (
        <div className="space-y-4">
          {/* Firm AI status (admin can toggle) + daily-budget usage */}
          {(aiEnabled === false || quotaPct !== null || isAdmin) && (
            <div className="flex items-center justify-between flex-wrap gap-2 text-xs rounded-md border bg-gray-50 px-3 py-2">
              <div className="flex items-center gap-3 text-gray-600">
                {aiEnabled === false && <span className="text-red-700 font-medium">{t("aiDisabledForFirm")}</span>}
                {quotaPct !== null && (
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block w-16 h-1.5 rounded-full bg-gray-200 overflow-hidden align-middle">
                      <span className="block h-full bg-black" style={{ width: `${quotaPct}%` }} />
                    </span>
                    {t("quotaUsedPct", { percent: quotaPct })}
                  </span>
                )}
              </div>
              {isAdmin && aiEnabled !== null && (
                <Button variant="outline" size="sm" onClick={toggleAi} disabled={togglingAi}>
                  {t("aiEnabledLabel")}: {aiEnabled ? t("aiToggleDisable") : t("aiToggleEnable")}
                </Button>
              )}
            </div>
          )}

          {/* Data-processing consent — a first-use gate (contract text is sent to OpenAI/US). */}
          {!consentAck && (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3">
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-700 mt-0.5 flex-shrink-0" aria-hidden="true" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-amber-900">{t("consentTitle")}</p>
                  <p className="text-xs text-amber-800 mt-1">{t("consentNotice")}</p>
                  <Button size="sm" className="mt-2 bg-amber-600 hover:bg-amber-700 text-white" onClick={acknowledgeConsent}>
                    {t("consentAck")}
                  </Button>
                </div>
              </div>
            </div>
          )}

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <CardTitle className="text-base">{t("inputHeading")}</CardTitle>
                <div className="flex items-center gap-1 rounded-lg bg-gray-100 p-1" role="group" aria-label={t("inputHeading")}>
                  <button
                    onClick={() => switchMode("paste")}
                    aria-pressed={inputMode === "paste"}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                      inputMode === "paste" ? "bg-white shadow-sm text-gray-900" : "text-gray-500"
                    }`}
                  >
                    {t("modePaste")}
                  </button>
                  <button
                    onClick={() => switchMode("upload")}
                    aria-pressed={inputMode === "upload"}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                      inputMode === "upload" ? "bg-white shadow-sm text-gray-900" : "text-gray-500"
                    }`}
                  >
                    {t("modeUpload")}
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {inputMode === "paste" ? (
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2 block">
                    {t("pasteLabel")}
                  </label>
                  <textarea
                    value={pastedText}
                    onChange={(e) => {
                      setPastedText(e.target.value);
                      setFileObj(null);
                      setExtractedText("");
                      setFileName("");
                      setUploadedDocId(null);
                    }}
                    rows={10}
                    placeholder={t("pastePlaceholder")}
                    className="w-full rounded-lg border border-gray-300 p-3 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black"
                  />
                  <p className="text-xs text-gray-500 mt-1">{t("pasteHint")}</p>
                </div>
              ) : (
                <div>
                  <label
                    className={`flex flex-col items-center justify-center py-12 px-6 cursor-pointer rounded-lg border-2 border-dashed transition-colors focus-within:border-black focus-within:ring-2 focus-within:ring-black/10 ${
                      dragOver ? "border-black bg-gray-50" : "border-gray-300 hover:border-black"
                    }`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      const f = e.dataTransfer.files?.[0];
                      if (f) handleFile(f);
                    }}
                  >
                    <input
                      type="file"
                      className="sr-only"
                      accept={ACCEPT}
                      aria-label={t("uploadPrompt")}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFile(f);
                        e.target.value = "";
                      }}
                    />
                    <div className="w-14 h-14 bg-gray-100 rounded-md flex items-center justify-center mb-3">
                      {extracting ? (
                        <Loader2 className="w-7 h-7 text-gray-400 animate-spin" role="status" aria-label={t("extracting")} />
                      ) : (
                        <Upload className="w-7 h-7 text-gray-400" aria-hidden="true" />
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-foreground mb-1">
                      {extracting ? t("extracting") : t("uploadPrompt")}
                    </h3>
                    <p className="text-sm text-gray-500 mb-3">{t("uploadHint")}</p>
                    <div className="flex gap-2">
                      {["PDF", "DOCX"].map((fmt) => (
                        <span key={fmt} className="px-2.5 py-1 bg-gray-100 text-gray-600 rounded-md text-xs font-medium">
                          {fmt}
                        </span>
                      ))}
                    </div>
                  </label>
                  {extractedText && fileName && !extracting && (
                    <p className="text-xs text-emerald-700 mt-2 flex items-center gap-1.5">
                      <CheckCircle className="w-3.5 h-3.5" />
                      {t("extractedInfo", { count: extractedText.length, name: fileName })}
                    </p>
                  )}
                </div>
              )}

              {/* Optional case link */}
              {cases.length > 0 && (
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2 block">
                    {t("caseLinkLabel")}
                  </label>
                  <select
                    value={caseId}
                    onChange={(e) => setCaseId(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black"
                  >
                    <option value="">{t("caseLinkNone")}</option>
                    {cases.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.file_number} — {c.subject}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {inputError && (
                <p role="alert" className="text-sm text-red-600">
                  {inputError}
                </p>
              )}

              <div className="flex items-center gap-3">
                <Button
                  className="gap-2 bg-black hover:bg-gray-800 text-white"
                  onClick={() => runReview(false)}
                  disabled={!canReview || !consentAck}
                >
                  <Sparkles className="w-4 h-4" />
                  {t("reviewButton")}
                </Button>
                <p className="text-xs text-gray-600">{t("disclaimer")}</p>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Documents Library */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Library className="w-4 h-4 text-gray-500" />
                    <span className="text-sm font-medium">{t("documentsLibrary")}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {t("docsCount", { count: documents.length })}
                    </Badge>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setShowLibrary(!showLibrary)}>
                    {showLibrary ? t("hide") : t("browse")}
                  </Button>
                </div>
                {listsError ? (
                  <p className="text-xs text-red-600">{t("errorLoad")}</p>
                ) : showLibrary ? (
                  documents.length === 0 ? (
                    <p className="text-xs text-gray-500">{t("libraryEmpty")}</p>
                  ) : (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto">
                      {documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="w-full flex items-center gap-3 p-2.5 hover:bg-gray-50 rounded-md transition-colors"
                        >
                          <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground truncate" dir={contentDir(doc.name)}>
                              {doc.name}
                            </p>
                            <p className="text-xs text-gray-500">{formatReviewDate(doc.created_at, locale)}</p>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openLibraryDoc(doc)}
                              disabled={openingDoc === doc.id}
                            >
                              {openingDoc === doc.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                t("openDoc")
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={t("delete")}
                              title={t("delete")}
                              onClick={() => askDeleteDocument(doc)}
                              disabled={deletingDocId === doc.id}
                            >
                              {deletingDocId === doc.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" role="status" aria-label={t("delete")} />
                              ) : (
                                <Trash2 className="w-4 h-4 text-gray-400" aria-hidden="true" />
                              )}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <p className="text-xs text-gray-500">{t("libraryHint")}</p>
                )}
              </CardContent>
            </Card>

            {/* Recent Reviews */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <History className="w-4 h-4 text-gray-500" />
                  <span className="text-sm font-medium">{t("recentReviews")}</span>
                </div>
                {listsError ? (
                  <p className="text-xs text-red-600">{t("errorLoad")}</p>
                ) : recentReviews.length === 0 ? (
                  <p className="text-xs text-gray-500">{t("recentEmpty")}</p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {recentReviews.map((r) => {
                      const linkedCase = r.case_id ? casesById.get(r.case_id) : undefined;
                      return (
                        <div
                          key={r.id}
                          className="w-full flex items-center gap-3 p-2.5 hover:bg-gray-50 rounded-md transition-colors"
                        >
                          <FileSearchIcon />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {r.document_name || t("title")}
                            </p>
                            <p className="text-xs text-gray-500">{formatReviewDate(r.created_at, locale)}</p>
                            {linkedCase && (
                              <p
                                className="text-xs text-gray-500 truncate flex items-center gap-1 mt-0.5"
                                title={`${t("linkedCase")}: ${linkedCase.file_number} — ${linkedCase.subject}`}
                              >
                                <Briefcase className="w-3 h-3 shrink-0" />
                                <span className="truncate">{linkedCase.file_number}</span>
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <Button variant="ghost" size="sm" onClick={() => loadStoredReview(r.id)}>
                              {t("viewReview")}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={t("delete")}
                              title={t("delete")}
                              onClick={() => askDelete(r.id)}
                              disabled={deletingId === r.id}
                            >
                              {deletingId === r.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" role="status" aria-label={t("delete")} />
                              ) : (
                                <Trash2 className="w-4 h-4 text-gray-400" aria-hidden="true" />
                              )}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Analyzing state */}
      {analyzing && (
        <Card>
          <CardContent className="py-20 flex flex-col items-center justify-center" role="status" aria-live="polite">
            <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold mb-2">{t("analyzingTitle")}</h3>
            <p className="text-sm text-gray-500">{t("analyzingHint")}</p>
          </CardContent>
        </Card>
      )}

      {/* Review interface */}
      {review && !analyzing && (
        <>
          {/* Persistent responsible-use disclaimer — a lawyer reads the results clause-by-clause here,
              so it must not disappear from the working surface. */}
          <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
            <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" aria-hidden="true" />
            <span>{t("resultsDisclaimer")}</span>
          </div>
          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <StatCard value={stats.total} label={t("totalClauses")} />
            <StatCard value={stats.approved} label={t("approved")} valueClass="text-emerald-600" />
            <StatCard value={stats.revisions} label={t("needsRevision")} valueClass="text-amber-600" />
            <StatCard value={stats.critical} label={t("critical")} valueClass="text-red-600" />
            <Card className="border-black">
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">
                  {review.riskScore}
                  <span className="text-sm font-normal text-gray-400">/100</span>
                </div>
                <div
                  className="text-xs text-gray-500 mt-1 flex items-center justify-center gap-1"
                  title={t("riskScoreHelp")}
                >
                  {t("riskScore")}
                  <Info className="w-3 h-3 text-gray-400" aria-label={t("riskScoreHelp")} />
                </div>
                <Progress value={review.riskScore} className="h-1.5 mt-2" />
              </CardContent>
            </Card>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="clause-review">
                <ListChecks className="w-4 h-4 me-1.5" />
                {t("clauseReview")}
              </TabsTrigger>
              <TabsTrigger value="redline">
                <Pen className="w-4 h-4 me-1.5" />
                {t("redlineView")}
              </TabsTrigger>
              <TabsTrigger value="summary">
                <Eye className="w-4 h-4 me-1.5" />
                {t("summary")}
              </TabsTrigger>
            </TabsList>

            {/* Clause review */}
            <TabsContent value="clause-review" className="mt-6">
              {review.clauses.length === 0 ? (
                <p className="text-sm text-gray-500">{t("noClauses")}</p>
              ) : (
                <div className="grid grid-cols-12 gap-6">
                  <div className="col-span-12 lg:col-span-5 space-y-4">
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider">
                          {t("contractClauses")}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-0">
                        <ScrollArea className="h-[560px]">
                          <div className="px-4 pb-4 space-y-1">
                            {review.clauses.map((clause, i) => {
                              const cfg = STATUS_CONFIG[clause.status];
                              return (
                                <button
                                  key={i}
                                  onClick={() => setSelectedClause(i)}
                                  className={`w-full flex items-center gap-3 p-3 rounded-lg text-start transition-all ${
                                    selectedClause === i ? "bg-black text-white" : "hover:bg-gray-50"
                                  }`}
                                >
                                  {(() => {
                                    const StatusIcon = cfg.icon;
                                    return (
                                      <StatusIcon
                                        className={`w-4 h-4 flex-shrink-0 ${
                                          selectedClause === i
                                            ? "text-white"
                                            : clause.status === "approved"
                                              ? "text-emerald-600"
                                              : clause.status === "needs-revision"
                                                ? "text-amber-500"
                                                : "text-red-600"
                                        }`}
                                        aria-hidden="true"
                                      />
                                    );
                                  })()}
                                  <span className="sr-only">{statusLabel(clause.status)}</span>
                                  <div className="flex-1 min-w-0">
                                    <div
                                      className={`text-[10px] font-medium uppercase tracking-wider ${
                                        selectedClause === i ? "text-gray-300" : "text-gray-500"
                                      }`}
                                    >
                                      {clause.section}
                                    </div>
                                    <div
                                      className={`text-sm font-medium truncate ${
                                        selectedClause === i ? "text-white" : "text-foreground"
                                      }`}
                                    >
                                      {clause.title}
                                    </div>
                                  </div>
                                  <BackChevron className="w-4 h-4 flex-shrink-0 text-gray-300" />
                                </button>
                              );
                            })}
                          </div>
                        </ScrollArea>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="col-span-12 lg:col-span-7 space-y-4">
                    {selected && (
                      <Card>
                        <CardContent className="p-5">
                          <div className="flex items-start justify-between mb-4 gap-3">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center text-gray-600">
                                {(() => {
                                  const Icon = CATEGORY_ICON[selected.category] ?? FileText;
                                  return <Icon className="w-4 h-4" />;
                                })()}
                              </div>
                              <div>
                                <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                                  {selected.section || categoryLabel(selected.category)}
                                </div>
                                <h3 className="text-lg font-semibold">{selected.title}</h3>
                              </div>
                            </div>
                            <Badge className={STATUS_CONFIG[selected.status].badgeColor}>
                              {statusLabel(selected.status)}
                            </Badge>
                          </div>

                          <Separator className="my-4" />

                          {selected.originalText && (
                            <div className="mb-5">
                              <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">
                                {t("contractText")}
                              </h4>
                              <div
                                dir={contentDir(selected.originalText)}
                                className={`p-4 rounded-lg border text-sm leading-relaxed whitespace-pre-line ${
                                  STATUS_CONFIG[selected.status].color
                                }`}
                              >
                                {selected.originalText}
                              </div>
                            </div>
                          )}

                          {selected.annotation && (
                            <div className="mb-5">
                              <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">
                                {t("aiAnalysis")}
                              </h4>
                              <div className="p-4 rounded-lg bg-gray-50 border text-sm leading-relaxed flex gap-3">
                                <Sparkles className="w-4 h-4 text-black flex-shrink-0 mt-0.5" />
                                <span className="text-gray-700">{selected.annotation}</span>
                              </div>
                            </div>
                          )}

                          {selected.suggestedEdit && (
                            <div className="mb-5">
                              <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">
                                {t("suggestedRevision")}
                              </h4>
                              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm leading-relaxed">
                                <div dir={contentDir(selected.suggestedEdit)} className="flex items-start gap-3">
                                  <Pen className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                                  <span className="text-emerald-800 whitespace-pre-line">{selected.suggestedEdit}</span>
                                </div>
                              </div>
                            </div>
                          )}

                          {selected.riskNote && (
                            <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm leading-relaxed">
                              <div className="flex items-start gap-3">
                                <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                                <div>
                                  <span className="font-semibold text-red-700">{t("riskWarning")}: </span>
                                  <span className="text-red-700">{selected.riskNote}</span>
                                </div>
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    )}

                    {/* Similar precedent clauses */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                          <Library className="w-4 h-4" />
                          {t("similarClauses")}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {similar.index !== selectedClause ? (
                          <p role="status" className="text-sm text-gray-500 flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            {t("similarLoading")}
                          </p>
                        ) : similar.error ? (
                          <p className="text-sm text-amber-700">{t("similarError")}</p>
                        ) : similar.matches.length > 0 ? (
                          <div className="space-y-2">
                            {similar.matches.map((m) => (
                              <button
                                key={m.clause_id}
                                type="button"
                                onClick={() => loadStoredReview(m.review_id)}
                                title={t("viewReview")}
                                className="w-full text-start p-3 rounded-lg border hover:bg-gray-50 transition-colors"
                              >
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <span
                                    dir={contentDir(m.clause_title)}
                                    className="text-sm font-medium text-foreground truncate"
                                  >
                                    {m.clause_title || "—"}
                                  </span>
                                  <div className="flex items-center gap-1 flex-shrink-0">
                                    {m.language && (
                                      <Badge variant="outline" className="text-[9px] uppercase">
                                        {m.language}
                                      </Badge>
                                    )}
                                    <Badge variant="outline" className="text-[10px]">
                                      {t("similarMatch", { percent: Math.round(m.similarity * 100) })}
                                    </Badge>
                                  </div>
                                </div>
                                {m.clause_text && (
                                  <p
                                    className="text-xs text-gray-600 line-clamp-3"
                                    dir={contentDir(m.clause_text)}
                                  >
                                    {m.clause_text}
                                  </p>
                                )}
                                {m.document_name && (
                                  <p className="text-[11px] text-gray-500 mt-1">
                                    {t("similarFrom", { name: m.document_name })}
                                  </p>
                                )}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500">{t("similarEmpty")}</p>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* Redline view */}
            <TabsContent value="redline" className="mt-6 space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{t("proposedRedlines")}</CardTitle>
                    <Badge variant="outline" className="text-xs font-mono">
                      {t("changesCount", { count: review.redlines.length })}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  {review.redlines.length === 0 ? (
                    <p className="text-sm text-gray-500">{t("noRedlines")}</p>
                  ) : (
                    review.redlines.map((change, i) => (
                      <div key={i} className="p-4 rounded-lg border bg-white">
                        <div className="flex items-center justify-between mb-3 gap-2">
                          <Badge variant="outline" className="text-xs font-mono">
                            {change.clause}
                          </Badge>
                          <span className="text-xs text-gray-400">{change.reason}</span>
                        </div>
                        <div className="space-y-2">
                          <div dir={contentDir(change.original)} className="flex items-start gap-2">
                            <span className="text-xs font-medium text-red-600 bg-red-50 px-1.5 py-0.5 rounded flex-shrink-0 mt-0.5">
                              {t("del")}
                            </span>
                            <span className="text-sm text-red-700 line-through leading-relaxed">{change.original}</span>
                          </div>
                          <div dir={contentDir(change.revised)} className="flex items-start gap-2">
                            <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded flex-shrink-0 mt-0.5">
                              {t("add")}
                            </span>
                            <span className="text-sm text-emerald-700 leading-relaxed">{change.revised}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Summary */}
            <TabsContent value="summary" className="mt-6 space-y-6">
              <div className="grid grid-cols-12 gap-6">
                <div className="col-span-12 lg:col-span-8 space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">{t("contractOverview")}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                        <OverviewCell label={t("overview.contractType")} value={ovVal(review.overview.contractType)} />
                        <OverviewCell label={t("overview.parties")} value={ovVal(review.overview.parties)} />
                        <OverviewCell label={t("overview.term")} value={ovVal(review.overview.term)} />
                        <OverviewCell label={t("overview.totalValue")} value={ovVal(review.overview.totalValue)} />
                        <OverviewCell label={t("overview.governingLaw")} value={ovVal(review.overview.governingLaw)} />
                        <OverviewCell
                          label={t("overview.disputeResolution")}
                          value={ovVal(review.overview.disputeResolution)}
                        />
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">{t("clauseByClause")}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {review.clauses.map((clause, i) => {
                          const cfg = STATUS_CONFIG[clause.status];
                          const StatusIcon = cfg.icon;
                          return (
                            <div
                              key={i}
                              className="flex items-center justify-between p-3 rounded-lg border hover:bg-gray-50 transition-colors gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <StatusIcon
                                  className={`w-4 h-4 flex-shrink-0 ${
                                    clause.status === "approved"
                                      ? "text-emerald-600"
                                      : clause.status === "needs-revision"
                                        ? "text-amber-500"
                                        : "text-red-600"
                                  }`}
                                />
                                <div className="min-w-0">
                                  <div className="text-sm font-medium truncate">{clause.title}</div>
                                  <div className="text-xs text-gray-400">
                                    {clause.section || categoryLabel(clause.category)}
                                  </div>
                                </div>
                              </div>
                              <Badge className={cfg.badgeColor + " text-xs flex-shrink-0"}>
                                {statusLabel(clause.status)}
                              </Badge>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="col-span-12 lg:col-span-4 space-y-6">
                  <Card className="border-black">
                    <CardHeader>
                      <CardTitle className="text-base">{t("overallRisk")}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-28 h-28 rounded-full border-4 flex items-center justify-center mb-4 ${ringColor(
                            review.riskScore
                          )}`}
                        >
                          <div className="text-center">
                            <div className="text-3xl font-bold">{review.riskScore}</div>
                            <div className="text-[10px] text-gray-500 uppercase">/100</div>
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-gray-500 text-center">{t("riskScoreHelp")}</p>
                      {review.riskBars.length > 0 && (
                        <>
                          <Separator className="my-4" />
                          <div className="space-y-3">
                            {review.riskBars.map((bar, i) => (
                              <div key={i}>
                                <div className="flex justify-between text-sm mb-1">
                                  <span className="text-gray-600">{categoryLabel(bar.label)}</span>
                                  <span className={`font-medium ${RISK_LEVEL_TEXT[bar.level] ?? "text-gray-500"}`}>
                                    {riskLabel(bar.level)}
                                  </span>
                                </div>
                                <Progress value={bar.score} className="h-2" />
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">{t("keyActions")}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {review.keyActions.length === 0 ? (
                        <p className="text-sm text-gray-500">{t("noKeyActions")}</p>
                      ) : (
                        review.keyActions.map((a, i) => (
                          <div key={i} className="flex items-start gap-2 p-2 rounded-lg text-sm">
                            {a.severity === "high" ? (
                              <XCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                            ) : a.severity === "medium" ? (
                              <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                            ) : (
                              <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                            )}
                            <span className="text-gray-700">{a.action}</span>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </>
      )}

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          body={confirmState.body}
          confirmLabel={confirmState.confirmLabel}
          cancelLabel={t("cancel")}
          danger={confirmState.danger}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}

// ---------- small presentational helpers ----------

function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onCancel}
    >
      <div className="bg-white rounded-lg shadow-xl max-w-sm w-full p-5" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold mb-2">{title}</h3>
        <p className="text-sm text-gray-600 mb-4">{body}</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            size="sm"
            className={danger ? "bg-red-600 hover:bg-red-700 text-white" : "bg-black hover:bg-gray-800 text-white"}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

function StatCard({ value, label, valueClass }: { value: number; label: string; valueClass?: string }) {
  return (
    <Card>
      <CardContent className="p-4 text-center">
        <div className={`text-2xl font-bold ${valueClass ?? ""}`}>{value}</div>
        <div className="text-xs text-gray-500 mt-1">{label}</div>
      </CardContent>
    </Card>
  );
}

function OverviewCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3 rounded-lg bg-gray-50">
      <div className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-1">{label}</div>
      <div dir={contentDir(value)} className="font-medium">
        {value}
      </div>
    </div>
  );
}

function FileSearchIcon() {
  return <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />;
}

/** Localized review date. A month-NAME format (not d/m/y) avoids the RTL slash-reordering bug, and no
 *  forced dir="ltr" (the "dir=ltr trap": forcing LTR on an Arabic-locale date scrambled it to "62026/7/"). */
function formatReviewDate(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(locale === "ar" ? "ar" : locale, { day: "numeric", month: "short", year: "numeric" });
}

/** Map a route error response to a localized message (never key the UI off the server's English text). */
function messageForError(res: Response, data: unknown, t: ReturnType<typeof useTranslations>): string {
  const d = (data ?? {}) as { code?: string; retryAfter?: number };
  if (res.status === 429) {
    const seconds = typeof d.retryAfter === "number" ? d.retryAfter : 60;
    return t("rateLimited", { seconds });
  }
  const byCode: Record<string, string> = {
    ai_not_configured: "errorNotConfigured",
    unauthenticated: "errorAuth",
    refused: "errorRefused",
    ai_truncated: "errorTruncatedHard",
    ai_disabled: "errorAiDisabled",
    rate_limit_unavailable: "errorRateLimitUnavailable",
    no_clauses: "errorNoClauses",
    text_too_short: "errorTooShort",
    missing_input: "errorMissingInput",
    upload_failed: "errorUpload",
    record_failed: "errorUpload",
    file_too_large: "fileTooLarge",
    bad_type: "unsupportedType",
    storage_unavailable: "errorDownload",
    storage_unconfigured: "errorDownload",
    load_failed: "errorDownload",
    sign_failed: "errorDownload",
    no_file: "errorNoFile",
    not_found: "errorNoFile",
  };
  const key = (typeof d.code === "string" && byCode[d.code]) || "errorGenerate";
  return t(key);
}
