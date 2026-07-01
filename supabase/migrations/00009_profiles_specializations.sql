-- E-CASE — 00009: lawyer specializations (practice areas) for §7 team-matching.
--
-- The §7 case-classification feature recommends which firm lawyers should staff a case by
-- matching the case's classified PRIMARY CATEGORY to lawyers whose specializations include
-- that practice area. `profiles` had no such field, so a real (non-fabricated) team
-- recommendation was impossible — this adds it.
--
-- `specializations` holds case_type lookup CODES (the stable keys from seed.sql:
--   civil, commercial, labor, real_estate, criminal, family, administrative, execution)
-- so a lawyer's expertise is matched against a case's case_type / classified category with
-- a simple array-overlap, and the values localize for free via lookup_codes.name_ar.
--
-- Apply in the Supabase SQL Editor. Idempotent (IF NOT EXISTS).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS specializations TEXT[] NOT NULL DEFAULT '{}';

-- GIN index so "which lawyers cover this case type" (specializations @> ARRAY[code]) and
-- the overlap operator (specializations && ARRAY[...]) are index-supported.
CREATE INDEX IF NOT EXISTS idx_profiles_specializations
  ON public.profiles USING GIN (specializations);
