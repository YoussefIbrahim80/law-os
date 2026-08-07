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
-- And it takes sole ownership of TWO MORE objects that turned out to have the same problem, because B and D
-- as first written only REPLACED what 00031 still created: `enforce_court_rule_calc_cap()` with its trigger,
-- and the rules-list index. Replacing an object from a later file is not ownership — it holds exactly until
-- somebody re-applies the earlier one. That is now the third and fourth instance of the same defect in a
-- three-file chain, so the rule is stated once and applied everywhere: an object is CREATED in one file, and
-- where two files disagree about its form, the creating file is the last one.
--
-- Idempotent, and safe to re-apply on a database where it has already run: every statement below is
-- CREATE OR REPLACE, IF NOT EXISTS, a re-attached identical trigger, or a REVOKE of a privilege that is
-- already absent.
--
-- Apply in the Supabase SQL Editor AFTER 00031 and 00032.

SET search_path = public, extensions;

-- ============================================================
-- A. The history table is append-only. Grant it that way.
--
--    court_rule_calcs records what the product TOLD the lawyer — which is why it snapshots `rule_title`
--    instead of joining to a rule that may later change, and why `holidays_complete` is stored rather than
--    recomputed. 00031 itself grants only SELECT and INSERT here — the UPDATE and DELETE this section removes
--    come from the platform default grant Supabase applies to a newly created table in `public`, which is the
--    whole reason this REVOKE is necessary rather than redundant. However they arrived, any member of the
--    tenant could PATCH a row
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
--
--    THIS FILE IS NOW THE ONLY OWNER OF BOTH THE FUNCTION AND ITS TRIGGER. 00031 F used to create the
--    function too, with the rejecting body, and to attach the trigger. Replacing a body from a later file
--    while an earlier file still creates it is not ownership at all — it only holds for as long as nobody
--    re-applies the earlier file, and the RUNBOOK invited exactly that. Re-running 00031 alone would have
--    restored the rejecting body AND dropped the SECURITY DEFINER, wedging every Calculate click for a firm
--    already past 5000 rows, with no relief reachable from the product. The trigger came here with the
--    function because a CREATE TRIGGER in 00031 would name a function 00031 no longer creates.
--
--    ⚠️ E's probe distinguishes this body from the old one partly by matching this function's source for the
--    literal `DELETE FROM public.court_rule_calcs`. If you reword that statement, update the probe with it,
--    or the probe goes back to reporting green for either body — which is the failure it exists to end.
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

-- STATEMENT-level with a transition table, unchanged from 00031 F and for the reason 00031 F gives: a
-- per-row trigger counting existing rows cannot see rows inserted earlier in its own statement, so a bulk
-- insert slips straight past it (the 00029 A lesson). Re-attaching an identical trigger is a no-op on a
-- database where 00031 already attached it.
DROP TRIGGER IF EXISTS court_rule_calcs_cap ON public.court_rule_calcs;
CREATE TRIGGER court_rule_calcs_cap
  AFTER INSERT ON public.court_rule_calcs
  REFERENCING NEW TABLE AS newrows
  FOR EACH STATEMENT EXECUTE FUNCTION public.enforce_court_rule_calc_cap();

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
--
--    The DROP stays even though 00031 no longer creates the index, because it is what fixes the databases
--    where 00031 already did — this one included. Creating the replacement here rather than there is what
--    stops a later single-file re-apply of 00031 from putting the wrong index back under its own
--    IF NOT EXISTS guard.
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
--
--    And for B specifically it asserts a BODY, not an object. Every other line here can ask whether something
--    EXISTS, because every other object in this feature has only ever had one correct form. B's function has
--    had two — 00031's, which refused the insert, and this file's, which trims — and
--    `to_regprocedure('public.enforce_court_rule_calc_cap()') IS NOT NULL` is true of both. That was the
--    original line, and it meant a database on which the wrong body had been restored went on reporting
--    `court_rules_behaviour_00031: true` while every Calculate click failed. A probe that cannot tell the
--    regression from the fix is not a probe; green while broken is the outcome this section exists to end.
-- ============================================================
CREATE OR REPLACE FUNCTION public.court_rules_migrations_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  RETURN
     -- 00031 F: the firm-rule cap. 00031 G: the retention function.
         to_regprocedure('public.enforce_court_rule_cap()') IS NOT NULL
     AND to_regprocedure('public.prune_court_rule_calcs(interval)') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'court_rules_cap' AND NOT tgisinternal)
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
     -- 00033 B: the history cap is the RING BUFFER, not 00031's rejecting body. Three properties, all
     -- inside ONE EXISTS over pg_proc so the privilege test cannot be handed a function that is missing:
     --   • SECURITY DEFINER — load-bearing, not cosmetic. A alone revoked DELETE on this table from
     --     `authenticated`, so a trim running with the caller's rights is refused with 42501 on the very
     --     insert it is meant to make room for. 00031's rejecting body never needed it and never had it,
     --     which is what makes it the cleanest single signal that the wrong body is installed.
     --   • the source contains the trim. A future body could be SECURITY DEFINER and still not trim.
     --   • it is NOT executable by `authenticated`, asserted here rather than beside its two siblings
     --     below because this is the one of the three that runs as the owner.
     AND EXISTS (
           SELECT 1
             FROM pg_proc p
             JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public'
              AND p.proname  = 'enforce_court_rule_calc_cap'
              AND p.pronargs = 0
              AND p.prosecdef
              AND p.prosrc LIKE '%DELETE FROM public.court_rule_calcs%'
              AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
         )
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'court_rule_calcs_cap' AND NOT tgisinternal)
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
