-- E-CASE — 00015: §8 Contract Review follow-ups (code-review round 2).
--
-- (a) match_similar_clauses_by_embedding: exclude precedent clauses from ANY review of the SAME contract,
--     not just the single review being viewed — so a force Re-review (a new row whose clauses are byte-
--     identical) or the OTHER-language review of the same document no longer surfaces the contract's own
--     clauses as "similar precedents". Same signature, so the route is unchanged. Exclusion is now by
--     grounding_hash (content-only, language-independent) with a review_id fallback.
--
-- (b) contract_review_chunks: a short-lived per-chunk result cache so a TRANSIENT failure on one chunk of
--     a multi-chunk review doesn't discard the already-billed successful chunks — a retry reuses them
--     instead of re-billing gpt-4.1 for every chunk. Cleared once the full review persists; a prune
--     backstops abandoned partials.
--
-- Additive + idempotent. Apply in the Supabase SQL Editor AFTER 00014.
SET search_path = public, extensions;

CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================
-- (a) Grounding-aware precedent exclusion (replaces the review_id-only exclusion from 00013).
-- ============================================================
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
      -- Exclude the current review AND every OTHER review of the SAME contract (matched by
      -- grounding_hash), so a re-review or the other-language review of this contract can't return its
      -- own near-identical clauses as precedents. Falls back to review_id-only when grounding_hash is
      -- null. cr.id is a PK (never null), so the NOT IN set never contains NULL.
      AND (
        p_exclude_review IS NULL
        OR (
          ce.review_id <> p_exclude_review
          AND ce.review_id NOT IN (
            SELECT cr.id FROM public.contract_reviews cr
            WHERE cr.grounding_hash IS NOT NULL
              AND cr.grounding_hash = (
                SELECT g.grounding_hash FROM public.contract_reviews g WHERE g.id = p_exclude_review
              )
          )
        )
      )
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
-- (b) contract_review_chunks: per-chunk result cache (transient-failure re-bill guard).
--     tenant_id is set EXPLICITLY by the route (NO set_tenant_id trigger) so upsert's ON CONFLICT can
--     target the full PK; RLS still isolates by tenant on read/write.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.contract_review_chunks (
  tenant_id      UUID NOT NULL,
  grounding_hash TEXT NOT NULL,
  language       TEXT NOT NULL,
  chunk_index    INT  NOT NULL,
  chunk_hash     TEXT NOT NULL,
  output         JSONB NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, grounding_hash, language, chunk_index)
);

ALTER TABLE public.contract_review_chunks ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'contract_review_chunks'
      AND policyname = 'contract_review_chunks_tenant_isolation'
  ) THEN
    CREATE POLICY contract_review_chunks_tenant_isolation ON public.contract_review_chunks
      FOR ALL
      USING (tenant_id = public.get_user_tenant_id())
      WITH CHECK (tenant_id = public.get_user_tenant_id());
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contract_review_chunks TO authenticated;

CREATE INDEX IF NOT EXISTS idx_contract_review_chunks_created ON public.contract_review_chunks (created_at);

-- Backstop for abandoned partial reviews (a multi-chunk review that failed and was never retried).
-- Schedule via pg_cron/pg_net after deploy, or run manually; correctness does not depend on it.
CREATE OR REPLACE FUNCTION public.prune_contract_review_chunks(p_older_than INTERVAL DEFAULT '1 day')
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.contract_review_chunks WHERE created_at < now() - p_older_than;
$$;
REVOKE ALL ON FUNCTION public.prune_contract_review_chunks(INTERVAL) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.prune_contract_review_chunks(INTERVAL) TO service_role;
