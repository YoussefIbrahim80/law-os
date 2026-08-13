// Shared read helpers + row types for the migrated pages.
// These are thin SELECT helpers over the Supabase client — NOT an ORM/repository
// layer. Mutations (insert/update/delete) stay inline in each page so the data
// flow is explicit, per the project's "keep the code plain" rule. RLS scopes
// every read to the logged-in user's tenant, so callers never filter by tenant_id.

import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
// A VALUE import from @/lib/court-rules, not only a type one, and deliberately so: the back-reference read
// below has to build the same `source_key` prefix the attach path writes, and the only way that stays true
// through a later change to the key format is to call the function that defines it rather than re-spell it
// here. Mixed value/type in one statement, as src/lib/ai/email-to-case-ledger.ts does.
import {
  DEADLINE_SOURCE_FEATURE,
  deadlineSourceKey,
  type CaseDeadlineRow,
  type CourtRuleCalcRow,
  type CourtRuleRow,
} from "@/lib/court-rules";
import type {
  OnboardingProgressRow,
  OnboardingRow,
  OnboardingStepRow,
  OnboardingTemplateRow,
  OnboardingTemplateStepRow,
} from "@/lib/onboarding";

export interface LookupOption {
  id: string;
  code: string;
  name_en: string;
  name_ar: string | null;
}

export interface ClientOption {
  id: string;
  name_en: string;
  name_ar: string | null;
}

export interface ProfileOption {
  id: string;
  full_name_en: string;
  full_name_ar: string | null;
}

export interface OpponentOption {
  id: string;
  name_en: string;
  name_ar: string | null;
}

export interface BuildingOption {
  id: string;
  name: string;
  building_no: string;
}

export interface UnitOption {
  id: string;
  building_id: string;
  unit_no: string;
}

/** A Supabase FK embed (e.g. `case_type:case_type_id(name_en,name_ar)`) comes back as a
 *  single object OR a one-element array depending on how PostgREST infers the
 *  relationship. Normalize to one object (or null). Shared so the route and the page
 *  flatten embeds identically instead of each re-implementing the array/object check. */
export function firstEmbed<T>(embed: T | T[] | null | undefined): T | null {
  if (Array.isArray(embed)) return embed[0] ?? null;
  return embed ?? null;
}

/** Localize a lookup/entity name, falling back to English when the Arabic value is absent. */
export function localizedName(
  row: { name_en?: string | null; name_ar?: string | null } | null | undefined,
  locale: string
): string {
  if (!row) return "";
  if (locale === "ar") return row.name_ar || row.name_en || "";
  return row.name_en || "";
}

/** System + tenant case-type and court lookups (system rows have tenant_id IS NULL). */
export async function getLookups(supabase: SupabaseClient): Promise<{
  caseTypes: LookupOption[];
  courts: LookupOption[];
}> {
  const { data, error } = await supabase
    .from("lookup_codes")
    .select("id, category, code, name_en, name_ar")
    .in("category", ["case_type", "court"])
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) throw error;

  const rows = data ?? [];
  return {
    caseTypes: rows.filter((r) => r.category === "case_type"),
    courts: rows.filter((r) => r.category === "court"),
  };
}

