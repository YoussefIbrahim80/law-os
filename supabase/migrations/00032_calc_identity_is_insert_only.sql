-- E-CASE — 00032: a firm rule that had ever been used in a calculation could not be deleted.
--
-- 00031 C gave court_rule_calcs a CHECK requiring each history row to name the rule it was for:
--
--     CHECK (rule_id IS NOT NULL OR btrim(coalesce(builtin_rule_key, '')) <> '')
--
-- That is the right rule for an INSERT and the wrong mechanism for it, because a CHECK is re-evaluated on
-- every UPDATE — including the UPDATE that Postgres itself performs when the FK fires.
--
-- `rule_id` is deliberately `ON DELETE SET NULL`: deleting a rule must not delete the record that it was
-- once used, which is exactly why the row also snapshots `rule_title`. So deleting a firm rule sets
-- `rule_id` to NULL, and for a FIRM rule `builtin_rule_key` is (correctly) NULL too — both sides of the
-- CHECK go false, the constraint fails, and the DELETE is refused:
--
--     23514: new row for relation "court_rule_calcs" violates check constraint
--            "court_rule_calcs_rule_identified"
--
-- Found by driving the app's own delete button, not by review: the rule could be created, used, and then
-- never removed. The snapshot columns are what actually guarantee a history row is identifiable, and
-- `rule_title` is already NOT NULL, so nothing is lost by letting both id columns be null after the fact.
--
-- This is the §5 canon in miniature, from the other direction. That lesson was "enumerate every path that
-- can reach the state and enforce at the one point they all cross." The symmetric failure is enforcing at a
-- point that catches a path you did not intend — here, the referential action the schema performs on your
-- behalf. Ask of any CHECK: is this true of every ROW, or only of every INSERT? Only the first belongs in a
-- CHECK.
--
-- FIX: drop the CHECK, and enforce the same rule with a BEFORE INSERT trigger, which the FK's later SET NULL
-- cannot trip.
--
-- Idempotent. Apply in the Supabase SQL Editor AFTER 00031.

SET search_path = public, extensions;

ALTER TABLE public.court_rule_calcs DROP CONSTRAINT IF EXISTS court_rule_calcs_rule_identified;

CREATE OR REPLACE FUNCTION public.court_rule_calc_identifies_rule()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  -- At INSERT a calculation must say which rule it was for: a firm rule's id, or a built-in's stable key.
  -- Afterwards the rule may be deleted and rule_id go NULL — rule_title is NOT NULL and carries the
  -- identity from then on.
  IF NEW.rule_id IS NULL AND btrim(coalesce(NEW.builtin_rule_key, '')) = '' THEN
    RAISE EXCEPTION 'a calculation must name the rule it was computed from' USING ERRCODE = 'CR003';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.court_rule_calc_identifies_rule() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS court_rule_calcs_identify ON public.court_rule_calcs;
CREATE TRIGGER court_rule_calcs_identify
  BEFORE INSERT ON public.court_rule_calcs
  FOR EACH ROW EXECUTE FUNCTION public.court_rule_calc_identifies_rule();

-- Extend the readiness probe: assert the trigger is attached AND the CHECK is genuinely gone, so a database
-- still carrying 00031's version does not report green while firm-rule deletion is broken on it.
CREATE OR REPLACE FUNCTION public.court_rules_migrations_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  RETURN to_regprocedure('public.enforce_court_rule_cap()') IS NOT NULL
     AND to_regprocedure('public.enforce_court_rule_calc_cap()') IS NOT NULL
     AND to_regprocedure('public.prune_court_rule_calcs(interval)') IS NOT NULL
     AND to_regprocedure('public.court_rule_calc_identifies_rule()') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'court_rules_cap' AND NOT tgisinternal)
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'court_rule_calcs_cap' AND NOT tgisinternal)
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'court_rule_calcs_identify' AND NOT tgisinternal)
     -- 00032: the CHECK that blocked deleting a used firm rule must be GONE.
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rule_calcs_rule_identified')
     AND EXISTS (SELECT 1 FROM pg_indexes
                  WHERE schemaname = 'public' AND indexname = 'case_deadlines_source_unique')
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'case_deadlines_case_required')
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rules_source_url_scheme')
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rules_period_paired')
     AND EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'court_rules'
                    AND column_name = 'period_unit')
     AND has_function_privilege('authenticated', 'public.enforce_court_rule_cap()', 'EXECUTE') = FALSE
     AND has_function_privilege('authenticated', 'public.prune_court_rule_calcs(interval)', 'EXECUTE') = FALSE;
END;
$$;
REVOKE ALL ON FUNCTION public.court_rules_migrations_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.court_rules_migrations_ok() TO service_role;
