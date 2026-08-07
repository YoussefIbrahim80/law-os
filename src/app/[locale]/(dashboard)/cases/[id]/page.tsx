"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Edit, FileText, Calendar, DollarSign, Clock, Loader2, Gavel, Trash2, CheckCircle2 } from "lucide-react";
import { ConfirmDialog, type ConfirmRequest } from "@/components/shared/confirm-dialog";
import { useAnnouncer } from "@/lib/ui/announcer";
import { reportClientError } from "@/lib/ui/report-error";
import { createClient } from "@/lib/supabase/client";
import {
  getLookups,
  getClients,
  getCaseDeadlines,
  localizedName,
  type LookupOption,
} from "@/lib/supabase/queries";
import {
  CASE_DEADLINES_FETCH_LIMIT,
  daysUntil,
  friendlyRuleError,
  urgencyClasses,
  urgencyOf,
  type CaseDeadlineRow,
} from "@/lib/court-rules";
import { formatIsoDay } from "@/lib/format-date";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BidiText } from "@/components/shared/bidi-text";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CaseDetail {
  id: string;
  file_number: string;
  subject: string;
  status: string;
  filing_date: string | null;
  financial_claim: number | null;
  contract_no: string | null;
  case_type_id: string | null;
  court_id: string | null;
  caseTypeName: string;
  courtName: string;
  clientName: string;
  clientId: string | null;
  opponentName: string;
  team: { role: string; name: string }[];
}

interface Hearing { id: string; hearing_date: string; hall: string | null; decision: string | null; }
interface Doc { id: string; name: string; file_type: string; created_at: string; }
interface Task { id: string; subject: string; status: string; due_date: string | null; }
interface Invoice { id: string; invoice_number: string; amount: number; status: string; }

const statusColors: Record<string, string> = {
  open: "bg-blue-100 text-blue-700",
  in_progress: "bg-yellow-100 text-yellow-700",
  pending_hearing: "bg-orange-100 text-orange-700",
  pending_judgment: "bg-purple-100 text-purple-700",
  appealed: "bg-red-100 text-red-700",
  closed_won: "bg-green-100 text-green-700",
  closed_lost: "bg-gray-100 text-gray-700",
};
const statusOptions = ["open", "in_progress", "pending_hearing", "pending_judgment", "appealed", "closed_won", "closed_lost"];

