"use client";

/**
 * §9 Email-to-case — the real feature (the page it replaces was a setTimeout(2000) that injected a
 * hardcoded object, three KPIs nobody computed, a six-row demo table, an "Auto-Processing" toggle that
 * toggled nothing and a banner advertising a cases@ecase.ae inbox that does not exist).
 *
 * Three rules govern every line below.
 *
 * 1. NOTHING AUTO-LINKS. The model picks from a shortlist of REAL cases the route built from this tenant's
 *    own rows, and the page then asks a human to confirm. The candidate list always shows WHY each case is
 *    on it — a quoted file number is a fact, a cosine score is a guess, and they must not look alike.
 *
 * 2. SOURCE vs COMMENTARY (the §8 bilingual canon). An email arrives in whatever language its sender chose,
 *    which is independent of whether the lawyer is on /en or /ar. Fields quoted FROM the email (sender name,
 *    address, subject, each deadline quote, each attachment name) lay out with dir={contentDir(text)} so an
 *    Arabic email reads correctly on /en. Fields written FOR the lawyer (summary, deadline titles, the match
 *    reason, every label) follow the page and must NOT get contentDir — over-applying it is its own bug: an
 *    English summary quoting a long Arabic passage would flip RTL.
 *
 * 3. NO DEAD CONTROLS. Every button here performs a real, persisted action.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getCasesByIds, type CaseListItem } from "@/lib/supabase/queries";
import {
  MIN_EMAIL_CHARS,
  normalizeExtraction,
  taskActionKey,
  type EmailExtraction,
  type MatchCandidate,
  type MatchSource,
  type SenderType,
} from "@/lib/ai/email-to-case";
import { contentDir, displayNotStated, isNotStated, NOT_STATED } from "@/lib/ai/bidi";
import { SAMPLE_EMAIL_EN, SAMPLE_EMAIL_AR } from "@/lib/ai/email-samples";
import { ConsentGate } from "@/components/ai/consent-gate";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Mail,
  MailOpen,
  Sparkles,
  Link2,
  Calendar,
  Paperclip,
  User,
  Scale,
  Gavel,
  CheckCircle,
  Clock,
  Info,
  AlertTriangle,
  Loader2,
  Hash,
  AtSign,
  GitCompare,
  ChevronRight,
  ChevronLeft,
  BarChart3,
  ExternalLink,
  ListChecks,
  Trash2,
} from "lucide-react";

// ---------------------------------------------------------------------------------------------
// Config maps — the model emits a CODE; the icon and the label live client-side. Status is never
// conveyed by colour alone: every one of these pairs an icon with translated text.
// ---------------------------------------------------------------------------------------------

const SENDER_ICON: Record<SenderType, React.ComponentType<{ className?: string }>> = {
  client: User,
  opposing: Scale,
  court: Gavel,
  other: Mail,
};

const VIA_ICON: Record<MatchSource, React.ComponentType<{ className?: string }>> = {
  file_number: Hash,
  sender_email: AtSign,
  similarity: GitCompare,
};

/** A file-number hit is a FACT (the email quotes the number); similarity is a GUESS. The styling says so. */
const VIA_CLASS: Record<MatchSource, string> = {
  file_number:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800",
  sender_email:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800",
  similarity: "bg-muted text-muted-foreground border-border",
};

/** Radio value for the explicit "leave this email unlinked" choice (distinct from "nothing selected"). */
const NO_LINK_VALUE = "__no_link__";

// ---------------------------------------------------------------------------------------------
// Row types (what we actually select from the DB)
// ---------------------------------------------------------------------------------------------

interface HistoryRow {
  id: string;
  result: Record<string, unknown> | null;
  matched_case_id: string | null;
  created_at: string;
  applied_actions: string[] | null;
}

interface Stats {
  processed: number;
  linked: number;
  thisWeek: number;
}

export default function EmailToCasePage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  // Remount on locale switch: no stale-locale state (an extraction whose commentary is in the other
  // language, a phantom spinner) can leak across /en <-> /ar (§6 lesson).
  return <EmailToCaseView key={locale} locale={locale} />;
}