export async function getClients(supabase: SupabaseClient): Promise<ClientOption[]> {
  const { data, error } = await supabase
    .from("clients")
    .select("id, name_en, name_ar")
    .order("name_en", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

/** Resolve a specific set of clients by id (shared by the case-summaries route + page so
 *  the `id, name_en, name_ar` -> ClientOption select contract lives in one place). The ids
 *  are deduped, and the `in.()` list is CHUNKED so a case list referencing many distinct
 *  clients can't blow past the GET URL / URI-length limit (414) the way one giant IN would.
 *  Returns a `{ data, error }` shape (not a throw) so callers can fold it into their own
 *  error handling — the route degrades grounding, the page degrades the client name. */
export async function getClientsByIds(
  supabase: SupabaseClient,
  ids: string[]
): Promise<{ data: ClientOption[]; error: PostgrestError | null }> {
  const unique = [...new Set(ids)];
  if (!unique.length) return { data: [], error: null };
  const CHUNK = 100; // ~100 UUIDs keeps the in.() query string well under typical URL caps
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += CHUNK) chunks.push(unique.slice(i, i + CHUNK));
  const results = await Promise.all(
    chunks.map((c) => supabase.from("clients").select("id, name_en, name_ar").in("id", c))
  );
  const firstErr = results.find((r) => r.error)?.error ?? null;
  if (firstErr) return { data: [], error: firstErr };
  return { data: results.flatMap((r) => (r.data ?? []) as ClientOption[]), error: null };
}

export async function getOpponents(supabase: SupabaseClient): Promise<OpponentOption[]> {
  const { data, error } = await supabase
    .from("opponents")
    .select("id, name_en, name_ar")
    .order("name_en", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function getProfiles(supabase: SupabaseClient): Promise<ProfileOption[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name_en, full_name_ar")
    .order("full_name_en", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function getBuildings(supabase: SupabaseClient): Promise<BuildingOption[]> {
  const { data, error } = await supabase
    .from("buildings")
    .select("id, name, building_no")
    .order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function getUnits(supabase: SupabaseClient): Promise<UnitOption[]> {
  const { data, error } = await supabase
    .from("units")
    .select("id, building_id, unit_no")
    .order("unit_no", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

type NameEmbed = { name_en: string; name_ar: string | null };

export interface CaseListItem {
  id: string;
  file_number: string;
  subject: string;
  status: string;
  tags: string[] | null;
  case_type: NameEmbed | NameEmbed[] | null;
}

/** Cases for the §7 case-classification selector + similar-case display. RLS scopes to the
 *  tenant. Pulls only the columns the page renders — never the heavy embedding/result blobs.
 *  `tags` is included so "Apply" can UNION confirmed chips into the case's existing tags. */
export const CASES_FETCH_LIMIT = 2000;
export async function getCases(supabase: SupabaseClient): Promise<CaseListItem[]> {
  // Explicit bound so the result can't silently truncate at PostgREST's db-max-rows cap (which
  // would also drop similar-case rows whose id then isn't in this loaded set). A tenant beyond this
  // count needs real pagination; we cap deterministically (newest first) rather than truncate blind.
  const { data, error } = await supabase
    .from("cases")
    .select("id, file_number, subject, status, tags, case_type:case_type_id(name_en,name_ar)")
    .order("created_at", { ascending: false })
    .limit(CASES_FETCH_LIMIT);
  if (error) throw error;
  return (data ?? []) as CaseListItem[];
}

/** Fetch specific cases by id, with the SAME columns getCases returns. Used by the §7 similar-case
 *  panel: the kNN match RPC runs over the WHOLE embedding corpus, so it can return a similar case
 *  whose id falls OUTSIDE the newest-CASES_FETCH_LIMIT window getCases loaded — without this those
 *  rows would silently vanish from "Similar Past Cases". The id list is the bound (kNN returns a
 *  handful), so no extra row cap is needed. */
export async function getCasesByIds(
  supabase: SupabaseClient,
  ids: string[]
): Promise<CaseListItem[]> {
  if (!ids.length) return [];
  const { data, error } = await supabase
    .from("cases")
    .select("id, file_number, subject, status, tags, case_type:case_type_id(name_en,name_ar)")
    .in("id", ids);
  if (error) throw error;
  return (data ?? []) as CaseListItem[];
}

/** Server-side case search for the §7 selector, so a firm with more than CASES_FETCH_LIMIT cases can
 *  still reach ANY case (the old flat newest-2000 dropdown made older cases unselectable). Matches
 *  file_number / subject / case_uid via case-insensitive ilike, bounded to a small page; empty query
 *  returns the newest `limit`. RLS scopes to the tenant. */
export async function searchCases(
  supabase: SupabaseClient,
  query: string,
  limit = 25
): Promise<CaseListItem[]> {
  const cols = "id, file_number, subject, status, tags, case_type:case_type_id(name_en,name_ar)";
  // Strip the metacharacters that BROADEN the filter or break the or() syntax: `%` and `*` (PostgREST
  // rewrites `*` to `%` for an unquoted like/ilike value), plus `,` `(` `)`.
  // `_` is deliberately NOT stripped. It is SQL's single-character wildcard, but PostgREST offers no ESCAPE
  // clause, so removing it means a search for a literal "2026_501" silently matches nothing — a correctness
  // failure the user notices, traded against a one-character broadening they do not.
  const safe = query.replace(/[%,()*]/g, " ").trim();
  let builder = supabase.from("cases").select(cols);
  if (safe) {
    const pattern = `%${safe}%`;
    builder = builder.or(`file_number.ilike.${pattern},subject.ilike.${pattern},case_uid.ilike.${pattern}`);
  }
  const { data, error } = await builder.order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as CaseListItem[];
}

/** A profile that can be assigned work, carrying the flag the picker filters on. `getProfiles` above is
 *  unfiltered on purpose (several pages resolve a NAME from it, including a departed colleague's), so this
 *  is separate rather than a change to it: an assignee PICKER must not offer a deactivated lawyer, while a
 *  step already assigned to one must still render their name (§7's is_active rule, both directions). */
export interface AssignableProfile extends ProfileOption {
  /** Nullable: `profiles.is_active` is `BOOLEAN DEFAULT TRUE` with no NOT NULL (00001), so a NULL means the
   *  flag was never set on a current colleague — callers must test `!== false`, not truthiness. */
  is_active: boolean | null;
}

/**
 * Is the signed-in user an admin of their firm?
 *
 * Returns `null` when the answer could not be read — NOT `false`. The difference matters at the call site:
 * `false` means "we asked and you are not an admin", which justifies removing a control; `null` means the
 * read failed, and hiding a control on that basis would silently strip a real admin of a permission they
 * have. Callers show the control on `null` and let the database refuse the write (00029 D), which is where
 * the rule is actually enforced — this is presentation only.
 */
export async function getIsFirmAdmin(supabase: SupabaseClient): Promise<boolean | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (error || !data) return null;
  return (data as { role?: string }).role === "admin";
}

export async function getAssignableProfiles(supabase: SupabaseClient): Promise<AssignableProfile[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name_en, full_name_ar, is_active")
    .order("full_name_en", { ascending: true });
  if (error) throw error;
  return (data ?? []) as AssignableProfile[];
}

/** Server-side client search for the §5 onboarding client picker, mirroring `searchCases`. `getClients` is
 *  unbounded and unpaginated, so on a large firm it truncates at PostgREST's db-max-rows and the missing
 *  clients become unreachable from a flat dropdown. Empty query returns the first `limit` by name. */
export async function searchClients(
  supabase: SupabaseClient,
  query: string,
  limit = 25
): Promise<ClientOption[]> {
  // Same sanitizer class as searchCases, and `_` is left alone there for the same reason: a client named
  // "AL_FUTTAIM" must still be findable by typing it.
  const safe = query.replace(/[%,()*]/g, " ").trim();
  let builder = supabase.from("clients").select("id, name_en, name_ar");
  if (safe) {
    const pattern = `%${safe}%`;
    builder = builder.or(`name_en.ilike.${pattern},name_ar.ilike.${pattern}`);
  }
  const { data, error } = await builder.order("name_en", { ascending: true }).limit(limit);
  if (error) throw error;
  return (data ?? []) as ClientOption[];
}

// ---------------------------------------------------------------------------------------------
// §5 client onboarding
// ---------------------------------------------------------------------------------------------

/** Explicit bound, for the same reason as CASES_FETCH_LIMIT: an unbounded select truncates silently at
 *  PostgREST's row cap. A firm past this needs real pagination; capping newest-first is deterministic. */
export const ONBOARDINGS_FETCH_LIMIT = 200;

// One unbroken literal: supabase-js parses the select list at the TYPE level, so a concatenated string
// degrades the row type to GenericStringError and every field access becomes an error.
export const ONBOARDING_COLS =
  "id, client_id, template_id, template_name, template_name_ar, assigned_to, status, created_at, start_date, completed_at";
/** The 00002-era subset, for the tolerant retry below. */
const ONBOARDING_COLS_PRE_00025 = "id, client_id, template_name, status, created_at";

/** This firm's onboardings, newest first.
 *
 *  TOLERANT READ (the project's hand-applied-migration rule): assigned_to / completed_at / template_id are
 *  added by 00025, so before it is applied the full select fails with 42703. Rather than white-screen the
 *  page, retry with the 00002 columns and report `migrationRequired` so the caller can say so plainly.
 *  Writes stay strict — a half-migrated database must not silently accept a half-row. */
export async function getOnboardings(
  supabase: SupabaseClient
): Promise<{ rows: OnboardingRow[]; migrationRequired: boolean }> {
  const full = await supabase
    .from("onboarding")
    .select(ONBOARDING_COLS)
    .order("created_at", { ascending: false })
    .limit(ONBOARDINGS_FETCH_LIMIT);
  if (!full.error) {
    return { rows: (full.data ?? []) as OnboardingRow[], migrationRequired: false };
  }
  // Only the "column not applied yet" case is recoverable; anything else is a real failure and must
  // surface, or a transient error would masquerade as an un-migrated database forever.
  if (!isMissingColumnError(full.error)) throw full.error;

  const legacy = await supabase
    .from("onboarding")
    .select(ONBOARDING_COLS_PRE_00025)
    .order("created_at", { ascending: false })
    .limit(ONBOARDINGS_FETCH_LIMIT);
  if (legacy.error) throw legacy.error;
  const rows = ((legacy.data ?? []) as Record<string, unknown>[]).map((r) => ({
    ...r,
    template_id: null,
    template_name_ar: null,
    assigned_to: null,
    start_date: null,
    completed_at: null,
  })) as OnboardingRow[];
  return { rows, migrationRequired: true };
}

/** Per-checklist done/total for the list's progress bars, ONE row per onboarding.
 *
 *  Reads the `onboarding_progress` view (00025 G.1) rather than counting step rows in the browser. Counting
 *  client-side is not just heavier — Supabase ships PostgREST with `db-max-rows = 1000` by default and the
 *  truncation is SILENT, so a firm with ~84 twelve-step checklists would request 1200 step rows, receive
 *  1000, and render "0 of 0" for the ones that fell off the end: finished work displayed as untouched, with
 *  no error raised anywhere.
 *
 *  Falls back to counting step rows only when the VIEW is absent (00025 not applied), where the fallback's
 *  own cap is the lesser problem. Ids are chunked for the same URL-length reason as `getClientsByIds`. */
export async function getOnboardingProgress(
  supabase: SupabaseClient,
  onboardingIds: string[]
): Promise<OnboardingProgressRow[]> {
  const unique = [...new Set(onboardingIds)];
  if (!unique.length) return [];
  const CHUNK = 100;
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += CHUNK) chunks.push(unique.slice(i, i + CHUNK));

  const viewResults = await Promise.all(
    chunks.map((c) =>
      supabase.from("onboarding_progress").select("onboarding_id, total, done").in("onboarding_id", c)
    )
  );
  const viewErr = viewResults.find((r) => r.error)?.error;
  if (!viewErr) {
    return withZeroes(
      unique,
      viewResults.flatMap((r) =>
        ((r.data ?? []) as Record<string, unknown>[]).map((row) => ({
          onboarding_id: String(row.onboarding_id),
          // PostgREST returns bigint aggregates as strings.
          total: Number(row.total ?? 0),
          done: Number(row.done ?? 0),
        }))
      )
    );
  }
  // PGRST205 = view absent from the schema cache; 42P01 = undefined_table; 42501 = missing GRANT. All three
  // mean "the view is not usable here", which is recoverable. Anything else is a real failure and surfaces.
  if (viewErr.code !== "PGRST205" && viewErr.code !== "42P01" && viewErr.code !== "42501") throw viewErr;

  const rowResults = await Promise.all(
    chunks.map((c) =>
      supabase.from("onboarding_steps").select("onboarding_id, completed").in("onboarding_id", c)
    )
  );
  const rowErr = rowResults.find((r) => r.error)?.error;
  if (rowErr) throw rowErr;
  const byId = new Map<string, OnboardingProgressRow>();
  for (const r of rowResults) {
    for (const s of (r.data ?? []) as { onboarding_id: string; completed: boolean }[]) {
      const cur = byId.get(s.onboarding_id) ?? { onboarding_id: s.onboarding_id, total: 0, done: 0 };
      cur.total += 1;
      if (s.completed) cur.done += 1;
      byId.set(s.onboarding_id, cur);
    }
  }
  return withZeroes(unique, [...byId.values()]);
}

/** A checklist with no steps produces NO row in the view (and none in the fallback's GROUP BY either), so
 *  without this it comes back missing and the page renders "—" — "progress could not be read" — for a
 *  checklist whose progress is perfectly well known to be 0 of 0. A failed read still throws, so the
 *  not-loaded state stays distinguishable from an empty one. */
function withZeroes(ids: string[], rows: OnboardingProgressRow[]): OnboardingProgressRow[] {
  const seen = new Set(rows.map((r) => r.onboarding_id));
  return [...rows, ...ids.filter((id) => !seen.has(id)).map((id) => ({ onboarding_id: id, total: 0, done: 0 }))];
}

export const ONBOARDING_STEP_COLS =
  "id, onboarding_id, title, title_ar, sort_order, completed, completed_at, assigned_to, due_date, notes";

/** The full step rows for ONE checklist, in display order. `sort_order` has no unique constraint (a reorder
 *  swaps values and would deadlock against one), so `id` is the deterministic tiebreaker — without it two
 *  steps sharing an order would render in an undefined sequence that changes between reads. */
export async function getOnboardingSteps(
  supabase: SupabaseClient,
  onboardingId: string
): Promise<OnboardingStepRow[]> {
  const { data, error } = await supabase
    .from("onboarding_steps")
    .select(ONBOARDING_STEP_COLS)
    .eq("onboarding_id", onboardingId)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw error;
  return (data ?? []) as OnboardingStepRow[];
}

/** The firm's own checklist templates. Returns an empty list (not an error) when 00025 has not been applied
 *  — the built-in checklist is defined in code and still works, so the picker degrades to it alone. */
/** Bound on the templates read. Without an explicit limit PostgREST applies its own `db-max-rows` (1000 by
 *  default) and truncates SILENTLY — no error, no flag, nothing on screen. Every other read in this feature
 *  either fetches everything or says it did not, so this one states its cap and reports whether it hit it. */
export const TEMPLATES_FETCH_LIMIT = 200;

export async function getOnboardingTemplates(
  supabase: SupabaseClient
): Promise<{ rows: OnboardingTemplateRow[]; migrationRequired: boolean; truncated: boolean }> {
  const { data, error } = await supabase
    .from("onboarding_templates")
    .select("id, name_en, name_ar, is_default, created_at")
    .order("created_at", { ascending: false })
    .limit(TEMPLATES_FETCH_LIMIT);
  if (error) {
    // PGRST205 = table absent from the schema cache (00025 not applied), 42P01 = undefined_table, 42501 =
    // missing GRANT. All three mean "the templates table is not usable here", which is renderable — the
    // built-in checklist still works and the caller raises the migration banner. Letting 42501 through
    // instead would throw from the page's blocking load and blank the whole ONBOARDING list over a
    // permission problem on a secondary table. Anything else is a real failure and surfaces.
    if (error.code === "PGRST205" || error.code === "42P01" || error.code === "42501") {
      return { rows: [], migrationRequired: true, truncated: false };
    }
    throw error;
  }
  const rows = (data ?? []) as OnboardingTemplateRow[];
  return { rows, migrationRequired: false, truncated: rows.length >= TEMPLATES_FETCH_LIMIT };
}

/** How many template-step rows the counts query will read before it gives up on being exact. Well under
 *  PostgREST's 1000-row default cap, so a truncated answer is reported rather than silently under-counted. */
export const TEMPLATE_STEP_COUNT_SCAN_LIMIT = 900;

/** Step COUNTS per template for the list cards.
 *
 *  Selects only `template_id` (the titles are not needed to count them) and bounds the scan explicitly.
 *  `exact: false` in the result means the scan hit its limit, so the caller shows "unavailable" instead of a
 *  number that is quietly too low — a firm with 30 templates of 40 steps would otherwise see every card
 *  claim roughly 33. */
export async function getOnboardingTemplateStepCounts(
  supabase: SupabaseClient
): Promise<{ counts: Map<string, number>; exact: boolean }> {
  const { data, error } = await supabase
    .from("onboarding_template_steps")
    .select("template_id")
    .limit(TEMPLATE_STEP_COUNT_SCAN_LIMIT);
  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") return { counts: new Map(), exact: true };
    throw error;
  }
  const rows = (data ?? []) as { template_id: string }[];
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.template_id, (counts.get(r.template_id) ?? 0) + 1);
  return { counts, exact: rows.length < TEMPLATE_STEP_COUNT_SCAN_LIMIT };
}

/** ONE template's steps, in display order. (There was an optional-id branch that loaded every template's
 *  steps at once; it had no caller and no row bound, so it is gone — `getOnboardingTemplateStepCounts` is
 *  the bounded way to ask about all templates.) */
export async function getOnboardingTemplateSteps(
  supabase: SupabaseClient,
  templateId: string
): Promise<OnboardingTemplateStepRow[]> {
  const { data, error } = await supabase
    .from("onboarding_template_steps")
    .select("id, template_id, title_en, title_ar, sort_order, default_due_offset_days")
    .eq("template_id", templateId)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });
  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") return [];
    throw error;
  }
  return (data ?? []) as OnboardingTemplateStepRow[];
}

// ---------------------------------------------------------------------------------------------
// §3 court rules
// ---------------------------------------------------------------------------------------------

// One unbroken literal EACH, for the reason ONBOARDING_COLS is: supabase-js parses the select list at the
// TYPE level, and a concatenated string degrades the row type to GenericStringError — so the two lists below
// repeat their shared columns rather than being built from a fragment.
/** These lists are exported (through `courtRuleCols`), like ONBOARDING_COLS, because the rule editor selects
 *  the SAME columns back after a write and splices the row straight into state with no refetch. Keeping a
 *  second copy of this list in the page meant a column added to `CourtRuleRow` with only this file updated
 *  would render the just-saved card with an undefined field until a full reload — and the supabase client is
 *  untyped here, so nothing would catch it.
 *
 *  `updated_at` and `created_by` are both 00002-era columns (`court_rules` is created at 00002:197-211, with
 *  `created_by` at :208 and `updated_at` at :210 — narrowed from a 190-211 range that started inside the
 *  PRECEDING table's definition, so a reader following it landed on `case_deadlines`) that this list never
 *  asked for, and each is added here for a reason the page cannot solve on its own:
 *
 *  `updated_at` is what makes an optimistic-concurrency precondition POSSIBLE. Two lawyers editing the same
 *  firm rule in two tabs is not a hypothetical on a shared 500-rule catalogue, and today the second save
 *  wins silently — the first author's correction is gone with nothing on screen having reported a conflict.
 *  A precondition needs a token the client cannot forge and the server always moves: 00002 §5 puts a
 *  `set_updated_at` BEFORE UPDATE trigger on `court_rules`, so the value is written by the DATABASE on every
 *  update and the app never sends it. Selecting it is the whole prerequisite; the guarded write (`.eq(
 *  "updated_at", <the value the editor was opened on>)` and a zero-row result meaning "someone else saved
 *  first") belongs to the page, and is stage B's half.
 *
 *  `created_by` records WHO added a firm rule. On a catalogue where a rule's period drives a filing date,
 *  "who put this here and when was it last touched" is the difference between a correction someone can chase
 *  and an anonymous number nobody dares change. It is a profile id, not a name — resolving it is the
 *  caller's job, and an id that resolves to nothing must render as an em dash, never as "unknown" (see
 *  `localizedProfileName`).
 *
 *  Neither column widens the failure surface of this select: the tolerant read below already degrades the
 *  WHOLE list on 42703 because `jurisdiction`/`category`/`period_unit` are 00031 columns, so a database old
 *  enough to be missing anything here was already taking the fallback.
 *
 *  ⚠️ `subject` (00040) DOES widen it, and this is the one case where the sentence above stops being true —
 *  which is why this is no longer ONE list. A database sitting at 00039 has every other column here and
 *  would newly take the whole-list fallback for the sake of one nullable field — losing `jurisdiction`,
 *  which the page GROUPS BY, to gain a filter. 00039 and 00040 are listed in the runbook as a pair and are
 *  meant to be applied together (00039 alone also leaves the UI offering a Ras Al Khaimah tab the database
 *  will reject), but migrations here are pasted into the SQL editor one file at a time, so "meant to" is not
 *  a guarantee: the second paste can fail, be deferred, or land in an aborted transaction. The earlier note
 *  answered that with "if they are ever split, split this constant too" and left the work for later; it is
 *  taken now, because the window is one interrupted session wide. `subjectless` below is this list minus the
 *  one column, and `getFirmCourtRules` degrades onto it — so a missing `subject` costs the MATTER-TYPE
 *  FILTER and nothing else, the way `getCaseDeadlines` costs only the provenance chips.
 *
 *  ⚠️ THE LADDER USED TO COVER THE READ AND NOTHING ELSE, AND THAT WAS NOT A GAP IN THE COVERAGE — IT WAS A
 *  MISREADING OF WHAT A SELECT LIST DOES ON A WRITE. The paragraph that stood here said the write paths and
 *  the editor's concurrency re-read "keep selecting the full list through `COURT_RULE_COLS` and stay strict",
 *  on the reasoning `getOnboardings` gives: a half-migrated database must not silently accept a half-row, and
 *  a 42703 on save is a fault a lawyer needs to see. Both halves of that are wrong here.
 *
 *  PostgREST uses the select list as the statement's RETURNING clause. So `.insert(payload).select(full)`
 *  against a database without `subject` does not write a row and then fail to read part of it back — the
 *  WHOLE STATEMENT aborts with 42703/PGRST204 and NOTHING IS WRITTEN. On a 00039-without-00040 database the
 *  firm could therefore not create or edit a single rule, which is the exact dead end the split of this
 *  constant was made to cure, reintroduced one layer along by the thing that was meant to cure it. The
 *  `getOnboardings` reasoning is about a read whose row comes back short; it does not transfer to a write
 *  whose select list decides whether the write happens at all.
 *
 *  And the fault is not one a lawyer can act on. "Could not save" on every rule, forever, on a database whose
 *  rule LIST renders perfectly, reads as the feature being broken rather than as one migration being late.
 *
 *  So the tier is resolved ONCE, by the list read, and every other statement about `court_rules` asks for the
 *  SAME rung — `courtRuleCols` below is the one accessor, and the page threads the resolved tier to it. The
 *  strictness that is genuinely worth keeping is in the PAYLOAD, not the select list: the editor still omits
 *  `subject` only against positive evidence that the column is absent (`subjectAxis === "absent"`), and an
 *  unanswered read leaves the write strict and its 42703 visible. */
const COURT_RULE_SELECTS = {
  full: "id, title, title_ar, citation, source_url, jurisdiction, category, subject, period_value, period_unit, is_official, created_by, created_at, updated_at",
  /** The same list without `subject` — every column the cards, the editor, the search and the calculator
   *  actually read, all of them 00031-era or older. This is what a database at 00039-without-00040 gets. */
  subjectless:
    "id, title, title_ar, citation, source_url, jurisdiction, category, period_value, period_unit, is_official, created_by, created_at, updated_at",
} as const;

/** The top rung: what the tolerant read asks for FIRST, and what every other statement gets once that read
 *  has established the column is there. Exported because it names a specific rung in prose elsewhere; it is
 *  NOT the thing a call site should reach for, because a call site that hard-codes a rung is a call site that
 *  cannot agree with the read. Go through `courtRuleCols`. */
export const COURT_RULE_COLS = COURT_RULE_SELECTS.full;

/**
 * ⚠️ THE NARROWER RUNG, NOT THE UNION OF THE TWO, AND THAT IS FORCED BY THE SELECT-LIST PARSER.
 *
 * `CaseDeadlineSelect` above is a union of six literals and compiles, because the one client that uses it is
 * untyped — `SupabaseClient` with no schema generic, so `.select()` never parses anything. The court-rules
 * page holds a TYPED client, and there `.select()` resolves the list against the generated schema at the type
 * level. Handed a union it tries to parse the union itself and fails with
 * `ParserError<"Unexpected input: , updated_at">`, which is a compile error and not a runtime one.
 *
 * So the STATIC type is the subjectless list — the columns both rungs are guaranteed to return — while the
 * VALUE is whichever rung the caller asked for. That is the honest direction rather than a convenient one:
 * the type promises only what every rung delivers, and the runtime variability is carried where it already
 * was, by `CourtRuleListRow.subject` being OPTIONAL. A caller may not read `.subject` off the parsed row (it
 * would be claiming a column that may not have been asked for) and every caller already casts to
 * `CourtRuleListRow`, whose three-state docblock is the whole answer to that question.
 */
export type CourtRuleSelect = typeof COURT_RULE_SELECTS.subjectless;

/**
 * THE ONE PLACE THAT DECIDES WHICH RUNG A `court_rules` STATEMENT ASKS FOR — the list read, the editor's
 * open-time re-read, the insert, the guarded update and the PGRST116 re-read all come through here.
 *
 * `subjectReadable` is a fact about the SCHEMA and comes from the list read's `subjectAvailable`, carried by
 * the page as `subjectAxis`. It is deliberately NOT re-derived per call site: five statements each deciding
 * for themselves is five chances to disagree, and the way they disagreed was that the read degraded while the
 * writes did not, so a database missing 00040 rendered every rule and could save none of them.
 *
 * ⚠️ Pass `true` when nothing is known. Silently dropping a column is only defensible against POSITIVE
 * evidence that it is absent — a select that came back only after the column was removed from it. An
 * unanswered read (42501, a database behind 00031, the table out of reach) is not that evidence, and asking
 * for the full list there keeps a genuine 42703 visible instead of papering it over.
 */
export function courtRuleCols(subjectReadable: boolean): CourtRuleSelect {
  // The cast is the whole of what `CourtRuleSelect` documents: the runtime value is the full list when the
  // column is readable, and the declared type is the rung both share. Widening to `string` instead would
  // degrade the parsed row to `GenericStringError` and turn every field access into an error.
  return (subjectReadable ? COURT_RULE_SELECTS.full : COURT_RULE_SELECTS.subjectless) as CourtRuleSelect;
}

/** A `court_rules` row as THIS file selects it: `CourtRuleRow` plus the two columns COURT_RULE_COLS adds,
 *  with `subject` re-declared OPTIONAL.
 *
 *  Stated as an INTERSECTION rather than an `extends` interface on purpose. `CourtRuleRow` lives in
 *  src/lib/court-rules.ts and is likely to grow the same two fields there; an interface that re-declared
 *  them would then have to match that declaration exactly or fail to compile, while an intersection simply
 *  narrows to whichever type is more specific.
 *
 *  The `Omit` is not tidying. `getFirmCourtRules` can return rows read through `subjectless`, which carry no
 *  `subject` KEY AT ALL, and the three states are three different claims:
 *    • a value       — the firm classified this rule;
 *    • `null`        — the firm never said (00040 adds the column bare and deliberately does NOT backfill,
 *                      because a stamped `civil_commercial` "looks exactly like a fact somebody checked");
 *    • absent        — nobody could ask, because the column is not there yet.
 *  Filling the third in with either of the first two is the lie 00040 refused to write as a backfill, one
 *  layer up. So the type says `subject?`, and `subjectAvailable` on the result — not the field — is what
 *  tells a caller which question was answered. This is the one place this file does NOT normalize a degraded
 *  read to a uniform shape the way `normalizeCaseDeadline` does: there, `null` had no prior meaning on those
 *  columns and the flag could carry the whole distinction; here `null` already means something. */
export type CourtRuleListRow = Omit<CourtRuleRow, "subject"> & {
  /** 00040. Absent when the row came from a database that does not have the column — see above; never
   *  defaulted here. `subjectOf` is still the one place absence becomes a display value, and a surface that
   *  has been told `subjectAvailable: false` must hide the matter-type affordance rather than show every
   *  rule under whatever that default is. */
  subject?: string | null;
  /** Trigger-maintained (00002 §5). The concurrency token described above — never written by the app. */
  updated_at: string | null;
  /** `profiles.id` of whoever inserted the rule, or null (the column is nullable and defaults to auth.uid()). */
  created_by: string | null;
};

/**
 * Which permanent, renderable fault a failed read is — or `null` when it is neither, and the caller must let
 * the error surface.
 *
 * All three reads below can carry on without rows, because this feature's primary content (the built-in
 * catalogue and the calculator) lives in code rather than in the database. What they must not do is tell the
 * firm the WRONG reason its own rows are missing, and the two tolerable faults ask for opposite remedies. A
 * missing column or table is fixed by applying a migration. A missing privilege is not: 42501 is
 * insufficient_privilege, which on this schema means either the table GRANT from 00031 A was lost — a
 * restored dump, a hardening pass, a REVOKE — or an RLS policy is refusing the row. In that state
 * 00031/00032/00033 are all already applied, so an administrator sent to re-run them finds nothing to do,
 * re-running them cannot restore a revoked grant, and the firm's rules stay invisible the whole time while
 * the product points at the wrong fix.
 *
 * `migrationCodes` is a parameter rather than one shared constant because the two tables sit behind the
 * schema differently: `court_rules` predates 00031 and only gains COLUMNS there, so it fails with 42703,
 * while `court_rule_calcs` is created by 00031 outright and can only fail as a missing table. Handing either
 * read the other's codes would let a genuine fault pass as a tolerable one.
 *
 * 42501 is matched FIRST and is not something a caller can move into `migrationCodes`, so a further
 * court-rules read added later cannot reintroduce the conflation by copying an arm it does not understand.
 * `getDeadlinesFromRule` is that later read, and it takes this classifier rather than its own arm — with one
 * difference the shape already supports: it answers with a NULL count instead of an empty list, because
 * "there are no deadlines depending on this rule" is a claim a caller acts on destructively.
 * This is the same split src/lib/db-error.ts makes on the write paths, where `sharedDbErrorKey` maps 42501
 * to `errorNotPermitted` for exactly this reason; the reads need two flags rather than one message key, so
 * they express it here instead of reusing that function.
 */
function toleratedReadFault(
  error: { code?: string | null } | null | undefined,
  migrationCodes: readonly string[]
): { migrationRequired: boolean; notPermitted: boolean } | null {
  const code = error?.code ?? null;
  if (code === "42501") return { migrationRequired: false, notPermitted: true };
  if (code !== null && migrationCodes.includes(code)) return { migrationRequired: true, notPermitted: false };
  return null;
}

/**
 * The firm's OWN court rules — `is_official = false` rows it authored.
 *
 * The filter is not decorative. `is_official` DEFAULTs TRUE, and 00031 F names a direct PostgREST insert as
 * this app's threat model, so a row created out of band (an import, a future official-corpus seed) would
 * otherwise render with the "Firm rule" badge, no verification caveat, and working Edit and Delete buttons.
 * The docstring claimed this filter for a query that did not have it.
 *
 * The official corpus is a BUILT-IN defined in src/lib/court-rules-catalogue.ts, not a seed, so this read
 * returning nothing is the normal state for a firm that has added none — it is emptiness, not failure, and
 * the page still has the whole built-in catalogue to show: 150 rules across seven court systems as this is
 * written. That figure is CHECKABLE rather than remembered — `npx tsx src/lib/court-rules.check.mts` ends in
 * `ALL PASS (<n> rules in the catalogue)`, counted from BUILT_IN_RULES itself — and it is written down that
 * way because the sentence used to say 46, the pre-§3.1 count, and stayed there through the widening that
 * more than tripled it. Nothing in this file depends on the number; a reader deciding whether "the page
 * still has something to show" is a real consolation does.
 *
 * TOLERANT READ (the project's hand-applied-migration rule), on TWO axes, because the two migrations behind
 * this select fail at different sizes:
 *
 * jurisdiction / category / period_unit are added by 00031, and `period_days` is renamed to `period_value`
 * there, so before it is applied every column in this select is missing. Degrading to "no firm rules" keeps
 * the built-in catalogue, the calculator and the case-attach flow fully working on an un-migrated database,
 * and reports WHICH fault it hit — `migrationRequired` or `notPermitted`, never both — so the page can say
 * why the firm's own rules are absent rather than implying it has none, and can name the remedy that will
 * actually work.
 *
 * `subject` is added by 00040 alone, and collapsing the whole list for it would be a strictly worse failure
 * than the gap it closes: a database at 00039-without-00040 has every column these cards, the search box,
 * the editor and the calculator read, so the firm would lose its entire rule set from all seven tabs to gain
 * a filter. So the subject axis degrades on its own, exactly as `getCaseDeadlines` degrades its 00036
 * provenance columns and its author embed: one axis per attempt, the rest untouched.
 *
 * Two attempts is the most this can take. A 42703 on the SECOND one is not another axis to drop — every
 * column left is 00031-era or older — so it falls through to the classifier and is reported as
 * `migrationRequired`, which is what a database missing 00031 has always got from this read. Nothing else is
 * swallowed: a code the classifier does not recognise still throws, so a network fault or a transient
 * PostgREST failure surfaces as a failure rather than as an empty catalogue.
 *
 * Writes stay strict.
 */
export async function getFirmCourtRules(
  supabase: SupabaseClient,
  limit: number
): Promise<{
  rows: CourtRuleListRow[];
  migrationRequired: boolean;
  notPermitted: boolean;
  truncated: boolean;
  /** False means the 00040 `subject` column could not be READ — a migration is outstanding — NOT that these
   *  rules are unclassified. The rows then carry no `subject` field at all (see `CourtRuleListRow`), and a
   *  surface must hide the matter-type filter entirely rather than file every rule under its default, which
   *  would be a claim about the firm's rules rather than about the schema. */
  subjectAvailable: boolean;
}> {
  let subject = true;
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error } = await supabase
      .from("court_rules")
      // Through the SAME accessor the page's writes use. This was an inline ternary over the two `as const`
      // members, which was correct and was also the whole problem: it made this read the only statement in
      // the codebase that knew the ladder existed. `courtRuleCols` returns the same literal union, so nothing
      // is lost at the type level and there is now one definition of "which rung" rather than one here and
      // four hard-coded rungs in the page.
      .select(courtRuleCols(subject))
      .eq("is_official", false)
      .order("created_at", { ascending: false })
      // Read ONE past the limit. `rows.length >= limit` cannot tell a full page from a truncated one, and
      // here it was strictly wrong: FIRM_RULES_FETCH_LIMIT equalled MAX_FIRM_RULES, so the only way to trip
      // it was to sit exactly at the cap — where nothing is hidden — while a genuine 501st row the flag
      // exists to report is refused by the cap trigger and can never occur. The banner could only ever be a
      // false alarm.
      .limit(limit + 1);
    if (!error) {
      const fetched = (data ?? []) as unknown as CourtRuleListRow[];
      return {
        rows: fetched.slice(0, limit),
        migrationRequired: false,
        notPermitted: false,
        truncated: fetched.length > limit,
        subjectAvailable: subject,
      };
    }
    // Axis one: `subject` is missing (42703, or PGRST204 while the schema cache is still stale right after
    // 00040 lands). Drop that column and ask again — the retry is what keeps the list on screen. Guarded on
    // `subject` so this can happen at most once and cannot loop.
    if (subject && isMissingColumnError(error)) {
      subject = false;
      continue;
    }
    // Missing column (42703 / PGRST204) with nothing left to drop = 00031 not applied; missing table
    // (PGRST205 / 42P01) = it is out of reach entirely. Both are recoverable here because the feature's
    // primary content is in code. A missing GRANT or an RLS denial (42501) is recoverable in the same way but
    // is a DIFFERENT answer to "why", which is why the classifier returns it separately. Anything else is a
    // real failure and must surface.
    const fault = toleratedReadFault(error, ["42703", "PGRST204", "PGRST205", "42P01"]);
    // `subjectAvailable: false` on this path is "not asked", consistent with the rest of the shape: the read
    // returned no rows, and claiming the filter is usable over an empty list would be a claim about a
    // database this call never got an answer from.
    if (fault) return { rows: [], ...fault, truncated: false, subjectAvailable: false };
    throw error;
  }
  // Unreachable: the second attempt has no axis left to drop, so its error path can only classify or throw.
  // Stated rather than omitted for the reason `getCaseDeadlines` states it — otherwise TypeScript believes
  // this function can return undefined.
  throw new Error("getFirmCourtRules exhausted its fallbacks without a result");
}

