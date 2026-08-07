// Shared read helpers + row types for the migrated pages.
// These are thin SELECT helpers over the Supabase client — NOT an ORM/repository
// layer. Mutations (insert/update/delete) stay inline in each page so the data
// flow is explicit, per the project's "keep the code plain" rule. RLS scopes
// every read to the logged-in user's tenant, so callers never filter by tenant_id.

import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { CaseDeadlineRow, CourtRuleCalcRow, CourtRuleRow } from "@/lib/court-rules";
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

// One unbroken literal, for the reason ONBOARDING_COLS is: supabase-js parses the select list at the TYPE
// level, and a concatenated string degrades the row type to GenericStringError.
/** Exported (like ONBOARDING_COLS) because the rule editor selects the SAME columns back after a write and
 *  splices the row straight into state with no refetch. Keeping a second copy of this list in the page meant
 *  a column added to `CourtRuleRow` with only this file updated would render the just-saved card with an
 *  undefined field until a full reload — and the supabase client is untyped here, so nothing would catch it. */
export const COURT_RULE_COLS =
  "id, title, title_ar, citation, source_url, jurisdiction, category, period_value, period_unit, is_official, created_at";

/**
 * Which permanent, renderable fault a failed read is — or `null` when it is neither, and the caller must let
 * the error surface.
 *
 * Both reads below can carry on with an empty list, because this feature's primary content (the built-in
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
 * 42501 is matched FIRST and is not something a caller can move into `migrationCodes`, so a third
 * court-rules read added later cannot reintroduce the conflation by copying an arm it does not understand.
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
 * the page still has the 46 built-in rules to show.
 *
 * TOLERANT READ (the project's hand-applied-migration rule): jurisdiction / category / period_unit are added
 * by 00031, and `period_days` is renamed to `period_value` there, so before it is applied every column in
 * this select is missing and the read fails with 42703. Degrading to "no firm rules" keeps the built-in
 * catalogue, the calculator and the case-attach flow fully working on an un-migrated database, and reports
 * WHICH fault it hit — `migrationRequired` or `notPermitted`, never both — so the page can say why the
 * firm's own rules are absent rather than implying it has none, and can name the remedy that will actually
 * work. Writes stay strict.
 */
export async function getFirmCourtRules(
  supabase: SupabaseClient,
  limit: number
): Promise<{ rows: CourtRuleRow[]; migrationRequired: boolean; notPermitted: boolean; truncated: boolean }> {
  const { data, error } = await supabase
    .from("court_rules")
    .select(COURT_RULE_COLS)
    .eq("is_official", false)
    .order("created_at", { ascending: false })
    // Read ONE past the limit. `rows.length >= limit` cannot tell a full page from a truncated one, and here
    // it was strictly wrong: FIRM_RULES_FETCH_LIMIT equalled MAX_FIRM_RULES, so the only way to trip it was
    // to sit exactly at the cap — where nothing is hidden — while a genuine 501st row the flag exists to
    // report is refused by the cap trigger and can never occur. The banner could only ever be a false alarm.
    .limit(limit + 1);
  if (error) {
    // Missing column (42703 / PGRST204) = 00031 not applied; missing table (PGRST205 / 42P01) = it is out of
    // reach entirely. Both are recoverable here because the feature's primary content is in code. A missing
    // GRANT or an RLS denial (42501) is recoverable in the same way but is a DIFFERENT answer to "why", which
    // is why the classifier returns it separately. Anything else is a real failure and must surface.
    const fault = toleratedReadFault(error, ["42703", "PGRST204", "PGRST205", "42P01"]);
    if (fault) return { rows: [], ...fault, truncated: false };
    throw error;
  }
  const fetched = (data ?? []) as CourtRuleRow[];
  return {
    rows: fetched.slice(0, limit),
    migrationRequired: false,
    notPermitted: false,
    truncated: fetched.length > limit,
  };
}

/** This firm's stored deadline calculations, newest first. Bounded explicitly — an unbounded select
 *  truncates silently at PostgREST's `db-max-rows`. Reports which tolerable fault it hit for the same reason
 *  `getFirmCourtRules` does: history that is absent because a grant was lost needs a different remedy from
 *  history that is absent because the table has not been created yet. */
export async function getCourtRuleCalcs(
  supabase: SupabaseClient,
  limit: number
): Promise<{ rows: CourtRuleCalcRow[]; migrationRequired: boolean; notPermitted: boolean; truncated: boolean }> {
  const { data, error } = await supabase
    .from("court_rule_calcs")
    .select(
      "id, rule_id, builtin_rule_key, rule_title, rule_title_ar, jurisdiction, event_date, due_date, period_value, period_unit, holidays_complete, created_at"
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
  const fetched = (data ?? []) as CourtRuleCalcRow[];
  return {
    rows: fetched.slice(0, limit),
    migrationRequired: false,
    notPermitted: false,
    truncated: fetched.length > limit,
  };
}

/** One case's deadlines, soonest first. Read by the case detail page's Deadlines tab — the surface that
 *  makes "Add to case" a real action rather than a write into a table nothing renders. */
export async function getCaseDeadlines(
  supabase: SupabaseClient,
  caseId: string,
  limit: number
): Promise<{ rows: CaseDeadlineRow[]; truncated: boolean }> {
  const { data, error } = await supabase
    .from("case_deadlines")
    .select("id, case_id, title, description, due_date, deadline_type, source, status, created_at")
    .eq("case_id", caseId)
    .order("due_date", { ascending: true })
    // One past the limit. Ordered by due date ascending, so the rows a truncation drops are the FURTHEST-OUT
    // filing windows — the ones a lawyer scrolling to the bottom would most reasonably read as "nothing after
    // this". See getFirmCourtRules.
    .limit(limit + 1);
  if (error) throw error;
  const fetched = (data ?? []) as CaseDeadlineRow[];
  return { rows: fetched.slice(0, limit), truncated: fetched.length > limit };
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
