-- E-CASE — 00013: §8 Contract Review — persistence + clause-level pgvector precedent matching.
--
-- Builds on the ALREADY-EXISTING contract_reviews table (00002) and the pgvector / RLS / tenant-stamp
-- canon from 00010–00012. Everything here is additive + idempotent. Apply in the Supabase SQL Editor
-- AFTER 00012.
--
-- Two parts:
--   1. contract_reviews gains language + grounding_hash + document_id — per-locale EN/AR coexistence,
--      idempotency caching (don't re-bill gpt-4.1 for the same contract), and a link to the stored file.
--   2. A clause-LEVEL embedding store + an exact tenant-scoped cosine-kNN match function, so the page
--      can surface "similar precedent clauses" drawn from the firm's OWN past reviews — the real
--      semantic-search technique, NOT an LLM guessing which clauses look alike or a fabricated %.
--
-- ⚠️ CREATE INDEX statements are plain (not CONCURRENTLY): at first apply these tables are empty. To
--    add an index to a LIVE large table later, run CREATE INDEX CONCURRENTLY outside a transaction.
SET search_path = public, extensions;

-- pgvector: no-op if 00010 already enabled it.
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================
-- 1. contract_reviews: per-language coexistence + idempotency + file link.
--    The table, its 4 RLS tenant-isolation policies, and the set_tenant_id BEFORE INSERT trigger all
--    already exist from 00002 — so this only adds columns/indexes.
--
--    NOTE we deliberately do NOT add a "latest per case" view like ai_summaries/ai_classifications
--    have (00007/00008): a contract review is DOCUMENT-centric and case_id is nullable (a pasted or
--    uploaded contract need not belong to a case), so "latest per (case, language)" would not group
--    meaningfully. History is a plain tenant-scoped ORDER BY created_at DESC list; the idempotency
--    cache keys on (grounding_hash, language).
-- ============================================================
ALTER TABLE public.contract_reviews ADD COLUMN IF NOT EXISTS language      TEXT;
ALTER TABLE public.contract_reviews ADD COLUMN IF NOT EXISTS grounding_hash TEXT;
ALTER TABLE public.contract_reviews ADD COLUMN IF NOT EXISTS document_id   UUID REFERENCES public.documents(id) ON DELETE SET NULL;

-- Idempotency cache lookup: return a stored review when the SAME contract text is re-reviewed in the
-- same language (unless force). RLS already scopes reads to the caller's tenant.
CREATE INDEX IF NOT EXISTS idx_contract_reviews_hash_lang
  ON public.contract_reviews (grounding_hash, language, created_at DESC);
-- "Recent Reviews" history list (per tenant, newest first).
CREATE INDEX IF NOT EXISTS idx_contract_reviews_tenant_created
  ON public.contract_reviews (tenant_id, created_at DESC);
-- Reopen a stored document's latest review by document_id.
CREATE INDEX IF NOT EXISTS idx_contract_reviews_document
  ON public.contract_reviews (document_id, created_at DESC);

-- ============================================================
-- 2. clause_embeddings: one vector per reviewed CLAUSE (tenant-scoped, RLS-isolated).
--    A SEPARATE table on purpose (never a column on contract_reviews.result): a vector(1536) is ~6 KB
--    and would bloat every result read the page does. A review is IMMUTABLE (a re-review creates a NEW
--    contract_reviews row), so unlike case_embeddings there is NO edit-staleness problem to chase with
--    triggers — only a bump of the representation signature (model) drives re-embedding.
--    UNIQUE (review_id, clause_index) is the upsert key the embed engine writes on.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.clause_embeddings (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id      UUID NOT NULL,
  review_id      UUID NOT NULL REFERENCES public.contract_reviews(id) ON DELETE CASCADE,
  document_id    UUID REFERENCES public.documents(id) ON DELETE SET NULL,
  clause_index   INT  NOT NULL,
  clause_title   TEXT,
  clause_text    TEXT,
  language       TEXT,
  embedding      vector(1536),
  embedding_hash TEXT,
  model          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (review_id, clause_index)
);

-- HNSW cosine index (kept for completeness / other query shapes; the match function below uses an
-- exact tenant-scoped scan, which does not rely on it — see the multi-tenant note there).
CREATE INDEX IF NOT EXISTS idx_clause_embeddings_vec
  ON public.clause_embeddings USING hnsw (embedding vector_cosine_ops);
-- Serves the exact tenant-scoped scan's pre-filter (tenant + current signature).
CREATE INDEX IF NOT EXISTS idx_clause_embeddings_tenant_model
  ON public.clause_embeddings (tenant_id, model);
-- Serves the warmer's per-review anti-join (which reviews still need embedding).
CREATE INDEX IF NOT EXISTS idx_clause_embeddings_review_model
  ON public.clause_embeddings (review_id, model);

ALTER TABLE public.clause_embeddings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'clause_embeddings'
      AND policyname = 'clause_embeddings_tenant_isolation'
  ) THEN
    CREATE POLICY clause_embeddings_tenant_isolation ON public.clause_embeddings
      FOR ALL
      USING (tenant_id = public.get_user_tenant_id())
      WITH CHECK (tenant_id = public.get_user_tenant_id());
  END IF;
END $$;

-- Stamp tenant_id from the caller on insert (the shared set_tenant_id trigger). The service-role
-- worker has no auth.uid(), so the embed engine ALWAYS sets tenant_id explicitly from each review's
-- own row; the trigger only fills a NULL, so an explicit value is left untouched and a forged one is
-- rejected by the policy above.
DROP TRIGGER IF EXISTS set_tenant_id_clause_embeddings ON public.clause_embeddings;
CREATE TRIGGER set_tenant_id_clause_embeddings
  BEFORE INSERT ON public.clause_embeddings
  FOR EACH ROW EXECUTE FUNCTION public.set_tenant_id();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.clause_embeddings TO authenticated;