/** A `court_rule_calcs` row as this file selects it. Intersection rather than `extends`, for the reason
 *  `CourtRuleListRow` gives. */
export type CourtRuleCalcListRow = CourtRuleCalcRow & {
  /** `profiles.id` of whoever ran the calculation (00031 C, `DEFAULT auth.uid()`, `ON DELETE SET NULL`), or
   *  null — either because the row predates a stamped author or because that colleague's profile is gone. */
  created_by: string | null;
};

/** This firm's stored deadline calculations, newest first. Bounded explicitly — an unbounded select
 *  truncates silently at PostgREST's `db-max-rows`. Reports which tolerable fault it hit for the same reason
 *  `getFirmCourtRules` does: history that is absent because a grant was lost needs a different remedy from
 *  history that is absent because the table has not been created yet.
 *
 *  `created_by` is selected because this history is shared by the whole firm and reads as a record of what
 *  the firm computed — with no author, a colleague cannot tell their own working from someone else's, and a
 *  wrong stored date has nobody to ask about it. The column is 00031-era, i.e. it arrives in the same
 *  migration as the table, so asking for it opens no failure mode the read did not already tolerate. It
 *  stays an ID here: resolving it to a NAME is a second read the caller may not want on every render, and an
 *  id that resolves to nothing must show an em dash rather than an invented "unknown". */
