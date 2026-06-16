// Shared read helpers + row types for the migrated pages.
// These are thin SELECT helpers over the Supabase client — NOT an ORM/repository
// layer. Mutations (insert/update/delete) stay inline in each page so the data
// flow is explicit, per the project's "keep the code plain" rule. RLS scopes
// every read to the logged-in user's tenant, so callers never filter by tenant_id.

import type { SupabaseClient } from "@supabase/supabase-js";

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
