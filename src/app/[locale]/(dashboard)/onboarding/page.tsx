"use client";

// §5 CLIENT ONBOARDING — the real feature, replacing a fully mock page.
//
// What the mock faked (all of it now comes from Supabase):
//   - 4 hardcoded onboarding records with invented client and lawyer names.
//   - A stored `progress` percentage (75/42/92/17) that DISAGREED with its own step list: the detail bar
//     computed done/total while the list card rendered the stored number. Progress is now derived in ONE
//     place (computeProgress) and status/completed_at are derived by the database itself (00025 E.2), so the
//     card, the bar and the badge cannot contradict each other.
//   - Step rows with no onClick — the checklist could not be ticked at all. Steps are real rows now.
//   - 4 hardcoded stat cards ("4", "4.2 days", "96%", "47"), now an RLS-scoped aggregate (onboarding_stats).
//   - No way to start an onboarding. There is now a client picker, a template picker and an atomic create.
//
// The checklist is created from EITHER the built-in standard checklist (defined bilingually in
// src/lib/onboarding.ts, always available with no configuration) OR a firm-authored template row. Both go
// through one RPC so a parent-without-steps half-create is impossible.

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Pencil,
  Loader2,
  CheckCircle2,
  CircleDashed,
  AlertTriangle,
  ListChecks,
  CalendarDays,
  UserRound,
  Settings2,
  StickyNote,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  localizedName,
  searchClients,
  getAssignableProfiles,
  getOnboardings,
  getOnboardingProgress,
  getOnboardingSteps,
  getOnboardingTemplates,
  getClientsByIds,
  ONBOARDING_COLS,
  ONBOARDING_STEP_COLS,
  type AssignableProfile,
} from "@/lib/supabase/queries";
import {
  BUILT_IN_TEMPLATE_ID,
  BUILT_IN_TEMPLATE_NAME_AR,
  BUILT_IN_TEMPLATE_NAME_EN,
  BUILT_IN_TEMPLATE_STEPS,
  builtInStepsPayload,
  completionRate,
  computeProgress,
  friendlyError,
  localizedStepTitle,
  MAX_STEPS_PER_ONBOARDING,
  nextSortOrder,
  progressPct,
  type OnboardingProgressRow,
  type OnboardingRow,
  type OnboardingStepRow,
  type OnboardingTemplateRow,
} from "@/lib/onboarding";
import { contentDir, contentLang } from "@/lib/ai/bidi";
import { formatIsoDay, formatTimestamp, todayIsoDay } from "@/lib/format-date";
import { useAnnouncer } from "@/lib/ui/announcer";
import { reportClientError } from "@/lib/ui/report-error";
import { ConfirmDialog, type ConfirmRequest } from "@/components/shared/confirm-dialog";
// ONE constant for the row cap, imported from where the LIMIT is actually applied. It used to be mirrored
// in lib/onboarding.ts, so changing the fetch limit alone would have left the "showing the N most recent"
// notice quoting a number that was no longer the cap — the same one-rule-two-places shape 00026 fixed in SQL.
import type { ClientOption } from "@/lib/supabase/queries";
import { ONBOARDINGS_FETCH_LIMIT } from "@/lib/supabase/queries";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

export default function OnboardingPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  // Remount on locale switch so no stale-locale state leaks across /en <-> /ar (the §6 lesson): the loaded
  // rows carry localized client and step names, and a half-open detail view would otherwise survive the
  // switch still holding the other language's strings.
  return <OnboardingView key={locale} locale={locale} />;
}

// ---------------------------------------------------------------------------------------------

type StepForm = {
  title: string;
  title_ar: string;
  assigned_to: string;
  due_date: string;
  notes: string;
};

const EMPTY_STEP_FORM: StepForm = { title: "", title_ar: "", assigned_to: "", due_date: "", notes: "" };

/** Stable identities so the derived lists do not produce a new array every render (which would re-run
 *  every useMemo that depends on them). */
const EMPTY_STEPS: OnboardingStepRow[] = [];
const EMPTY_CLIENTS: ClientOption[] = [];

type Stats = { in_progress: number; completed: number; total: number; avg_days: number | null };