export async function getCourtRuleCalcs(
  supabase: SupabaseClient,
  limit: number
): Promise<{ rows: CourtRuleCalcListRow[]; migrationRequired: boolean; notPermitted: boolean; truncated: boolean }> {
  const { data, error } = await supabase
    .from("court_rule_calcs")
    .select(
      "id, rule_id, builtin_rule_key, rule_title, rule_title_ar, jurisdiction, event_date, due_date, period_value, period_unit, holidays_complete, created_by, created_at"
    )
    .order("created_at", { ascending: false })
    // One past the limit, so a full page and a truncated one are distinguishable. See getFirmCourtRules.
    .limit(limit + 1);
  if (error) {
    // The whole TABLE is new in 00031, so PGRST205/42P01 is the expected pre-migration state here (not
    // 42703, which on this table would be a real fault). History degrades to empty either way; nothing else
    // in the feature depends on it, only the honesty of the sentence shown in its place.
    const fault = toleratedReadFault(error, ["PGRST205", "42P01"]);
    if (fault) return { rows: [], ...fault, truncated: false };
    throw error;
  }
  const fetched = (data ?? []) as CourtRuleCalcListRow[];
  return {
    rows: fetched.slice(0, limit),
    migrationRequired: false,
    notPermitted: false,
    truncated: fetched.length > limit,
  };
}

