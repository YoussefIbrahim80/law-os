-- E-CASE — 00011: case outcomes + lawyer ratings (real data for the §7 "Suggested Team" stats)
--                  + a by-embedding kNN RPC for paste-mode similarity.
--
-- The team card needs a WIN RATE and a RATING. Neither could be computed before:
--   * cases.status held only lifecycle states (open/pending_*/appealed), never an adjudicated
--     result, so "win rate" had nothing to count. This adds cases.outcome (won/lost/settled/...),
--     and the §7 query computes win rate = won / (won + lost) over a lawyer's case_teams cases.
--   * a rating is a firm-maintained judgement, not something derivable from case data, so it gets
--     its own column profiles.rating (0-5) the firm sets (seeded for the demo). It is honest
--     stored data, not an AI-invented or hardcoded-in-the-UI number.
--
-- Also adds match_similar_cases_by_embedding(): the same cosine kNN as match_similar_cases, but
-- keyed by a query VECTOR instead of a case id, so the "Paste details" mode can find cases
-- similar to free text the user typed (which has no case row). The probe is a function PARAMETER
-- (constant for the scan), so the HNSW index on case_embeddings is usable.
--
-- Apply in the Supabase SQL Editor AFTER 00010 (it references case_embeddings + the vector type).
-- Idempotent (IF NOT EXISTS / guarded constraints / CREATE OR REPLACE).
SET search_path = public, extensions;

-- ============================================================
-- 1. cases.outcome — the adjudicated result, distinct from the lifecycle `status`.
-- ============================================================
ALTER TABLE public.cases
  ADD COLUMN IF NOT EXISTS outcome TEXT NOT NULL DEFAULT 'pending';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cases_outcome_check') THEN
    ALTER TABLE public.cases
      ADD CONSTRAINT cases_outcome_check
      CHECK (outcome IN ('pending', 'won', 'lost', 'settled', 'withdrawn'));
  END IF;
END $$;

-- ============================================================
-- 2. profiles.rating — a firm-maintained 0-5 performance rating.
-- ============================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS rating NUMERIC(2, 1);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_rating_check') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_rating_check
      CHECK (rating IS NULL OR (rating >= 0 AND rating <= 5));
  END IF;
END $$;

-- ============================================================
-- 3. kNN by a query VECTOR (paste-mode similarity). SECURITY INVOKER so the case_embeddings RLS
--    policy scopes the candidate set to the caller's tenant. The probe is a parameter, so the
--    planner can use the HNSW index for the ORDER BY.
--
--    Mirrors match_similar_cases (00010): p_min_similarity is a relevance FLOOR (default 0 keeps
--    the raw "nearest N"); the query is an EXACT tenant-scoped scan (MATERIALIZED CTE, see the 00010
--    MULTI-TENANT CORRECTNESS note), so there is no global-HNSW under-return and no GUC needed.
--    p_model is the CURRENT representation signature (EMBEDDING_SIGNATURE): paste mode has no probe
--    case row to read it from (00010 self-derives it), so the caller passes it and we compare only
--    same-representation vectors (NULL = no filter).
-- ============================================================
DROP FUNCTION IF EXISTS public.match_similar_cases_by_embedding(vector, INT);
DROP FUNCTION IF EXISTS public.match_similar_cases_by_embedding(vector, INT, REAL);
DROP FUNCTION IF EXISTS public.match_similar_cases_by_embedding(vector, INT, REAL, TEXT);
CREATE OR REPLACE FUNCTION public.match_similar_cases_by_embedding(
  p_embedding vector(1536),
  p_match_count INT DEFAULT 3,
  p_min_similarity REAL DEFAULT 0,
  p_model TEXT DEFAULT NULL
)
RETURNS TABLE (case_id UUID, similarity REAL)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  -- Exact tenant-scoped kNN (see the 00010 MULTI-TENANT CORRECTNESS note): the MATERIALIZED CTE
  -- narrows to the caller's own current-signature vectors first, then the outer query exact-sorts
  -- that small set — no reliance on the global HNSW index, so no multi-tenant under-return.
  WITH tenant_vecs AS MATERIALIZED (
    SELECT e.case_id, e.embedding
    FROM public.case_embeddings e
    WHERE e.tenant_id = public.get_user_tenant_id()
      AND e.embedding IS NOT NULL
      AND (p_model IS NULL OR e.model = p_model)
  )
  SELECT tv.case_id, (1 - (tv.embedding <=> p_embedding))::REAL AS similarity
  FROM tenant_vecs tv
  WHERE (1 - (tv.embedding <=> p_embedding)) >= p_min_similarity
  ORDER BY tv.embedding <=> p_embedding
  LIMIT GREATEST(p_match_count, 0);
$$;

-- Revoke from PUBLIC (not just `anon`): CREATE FUNCTION grants EXECUTE to PUBLIC by default, so
-- a REVOKE ... FROM anon leaves the implicit grant in place. RLS + SECURITY INVOKER are the real
-- isolation; this removes the unused grant so only `authenticated` can call it.
REVOKE ALL ON FUNCTION public.match_similar_cases_by_embedding(vector, INT, REAL, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.match_similar_cases_by_embedding(vector, INT, REAL, TEXT) TO authenticated;
