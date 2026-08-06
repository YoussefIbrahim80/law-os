-- E-CASE — 00033: the database half of the §3 code review.
--
-- Four defects, all found by review rather than by use, and all of a kind that the app cannot fix on its own
-- because the enforcement point is the database:
--
--   A. `authenticated` held UPDATE and DELETE on the append-only calculation history, so any tenant member
--      could rewrite a stored due date through PostgREST.
--   B. The 5000-row history cap had no relief reachable from the product: once hit, every calculation failed
--      to save forever, and the only cleanup was a service_role function scheduled post-deploy.
--   C. `case_deadlines` — the third table this feature writes, and the only one rendered on a shared page —
--      had no cap at all, while its two siblings had one each.
--   D. `court_rules_tenant_jurisdiction_idx` indexes a predicate the feature never sends.
--
-- It also takes SOLE OWNERSHIP of `court_rules_migrations_ok()`. That function was defined twice, in 00031
-- and again in 00032, with the same signature — so re-running 00031 (which the RUNBOOK calls safe) replaced
-- 00032's probe with the older body and blinded the check that would have caught the constraint 00031 was
-- simultaneously resurrecting. A probe belongs in exactly one file: the LAST one, which is the only file
-- that knows every object that ought to exist.
--
-- Idempotent. Apply in the Supabase SQL Editor AFTER 00031 and 00032.

SET search_path = public, extensions;

-- ============================================================
-- A. The history table is append-only. Grant it that way.
--
--    court_rule_calcs records what the product TOLD the lawyer — which is why it snapshots `rule_title`
--    instead of joining to a rule that may later change, and why `holidays_complete` is stored rather than
--    recomputed. 00031 granted `authenticated` all four verbs, so any member of the tenant could PATCH a row
--    to rewrite `due_date`, replace `rule_title`, or flip `holidays_complete` to TRUE and make a result that
--    was flagged uncertain look confirmed. Nothing constrained an UPDATE at all: 00032's identity trigger is
--    BEFORE INSERT, and 00032 drops the CHECK.
--
--    The house form for a record like this is SELECT + a controlled writer (00016). INSERT stays because the
--    page writes its own history row under RLS; UPDATE and DELETE have no caller anywhere in src/.
-- ============================================================
REVOKE UPDATE, DELETE ON public.court_rule_calcs FROM authenticated;

-- ============================================================
-- B. A cap with no relief is a wedge. Make it a ring buffer.
--
--    `enforce_court_rule_calc_cap()` raised CR002 above 5000 rows per tenant. The calculator writes a row on
--    every Calculate click, with no dedupe, so a firm reaches that number by ordinary use — and once there,
--    EVERY subsequent calculation failed to save, permanently. The only relief was
--    `prune_court_rule_calcs()`, which is service_role-only, is scheduled only in crons.sql (a post-deploy
--    step), and deletes by AGE — so it does not touch a history that filled up recently, which is precisely
--    the history that hit the cap.
--
--    Trimming the oldest rows is consistent with what this table already does: retention by age was always
--    the plan, and this is retention by count. It is also the honest reading of the panel, which shows the
--    50 most recent calculations and has never offered a way to browse further back.
--
--    SECURITY DEFINER because A just revoked DELETE from `authenticated` — the trim must run with the
--    owner's rights, not the caller's. Scoped to the tenants named in the transition table, so it can only
--    ever delete rows belonging to the tenant that just inserted.
--
--    CR002 becomes unreachable by ordinary use. That is the point, not an oversight: the copy behind it
--    ("your firm has reached the maximum number of saved calculations") described a state the product now
--    resolves for the firm instead of reporting to it.
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_court_rule_calc_cap()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_tenant UUID;
BEGIN
  FOR v_tenant IN SELECT DISTINCT n.tenant_id FROM newrows n WHERE n.tenant_id IS NOT NULL LOOP
    DELETE FROM public.court_rule_calcs c
     WHERE c.tenant_id = v_tenant
       AND c.id IN (
         SELECT k.id
           FROM public.court_rule_calcs k
          WHERE k.tenant_id = v_tenant
          -- id breaks ties: two calculations in the same statement share created_at to the microsecond, and
          -- an ORDER BY that is not total makes OFFSET non-deterministic.
          ORDER BY k.created_at DESC, k.id DESC
         OFFSET 5000
       );
  END LOOP;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_court_rule_calc_cap() FROM PUBLIC, anon, authenticated;