/**
 * A colleague's name as an embedded author, normalized out of PostgREST's object-or-array embed shape.
 *
 * Nullable on both name columns although `profiles.full_name_en` is NOT NULL today: this is read through an
 * embed, so an unresolvable author must be representable, and a caller that has to reason about "the id is
 * set but the name is missing" is better served by null than by an empty string that renders as nothing and
 * explains nothing.
 */
export interface AuthorProfile {
  id: string;
  full_name_en: string | null;
  full_name_ar: string | null;
}

/**
 * The author's name in the reader's language, or NULL when there is no name to show.
 *
 * `localizedName` cannot do this — it reads `name_en`/`name_ar`, and profiles carry `full_name_*` — which is
 * why FIVE pages have already hand-rolled the same ternary, ten times between them: cases/[id] (which also
 * imports this helper, so it is half-migrated), cases/new, expenses, onboarding and time-tracking.
 * onboarding/page.tsx:239 says so out loud in a comment. This note said "three" until it was counted; the
 * count is `grep -rn 'full_name_ar || ' src/app`, which is why the shape is quoted rather than the number
 * described — a claim about other files is worth only as much as the command that re-checks it.
 *
 * It returns `null` rather than a placeholder for the reason F4 exists: an unresolved author must reach the
 * UI as an absence, so the surface renders an em dash and the reader understands "not recorded". A helper
 * that returned the string "unknown" would make an untranslatable English word into legal-record content,
 * and would be indistinguishable from a colleague genuinely named that. Deciding what an absence LOOKS like
 * is the surface's job; this layer only refuses to invent one.
 */
export function localizedProfileName(
  profile: AuthorProfile | null | undefined,
  locale: string
): string | null {
  if (!profile) return null;
  const name = locale === "ar" ? profile.full_name_ar || profile.full_name_en : profile.full_name_en;
  return name || null;
}

/**
 * A `case_deadlines` row as the Deadlines tab selects it — `CaseDeadlineRow` plus provenance and authorship.
 *
 * Intersection rather than `extends`, for the reason `CourtRuleListRow` gives: the three `source_*` columns
 * are likely to be declared on `CaseDeadlineRow` itself, possibly as narrower literal unions than the raw
 * `string | null` a select returns, and an intersection narrows to those instead of colliding with them.
 *
 * Every field here is ALWAYS PRESENT on the returned rows, set to null when the read had to degrade — see
 * `getCaseDeadlines`. A caller must therefore never treat `null` as proof of anything on its own; the
 * `provenanceAvailable` / `authorAvailable` flags on the result are what say whether the question was even
 * asked. The 00044 bilingual pair is the one exception to that pairing, and deliberately so: it has no
 * flag because a degraded read and a genuinely empty `title_ar` want the SAME rendering (fall back to
 * `title`), so there is nothing a caller could decide differently. The reasoning is on `getCaseDeadlines`.
 */