-- ============================================================
-- 3. kNN: the clauses most similar to a probe vector (cosine), tenant-scoped EXACT scan.
--    Same multi-tenant-correctness reasoning as match_similar_cases (00010): a GLOBAL HNSW index would
--    return its ef_search-nearest vectors across ALL tenants FIRST and RLS-filter AFTER — a silent
--    under-return precisely at scale. We narrow to the caller's own current-signature vectors in a
--    MATERIALIZED CTE, then exact-sort that small set by cosine (the HNSW index can't apply to a CTE
--    result). Always correct, needs no GUC.
--
--    p_exclude_review drops the clauses of the review currently being viewed so a clause never matches
--    itself. Joins contract_reviews only for the k result rows (display metadata).
-- ============================================================
DROP FUNCTION IF EXISTS public.match_similar_clauses_by_embedding(vector, INT, REAL, TEXT, UUID);
CREATE OR REPLACE FUNCTION public.match_similar_clauses_by_embedding(
  p_embedding      vector(1536),
  p_match_count    INT  DEFAULT 5,
  p_min_similarity REAL DEFAULT 0,
  p_model          TEXT DEFAULT NULL,
  p_exclude_review UUID DEFAULT NULL
)
RETURNS TABLE (
  clause_id     UUID,
  review_id     UUID,
  document_name TEXT,
  case_id       UUID,
  clause_title  TEXT,
  clause_text   TEXT,
  language      TEXT,
  similarity    REAL
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH tenant_vecs AS MATERIALIZED (
    SELECT ce.id, ce.review_id, ce.clause_title, ce.clause_text, ce.language, ce.embedding
    FROM public.clause_embeddings ce
    WHERE ce.tenant_id = public.get_user_tenant_id()
      AND ce.embedding IS NOT NULL
      AND (p_model IS NULL OR ce.model = p_model)
      AND (p_exclude_review IS NULL OR ce.review_id <> p_exclude_review)
  )
  SELECT
    tv.id, tv.review_id, cr.document_name, cr.case_id,
    tv.clause_title, tv.clause_text, tv.language,
    (1 - (tv.embedding <=> p_embedding))::REAL AS similarity
  FROM tenant_vecs tv
  LEFT JOIN public.contract_reviews cr ON cr.id = tv.review_id
  WHERE (1 - (tv.embedding <=> p_embedding)) >= p_min_similarity
  ORDER BY tv.embedding <=> p_embedding
  LIMIT GREATEST(p_match_count, 0);
$$;

REVOKE ALL ON FUNCTION public.match_similar_clauses_by_embedding(vector, INT, REAL, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.match_similar_clauses_by_embedding(vector, INT, REAL, TEXT, UUID) TO authenticated;

-- ============================================================
-- 4. Worklists: reviews whose clauses aren't (fully) embedded at the current signature.
--    A review's clauses live in contract_reviews.result->'clauses' (JSONB); the embed engine reads
--    them and writes one clause_embeddings row per clause. A review needs (more) embedding when the
--    count of its current-signature clause rows is LESS than the number of clauses in result — this
--    count-based anti-join (not a bare NOT EXISTS) also resumes a PARTIALLY embedded review. Poison
--    markers (embedding NULL, model = signature) count as done, so an un-embeddable clause is not
--    re-billed forever.
--
--    SECURITY INVOKER variant (RLS-scoped) for the route's after() backfill; SECURITY DEFINER
--    cross-tenant variant (service_role only) for the durable /api/ai/embed-contracts worker.
-- ============================================================
CREATE OR REPLACE FUNCTION public.select_unembedded_reviews(
  p_signature TEXT,
  p_limit     INT DEFAULT 50,
  p_after     TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (id UUID, created_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT r.id, r.created_at
  FROM public.contract_reviews r
  WHERE r.result IS NOT NULL
    AND CASE WHEN jsonb_typeof(r.result -> 'clauses') = 'array'
             THEN jsonb_array_length(r.result -> 'clauses') ELSE 0 END
        > (SELECT count(*) FROM public.clause_embeddings ce
           WHERE ce.review_id = r.id AND ce.model = p_signature)
    AND (p_after IS NULL OR r.created_at > p_after)
  ORDER BY r.created_at ASC, r.id ASC
  LIMIT GREATEST(p_limit, 0);
$$;

REVOKE ALL ON FUNCTION public.select_unembedded_reviews(TEXT, INT, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.select_unembedded_reviews(TEXT, INT, TIMESTAMPTZ) TO authenticated;

CREATE OR REPLACE FUNCTION public.select_unembedded_reviews_global(
  p_signature TEXT,
  p_limit     INT DEFAULT 50
)
RETURNS TABLE (id UUID, created_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT r.id, r.created_at
  FROM public.contract_reviews r
  WHERE r.result IS NOT NULL
    AND CASE WHEN jsonb_typeof(r.result -> 'clauses') = 'array'
             THEN jsonb_array_length(r.result -> 'clauses') ELSE 0 END
        > (SELECT count(*) FROM public.clause_embeddings ce
           WHERE ce.review_id = r.id AND ce.model = p_signature)
  ORDER BY r.created_at ASC, r.id ASC
  LIMIT GREATEST(p_limit, 0);
$$;

REVOKE ALL ON FUNCTION public.select_unembedded_reviews_global(TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.select_unembedded_reviews_global(TEXT, INT) TO service_role;