-- ============================================================
-- C. The cap canon, applied to the table it was missed on.
--
--    §5's lesson was "enumerate EVERY path that reaches the state and enforce where they all cross". 00031 F
--    did that for court_rules and court_rule_calcs and stopped there — but case_deadlines is written by this
--    feature too, is the one surface a colleague reads on a live matter, and is reachable by any
--    same-tenant PostgREST caller looping inserts. It is also what makes the read cap bite: the Deadlines
--    tab reads 200 rows, so without a ceiling a case can hold an unbounded number of filing dates that no
--    screen renders.
--
--    Per CASE rather than per tenant: a firm with a thousand matters is normal, a matter with a thousand
--    deadlines is not. 500 sits deliberately ABOVE the 200-row read limit, so the truncation notice on the
--    Deadlines tab has a reachable true-positive case instead of being decorative.
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_case_deadline_cap()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM public.case_deadlines d
     WHERE d.case_id IN (SELECT DISTINCT n.case_id FROM newrows n WHERE n.case_id IS NOT NULL)
     GROUP BY d.case_id
    HAVING count(*) > 500
  ) THEN
    RAISE EXCEPTION 'too many deadlines on one case' USING ERRCODE = 'CR004';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_case_deadline_cap() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS case_deadlines_cap ON public.case_deadlines;
CREATE TRIGGER case_deadlines_cap
  AFTER INSERT ON public.case_deadlines
  REFERENCING NEW TABLE AS newrows
  FOR EACH STATEMENT EXECUTE FUNCTION public.enforce_case_deadline_cap();

-- ============================================================
-- D. Index the query the feature issues, not the one it reads like.
--
--    00031 E added (tenant_id, jurisdiction) with the comment "the rules list, filtered by tab" — but
--    `getFirmCourtRules` sends no jurisdiction predicate at all; the tab filter is client-side over the
--    merged built-in + firm set. The query it does send is `ORDER BY created_at DESC LIMIT n` under the RLS
--    tenant predicate, which that index cannot serve. Harm is bounded by the 500-row cap, so this is
--    correctness of intent rather than a measured regression — but an index whose comment describes a query
--    nobody sends is a trap for whoever tunes this next.
-- ============================================================
CREATE INDEX IF NOT EXISTS court_rules_tenant_created_idx
  ON public.court_rules (tenant_id, created_at DESC);
DROP INDEX IF EXISTS public.court_rules_tenant_jurisdiction_idx;

-- ============================================================
-- E. The health probe — ONE definition, in the last file of the chain.
--
--    Asserts the objects of all three migrations. Both directions of every lockdown per 00025 G.3: a
--    too-narrow REVOKE is caught as well as a missing one, which is what makes A and B verifiable from
--    /api/health rather than from someone's memory of having run this.
-- ============================================================
CREATE OR REPLACE FUNCTION public.court_rules_migrations_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  RETURN
     -- 00031: the cap machinery and the retention function.
         to_regprocedure('public.enforce_court_rule_cap()') IS NOT NULL
     AND to_regprocedure('public.enforce_court_rule_calc_cap()') IS NOT NULL
     AND to_regprocedure('public.prune_court_rule_calcs(interval)') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'court_rules_cap' AND NOT tgisinternal)
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'court_rule_calcs_cap' AND NOT tgisinternal)
     -- 00031 D: the duplicate guard on Add-to-Case.
     AND EXISTS (SELECT 1 FROM pg_indexes
                  WHERE schemaname = 'public' AND indexname = 'case_deadlines_source_unique')
     -- 00031 B/C: the constraints that make a deadline reachable and a link safe.
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'case_deadlines_case_required')
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rules_source_url_scheme')
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rules_period_paired')
     -- 00031 B.1: the rename happened (a database still on 00002 has period_days).
     AND EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'court_rules'
                    AND column_name = 'period_unit')
     -- 00032: identity is enforced on INSERT, and the CHECK that made a used rule undeletable is GONE.
     AND to_regprocedure('public.court_rule_calc_identifies_rule()') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'court_rule_calcs_identify' AND NOT tgisinternal)
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rule_calcs_rule_identified')
     -- 00033 C: the third cap.
     AND to_regprocedure('public.enforce_case_deadline_cap()') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'case_deadlines_cap' AND NOT tgisinternal)
     -- 00033 D: the index the read actually uses.
     AND EXISTS (SELECT 1 FROM pg_indexes
                  WHERE schemaname = 'public' AND indexname = 'court_rules_tenant_created_idx')
     -- 00033 A: history is append-only for a user session. Asserted as the ABSENCE of a privilege, which is
     -- the only way a revoke that silently failed to apply is distinguishable from one that worked.
     AND has_table_privilege('authenticated', 'public.court_rule_calcs', 'UPDATE') = FALSE
     AND has_table_privilege('authenticated', 'public.court_rule_calcs', 'DELETE') = FALSE
     AND has_table_privilege('authenticated', 'public.court_rule_calcs', 'INSERT') = TRUE
     -- The internal trigger functions must NOT be reachable from a user session.
     AND has_function_privilege('authenticated', 'public.enforce_court_rule_cap()', 'EXECUTE') = FALSE
     AND has_function_privilege('authenticated', 'public.enforce_case_deadline_cap()', 'EXECUTE') = FALSE
     AND has_function_privilege('authenticated', 'public.prune_court_rule_calcs(interval)', 'EXECUTE') = FALSE;
END;
$$;
REVOKE ALL ON FUNCTION public.court_rules_migrations_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.court_rules_migrations_ok() TO service_role;