export type CaseDeadlineListRow = CaseDeadlineRow & {
  /** `profiles.id` of whoever attached the deadline (00002:190), or null. */
  created_by: string | null;
  /** The 00044 Arabic pair. Restated here, although `CaseDeadlineRow` declares both, for the one thing only
   *  this read can promise: they are PRESENT ON EVERY ROW IT RETURNS, `null` when the read had to degrade
   *  past the bilingual tier — see `normalizeCaseDeadline`. Redeclaring cannot widen the type (an
   *  intersection narrows), so the two declarations cannot drift into disagreeing.
   *
   *  `null` therefore carries three facts, none of which is "this rule has no Arabic": the row predates
   *  00044, or a firm rule's `title_ar` was never filled in, or this read degraded. All three want the same
   *  rendering — fall back to `title` — which is why, unlike provenance, no flag tells them apart. */
  title_ar: string | null;
  /** The Arabic description composed at attach time (00044), or null. Same three meanings as `title_ar`. */
  description_ar: string | null;
  /** Where the rule behind this deadline came from — the built-in verified corpus or the firm's own list. */
  source_origin: string | null;
  /** The official citation URL captured at attach time. */
  source_url: string | null;
  /** What the corpus recorded about verification of that source at attach time. */
  source_verification: string | null;
  /** 00031. Which feature wrote this row — `DEADLINE_SOURCE_FEATURE` for anything the court-rules attach
   *  dialog created, null for a deadline typed in by hand or written by another feature. Read so the
   *  Deadlines tab can confine its duplicate check to rows whose key it knows how to interpret. */
  source_feature: string | null;
  /** 00031. The deduplication identity the attach dialog wrote: `<identity>@<eventDate>`, where the identity
   *  has had three formats across this branch's history (see `deadlineIdentity`). Null on rows written before
   *  00031, on rows from other features, and on any row read at the `legacy` rung. Never parsed by hand —
   *  `deadlineIdentityOfSourceKey` is its one inverse. */
  source_key: string | null;
  /** The resolved author, or null when there is no id, no matching profile, or no embed. */
  author: AuthorProfile | null;
};

/**
 * How much of the column set this read is still asking for. ORDERED, newest migration first, because the
 * ladder only ever steps DOWN one rung at a time.
 *
 *  - `bilingual`  — everything, including the 00044 `title_ar`/`description_ar` pair.
 *  - `provenance` — the 00036 `source_*` trio but no Arabic columns.
 *  - `legacy`     — the column list that has existed since 00002 and cannot degrade further.
 *
 * ONE CONSEQUENCE WORTH STATING, because it is a behaviour change and not only a column change. The two
 * upper rungs also carry `source_feature`/`source_key` (00031), which is what lets the Deadlines tab group
 * two rows by the OBLIGATION they came from and warn that one of them may be superseded. On a database at
 * the `legacy` rung that flag simply does not render — and that is correct rather than a degrade worth
 * reporting: the rung means 00031 is not applied, so the court-rules feature that writes those keys is not
 * installed, and there are no such rows to be confused by.
 *
 * A TIER rather than a second independent boolean, and that is forced by the migration order rather than
 * chosen for tidiness: 00044 comes after 00036, so a database missing the provenance columns is missing the
 * bilingual ones too. Two independent flags would let the ladder ask for `title_ar` WITHOUT `source_origin`
 * — a combination no real database can be in, and one that would take an extra round trip to fail through.
 */
type CaseDeadlineTier = "bilingual" | "provenance" | "legacy";

/** One rung down, or null at the bottom. Null is the signal that a 42703 here is a REAL fault: every column
 *  left in the `legacy` list is 00002-era, so the schema is broken rather than merely behind. */
function lowerTier(tier: CaseDeadlineTier): CaseDeadlineTier | null {
  if (tier === "bilingual") return "provenance";
  if (tier === "provenance") return "legacy";
  return null;
}

/**
 * The six column lists this read can ask for, one unbroken literal each.
 *
 * Concatenating them from shared fragments would be tidier to look at and is exactly what the note above
 * ONBOARDING_COLS forbids: supabase-js parses a select list at the TYPE level, and a built-up string
 * degrades the row type to GenericStringError, which turns every field access into an error. Six literals
 * of repeated text is the price of that, and it is why the tier is capped at three rungs rather than made
 * one flag per migration.
 *
 * Two INDEPENDENT axes can be unavailable — how far the COLUMN SET has been migrated (three rungs) and
 * whether the author embed resolves (two states) — so there are six combinations, not four and not five.
 * `created_by` appears in all six because it is a 00002 column: even the most degraded read still knows
 * WHO, and only loses the ability to name them.
 */
const CASE_DEADLINE_SELECTS = {
  bilingualAuthor:
    "id, case_id, title, title_ar, description, description_ar, due_date, deadline_type, source, status, created_by, created_at, source_origin, source_url, source_verification, source_feature, source_key, author:created_by(id, full_name_en, full_name_ar)",
  bilingual:
    "id, case_id, title, title_ar, description, description_ar, due_date, deadline_type, source, status, created_by, created_at, source_origin, source_url, source_verification, source_feature, source_key",
  provenanceAuthor:
    "id, case_id, title, description, due_date, deadline_type, source, status, created_by, created_at, source_origin, source_url, source_verification, source_feature, source_key, author:created_by(id, full_name_en, full_name_ar)",
  provenance:
    "id, case_id, title, description, due_date, deadline_type, source, status, created_by, created_at, source_origin, source_url, source_verification, source_feature, source_key",
  // ⚠️ `source_feature`/`source_key` are on the FOUR upper rungs and DELIBERATELY NOT on the two `legacy`
  // ones. Both columns are added by 00031, and the legacy rung exists for a database that predates it — the
  // whole point of that rung is that it names nothing newer than 00002. Asking for them there would turn a
  // survivable degrade into a throw, which is the direction this ladder never takes.
  legacyAuthor:
    "id, case_id, title, description, due_date, deadline_type, source, status, created_by, created_at, author:created_by(id, full_name_en, full_name_ar)",
  legacy: "id, case_id, title, description, due_date, deadline_type, source, status, created_by, created_at",
} as const;

/** Returns the literal union rather than widening to `string`: the whole point of the `as const` above is
 *  that the select list survives as a literal type, and a helper typed `string` would throw that away one
 *  line later. It costs nothing while the client is untyped and is already correct if it is ever typed. */
type CaseDeadlineSelect = (typeof CASE_DEADLINE_SELECTS)[keyof typeof CASE_DEADLINE_SELECTS];

function caseDeadlineSelect(tier: CaseDeadlineTier, author: boolean): CaseDeadlineSelect {
  if (tier === "bilingual") return author ? CASE_DEADLINE_SELECTS.bilingualAuthor : CASE_DEADLINE_SELECTS.bilingual;
  if (tier === "provenance") return author ? CASE_DEADLINE_SELECTS.provenanceAuthor : CASE_DEADLINE_SELECTS.provenance;
  return author ? CASE_DEADLINE_SELECTS.legacyAuthor : CASE_DEADLINE_SELECTS.legacy;
}

/**
 * Codes that mean "the AUTHOR EMBED is unusable here", as distinct from "this table is unreadable".
 *
 * PGRST200 is no-relationship-found and PGRST201 is ambiguous-relationship — the two ways an embed through
 * `created_by` stops resolving, whether because a restored schema lost the foreign key or because a later
 * migration added a second `profiles` reference to this table and made the hint ambiguous.
 *
 * 42501 is listed because the embed reads a SECOND table: `profiles` is tenant-wide readable by 00001:419
 * and 00028 revoked only UPDATE, so it resolves today, but a future hardening pass that took SELECT away
 * would otherwise fail the whole Deadlines tab over a name beside a date. Retrying without the embed is
 * safe even when the 42501 was really about `case_deadlines` itself: the retry then fails with 42501 again
 * and, having nothing left to degrade, throws — so this cannot silently turn a permission fault on the
 * primary table into an empty list.
 */
function isUnusableEmbedError(error: { code?: string | null } | null | undefined): boolean {
  const code = error?.code ?? null;
  return code === "PGRST200" || code === "PGRST201" || code === "42501";
}

/** Normalize one raw row into the stable shape above: every added field present, nulls where absent. */
function normalizeCaseDeadline(row: Record<string, unknown>): CaseDeadlineListRow {
  const embedded = firstEmbed(row.author as AuthorProfile | AuthorProfile[] | null | undefined);
  const author: AuthorProfile | null =
    embedded && typeof embedded.id === "string"
      ? {
          id: embedded.id,
          full_name_en: typeof embedded.full_name_en === "string" ? embedded.full_name_en : null,
          full_name_ar: typeof embedded.full_name_ar === "string" ? embedded.full_name_ar : null,
        }
      : null;
  return {
    ...row,
    // `?? null` rather than leaving the key off: a degraded read must produce the same SHAPE as a full one,
    // or every consumer has to distinguish `undefined` (column not selected) from `null` (column empty) and
    // will eventually get it wrong in one branch. The flags on the result carry that distinction instead.
    created_by: (row.created_by as string | null) ?? null,
    title_ar: (row.title_ar as string | null) ?? null,
    description_ar: (row.description_ar as string | null) ?? null,
    source_origin: (row.source_origin as string | null) ?? null,
    source_url: (row.source_url as string | null) ?? null,
    source_verification: (row.source_verification as string | null) ?? null,
    source_feature: (row.source_feature as string | null) ?? null,
    source_key: (row.source_key as string | null) ?? null,
    author,
  } as unknown as CaseDeadlineListRow;
}

