"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Edit, FileText, Calendar, DollarSign, Clock, Loader2, Gavel, Trash2, CheckCircle2, ExternalLink, AlertTriangle, Info } from "lucide-react";
import { ConfirmDialog, type ConfirmRequest } from "@/components/shared/confirm-dialog";
import { useAnnouncer } from "@/lib/ui/announcer";
import { reportClientError } from "@/lib/ui/report-error";
import { createClient } from "@/lib/supabase/client";
import {
  getLookups,
  getClients,
  getCaseDeadlines,
  localizedName,
  localizedProfileName,
  type CaseDeadlineListRow,
  type LookupOption,
} from "@/lib/supabase/queries";
import {
  CASE_DEADLINES_FETCH_LIMIT,
  DEADLINE_SOURCE_FEATURE,
  canonicalDeadlineIdentity,
  daysUntil,
  deadlineIdentityOfSourceKey,
  deadlineSourceKey,
  friendlyRuleError,
  isSafeSourceUrl,
  // The two localizers live in `@/lib/court-rules` beside `localizedRuleTitle` rather than here, because
  // this tab is not the only reader of a durable bilingual pair — /court-rules' `CalcRow` has rendered
  // `rule_title`/`rule_title_ar` with the same fallback since 00031, and a second hand-rolled ternary is how
  // the two surfaces come to disagree about what an Arabic reader sees. One rule, one implementation.
  localizedDeadlineDescription,
  localizedDeadlineTitle,
  deadlineTitleIsFallback,
  urgencyClasses,
  urgencyOf,
} from "@/lib/court-rules";
import { friendlyDbError } from "@/lib/db-error";
import { formatIsoDay, formatTimestamp } from "@/lib/format-date";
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

/**
 * A failed load, kept as the SHAPE the error mapper reads rather than as the sentence it produced.
 *
 * The page used to store `e.message` — the English text Postgres or PostgREST attached to the fault — and
 * render it as the entire failure screen. On /ar that drops `column "x" does not exist` or
 * `JSON object requested, multiple (or no) rows returned` into an RTL panel, untranslated, beside no action
 * at all; and the sentence changes with any database tweak, so nothing can be keyed off it either. The CODE
 * is the contract (`src/lib/db-error.ts` says so at length), so the code is what is kept, and the message
 * survives only as `friendlyDbError`'s last resort.
 */
type DbFault = { code?: string | null; message?: string };

/** Narrow an unknown thrown value to the two fields the mapper needs, inventing nothing.
 *
 *  `catch` receives `unknown`: a PostgrestError, a plain `Error` from `fetch` when the network is down, or in
 *  principle anything at all. Reading `code` off a non-Postgres error would be a category mistake, so it is
 *  taken only when it is actually a string — which leaves `null`, i.e. "no code", i.e. the generic fallback,
 *  which is the honest answer for a fault that never reached the database. */
function asDbFault(e: unknown): DbFault {
  if (e && typeof e === "object") {
    const o = e as { code?: unknown; message?: unknown };
    return {
      code: typeof o.code === "string" ? o.code : null,
      message: typeof o.message === "string" ? o.message : undefined,
    };
  }
  return { code: null };
}

