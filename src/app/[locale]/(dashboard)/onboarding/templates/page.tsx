"use client";

// §5 CLIENT ONBOARDING — firm-editable checklist templates.
//
// The standard 12-step checklist is a BUILT-IN defined in src/lib/onboarding.ts, so this screen is purely
// additive: a firm that is happy with the standard list never has to come here, and a firm that wants its
// own sequence builds one (or duplicates the built-in and edits the copy).
//
// Template step titles are bilingual by COLUMN (title_en / title_ar), not by message file, because they are
// firm-authored CONTENT. A firm may author in one language only; the renderer falls back rather than showing
// an empty row.

import { useState, useEffect, useCallback, useMemo } from "react";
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
  AlertTriangle,
  Copy,
  Star,
  LayoutList,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  getOnboardingTemplates,
  getOnboardingTemplateSteps,
  getOnboardingTemplateStepCounts,
  getIsFirmAdmin,
  TEMPLATES_FETCH_LIMIT,
  localizedName,
} from "@/lib/supabase/queries";
import {
  BUILT_IN_COPY_NAME_AR,
  BUILT_IN_COPY_NAME_EN,
  BUILT_IN_TEMPLATE_STEPS,
  friendlyError,
  localizedTemplateStepTitle,
  nextSortOrder,
  type OnboardingTemplateRow,
  type OnboardingTemplateStepRow,
} from "@/lib/onboarding";
import { contentDir, contentLang } from "@/lib/ai/bidi";
import { useAnnouncer } from "@/lib/ui/announcer";
import { reportClientError } from "@/lib/ui/report-error";
import { ConfirmDialog, type ConfirmRequest } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function OnboardingTemplatesPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  return <TemplatesView key={locale} locale={locale} />;
}

const STEP_COLS = "id, template_id, title_en, title_ar, sort_order, default_due_offset_days";

type TemplateForm = { name_en: string; name_ar: string };
type StepForm = { title_en: string; title_ar: string; offset: string };

const EMPTY_TEMPLATE_FORM: TemplateForm = { name_en: "", name_ar: "" };
const EMPTY_STEP_FORM: StepForm = { title_en: "", title_ar: "", offset: "" };

/** Stable identity so the derived `steps` is not a new array on every render. */
const EMPTY_TEMPLATE_STEPS: OnboardingTemplateStepRow[] = [];

/** Matches create_onboarding_from_template's BETWEEN guard (00025 F). An offset outside it is DROPPED by
 *  the RPC, so storing one here would promise a due date the instantiated checklist never gets. */
const MAX_DUE_OFFSET_DAYS = 3650;