/**
 * One case's deadlines, soonest first. Read by the case detail page's Deadlines tab — the surface that makes
 * "Add to case" a real action rather than a write into a table nothing renders.
 *
 * TOLERANT READ, and here it is load-bearing rather than habitual. `docs/court-rules.md` (Deliberately not
 * fixed) once rejected a column-adding migration on this table with a specific objection: "an un-applied
 * column-adding migration breaks the tab outright rather than degrading it" — a strictly worse failure than
 * the gap it would close, because a lawyer would lose the filing dates as well as the missing field. That
 * objection is answered HERE, not in the migration, and answering it is what let the deferral be CLOSED
 * TWICE: first by 00036's provenance columns, then by 00044's `title_ar`/`description_ar`, which the doc had
 * left standing as "a straightforward piece of work waiting for someone to judge it worth a migration". The
 * read asks for the newest columns first and, on 42703/PGRST204, steps down one migration at a time to the
 * column list that has existed since 00002 — so a database at 00036, or at 00002, shows every deadline
 * exactly as it does today and loses only the fields that database does not have.
 *
 * The author embed degrades on its OWN axis, because the two faults are independent and can both be present:
 * a database missing 00036 whose `profiles` grant has also been tightened must still render the tab. Four
 * attempts is the most this can take — (3 − 1) = 2 steps down the column tier, (2 − 1) = 1 step for the
 * embed, and 1 final attempt with nothing left to give up, whose error surfaces.
 *
 * WHAT THE CALLER IS NOT TOLD, on purpose. There is no `bilingualAvailable` beside `provenanceAvailable`.
 * Provenance needs one because a degraded read would otherwise render every row as UNSOURCED — a false claim
 * about the rules rather than a true one about the schema. The Arabic pair carries no such claim: a row read
 * without `title_ar` and a row whose `title_ar` is genuinely NULL both render the stored `title`, which is
 * the correct output in both cases and is exactly today's output. A flag nothing can act on is the shape
 * this branch has already shipped and had to remove; the fact belongs in this docstring, not in the result.
 *
 * What it does NOT do is swallow anything else. A transient failure, an RLS refusal on `case_deadlines`
 * itself, a schema-cache miss unrelated to these columns — all still throw, and the caller (which reports a
 * beacon and shows its own failure state, see cases/[id]/page.tsx `fetchDeadlines`) is what turns that into
 * "we could not tell you", which is a different claim from "there are none".
 */
export async function getCaseDeadlines(
  supabase: SupabaseClient,
  caseId: string,
  limit: number
): Promise<{
  rows: CaseDeadlineListRow[];
  truncated: boolean;
  /** False means the 00036 columns are absent, i.e. a migration is outstanding — NOT that these deadlines
   *  have no recorded source. A surface must hide the provenance affordance entirely rather than render
   *  every row as unsourced, which would be a claim about the rules rather than about the schema. */
  provenanceAvailable: boolean;
  /** False means no author name could be asked for at all. `created_by` ids are still populated. */
  authorAvailable: boolean;
}> {
  let tier: CaseDeadlineTier = "bilingual";
  let author = true;
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data, error } = await supabase
      .from("case_deadlines")
      .select(caseDeadlineSelect(tier, author))
      .eq("case_id", caseId)
      .order("due_date", { ascending: true })
      // One past the limit. Ordered by due date ascending, so the rows a truncation drops are the
      // FURTHEST-OUT filing windows — the ones a lawyer scrolling to the bottom would most reasonably read
      // as "nothing after this". See getFirmCourtRules.
      .limit(limit + 1);
    if (!error) {
      const fetched = (data ?? []) as unknown as Record<string, unknown>[];
      return {
        rows: fetched.slice(0, limit).map(normalizeCaseDeadline),
        truncated: fetched.length > limit,
        // The 00036 columns are present at every tier ABOVE legacy, so the flag is a question about the tier
        // rather than a second variable that could drift out of step with it.
        provenanceAvailable: tier !== "legacy",
        authorAvailable: author,
      };
    }
    // Degrade ONE axis per attempt, and only while that axis has somewhere to go: a 42703 at the `legacy`
    // tier is a real fault (every remaining column is 00002-era), and must not be answered by dropping
    // something unrelated and retrying forever. `lowerTier` returning null is what makes that terminate —
    // the condition is "there is a rung below", not "we have not stepped yet", which is the version that
    // would loop while a broken schema kept returning the same code.
    if (isMissingColumnError(error)) {
      const next = lowerTier(tier);
      if (next) {
        tier = next;
        continue;
      }
    }
    if (author && isUnusableEmbedError(error)) {
      author = false;
      continue;
    }
    throw error;
  }
  // Unreachable: by the fourth attempt the tier is `legacy` and `author` is false, so the loop's error path
  // can only throw. Stated rather than omitted because the alternative is a function that TypeScript
  // believes can return undefined.
  throw new Error("getCaseDeadlines exhausted its fallbacks without a result");
}

/** One `case_deadlines` row that a court rule is responsible for — enough to name the affected matter. */
export interface RuleDeadlineRef {
  id: string;
  case_id: string;
  due_date: string;
  /** Carried so the caller can show WHICH event date produced this deadline, and so the exact-prefix
   *  re-filter below has something to check. */
  source_key: string | null;
}

export interface RuleDeadlineBackrefs {
  /** The affected deadlines, soonest first, capped at `limit`. */
  rows: RuleDeadlineRef[];
  /**
   * How many deadlines this rule is responsible for, or NULL when the question could not be answered.
   *
   * The null is the point of the shape. A rule with no back-references may be edited or deleted freely; a
   * count that FAILED says nothing of the kind, and rendering it as a zero would turn an unread table into
   * an all-clear on the one screen where the consequence is a live filing date changing under a matter.
   * When `truncated` is true the number is a floor ("at least this many"), not a total.
   */
  count: number | null;
  truncated: boolean;
  migrationRequired: boolean;
  notPermitted: boolean;
}

/** Bound on the back-reference read. A rule attached across many matters does not need to be enumerated in
 *  full to make the point — the caller warns with a count and lists the soonest — and an unbounded select
 *  would truncate silently at PostgREST's `db-max-rows` instead of saying it did. */
export const RULE_DEADLINE_REFS_FETCH_LIMIT = 200;

/**
 * Which deadlines came from a given rule — the back-reference behind "editing this changes N live matters".
 *
 * A court rule is not the end of its own story. Attaching it writes a `case_deadlines` row whose due date is
 * computed ONCE, at attach time, and thereafter sits on a matter as an obligation; correcting the rule's
 * period afterwards does not move any date already written (see `deadlineSourceKey` — the key deliberately
 * excludes the period, so a re-attach collides rather than creating a second row). So the firm needs to be
 * told, at the moment of editing or deleting, what is already downstream of it.
 *
 * MATCHING. `source_feature` is an equality on this feature's constant, and `source_key` is prefix-matched
 * on `<ruleKey>@`, which is built by calling `deadlineSourceKey` with an empty event date rather than by
 * writing "@" here. The separator then has exactly one definition, and a change to the key format cannot
 * leave this query quietly matching nothing — the same one-rule-one-enforcement-point reflex this branch
 * learned the hard way.
 *
 * `_` is SQL's single-character wildcard and PostgREST offers no ESCAPE clause, so a key containing one
 * would broaden the pattern. No key can today (firm rules are UUIDs, built-in keys are `jurisdiction/id`
 * literals), and broadening can only ever ADD rows, never hide them — but "can only over-report" is not the
 * same as correct when the number is shown to a lawyer, so the rows are re-filtered against the exact
 * prefix in JS afterwards and the count is taken from THAT.
 *
 * That re-filter is also why this does not ask PostgREST for an `exact` count: a server-side count would
 * count the pattern's over-match, could not be corrected client-side, and a second round-trip can disagree
 * with the rows it is supposed to describe. The explicit cap plus `truncated` is the honest version.
 *
 * ⚠️ THE KEY FORMAT TRANSITION DOES NOT REACH THIS READ, and that is worth recording because the prefix scan
 * looks like it should be exposed to it. Both call sites are the firm-rule impact panel — the editor's save
 * and the delete guard — so the identity handed in is always a FIRM rule's, which is its row UUID. A firm
 * rule carries no `provisionId`, so `deadlineIdentity` returns its key unchanged and always has: its stored
 * keys were never re-shaped by the move to provision keys or by the forum-group qualifier. A built-in
 * identity never arrives here, so this query cannot miss rows to a format change.
 *
 * RLS scopes the read to the firm, so no tenant filter is passed — as everywhere else in this file.
 */