function OnboardingView({ locale }: { locale: string }) {
  const t = useTranslations("onboarding");
  const tCommon = useTranslations("common");
  const supabase = useMemo(() => createClient(), []);
  const isRtl = locale === "ar";

  // --- data -----------------------------------------------------------------------------------
  const [onboardings, setOnboardings] = useState<OnboardingRow[]>([]);
  const [progressRows, setProgressRows] = useState<OnboardingProgressRow[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [profiles, setProfiles] = useState<AssignableProfile[]>([]);
  const [templates, setTemplates] = useState<OnboardingTemplateRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  // A MUTATION failure is not a load failure. `error` gates the list render (a failed load has nothing to
  // show), so routing a failed delete into it would replace a perfectly good list with a full-page error —
  // and from the detail view it would not render at all, because that branch is not mounted. This one is
  // rendered above the list/detail switch, so it is visible wherever the user raised it.
  const [actionError, setActionError] = useState<string | null>(null);

  // --- detail ---------------------------------------------------------------------------------
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Detail state is TAGGED with the checklist it belongs to, and every read of it is DERIVED. Three things
  // fall out of that: a slow response for a previously-selected checklist can never render under the current
  // one, there is no frame in which the wrong steps are on screen, and "loading" needs no state at all -- it
  // is simply "no result has arrived for this selection yet". It also means the effect below has no
  // synchronous setState to clear stale rows with.
  const [detailData, setDetailData] = useState<{ id: string; rows: OnboardingStepRow[] } | null>(null);
  const [detailErrorState, setDetailErrorState] = useState<{ id: string; message: string } | null>(null);
  // Bumped to re-run the steps effect for the SAME selection — a retry cannot rely on selectedId changing.
  const [detailReloadNonce, setDetailReloadNonce] = useState(0);

  const detailMatches = !!selectedId && detailData?.id === selectedId;
  const errorMatches = !!selectedId && detailErrorState?.id === selectedId;
  const detailSteps = detailMatches ? (detailData as { rows: OnboardingStepRow[] }).rows : EMPTY_STEPS;
  const detailError = errorMatches ? (detailErrorState as { message: string }).message : null;
  const detailLoading = !!selectedId && !detailMatches && !errorMatches;

  /** Replace the rows of one checklist, identified explicitly. A no-op when the loaded rows belong to a
   *  DIFFERENT checklist: an insert that resolves after the user has navigated to another onboarding would
   *  otherwise append its step under that one's heading, and the reorder rollback would replace the visible
   *  rows wholesale with the previous checklist's. Passing the id is what makes the tag load-bearing. */
  const updateSteps = useCallback(
    (id: string, updater: (rows: OnboardingStepRow[]) => OnboardingStepRow[]) =>
      setDetailData((prev) => (prev && prev.id === id ? { ...prev, rows: updater(prev.rows) } : prev)),
    []
  );
  const reportDetailError = useCallback(
    (id: string | null, message: string | null) =>
      setDetailErrorState(id && message ? { id, message } : null),
    []
  );
  // Re-entry guard PER step id, not a scalar: two different steps can legitimately be in flight at once.
  const [busyStepIds, setBusyStepIds] = useState<Set<string>>(new Set());

  // --- create ---------------------------------------------------------------------------------
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [clientQuery, setClientQuery] = useState("");
  // Results are TAGGED with the query they answer, so an out-of-order response for an earlier query simply
  // does not match and is ignored — no sequence counter, and no setState in the effect body to flip a
  // separate "searching" flag. "Searching" is derived: no result has arrived for the current query yet.
  const [clientResultState, setClientResultState] = useState<{
    q: string;
    rows: ClientOption[];
    failed: boolean;
  } | null>(null);
  const [pickedClient, setPickedClient] = useState<ClientOption | null>(null);
  // The user's EXPLICIT choice, or null for "whatever the firm's default is". Kept as a nullable override
  // and resolved at read time rather than seeded by an effect, so the firm default can land after the dialog
  // has already been opened without either stomping a choice the user has made or needing a ref to detect
  // that they made one.
  const [templateChoice, setTemplateChoice] = useState<string | null>(null);
  const [pickedAssignee, setPickedAssignee] = useState<string>("");
  const [startDate, setStartDate] = useState<string>(todayIsoDay());

  // --- step editor ----------------------------------------------------------------------------
  const [stepDialogOpen, setStepDialogOpen] = useState(false);
  const [editingStep, setEditingStep] = useState<OnboardingStepRow | null>(null);
  const [stepForm, setStepForm] = useState<StepForm>({ ...EMPTY_STEP_FORM });
  const [savingStep, setSavingStep] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  // --- confirms + announcements ---------------------------------------------------------------
  const [confirmState, setConfirmState] = useState<ConfirmRequest | null>(null);
  const { message: announce, announce: setAnnounceMsg } = useAnnouncer();

  // --- lookups --------------------------------------------------------------------------------
  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);
  const profileById = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);
  const templateById = useMemo(() => new Map(templates.map((tpl) => [tpl.id, tpl])), [templates]);

  /** The owner's display name, or a marker for why there isn't one. "" means genuinely unassigned; null
   *  means assigned to someone we could not resolve — a failed profiles read must not be rendered as
   *  "Unassigned", which is a positive claim about the data. */
  const profileLabel = useCallback(
    (id: string | null): string | null => {
      if (!id) return "";
      const p = profileById.get(id);
      if (!p) return null;
      // profiles use full_name_en/full_name_ar, which localizedName does not understand.
      return (locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en) || null;
    },
    [profileById, locale]
  );

  /** The owner line for a card or header, covering all three states in one place.
   *
   *  Returns a node rather than a string so the NAME can carry its own `dir`/`lang`: `profileLabel` falls
   *  back to `full_name_en`, so on /ar a Latin name inside an Arabic paragraph would be read by an Arabic
   *  speech engine (WCAG 3.1.2, Language of Parts) — the exact case `contentLang` exists for. The label
   *  stays page-locale commentary and is deliberately NOT direction-tagged. */
  const ownerLine = useCallback(
    (id: string | null): React.ReactNode => {
      const name = profileLabel(id);
      if (name === null) return t("assigneeUnknown");
      if (!name) return t("unassigned");
      return (
        <>
          {t("assignedTo")}{" "}
          <span dir={contentDir(name)} lang={contentLang(name)}>
            {name}
          </span>
        </>
      );
    },
    [profileLabel, t]
  );

  const statusLabel = useCallback(
    (s: string) => (t.has(`status.${s}`) ? t(`status.${s}`) : s.replace(/_/g, " ")),
    [t]
  );

  const templateLabel = useCallback(
    (row: OnboardingRow): string => {
      // Prefer the LIVE template name so a rename is reflected; fall back to the immutable snapshot taken at
      // creation time when the template has since been deleted (its id was SET NULL, the snapshot survives).
      const tpl = row.template_id ? templateById.get(row.template_id) : null;
      if (tpl) return localizedName({ name_en: tpl.name_en, name_ar: tpl.name_ar }, locale);
      // The template is gone (or this was the built-in, which has no row). Both halves of the snapshot were
      // captured at creation, so an Arabic reader still gets Arabic — the snapshot is not English-only.
      return localizedName({ name_en: row.template_name, name_ar: row.template_name_ar }, locale);
    },
    [templateById, locale]
  );

  /** Read the firm-wide KPI aggregate. Returns null — never writes state — so the mount effect can call it
   *  and hand the result to setStats in a callback rather than through a function that sets state itself. */
  const fetchStats = useCallback(async (): Promise<Stats | null> => {
    const { data, error: statErr } = await supabase.rpc("onboarding_stats");
    const row = Array.isArray(data) ? data[0] : data;
    // null drops the cards to the client-side fallback rather than keeping a now-wrong aggregate on screen.
    if (statErr || !row) return null;
    return {
      in_progress: Number(row.in_progress ?? 0),
      completed: Number(row.completed ?? 0),
      total: Number(row.total ?? 0),
      // NUMERIC arrives from PostgREST as a string. Absent stays null — "no checklist has finished yet"
      // and "finished in zero days" are different claims and must not render the same.
      avg_days: row.avg_days == null ? null : Number(row.avg_days),
    };
  }, [supabase]);

  /** Re-read and apply the KPI aggregate. Separate from `load` so every path that changes a checklist's
   *  status can refresh the cards, instead of leaving them at their mount-time values while the rows
   *  underneath them say something else. */
  const refreshStats = useCallback(
    () => fetchStats().then(setStats).catch(() => setStats(null)),
    [fetchStats]
  );

  // --- load -----------------------------------------------------------------------------------
  // `load` is re-invocable (mount, retry, after a create), so it needs the same ordering guard the
  // effect-driven reads have: a slow mount response landing after a post-create reload would otherwise
  // overwrite the list and drop the row the user just made.
  const loadSeqRef = useRef(0);

  // Split in two: `fetchList` READS and writes no state, `applyList` writes state and reads nothing. The
  // mount effect can then run without a single synchronous state update in its body — every write lands in
  // a promise callback, the shape React wants for fetch-on-mount (react-hooks/set-state-in-effect). The
  // imperative `load` below composes the same halves for the retry button and post-write refreshes.
  const fetchList = useCallback(async () => {
    const [obRes, tplRes] = await Promise.all([
      getOnboardings(supabase),
      getOnboardingTemplates(supabase),
    ]);
    // Resolve ONLY the clients these onboardings reference, by id. Selecting the whole clients table
    // silently truncates at PostgREST's 1000-row cap, and this map is the sole source of the displayed
    // name — so past that cap a live client renders as the "Client removed" tombstone and becomes
    // unsearchable, with no error anywhere. getClientsByIds dedupes and chunks the id list.
    // Both derive from obRes.rows and neither consumes the other, so they go together rather than in
    // series. Progress is allowed to fail on its own: the onboardings loaded fine, so the bars degrade to
    // "not loaded" (a dash) rather than taking the page down with them.
    const [clientRes, progressRes] = await Promise.all([
      getClientsByIds(
        supabase,
        obRes.rows.map((r) => r.client_id).filter((id): id is string => !!id)
      ),
      getOnboardingProgress(supabase, obRes.rows.map((r) => r.id)).catch(() => null),
    ]);
    if (clientRes.error) throw clientRes.error;
    return {
      rows: obRes.rows,
      clients: clientRes.data,
      templates: tplRes.rows,
      migrationRequired: obRes.migrationRequired || tplRes.migrationRequired,
      progress: progressRes ?? [],
    };
  }, [supabase]);

  const applyList = useCallback((res: Awaited<ReturnType<typeof fetchList>>) => {
    setOnboardings(res.rows);
    setClients(res.clients);
    setTemplates(res.templates);
    setMigrationRequired(res.migrationRequired);
    setProgressRows(res.progress);
    // Cleared on SUCCESS, not only in a prologue: the mount path has no prologue, so without this a failed
    // first load followed by a successful retry would keep its banner.
    setError(null);
  }, []);

  /** Imperative reload — the retry button and post-create refresh, which DO want the spinner back. The seq
   *  guard is what stops a slow earlier response from overwriting a newer one. */
  const load = useCallback(() => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setError(null);
    return fetchList()
      .then((res) => {
        if (seq === loadSeqRef.current) applyList(res);
      })
      .catch((e) => {
        if (seq === loadSeqRef.current) {
          setError(friendlyError(e as { code?: string; message?: string }, t, "errorLoad"));
        }
        reportClientError("onboarding", "load", e as { code?: string; message?: string });
      })
      .finally(() => {
        if (seq === loadSeqRef.current) setLoading(false);
      });
  }, [fetchList, applyList, t]);

  useEffect(() => {
    // Mount has nothing to set before the fetch: `loading` already starts true and `error` starts null.
    const seq = ++loadSeqRef.current;
    fetchList()
      .then((res) => {
        if (seq === loadSeqRef.current) applyList(res);
      })
      .catch((e) => {
        if (seq === loadSeqRef.current) {
          setError(friendlyError(e as { code?: string; message?: string }, t, "errorLoad"));
        }
        // Report here TOO, not only from the imperative `load`. The mount read is the most likely one to
        // fail and the least likely to be retried — a user who arrives, sees "could not load" and leaves
        // never triggers the retry path, so reporting only there would miss exactly the failures an
        // operator most needs to see.
        reportClientError("onboarding", "load", e as { code?: string; message?: string });
      })
      .finally(() => {
        if (seq === loadSeqRef.current) setLoading(false);
      });
    // Enrichment reads: a failure here degrades a NAME or the KPI cards, never the page, so each is
    // swallowed separately rather than folded into the blocking load above.
    getAssignableProfiles(supabase)
      .then(setProfiles)
      .catch(() => setProfiles([]));
    fetchStats()
      .then(setStats)
      .catch(() => setStats(null));
  }, [fetchList, applyList, t, supabase, fetchStats]);

  // Detail steps, guarded so an out-of-order response for a previously-selected checklist can never render
  // under the current one.
  useEffect(() => {
    if (!selectedId) return;
    const id = selectedId;
    let active = true;
    getOnboardingSteps(supabase, id)
      .then((rows) => {
        if (!active) return;
        setDetailData({ id, rows });
        setDetailErrorState(null);
      })
      .catch((e) => {
        if (!active) return;
        setDetailErrorState({
          id,
          message: friendlyError(e as { code?: string; message?: string }, t, "errorLoadSteps"),
        });
      });
    return () => {
      active = false;
    };
    // detailReloadNonce is in the dep list so "Retry" re-runs this for the same selection.
  }, [selectedId, supabase, t, detailReloadNonce]);

  const retrySteps = useCallback(() => {
    setDetailErrorState(null);
    setDetailReloadNonce((n) => n + 1);
  }, []);

  // Client search for the create dialog. Tagging by query handles ordering on its own — a response for an
  // earlier query simply does not match — so no debounce timer and no sequence counter are needed.
  useEffect(() => {
    if (!createOpen) return;
    const q = clientQuery;
    let active = true;
    // Debounced: typing a 12-letter client name previously fired twelve tenant-wide ilike scans, one per
    // keystroke. The tag on the result still handles ordering, so this is purely about not asking.
    const timer = setTimeout(() => {
      searchClients(supabase, q, 12)
        .then((rows) => {
          if (active) setClientResultState({ q, rows, failed: false });
        })
        .catch(() => {
          // A FAILED search is not "no such client". Rendering the empty-state copy here would assert the
          // client does not exist, in the picker that gates the whole feature.
          if (active) setClientResultState({ q, rows: [], failed: true });
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [clientQuery, createOpen, supabase]);

  // --- derived --------------------------------------------------------------------------------
  const progressById = useMemo(
    () => new Map(progressRows.map((r) => [r.onboarding_id, { done: r.done, total: r.total }])),
    [progressRows]
  );

  const clientResultsMatch = clientResultState?.q === clientQuery;
  const clientResults = clientResultsMatch ? (clientResultState as { rows: ClientOption[] }).rows : EMPTY_CLIENTS;
  const clientSearchFailed = clientResultsMatch && !!clientResultState?.failed;
  const clientSearching = createOpen && !clientResultsMatch;

  const selected = useMemo(
    () => onboardings.find((o) => o.id === selectedId) ?? null,
    [onboardings, selectedId]
  );
  const detailProgress = useMemo(() => computeProgress(detailSteps), [detailSteps]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return onboardings;
    return onboardings.filter((o) => {
      const client = o.client_id ? clientById.get(o.client_id) : null;
      const name = client ? `${client.name_en ?? ""} ${client.name_ar ?? ""}` : "";
      return `${name} ${templateLabel(o)}`.toLowerCase().includes(q);
    });
  }, [onboardings, searchQuery, clientById, templateLabel]);

  // The KPI cards prefer the server aggregate. Without it (00025 not applied), counting the LOADED rows is
  // only honest when we know we have them all — past the fetch cap we would be reporting a window as a
  // total, so those cards show a dash instead of a number that looks firm-wide and is not.
  const haveAllRows = onboardings.length < ONBOARDINGS_FETCH_LIMIT;
  const fallbackStats: Stats | null = useMemo(() => {
    // Nothing is known yet (or the load failed), so there is no honest number to show. Without this the
    // cards assert "In progress 0 / Completed 0" for the whole first paint and beside a load-failure banner.
    if (loading || error || !haveAllRows) return null;
    const completed = onboardings.filter((o) => o.status === "completed").length;
    return {
      in_progress: onboardings.length - completed,
      completed,
      total: onboardings.length,
      avg_days: null,
    };
  }, [onboardings, haveAllRows, loading, error]);
  const shownStats = stats ?? fallbackStats;
  const rate = shownStats ? completionRate(shownStats.completed, shownStats.total) : null;

  const templateItems = useMemo(() => {
    const items: Record<string, string> = {
      [BUILT_IN_TEMPLATE_ID]: locale === "ar" ? BUILT_IN_TEMPLATE_NAME_AR : BUILT_IN_TEMPLATE_NAME_EN,
    };
    for (const tpl of templates) {
      items[tpl.id] = localizedName({ name_en: tpl.name_en, name_ar: tpl.name_ar }, locale);
    }
    return items;
  }, [templates, locale]);

  // Preselect the firm's default template, falling back to the always-available built-in.
  const pickedTemplateId =
    templateChoice ?? templates.find((tpl) => tpl.is_default)?.id ?? BUILT_IN_TEMPLATE_ID;

  // `!== false`, not truthiness: profiles.is_active is nullable (00001), and a NULL is an unset flag on a
  // perfectly current colleague — dropping them from the picker would be wrong.
  const activeProfiles = useMemo(() => profiles.filter((p) => p.is_active !== false), [profiles]);
  // Built from ALL profiles, not just the active ones: the map is what Base UI's <SelectValue> renders, so
  // omitting a departed colleague makes a step already assigned to them show a raw UUID. The dropdown still
  // OFFERS only active people — you cannot newly assign work to someone who has left, but you can see who
  // holds it today.
  const assigneeItems = useMemo(() => {
    const items: Record<string, string> = { "": t("unassigned") };
    for (const p of profiles) {
      items[p.id] = (locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en) || "";
    }
    return items;
  }, [profiles, locale, t]);

  // --- actions --------------------------------------------------------------------------------

  /** Would this set of rows change the checklist's DB-derived status? The database owns status and
   *  completed_at, so they have to be re-read when they move — but they can only move when the checklist
   *  crosses between complete and incomplete, which is knowable from the rows without asking. */
  const statusWouldChange = useCallback(
    (onboardingId: string, rows: OnboardingStepRow[]): boolean => {
      const expected = computeProgress(rows).complete ? "completed" : "in_progress";
      return onboardings.find((o) => o.id === onboardingId)?.status !== expected;
    },
    [onboardings]
  );

  /** Update the LIST-level progress entry for one checklist from the rows already in hand.
   *
   *  No round-trip: the caller has just applied the change to `detailSteps`, and the bar this feeds is on the
   *  list card, which is not even mounted while the detail view is open. Re-reading the view here cost an
   *  extra request per tick (three per tick, with the row re-read) to update something nobody was looking at. */
  const setProgressFrom = useCallback((onboardingId: string, rows: OnboardingStepRow[]) => {
    const p = computeProgress(rows);
    setProgressRows((prev) => [
      ...prev.filter((r) => r.onboarding_id !== onboardingId),
      { onboarding_id: onboardingId, total: p.total, done: p.done },
    ]);
  }, []);

  /** Re-read one onboarding row so the status badge and completed_at reflect what the DB trigger derived.
   *  The client deliberately does not compute them: the database is the source of truth for both. */
  const refreshRow = useCallback(
    async (onboardingId: string): Promise<OnboardingRow | null> => {
      const { data, error: rowErr } = await supabase
        .from("onboarding")
        .select(ONBOARDING_COLS)
        .eq("id", onboardingId)
        .maybeSingle();
      if (rowErr || !data) {
        // The step itself SAVED; only the derived status could not be re-read. Say so rather than leaving a
        // fully-ticked checklist showing an "In progress" badge with no explanation and no retry.
        if (rowErr) setActionError(friendlyError(rowErr, t, "errorLoad"));
        return null;
      }
      const row = data as OnboardingRow;
      setOnboardings((prev) => prev.map((o) => (o.id === onboardingId ? row : o)));
      return row;
    },
    [supabase, t]
  );

  const toggleStep = useCallback(
    async (step: OnboardingStepRow) => {
      if (busyStepIds.has(step.id)) return;
      const next = !step.completed;
      const parentId = step.onboarding_id;
      // Optimistic only. The stored value is left to the database (00025 E.3 stamps it from now()), because a
      // browser clock can be wrong and this timestamp is a record of when the work was done.
      const optimisticAt = next ? new Date().toISOString() : null;

      setBusyStepIds((prev) => new Set(prev).add(step.id));
      // Computed HERE, not inside the updater: React does not promise to run a state updater synchronously
      // (it skips its eager-evaluation path once the fiber already has queued updates), so reading an
      // out-param assigned inside one is a scheduling race, not a value.
      const nextRows = detailSteps.map((s) =>
        s.id === step.id ? { ...s, completed: next, completed_at: optimisticAt } : s
      );
      updateSteps(parentId, () => nextRows);
      const { error: upErr } = await supabase
        .from("onboarding_steps")
        .update({ completed: next, completed_at: null })
        .eq("id", step.id);
      setBusyStepIds((prev) => {
        const n = new Set(prev);
        n.delete(step.id);
        return n;
      });

      if (upErr) {
        updateSteps(parentId, (prev) =>
          prev.map((s) =>
            s.id === step.id ? { ...s, completed: step.completed, completed_at: step.completed_at } : s
          )
        );
        reportDetailError(parentId, friendlyError(upErr, t));
        reportClientError("onboarding", "toggle_step", upErr);
        return;
      }
      reportDetailError(null, null);
      setAnnounceMsg(
        next
          ? t("announceStepDone", { title: localizedStepTitle(step, locale) })
          : t("announceStepUndone", { title: localizedStepTitle(step, locale) })
      );
      setProgressFrom(parentId, nextRows);
      // The status badge and completed_at are DERIVED by the database, so re-read them — but only when this
      // tick can actually have moved them. Nine of ten ticks on a twelve-step checklist cannot.
      if (statusWouldChange(parentId, nextRows)) {
        const after = await refreshRow(parentId);
        if (after) void refreshStats();
      }
    },
    [
      busyStepIds,
      detailSteps,
      supabase,
      setProgressFrom,
      refreshRow,
      refreshStats,
      statusWouldChange,
      setAnnounceMsg,
      t,
      locale,
      updateSteps,
      reportDetailError,
    ]
  );

  /** Every field the create dialog owns, cleared together. The success path used to be the only place that
   *  reset these, so Cancel (and an Escape/overlay dismiss) left the previous client selected — with the
   *  search list suppressed by the `!pickedClient` gate and Create already enabled. */
  const resetCreateForm = useCallback(() => {
    setPickedClient(null);
    setClientQuery("");
    setTemplateChoice(null);
    setPickedAssignee("");
    setStartDate(todayIsoDay());
    setCreateError(null);
  }, []);

  const closeCreate = useCallback(() => {
    setCreateOpen(false);
    resetCreateForm();
  }, [resetCreateForm]);

  const handleCreate = useCallback(async () => {
    if (creating || !pickedClient) return;
    setCreating(true);
    setCreateError(null);

    const usingBuiltIn = pickedTemplateId === BUILT_IN_TEMPLATE_ID;
    const tpl = usingBuiltIn ? null : templateById.get(pickedTemplateId);
    const { data, error: rpcErr } = await supabase.rpc("create_onboarding_from_template", {
      p_client_id: pickedClient.id,
      // Both halves of the name snapshot, so the provenance label survives a template deletion in either
      // language. On the template path the function re-reads these from the row anyway and only falls back
      // to what is sent here, so a stale client-side copy cannot misattribute a checklist.
      p_template_name: usingBuiltIn ? BUILT_IN_TEMPLATE_NAME_EN : tpl?.name_en ?? "",
      p_template_name_ar: usingBuiltIn ? BUILT_IN_TEMPLATE_NAME_AR : tpl?.name_ar ?? null,
      p_template_id: usingBuiltIn ? null : pickedTemplateId,
      p_steps: usingBuiltIn ? builtInStepsPayload() : null,
      p_assigned_to: pickedAssignee || null,
      // Never null: the RPC would fall back to CURRENT_DATE, which the database evaluates in UTC — in
      // UTC+4 that is yesterday after 8pm local, backdating the checklist and every step's due date.
      p_start_date: startDate || todayIsoDay(),
    });
    setCreating(false);

    if (rpcErr) {
      setCreateError(friendlyError(rpcErr, t));
      reportClientError("onboarding", "create", rpcErr);
      return;
    }
    setCreateOpen(false);
    resetCreateForm();
    setAnnounceMsg(t("announceCreated", { name: localizedName(pickedClient, locale) }));
    await Promise.all([load(), refreshStats()]);
    if (typeof data === "string") setSelectedId(data);
  }, [
    creating,
    pickedClient,
    pickedTemplateId,
    templateById,
    supabase,
    pickedAssignee,
    startDate,
    t,
    setAnnounceMsg,
    locale,
    load,
    refreshStats,
    resetCreateForm,
  ]);

  const openAddStep = useCallback(() => {
    setEditingStep(null);
    setStepForm({ ...EMPTY_STEP_FORM });
    setStepError(null);
    setStepDialogOpen(true);
  }, []);

  const openEditStep = useCallback((step: OnboardingStepRow) => {
    setEditingStep(step);
    setStepForm({
      title: step.title ?? "",
      title_ar: step.title_ar ?? "",
      assigned_to: step.assigned_to ?? "",
      due_date: step.due_date ?? "",
      notes: step.notes ?? "",
    });
    setStepError(null);
    setStepDialogOpen(true);
  }, []);

  const saveStep = useCallback(async () => {
    if (savingStep || !selectedId) return;
    const title = stepForm.title.trim();
    const titleAr = stepForm.title_ar.trim();
    // `title` is NOT NULL in the schema. Accept an Arabic-only step by promoting it into the canonical
    // column, rather than rejecting a firm that works in Arabic.
    if (!title && !titleAr) return;

    setSavingStep(true);
    setStepError(null);
    const payload = {
      title: title || titleAr,
      title_ar: titleAr || null,
      assigned_to: stepForm.assigned_to || null,
      due_date: stepForm.due_date || null,
      notes: stepForm.notes.trim() || null,
    };

    if (editingStep) {
      const { data, error: upErr } = await supabase
        .from("onboarding_steps")
        .update(payload)
        .eq("id", editingStep.id)
        .select(ONBOARDING_STEP_COLS)
        .single();
      setSavingStep(false);
      if (upErr) {
        setStepError(friendlyError(upErr, t));
        reportClientError("onboarding", "save_step", upErr);
        return;
      }
      updateSteps(selectedId, (prev) =>
        prev.map((s) => (s.id === editingStep.id ? (data as OnboardingStepRow) : s))
      );
      setAnnounceMsg(t("announceStepSaved"));
      setStepDialogOpen(false);
    } else {
      const { data, error: insErr } = await supabase
        .from("onboarding_steps")
        .insert({
          onboarding_id: selectedId,
          // MAX + 1, never the array length: deriving an order from length collides after a delete.
          sort_order: nextSortOrder(detailSteps),
          ...payload,
        })
        .select(ONBOARDING_STEP_COLS)
        .single();
      setSavingStep(false);
      if (insErr) {
        setStepError(friendlyError(insErr, t));
        reportClientError("onboarding", "save_step", insErr);
        return;
      }
      // Close FIRST. Between setSavingStep(false) and the follow-up reads React flushes a render, so the
      // dialog would sit open with Save re-enabled and its values intact — one more click and the step is
      // inserted twice.
      setStepDialogOpen(false);
      const nextRows = [...detailSteps, data as OnboardingStepRow];
      updateSteps(selectedId, () => nextRows);
      setAnnounceMsg(t("announceStepAdded"));
      setProgressFrom(selectedId, nextRows);
      if (statusWouldChange(selectedId, nextRows)) {
        const after = await refreshRow(selectedId);
        if (after) void refreshStats();
      }
    }
  }, [
    savingStep,
    selectedId,
    stepForm,
    editingStep,
    supabase,
    detailSteps,
    setProgressFrom,
    refreshRow,
    refreshStats,
    statusWouldChange,
    setAnnounceMsg,
    t,
    updateSteps,
  ]);

  const deleteStep = useCallback(
    async (step: OnboardingStepRow) => {
      const parentId = step.onboarding_id;
      const { error: delErr } = await supabase.from("onboarding_steps").delete().eq("id", step.id);
      if (delErr) {
        reportDetailError(parentId, friendlyError(delErr, t));
        reportClientError("onboarding", "delete_step", delErr);
        return;
      }
      const nextRows = detailSteps.filter((s) => s.id !== step.id);
      updateSteps(parentId, () => nextRows);
      setAnnounceMsg(t("announceStepDeleted"));
      // Focus would otherwise land on <body> when the focused row unmounts. Move it to the stable steps
      // heading so a keyboard or screen-reader user is not dropped to the top of the document.
      requestAnimationFrame(() => document.getElementById("onboarding-steps-heading")?.focus());
      setProgressFrom(parentId, nextRows);
      if (statusWouldChange(parentId, nextRows)) {
        const after = await refreshRow(parentId);
        if (after) void refreshStats();
      }
    },
    [
      supabase,
      detailSteps,
      setProgressFrom,
      refreshRow,
      refreshStats,
      statusWouldChange,
      setAnnounceMsg,
      t,
      updateSteps,
      reportDetailError,
    ]
  );

  /** Swap this step's sort_order with its neighbour's, in ONE statement (00029 C).
   *
   *  It used to be two UPDATEs. If the first landed and the second failed, both rows held the same
   *  sort_order: the display stayed stable (the read has an id tiebreaker) but the user's move was silently
   *  half-applied, and nothing said so. A single `UPDATE … CASE` inside the RPC cannot half-apply. The
   *  server list is still re-read on failure, because a failed swap may have been a lost race rather than a
   *  no-op and local rows are then a guess.
   *
   *  The reorder buttons use aria-disabled rather than the disabled attribute (see the render), so the
   *  control the user just activated keeps focus while the writes are in flight — a real `disabled` mid-write
   *  makes the browser blur it and drops focus to <body>, so a keyboard user resumes from the top of the
   *  document after every move. The in-flight state is therefore enforced HERE, by this early return. */
  const moveStep = useCallback(
    async (index: number, direction: -1 | 1) => {
      const target = index + direction;
      if (target < 0 || target >= detailSteps.length) return;
      const a = detailSteps[index];
      const b = detailSteps[target];
      if (busyStepIds.has(a.id) || busyStepIds.has(b.id)) return;
      const parentId = a.onboarding_id;

      setBusyStepIds((prev) => new Set(prev).add(a.id).add(b.id));
      const reordered = [...detailSteps];
      reordered[index] = { ...b, sort_order: a.sort_order };
      reordered[target] = { ...a, sort_order: b.sort_order };
      updateSteps(parentId, () => reordered);

      const { error: swapErr } = await supabase.rpc("swap_onboarding_step_order", {
        p_a: a.id,
        p_b: b.id,
      });

      setBusyStepIds((prev) => {
        const n = new Set(prev);
        n.delete(a.id);
        n.delete(b.id);
        return n;
      });

      if (swapErr) {
        reportDetailError(parentId, friendlyError(swapErr, t));
        reportClientError("onboarding", "move_step", swapErr);
        try {
          const rows = await getOnboardingSteps(supabase, parentId);
          updateSteps(parentId, () => rows);
        } catch {
          /* the banner above already reports the failure */
        }
        return;
      }
      // A reorder changes nothing visible to a screen reader unless it is said out loud.
      setAnnounceMsg(t("announceStepMoved"));
    },
    [detailSteps, busyStepIds, supabase, t, updateSteps, reportDetailError, setAnnounceMsg]
  );

  const deleteOnboarding = useCallback(
    async (row: OnboardingRow) => {
      setActionError(null);
      const { error: delErr } = await supabase.from("onboarding").delete().eq("id", row.id);
      if (delErr) {
        // NOT `setError`: that state gates the list render, so a failed delete would replace a healthy list
        // with a full-page error — and from the detail view (which stays open, because setSelectedId(null)
        // is on the success path) it would not render at all, so the confirm would just close and nothing
        // would happen.
        setActionError(friendlyError(delErr, t));
        reportClientError("onboarding", "delete", delErr);
        return;
      }
      setOnboardings((prev) => prev.filter((o) => o.id !== row.id));
      setProgressRows((prev) => prev.filter((r) => r.onboarding_id !== row.id));
      setSelectedId(null);
      setAnnounceMsg(t("announceDeleted"));
      requestAnimationFrame(() => document.getElementById("onboarding-list-heading")?.focus());
      // The KPI cards are a firm-wide aggregate, so they are now one delete stale.
      void refreshStats();
    },
    [supabase, setAnnounceMsg, t, refreshStats]
  );

  const askDeleteOnboarding = useCallback(
    (row: OnboardingRow) => {
      const client = row.client_id ? clientById.get(row.client_id) : null;
      setConfirmState({
        title: t("deleteOnboardingTitle"),
        body: t("deleteOnboardingBody", { name: client ? localizedName(client, locale) : t("unknownClient") }),
        confirmLabel: tCommon("delete"),
        onConfirm: () => {
          setConfirmState(null);
          void deleteOnboarding(row);
        },
      });
    },
    [clientById, locale, t, tCommon, deleteOnboarding]
  );

  const askDeleteStep = useCallback(
    (step: OnboardingStepRow) => {
      setConfirmState({
        title: t("deleteStepTitle"),
        body: t("deleteStepBody", { title: localizedStepTitle(step, locale) }),
        confirmLabel: tCommon("delete"),
        onConfirm: () => {
          setConfirmState(null);
          void deleteStep(step);
        },
      });
    },
    [t, tCommon, locale, deleteStep]
  );

  // --- render ---------------------------------------------------------------------------------

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* PERSISTENT live region: it must not unmount when the detail view replaces the list, or the screen
          reader goes silent at the exact moment a step is ticked. */}
      <div className="sr-only" role="status" aria-live="polite">
        {announce}
      </div>

      {migrationRequired && (
        <div
          role="alert"
          className="flex items-start gap-2 text-sm rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
        >
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span>{t("errorMigrationRequired")}</span>
        </div>
      )}

      {/* A MUTATION failure renders here, above the list/detail switch, so it is visible from whichever
          surface raised it. Routing it into `error` would blank the list instead. */}
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 text-sm rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
        >
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span className="flex-1">{actionError}</span>
          <Button variant="ghost" size="sm" onClick={() => setActionError(null)}>
            {tCommon("close")}
          </Button>
        </div>
      )}

      {selected ? (
        <DetailView
          row={selected}
          steps={detailSteps}
          progress={detailProgress}
          loading={detailLoading}
          error={detailError}
          busyStepIds={busyStepIds}
          locale={locale}
          BackIcon={BackIcon}
          clientName={
            selected.client_id
              ? localizedName(clientById.get(selected.client_id) ?? null, locale)
              : ""
          }
          ownerLine={ownerLine(selected.assigned_to)}
          templateName={templateLabel(selected)}
          statusLabel={statusLabel}
          profileLabel={profileLabel}
          onBack={() => setSelectedId(null)}
          onToggle={toggleStep}
          onAddStep={openAddStep}
          onEditStep={openEditStep}
          onDeleteStep={askDeleteStep}
          onMoveStep={moveStep}
          onDelete={() => askDeleteOnboarding(selected)}
          onRetrySteps={retrySteps}
          t={t}
          tCommon={tCommon}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-serif" id="onboarding-list-heading" tabIndex={-1}>
                {t("title")}
              </h1>
              <p className="text-muted-foreground text-sm mt-1">{t("subtitle")}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/${locale}/onboarding/templates`}>
                  <Settings2 className="w-4 h-4 me-2" aria-hidden="true" />
                  {t("manageTemplates")}
                </Link>
              </Button>
              <Button
                size="sm"
                className="bg-[#000000] hover:bg-[#111111] text-white"
                onClick={() => {
                  resetCreateForm();
                  setCreateOpen(true);
                }}
              >
                <Plus className="w-4 h-4 me-2" aria-hidden="true" />
                {t("newOnboarding")}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label={t("statInProgress")} value={shownStats?.in_progress} />
            <StatCard
              label={t("statAvgTime")}
              value={shownStats?.avg_days ?? undefined}
              format={(v) => t("daysValue", { days: v })}
            />
            <StatCard
              label={t("statCompletionRate")}
              value={rate ?? undefined}
              format={(v) => t("pctValue", { pct: v })}
              tone="positive"
            />
            <StatCard label={t("statCompleted")} value={shownStats?.completed} />
          </div>

          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
          />

          {loading ? (
            <div
              role="status"
              className="flex items-center justify-center py-16 text-muted-foreground"
            >
              <Loader2 className="w-5 h-5 animate-spin me-2" aria-hidden="true" />
              {tCommon("loading")}
            </div>
          ) : error ? (
            <div className="text-center py-16">
              <p role="alert" className="text-red-600 dark:text-red-400 text-sm mb-3">
                {error}
              </p>
              <Button variant="outline" size="sm" onClick={() => load()}>
                {tCommon("retry")}
              </Button>
            </div>
          ) : onboardings.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <ListChecks className="w-8 h-8 mx-auto mb-3 opacity-40" aria-hidden="true" />
              <p className="text-sm">{t("noOnboardings")}</p>
              <p className="text-xs mt-1">{t("noOnboardingsHint")}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Never let a capped list read as the whole set: the KPI cards above are firm-wide, so
                  "Completed 250" beside 200 rows needs an explanation, and a search that cannot reach past
                  the cap would otherwise report "no match" for a checklist that exists.
                  Rendered ABOVE the no-results branch, not inside the results one: the case this warning
                  exists for is precisely a search that found nothing because the match sits past the cap,
                  and while it lived in the other branch that was the one case it never appeared in. */}
              {!haveAllRows && (
                <p role="status" className="text-xs text-muted-foreground">
                  {t("listTruncated", { count: ONBOARDINGS_FETCH_LIMIT })}
                </p>
              )}
              {filtered.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  <p className="text-sm">{t("noSearchResults")}</p>
                </div>
              ) : filtered.map((o) => {
                const p = progressById.get(o.id);
                const client = o.client_id ? clientById.get(o.client_id) : null;
                const clientName = client ? localizedName(client, locale) : t("unknownClient");
                const pct = p ? progressPct(p) : 0;
                return (
                  <Card key={o.id} className="transition-shadow hover:shadow-md">
                    <CardContent className="pt-4">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <button
                          type="button"
                          className="text-start flex-1 min-w-0"
                          onClick={() => {
                            setSelectedId(o.id);
                            // The whole list — including this button — unmounts, so focus would fall to
                            // <body> and a screen-reader user would get no signal that the view changed.
                            requestAnimationFrame(() =>
                              document.getElementById("onboarding-detail-heading")?.focus()
                            );
                          }}
                        >
                          {/* SOURCE CONTENT: a client name may be Arabic on /en or Latin on /ar. */}
                          <p
                            className="font-medium truncate"
                            dir={contentDir(clientName)}
                            lang={contentLang(clientName)}
                          >
                            {clientName}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {ownerLine(o.assigned_to)}
                            {" · "}
                            {t("startedOn", { date: startedLabel(o, locale) })}
                          </p>
                        </button>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <StatusBadge status={o.status} label={statusLabel(o.status)} />
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`${t("deleteOnboarding")}: ${clientName}`}
                            title={t("deleteOnboarding")}
                            onClick={() => askDeleteOnboarding(o)}
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {/* value={null} when the progress read failed: Base UI then reports an
                            indeterminate bar rather than announcing "0%" for a number we do not have. The
                            label names the CLIENT, so a screen-reader user moving down the list can tell
                            whose progress each bar is. */}
                        <Progress
                          value={p ? pct : null}
                          className="flex-1 [&_[data-slot=progress-track]]:h-2"
                          aria-label={`${t("title")}: ${clientName}`}
                        />
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {p ? t("progressOf", { done: p.done, total: p.total }) : "—"}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ---------------------------------------------------------------- create dialog */}
      <Dialog open={createOpen} onOpenChange={(open) => !open && closeCreate()}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("createTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="onboarding-client-search">{t("selectClient")}</Label>
              <Input
                id="onboarding-client-search"
                value={pickedClient ? localizedName(pickedClient, locale) : clientQuery}
                onChange={(e) => {
                  setPickedClient(null);
                  setClientQuery(e.target.value);
                }}
                placeholder={t("clientSearchPlaceholder")}
              />
              {!pickedClient && (
                <div className="max-h-40 overflow-y-auto rounded-md border divide-y">
                  {clientSearching ? (
                    <p role="status" className="p-3 text-sm text-muted-foreground flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      {tCommon("loading")}
                    </p>
                  ) : clientSearchFailed ? (
                    <p role="alert" className="p-3 text-sm text-red-600 dark:text-red-400">
                      {t("clientSearchFailed")}
                    </p>
                  ) : clientResults.length === 0 ? (
                    <p className="p-3 text-sm text-muted-foreground">{t("noClientsFound")}</p>
                  ) : (
                    clientResults.map((c) => {
                      const name = localizedName(c, locale);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          className="w-full text-start px-3 py-2 text-sm hover:bg-muted"
                          onClick={() => setPickedClient(c)}
                        >
                          {/* SOURCE CONTENT: client names are not pinned to the page language. */}
                          <span dir={contentDir(name)} lang={contentLang(name)}>
                            {name}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>{t("template")}</Label>
              <Select
                items={templateItems}
                value={pickedTemplateId}
                onValueChange={(v) => setTemplateChoice((v as string) ?? BUILT_IN_TEMPLATE_ID)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={BUILT_IN_TEMPLATE_ID}>
                    {locale === "ar" ? BUILT_IN_TEMPLATE_NAME_AR : BUILT_IN_TEMPLATE_NAME_EN}
                  </SelectItem>
                  {templates.map((tpl) => (
                    <SelectItem key={tpl.id} value={tpl.id}>
                      {localizedName({ name_en: tpl.name_en, name_ar: tpl.name_ar }, locale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {pickedTemplateId === BUILT_IN_TEMPLATE_ID
                  ? t("builtInHint", { count: BUILT_IN_TEMPLATE_STEPS.length })
                  : t("templateHint")}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="onboarding-start-date">{t("startDate")}</Label>
                <Input
                  id="onboarding-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>{t("assignLawyer")}</Label>
                <Select
                  items={assigneeItems}
                  value={pickedAssignee}
                  onValueChange={(v) => setPickedAssignee((v as string) ?? "")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">{t("unassigned")}</SelectItem>
                    {activeProfiles.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {(locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en) || ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {createError && (
              <div
                role="alert"
                className="flex items-start gap-2 text-sm rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
              >
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
                <span>{createError}</span>
              </div>
            )}
          </div>
          <DialogFooter className="gap-3 sm:gap-3">
            <Button
              className="flex-1 bg-[#000000] hover:bg-[#111111] text-white"
              disabled={creating || !pickedClient}
              onClick={handleCreate}
            >
              {creating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin me-2" aria-hidden="true" />
                  {t("creating")}
                </>
              ) : (
                t("createButton")
              )}
            </Button>
            <Button variant="outline" onClick={closeCreate}>
              {tCommon("cancel")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------------------------------------------------------------- step dialog */}
      <Dialog open={stepDialogOpen} onOpenChange={(open) => !open && setStepDialogOpen(false)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingStep ? t("editStepTitle") : t("addStepTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="step-title-en">{t("stepTitleEn")}</Label>
              <Input
                id="step-title-en"
                dir="ltr"
                maxLength={200}
                value={stepForm.title}
                onChange={(e) => setStepForm({ ...stepForm, title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="step-title-ar">{t("stepTitleAr")}</Label>
              <Input
                id="step-title-ar"
                dir="rtl"
                maxLength={200}
                value={stepForm.title_ar}
                onChange={(e) => setStepForm({ ...stepForm, title_ar: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="step-due">{t("stepDue")}</Label>
                <Input
                  id="step-due"
                  type="date"
                  value={stepForm.due_date}
                  onChange={(e) => setStepForm({ ...stepForm, due_date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>{t("stepAssignee")}</Label>
                <Select
                  items={assigneeItems}
                  value={stepForm.assigned_to}
                  onValueChange={(v) => setStepForm({ ...stepForm, assigned_to: (v as string) ?? "" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">{t("unassigned")}</SelectItem>
                    {activeProfiles.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {(locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en) || ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="step-notes">{t("stepNotes")}</Label>
              <Textarea
                id="step-notes"
                rows={3}
                maxLength={1000}
                value={stepForm.notes}
                onChange={(e) => setStepForm({ ...stepForm, notes: e.target.value })}
              />
            </div>
            {stepError && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {stepError}
              </p>
            )}
          </div>
          <DialogFooter className="gap-3 sm:gap-3">
            <Button
              className="flex-1 bg-[#000000] hover:bg-[#111111] text-white"
              disabled={savingStep || (!stepForm.title.trim() && !stepForm.title_ar.trim())}
              onClick={saveStep}
            >
              {savingStep ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin me-2" aria-hidden="true" />
                  {t("saving")}
                </>
              ) : (
                tCommon("save")
              )}
            </Button>
            <Button variant="outline" onClick={() => setStepDialogOpen(false)}>
              {tCommon("cancel")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          body={confirmState.body}
          confirmLabel={confirmState.confirmLabel}
          cancelLabel={tCommon("cancel")}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Detail view
// ---------------------------------------------------------------------------------------------

function DetailView({
  row,
  steps,
  progress,
  loading,
  error,
  busyStepIds,
  locale,
  BackIcon,
  clientName,
  ownerLine,
  templateName,
  statusLabel,
  profileLabel,
  onBack,
  onToggle,
  onAddStep,
  onEditStep,
  onDeleteStep,
  onMoveStep,
  onDelete,
  onRetrySteps,
  t,
  tCommon,
}: {
  row: OnboardingRow;
  steps: OnboardingStepRow[];
  progress: { done: number; total: number; pct: number; complete: boolean };
  loading: boolean;
  error: string | null;
  busyStepIds: Set<string>;
  locale: string;
  BackIcon: typeof ArrowLeft;
  clientName: string;
  ownerLine: React.ReactNode;
  templateName: string;
  statusLabel: (s: string) => string;
  profileLabel: (id: string | null) => string | null;
  onBack: () => void;
  onToggle: (step: OnboardingStepRow) => void;
  onAddStep: () => void;
  onEditStep: (step: OnboardingStepRow) => void;
  onDeleteStep: (step: OnboardingStepRow) => void;
  onMoveStep: (index: number, direction: -1 | 1) => void;
  onDelete: () => void;
  onRetrySteps: () => void;
  t: ReturnType<typeof useTranslations>;
  tCommon: ReturnType<typeof useTranslations>;
}) {
  const shownClient = clientName || t("unknownClient");
  // Only meaningful once the steps are loaded — an empty list mid-load must not read as "room for more"
  // OR as "at the cap"; the button is already disabled while `loading` for its own reason.
  const atStepCap = steps.length >= MAX_STEPS_PER_ONBOARDING;
  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => {
          onBack();
          requestAnimationFrame(() => document.getElementById("onboarding-list-heading")?.focus());
        }}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <BackIcon className="w-4 h-4" aria-hidden="true" />
        {t("backToList")}
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {/* SOURCE CONTENT: the client's name follows its own script, not the page locale. */}
          <h1
            id="onboarding-detail-heading"
            tabIndex={-1}
            className="text-2xl font-serif truncate"
            dir={contentDir(shownClient)}
            lang={contentLang(shownClient)}
          >
            {shownClient}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {ownerLine}
            {" · "}
            {t("startedOn", { date: startedLabel(row, locale) })}
            {row.completed_at ? ` · ${t("completedOn", { date: formatTimestamp(row.completed_at, locale) })}` : ""}
          </p>
          {templateName && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {/* COMMENTARY label + SOURCE value: the template name may be in either language. */}
              {t("fromTemplate")}{" "}
              <span dir={contentDir(templateName)} lang={contentLang(templateName)}>
                {templateName}
              </span>
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={row.status} label={statusLabel(row.status)} />
          {/* Disabled until the steps are authoritative: nextSortOrder over an empty list returns 1, which
              would collide with the real first step and wedge the new one at the top permanently.
              Also disabled AT the cap: 00029 A now enforces the same 100 the create path always did, so
              offering a button whose write is guaranteed to fail would be a dead control. */}
          <Button
            variant="outline"
            size="sm"
            disabled={loading || !!error || atStepCap}
            title={atStepCap ? t("stepCapReached", { count: MAX_STEPS_PER_ONBOARDING }) : undefined}
            onClick={onAddStep}
          >
            <Plus className="w-4 h-4 me-2" aria-hidden="true" />
            {t("addStep")}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`${t("deleteOnboarding")}: ${shownClient}`}
            title={t("deleteOnboarding")}
            onClick={onDelete}
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* The steps are the source of this number, so until they are loaded (or when they failed to load)
          there is no number — an empty bar reading "0 of 0" presents an untouched intake, which for a
          9-of-12 checklist is the opposite of the truth. */}
      <div className="flex items-center gap-4">
        <Progress
          value={loading || error ? null : progress.pct}
          className="flex-1 [&_[data-slot=progress-track]]:h-2"
          aria-label={`${t("title")}: ${shownClient}`}
        />
        <span className="text-sm font-medium tabular-nums">
          {loading || error ? "—" : t("progressOf", { done: progress.done, total: progress.total })}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 text-sm rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
        >
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <Card>
        <CardContent className="pt-4">
          {/* The post-delete focus target. It is the heading itself (so landing on it conveys the heading
              role) and keeps a visible focus ring — `outline-none` would leave a sighted keyboard user with
              no idea where focus went. */}
          <h2
            id="onboarding-steps-heading"
            tabIndex={-1}
            className="text-sm font-semibold mb-3 focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            {t("stepsHeading")}
          </h2>

          {/* Say WHY Add step is disabled. A `title` tooltip alone never reaches a touch or keyboard user,
              and a control that is simply greyed out with no reason is the kind of dead end this feature's
              review has repeatedly called out. */}
          {atStepCap && !loading && !error && (
            <p role="status" className="text-xs text-muted-foreground mb-3">
              {t("stepCapReached", { count: MAX_STEPS_PER_ONBOARDING })}
            </p>
          )}

          {loading ? (
            <p role="status" className="text-sm text-muted-foreground flex items-center gap-2 py-6">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              {tCommon("loading")}
            </p>
          ) : error ? (
            // A failed read must not fall through to the empty state: "this checklist has no steps yet",
            // with an Add-step call to action, is a positive claim about data we do not have.
            <div className="py-8 text-center">
              <p className="text-sm text-red-600 dark:text-red-400 mb-3">{error}</p>
              <Button variant="outline" size="sm" onClick={onRetrySteps}>
                {tCommon("retry")}
              </Button>
            </div>
          ) : steps.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              <p className="text-sm">{t("noSteps")}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={onAddStep}>
                <Plus className="w-4 h-4 me-2" aria-hidden="true" />
                {t("addStep")}
              </Button>
            </div>
          ) : (
            <ul className="space-y-1">
              {steps.map((step, index) => {
                const title = localizedStepTitle(step, locale);
                // null = assigned to an id we could not resolve. Rendering nothing would read as
                // "unassigned", which is a claim about the data rather than about the read.
                const resolved = profileLabel(step.assigned_to);
                const assignee = resolved === null ? t("assigneeUnknown") : resolved;
                const busy = busyStepIds.has(step.id);
                return (
                  <li
                    key={step.id}
                    className={`flex items-start gap-3 p-2.5 rounded-md ${
                      step.completed
                        ? "bg-emerald-50/60 dark:bg-emerald-950/30"
                        : "hover:bg-muted/50"
                    }`}
                  >
                    <Checkbox
                      id={`step-${step.id}`}
                      checked={step.completed}
                      disabled={busy}
                      onCheckedChange={() => onToggle(step)}
                      className="mt-0.5"
                    />
                    <div className="flex-1 min-w-0">
                      <label
                        htmlFor={`step-${step.id}`}
                        className={`text-sm block cursor-pointer ${
                          step.completed ? "text-muted-foreground line-through" : "text-foreground"
                        }`}
                        // SOURCE CONTENT: a firm authors step titles in its own language.
                        dir={contentDir(title)}
                        lang={contentLang(title)}
                      >
                        {title}
                      </label>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] text-muted-foreground">
                        {assignee && (
                          <span className="inline-flex items-center gap-1">
                            <UserRound className="w-3 h-3" aria-hidden="true" />
                            <span dir={contentDir(assignee)} lang={contentLang(assignee)}>
                              {assignee}
                            </span>
                          </span>
                        )}
                        {step.due_date && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="w-3 h-3" aria-hidden="true" />
                            {formatIsoDay(step.due_date, locale)}
                          </span>
                        )}
                        {step.notes && (
                          <span className="inline-flex items-center gap-1">
                            <StickyNote className="w-3 h-3" aria-hidden="true" />
                            <span
                              className="truncate max-w-[16rem]"
                              dir={contentDir(step.notes)}
                              lang={contentLang(step.notes)}
                            >
                              {step.notes}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin me-1" aria-hidden="true" />}
                      {/* aria-disabled, NOT disabled: a real `disabled` applied mid-write makes the browser
                          blur the button the user just pressed, dropping focus to <body> — so a keyboard
                          user restarts from the top of the document after every move. The handler enforces
                          the same states with an early return. */}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-disabled={index === 0 || busy}
                        className={index === 0 || busy ? "opacity-50" : undefined}
                        aria-label={`${t("moveUp")}: ${title}`}
                        title={t("moveUp")}
                        onClick={() => {
                          if (index === 0 || busy) return;
                          onMoveStep(index, -1);
                        }}
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-disabled={index === steps.length - 1 || busy}
                        className={index === steps.length - 1 || busy ? "opacity-50" : undefined}
                        aria-label={`${t("moveDown")}: ${title}`}
                        title={t("moveDown")}
                        onClick={() => {
                          if (index === steps.length - 1 || busy) return;
                          onMoveStep(index, 1);
                        }}
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`${tCommon("edit")}: ${title}`}
                        title={tCommon("edit")}
                        onClick={() => onEditStep(step)}
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`${t("deleteStep")}: ${title}`}
                        title={t("deleteStep")}
                        onClick={() => onDeleteStep(step)}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Presentational helpers
// ---------------------------------------------------------------------------------------------

/** Status is never conveyed by colour alone — every badge pairs an icon with translated text. */
function StatusBadge({ status, label }: { status: string; label: string }) {
  const done = status === "completed";
  return (
    <Badge variant={done ? "secondary" : "outline"} className="gap-1">
      {done ? (
        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
      ) : (
        <CircleDashed className="w-3 h-3" aria-hidden="true" />
      )}
      {label}
    </Badge>
  );
}

/** An un-loaded number shows a dash, never a fabricated 0 — "not known yet" and "zero" are different. */
function StatCard({
  label,
  value,
  format,
  tone,
}: {
  label: string;
  value: number | undefined;
  format?: (v: number) => string;
  tone?: "positive";
}) {
  return (
    <Card>
      <CardContent className="pt-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p
          className={`text-xl font-semibold ${
            tone === "positive" && value !== undefined ? "text-emerald-600 dark:text-emerald-400" : ""
          }`}
        >
          {value === undefined ? "—" : format ? format(value) : value}
        </p>
      </CardContent>
    </Card>
  );
}


/** When the engagement started, for display.
 *
 *  Prefers `start_date` — the date the user actually chose, and the anchor the step due dates were computed
 *  from — so a backdated checklist does not claim to have started today next to a step due last week. Falls
 *  back to `created_at` for rows written before 00025 added the column. The two use different formatters
 *  because one is a DATE (must be read in UTC or it slips a day) and the other a timestamp. */
function startedLabel(row: { start_date: string | null; created_at: string }, locale: string): string {
  return row.start_date ? formatIsoDay(row.start_date, locale) : formatTimestamp(row.created_at, locale);
}