/**
 * WHICH ROWS ON THIS MATTER MIGHT BE TWO COPIES OF ONE OBLIGATION — the ids to warn on.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * WHY THE TAB HAS TO ASK AT ALL
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * `case_deadlines.source_key` has had THREE shapes across this branch (see `deadlineIdentity`), and the
 * 00031 D unique index dedupes on the stored string — so it cannot refuse a second copy of one obligation
 * written under an older shape. The attach dialog looks for those on the way in and adopts the ones whose key
 * records a forum, but two cases survive it on purpose: a bare `provision/<localId>@<date>` row can never be
 * attributed to a court calendar and so must never be adopted, and two adoptable rows on one matter cannot be
 * merged without a human choosing which stored legal deadline dies. Both are then permanent, and the dialog's
 * sentence is read once by the person attaching. THIS is the surface a colleague meets weeks later, and the
 * only one with a Delete button — which is the whole argument for the warning being here as well as there: a
 * duplicate a reader cannot attribute is not meaningfully more visible than a silent overwrite.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * TWO PARTITIONS, ONE SENTENCE — AND THE SPLIT IS STILL LOAD-BEARING
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * CERTAIN: two rows whose identities canonicalise to the SAME non-null value on the same event date. The
 * provision, the event date and the court calendar are all pinned, so these are one obligation stored twice.
 * `dubai/ps2@D` beside `federal/ps2@D`, or either beside today's `provision/ps2#onshore5@D`.
 *
 * POSSIBLE: a row in the bare `provision/<localId>@<date>` shape — which canonicalises to NULL because the
 * forum is exactly the fact it omits — sharing a provision and an event date with any other row.
 *
 * BOTH RENDER `deadlineMaybeSuperseded`, and that is a decision rather than an economy. What a reader can DO
 * is identical in the two cases (compare the two dates, delete the one that no longer applies), and even in
 * the certain partition WHICH of the pair is superseded is unknowable from the rows alone — "certain" means
 * they are one obligation, not that one of them is stale. So the hedged sentence is true of both, and a
 * second, stronger sentence would be a distinction the reader could not act on differently.
 *
 * THE SPLIT STILL DECIDES WHICH ROWS ARE FLAGGED, which is why it is computed rather than collapsed.
 * Grouping on the provision ALONE would flag `dubai/ps2@D` beside `sharjah/ps2@D` — and those two are not
 * duplicates at all: Sharjah's four-day week genuinely computes a different date from the same provision and
 * the same event, on 52 or 53 of the 365 event dates in a year. Telling a lawyer to delete one of THOSE is
 * telling them to delete a filing window that applies. So a possible-duplicate group must be anchored by a
 * row whose forum is actually unknown; the certain partition is what lets the rest be paired without it.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * WHAT THIS DELIBERATELY DOES NOT CLAIM
 * ─────────────────────────────────────────────────────────────────────────────────────────────────────
 * Rows another feature wrote, rows with no `source_key` (written before 00031, or read at the `legacy` rung
 * of `getCaseDeadlines`), and keys this module cannot parse are all SKIPPED rather than guessed at. Nothing is
 * ever inferred from key TEXT: `canonicalDeadlineIdentity` resolves against maps generated forward out of the
 * catalogue, for the reason `expandOnshore` gives.
 *
 * ⚠️ AND IT IS INCOMPLETE IN ONE DIRECTION BY CONSTRUCTION. It sees only the rows in hand, so on a matter past
 * `CASE_DEADLINES_FETCH_LIMIT` a pair split across the cap is not flagged. That is the safe direction — it
 * under-warns rather than accusing a row of duplicating something the reader cannot see — and the truncation
 * notice already sits above this list saying the list is not all of them.
 *
 * The "@" between an identity and an event date is built by `deadlineSourceKey`, never typed here: it is the
 * one function that owns that join, and the module-private `SOURCE_KEY_SEPARATOR` beside it exists so that no
 * second reader restates the separator as a literal.
 */