export async function getDeadlinesFromRule(
  supabase: SupabaseClient,
  ruleKey: string,
  limit: number = RULE_DEADLINE_REFS_FETCH_LIMIT
): Promise<RuleDeadlineBackrefs> {
  const key = ruleKey.trim();
  // An empty key is not "no references" — it is a question that cannot be asked, and the prefix it would
  // build (`@%`) matches every court-rules deadline in the firm. Refusing to answer is the only safe reply.
  if (!key) {
    return { rows: [], count: null, truncated: false, migrationRequired: false, notPermitted: false };
  }
  const prefix = deadlineSourceKey(key, "");

  const { data, error } = await supabase
    .from("case_deadlines")
    .select("id, case_id, due_date, source_key")
    .eq("source_feature", DEADLINE_SOURCE_FEATURE)
    .like("source_key", `${prefix}%`)
    // Soonest first: if the list is capped, the rows shown are the ones with a filing window closing next.
    .order("due_date", { ascending: true })
    // One past the limit, so a full page and a truncated one stay distinguishable. See getFirmCourtRules.
    .limit(limit + 1);

  if (error) {
    // `source_feature`/`source_key` are added by 00031, so 42703/PGRST204 means this database predates the
    // feature and therefore genuinely has no back-references — but it is reported as `migrationRequired`
    // with a NULL count rather than as zero, because the caller is about to act on that answer and the
    // honest statement is "not asked", not "none". 42501 stays separate for the reason toleratedReadFault
    // documents: a lost grant and a missing migration ask for opposite remedies.
    const fault = toleratedReadFault(error, ["42703", "PGRST204", "PGRST205", "42P01"]);
    if (fault) return { rows: [], count: null, truncated: false, ...fault };
    throw error;
  }

  const fetched = (data ?? []) as RuleDeadlineRef[];
  const exact = fetched.filter((r) => typeof r.source_key === "string" && r.source_key.startsWith(prefix));
  return {
    rows: exact.slice(0, limit),
    count: exact.length,
    // Measured on the RAW result, not the filtered one: the cap is what the database applied, and the
    // over-match the filter removed still consumed rows the cap would otherwise have spent on real ones.
    truncated: fetched.length > limit,
    migrationRequired: false,
    notPermitted: false,
  };
}

export interface LawyerMatch {
  id: string;
  full_name_en: string;
  full_name_ar: string | null;
  role: string;
  /** Cases of the matched practice area this lawyer is assigned to (via case_teams). */
  casesInCategory: number;
  /** Total cases this lawyer is assigned to, across all practice areas. */
  totalCases: number;
  /** OVERALL win rate 0-100 = won / (won + lost) across ALL this lawyer's cases — every practice
   *  area they handle, NOT just the matched category. The UI must therefore label it as an overall
   *  figure (a category-specific rate would be near-empty on a small caseload). null when no case
   *  of theirs has been decided yet (UI shows "—" instead of a misleading 0%). Computed, not stored. */
  winRate: number | null;
  /** The firm-maintained profiles.rating (0-5), or null if unset. Stored field, not computed. */
  rating: number | null;
}

type TeamCaseEmbed = {
  case_type: { code: string } | { code: string }[] | null;
  outcome: string | null;
};
type TeamRow = {
  user_id: string;
  case_id: string;
  case: TeamCaseEmbed | TeamCaseEmbed[] | null;
};

/** Postgres/PostgREST codes that both mean "this column isn't in the schema (yet)": a real
 *  undefined_column (42703), or a stale schema-cache miss right after a migration adds the column
 *  (PostgREST PGRST204). Used by the tolerant reads below so a not-yet-applied 00011 degrades to
 *  rating/winRate = null instead of throwing — while genuine/transient errors (other codes) still
 *  surface to the caller rather than silently nulling every stat. */
function isMissingColumnError(error: { code?: string | null } | null | undefined): boolean {
  return error?.code === "42703" || error?.code === "PGRST204";
}

/** Row shape from the get_lawyer_stats_by_specialization RPC (00012). */
type LawyerStatsRow = {
  id: string;
  full_name_en: string;
  full_name_ar: string | null;
  role: string;
  cases_in_category: number | null;
  total_cases: number | null;
  win_rate: number | null;
  rating: number | string | null;
};

/** Rating coercion (PostgREST may return NUMERIC as a string). */
function coerceRating(v: number | string | null): number | null {
  if (v == null) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Real firm lawyers whose specializations include `code` (a case_type code), with HONEST computed
 *  stats (case counts + OVERALL win rate from case_teams + cases.outcome, plus the firm-maintained
 *  rating). Powers the §7 "Suggested Team" card — the AI recommends the practice area, this returns
 *  the ACTUAL people + their real numbers, ranked by category experience. Aggregation runs in
 *  Postgres (get_lawyer_stats_by_specialization RPC, 00012) — one small row per lawyer instead of
 *  shipping every matched lawyer's full case_teams history to the browser. Falls back to the
 *  client-side aggregation below if the RPC isn't applied yet. */
export async function getLawyersBySpecialization(
  supabase: SupabaseClient,
  code: string
): Promise<LawyerMatch[]> {
  const rpc = await supabase.rpc("get_lawyer_stats_by_specialization", { p_code: code });
  if (!rpc.error) {
    return ((rpc.data ?? []) as LawyerStatsRow[]).map((r) => ({
      id: r.id,
      full_name_en: r.full_name_en,
      full_name_ar: r.full_name_ar,
      role: r.role,
      casesInCategory: r.cases_in_category ?? 0,
      totalCases: r.total_cases ?? 0,
      winRate: r.win_rate ?? null,
      rating: coerceRating(r.rating),
    }));
  }
  // 42883 undefined_function / PGRST202 missing function = RPC not applied yet -> client-side path.
  if (rpc.error.code !== "42883" && rpc.error.code !== "PGRST202") throw rpc.error;
  return getLawyersBySpecializationClientSide(supabase, code);
}

/** Client-side fallback for getLawyersBySpecialization when the 00012 RPC isn't applied: fetches
 *  profiles + their case_teams and aggregates in JS (higher payload — ships full history — so it's
 *  the fallback, not the default). */
async function getLawyersBySpecializationClientSide(
  supabase: SupabaseClient,
  code: string
): Promise<LawyerMatch[]> {
  // Tolerant read: profiles.rating is added in a later migration (00011). If it isn't applied
  // yet the select errors, so we retry without it (rating -> null) and the team list still works.
  // is_active filter: never recommend a deactivated/departed lawyer for a new case's team.
  const selectProfiles = (cols: string) =>
    supabase
      .from("profiles")
      .select(cols)
      .contains("specializations", [code])
      .eq("is_active", true)
      .order("full_name_en", { ascending: true });
  let profRows: Record<string, unknown>[];
  const withRating = await selectProfiles("id, full_name_en, full_name_ar, role, rating");
  if (!withRating.error) {
    profRows = (withRating.data ?? []) as unknown as Record<string, unknown>[];
  } else {
    // Only the "column not applied yet" case is recoverable; surface anything else
    // (a transient error masquerading as missing data would silently null every rating).
    if (!isMissingColumnError(withRating.error)) throw withRating.error;
    const noRating = await selectProfiles("id, full_name_en, full_name_ar, role");
    if (noRating.error) throw noRating.error;
    profRows = ((noRating.data ?? []) as unknown as Record<string, unknown>[]).map((r) => ({ ...r, rating: null }));
  }
  const lawyers = profRows as {
    id: string;
    full_name_en: string;
    full_name_ar: string | null;
    role: string;
    rating: number | string | null;
  }[];
  if (!lawyers.length) return [];

  const ids = lawyers.map((l) => l.id);
  // Tolerant read: cases.outcome is also added in 00011. Retry without it (winRate -> null) so
  // the case COUNTS still work before the migration is applied.
  const selectTeams = (caseCols: string) =>
    supabase.from("case_teams").select(`user_id, case_id, case:case_id(${caseCols})`).in("user_id", ids);
  let teamRows: TeamRow[];
  const withOutcome = await selectTeams("case_type:case_type_id(code), outcome");
  if (!withOutcome.error) {
    teamRows = (withOutcome.data ?? []) as unknown as TeamRow[];
  } else {
    if (!isMissingColumnError(withOutcome.error)) throw withOutcome.error;
    const noOutcome = await selectTeams("case_type:case_type_id(code)");
    if (noOutcome.error) throw noOutcome.error;
    teamRows = (noOutcome.data ?? []) as unknown as TeamRow[];
  }

  // Distinct cases per lawyer — total, within the matched category, and won/lost (for win rate).
  const totalByUser = new Map<string, Set<string>>();
  const catByUser = new Map<string, Set<string>>();
  const wonByUser = new Map<string, Set<string>>();
  const lostByUser = new Map<string, Set<string>>();
  const add = (m: Map<string, Set<string>>, user: string, caseId: string) => {
    const s = m.get(user) ?? new Set<string>();
    s.add(caseId);
    m.set(user, s);
  };
  for (const row of teamRows) {
    add(totalByUser, row.user_id, row.case_id);
    const caseEmbed = firstEmbed(row.case);
    const typeEmbed = caseEmbed ? firstEmbed(caseEmbed.case_type) : null;
    if (typeEmbed?.code === code) add(catByUser, row.user_id, row.case_id);
    const outcome = caseEmbed?.outcome;
    if (outcome === "won") add(wonByUser, row.user_id, row.case_id);
    else if (outcome === "lost") add(lostByUser, row.user_id, row.case_id);
  }

  const toRating = (v: number | string | null): number | null => {
    if (v == null) return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : null;
  };

  return lawyers
    .map((l) => {
      const won = wonByUser.get(l.id)?.size ?? 0;
      const lost = lostByUser.get(l.id)?.size ?? 0;
      const decided = won + lost;
      return {
        id: l.id,
        full_name_en: l.full_name_en,
        full_name_ar: l.full_name_ar,
        role: l.role,
        casesInCategory: catByUser.get(l.id)?.size ?? 0,
        totalCases: totalByUser.get(l.id)?.size ?? 0,
        winRate: decided > 0 ? Math.round((won / decided) * 100) : null,
        rating: toRating(l.rating),
      };
    })
    .sort(
      (a, b) =>
        b.casesInCategory - a.casesInCategory ||
        b.totalCases - a.totalCases ||
        a.full_name_en.localeCompare(b.full_name_en)
    );
}
