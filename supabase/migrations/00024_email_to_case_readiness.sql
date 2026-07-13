-- E-CASE — 00024: §9 email-to-case product-readiness DB objects (from the readiness review).
--
-- Five cohesive additions, all lifecycle / ops / scale, none change existing behaviour:
--   A. prune_orphaned_email_tasks() — sweep email-derived tasks left case-less by a case deletion (lifecycle).
--   B. prune_ai_audit()             — give the generalised AI audit table the retention lever every other AI
--                                     table has (lifecycle).
--   C. email_to_case_migrations_ok() — a REAL check that the BEHAVIOURAL migrations 00020-00023 (functions,
--                                     triggers, grant lockdown) are installed, so /api/health stops reporting
--                                     migrationsComplete: true when they are not (ops honesty).
--   D. email_to_case_stats()        — firm-wide (distinct-email) KPI counts, RLS-scoped, replacing the page's
--                                     three per-locale exact COUNT(*)s (correctness + scale).
--   E. index (tenant_id, grounding_hash) supporting D's distinct-email counts.
SET search_path = public, extensions;

-- ============================================================
-- A. Sweep orphaned email-derived tasks.
--    tasks.case_id is ON DELETE SET NULL (00001), so deleting a CASE nulls its tasks' case_id rather than
--    removing them. An email-derived deadline task then survives with case_id = NULL and NO UI renders it
--    (/cases/[id] needs a case; /tasks does not read Supabase), so it becomes an invisible, un-erasable row.
--    This service_role sweep gives that leak an owner. An age window keeps a just-orphaned task around briefly
--    in case the case deletion is reverted; anything older is genuinely stranded. Cross-tenant by design (a
--    scheduled maintenance job), so locked to service_role with the 00022 pattern.
CREATE OR REPLACE FUNCTION public.prune_orphaned_email_tasks(p_older_than INTERVAL DEFAULT INTERVAL '30 days')
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE n INTEGER;
BEGIN
  DELETE FROM public.tasks
   WHERE case_id IS NULL
     AND source_feature = 'email_to_case'
     AND created_at < now() - p_older_than;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.prune_orphaned_email_tasks(INTERVAL) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_orphaned_email_tasks(INTERVAL) TO service_role;

-- ============================================================
-- B. Retention for the generalised AI audit table.
--    §9 writes contract_review_audit (generalised in 00018) on generate/view/apply/link/delete, and the
--    cache-hit reopen audits a 'view' on EVERY re-open — the highest-write-rate action — while the table had
--    no prune at all (00016 pruned ai_usage + contract_reviews, not audit). Audit legitimately warrants long
--    retention, so the default window is deliberately long; it exists so a firm CAN age rows out per policy.
--    Rows hold only ids (no email text), so this is a growth lever, not a PII-erasure path.
CREATE OR REPLACE FUNCTION public.prune_ai_audit(p_older_than INTERVAL DEFAULT INTERVAL '730 days')
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE n INTEGER;
BEGIN
  DELETE FROM public.contract_review_audit WHERE created_at < now() - p_older_than;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.prune_ai_audit(INTERVAL) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_ai_audit(INTERVAL) TO service_role;

-- ============================================================
-- C. Verify the BEHAVIOURAL migrations that /api/health cannot head-count.
--    00020 (prune fn), 00021 (link triggers) and 00022/00023 (grant lockdown) add functions, triggers and
--    grants — no table/column for PostgREST to probe — so migrationsComplete used to go green without them,
--    while cross-language linking was silently broken. This SECURITY DEFINER check (service_role-only, called
--    by the health probe's service-role client) positively verifies: the functions exist, the triggers are
--    installed, AND the cross-tenant functions are NOT executable by `authenticated` (i.e. the lockdown held).
CREATE OR REPLACE FUNCTION public.email_to_case_migrations_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  prune_fn     regprocedure := to_regprocedure('public.prune_old_email_extractions(integer)');
  inherit_fn   regprocedure := to_regprocedure('public.inherit_email_link()');
  propagate_fn regprocedure := to_regprocedure('public.propagate_email_link()');
BEGIN
  -- 00020 + 00021 functions present.
  IF prune_fn IS NULL OR inherit_fn IS NULL OR propagate_fn IS NULL THEN RETURN FALSE; END IF;
  -- 00021 triggers installed on the table.
  IF NOT EXISTS (SELECT 1 FROM pg_trigger
                  WHERE tgname = 'inherit_email_link' AND tgrelid = 'public.ai_email_extractions'::regclass)
     OR NOT EXISTS (SELECT 1 FROM pg_trigger
                  WHERE tgname = 'propagate_email_link' AND tgrelid = 'public.ai_email_extractions'::regclass)
  THEN RETURN FALSE; END IF;
  -- 00022 + 00023 lockdown held: the cross-tenant fns are NOT reachable from a user session.
  IF has_function_privilege('authenticated', prune_fn, 'EXECUTE')
     OR has_function_privilege('authenticated', propagate_fn, 'EXECUTE')
  THEN RETURN FALSE; END IF;
  RETURN TRUE;
END; $$;
REVOKE ALL ON FUNCTION public.email_to_case_migrations_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.email_to_case_migrations_ok() TO service_role;

-- ============================================================
-- D. Firm-wide KPI counts, by DISTINCT EMAIL (grounding_hash), not per language row.
--    The page counted rows filtered by the UI locale, so "Emails processed" changed on a locale switch and
--    under-reported a bilingual firm (an email processed on /en was absent from every /ar stat). An email is
--    ONE thing across its language rows (shared grounding_hash), so count DISTINCT grounding_hash is the true
--    firm total. SECURITY INVOKER (the default) — RLS scopes the counts to the caller's tenant automatically,
--    so no tenant argument and no way to read another firm's numbers.
CREATE OR REPLACE FUNCTION public.email_to_case_stats()
RETURNS TABLE(processed BIGINT, linked BIGINT, this_week BIGINT)
LANGUAGE sql STABLE SET search_path = public, extensions AS $$
  SELECT
    count(DISTINCT grounding_hash),
    count(DISTINCT grounding_hash) FILTER (WHERE matched_case_id IS NOT NULL),
    count(DISTINCT grounding_hash) FILTER (WHERE created_at >= now() - INTERVAL '7 days')
  FROM public.ai_email_extractions
  WHERE grounding_hash IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.email_to_case_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.email_to_case_stats() TO authenticated;

-- E. Support D's distinct-email counts (and any (tenant, email) lookup) with a covering index.
CREATE INDEX IF NOT EXISTS idx_ai_email_extractions_tenant_hash
  ON public.ai_email_extractions (tenant_id, grounding_hash);