function supersededDeadlineIds(rows: readonly CaseDeadlineListRow[]): Set<string> {
  const resolved: {
    id: string;
    canonical: string | null;
    provision: string | null;
    eventDate: string;
  }[] = [];
  for (const row of rows) {
    // Confined to rows THIS feature wrote. A deadline typed in by hand, or one written by §9's
    // email-to-case, carries a key this vocabulary has no business interpreting.
    if (row.source_feature !== DEADLINE_SOURCE_FEATURE) continue;
    const parsed = deadlineIdentityOfSourceKey(row.source_key);
    if (!parsed) continue;
    const { canonical, provision } = canonicalDeadlineIdentity(parsed.identity);
    resolved.push({ id: row.id, canonical, provision, eventDate: parsed.eventDate });
  }

  /** Ids sharing a group key. One helper for both passes so the two cannot come to bucket differently. */
  const bucket = (keyOf: (r: (typeof resolved)[number]) => string | null) => {
    const groups = new Map<string, string[]>();
    for (const r of resolved) {
      const key = keyOf(r);
      if (key === null) continue;
      const existing = groups.get(key);
      if (existing) existing.push(r.id);
      else groups.set(key, [r.id]);
    }
    return groups;
  };

  const flagged = new Set<string>();

  // CERTAIN — same canonical identity, same event date.
  for (const ids of bucket((r) => (r.canonical === null ? null : deadlineSourceKey(r.canonical, r.eventDate))).values()) {
    if (ids.length > 1) for (const id of ids) flagged.add(id);
  }

  // POSSIBLE — a row whose forum was never recorded, sitting on a matter that also carries a KNOWN-forum row
  // for the same provision and event date. The bare row may be either forum's answer, so it may duplicate
  // one of them — that is what gets said.
  //
  // ⚠️ ONLY THE BARE ROW IS FLAGGED, AND THAT IS THE WHOLE CORRECTION. This used to flag every row in the
  // group. A legitimate Dubai + Sharjah pair — different court calendars, so genuinely different answers to
  // different obligations, which this function's own contract says must NEVER be paired — was therefore
  // accused of being a duplicate the moment ANY bare row happened to share their provision and event date.
  // Two correct deadlines were told one of them was superseded, and the reader's only recourse was to delete
  // a stored legal deadline that was fine. Nothing is uncertain about the known-forum rows: their identity
  // is fully recorded. The uncertainty belongs entirely to the bare row, so the badge does too.
  const byProvision = bucket((r) => (r.provision === null ? null : deadlineSourceKey(r.provision, r.eventDate)));
  for (const r of resolved) {
    if (r.canonical !== null || r.provision === null) continue;
    const ids = byProvision.get(deadlineSourceKey(r.provision, r.eventDate)) ?? [];
    // `ids.length > 1` means at least one OTHER row shares this provision and date. Flag this row alone.
    if (ids.length > 1) flagged.add(r.id);
  }

  return flagged;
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
  /**
   * The copy for "this case could not be loaded" and "this case is not there".
   *
   * ⚠️ BORROWED NAMESPACE, deliberately and reluctantly. The `cases` namespace carries no error copy at all —
   * not a load failure, not a not-found, not the shared migration/permission/retry trio — and the message
   * files are not this change's to edit, so the alternatives were to invent keys (forbidden, and the EN/AR
   * parity gate is exact) or to keep rendering raw English database text on both locales. `caseSummaries`
   * already states both sentences about loading A CASE, in wording that is not specific to summarizing one
   * ("This case could not be found. It may have been deleted." / "Could not load the case data. Please try
   * again."), so this page says the same thing rather than a different thing.
   *
   * What the borrow does NOT get is the shared code table: this namespace defines no `errorMigrationRequired`
   * / `errorNotPermitted` / `errorRetry`, so `friendlyDbError`'s `t.has` guard drops those back to the generic
   * fallback and a permanent fault (42501, a missing migration) reads as "please try again". That is strictly
   * better than the untranslated `column … does not exist` it replaces and strictly worse than the feature's
   * own copy would be — it is called out in the result so the three keys can be added to `cases` and this
   * translator retired.
   */
  const tCaseLoad = useTranslations("caseSummaries");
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
  /** `CaseDeadlineListRow`, not `CaseDeadlineRow`: the read now also returns the 00036 provenance columns,
   *  the 00044 `title_ar`/`description_ar` pair and the resolved author. Every one of those fields is present
   *  on every row and null where the read had to degrade, so nothing below has to distinguish "column not
   *  selected" from "column empty" — which is what lets `localizedDeadlineTitle` be a plain fallback rather
   *  than a three-way test against a flag. */
  const [deadlines, setDeadlines] = useState<CaseDeadlineListRow[]>([]);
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
  /** A failed WRITE from the edit dialog. Left as a string, and left alone: it is not what L9 is about, and
   *  routing it through the load-failure copy below would tell a lawyer whose SAVE failed that the case could
   *  not be loaded — a sentence about the wrong operation, which is the exact class of mistake the Deadlines
   *  tab's own `common.loadError` note records. It keeps today's rendering until the `cases` namespace has
   *  save copy of its own. */
  const [error, setError] = useState<string | null>(null);
  /** A failed READ of the case itself, kept as the fault rather than as its English sentence. Separate from
   *  `error` above because the two need different copy and different actions: a load can be retried, and a
   *  PGRST116 means the case is not there at all, which no amount of retrying changes. */
  const [loadFault, setLoadFault] = useState<DbFault | null>(null);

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
          return { ok: false as const, rows: [] as CaseDeadlineListRow[], truncated: false };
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
    // first load would keep its message over a case that has since loaded fine. BOTH failure states are
    // cleared, because both of them render the same full-page branch and either one left behind would keep
    // that branch up over a case that is now in hand.
    setError(null);
    setLoadFault(null);
    setLoading(false);
  }, []);

  const applyLoadError = useCallback((e: unknown) => {
    setLoadFault(asDbFault(e));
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
    (d: CaseDeadlineListRow) => {
      setConfirm({
        title: tCourtRules("deleteDeadlineTitle"),
        body: tCourtRules("deleteDeadlineBody"),
        confirmLabel: tCommon("delete"),
        onConfirm: async () => {
          setConfirm(null);
          setDeadlineError(null);
          // `.select("id").single()` for the reason the attach dialog's repair path already gives: supabase-js
          // reports `{ error: null }` for a DELETE that matched NO ROW, so a deadline a colleague removed a
          // moment ago — or one whose case cascaded away under us — was announced as "Deadline removed from
          // the case" while nothing at all had been deleted. The announcement was true only by coincidence
          // (the row really is gone), which is why it survived: it LOOKED right. Asking for the row back turns
          // an empty match into PGRST116 and lets the two cases be told apart.
          const { error: delErr } = await supabase
            .from("case_deadlines")
            .delete()
            .eq("id", d.id)
            .select("id")
            .single();
          if (delErr) {
            // A colleague got there first. Not a fault, so no beacon: nothing is broken, the row is simply
            // gone, and reporting it as an error to /api/log/client-error would fill the log with ordinary
            // concurrent work. The local list drops the row all the same — this branch is the ONE place that
            // knows the row is not there, and leaving it on screen would invite the same click again, with
            // the same message, forever. (It also covers the case where the row is merely no longer VISIBLE
            // to this user: unreadable and deleted are the same fact from here, and both mean stop showing
            // it.)
            if (delErr.code === "PGRST116") {
              setDeadlines((prev) => prev.filter((r) => r.id !== d.id));
              setDeadlineError(tCourtRules("errorDeadlineGone"));
              return;
            }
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
    async (d: CaseDeadlineListRow) => {
      const next = d.status === "done" ? "pending" : "done";
      setDeadlineError(null);
      // `.select("id").single()`, same as the delete above and the attach dialog's repair write. An UPDATE
      // that matches no row is NOT an error to supabase-js, so ticking off a deadline a colleague had already
      // removed announced "Deadline marked done" and painted the badge green over a row that no longer
      // existed — a claim about the state of a live matter that no write backed. `status` is the only column
      // sent, and stays that way: 00038 stamps `updated_by` in a BEFORE UPDATE trigger, and 00036's header is
      // explicit that a completion toggle must not re-stamp provenance, because ticking work off says nothing
      // about where the date came from.
      const { error: upErr } = await supabase
        .from("case_deadlines")
        .update({ status: next })
        .eq("id", d.id)
        .select("id")
        .single();
      if (upErr) {
        // The same "a colleague got there first" arm as the delete, and it has to be here TOO rather than in
        // one of them: both buttons sit on the same row, either can be pressed against a deadline that is
        // already gone, and a rule enforced on one path is not enforced. No beacon, and the row leaves the
        // local list — a deadline that cannot be written cannot be ticked, so continuing to offer it is
        // offering an action that can only fail.
        if (upErr.code === "PGRST116") {
          setDeadlines((prev) => prev.filter((r) => r.id !== d.id));
          setDeadlineError(tCourtRules("errorDeadlineGone"));
          return;
        }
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

  /** Recomputed only when the row set changes, and it changes on every path that can alter it — the page
   *  load, the tab's own Retry, a delete, and a done/pending toggle all go through `setDeadlines`. Deleting
   *  one half of a pair must clear the warning off the other half, and that falls out of deriving this from
   *  the list rather than storing it beside it. */
  const supersededIds = useMemo(() => supersededDeadlineIds(deadlines), [deadlines]);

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

  if (loadFault || error || !caseData) {
    /**
     * THREE different things reach this branch, and they were all rendering the same sentence — whatever
     * English text the database happened to attach, or the hardcoded "Case not found" when there was none:
     *
     *  1. The case is NOT THERE. `.single()` on a case that does not exist (or that this firm's RLS policy
     *     hides) returns PGRST116, so a mistyped URL or a case a colleague deleted rendered
     *     `JSON object requested, multiple (or no) rows returned` — a sentence about a JSON cardinality,
     *     shown to a lawyer, in English, on both locales.
     *  2. The READ FAILED. A dropped connection, an expired session, a lost grant, a schema-cache miss. The
     *     page said so in raw database English and then offered exactly one action: go back to the list. So
     *     the only way to retry a transient fault was to navigate away and open the case again, which is a
     *     retry with extra steps and no indication that retrying is the thing to do.
     *  3. A SAVE failed, and `error` is still holding its message. Untouched here, for the reason on that
     *     state's declaration.
     *
     * `missing` folds (1) into "there is no case", and folds the no-fault-but-no-data case in with it: if the
     * load resolved and produced nothing, the honest reading is the same one, and it is the state the old
     * hardcoded string was written for.
     */
    const missing = loadFault ? loadFault.code === "PGRST116" : !error;
    return (
      <div className="text-center py-24 space-y-4">
        <p className="text-red-600 dark:text-red-400 text-sm" role="alert">
          {missing
            ? tCaseLoad("errorNotFound")
            : loadFault
              // No feature-specific mapper: this page has no codes of its own, so every code goes to the
              // shared table and everything unrecognized lands on the generic fallback. `() => null` states
              // that rather than leaving a reader to wonder which mapper was omitted by accident.
              ? friendlyDbError(loadFault, tCaseLoad, () => null, "errorLoadCase")
              : error}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {/* Retry is offered ONLY for a failed read. It is absent — not disabled — on a missing case,
              because there is nothing to retry: re-reading a case that is not there returns exactly the same
              answer, and a button that can only repeat itself reads as a fault in the app. It is absent for a
              failed save too, where "retry" would ambiguously mean the save.

              This one calls the PAGE-LEVEL `load()`, and that is not a regression of the fix on the Deadlines
              tab's Retry — it is the same rule applied to a different case. That button re-reads only its own
              panel because the page around it is intact and tearing it down threw the reader off the tab they
              were retrying. Here the page is the thing that failed: there is no tab, no case, and nothing
              below to preserve, so the whole load is what has to run again. `load()` sets `loading`, which
              hands the screen to the spinner branch above, so this button needs no busy state of its own — it
              is gone from the DOM before a second press is possible. */}
          {!missing && loadFault && (
            <Button variant="outline" onClick={() => void load()}>
              {tCommon("retry")}
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link href={`/${locale}/cases`}>{t("title")}</Link>
          </Button>
        </div>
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
          <Card><CardContent className="p-6 space-y-3">
            {/* HOISTED OUT of the list branch, where it used to live. The write-side message now has a branch
                it can outlive: both write paths below drop a row from the list when the database reports it
                is already gone, so removing the LAST deadline that way emptied the list, swapped the panel to
                "No deadlines yet", and took the explanation with it — leaving a lawyer who pressed Delete
                looking at an empty tab with no statement of what happened to the deadline they were looking
                at. Rendered above the branch, it survives whichever of the three the panel settles on. */}
            {deadlineError && (
              <p className="text-sm text-red-600 dark:text-red-400" role="alert">{deadlineError}</p>
            )}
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
                  // Resolved ONCE per row, above the four places that read them. The title is read by the
                  // visible line AND by two aria-labels, and the previous version of this list had all three
                  // reading `d.title` directly — so any fix applied to the visible string only would have
                  // left a screen-reader user hearing the other language. Naming them here makes that
                  // impossible to get half-right.
                  //
                  // Both are pure reads of the STORED row. Nothing here resolves the rule again, so the
                  // rendered text cannot diverge from the durable copy: what a lawyer sees is what the
                  // record says. (That is the same reason the due date beside it is not recomputed —
                  // `docs/court-rules.md` records why render-time resolution was rejected.)
                  const deadlineTitle = localizedDeadlineTitle(d, locale);
                  const deadlineDescription = localizedDeadlineDescription(d, locale);
                  return (
                    <div key={d.id} className="flex items-start justify-between gap-3 border-b pb-2 text-sm">
                      <div className="min-w-0">
                        {/* BIDI on these TWO strings, because these two are source content. The citation is
                            always Latin-script English, so on /ar it is guaranteed to be the wrong way round
                            without it. Rendering them bare let the page's own direction win over the text's,
                            which puts trailing punctuation and bracketed article numbers at the wrong end and
                            keeps a screen reader on the page-locale voice (WCAG 3.1.2). /court-rules routes
                            these same two strings through BidiText.

                            STILL BidiText on the title although 00044 now stores both languages, because
                            `localizedDeadlineTitle` can only ever return what some earlier write PUT on the
                            row, and two kinds of row still hand back the other language: one attached before
                            00044 (whose single `title` holds the attacher's language), and a firm rule whose
                            `title_ar` the firm left empty. An /ar reader meets English on both, and the
                            direction has to follow the string rather than the page.

                            The first of those is now REPAIRABLE — the attach handler rewrites a `title` that
                            byte-equals the rule's own Arabic once 00044's columns exist to move it into — but
                            repairable is not repaired: the fix runs when somebody re-attaches that rule at
                            that event date, so a row nobody touches again keeps the language it was written
                            in indefinitely. This renderer must go on assuming the worst about every row it is
                            handed, which is what it already does. */}
                        <BidiText className="font-medium text-foreground" text={deadlineTitle} />
                        {/* Said out loud here too, and this is the surface that matters more: the rules page
                            is a reference the lawyer is browsing, whereas this is the durable record on a
                            live matter. One direction only — see `deadlineTitleIsFallback`, which refuses to
                            guess the language of a pre-00044 `title` on /en rather than caption a guess. */}
                        {deadlineTitleIsFallback(d, locale) && (
                          <p className="text-xs text-gray-500 italic">{tCourtRules("titleFallback")}</p>
                        )}
                        {d.source && <BidiText className="text-xs text-gray-500" text={d.source} />}
                        {deadlineDescription && (
                          /* And NOT on the description, which is the other kind of string. `contentDir`
                             warns about this case in its own docstring: it decides by script majority, so it
                             is for content whose language is not pinned to the interface, never for
                             "page-language commentary that quotes a long foreign passage". That is precisely
                             what this is. /court-rules builds it from the `deadlineDescription` MESSAGE KEY
                             (not the local const above — same word, different thing) plus the caveat
                             sentences, and interpolates the rule title into the middle of it, a title one to
                             three lines long. Before 00044 those sentences were written in the UI language
                             of whoever attached the deadline and there was only one of them; now both
                             language versions are composed and stored, and this renders the reader's.

                             The interpolated title can outweigh the sentence carrying it. MEASURED BEFORE
                             00044, when the Arabic sentence always carried the ENGLISH title: for the first
                             ten built-in rules an Arabic description came out ltr/en on /ar in ten cases out
                             of ten (~26 Arabic letters against 97-162 Latin). A screen reader then reads an
                             Arabic sentence with the English voice, and its clauses sit at the wrong ends of
                             the line. Worse, the verdict is not even stable: append the longest caveat and
                             the Arabic count passes the Latin one, so the SAME sentence flips direction
                             depending on whether the calculation happened to raise a caveat.

                             Those exact ratios no longer describe a NEW row — the Arabic composition
                             interpolates the Arabic title — but the argument is unchanged and now has a
                             second case it also has to cover: a firm rule with no `title_ar` puts an English
                             title back inside the Arabic sentence, and a pre-00044 row falls back to the
                             other language wholesale. Script majority would still decide those by counting
                             letters. Commentary inherits the page it was written for, so let it.

                             THE DEFERRAL THIS PARAGRAPH USED TO END ON IS NOW CLOSED. It said that
                             `case_deadlines` stores one language and not two, so a description added on /en
                             still reads as English text on /ar, and that only a column-adding migration
                             would fix it. That migration is 00044: the attach paths on /court-rules compose
                             the sentence TWICE, once per language, and write both columns, so an Arabic
                             reader now gets the Arabic paragraph on a row attached from /en.
                             `localizedDeadlineDescription` picks between them.

                             It changes nothing about the direction decision above, and that is the point:
                             the string this renders is still page-locale commentary — chosen for the reader
                             rather than inherited from the attacher — so it still must not be re-guessed by
                             script majority. What is left is the row shapes 00044 cannot reach backwards: a
                             database where 00044 has not been applied at all, where the read degrades a rung
                             and this renders exactly what it renders today, and a pre-00044 row nobody
                             re-attaches. A row that IS re-attached at its own event date is now repaired by
                             the attach handler — it fills a missing `description_ar` and rewrites a
                             `description` holding the Arabic paragraph — but only where the Arabic
                             composition it built byte-equals what is stored, so a copy edit to any caveat
                             string since that row was written leaves it exactly as it is. Under-repair, never
                             a rewrite on a guess. */
                          <p className="text-xs text-amber-800 dark:text-amber-300">{deadlineDescription}</p>
                        )}
                        {/* THIS ROW MAY BE ONE OF TWO COPIES OF ONE OBLIGATION.
                            `supersededDeadlineIds` above carries the whole of the reasoning — which pairs
                            count, why one sentence serves both partitions, and what it refuses to claim.

                            ON THE ROW rather than once at the top of the panel, because the reader's next act
                            is a comparison between two specific dates and a Delete on one of them, and a
                            panel-level notice cannot say WHICH rows. Both members of a pair are marked for
                            the same reason: neither of them is the wrong one until a human has compared them,
                            so marking only one would nominate a victim this data cannot nominate.

                            Page-locale commentary, so NOT BidiText — this is the product speaking in its own
                            voice about two of its own rows, with nothing interpolated that could be the other
                            language. The same reasoning the description below already carries. */}
                        {supersededIds.has(d.id) && (
                          <p className="text-xs text-amber-800 dark:text-amber-300 flex items-start gap-1">
                            <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
                            {tCourtRules("deadlineMaybeSuperseded")}
                          </p>
                        )}
                        {/* WHERE THIS DATE CAME FROM. Until now the tab showed the citation string and
                            nothing else, so a date computed from a built-in rule checked against the
                            instrument's own text and a date computed from a rule a colleague typed in last
                            week rendered identically — and a lawyer would reasonably rely on both equally.
                            See 00036's header, which states the failure and the shape of the fix. */}
                        <DeadlineProvenance row={d} />
                        <DeadlineAuthorship row={d} locale={locale} />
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
                          aria-label={`${done ? tCourtRules("markPending") : tCourtRules("markDone")}: ${deadlineTitle}`}
                          title={done ? tCourtRules("markPending") : tCourtRules("markDone")}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-red-700 dark:text-red-300"
                          onClick={() => requestDeadlineDelete(d)}
                          aria-label={`${tCommon("delete")}: ${deadlineTitle}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                      </span>
                    </div>
                  );
                })}
                {/* THE DISCLAIMER, once, under the dates it qualifies.

                    /court-rules carries it beside the calculator, so the only people who had ever read it
                    were the ones who computed a deadline themselves. This tab is where everybody else meets
                    the result: a colleague opening the matter weeks later sees a date on a case and has no
                    way to know it was computed by this product from a rule text rather than taken from a
                    court's own notice. The one sentence that says so belonged here first.

                    Inside the list branch on purpose. On the failed branch it would compete with the message
                    saying the list could not be read, and on the empty one it would qualify dates that are
                    not there — a disclaimer attached to nothing teaches people to stop reading disclaimers.
                    It is a page-locale statement by this product about its own output, so it is NOT
                    BidiText: it follows the interface, like every other sentence the app says in its own
                    voice. */}
                <p className="text-xs text-gray-500 pt-2">{tCourtRules("disclaimer")}</p>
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

/**
 * The provenance of ONE stored deadline: the official source, whose list the rule came from, and how far the
 * citation behind it was checked.
 *
 * ⚠️ NOTHING IS INFERRED. A row whose three columns are NULL renders exactly as it did before this component
 * existed — no badge, no link, no tier — and that is the whole design, stated in 00036's header: every row
 * written before that migration has an unrecorded provenance, and so does every row on a database where it
 * has not been applied. It would be easy to guess from `source_key` (a built-in key carries a slash, a firm
 * rule's is a UUID) and it would be right most of the time. Most of the time is the problem: a provenance
 * badge is a claim about how far a citation was verified, and a guessed claim would sit beside a real one,
 * on a legal deadline, indistinguishably. An absent claim is honest.
 *
 * That is also why there is no "provenance unavailable" notice when the 00036 columns are missing entirely.
 * `getCaseDeadlines` reports that case as `provenanceAvailable: false`, and the instruction attached to that
 * flag is to hide the affordance rather than render every row as unsourced — which, with nothing here having
 * a fallback rendering, is precisely what this returns.
 *
 * The vocabulary and the rendering are LIFTED FROM /court-rules deliberately, not re-decided: `officialSource`
 * for the link, `firmRuleBadge` for the firm's own list, and the `verification.*` note that stays silent for
 * `primary` (the expectation) and for `firm` (not ours to vouch for) and speaks only where a reader would
 * otherwise over-rely. The two screens describe the same rule, so they must describe it the same way — the
 * §3 lesson about `BidiText`, which lived privately on one page while the other rendered the same two strings
 * raw, is the same lesson one field along.
 */
function DeadlineProvenance({ row }: { row: CaseDeadlineListRow }) {
  const t = useTranslations("courtRules");
  // Through the shared guard, never a bare href. The value reached this column by being COPIED from a
  // firm-authored `court_rules.source_url`, so a `javascript:` scheme here would execute in the reader's
  // session on a page about a live matter. 00036 B constrains the column and this checks it anyway, for the
  // reason `isSafeSourceUrl` gives about the rules list: the database is the enforcement point, and the
  // renderer is the thing that must not ASSUME the enforcement point ran. Here that is more than a habit —
  // 00036 is not applied yet, and on a half-applied database the column can exist without its CHECK.
  const href = isSafeSourceUrl(row.source_url) ? row.source_url : null;
  const isFirm = row.source_origin === "firm";
  // Compared against the literals rather than handed to `t()` as a key fragment. 00036 B closes the set, but
  // a value from outside it would otherwise render as the raw key path `verification.whatever` — a label map
  // handed a value it has no entry for, which is the 00025 D failure this project has already had once.
  const warn = row.source_verification === "unverified";
  const note = warn || row.source_verification === "secondary";
  if (!href && !isFirm && !note) return null;
  return (
    <>
      {(href || isFirm) && (
        <p className="text-xs text-gray-500 flex flex-wrap items-center gap-x-2 gap-y-1">
          {href && (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline hover:text-foreground"
            >
              {t("officialSource")}
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          )}
          {isFirm && (
            <Badge variant="secondary" className="text-xs">
              {t("firmRuleBadge")}
            </Badge>
          )}
        </p>
      )}
      {note && (
        <p
          className={`text-xs flex items-start gap-1 ${
            warn ? "text-amber-800 dark:text-amber-300" : "text-gray-500"
          }`}
        >
          {warn ? (
            <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
          ) : (
            <Info className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
          )}
          {t(`verification.${row.source_verification}`)}
        </p>
      )}
    </>
  );
}

/**
 * Who put this deadline on the matter, and when.
 *
 * A date on a live case with no attribution is a date nobody can ask about. `created_by` has been on this
 * table since 00002 and no screen has ever read it, so a colleague finding a filing window they disagree with
 * had no one to go to — and a deadline is exactly the kind of row where the next question is "who computed
 * this, and from what event date?".
 *
 * PAGE-LOCALE COMMENTARY, so NOT `BidiText`, and the reasoning is the one already written above for the
 * description: `contentDir` decides by script majority and is for content whose language is not pinned to the
 * interface. "Added by {name} · {date}" is this product speaking in its own voice, and the interpolated name
 * — usually one or two words — cannot be allowed to flip the direction of the sentence carrying it. The name
 * itself is resolved per locale by `localizedProfileName`, so on /ar it is normally the Arabic form anyway;
 * where it is not, a Latin name inside an Arabic sentence is ordinary bidi text the browser handles, which is
 * a far smaller problem than an Arabic sentence laid out left to right.
 *
 * THREE states collapse to two sentences on purpose. No `created_by` at all (a row older than the column's
 * use), an id that resolved to no profile, and an author embed the read could not ask for — `authorAvailable`
 * false — are different facts about the DATABASE and the same fact for the reader: the person cannot be
 * named. `addedByUnknown` says exactly that and still gives the date, which is the part that is known. What
 * it does not do is print the word "unknown" where a name goes: an untranslatable English word rendered as a
 * name would become content in a legal record, and would be indistinguishable from a colleague genuinely
 * called that. `localizedProfileName` refuses to invent the placeholder for the same reason.
 *
 * The em dash `localizedProfileName`'s docstring anticipates ("the surface renders an em dash") does not
 * appear, and that is not an oversight: an em dash is what a NAME SLOT with nothing to put in it looks like,
 * and `addedByUnknown` has no name slot — it replaces the whole sentence with one that does not claim to name
 * anybody. Rendering `addedBy` with an em dash for the name would say "Added by — · 3 Aug", which is the same
 * absence stated worse. Neither string contains the word "unknown", which was the actual requirement.
 */
function DeadlineAuthorship({ row, locale }: { row: CaseDeadlineListRow; locale: string }) {
  const t = useTranslations("courtRules");
  const added = formatTimestamp(row.created_at, locale);
  // An unparseable timestamp formats to the empty string, which would render "Added by Sara · " — a sentence
  // with a hole in it. `created_at` is NOT NULL and defaulted, so this is a guard against a shape that should
  // not occur rather than a case that does; saying nothing is the right answer when the date is unreadable,
  // because the date is half of what this line exists to state.
  if (!added) return null;
  const name = localizedProfileName(row.author, locale);
  return (
    <p className="text-xs text-gray-500">
      {name ? t("addedBy", { name, date: added }) : t("addedByUnknown", { date: added })}
    </p>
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
