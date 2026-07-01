-- E-CASE — 00012: §7 case-classification PRODUCTION HARDENING.
--
-- Closes the architecture/scale gaps a production-readiness review found (the feature was correct
-- on the happy path but not hardened for a real multi-tenant product). Everything here is additive
-- + idempotent. Apply in the Supabase SQL Editor AFTER 00008–00011 + seed_demo_lawyers.
--
-- ⚠️ NOTE on live re-apply: the CREATE INDEX statements below are plain (not CONCURRENTLY) because
--    at first apply these tables are small/empty. To add them to a LIVE high-traffic table later,
--    run each CREATE INDEX CONCURRENTLY *outside* a transaction (the SQL Editor wraps a paste in one
--    transaction, so run those lines individually).
SET search_path = public, extensions;

-- ============================================================
-- 1. Harden get_user_tenant_id() — the linchpin of ALL tenant isolation (every RLS policy + every
--    §7 RPC resolves the caller's tenant through it), yet it was the one SECURITY DEFINER function
--    with a MUTABLE search_path. Behaviour-neutral: pin the path so a shadowing schema can't be
--    injected ahead of public. (Supabase's linter flags exactly this.)
-- ============================================================
ALTER FUNCTION public.get_user_tenant_id() SET search_path = pg_catalog, public;

-- ============================================================
-- 2. Indexes for §7 hot query patterns.
--    - case_embeddings(tenant_id, model): the per-classify warm-gate COUNT (count WHERE model=sig,
--      RLS-rewritten to add tenant_id=...) was seq-scanning the WHOLE shared cross-tenant table on
--      every request; this makes it an index-only scan of the caller's rows. Also serves the new
--      exact tenant-scoped similarity scan (00010/00011).
--    - cases(tenant_id, created_at DESC): getCases + the backfill ordering (ORDER BY created_at DESC
--      LIMIT N) currently top-N sort the tenant's whole case set on every page mount + locale switch.
--    - case_notes(case_id, created_at DESC, id DESC): serves the newest-notes lookup directly
--      (supersedes the plain idx_case_notes_case for that access path).
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_case_embeddings_tenant_model ON public.case_embeddings (tenant_id, model);
CREATE INDEX IF NOT EXISTS idx_cases_tenant_created          ON public.cases (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_case_notes_case_created       ON public.case_notes (case_id, created_at DESC, id DESC);

-- ============================================================
-- 3. Per-tenant AI opt-out. A firm may not consent to sending case content to OpenAI; this is the
--    code-side switch (the DPA / zero-retention / sub-processor disclosure is a separate contractual
--    step). Default TRUE so existing tenants are unchanged; the route refuses AI when FALSE.
-- ============================================================
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS ai_enabled BOOLEAN NOT NULL DEFAULT TRUE;

-- Idempotency: a hash of the grounding context the classification was produced from. The route
-- short-circuits a re-classify of an UNCHANGED case (same hash) to the stored result instead of
-- billing a fresh gpt-4.1 completion; the "Re-classify" button forces a refresh regardless.
ALTER TABLE public.ai_classifications ADD COLUMN IF NOT EXISTS grounding_hash TEXT;

-- ============================================================
-- 4. Embed-on-write: keep similarity vectors fresh. Once a case has a current-signature embedding
--    the backfill never reconsiders it, so edits to subject/notes/type or new case_notes rows used
--    to leave the vector stale forever (case_notes INSERTs don't even bump cases.updated_at). These
--    triggers mark the case's embedding stale (model = NULL) so the corpus warmer re-embeds it; the
--    match RPCs already exclude non-current-signature rows, so a stale vector stops being matched
--    immediately. SECURITY DEFINER so it can update case_embeddings regardless of the writer's grants;
--    case_id is a global PK so it maps to exactly one row.
-- ============================================================
CREATE OR REPLACE FUNCTION public.mark_case_embedding_stale()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_case_id UUID;
BEGIN
  IF TG_TABLE_NAME = 'cases' THEN
    v_case_id := NEW.id;
  ELSE
    v_case_id := COALESCE(NEW.case_id, OLD.case_id);
  END IF;
  UPDATE public.case_embeddings SET model = NULL WHERE case_id = v_case_id;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS stale_embed_on_case_update ON public.cases;
CREATE TRIGGER stale_embed_on_case_update
  AFTER UPDATE OF subject, notes, case_type_id ON public.cases
  FOR EACH ROW EXECUTE FUNCTION public.mark_case_embedding_stale();

DROP TRIGGER IF EXISTS stale_embed_on_case_note_change ON public.case_notes;
CREATE TRIGGER stale_embed_on_case_note_change
  AFTER INSERT OR UPDATE OR DELETE ON public.case_notes
  FOR EACH ROW EXECUTE FUNCTION public.mark_case_embedding_stale();

-- ============================================================
-- 5. select_unembedded_case_ids: the corpus warmer's worklist, with NO 2000-row cap. The old
--    backfill only ever scanned the newest 2000 cases, so a firm over 2000 cases never embedded its
--    tail AND the warm-gate could never trip (perpetual per-request rescans). This returns the
--    OLDEST cases still lacking a current-signature embedding (anti-join on case_embeddings), so the
--    warmer walks the WHOLE corpus over successive runs and naturally converges. SECURITY INVOKER →
--    RLS scopes it to the caller's tenant. p_after is an optional keyset cursor for a durable worker.
-- ============================================================
CREATE OR REPLACE FUNCTION public.select_unembedded_case_ids(
  p_signature TEXT,
  p_limit INT DEFAULT 100,
  p_after TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (id UUID, created_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT c.id, c.created_at
  FROM public.cases c
  LEFT JOIN public.case_embeddings e ON e.case_id = c.id
  WHERE (e.case_id IS NULL OR e.model IS DISTINCT FROM p_signature)
    AND (p_after IS NULL OR c.created_at > p_after)
  ORDER BY c.created_at ASC, c.id ASC
  LIMIT GREATEST(p_limit, 0);
$$;

REVOKE ALL ON FUNCTION public.select_unembedded_case_ids(TEXT, INT, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.select_unembedded_case_ids(TEXT, INT, TIMESTAMPTZ) TO authenticated;

-- 5b. CROSS-TENANT worklist for the DURABLE corpus worker (/api/ai/embed-corpus). That worker runs as
--     service_role with NO user session, so the tenant-scoped select_unembedded_case_ids above
--     (SECURITY INVOKER -> get_user_tenant_id() = NULL) would return nothing for it. This variant is
--     SECURITY DEFINER with no tenant filter so it sees every tenant's unembedded cases — and is
--     GRANTed to service_role ONLY (a normal user cannot enumerate other tenants' cases through it).
CREATE OR REPLACE FUNCTION public.select_unembedded_case_ids_global(
  p_signature TEXT,
  p_limit INT DEFAULT 100
)
RETURNS TABLE (id UUID, created_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT c.id, c.created_at
  FROM public.cases c
  LEFT JOIN public.case_embeddings e ON e.case_id = c.id
  WHERE (e.case_id IS NULL OR e.model IS DISTINCT FROM p_signature)
  ORDER BY c.created_at ASC, c.id ASC
  LIMIT GREATEST(p_limit, 0);
$$;

REVOKE ALL ON FUNCTION public.select_unembedded_case_ids_global(TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.select_unembedded_case_ids_global(TEXT, INT) TO service_role;

-- ============================================================
-- 6. get_lawyer_stats_by_specialization: compute the "Suggested Team" stats IN POSTGRES instead of
--    shipping every matched lawyer's full case_teams history to the browser and aggregating in JS
--    (unbounded payload that grows with firm caseload). Returns one small row per lawyer. winRate is
--    OVERALL (won/(won+lost) across all their cases, every practice area) — the UI labels it as such.
--    SECURITY INVOKER → RLS scopes profiles/case_teams/cases to the caller's tenant; is_active filters
--    out departed lawyers. Mirrors getLawyersBySpecialization's contract exactly.
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_lawyer_stats_by_specialization(p_code TEXT)
RETURNS TABLE (
  id            UUID,
  full_name_en  TEXT,
  full_name_ar  TEXT,
  role          TEXT,
  cases_in_category INT,
  total_cases   INT,
  win_rate      INT,
  rating        NUMERIC
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  WITH lawyers AS (
    SELECT p.id, p.full_name_en, p.full_name_ar, p.role, p.rating
    FROM public.profiles p
    WHERE p.specializations @> ARRAY[p_code]
      AND p.is_active = TRUE
  ),
  team AS (
    SELECT ct.user_id, ct.case_id, lc.code AS type_code, c.outcome
    FROM public.case_teams ct
    JOIN public.cases c ON c.id = ct.case_id
    LEFT JOIN public.lookup_codes lc ON lc.id = c.case_type_id
    WHERE ct.user_id IN (SELECT id FROM lawyers)
  ),
  agg AS (
    SELECT user_id,
      COUNT(DISTINCT case_id) FILTER (WHERE type_code = p_code)      AS cases_in_category,
      COUNT(DISTINCT case_id)                                        AS total_cases,
      COUNT(DISTINCT case_id) FILTER (WHERE outcome = 'won')         AS won,
      COUNT(DISTINCT case_id) FILTER (WHERE outcome = 'lost')        AS lost
    FROM team
    GROUP BY user_id
  )
  SELECT
    l.id, l.full_name_en, l.full_name_ar, l.role,
    COALESCE(a.cases_in_category, 0)::INT,
    COALESCE(a.total_cases, 0)::INT,
    CASE WHEN COALESCE(a.won, 0) + COALESCE(a.lost, 0) > 0
         THEN ROUND(a.won::numeric / (a.won + a.lost) * 100)::INT
         ELSE NULL END,
    l.rating
  FROM lawyers l
  LEFT JOIN agg a ON a.user_id = l.id
  ORDER BY COALESCE(a.cases_in_category, 0) DESC, COALESCE(a.total_cases, 0) DESC, l.full_name_en ASC;
$$;

REVOKE ALL ON FUNCTION public.get_lawyer_stats_by_specialization(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_lawyer_stats_by_specialization(TEXT) TO authenticated;

-- ============================================================
-- 7. Prune the rate-limit table. ai_rate_limits inserts a permanent row per (tenant,user,action,
--    window) and nothing prunes it — over months it bloats the table that guards spend. Schedule a
--    daily prune via pg_cron. GUARDED: if pg_cron isn't installed the migration still succeeds; in
--    that case enable it (Supabase → Database → Extensions → pg_cron) and re-run this block, or run
--    the DELETE from any other scheduler.
-- ============================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    BEGIN
      PERFORM cron.unschedule('prune-ai-rate-limits');
    EXCEPTION WHEN OTHERS THEN
      NULL; -- not yet scheduled
    END;
    PERFORM cron.schedule(
      'prune-ai-rate-limits',
      '0 3 * * *',
      $cron$DELETE FROM public.ai_rate_limits WHERE window_start < now() - interval '2 days'$cron$
    );
  END IF;
END $$;
