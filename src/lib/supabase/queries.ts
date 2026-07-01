// Shared read helpers + row types for the migrated pages.
// These are thin SELECT helpers over the Supabase client — NOT an ORM/repository
// layer. Mutations (insert/update/delete) stay inline in each page so the data
// flow is explicit, per the project's "keep the code plain" rule. RLS scopes
// every read to the logged-in user's tenant, so callers never filter by tenant_id.

import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";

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
  // Strip PostgREST or()/ilike metacharacters from user input so they can't broaden or break the filter.
  const safe = query.replace(/[%,()]/g, " ").trim();
  let builder = supabase.from("cases").select(cols);
  if (safe) {
    const pattern = `%${safe}%`;
    builder = builder.or(`file_number.ilike.${pattern},subject.ilike.${pattern},case_uid.ilike.${pattern}`);
  }
  const { data, error } = await builder.order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as CaseListItem[];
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
