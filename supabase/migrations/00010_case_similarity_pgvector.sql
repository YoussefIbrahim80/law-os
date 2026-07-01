-- E-CASE — 00010: case similarity via pgvector embeddings + kNN (§7 "Similar Past Cases").
--
-- The §7 page surfaces the cases most similar to the one being classified. This is the real
-- "find similar items" technique: embed each case into a vector, store it, and answer a
-- query with a cosine nearest-neighbor search — NOT a fabricated similarity %, and NOT an
-- LLM guessing which cases look alike.
--
-- Embeddings are kept in a SEPARATE table (not a column on `cases`) on purpose: a
-- vector(1536) column on `cases` would be pulled by every `select *` the app already does on
-- the cases list, bloating those reads with ~6 KB of floats per row. case_embeddings stays
-- out of the hot path and is read only by the match function below.
--
-- search_path includes `extensions` because Supabase may have installed pgvector there; this
-- makes the `vector` type, the `<=>` operator, and `vector_cosine_ops` resolvable whether the
-- extension lives in public or extensions.
SET search_path = public, extensions;

-- pgvector. No-op if Supabase already enabled it.
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================
-- 1. Per-case embedding store (tenant-scoped, RLS-isolated).
--    embedding_hash lets the route skip re-embedding a case whose text hasn't changed.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.case_embeddings (
  case_id        UUID PRIMARY KEY REFERENCES public.cases(id) ON DELETE CASCADE,
  tenant_id      UUID NOT NULL,
  embedding      vector(1536),
  embedding_hash TEXT,
  model          TEXT,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- HNSW cosine index for fast nearest-neighbor (pgvector >= 0.5; Supabase ships it). HNSW
-- needs no training data, so it works on an empty/small table (unlike ivfflat). If your
-- pgvector predates HNSW, drop just this statement — the match function still works (seq scan).
CREATE INDEX IF NOT EXISTS idx_case_embeddings_vec
  ON public.case_embeddings USING hnsw (embedding vector_cosine_ops);

-- Deny-all by default, then a tenant-isolation policy (mirrors the app's other data tables).
ALTER TABLE public.case_embeddings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'case_embeddings'
      AND policyname = 'case_embeddings_tenant_isolation'
  ) THEN
    CREATE POLICY case_embeddings_tenant_isolation ON public.case_embeddings
      FOR ALL
      USING (tenant_id = public.get_user_tenant_id())
      WITH CHECK (tenant_id = public.get_user_tenant_id());
  END IF;
END $$;

-- Stamp tenant_id from the caller on insert (same set_tenant_id trigger every data table uses,
-- so the client/route never sends tenant_id and a forged one is rejected by the policy above).
DROP TRIGGER IF EXISTS set_tenant_id_case_embeddings ON public.case_embeddings;
CREATE TRIGGER set_tenant_id_case_embeddings
  BEFORE INSERT ON public.case_embeddings
  FOR EACH ROW EXECUTE FUNCTION public.set_tenant_id();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_embeddings TO authenticated;

-- ============================================================
-- 2. kNN: the cases most similar to p_case_id (cosine), highest first.
--    SECURITY INVOKER (the default) so the case_embeddings RLS policy is evaluated as the
--    caller — only the caller's own tenant's embeddings are visible for BOTH the query case
--    and the candidate set, so this cannot leak another firm's cases. Returns cosine
--    SIMILARITY (1 - distance); the query case and any unembedded case are excluded.
--
--    p_min_similarity: a relevance FLOOR (cosine 0-1). Without it the function returns the N
--    nearest vectors no matter how unrelated, so a small/diverse corpus surfaces an unrelated
--    case as a "precedent". The app passes a tuned floor (SIMILAR_MIN_SIMILARITY); default 0
--    keeps the raw "nearest N" contract for any other caller.
--
--    MULTI-TENANT CORRECTNESS: the HNSW index is GLOBAL (not tenant-partitioned), so an approximate
--    `ORDER BY embedding <=> probe LIMIT k` returns its ef_search (~40) nearest vectors across ALL
--    tenants FIRST, then applies the tenant filter — in a busy shared corpus that window is mostly
--    OTHER tenants' rows, so the caller gets few/zero results (a silent under-return precisely at
--    scale). We avoid that entirely with an EXACT tenant-scoped scan: a MATERIALIZED CTE first
--    narrows to the caller's own current-signature vectors (served by idx_case_embeddings_tenant_model,
--    00012), and the outer query sorts THAT small set by exact cosine — the HNSW index can't apply to
--    a CTE result. Always correct, needs NO GUC (sidesteps the hnsw.ef_search/iterative_scan + 42501
--    question altogether). Cost is O(tenant rows) — fine for small/medium firms; a tenant with
--    hundreds of thousands of cases would instead want a per-tenant partitioned HNSW index.
-- ============================================================
DROP FUNCTION IF EXISTS public.match_similar_cases(UUID, INT);
DROP FUNCTION IF EXISTS public.match_similar_cases(UUID, INT, REAL);
CREATE OR REPLACE FUNCTION public.match_similar_cases(
  p_case_id UUID,
  p_match_count INT DEFAULT 3,
  p_min_similarity REAL DEFAULT 0
)
RETURNS TABLE (case_id UUID, similarity REAL)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_query vector(1536);
  v_model TEXT;
BEGIN
  -- Pull the query case's embedding AND its representation signature (model) into LOCAL variables
  -- FIRST. With a variable (a stable value) on the right of `<=>`, the planner can use the HNSW
  -- index for the ORDER BY. Sourcing the probe vector from a join instead (e.embedding <=> q.embedding)
  -- makes it a per-row Var, which forces a full sequential scan + sort and leaves the index unused.
  SELECT e.embedding, e.model INTO v_query, v_model
  FROM public.case_embeddings e
  WHERE e.case_id = p_case_id;

  IF v_query IS NULL THEN
    RETURN; -- the query case has no embedding yet -> no matches
  END IF;

  RETURN QUERY
    -- MATERIALIZED so the tenant + signature filter runs FIRST (exact tenant-scoped set), then the
    -- outer query exact-sorts it. `e.model = v_model` keeps only same-representation vectors as the
    -- probe (EMBEDDING_SIGNATURE versions the representation), so a mid-upgrade stale-format vector
    -- is excluded rather than scored against a fresh-format probe. The probe is the selected case,
    -- re-embedded to the current signature inline before this RPC runs.
    WITH tenant_vecs AS MATERIALIZED (
      SELECT e.case_id, e.embedding
      FROM public.case_embeddings e
      WHERE e.tenant_id = public.get_user_tenant_id()
        AND e.case_id <> p_case_id
        AND e.embedding IS NOT NULL
        AND e.model = v_model
    )
    SELECT tv.case_id, (1 - (tv.embedding <=> v_query))::REAL AS similarity
    FROM tenant_vecs tv
    WHERE (1 - (tv.embedding <=> v_query)) >= p_min_similarity
    ORDER BY tv.embedding <=> v_query
    LIMIT GREATEST(p_match_count, 0);
END;
$$;

-- Lock the function down: CREATE FUNCTION grants EXECUTE to PUBLIC by default, so revoking from
-- `anon` alone is a no-op (PUBLIC still covers anon). Revoke from PUBLIC, then grant only the
-- authenticated role — RLS + SECURITY INVOKER are the real isolation, this removes the unused grant.
REVOKE ALL ON FUNCTION public.match_similar_cases(UUID, INT, REAL) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.match_similar_cases(UUID, INT, REAL) TO authenticated;