export default function CaseDetailPage() {
  const t = useTranslations("cases");
  const tCommon = useTranslations("common");
  // The urgency wording is defined once, in the courtRules namespace, so this tab and the court-rules page
  // cannot describe the same number of days differently.
  const tCourtRules = useTranslations("courtRules");
  const tStatus = useTranslations("cases.statuses");
  const statusLabel = (s: string) => (tStatus.has(s) ? tStatus(s) : s.replace(/_/g, " "));
  const params = useParams();
  const locale = (params.locale as string) || "en";
  const id = params.id as string;
  const supabase = createClient();

  const [caseData, setCaseData] = useState<CaseDetail | null>(null);
  const [hearings, setHearings] = useState<Hearing[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [deadlines, setDeadlines] = useState<CaseDeadlineRow[]>([]);
  /** Separate from `error`: a deadlines read that fails must not blank a case that loaded fine, and an
   *  empty list must not stand in for a failed one — "no deadlines" and "we could not tell you" are
   *  different claims about a matter with a filing window running. */
  const [deadlinesFailed, setDeadlinesFailed] = useState(false);
  /** The read hit its row cap, so this list is not all of them. `getCaseDeadlines` computes this flag for a
   *  stated reason — an unbounded read truncates SILENTLY at PostgREST's db-max-rows — and the call site was
   *  discarding it, which reproduced the exact failure the bound exists to avoid. Ordered by due date
   *  ascending, so the rows dropped are the FURTHEST-OUT filing windows: precisely the ones a lawyer
   *  scrolling to the bottom would read as "nothing after this". */
  const [deadlinesTruncated, setDeadlinesTruncated] = useState(false);
  /** The Deadlines tab is re-reading ITSELF. Deliberately not the page-level `loading`: see
   *  `reloadDeadlines` for why this tab must never take the page's spinner. */
  const [deadlinesReloading, setDeadlinesReloading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [caseTypes, setCaseTypes] = useState<LookupOption[]>([]);
  const [courts, setCourts] = useState<LookupOption[]>([]);
  const [clients, setClients] = useState<{ id: string; name_en: string; name_ar: string | null }[]>([]);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<CaseDetail | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [deadlineError, setDeadlineError] = useState<string | null>(null);
  /** Which tab is open, held HERE rather than inside `<Tabs>` as a `defaultValue`.
   *
   *  The page returns a bare spinner while `loading`, which unmounts the tabs; an uncontrolled `<Tabs>`
   *  remembers nothing across that and remounts on its default, silently moving the reader to Overview. This
   *  component is not the thing that unmounts — only its output changes — so a `useState` up here survives
   *  every such reload and puts the reader back where they were. The sibling /court-rules page drives its
   *  jurisdiction tabs the same way. */
  const [tab, setTab] = useState("overview");
  const { message: announcement, announce } = useAnnouncer();

  /**
   * The deadlines read on its own, resolving rather than rejecting.
   *
   * Extracted because TWO paths now produce this tab's contents — the whole-page load below, and the tab's
   * own Retry button — and a hand-written second copy is precisely how one call site keeps the truncation
   * flag and the failure beacon while the other quietly drops them. That is the same mistake this branch has
   * already shipped through a second path four times, so the read has one implementation and both callers
   * take it.
   *
   * It resolves with an `ok` flag instead of throwing: `getCaseDeadlines` throws, and the page load folds
   * this into a `Promise.all` inside a blanket try/catch, so an unwrapped rejection would blank an otherwise
   * healthy case page over one secondary tab. The tab reports its own failure instead.
   */
  const fetchDeadlines = useCallback(
    () =>
      getCaseDeadlines(supabase, id, CASE_DEADLINES_FETCH_LIMIT)
        .then((r) => ({ ok: true as const, rows: r.rows, truncated: r.truncated }))
        // BIND the error. The catch took no parameter at all, so the PostgREST code and message were
        // gone at this point — no beacon could be sent, and a permanent fault (a revoked grant, an RLS
        // change, a schema-cache miss after 00031) was indistinguishable from a transient one. Every
        // user of an affected firm would see the red line on every case while /api/log/client-error
        // recorded ZERO events. /api/health does not cover it either: it reads with the service client,
        // which bypasses both the `authenticated` grants and RLS.
        .catch((err) => {
          reportClientError("court_rules", "load", err as { code?: string; message?: string });
          return { ok: false as const, rows: [] as CaseDeadlineRow[], truncated: false };
        }),
    [supabase, id]
  );

  // Split into fetch (reads, writes no state) and apply (writes state, reads nothing) so the mount effect's
  // body performs no state update at all. React 19's react-hooks/set-state-in-effect flags ANY call in an
  // effect body to a function that writes state, and the rule is not flow-sensitive — this is the §5 pattern
  // and the only thing that actually satisfies it. The imperative `load` below composes the same two halves.
  const fetchCase = useCallback(async () => {
      const { data: c, error: cErr } = await supabase
        .from("cases")
        .select(
          "id, file_number, subject, status, filing_date, financial_claim, contract_no, case_type_id, court_id, case_type:case_type_id(name_en,name_ar), court:court_id(name_en,name_ar)"
        )
        .eq("id", id)
        .single();
      if (cErr) throw cErr;

      const [{ data: parties }, { data: team }, { data: hearingData }, { data: docData }, { data: taskData }, { data: invData }, clientList, deadlineResult] =
        await Promise.all([
          supabase.from("case_parties").select("party_type, party_id").eq("case_id", id),
          supabase.from("case_teams").select("role, profiles:user_id(full_name_en,full_name_ar)").eq("case_id", id),
          supabase.from("hearings").select("id, hearing_date, hall, decision").eq("case_id", id).order("hearing_date", { ascending: false }),
          supabase.from("documents").select("id, name, file_type, created_at").eq("case_id", id).order("created_at", { ascending: false }),
          supabase.from("tasks").select("id, subject, status, due_date").eq("case_id", id).order("due_date", { ascending: true }),
          supabase.from("invoices").select("id, invoice_number, amount, status").eq("case_id", id).order("created_at", { ascending: false }),
          getClients(supabase),
          // The shared read above — never a second copy of it here, so the page load and the tab's Retry
          // cannot come to disagree about what a truncated or failed deadlines read looks like.
          fetchDeadlines(),
        ]);

      const clientById = new Map(clientList.map((cl) => [cl.id, cl]));
      const clientParty = (parties ?? []).find((p) => p.party_type === "client");
      const opponentParty = (parties ?? []).find((p) => p.party_type === "opponent");
      let opponentName = "";
      if (opponentParty) {
        const { data: opp } = await supabase.from("opponents").select("name_en, name_ar").eq("id", opponentParty.party_id).single();
        opponentName = opp ? localizedName(opp, locale) : "";
      }
      const clientRow = clientParty ? clientById.get(clientParty.party_id) : null;

      const ct = Array.isArray(c.case_type) ? c.case_type[0] : c.case_type;
      const court = Array.isArray(c.court) ? c.court[0] : c.court;

      const detail: CaseDetail = {
        id: c.id,
        file_number: c.file_number,
        subject: c.subject,
        status: c.status,
        filing_date: c.filing_date,
        financial_claim: c.financial_claim,
        contract_no: c.contract_no,
        case_type_id: c.case_type_id,
        court_id: c.court_id,
        caseTypeName: localizedName(ct, locale),
        courtName: localizedName(court, locale),
        clientName: clientRow ? localizedName(clientRow, locale) : "",
        clientId: clientParty?.party_id ?? null,
        opponentName,
        team: (team ?? []).map((tm) => {
          const prof = Array.isArray(tm.profiles) ? tm.profiles[0] : tm.profiles;
          return {
            role: tm.role,
            name: prof ? (locale === "ar" ? prof.full_name_ar || prof.full_name_en : prof.full_name_en) : "",
          };
        }),
      };

      return {
        detail,
        clientList,
        hearings: hearingData ?? [],
        docs: docData ?? [],
        tasks: taskData ?? [],
        invoices: invData ?? [],
        deadlines: deadlineResult.rows,
        deadlinesFailed: !deadlineResult.ok,
        deadlinesTruncated: deadlineResult.truncated,
      };
  }, [supabase, id, locale, fetchDeadlines]);

  const applyCase = useCallback((d: Awaited<ReturnType<typeof fetchCase>>) => {
    setCaseData(d.detail);
    setClients(d.clientList);
    setHearings(d.hearings);
    setDocs(d.docs);
    setTasks(d.tasks);
    setInvoices(d.invoices);
    setDeadlines(d.deadlines);
    setDeadlinesFailed(d.deadlinesFailed);
    setDeadlinesTruncated(d.deadlinesTruncated);
    // Cleared on SUCCESS rather than in a prologue: the mount path has no prologue, so without this a failed
    // first load would keep its message over a case that has since loaded fine.
    setError(null);
    setLoading(false);
  }, []);

  const applyLoadError = useCallback((e: unknown) => {
    setError(e instanceof Error ? e.message : "Failed to load case");
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchCase()
      .then((d) => {
        if (!cancelled) applyCase(d);
      })
      .catch((e) => {
        if (!cancelled) applyLoadError(e);
      });
    getLookups(supabase).then(({ caseTypes, courts }) => {
      if (cancelled) return;
      setCaseTypes(caseTypes);
      setCourts(courts);
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [fetchCase, applyCase, applyLoadError, supabase]);

  /** Imperative reload — the post-save refresh. Keeps its spinner prologue because it is not called from an
   *  effect body. */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      applyCase(await fetchCase());
    } catch (e) {
      applyLoadError(e);
    }
  }, [fetchCase, applyCase, applyLoadError]);

  /**
   * Re-read the DEADLINES ONLY — what the tab's own Retry button does.
   *
   * It used to call `load()`, and `load()` opens with `setLoading(true)`, which trips the page-level
   * `if (loading) return <spinner/>` further down. That unmounts everything below it, tabs included, and the
   * tabs were uncontrolled — `<Tabs defaultValue="overview">` has no memory of which one was open, so it
   * came back on Overview. Pressing Retry on Deadlines therefore threw the lawyer off the tab they were
   * retrying, said nothing about why, and left them to navigate back before they could try again: a loop
   * with no exit, on the surface where an unreadable filing window is the most expensive thing this page can
   * show. The other caller of `load()`, the edit dialog's save, drops the reader on Overview the same way —
   * it just looks like the price of saving rather than a bug, which is why only the button exposed it.
   *
   * BOTH paths are now closed, and at the two different points they need. This one does not tear the page
   * down at all: nothing here touches `loading`, so the panel refreshes in place and the button reports its
   * own progress. The save path still reloads the whole case, because it has to, so the open tab moved into
   * page state (`tab` below) where a spinner cannot reach it.
   */
  const reloadDeadlines = useCallback(async () => {
    if (deadlinesReloading) return;
    setDeadlinesReloading(true);
    // The write-side message is cleared too. It shares this panel, and "could not remove the deadline"
    // hanging above a list that has just been re-read describes a list that no longer exists.
    setDeadlineError(null);
    const r = await fetchDeadlines();
    setDeadlines(r.rows);
    setDeadlinesFailed(!r.ok);
    setDeadlinesTruncated(r.truncated);
    setDeadlinesReloading(false);
  }, [fetchDeadlines, deadlinesReloading]);

  /**
   * Remove a deadline from this case.
   *
   * Exists because the click-through found that "Add to case" had no counterpart: a deadline attached with
   * the wrong event date could never be taken off a live matter through the product. A create with no
   * delete is a dead end, and the row is a date a lawyer works to.
   */
  const requestDeadlineDelete = useCallback(
    (d: CaseDeadlineRow) => {
      setConfirm({
        title: tCourtRules("deleteDeadlineTitle"),
        body: tCourtRules("deleteDeadlineBody"),
        confirmLabel: tCommon("delete"),
        onConfirm: async () => {
          setConfirm(null);
          setDeadlineError(null);
          const { error: delErr } = await supabase.from("case_deadlines").delete().eq("id", d.id);
          if (delErr) {
            // Through the shared mapper, not a hardcoded string. "Could not remove the deadline. Try again."
            // is retry-worded, and the faults this write actually hits are not retryable: 42501 is a missing
            // GRANT on `case_deadlines` or an RLS denial, and PGRST205 is the table missing from the schema
            // cache before 00031. Both are permanent for this user, so the honest copy names an
            // administrator — which is exactly what the same code one screen away on /court-rules already
            // says. The 09ec3d8 consolidation existed to make there be one error table for the feature; this
            // call site and the toggle below were simply outside the diff it touched, which is how a rule
            // with one implementation and several call sites only holds where somebody remembered it.
            //
            // `errorDeleteDeadline` stays as the FALLBACK, so an unrecognized code still reads as this
            // action failing rather than as a generic save.
            setDeadlineError(friendlyRuleError(delErr, tCourtRules, "errorDeleteDeadline"));
            reportClientError("court_rules", "delete_deadline", delErr);
            return;
          }
          setDeadlines((prev) => prev.filter((r) => r.id !== d.id));
          announce(tCourtRules("announceDeadlineDeleted"));
        },
      });
    },
    [supabase, tCourtRules, tCommon, announce]
  );

  /**
   * Mark a deadline done, or put it back to pending.
   *
   * `case_deadlines.status` is CHECK-constrained to pending/done/cancelled, but the product only ever wrote
   * the literal 'pending' and there was no `.update(` on the table anywhere — so a deadline the lawyer had
   * actually MET went on counting down and then sat red and overdue on the matter permanently. The only
   * available action was Delete, which destroys the record that the obligation existed and was satisfied:
   * the opposite of what a completed filing should leave behind.
   *
   * Reversible on purpose. Marking something done by mistake must not be a one-way door when the only other
   * way back is deletion.
   */
  const toggleDeadlineDone = useCallback(
    async (d: CaseDeadlineRow) => {
      const next = d.status === "done" ? "pending" : "done";
      setDeadlineError(null);
      const { error: upErr } = await supabase
        .from("case_deadlines")
        .update({ status: next })
        .eq("id", d.id);
      if (upErr) {
        // Same shared mapper as the delete above and as every write on /court-rules. Telling a lawyer to
        // try again is the worst possible advice on this particular action: the deadline they have already
        // met stays red and overdue on the matter for as long as they keep believing the next click will
        // work. `errorSave` remains the fallback for a code the table does not recognize.
        setDeadlineError(friendlyRuleError(upErr, tCourtRules));
        reportClientError("court_rules", "update_deadline", upErr);
        return;
      }
      setDeadlines((prev) => prev.map((r) => (r.id === d.id ? { ...r, status: next } : r)));
      announce(
        next === "done"
          ? tCourtRules("announceDeadlineDone")
          : tCourtRules("announceDeadlineReopened")
      );
    },
    [supabase, tCourtRules, announce]
  );

  const openEdit = () => {
    if (caseData) {
      setEditForm({ ...caseData });
      setEditing(true);
    }
  };

  const handleSave = async () => {
    if (!editForm) return;
    setSaving(true);
    const { error: upErr } = await supabase
      .from("cases")
      .update({
        file_number: editForm.file_number,
        subject: editForm.subject,
        case_type_id: editForm.case_type_id,
        court_id: editForm.court_id,
        status: editForm.status,
        filing_date: editForm.filing_date || null,
        financial_claim: editForm.financial_claim,
        contract_no: editForm.contract_no || null,
      })
      .eq("id", editForm.id);

    if (upErr) {
      setError(upErr.message);
      setSaving(false);
      return;
    }
    // Update the client link via case_parties when it changed (including being cleared):
    // always remove the existing client party, then re-insert only if a client is selected.
    if ((editForm.clientId || null) !== (caseData?.clientId || null)) {
      const { error: delErr } = await supabase
        .from("case_parties")
        .delete()
        .eq("case_id", editForm.id)
        .eq("party_type", "client");
      if (delErr) {
        setError(delErr.message);
        setSaving(false);
        return;
      }
      if (editForm.clientId) {
        const { error: insErr } = await supabase
          .from("case_parties")
          .insert({ case_id: editForm.id, party_type: "client", party_id: editForm.clientId });
        if (insErr) {
          setError(insErr.message);
          setSaving(false);
          return;
        }
      }
    }
    setSaving(false);
    setEditing(false);
    await load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-gray-400">
        <Loader2 className="w-5 h-5 animate-spin me-2" /> {tCommon("loading")}
      </div>
    );
  }

  if (error || !caseData) {
    return (
      <div className="text-center py-24">
        <p className="text-red-600 text-sm mb-3">{error ?? "Case not found"}</p>
        <Button variant="outline" asChild>
          <Link href={`/${locale}/cases`}>{t("title")}</Link>
        </Button>
      </div>
    );
  }

  // Base UI <SelectValue> needs an items map (value -> label) to show labels for id values.
  const caseTypeItems = Object.fromEntries(caseTypes.map((c) => [c.id, localizedName(c, locale)]));
  const courtItems = Object.fromEntries(courts.map((c) => [c.id, localizedName(c, locale)]));
  const clientItems = Object.fromEntries(clients.map((c) => [c.id, localizedName(c, locale)]));
  const statusItems = Object.fromEntries(statusOptions.map((s) => [s, statusLabel(s)]));

  return (
    <div className="space-y-6">
      {/* Persistent live region — outside every conditional branch so it cannot unmount mid-announcement. */}
      <div className="sr-only" role="status" aria-live="polite">{announcement}</div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" asChild>
            <Link href={`/${locale}/cases`}>
              {locale === "ar" ? (
                <>{t("title")}<ArrowRight className="w-4 h-4 ms-2" /></>
              ) : (
                <><ArrowLeft className="w-4 h-4 me-2" />{t("title")}</>
              )}
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{caseData.subject}</h1>
            <p className="text-gray-500">{caseData.file_number}</p>
          </div>
        </div>
        <div className="flex gap-2 items-center">
          <Badge className={statusColors[caseData.status] || "bg-gray-100"}>
            {statusLabel(caseData.status)}
          </Badge>
          <Button variant="outline" size="sm" onClick={openEdit}>
            <Edit className="w-4 h-4 me-2" />
            {t("editCase")}
          </Button>
        </div>
      </div>

      {/* Controlled: the value lives in page state so a reload cannot move the reader. `?? "overview"` because
          Base UI's value is nullable — an automatic fallback with no eligible tab would otherwise leave the
          page with no panel showing at all. */}
      <Tabs value={tab} onValueChange={(v) => setTab((v as string) ?? "overview")}>
        <TabsList>
          <TabsTrigger value="overview">{t("overview")}</TabsTrigger>
          <TabsTrigger value="hearings"><Calendar className="w-4 h-4 me-1" />{t("hearings")}</TabsTrigger>
          <TabsTrigger value="documents"><FileText className="w-4 h-4 me-1" />{t("documents")}</TabsTrigger>
          <TabsTrigger value="deadlines"><Gavel className="w-4 h-4 me-1" />{t("deadlines")}</TabsTrigger>
          <TabsTrigger value="tasks"><Clock className="w-4 h-4 me-1" />{t("tasks")}</TabsTrigger>
          <TabsTrigger value="financials"><DollarSign className="w-4 h-4 me-1" />{t("financials")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle className="text-base">{t("caseDetails")}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <InfoRow label={t("fileNumber")} value={caseData.file_number} />
                <InfoRow label={t("caseType")} value={caseData.caseTypeName || "—"} />
                <InfoRow label={t("court")} value={caseData.courtName || "—"} />
                <InfoRow label={t("filingDate")} value={caseData.filing_date || "—"} />
                <InfoRow label={t("contractNo")} value={caseData.contract_no || "—"} />
                <InfoRow
                  label={t("financialClaim")}
                  value={caseData.financial_claim != null ? `AED ${caseData.financial_claim.toLocaleString()}` : "—"}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">{t("parties")}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <InfoRow label={t("client")} value={caseData.clientName || "—"} />
                <InfoRow label={t("opponent")} value={caseData.opponentName || "—"} />
                {caseData.team.length > 0 && <Separator className="my-3" />}
                {caseData.team.map((tm, i) => (
                  <InfoRow key={i} label={t.has(tm.role) ? t(tm.role) : tm.role} value={tm.name || "—"} />
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="hearings" className="mt-6">
          <Card><CardContent className="p-6">
            {hearings.length === 0 ? (
              <p className="text-gray-400 text-center py-8 text-sm">{t("noHearings")}</p>
            ) : (
              <div className="space-y-2">
                {hearings.map((h) => (
                  <div key={h.id} className="flex items-center justify-between border-b pb-2 text-sm">
                    <span>{h.hearing_date}{h.hall ? ` · ${h.hall}` : ""}</span>
                    <span className="text-gray-500">{h.decision || "—"}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="documents" className="mt-6">
          <Card><CardContent className="p-6">
            {docs.length === 0 ? (
              <p className="text-gray-400 text-center py-8 text-sm">{t("noDocuments")}</p>
            ) : (
              <div className="space-y-2">
                {docs.map((d) => (
                  <div key={d.id} className="flex items-center justify-between border-b pb-2 text-sm">
                    <span className="flex items-center gap-2"><FileText className="w-4 h-4 text-gray-400" />{d.name}</span>
                    <Badge variant="outline" className="text-xs uppercase">{d.file_type}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        {/* Procedural deadlines attached from /court-rules. This tab is what makes that button real: a
            case_deadlines row that no screen renders is a write that reports success and shows the lawyer
            nothing — the reason §9 refused to create a task without a linked case. */}
        <TabsContent value="deadlines" className="mt-6">
          <Card><CardContent className="p-6">
            {deadlinesFailed ? (
              /* A failed read must never render as "none" — presenting a missing filing window as an empty
                 one is the most expensive wrong output this page can produce.

                 The copy is deadline-specific and offers a retry. It used to render the generic
                 `common.loadError`, whose text is "Failed to load form data" (AR: "تعذر تحميل بيانات
                 النموذج") — a string written for /cases/new's dropdown fetch. A tab listing filing windows
                 telling the lawyer that a FORM failed is a message about the wrong thing entirely, on the
                 one surface where being unclear costs the most. */
              <div className="text-center py-8 space-y-3">
                <p className="text-red-600 dark:text-red-400 text-sm" role="alert">
                  {tCourtRules("errorDeadlinesUnavailable")}
                </p>
                {/* `reloadDeadlines`, NOT `load` — re-reading this tab must not tear the page down and
                    bounce the user onto Overview. See the comment on reloadDeadlines. */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void reloadDeadlines()}
                  disabled={deadlinesReloading}
                >
                  {deadlinesReloading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin me-2" aria-hidden="true" />
                      {tCommon("loading")}
                    </>
                  ) : (
                    tCommon("retry")
                  )}
                </Button>
              </div>
            ) : deadlines.length === 0 ? (
              <p className="text-gray-500 text-center py-8 text-sm">{t("noDeadlines")}</p>
            ) : (
              <div className="space-y-2">
                {deadlineError && (
                  <p className="text-sm text-red-600 dark:text-red-400" role="alert">{deadlineError}</p>
                )}
                {deadlinesTruncated && (
                  /* The notice the sibling lists on /court-rules already carry. Without it a matter past the
                     cap renders a complete-LOOKING list that is missing its furthest-out obligations. */
                  <p className="text-xs text-amber-800 dark:text-amber-300">
                    {tCourtRules("caseDeadlinesTruncated", { limit: CASE_DEADLINES_FETCH_LIMIT })}
                  </p>
                )}
                {deadlines.map((d) => {
                  const remaining = daysUntil(d.due_date);
                  // A met obligation is not an urgent one. The badge was derived from the date ALONE and
                  // ignored `status` entirely, so a filing made inside the window still went red and stayed
                  // there. Status wins where it is set; urgency describes what is still outstanding.
                  const done = d.status === "done";
                  const urgency = urgencyOf(remaining);
                  return (
                    <div key={d.id} className="flex items-start justify-between gap-3 border-b pb-2 text-sm">
                      <div className="min-w-0">
                        {/* BIDI on these TWO strings, because these two are source content. The stored title
                            is in whichever language the person who attached it was working in, and the
                            citation is always Latin-script English — so on /ar the citation is guaranteed to
                            be the wrong way round, and on /en any Arabic-attached deadline is. Rendering them
                            bare let the page's own direction win over the text's, which puts trailing
                            punctuation and bracketed article numbers at the wrong end and keeps a screen
                            reader on the page-locale voice (WCAG 3.1.2). /court-rules routes these same two
                            strings through BidiText. */}
                        <BidiText className="font-medium text-foreground" text={d.title} />
                        {d.source && <BidiText className="text-xs text-gray-500" text={d.source} />}
                        {d.description && (
                          /* And NOT on the description, which is the other kind of string. `contentDir`
                             warns about this case in its own docstring: it decides by script majority, so it
                             is for content whose language is not pinned to the interface, never for
                             "page-language commentary that quotes a long foreign passage". That is precisely
                             what this is. /court-rules builds it from `deadlineDescription` plus the caveat
                             sentences — written in the UI language of whoever attached the deadline — and
                             interpolates `rule.titleEn` into the middle of it, an English rule title one to
                             three lines long.

                             The interpolated title outweighs the sentence carrying it: for the first ten
                             built-in rules an Arabic description came out ltr/en on /ar in ten cases out of
                             ten (~26 Arabic letters against 97-162 Latin). A screen reader then reads an
                             Arabic sentence with the English voice, and its clauses sit at the wrong ends of
                             the line. Worse, the verdict is not even stable: append the longest caveat and
                             the Arabic count passes the Latin one, so the SAME sentence flips direction
                             depending on whether the calculation happened to raise a caveat. Commentary
                             inherits the page it was written for, so let it.

                             What is left is the deferral already recorded in docs/court-rules.md for the
                             title: `case_deadlines` stores one language and not two, so a description added
                             on /en still reads as English text on /ar. That is a LANGUAGE mismatch, which
                             only a column-adding migration fixes and which the doc has weighed, and it is
                             the rarer case — the common one is a firm working in Arabic reading its own
                             Arabic, which is the case that is wrong today. */
                          <p className="text-xs text-amber-800 dark:text-amber-300">{d.description}</p>
                        )}
                      </div>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="text-gray-500">{formatIsoDay(d.due_date, locale)}</span>
                        <Badge
                          variant="outline"
                          className={`text-xs ${
                            done
                              ? "text-green-900 bg-green-50 border-green-300 dark:text-green-200 dark:bg-green-950/50 dark:border-green-900"
                              : urgencyClasses(urgency)
                          }`}
                        >
                          {done
                            ? tCourtRules("deadlineDone")
                            : remaining === null
                              ? tCourtRules("urgency.unknown")
                              : tCourtRules(`urgency.${urgency}`, { days: Math.abs(remaining) })}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7"
                          onClick={() => void toggleDeadlineDone(d)}
                          aria-label={`${done ? tCourtRules("markPending") : tCourtRules("markDone")}: ${d.title}`}
                          title={done ? tCourtRules("markPending") : tCourtRules("markDone")}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-red-700 dark:text-red-300"
                          onClick={() => requestDeadlineDelete(d)}
                          aria-label={`${tCommon("delete")}: ${d.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="tasks" className="mt-6">
          <Card><CardContent className="p-6">
            {tasks.length === 0 ? (
              <p className="text-gray-400 text-center py-8 text-sm">{t("noTasks")}</p>
            ) : (
              <div className="space-y-2">
                {tasks.map((tk) => (
                  <div key={tk.id} className="flex items-center justify-between border-b pb-2 text-sm">
                    <span>{tk.subject}</span>
                    <span className="flex items-center gap-2 text-gray-500">
                      {tk.due_date || "—"}<Badge variant="outline" className="text-xs">{tk.status}</Badge>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="financials" className="mt-6">
          <Card><CardContent className="p-6">
            {invoices.length === 0 ? (
              <p className="text-gray-400 text-center py-8 text-sm">{t("noInvoices")}</p>
            ) : (
              <div className="space-y-2">
                {invoices.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between border-b pb-2 text-sm">
                    <span>{inv.invoice_number}</span>
                    <span className="flex items-center gap-2">
                      AED {inv.amount.toLocaleString()}<Badge variant="outline" className="text-xs">{inv.status}</Badge>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent></Card>
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <Dialog open={editing} onOpenChange={(open) => !open && setEditing(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{t("editCase")}</DialogTitle></DialogHeader>
          {editForm && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("fileNumber")}</Label>
                  <Input value={editForm.file_number} onChange={(e) => setEditForm({ ...editForm, file_number: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("caseStatus")}</Label>
                  <Select items={statusItems} value={editForm.status} onValueChange={(v) => setEditForm({ ...editForm, status: v ?? "" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((s) => <SelectItem key={s} value={s}>{statusLabel(s)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t("subject")}</Label>
                <Input value={editForm.subject} onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("caseType")}</Label>
                  <Select items={caseTypeItems} value={editForm.case_type_id ?? ""} onValueChange={(v) => setEditForm({ ...editForm, case_type_id: v ?? null })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {caseTypes.map((ct) => <SelectItem key={ct.id} value={ct.id}>{localizedName(ct, locale)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("court")}</Label>
                  <Select items={courtItems} value={editForm.court_id ?? ""} onValueChange={(v) => setEditForm({ ...editForm, court_id: v ?? null })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {courts.map((c) => <SelectItem key={c.id} value={c.id}>{localizedName(c, locale)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("client")}</Label>
                  <Select items={clientItems} value={editForm.clientId ?? ""} onValueChange={(v) => setEditForm({ ...editForm, clientId: v ?? null })}>
                    <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                    <SelectContent>
                      {clients.map((c) => <SelectItem key={c.id} value={c.id}>{localizedName(c, locale)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("filingDate")}</Label>
                  <Input type="date" value={editForm.filing_date ?? ""} onChange={(e) => setEditForm({ ...editForm, filing_date: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("financialClaim")} (AED)</Label>
                  <Input type="number" value={editForm.financial_claim ?? ""} onChange={(e) => setEditForm({ ...editForm, financial_claim: e.target.value ? Number(e.target.value) : null })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("contractNo")}</Label>
                  <Input value={editForm.contract_no ?? ""} onChange={(e) => setEditForm({ ...editForm, contract_no: e.target.value })} />
                </div>
              </div>
              <DialogFooter className="gap-3 sm:gap-3">
                <Button className="flex-1 bg-[#000000] hover:bg-[#111111]" disabled={saving} onClick={handleSave}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : tCommon("save")}
                </Button>
                <Button variant="outline" onClick={() => setEditing(false)}>{tCommon("cancel")}</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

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

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-gray-500 capitalize">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}