function TemplatesView({ locale }: { locale: string }) {
  const t = useTranslations("onboarding.templates");
  const tOnboarding = useTranslations("onboarding");
  const tCommon = useTranslations("common");
  const supabase = useMemo(() => createClient(), []);
  const isRtl = locale === "ar";

  const [templates, setTemplates] = useState<OnboardingTemplateRow[]>([]);
  const [stepCounts, setStepCounts] = useState<{ counts: Map<string, number>; exact: boolean }>({
    counts: new Map(),
    exact: true,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // As on the onboarding page: `error` gates the LIST render, so a failed write must not go through it.
  // Two people setting a different template as default at the same instant is an expected, retryable 23505
  // (00025 E.1) — it must not make the whole template list vanish behind a bare Retry button.
  const [actionError, setActionError] = useState<string | null>(null);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [truncated, setTruncated] = useState(false);
  // null = not read. Presentation only; 00029 D is what actually refuses a non-admin's write. Hiding the
  // control on a FAILED read would strip a real admin of a permission they have, so null shows it.
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Tagged with the template the rows belong to, and read derived — so a slow response for a
  // previously-opened template can never render under the current one, and "loading" is simply "no result
  // has arrived for this selection yet" rather than a second piece of state to keep in sync.
  const [stepData, setStepData] = useState<{ id: string; rows: OnboardingTemplateStepRow[] } | null>(null);
  const [stepsErrorState, setStepsErrorState] = useState<{ id: string; message: string } | null>(null);
  const [stepsReloadNonce, setStepsReloadNonce] = useState(0);

  const stepsMatch = !!selectedId && stepData?.id === selectedId;
  const stepsErrorMatch = !!selectedId && stepsErrorState?.id === selectedId;
  const steps = stepsMatch ? (stepData as { rows: OnboardingTemplateStepRow[] }).rows : EMPTY_TEMPLATE_STEPS;
  const stepsError = stepsErrorMatch ? (stepsErrorState as { message: string }).message : null;
  const stepsLoading = !!selectedId && !stepsMatch && !stepsErrorMatch;

  /** Replace the rows of one template, identified explicitly — a write that resolves after the user has
   *  switched templates must not land under the one now on screen. */
  const updateSteps = useCallback(
    (id: string, updater: (rows: OnboardingTemplateStepRow[]) => OnboardingTemplateStepRow[]) =>
      setStepData((prev) => (prev && prev.id === id ? { ...prev, rows: updater(prev.rows) } : prev)),
    []
  );
  const reportStepsError = useCallback(
    (id: string | null, message: string | null) =>
      setStepsErrorState(id && message ? { id, message } : null),
    []
  );
  const [busyStepIds, setBusyStepIds] = useState<Set<string>>(new Set());

  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<OnboardingTemplateRow | null>(null);
  const [templateForm, setTemplateForm] = useState<TemplateForm>({ ...EMPTY_TEMPLATE_FORM });
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);

  const [stepDialogOpen, setStepDialogOpen] = useState(false);
  const [editingStep, setEditingStep] = useState<OnboardingTemplateStepRow | null>(null);
  const [stepForm, setStepForm] = useState<StepForm>({ ...EMPTY_STEP_FORM });
  const [savingStep, setSavingStep] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  const [duplicating, setDuplicating] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmRequest | null>(null);
  const { message: announce, announce: setAnnounceMsg } = useAnnouncer();

  const selected = useMemo(
    () => templates.find((tpl) => tpl.id === selectedId) ?? null,
    [templates, selectedId]
  );

  // --- load -----------------------------------------------------------------------------------
  // Split in two on purpose. `fetchTemplates` READS and writes no state; `applyTemplates` writes state and
  // reads nothing. That lets the mount effect below run without a single synchronous state update in its
  // body — every write happens in a promise callback, which is the shape React actually wants for a
  // fetch-on-mount (and what react-hooks/set-state-in-effect is pointing at). The imperative `load` below
  // composes the same two halves for the retry button and post-write refreshes.
  const fetchTemplates = useCallback(async () => {
    const res = await getOnboardingTemplates(supabase);
    // One bounded round-trip for the counts, rather than a fetch per card. Every template is SEEDED with 0
    // so an empty template reads "No steps" rather than the dash this feature uses for "not loaded" — the
    // two states looked identical before, on the same card.
    const seeded = new Map<string, number>();
    let exact = true;
    if (res.rows.length) {
      const got = await getOnboardingTemplateStepCounts(supabase);
      exact = got.exact;
      for (const row of res.rows) seeded.set(row.id, got.counts.get(row.id) ?? 0);
    }
    return {
      rows: res.rows,
      migrationRequired: res.migrationRequired,
      truncated: res.truncated,
      counts: seeded,
      exact,
    };
  }, [supabase]);

  const applyTemplates = useCallback(
    (res: Awaited<ReturnType<typeof fetchTemplates>>) => {
      setTemplates(res.rows);
      setMigrationRequired(res.migrationRequired);
      setTruncated(res.truncated);
      setStepCounts({ counts: res.counts, exact: res.exact });
      // Cleared on SUCCESS, not only in a prologue: the mount path has no prologue, so without this a
      // failed first load followed by a successful retry would keep its banner.
      setError(null);
    },
    []
  );

  /** Imperative reload — the retry button and post-write refreshes, which DO want the spinner back. */
  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    return fetchTemplates()
      .then(applyTemplates)
      .catch((e) => {
        setError(friendlyError(e as { code?: string; message?: string }, t, "errorLoad"));
        reportClientError("onboarding_templates", "load", e as { code?: string; message?: string });
      })
      .finally(() => setLoading(false));
  }, [fetchTemplates, applyTemplates, t]);

  useEffect(() => {
    // Mount has nothing to set before the fetch: `loading` already starts true and `error` starts null.
    // `cancelled` covers an unmount mid-flight, so a resolved read cannot write to a gone component.
    let cancelled = false;
    fetchTemplates()
      .then((res) => {
        if (!cancelled) applyTemplates(res);
      })
      .catch((e) => {
        if (!cancelled) setError(friendlyError(e as { code?: string; message?: string }, t, "errorLoad"));
        reportClientError("onboarding_templates", "load", e as { code?: string; message?: string });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    // Who am I? Read separately and swallowed separately: failing to resolve the role must degrade the
    // "Set as default" affordance, never the template list.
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
  }, [fetchTemplates, applyTemplates, supabase, t]);

  useEffect(() => {
    if (!selectedId) return;
    const id = selectedId;
    let active = true;
    getOnboardingTemplateSteps(supabase, id)
      .then((rows) => {
        if (!active) return;
        setStepData({ id, rows });
        setStepsErrorState(null);
      })
      .catch((e) => {
        if (!active) return;
        setStepsErrorState({
          id,
          message: friendlyError(e as { code?: string; message?: string }, t, "errorLoad"),
        });
      });
    return () => {
      active = false;
    };
    // stepsReloadNonce is in the deps so Retry can re-run this for the same selection.
  }, [selectedId, supabase, t, stepsReloadNonce]);

  // --- template actions -----------------------------------------------------------------------
  const openNewTemplate = useCallback(() => {
    setEditingTemplate(null);
    setTemplateForm({ ...EMPTY_TEMPLATE_FORM });
    setTemplateError(null);
    setTemplateDialogOpen(true);
  }, []);

  const openEditTemplate = useCallback((tpl: OnboardingTemplateRow) => {
    setEditingTemplate(tpl);
    setTemplateForm({ name_en: tpl.name_en ?? "", name_ar: tpl.name_ar ?? "" });
    setTemplateError(null);
    setTemplateDialogOpen(true);
  }, []);

  const saveTemplate = useCallback(async () => {
    if (savingTemplate) return;
    const nameEn = templateForm.name_en.trim();
    const nameAr = templateForm.name_ar.trim();
    // name_en is NOT NULL. Promote an Arabic-only name into it rather than refusing a firm that works in
    // Arabic — the same rule the step editor uses for titles.
    if (!nameEn && !nameAr) return;

    setSavingTemplate(true);
    setTemplateError(null);
    const payload = { name_en: nameEn || nameAr, name_ar: nameAr || null };

    if (editingTemplate) {
      const { data, error: upErr } = await supabase
        .from("onboarding_templates")
        .update(payload)
        .eq("id", editingTemplate.id)
        .select("id, name_en, name_ar, is_default, created_at")
        .single();
      setSavingTemplate(false);
      if (upErr) {
        setTemplateError(templateError_(upErr, t));
        return;
      }
      setTemplates((prev) =>
        prev.map((tpl) => (tpl.id === editingTemplate.id ? (data as OnboardingTemplateRow) : tpl))
      );
      setAnnounceMsg(t("announceSaved"));
    } else {
      const { data, error: insErr } = await supabase
        .from("onboarding_templates")
        .insert(payload)
        .select("id, name_en, name_ar, is_default, created_at")
        .single();
      setSavingTemplate(false);
      if (insErr) {
        setTemplateError(templateError_(insErr, t));
        return;
      }
      const row = data as OnboardingTemplateRow;
      setTemplates((prev) => [row, ...prev]);
      // Seed the count, exactly as load() does: a brand-new template has zero steps, and that is knowable —
      // leaving it unseeded renders "step count unavailable", which means something else entirely.
      setStepCounts((prev) => ({ counts: new Map(prev.counts).set(row.id, 0), exact: prev.exact }));
      setAnnounceMsg(t("announceCreated"));
      setSelectedId(row.id);
    }
    setTemplateDialogOpen(false);
  }, [savingTemplate, templateForm, editingTemplate, supabase, setAnnounceMsg, t]);

  const setDefault = useCallback(
    async (tpl: OnboardingTemplateRow) => {
      const { error: upErr } = await supabase
        .from("onboarding_templates")
        .update({ is_default: true })
        .eq("id", tpl.id);
      if (upErr) {
        setActionError(templateError_(upErr, t));
        reportClientError("onboarding_templates", "set_default", upErr);
        return;
      }
      // The database clears the previous default in a BEFORE trigger, so mirror that locally rather than
      // marking two rows default until the next reload.
      setTemplates((prev) => prev.map((row) => ({ ...row, is_default: row.id === tpl.id })));
      setAnnounceMsg(t("announceDefaultSet"));
    },
    [supabase, setAnnounceMsg, t]
  );

  const deleteTemplate = useCallback(
    async (tpl: OnboardingTemplateRow) => {
      const { error: delErr } = await supabase.from("onboarding_templates").delete().eq("id", tpl.id);
      if (delErr) {
        setActionError(templateError_(delErr, t));
        reportClientError("onboarding_templates", "delete", delErr);
        return;
      }
      setTemplates((prev) => prev.filter((row) => row.id !== tpl.id));
      setStepCounts((prev) => {
        const next = new Map(prev.counts);
        next.delete(tpl.id);
        return { counts: next, exact: prev.exact };
      });
      if (selectedId === tpl.id) setSelectedId(null);
      setAnnounceMsg(t("announceDeleted"));
      requestAnimationFrame(() => document.getElementById("templates-heading")?.focus());
    },
    [supabase, selectedId, setAnnounceMsg, t]
  );

  /** Copy the built-in checklist into an editable firm template.
   *
   *  Two writes rather than an RPC: unlike an onboarding, a template with no steps is a VALID state (an
   *  empty template you are about to fill), so a partial result is not a corrupt one. The parent is still
   *  removed if the steps fail, so the firm never silently ends up with a copy that is missing most of the
   *  checklist it asked for. */
  const duplicateBuiltIn = useCallback(async () => {
    if (duplicating) return;
    setDuplicating(true);
    setActionError(null);

    const { data, error: insErr } = await supabase
      .from("onboarding_templates")
      .insert({ name_en: BUILT_IN_COPY_NAME_EN, name_ar: BUILT_IN_COPY_NAME_AR })
      .select("id, name_en, name_ar, is_default, created_at")
      .single();
    if (insErr || !data) {
      setDuplicating(false);
      setActionError(templateError_(insErr, t));
        reportClientError("onboarding_templates", "duplicate", insErr);
      return;
    }
    const tpl = data as OnboardingTemplateRow;

    const { error: stepsErr } = await supabase.from("onboarding_template_steps").insert(
      BUILT_IN_TEMPLATE_STEPS.map((s, i) => ({
        template_id: tpl.id,
        title_en: s.titleEn,
        title_ar: s.titleAr,
        sort_order: i + 1,
        default_due_offset_days: s.dueOffsetDays,
      }))
    );
    if (stepsErr) {
      const { error: rollbackErr } = await supabase
        .from("onboarding_templates")
        .delete()
        .eq("id", tpl.id);
      setDuplicating(false);
      if (rollbackErr) {
        // A double fault. The empty template is real and visible, so say so rather than claiming nothing
        // happened — the comment above promises the parent is removed, and here it was not.
        setTemplates((prev) => [tpl, ...prev]);
        setStepCounts((prev) => ({ counts: new Map(prev.counts).set(tpl.id, 0), exact: prev.exact }));
      }
      setActionError(templateError_(stepsErr, t));
        reportClientError("onboarding_templates", "duplicate", stepsErr);
      return;
    }

    setDuplicating(false);
    setTemplates((prev) => [tpl, ...prev]);
    setStepCounts((prev) => ({
      counts: new Map(prev.counts).set(tpl.id, BUILT_IN_TEMPLATE_STEPS.length),
      exact: prev.exact,
    }));
    setAnnounceMsg(t("announceDuplicated"));
    setSelectedId(tpl.id);
  }, [duplicating, supabase, setAnnounceMsg, t]);

  // --- step actions ---------------------------------------------------------------------------
  const openAddStep = useCallback(() => {
    setEditingStep(null);
    setStepForm({ ...EMPTY_STEP_FORM });
    setStepError(null);
    setStepDialogOpen(true);
  }, []);

  const openEditStep = useCallback((step: OnboardingTemplateStepRow) => {
    setEditingStep(step);
    setStepForm({
      title_en: step.title_en ?? "",
      title_ar: step.title_ar ?? "",
      offset: step.default_due_offset_days == null ? "" : String(step.default_due_offset_days),
    });
    setStepError(null);
    setStepDialogOpen(true);
  }, []);

  const saveStep = useCallback(async () => {
    if (savingStep || !selectedId) return;
    const titleEn = stepForm.title_en.trim();
    const titleAr = stepForm.title_ar.trim();
    if (!titleEn && !titleAr) return;

    const rawOffset = stepForm.offset.trim();
    // Empty means "no default due date", which is NOT the same as day zero — `|| 0` here would silently
    // turn "leave it blank" into "due on the start date".
    const offset = rawOffset === "" ? null : Number.parseInt(rawOffset, 10);
    if (offset !== null && !Number.isFinite(offset)) {
      setStepError(t("errorOffset"));
      return;
    }
    // create_onboarding_from_template drops an offset outside this range rather than failing, so a value
    // stored beyond it would show here as a promised due date and produce none on every instantiated
    // checklist. Reject it at the point of entry instead of storing a promise the RPC will not keep.
    if (offset !== null && (offset < 0 || offset > MAX_DUE_OFFSET_DAYS)) {
      setStepError(t("errorOffsetRange"));
      return;
    }

    setSavingStep(true);
    setStepError(null);
    const payload = {
      title_en: titleEn || titleAr,
      title_ar: titleAr || null,
      default_due_offset_days: offset,
    };

    if (editingStep) {
      const { data, error: upErr } = await supabase
        .from("onboarding_template_steps")
        .update(payload)
        .eq("id", editingStep.id)
        .select(STEP_COLS)
        .single();
      setSavingStep(false);
      if (upErr) {
        setStepError(templateError_(upErr, t));
        return;
      }
      updateSteps(selectedId, (prev) =>
        prev.map((s) => (s.id === editingStep.id ? (data as OnboardingTemplateStepRow) : s))
      );
    } else {
      const { data, error: insErr } = await supabase
        .from("onboarding_template_steps")
        .insert({ template_id: selectedId, sort_order: nextSortOrder(steps), ...payload })
        .select(STEP_COLS)
        .single();
      setSavingStep(false);
      if (insErr) {
        setStepError(templateError_(insErr, t));
        return;
      }
      updateSteps(selectedId, (prev) => [...prev, data as OnboardingTemplateStepRow]);
      setStepCounts((prev) => ({
        counts: new Map(prev.counts).set(selectedId, (prev.counts.get(selectedId) ?? 0) + 1),
        exact: prev.exact,
      }));
    }
    setAnnounceMsg(t("announceStepSaved"));
    setStepDialogOpen(false);
  }, [savingStep, selectedId, stepForm, editingStep, supabase, steps, setAnnounceMsg, t, updateSteps]);

  const deleteStep = useCallback(
    async (step: OnboardingTemplateStepRow) => {
      const { error: delErr } = await supabase
        .from("onboarding_template_steps")
        .delete()
        .eq("id", step.id);
      if (delErr) {
        reportStepsError(step.template_id, templateError_(delErr, t));
        return;
      }
      updateSteps(step.template_id, (prev) => prev.filter((s) => s.id !== step.id));
      setStepCounts((prev) => ({
        counts: new Map(prev.counts).set(
          step.template_id,
          Math.max(0, (prev.counts.get(step.template_id) ?? 1) - 1)
        ),
        exact: prev.exact,
      }));
      setAnnounceMsg(t("announceStepDeleted"));
      requestAnimationFrame(() => document.getElementById("template-steps-heading")?.focus());
    },
    [supabase, setAnnounceMsg, t, updateSteps, reportStepsError]
  );

  const moveStep = useCallback(
    async (index: number, direction: -1 | 1) => {
      const target = index + direction;
      if (target < 0 || target >= steps.length) return;
      const a = steps[index];
      const b = steps[target];
      if (busyStepIds.has(a.id) || busyStepIds.has(b.id)) return;

      setBusyStepIds((prev) => new Set(prev).add(a.id).add(b.id));
      const reordered = [...steps];
      reordered[index] = { ...b, sort_order: a.sort_order };
      reordered[target] = { ...a, sort_order: b.sort_order };
      updateSteps(a.template_id, () => reordered);

      const first = await supabase
        .from("onboarding_template_steps")
        .update({ sort_order: b.sort_order })
        .eq("id", a.id);
      const second = first.error
        ? null
        : await supabase
            .from("onboarding_template_steps")
            .update({ sort_order: a.sort_order })
            .eq("id", b.id);

      setBusyStepIds((prev) => {
        const n = new Set(prev);
        n.delete(a.id);
        n.delete(b.id);
        return n;
      });

      if (first.error || second?.error) {
        reportStepsError(selectedId, templateError_(first.error ?? second?.error, t));
        if (selectedId) {
          try {
            const rows = await getOnboardingTemplateSteps(supabase, selectedId);
            updateSteps(a.template_id, () => rows);
          } catch {
            /* the banner already reports the failure */
          }
        }
        return;
      }
      setAnnounceMsg(t("announceStepMoved"));
    },
    [steps, busyStepIds, supabase, selectedId, t, updateSteps, reportStepsError, setAnnounceMsg]
  );

  const retrySteps = useCallback(() => {
    setStepsErrorState(null);
    setStepsReloadNonce((n) => n + 1);
  }, []);

  const askDeleteTemplate = useCallback(
    (tpl: OnboardingTemplateRow) => {
      setConfirmState({
        title: t("deleteTitle"),
        body: t("deleteBody", { name: localizedName(tpl, locale) }),
        confirmLabel: tCommon("delete"),
        onConfirm: () => {
          setConfirmState(null);
          void deleteTemplate(tpl);
        },
      });
    },
    [t, tCommon, locale, deleteTemplate]
  );

  const askDeleteStep = useCallback(
    (step: OnboardingTemplateStepRow) => {
      setConfirmState({
        title: t("deleteStepTitle"),
        body: t("deleteStepBody", { title: localizedTemplateStepTitle(step, locale) }),
        confirmLabel: tCommon("delete"),
        onConfirm: () => {
          setConfirmState(null);
          void deleteStep(step);
        },
      });
    },
    [t, tCommon, locale, deleteStep]
  );

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="sr-only" role="status" aria-live="polite">
        {announce}
      </div>

      <Button variant="ghost" size="sm" asChild className="-ms-2">
        <Link href={`/${locale}/onboarding`}>
          <BackIcon className="w-4 h-4 me-2" aria-hidden="true" />
          {t("backToOnboarding")}
        </Link>
      </Button>

      {migrationRequired && (
        <div
          role="alert"
          className="flex items-start gap-2 text-sm rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
        >
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span>{tOnboarding("errorMigrationRequired")}</span>
        </div>
      )}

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
        <StepsEditor
          template={selected}
          steps={steps}
          loading={stepsLoading}
          error={stepsError}
          busyStepIds={busyStepIds}
          locale={locale}
          BackIcon={BackIcon}
          onBack={() => setSelectedId(null)}
          onAddStep={openAddStep}
          onEditStep={openEditStep}
          onDeleteStep={askDeleteStep}
          onMoveStep={moveStep}
          onRetrySteps={retrySteps}
          t={t}
          tCommon={tCommon}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-serif" id="templates-heading" tabIndex={-1}>
                {t("title")}
              </h1>
              <p className="text-muted-foreground text-sm mt-1">{t("subtitle")}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={duplicating} onClick={duplicateBuiltIn}>
                {duplicating ? (
                  <Loader2 className="w-4 h-4 animate-spin me-2" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4 me-2" aria-hidden="true" />
                )}
                {t("duplicateBuiltIn")}
              </Button>
              <Button
                size="sm"
                className="bg-[#000000] hover:bg-[#111111] text-white"
                onClick={openNewTemplate}
              >
                <Plus className="w-4 h-4 me-2" aria-hidden="true" />
                {t("newTemplate")}
              </Button>
            </div>
          </div>

          <Card>
            <CardContent className="pt-4 space-y-2">
              <p className="text-sm text-muted-foreground">{t("builtInExplainer")}</p>
              {/* Say who may change the default BEFORE they look for a control that is not there. */}
              {isAdmin === false && (
                <p className="text-xs text-muted-foreground">{t("defaultAdminOnly")}</p>
              )}
              {/* This read is capped like every other one in the feature, and says so rather than
                  presenting a window as the whole set. */}
              {truncated && (
                <p role="status" className="text-xs text-muted-foreground">
                  {t("listTruncated", { count: TEMPLATES_FETCH_LIMIT })}
                </p>
              )}
            </CardContent>
          </Card>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 text-sm rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
            >
              <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div role="status" className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin me-2" aria-hidden="true" />
              {tCommon("loading")}
            </div>
          ) : error ? (
            // The banner above already says what went wrong; without this branch the EMPTY state renders
            // beside it, telling a firm that already has templates to create some.
            <div className="text-center py-16">
              <Button variant="outline" size="sm" onClick={() => load()}>
                {tCommon("retry")}
              </Button>
            </div>
          ) : templates.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <LayoutList className="w-8 h-8 mx-auto mb-3 opacity-40" aria-hidden="true" />
              <p className="text-sm">{t("empty")}</p>
              <p className="text-xs mt-1">{t("emptyHint")}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {templates.map((tpl) => {
                const name = localizedName(tpl, locale);
                const count = stepCounts.exact ? stepCounts.counts.get(tpl.id) : undefined;
                return (
                  <Card key={tpl.id}>
                    <CardContent className="pt-4">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          className="text-start flex-1 min-w-0"
                          onClick={() => {
                            setSelectedId(tpl.id);
                            requestAnimationFrame(() =>
                              document.getElementById("template-detail-heading")?.focus()
                            );
                          }}
                        >
                          <p
                            className="font-medium truncate"
                            dir={contentDir(name)}
                            lang={contentLang(name)}
                          >
                            {name}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {count === undefined ? t("stepCountUnknown") : t("stepCount", { count })}
                          </p>
                        </button>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {tpl.is_default ? (
                            <Badge variant="secondary" className="gap-1">
                              <Star className="w-3 h-3" aria-hidden="true" />
                              {t("defaultBadge")}
                            </Badge>
                          ) : (
                            // Which template is the default is FIRM configuration — it decides what every
                            // colleague gets — so 00029 D restricts it to an admin. `isAdmin === false` is
                            // the only value that hides the control: `null` means the role read failed, and
                            // hiding it then would strip a real admin of a permission they hold. The
                            // database is the enforcement point either way; this only avoids offering a
                            // button whose write is known to be refused.
                            isAdmin !== false && (
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`${t("setDefault")}: ${name}`}
                                onClick={() => setDefault(tpl)}
                              >
                                <Star className="w-3.5 h-3.5 me-1" aria-hidden="true" />
                                {t("setDefault")}
                              </Button>
                            )
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`${tCommon("edit")}: ${name}`}
                            title={tCommon("edit")}
                            onClick={() => openEditTemplate(tpl)}
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`${tCommon("delete")}: ${name}`}
                            title={tCommon("delete")}
                            onClick={() => askDeleteTemplate(tpl)}
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ---------------------------------------------------------------- template dialog */}
      <Dialog open={templateDialogOpen} onOpenChange={(open) => !open && setTemplateDialogOpen(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTemplate ? t("editTitle") : t("newTemplate")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tpl-name-en">{t("nameEn")}</Label>
              <Input
                id="tpl-name-en"
                dir="ltr"
                maxLength={120}
                value={templateForm.name_en}
                onChange={(e) => setTemplateForm({ ...templateForm, name_en: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tpl-name-ar">{t("nameAr")}</Label>
              <Input
                id="tpl-name-ar"
                dir="rtl"
                maxLength={120}
                value={templateForm.name_ar}
                onChange={(e) => setTemplateForm({ ...templateForm, name_ar: e.target.value })}
              />
            </div>
            {templateError && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {templateError}
              </p>
            )}
          </div>
          <DialogFooter className="gap-3 sm:gap-3">
            <Button
              className="flex-1 bg-[#000000] hover:bg-[#111111] text-white"
              disabled={
                savingTemplate || (!templateForm.name_en.trim() && !templateForm.name_ar.trim())
              }
              onClick={saveTemplate}
            >
              {savingTemplate ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin me-2" aria-hidden="true" />
                  {tOnboarding("saving")}
                </>
              ) : (
                tCommon("save")
              )}
            </Button>
            <Button variant="outline" onClick={() => setTemplateDialogOpen(false)}>
              {tCommon("cancel")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------------------------------------------------------------- step dialog */}
      <Dialog open={stepDialogOpen} onOpenChange={(open) => !open && setStepDialogOpen(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingStep ? t("editStepTitle") : t("addStepTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tpl-step-en">{t("stepTitleEn")}</Label>
              <Input
                id="tpl-step-en"
                dir="ltr"
                maxLength={200}
                value={stepForm.title_en}
                onChange={(e) => setStepForm({ ...stepForm, title_en: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tpl-step-ar">{t("stepTitleAr")}</Label>
              <Input
                id="tpl-step-ar"
                dir="rtl"
                maxLength={200}
                value={stepForm.title_ar}
                onChange={(e) => setStepForm({ ...stepForm, title_ar: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tpl-step-offset">{t("offsetLabel")}</Label>
              <Input
                id="tpl-step-offset"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_DUE_OFFSET_DAYS}
                value={stepForm.offset}
                onChange={(e) => setStepForm({ ...stepForm, offset: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">{t("offsetHint")}</p>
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
              disabled={savingStep || (!stepForm.title_en.trim() && !stepForm.title_ar.trim())}
              onClick={saveStep}
            >
              {savingStep ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin me-2" aria-hidden="true" />
                  {tOnboarding("saving")}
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

/** `errorDuplicate` names the one-default conflict specifically, so it is preferred over the shared
 *  mapper's generic `errorConflict` for a 23505 on this page. Everything else defers to the shared helper. */
function templateError_(
  err: { code?: string | null; message?: string } | null | undefined,
  t: ReturnType<typeof useTranslations>
): string {
  if (err?.code === "23505" && t.has("errorDuplicate")) return t("errorDuplicate");
  return friendlyError(err, t);
}

function StepsEditor({
  template,
  steps,
  loading,
  error,
  busyStepIds,
  locale,
  BackIcon,
  onBack,
  onAddStep,
  onEditStep,
  onDeleteStep,
  onMoveStep,
  onRetrySteps,
  t,
  tCommon,
}: {
  template: OnboardingTemplateRow;
  steps: OnboardingTemplateStepRow[];
  loading: boolean;
  error: string | null;
  busyStepIds: Set<string>;
  locale: string;
  BackIcon: typeof ArrowLeft;
  onBack: () => void;
  onAddStep: () => void;
  onEditStep: (step: OnboardingTemplateStepRow) => void;
  onDeleteStep: (step: OnboardingTemplateStepRow) => void;
  onMoveStep: (index: number, direction: -1 | 1) => void;
  onRetrySteps: () => void;
  t: ReturnType<typeof useTranslations>;
  tCommon: ReturnType<typeof useTranslations>;
}) {
  const name = localizedName(template, locale);
  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => {
          onBack();
          requestAnimationFrame(() => document.getElementById("templates-heading")?.focus());
        }}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <BackIcon className="w-4 h-4" aria-hidden="true" />
        {t("backToTemplates")}
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1
            id="template-detail-heading"
            tabIndex={-1}
            className="text-2xl font-serif truncate"
            dir={contentDir(name)}
            lang={contentLang(name)}
          >
            {name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{t("stepsSubtitle")}</p>
        </div>
        {/* Off until the steps are authoritative: nextSortOrder over an empty list returns 1, which would
            collide with the template's real first step. */}
        <Button variant="outline" size="sm" disabled={loading || !!error} onClick={onAddStep}>
          <Plus className="w-4 h-4 me-2" aria-hidden="true" />
          {t("addStep")}
        </Button>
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
          <h2
            id="template-steps-heading"
            tabIndex={-1}
            className="text-sm font-semibold mb-3 focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            {t("stepsHeading")}
          </h2>
          {loading ? (
            <p role="status" className="text-sm text-muted-foreground flex items-center gap-2 py-6">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              {tCommon("loading")}
            </p>
          ) : error ? (
            // A failed read must not fall through to "this template has no steps yet" with an Add-step call
            // to action: a firm told its 12-step template is empty re-enters the steps, and the template
            // then instantiates 24 into every new checklist.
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
            <ol className="space-y-1">
              {steps.map((step, index) => {
                const title = localizedTemplateStepTitle(step, locale);
                const busy = busyStepIds.has(step.id);
                return (
                  <li
                    key={step.id}
                    className="flex items-start gap-3 p-2.5 rounded-md hover:bg-muted/50"
                  >
                    <span className="text-xs text-muted-foreground tabular-nums mt-0.5 w-5 text-end">
                      {index + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm" dir={contentDir(title)} lang={contentLang(title)}>
                        {title}
                      </p>
                      {step.default_due_offset_days != null && (
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {t("dueAfter", { days: step.default_due_offset_days })}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin me-1" aria-hidden="true" />}
                      {/* aria-disabled, NOT disabled: a real `disabled` applied mid-write blurs the button
                          the user just pressed and drops focus to <body>. The handler enforces the same
                          states with an early return. */}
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
                        aria-label={`${tCommon("delete")}: ${title}`}
                        title={tCommon("delete")}
                        onClick={() => onDeleteStep(step)}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}