function EmailToCaseView({ locale }: { locale: string }) {
  const t = useTranslations("emailToCase");
  const supabase = useMemo(() => createClient(), []);
  const isRtl = locale === "ar";

  // input
  const [emailText, setEmailText] = useState("");

  // extraction
  const [processing, setProcessing] = useState(false);
  const [extraction, setExtraction] = useState<EmailExtraction | null>(null);
  const [extractionId, setExtractionId] = useState<string | null>(null);
  // knownClient is NOT page state: it is a field OF the extraction (a DB fact the route resolved and
  // persisted inside `result`), so it rides the shared contract and comes back identically on a reopen.
  const [cached, setCached] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  const processingRef = useRef(false);

  // linking + actions
  const [selection, setSelection] = useState<string>(""); // caseId | NO_LINK_VALUE | "" (nothing chosen)
  const [linkedCaseId, setLinkedCaseId] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const [appliedKeys, setAppliedKeys] = useState<Set<string>>(new Set());
  const [applyingKey, setApplyingKey] = useState<string | null>(null);

  // page-level
  const [error, setError] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [confirmState, setConfirmState] = useState<
    { title: string; body: string; confirmLabel: string; onConfirm: () => void } | null
  >(null);

  // history + stats + budget
  const [history, setHistory] = useState<HistoryRow[]>([]);
  // Every case we know a file number for: the ones the history list links to, PLUS any case the OPEN
  // extraction is linked to (resolved by id below — it need not appear in either).
  const [knownCases, setKnownCases] = useState<Map<string, CaseListItem>>(new Map());
  // Ids we have already probed by id, so a case that cannot be resolved (it was deleted) is not re-fetched
  // on every background refresh.
  const linkedLookupRef = useRef<Set<string>>(new Set());
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // A failed DELETE is reported inside the history card, not in the two banners above: the control that
  // raised it sits at the bottom of the page, and an error rendered a full screen away from the button
  // the lawyer just pressed is an error nobody reads (the §8 lesson, applied to this surface too).
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [quotaPct, setQuotaPct] = useState<number | null>(null);
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null);
  const [consentAck, setConsentAck] = useState(true); // assume acked until localStorage says otherwise

  const trimmed = emailText.trim();
  const canProcess = !processing && trimmed.length >= MIN_EMAIL_CHARS && aiEnabled !== false;

  // ---------------------------------------------------------------------------------------------
  // Loaders
  // ---------------------------------------------------------------------------------------------

  /** Real history rows, scoped to this tenant by RLS and to this locale (the commentary in a stored row
   *  is written in the language it was generated in, so an /ar reader must not be shown /en commentary). */
  const loadHistory = useCallback(async (): Promise<{
    rows: HistoryRow[];
    cases: Map<string, CaseListItem>;
  }> => {
    const { data, error: err } = await supabase
      .from("ai_email_extractions")
      .select("id, result, matched_case_id, created_at, applied_actions")
      .eq("language", locale)
      .order("created_at", { ascending: false })
      .limit(20);
    if (err) throw err;
    const rows = (data ?? []) as HistoryRow[];

    // Resolve the linked cases so a row shows a file number, never a raw UUID. getCasesByIds (not the
    // newest-N getCases) because a linked case can be older than any fetch window.
    const ids = [...new Set(rows.map((r) => r.matched_case_id).filter((v): v is string => !!v))];
    const caseRows = ids.length ? await getCasesByIds(supabase, ids).catch(() => [] as CaseListItem[]) : [];
    const map = new Map<string, CaseListItem>();
    for (const c of caseRows) map.set(c.id, c);
    return { rows, cases: map };
  }, [supabase, locale]);

  /** The three KPI cards, computed from real rows. head:true + count:"exact" so we count in Postgres
   *  instead of dragging 3 x N rows across the wire just to call .length on them.
   *
   *  Scoped to the page locale for the SAME reason loadHistory is: the counts sit directly above the list,
   *  and a header that counts every locale's rows over a list that shows one locale's ("12 processed" above
   *  five items) makes the page contradict itself. Header and list must describe the same set. */
  const loadStats = useCallback(async (): Promise<Stats | null> => {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const table = () =>
      supabase
        .from("ai_email_extractions")
        .select("id", { count: "exact", head: true })
        .eq("language", locale);
    const [all, linked, week] = await Promise.all([
      table(),
      table().not("matched_case_id", "is", null),
      table().gte("created_at", since),
    ]);
    if (all.error || linked.error || week.error) return null;
    return {
      processed: all.count ?? 0,
      linked: linked.count ?? 0,
      thisWeek: week.count ?? 0,
    };
  }, [supabase, locale]);

  const refreshQuota = useCallback(() => {
    fetch("/api/ai/usage")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.capTokens === "number" && d.capTokens > 0 && typeof d.usedTokens === "number") {
          setQuotaPct(Math.min(100, Math.round((d.usedTokens / d.capTokens) * 100)));
        }
      })
      .catch(() => {});
  }, []);

  // First load: history + stats + firm AI switch + budget.
  useEffect(() => {
    let active = true;
    refreshQuota();
    loadHistory()
      .then(({ rows, cases }) => {
        if (!active) return;
        setHistory(rows);
        setKnownCases((prev) => mergeCases(prev, cases));
        setHistoryError(false);
      })
      .catch((e) => {
        console.error("email-to-case history load failed:", e);
        if (active) setHistoryError(true);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    loadStats()
      .then((s) => {
        if (active && s) setStats(s);
      })
      .catch(() => {});
    supabase
      .from("tenants")
      .select("ai_enabled")
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const en = (data as { ai_enabled?: boolean } | null)?.ai_enabled;
        setAiEnabled(en === false ? false : true);
      });
    return () => {
      active = false;
    };
  }, [loadHistory, loadStats, refreshQuota, supabase]);

  /** A BACKGROUND refresh must never blank an already-loaded list on a transient failure — only the
   *  first load drives historyError (which distinguishes "empty" from "broken"). */
  const refreshLists = useCallback(() => {
    loadHistory()
      .then(({ rows, cases }) => {
        setHistory(rows);
        // MERGE, never replace: the case the OPEN extraction is linked to was resolved by id and may be in
        // no history row of this locale (and in no candidate shortlist). A wholesale replace here would drop
        // it on the next background refresh and blank the "Linked to <fileNumber>" banner mid-session.
        setKnownCases((prev) => mergeCases(prev, cases));
        setHistoryError(false);
      })
      .catch((e) => console.error("email-to-case history refresh failed:", e));
    loadStats()
      .then((s) => {
        if (s) setStats(s);
      })
      .catch(() => {});
  }, [loadHistory, loadStats]);

  // ---------------------------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------------------------

  // Memoized: a fresh `[]` on every render would re-create fileNumberFor and re-run anything depending
  // on it, for no reason.
  const candidates = useMemo<MatchCandidate[]>(() => extraction?.candidates ?? [], [extraction]);

  /** A case's file number, wherever we know it from: the candidate shortlist of the open extraction, or the
   *  by-id lookup (history rows + the effect below). Never falls back to printing a UUID. */
  const fileNumberFor = useCallback(
    (caseId: string): string =>
      candidates.find((c) => c.caseId === caseId)?.fileNumber ??
      knownCases.get(caseId)?.file_number ??
      "",
    [candidates, knownCases]
  );

  /**
   * THE LINKED CASE IS NOT NECESSARILY A CANDIDATE OF THIS RUN.
   *
   * The link is a property of the EMAIL, not of the language it was read in (00021: the DB now propagates
   * matched_case_id across the sibling rows of one email, and a new row is BORN LINKED). So an /ar run of an
   * email already linked on /en arrives linked to a case that THIS run's shortlist need never contain — a
   * different run produces a different shortlist, and the link may also predate the case falling out of the
   * newest-20 history window. Resolving the file number ONLY from `candidates` therefore rendered the linked
   * banner as "Linked to " with nothing after it, which reads as a bug in the link itself.
   *
   * So resolve it the same way the history list already does: by id, with getCasesByIds. One probe per id.
   */
  useEffect(() => {
    if (!linkedCaseId) return;
    if (candidates.some((c) => c.caseId === linkedCaseId)) return; // on the shortlist: nothing to fetch
    if (knownCases.has(linkedCaseId) || linkedLookupRef.current.has(linkedCaseId)) return;
    linkedLookupRef.current.add(linkedCaseId);
    const id = linkedCaseId;
    let active = true;
    getCasesByIds(supabase, [id])
      .then((rows) => {
        if (!active || rows.length === 0) return;
        setKnownCases((prev) => mergeCases(prev, new Map(rows.map((c) => [c.id, c]))));
      })
      .catch((e) => {
        // A transient failure must not poison the id forever — drop it so a later render can retry.
        linkedLookupRef.current.delete(id);
        console.error("linked case lookup failed:", e);
      });
    return () => {
      active = false;
    };
  }, [linkedCaseId, candidates, knownCases, supabase]);

  /** Reset everything the current extraction owns (used by New email, and before a fresh run). */
  const resetResult = useCallback(() => {
    setExtraction(null);
    setExtractionId(null);
    setCached(false);
    setTruncated(false);
    setNotSaved(false);
    setSelection("");
    setLinkedCaseId(null);
    setAppliedKeys(new Set());
    setApplyingKey(null);
    setError(null);
  }, []);

  const handleNewEmail = () => {
    resetResult();
    setEmailText("");
    setAnnounce("");
  };

  /** Load a sample so the OFF-DIAGONAL is one click away: an English email read on /ar and an Arabic
   *  email read on /en are exactly where the §8 bilingual bugs lived. */
  const loadSample = (which: "en" | "ar") => {
    resetResult();
    // Imported, not translated: a sample email is content, and next-intl would parse its "Name <addr>"
    // header as an ICU rich-text tag and render the key path instead. See lib/ai/email-samples.ts.
    setEmailText(which === "en" ? SAMPLE_EMAIL_EN : SAMPLE_EMAIL_AR);
  };

  // Announce completion in the words the screen reader needs (deadline count + the match verdict).
  //
  // A CONFIRMED LINK OUTRANKS THE MODEL'S GUESS, here as much as on screen. An extraction that arrives
  // already linked (the other language's row of this email was linked, and 00021 propagates the link) would
  // otherwise be announced as "No confident case match" whenever this run's model happened not to be
  // confident — telling a screen-reader user the email is unmatched while the page shows it filed on a case.
  const announceFor = useCallback(
    (ex: EmailExtraction, linkedId: string | null) => {
      const matchPart = linkedId
        ? t("announceLinked", {
            fileNumber:
              ex.candidates.find((c) => c.caseId === linkedId)?.fileNumber ??
              knownCases.get(linkedId)?.file_number ??
              "",
          })
        : ex.confident && ex.matchedCaseId
          ? t("announceMatched", {
              fileNumber: ex.candidates.find((c) => c.caseId === ex.matchedCaseId)?.fileNumber ?? "",
              pct: ex.match.confidence,
            })
          : t("announceNoMatch");
      return t("announceComplete", { deadlines: ex.deadlines.length, match: matchPart });
    },
    [t, knownCases]
  );

  /** Adopt an extraction into the page state (shared by a fresh run and a history reopen). */
  const adopt = useCallback(
    (ex: EmailExtraction, opts: { id: string | null; linkedCaseId: string | null; applied: string[] }) => {
      setExtraction(ex);
      setExtractionId(opts.id);
      setLinkedCaseId(opts.linkedCaseId);
      setAppliedKeys(new Set(opts.applied));
      // A CONFIRMED LINK WINS. When the row is already linked the radio pre-selects THAT case (not the
      // model's suggestion), so the Change-case button sits on a no-op and stays disabled: the question has
      // been answered and the page must not re-ask it. Only when the row is unlinked do we pre-select the
      // model's pick, and only when it is genuinely confident — below the bar we pre-select nothing rather
      // than nudge a lawyer at a case that is probably wrong.
      setSelection(opts.linkedCaseId ?? (ex.confident && ex.matchedCaseId ? ex.matchedCaseId : ""));
      setAnnounce(announceFor(ex, opts.linkedCaseId));
    },
    [announceFor]
  );

  // ---------------------------------------------------------------------------------------------
  // Run the extraction
  // ---------------------------------------------------------------------------------------------

  /**
   * ONLY A SUCCESSFUL RUN MAY REPLACE WHAT IS ON SCREEN.
   *
   * This used to clear the result BEFORE the fetch, which meant every failure mode of Re-analyse — a 429,
   * the firm's daily budget, a dropped connection — silently destroyed the extraction the lawyer was
   * working on: the linked case, the deadlines, which of them had become tasks, all replaced by the empty
   * input state. The AI call had not even been made, so nothing had CHANGED; the page just threw the work
   * away. A failed run must cost the lawyer nothing but the error message.
   *
   * So the clear moved to the success path, where `adopt` overwrites the same fields anyway. The results
   * card is already hidden while `processing` is true, so the old extraction is not visible under the
   * spinner, and it is back (intact, with the error banner above it) the moment a run fails.
   */
  const runExtraction = useCallback(
    async (force: boolean) => {
      if (processingRef.current) return; // re-entry guard: a double click must not bill twice
      const text = emailText.trim();
      if (!text) {
        setError(t("errorMissingInput"));
        return;
      }
      if (text.length < MIN_EMAIL_CHARS) {
        setError(t("errorTooShort", { min: MIN_EMAIL_CHARS }));
        return;
      }
      processingRef.current = true;
      setProcessing(true);
      // Clearing the ERROR is safe (it is about the previous attempt, and this one is now in flight);
      // clearing the RESULT is not, and does not happen until a response has succeeded.
      setError(null);
      setAnnounce("");

      try {
        const res = await fetch("/api/ai/email-to-case", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, locale, force }),
        });
        // Read defensively: a 502/504 from the platform is not JSON, and .json() would throw past the
        // status check and surface as a generic network error instead of the real one.
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          const d = (data ?? {}) as { code?: string };
          if (d.code === "ai_disabled") setAiEnabled(false);
          setError(messageForError(res, data, t));
          return;
        }
        const raw = (data?.extraction ?? {}) as Record<string, unknown>;
        // Re-normalize on the client too: the route already did, but this page must survive ANY row
        // shape (an older route, a hand-edited row) without white-screening. knownClient and
        // candidatesError ride inside `raw` (they are contract fields), so normalize recovers them.
        const ex = normalizeExtraction(raw, {
          candidates: Array.isArray(raw.candidates) ? (raw.candidates as MatchCandidate[]) : [],
          truncated: data?.truncated === true || raw.truncated === true,
        });
        // A FRESH EXTRACTION CAN BE BORN LINKED. It is not only the cache hit and the forced re-analysis
        // that come back carrying state: the case an email belongs to is a fact about the EMAIL, not about
        // the language it was read in, so 00021 has a new row INHERIT the link its sibling (the other
        // language's row of the same email) already holds, and the route returns it. Adopting a fresh run as
        // { unlinked, nothing applied } would therefore re-ask a question the lawyer answered on /en the
        // moment they open the same email on /ar — and would show a live Create-task button over a deadline
        // that is already a task on the case (the click then lands as a duplicate). So the persisted link and
        // the applied set come from the response on EVERY path: fresh, cached and reopened alike.
        // THE SUCCESS PATH IS THE ONLY PLACE THE OLD RESULT DIES. `adopt` overwrites the extraction, its id,
        // the link and the applied ledger; these four cover the rest of what an extraction owns, so no field
        // of the previous one can survive into this one (a stale "cached" badge over a fresh billed call, a
        // spinner stuck on a task button whose deadline no longer exists).
        adopt(ex, {
          id: typeof data?.extractionId === "string" ? data.extractionId : null,
          linkedCaseId: typeof data?.matchedCaseId === "string" ? data.matchedCaseId : null,
          applied: appliedFrom(data?.appliedActions),
        });
        setCached(data?.cached === true);
        setTruncated(ex.truncated);
        setNotSaved(data?.saved === false);
        setApplyingKey(null);
        refreshLists();
        refreshQuota();
      } catch (e) {
        console.error("email-to-case failed:", e);
        setError(t("errorGenerate"));
      } finally {
        setProcessing(false);
        processingRef.current = false;
      }
    },
    [emailText, locale, t, adopt, refreshLists, refreshQuota]
  );

  const askReprocess = () =>
    setConfirmState({
      title: t("reprocessConfirmTitle"),
      body: t("reprocessConfirmBody"),
      confirmLabel: t("reprocess"),
      onConfirm: () => {
        setConfirmState(null);
        void runExtraction(true);
      },
    });

  // ---------------------------------------------------------------------------------------------
  // Reopen a stored extraction
  // ---------------------------------------------------------------------------------------------

  const openStored = useCallback(
    (row: HistoryRow) => {
      const raw = (row.result ?? {}) as Record<string, unknown>;
      // Normalize a STORED row on the client. A row written by older code must never white-screen the
      // page: normalize coerces unknown enums, drops a hallucinated candidate ref, and re-derives
      // `confident` and the action list from today's rules.
      const ex = normalizeExtraction(raw, {
        candidates: Array.isArray(raw.candidates) ? (raw.candidates as MatchCandidate[]) : [],
        truncated: raw.truncated === true,
      });
      // The ledger comes from the ROW (RLS-scoped) — still the server's, never a locally-guessed one. It is
      // this row's ledger, though, so a reopened row will not yet know about a task the OTHER language's row
      // of the same email created after this row was last linked: its Create-task button renders live. That
      // is safe, and deliberately not worked around with a speculative client-side check — the click lands on
      // /apply, which dedupes on the deadline's SOURCE key against a unique index, creates nothing, and comes
      // back { duplicate: true }, which applyAction settles as "Task created". Optimistic here, correct there.
      adopt(ex, {
        id: row.id,
        linkedCaseId: row.matched_case_id,
        applied: appliedFrom(row.applied_actions),
      });
      setCached(false);
      setTruncated(ex.truncated);
      setNotSaved(false);
      setError(null);
      // Reopening privileged correspondence is an access event; the server would otherwise have no
      // record of who read it. Best-effort, never blocks the render.
      void fetch("/api/ai/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feature: "email_to_case", action: "view", entityId: row.id }),
      }).catch(() => {});
    },
    [adopt]
  );

  // ---------------------------------------------------------------------------------------------
  // Confirm the link (a human always confirms — nothing auto-links at any confidence)
  // ---------------------------------------------------------------------------------------------

  /** What the current radio selection means as a LINK TARGET: a case id, or null for the explicit
   *  "do not link" choice. Empty (nothing chosen yet) is not a target at all. */
  const selectedCaseId = selection === NO_LINK_VALUE ? null : selection || null;

  const confirmLink = async () => {
    if (!extractionId || linking || !selection) return;
    // Confirming the state the row is already in is a no-op, not a write.
    if (selectedCaseId === linkedCaseId) return;
    setLinking(true);
    setError(null);
    try {
      // caseId:null is the UNLINK. The confirm route treats it as the correction path, and it has to
      // exist: without it a lawyer who confirmed the wrong case has filed privileged correspondence in
      // the wrong matter with no way back.
      const res = await fetch("/api/ai/email-to-case/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extractionId, caseId: selectedCaseId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(messageForError(res, data, t));
        return;
      }
      setLinkedCaseId(selectedCaseId);
      // THE SERVER OWNS THE APPLY-ONCE LEDGER, so the page adopts what /confirm returns instead of keeping
      // its own copy. The rules are not guessable from here, and there are now three of them:
      //   1. Relinking to a DIFFERENT case CLEARS the ledger server-side (those tasks were created on the
      //      OLD case, so they say nothing about the new one). Ignoring the response left every Create-task
      //      button stuck on "Task created" after a relink A -> B, so the deadline could not be created on B
      //      at all without a full page reload — the correction path led straight into a dead end.
      //   2. An unlink, and a re-confirm of the same case, leave it INTACT (the tasks really exist —
      //      re-arming their buttons would invite a duplicate).
      //   3. The ledger comes back RE-POPULATED from the tasks that actually exist on the case being linked,
      //      matched on the deadline's SOURCE key — which includes tasks created from the OTHER language's
      //      row of this same email. So a deadline can arrive ALREADY APPLIED on a case this row has itself
      //      applied nothing to. A page holding its own copy would show a live Create-task button over a
      //      deadline that is already on the case, from the moment it linked.
      setAppliedKeys(new Set(appliedFrom(data?.appliedActions)));
      setAnnounce(
        selectedCaseId
          ? t("announceLinked", { fileNumber: fileNumberFor(selectedCaseId) })
          : t("historyUnlinked")
      );
      refreshLists();
    } catch (e) {
      console.error("email link failed:", e);
      setError(t("errorLink"));
    } finally {
      setLinking(false);
    }
  };

  // ---------------------------------------------------------------------------------------------
  // Apply an action (a deadline -> a real task row on the linked case)
  // ---------------------------------------------------------------------------------------------

  const applyAction = async (key: string) => {
    if (!extractionId || applyingKey || appliedKeys.has(key)) return;
    if (!linkedCaseId) return; // the button is disabled in this state; this is the second lock
    setApplyingKey(key);
    setError(null);
    try {
      const res = await fetch("/api/ai/email-to-case/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extractionId, actionKey: key }),
      });
      const data = await res.json().catch(() => null);
      const d = (data ?? {}) as { code?: string; duplicate?: boolean; appliedActions?: unknown };

      // THREE DIFFERENT ANSWERS, ONE MEANING: the task now exists on the linked case.
      //
      //   200 { taskId }            — we just created it.
      //   200 { duplicate: true }   — the SAME REAL-WORLD DEADLINE already became a task, from the OTHER
      //                               language's extraction row of this same email. One email processed on
      //                               /en and on /ar is TWO rows (one per language), each with its OWN
      //                               apply-once ledger, and the ledger key (taskActionKey) contains the
      //                               deadline TITLE — commentary, so it differs by language BY DESIGN. The
      //                               two ledgers therefore could never have matched, and the same filing
      //                               deadline got created on the case twice, once in English and once in
      //                               Arabic. The server now dedupes on deadlineSourceKeys (due date +
      //                               an ordinal among the deadlines sharing that date — no text the MODEL
      //                               wrote, so it cannot drift between the two language runs) against a
      //                               partial unique index on `tasks`, and reports the
      //                               collision as a SUCCESS rather than an error. It is one: the lawyer
      //                               wanted this deadline on this case, and it is on this case. An error
      //                               banner here would be the page telling them their task does not exist
      //                               while it sits on the case, and would push them to click again.
      //   409 already_applied       — THIS row's own ledger already holds the key.
      //
      // Everything else (unauthenticated, not_linked, bad_action, db_unavailable) is a real failure.
      if (!res.ok && d.code !== "already_applied") {
        setError(messageForError(res, data, t));
        return;
      }
      // THE SERVER OWNS THE LEDGER — adopt what it returns instead of keeping a local copy (all three paths
      // above carry appliedActions as the server now holds it, and the duplicate path can carry keys this
      // page never applied). `key` is unioned in because each of those three answers is a statement that the
      // task exists for it: that is not a guess, it is the reply we were just handed, and it keeps the button
      // settled even if the route's best-effort marker write failed — re-arming a button over an existing
      // task is precisely the duplicate this whole ledger exists to prevent.
      setAppliedKeys(new Set([...appliedFrom(d.appliedActions), key]));
      // "Task created" is the honest label on the duplicate path too: it was created, from this email, for
      // this deadline — just from the other language's row. (No new i18n key: en/ar parity is locked.)
      setAnnounce(t("taskCreated"));
      refreshLists();
    } catch (e) {
      console.error("email action apply failed:", e);
      setError(t("errorTask"));
    } finally {
      setApplyingKey(null);
    }
  };

  // ---------------------------------------------------------------------------------------------
  // Delete a processed email (the erasure path)
  // ---------------------------------------------------------------------------------------------

  /**
   * The page stores the RAW TEXT of privileged correspondence, so a lawyer who pastes the wrong email —
   * the wrong client's, a colleague's, one that should never have left the firm — needs a way to take it
   * back. Without this control the only remedy was a support ticket, which for a data-erasure request is
   * not a remedy at all.
   *
   * The route deletes the extraction row and its stored text. It does NOT delete tasks already created on
   * a case: those are the lawyer's own filed work, they live on the case, and silently deleting a filing
   * deadline off a matter because someone tidied up an inbox list would be far worse than what it fixes.
   * The confirm body says so in both languages.
   */
  const deleteEmail = useCallback(
    async (id: string) => {
      if (deletingId) return; // one erasure at a time; a second click must not race the first
      setDeletingId(id);
      setDeleteError(null);
      try {
        const res = await fetch("/api/ai/email-to-case/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ extractionId: id }),
        });
        const data = await res.json().catch(() => null);
        const code = (data as { code?: string } | null)?.code;
        // 404 is NOT a failure here. The row this list offered to delete is already gone (another tab, a
        // re-analyse that superseded it), and the state the lawyer asked for is the state they now have —
        // so it settles as success. Telling them "could not delete" over a row that does not exist would
        // invite a retry that can only 404 again.
        if (!res.ok && code !== "not_found") {
          setDeleteError(messageForError(res, data, t));
          return;
        }
        // Drop the row NOW rather than wait for the refetch: a list that still offers a row the server has
        // already destroyed hands out clicks that can only fail.
        setHistory((rows) => rows.filter((r) => r.id !== id));
        // The results panel is A VIEW OF ONE ROW. If it is a view of THIS row, it has to go with it —
        // otherwise the lawyer is left looking at an extraction that no longer exists, above a live Confirm
        // and live Create-task buttons, every one of which would now 404 against the row we just erased.
        if (id === extractionId) resetResult();
        setAnnounce(t("deleted"));
        // The KPI cards count these rows, so one fewer row is one fewer count. Refresh both, or the header
        // contradicts the list directly beneath it.
        refreshLists();
      } catch (e) {
        console.error("email delete failed:", e);
        setDeleteError(t("errorDelete"));
      } finally {
        setDeletingId(null);
      }
    },
    [deletingId, extractionId, resetResult, refreshLists, t]
  );

  /** Erasure is irreversible, so it goes behind the SAME confirm primitive the billable re-run does. */
  const askDelete = (id: string) =>
    setConfirmState({
      title: t("deleteEmailTitle"),
      body: t("deleteEmailBody"),
      confirmLabel: t("deleteEmail"),
      onConfirm: () => {
        setConfirmState(null);
        void deleteEmail(id);
      },
    });

  // ---------------------------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------------------------

  const Chevron = isRtl ? ChevronLeft : ChevronRight;
  const linkedFileNumber = linkedCaseId ? fileNumberFor(linkedCaseId) : "";
  // Enabled exactly when confirming would CHANGE the row: a different case, or (when linked) the
  // explicit no-link choice, which unlinks.
  const canConfirm = !!extractionId && !!selection && selectedCaseId !== linkedCaseId && !linking;
  // Task actions align 1:1 with deadlines by construction (normalizeExtraction composes them from the
  // same array), so the key comes from the action itself — no magic string to drift.
  const taskActions = (extraction?.actions ?? []).filter((a) => a.type === "create_task");
  // The model writes the ENGLISH "(not stated)" literal even on /ar (storage stays language-invariant),
  // so any SOURCE field that can hold the sentinel must be localized at RENDER — exactly as the deadline
  // due date already is. Without this an Arabic page prints a raw English placeholder.
  const senderNameShown = extraction ? displayNotStated(extraction.senderName, t("notStated")) : "";
  const subjectShown = extraction ? displayNotStated(extraction.subject, t("notStated")) : "";

  return (
    <div className="space-y-6">
      {/* PERSISTENT live region. It must not unmount when results render, or the screen reader goes
          silent at the exact moment that matters. */}
      <div className="sr-only" role="status" aria-live="polite">
        {announce}
      </div>

      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <Mail className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{t("title")}</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                {t("beta")}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
          </div>
        </div>
        {extraction && (
          <Button variant="outline" className="gap-2" onClick={handleNewEmail}>
            <MailOpen className="w-4 h-4" aria-hidden="true" />
            {t("newEmail")}
          </Button>
        )}
      </div>

      {/* Firm AI switch + today's budget */}
      {(aiEnabled === false || quotaPct !== null) && (
        <div className="flex items-center gap-3 flex-wrap text-xs rounded-md border bg-muted/40 px-3 py-2">
          {aiEnabled === false && (
            <span className="flex items-center gap-1.5 font-medium text-red-700 dark:text-red-400">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              {t("aiDisabledForFirm")}
            </span>
          )}
          {quotaPct !== null && (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="inline-block w-16 h-1.5 rounded-full bg-muted overflow-hidden align-middle">
                <span className="block h-full bg-foreground" style={{ width: `${quotaPct}%` }} />
              </span>
              {t("quotaUsedPct", { pct: quotaPct })}
            </span>
          )}
        </div>
      )}

      {/* Data-processing consent (the email text leaves the firm's infrastructure) */}
      <ConsentGate
        feature="email_to_case"
        storageKey="e2c_ai_consent_ack_v1"
        title={t("consentTitle")}
        notice={t("consentNotice")}
        ackLabel={t("consentAck")}
        onChange={setConsentAck}
      />

      {/* Stats — REAL counts over this tenant's own extractions (RLS scopes them). */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={MailOpen} label={t("statProcessed")} value={stats?.processed} />
        <StatCard icon={Link2} label={t("statLinked")} value={stats?.linked} />
        <StatCard icon={BarChart3} label={t("statThisWeek")} value={stats?.thisWeek} />
      </div>

      {/* Input */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="text-base flex items-center gap-2">
              <Mail className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
              {t("inputHeading")}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => loadSample("en")}>
                {t("pasteSampleEn")}
              </Button>
              <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => loadSample("ar")}>
                {t("pasteSampleAr")}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label
              htmlFor="email-text"
              className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block"
            >
              {t("pasteLabel")}
            </label>
            <Textarea
              id="email-text"
              value={emailText}
              onChange={(e) => setEmailText(e.target.value)}
              rows={10}
              placeholder={t("pastePlaceholder")}
              // SOURCE: an Arabic email pasted on /en must read right-to-left, and vice versa.
              dir={contentDir(emailText)}
              className="min-h-[200px] text-sm leading-relaxed"
            />
            <div className="flex items-center justify-between gap-2 mt-1.5 flex-wrap">
              <p className="text-xs text-muted-foreground">{t("pasteHint")}</p>
              <p className="text-xs text-muted-foreground">{t("charCount", { count: trimmed.length })}</p>
            </div>
            {trimmed.length > 0 && trimmed.length < MIN_EMAIL_CHARS && (
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                {t("tooShort", { min: MIN_EMAIL_CHARS })}
              </p>
            )}
          </div>

          {/* Only while the input card IS the surface being worked on. Once results are on screen the
              error belongs up there, next to the button that raised it — see the results banner. */}
          {error && !extraction && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center gap-3 flex-wrap">
            <Button
              className="gap-2 bg-black hover:bg-gray-800 text-white"
              onClick={() => runExtraction(false)}
              disabled={!canProcess || !consentAck}
            >
              {processing ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              )}
              {processing ? t("processing") : t("processButton")}
            </Button>
            {extraction && canProcess && (
              <Button variant="outline" className="gap-2" onClick={askReprocess} disabled={processing}>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                {t("reprocess")}
              </Button>
            )}
            <p className="text-xs text-muted-foreground">{t("disclaimer")}</p>
          </div>
        </CardContent>
      </Card>

      {/* Processing */}
      {processing && (
        <Card>
          <CardContent className="py-16 flex flex-col items-center justify-center" role="status" aria-live="polite">
            <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold mb-2">{t("analyzingTitle")}</h3>
            <p className="text-sm text-muted-foreground text-center">{t("analyzingHint")}</p>
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {extraction && !processing && (
        <Card className="border-black dark:border-white/40">
          <CardHeader>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
                {t("resultsTitle")}
              </CardTitle>
              <Badge className="bg-emerald-600 text-white text-xs flex items-center gap-1">
                <CheckCircle className="w-3 h-3" aria-hidden="true" />
                {t("extractionComplete")}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Every failure the lawyer can CAUSE from here — a failed confirm-link, a failed create-task
                — has to be readable from here. The input card is far above the fold once results render,
                so an error shown only there is an error nobody sees (the §8 bug). */}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 text-sm rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
              >
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* Responsible-use disclaimer ON THE RESULTS SURFACE — this is where the lawyer reads. */}
            <div className="flex items-start gap-2 text-xs rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
              <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" aria-hidden="true" />
              <span>{t("resultsDisclaimer")}</span>
            </div>

            {cached && (
              <div className="text-xs rounded-md border bg-muted px-3 py-2 text-muted-foreground">
                {t("cachedNotice")}
              </div>
            )}
            {truncated && (
              <div className="flex items-start gap-2 text-xs rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" aria-hidden="true" />
                <span>{t("truncatedNotice")}</span>
              </div>
            )}
            {notSaved && (
              <div className="flex items-start gap-2 text-xs rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" aria-hidden="true" />
                <span>{t("notSaved")}</span>
              </div>
            )}

            {/* SENDER — every value here is SOURCE (quoted from the email). */}
            <section className="p-4 rounded-lg bg-muted/40 border">
              <SectionLabel icon={User} text={t("senderHeading")} />
              <div className="flex items-center gap-3 flex-wrap">
                {(() => {
                  const Icon = SENDER_ICON[extraction.senderType];
                  return (
                    <Badge variant="outline" className="text-xs flex items-center gap-1">
                      <Icon className="w-3 h-3" aria-hidden="true" />
                      {t(`senderType.${extraction.senderType}`)}
                    </Badge>
                  );
                })()}
                {senderNameShown && (
                  <span dir={contentDir(senderNameShown)} className="text-sm font-semibold text-foreground">
                    {senderNameShown}
                  </span>
                )}
              </div>
              <div className="mt-2 text-sm">
                <span className="text-xs text-muted-foreground me-2">{t("senderEmailLabel")}:</span>
                {/* SOURCE. A real address is additionally isolated with dir="ltr": a Latin run inside an
                    Arabic paragraph reorders otherwise. The "not stated" LABEL is not an address — it is
                    page-language text — so it must NOT be forced LTR. */}
                {extraction.senderEmail === NOT_STATED ? (
                  <span className="text-xs text-muted-foreground">{t("notStated")}</span>
                ) : (
                  <span
                    dir="ltr"
                    className="font-mono text-xs inline-block align-middle"
                  >
                    {displayNotStated(extraction.senderEmail, t("notStated"))}
                  </span>
                )}
              </div>
              {/* A DB FACT (the sender's address matches this client record), carried on the extraction
                  itself — not a model claim, and not a sibling field the renderer has to guess the shape
                  of. It is persisted in the row, so a reopened email still shows it.

                  THREE STATES, NOT TWO. "No client record matches this address" is a CLAIM ABOUT THE FIRM'S
                  CLIENT TABLE, and it may only be made when that table was actually read. The route reports
                  a failed clients lookup as candidatesError (it counts the client probe, not just the case
                  probes), and a null knownClient under that flag means WE DO NOT KNOW — not "nobody". Read
                  as a finding, it is the worst kind of wrong: an opposing counsel's email announced as
                  belonging to no client of the firm, and a lawyer who trusts it and treats the sender as a
                  stranger. Same rule as the candidate list right below: a failed lookup is never a fact. */}
              <p className="mt-2 text-xs flex items-center gap-1.5">
                {extraction.knownClient ? (
                  <>
                    <CheckCircle
                      className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {t("knownClient", { name: extraction.knownClient.name })}
                    </span>
                  </>
                ) : extraction.candidatesError ? (
                  <>
                    <AlertTriangle
                      className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 flex-shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-amber-800 dark:text-amber-300">{t("clientLookupFailed")}</span>
                  </>
                ) : (
                  <>
                    <Info className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" aria-hidden="true" />
                    <span className="text-muted-foreground">{t("knownClientNone")}</span>
                  </>
                )}
              </p>
              {subjectShown && (
                <p
                  dir={contentDir(subjectShown)}
                  className="mt-2 text-sm font-medium text-foreground border-t pt-2"
                >
                  {subjectShown}
                </p>
              )}
            </section>

            {/* SUMMARY — COMMENTARY: written in the page language, so it inherits the page direction. */}
            <section className="p-4 rounded-lg bg-muted/40 border">
              <SectionLabel icon={Sparkles} text={t("summaryHeading")} />
              <p className="text-sm leading-relaxed text-foreground">{extraction.summary}</p>
              <p className="mt-3 text-xs text-muted-foreground flex items-center gap-2">
                <span>{t("intentLabel")}:</span>
                <Badge variant="outline" className="text-[10px]">
                  {t(`intent.${extraction.intent}`)}
                </Badge>
              </p>
            </section>

            {/* MATCHING CASE — the core interaction. Nothing links without a human confirm. */}
            <section className="p-4 rounded-lg bg-muted/40 border">
              <SectionLabel icon={Link2} text={t("matchHeading")} />

              {/* A FAILED LOOKUP IS NOT A FINDING — but it is also NOT A REASON TO TAKE THE CONTROLS AWAY.
                  When a probe errors (the embedding call, the kNN RPC) we know less than we wanted to, not
                  nothing: an exact file-number hit can succeed while the vector search is down, so real
                  candidates can sit right underneath this banner. And even with zero candidates the lawyer
                  must still be able to leave the email unlinked, or unlink one that was linked to the wrong
                  case. Rendering the error INSTEAD OF the list (the first cut) meant a transient outage
                  stranded that extraction permanently, with no way to link it at all.

                  So the failure is reported as a banner ABOVE the matching UI, and the matching UI stays.
                  What the banner buys is the other half of the rule: with the search incomplete, we must not
                  print "none of your cases resemble this email" — see noCandidates below. */}
              {extraction.candidatesError && (
                <div
                  role="alert"
                  className="mb-3 flex items-start gap-2 text-sm rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
                >
                  <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
                  <span>{t("errorDbUnavailable")}</span>
                </div>
              )}

              {/* WHAT THIS BANNER SAYS DEPENDS ON WHETHER THE QUESTION HAS ALREADY BEEN ANSWERED.
                  A CONFIRMED LINK OUTRANKS THE MODEL. Both of the other two banners are calls to action —
                  "Suggested match" invites a confirm, and noConfidentMatch literally reads "Pick the right
                  case below, or leave it unlinked". Showing either over an email that IS linked is the bug
                  00021 exists to fix, one layer up: the lawyer linked this email on /en, opened it on /ar,
                  and the page asked them to file it again — and if this run's model happened to be
                  unconfident it asked in the words of a failure ("No confident match"), over a case the firm
                  has already filed the correspondence in. So when the row is linked the panel STATES the
                  link, and the only control offered is the relink (Change case), disabled until the choice
                  actually changes. */}
              {linkedCaseId ? (
                <div className="mb-3 p-3 rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950">
                  <p className="text-xs font-semibold flex items-center gap-1.5 flex-wrap text-emerald-800 dark:text-emerald-200">
                    <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>{t("linkedTo", { fileNumber: linkedFileNumber })}</span>
                    <Link
                      href={`/${locale}/cases/${linkedCaseId}`}
                      className="inline-flex items-center gap-1 font-normal underline underline-offset-2"
                    >
                      {t("openCase")}
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  </p>
                  <p className="mt-2 text-xs text-emerald-900 dark:text-emerald-100">{t("linkedNotice")}</p>
                </div>
              ) : extraction.confident && extraction.matchedCaseId ? (
                <div className="mb-3 p-3 rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950">
                  <p className="text-xs font-semibold flex items-center gap-1.5 text-emerald-800 dark:text-emerald-200">
                    <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    {t("suggestedMatch")}
                    <Badge variant="outline" className="text-[10px] ms-1">
                      {t("confidencePct", { pct: extraction.match.confidence })}
                    </Badge>
                  </p>
                  {extraction.match.reason && (
                    <p className="mt-2 text-xs text-emerald-900 dark:text-emerald-100">
                      {/* COMMENTARY: page direction, no contentDir. */}
                      <span className="font-medium">{t("matchReason")}: </span>
                      {extraction.match.reason}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mb-3 text-xs flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                  {t("noConfidentMatch")}
                </p>
              )}

              {/* "None of your cases resemble this email" is a CLAIM ABOUT THE CORPUS, and it may only be
                  made when the search actually ran. Under candidatesError the banner above speaks instead —
                  a lawyer told "no case matches" by what was really an outage files the email nowhere. */}
              {candidates.length === 0 && !extraction.candidatesError && (
                <p className="text-sm text-muted-foreground mb-2">{t("noCandidates")}</p>
              )}

              {candidates.length > 0 && (
                <p className="text-xs font-medium text-muted-foreground mb-2">{t("chooseCase")}</p>
              )}
              <RadioGroup
                value={selection}
                onValueChange={(v) => setSelection(String(v))}
                aria-label={t("chooseCase")}
                className="gap-2"
              >
                {candidates.map((c) => {
                  const ViaIcon = VIA_ICON[c.via];
                  const viaText =
                    c.via === "file_number"
                      ? t("viaFileNumber")
                      : c.via === "sender_email"
                        ? t("viaSenderEmail")
                        : t("viaSimilarity");
                  return (
                    <label
                      key={c.caseId}
                      htmlFor={`cand-${c.caseId}`}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors hover:bg-muted ${
                        selection === c.caseId ? "border-foreground bg-muted" : "border-border"
                      }`}
                    >
                      <RadioGroupItem id={`cand-${c.caseId}`} value={c.caseId} className="mt-0.5" />
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-2 flex-wrap">
                          <span dir="ltr" className="font-mono text-xs font-semibold">
                            {c.fileNumber}
                          </span>
                          {c.caseType && (
                            <Badge variant="outline" className="text-[10px]">
                              {c.caseType}
                            </Badge>
                          )}
                        </span>
                        {/* SOURCE-ish: a case subject is DB content and may be Arabic on /en. */}
                        <span
                          dir={contentDir(c.subject)}
                          className="block text-sm text-foreground mt-0.5 truncate"
                        >
                          {c.subject}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 mt-1.5 px-1.5 py-0.5 rounded border text-[10px] ${VIA_CLASS[c.via]}`}
                        >
                          <ViaIcon className="w-3 h-3" aria-hidden="true" />
                          {viaText}
                          {c.similarity !== null && (
                            <span className="ms-1">
                              · {t("similarityPct", { pct: Math.round(c.similarity * 100) })}
                            </span>
                          )}
                        </span>
                      </span>
                    </label>
                  );
                })}

                {/* ALWAYS present, even when the shortlist is empty or the search failed: "leave this email
                    unlinked" is a real choice a lawyer must be able to make (and, on a linked row, it is the
                    UNLINK — the only way back out of a wrong case). */}
                <label
                  htmlFor="cand-none"
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors hover:bg-muted ${
                    selection === NO_LINK_VALUE ? "border-foreground bg-muted" : "border-border"
                  }`}
                >
                  <RadioGroupItem id="cand-none" value={NO_LINK_VALUE} />
                  <span className="text-sm text-muted-foreground">{t("noLinkOption")}</span>
                </label>
              </RadioGroup>

              <div className="flex items-center gap-3 flex-wrap mt-3">
                <Button
                  size="sm"
                  className="gap-2 bg-black hover:bg-gray-800 text-white"
                  onClick={confirmLink}
                  disabled={!canConfirm}
                >
                  {linking ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Link2 className="w-4 h-4" aria-hidden="true" />
                  )}
                  {/* The RELINK control. Enabled only when confirming would actually change the row (see
                      canConfirm), so an already-linked email offers no confirm-shaped button to press. */}
                  {linking ? t("linking") : linkedCaseId ? t("relink") : t("confirmLink")}
                </Button>
              </div>
              {/* The linked state (file number + open-the-case + linkedNotice) is stated ONCE, in the banner
                  at the top of this section — it is the panel's headline, not a footnote under a button, and
                  it has to be the first thing read whether the link arrived from a click here or with the
                  extraction itself. */}
            </section>

            {/* DEADLINES -> real task rows on the linked case. */}
            <section className="p-4 rounded-lg bg-muted/40 border">
              <SectionLabel icon={Calendar} text={t("deadlinesHeading")} />
              {extraction.deadlines.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noDeadlines")}</p>
              ) : (
                <div className="space-y-2">
                  {!linkedCaseId && (
                    <p className="text-xs flex items-start gap-1.5 text-amber-800 dark:text-amber-300 mb-2">
                      <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" aria-hidden="true" />
                      {t("taskNeedsCase")}
                    </p>
                  )}
                  {extraction.deadlines.map((d, i) => {
                    // THE PAGE NEVER MINTS A KEY. The ledger the server writes is keyed by CONTENT
                    // (taskActionKey), so a positional fallback like `create_task#${i}` would silently
                    // desync the two: the button would query a key no ledger has ever held, always read as
                    // un-applied, and re-applying a deadline that already has a task is exactly the
                    // duplicate the ledger exists to prevent. The key comes from the action, and the
                    // fallback is the SAME derivation the contract uses — not a string this file invented.
                    const key = taskActions[i]?.key ?? taskActionKey(d);
                    const applied = appliedKeys.has(key);
                    const busy = applyingKey === key;
                    const dueShown = displayNotStated(d.dueDate, t("notStated"));
                    const dueText =
                      d.dueDate === NOT_STATED ? dueShown : formatIsoDay(d.dueDate, locale) || dueShown;
                    return (
                      <div key={key} className="p-3 rounded-lg border bg-background">
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="flex-1 min-w-0">
                            {/* COMMENTARY: the title is written for the lawyer (it becomes the task
                                subject), so it follows the page — no contentDir. */}
                            <p className="text-sm font-medium text-foreground">{d.title}</p>
                            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                              <Clock className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                              {t("dueDate")}: {dueText}
                            </p>
                            {/* isNotStated, not a bare truthiness test: the quote is a SOURCE field, so the
                                model can fill it with the "(not stated)" sentinel (or its Arabic spelling),
                                and the route's verbatim check only runs on a fresh call — a REOPENED row is
                                re-normalized without the email body, so nothing strips it there. Rendering
                                it raw would print `From the email: (not stated)`, which is both an English
                                literal leaking into /ar and a quote attributed to an email that made none.
                                A deadline with no verifiable quote simply shows no quote block. */}
                            {!isNotStated(d.quote) && (
                              // The LABEL is commentary (page language) and the QUOTE is source (the
                              // email's language). One directed block cannot serve both: putting the
                              // label inside dir={contentDir(quote)} flips "From the email:" and its
                              // colon to RTL whenever an Arabic email is read on /en. Two elements.
                              <div className="mt-2 text-xs text-muted-foreground border-s-2 ps-2 py-0.5">
                                <p className="font-medium">{t("quotedFrom")}:</p>
                                <p dir={contentDir(d.quote)}>{d.quote}</p>
                              </div>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant={applied ? "outline" : "default"}
                            className="gap-1.5 flex-shrink-0"
                            onClick={() => applyAction(key)}
                            disabled={!linkedCaseId || applied || busy || !extractionId}
                            title={!linkedCaseId ? t("taskNeedsCase") : undefined}
                          >
                            {busy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : applied ? (
                              <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {busy ? t("creating") : applied ? t("taskCreated") : t("createTask")}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* ATTACHMENTS — names MENTIONED in the text. We hold no file, and the hint says so. */}
            <section className="p-4 rounded-lg bg-muted/40 border">
              <SectionLabel icon={Paperclip} text={t("attachmentsHeading")} />
              {extraction.attachments.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noAttachments")}</p>
              ) : (
                <>
                  <ul className="space-y-1.5">
                    {extraction.attachments.map((name, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm">
                        <Paperclip className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" aria-hidden="true" />
                        <span dir={contentDir(name)} className="text-foreground break-all">
                          {name}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-muted-foreground">{t("attachmentsHint")}</p>
                </>
              )}
            </section>
          </CardContent>
        </Card>
      )}

      {/* History — real rows, not a demo table. */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
            {t("historyHeading")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Reported HERE, beside the button that raised it — not in the two banners at the top of the
              page, which on a long history list are nowhere near the row the lawyer just tried to erase. */}
          {deleteError && (
            <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">
              {deleteError}
            </p>
          )}
          {historyLoading ? (
            <p role="status" className="text-sm text-muted-foreground flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              {t("loadingHistory")}
            </p>
          ) : historyError ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {t("errorLoad")}
            </p>
          ) : history.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("historyEmpty")}</p>
          ) : (
            <div className="space-y-1.5">
              {history.map((row, idx) => {
                const raw = (row.result ?? {}) as Record<string, unknown>;
                // A STORED VALUE IS NEVER RENDERED RAW. `senderName` and `subject` are SOURCE fields, and a
                // source field the email did not state is persisted as the canonical ENGLISH "(not stated)"
                // literal — storage is language-invariant on purpose, so the sentinel is localized at
                // RENDER. The results panel does this; these rows did not, so an /ar reader's history list
                // printed a raw English placeholder. Same helper, same rule, both surfaces.
                const sender = displayNotStated(
                  typeof raw.senderName === "string" ? raw.senderName : "",
                  t("notStated")
                );
                const subject = displayNotStated(
                  typeof raw.subject === "string" ? raw.subject : "",
                  t("notStated")
                );
                const linked = row.matched_case_id ? knownCases.get(row.matched_case_id) : undefined;
                const deleting = deletingId === row.id;
                return (
                  <div key={row.id}>
                    {idx > 0 && <Separator className="mb-1.5" />}
                    {/* TWO CONTROLS, TWO BUTTONS, SIDE BY SIDE. The delete cannot be nested inside the
                        open-row button (a button inside a button is invalid, and the inner click would
                        bubble into "open this email" — the one thing a lawyer reaching for Delete does not
                        want), so the row is a flex pair instead. */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openStored(row)}
                        className="flex-1 min-w-0 flex items-center gap-3 p-2.5 rounded-md text-start hover:bg-muted transition-colors"
                      >
                        <Mail className="w-4 h-4 text-muted-foreground flex-shrink-0" aria-hidden="true" />
                        <span className="flex-1 min-w-0">
                          <span
                            dir={contentDir(subject)}
                            className="block text-sm font-medium text-foreground truncate"
                          >
                            {subject || t("title")}
                          </span>
                          <span
                            dir={contentDir(sender)}
                            className="block text-xs text-muted-foreground truncate"
                          >
                            {sender}
                          </span>
                          <span className="block text-xs text-muted-foreground mt-0.5">
                            {t("processedOn", { date: formatTimestamp(row.created_at, locale) })}
                          </span>
                        </span>
                        {linked ? (
                          <Badge variant="outline" className="text-[10px] font-mono flex-shrink-0" dir="ltr">
                            {linked.file_number}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] flex-shrink-0 text-muted-foreground">
                            {t("historyUnlinked")}
                          </Badge>
                        )}
                        <Chevron className="w-4 h-4 text-muted-foreground flex-shrink-0" aria-hidden="true" />
                      </button>
                      {/* Icon-only, so the meaning is carried by the ACCESSIBLE NAME, never by the colour or
                          the glyph alone — and the name names the row it destroys, because a list of twenty
                          identical "Delete" buttons tells a screen-reader user nothing about which email is
                          about to go. */}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="flex-shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => askDelete(row.id)}
                        disabled={deleting}
                        aria-label={`${t("deleteEmail")}: ${subject || t("title")}`}
                        title={t("deleteEmail")}
                      >
                        {deleting ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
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

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          body={confirmState.body}
          confirmLabel={confirmState.confirmLabel}
          cancelLabel={t("cancel")}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Presentational helpers
// ---------------------------------------------------------------------------------------------

function SectionLabel({
  icon: Icon,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  text: string;
}) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
      <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{text}</h3>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number | undefined;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
            <Icon className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{label}</p>
            {/* An un-loaded count shows a dash, never a fabricated number. */}
            <p className="text-2xl font-bold">{value === undefined ? "—" : value}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * The gate in front of a BILLABLE re-run. It was hand-rolled (a fixed div with role="dialog"), which meant
 * no focus trap, no Escape, no focus return and no RTL-aware close — a keyboard user could tab straight
 * past the confirm into the page behind it and never be told the dialog was there. The shared primitive
 * already solves all of that, so it does; the caller only mounts this when it has something to ask.
 */
function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            size="sm"
            className="bg-black hover:bg-gray-800 text-white"
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Fold newly-resolved cases into the ones already known. Additive by design: see refreshLists — the case
 *  the open extraction is LINKED to is resolved by id and belongs to no particular list, so it must survive
 *  a history refresh that does not mention it. */
function mergeCases(
  prev: Map<string, CaseListItem>,
  next: Map<string, CaseListItem>
): Map<string, CaseListItem> {
  if (next.size === 0) return prev;
  const out = new Map(prev);
  for (const [id, c] of next) out.set(id, c);
  return out;
}

/** The applied-action keys of a row, from whichever shape carries them (the route's response or the
 *  history row). A malformed array must not crash the page, so non-strings are dropped. */
function appliedFrom(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

/** A stored timestamp, in a month-NAME format. NOT d/m/y, and NOT forced to dir="ltr": §8 shipped a bug
 *  where forcing LTR on an Arabic-locale date scrambled it into "62026/7/". */
function formatTimestamp(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar" : locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

/** A DATE-ONLY value (a deadline's YYYY-MM-DD). Formatted in UTC so a date never slips a day backwards
 *  in a negative-offset timezone — a due date that renders one day early is a missed filing. */
function formatIsoDay(value: string, locale: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return "";
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar" : locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/**
 * Map a route error response to a LOCALIZED message. Never key the UI off the server's English message
 * string: the code is the contract, the prose is not.
 *
 * The daily TOKEN CAP is checked before the 429-by-status fallback, because it is ALSO a 429: deciding by
 * status alone told a firm that had spent its entire AI budget to "wait 3600 seconds and try again", which
 * is both wrong and useless advice — waiting an hour does not refill the budget, and the retry it invites
 * cannot succeed. A code is a fact about WHY; a status is only a fact about the class.
 *
 * Every other 429 is a real rate limit and carries retryAfter but no useful code, so it is handled by
 * status. The map below covers every remaining code these routes emit.
 */
function messageForError(res: Response, data: unknown, t: ReturnType<typeof useTranslations>): string {
  const d = (data ?? {}) as { code?: string; retryAfter?: number };
  if (d.code === "token_cap_reached") return t("errorTokenCap");
  if (res.status === 429) {
    const seconds = typeof d.retryAfter === "number" ? d.retryAfter : 60;
    return t("rateLimited", { seconds });
  }
  // Parameterized messages must be called WITH their params — t("errorTooShort") alone throws on the
  // missing {min}, turning a clear validation message into a render error.
  if (d.code === "text_too_short") return t("errorTooShort", { min: MIN_EMAIL_CHARS });

  const byCode: Record<string, string> = {
    ai_not_configured: "errorNotConfigured",
    unauthenticated: "errorAuth",
    refused: "errorRefused",
    ai_truncated: "errorTruncatedHard",
    ai_disabled: "errorAiDisabled",
    rate_limit_unavailable: "errorRateLimitUnavailable",
    consent_unavailable: "errorRateLimitUnavailable",
    token_cap_reached: "errorTokenCap",
    db_unavailable: "errorDbUnavailable",
    missing_input: "errorMissingInput",
    not_found: "errorLoad",
    case_not_found: "errorCaseNotFound",
    not_linked: "errorNotLinked",
    already_applied: "taskCreated",
    bad_action: "errorTask",
    // The apply route's 503 when migration 00019 (the dedupe index the apply-once ledger is keyed on) is
    // not yet applied. Without a mapping this arrived as "Could not analyse the email. Please try again." —
    // a retry loop over a schema that will not change until an administrator runs the migration, and a
    // message that points at the wrong half of the feature entirely.
    migration_required: "errorMigrationRequired",
    // The delete route's 502.
    delete_failed: "errorDelete",
    // Near-unreachable from this UI (the button gates on the same MIN_EMAIL_CHARS the route enforces) — but
    // the client gate is a hint, not the trust boundary, and if the server ever disagrees the user should be
    // told what is actually wrong rather than "could not analyse, try again".
    text_too_short: "errorTooShort",
  };
  // Deliberately UNMAPPED, and correct so: ai_failed / ai_empty / ai_malformed all mean "the model call did
  // not produce usable output", which is exactly what the errorGenerate fallback below says. And
  // rate_limited never reaches the map — it is a 429 and is answered above, with its retryAfter.
  const key = (typeof d.code === "string" && byCode[d.code]) || "errorGenerate";
  return t(key);
}
