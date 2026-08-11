-- E-CASE — 00041: the 00039/00040 probes reported red on a database where both migrations were perfect.
--
-- 🔴 THE BUG IS IN THE PROBE, NOT THE CONSTRAINT, and the way it is wrong is the transferable part.
--
-- Both probes read `pg_get_constraintdef()` and asserted, among other clauses:
--
--     AND def LIKE '%IN %'          -- "...and it is still a CLOSED set"
--
-- That is the SQL I WROTE. It is not the SQL POSTGRES STORES. Postgres normalises an `IN (a, b, c)` list
-- into `= ANY (ARRAY[a, b, c])` when it parses the constraint, so what comes back is:
--
--     CHECK (((jurisdiction IS NOT NULL) AND (jurisdiction = ANY (ARRAY['dubai'::text, ...]))))
--
-- The substring `IN ` never appears. The clause is therefore FALSE on every database in existence,
-- including a perfectly migrated one, and both probes returned false the moment they were first called —
-- reporting `court_rules_coverage_00039: false` and `court_rules_subject_00040: false` in `/api/health`
-- against a database where `rak` inserted cleanly, the `subject` default applied, and both closed sets
-- correctly refused a bogus value with 23514.
--
-- ⚠️ WHAT MAKES THIS WORTH A MIGRATION OF ITS OWN RATHER THAN A QUIET EDIT. The whole point of 00039 B and
-- 00040 C was to assert BEHAVIOUR rather than existence — `EXISTS (... WHERE conname = ...)` is true of the
-- six-value constraint too, so it would report green on exactly the database those migrations exist to fix.
-- That reasoning was right. The execution then reached for the constraint's TEXT as a proxy for its
-- behaviour and matched that text against the author's own source rather than against the catalogue. A
-- probe that asserts a SYNTACTIC FORM the database is free to rewrite is not a behavioural probe; it is an
-- existence probe with extra steps and a false-negative mode.
--
-- The failure direction is the mild one — red on a healthy database rather than green on a broken one — but
-- it is not harmless. A probe that cries wolf is one an operator learns to skip, and `migrationsComplete`
-- is a single boolean that two permanently-false entries pin to false forever, which hides the NEXT
-- migration that genuinely does not land.
--
-- HOW IT WAS FOUND, because the method matters more than the fix: not by re-reading the SQL, but by testing
-- the constraints from a real authenticated session — inserting a `rak` rule, a `personal_status` rule, and
-- a bogus value of each, and watching what the database actually did. That is the §3 canon about verifying
-- a permission INDEPENDENTLY of the thing that reports it. `/api/health` showing a probe red proves the
-- probe returned false and nothing more.
--
-- ONE OBJECT, ONE OWNER: both functions are DEFINED HERE now. Their `CREATE OR REPLACE` blocks in 00039 and
-- 00040 are replaced by comments pointing at this file, so re-running either of those on a database at
-- 00041 cannot reinstate the broken body.
--
-- Idempotent, and safe to re-run. Apply in the Supabase SQL Editor AFTER 00040.
--
-- ⚠️ IF YOU APPLIED AN EARLIER COPY OF THIS FILE THAT ENDED IN `RAISE EXCEPTION`, IT DID NOTHING. It printed
-- a green ✅ and then rolled itself back — see the long note above the self-test at the bottom. Re-run this
-- version; the trailing SELECT returns a row instead of throwing, so the transaction commits.

SET search_path = public, extensions;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- A shared helper, so the two probes cannot drift on the one question that broke them.
--
-- Accepts EITHER rendering: `= ANY (ARRAY[...])`, which is what Postgres stores for an `IN` list, and
-- `IN (`, in case a future hand-written constraint is stored verbatim or a later Postgres changes its
-- normalisation. Asserting the union of both is not hedging — it is the honest statement of what "this
-- column is restricted to a fixed list" looks like in the catalogue, which is the property being tested.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.constraint_is_closed_set(p_def TEXT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, public AS $$
  SELECT p_def IS NOT NULL AND (p_def LIKE '%= ANY %' OR p_def LIKE '%IN (%');
$$;

REVOKE ALL ON FUNCTION public.constraint_is_closed_set(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.constraint_is_closed_set(TEXT) TO service_role;

COMMENT ON FUNCTION public.constraint_is_closed_set(TEXT) IS
  'Is this pg_get_constraintdef output a fixed-list restriction? Matches the = ANY (ARRAY[...]) form '
  'Postgres actually stores for an IN list, which is what 00039/00040''s probes failed to do.';

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- The 00039 probe, corrected. Definition MOVED here from 00039 B.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.court_rules_coverage_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  def TEXT;
BEGIN
  SELECT pg_get_constraintdef(c.oid)
    INTO def
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public'
     AND t.relname = 'court_rules'
     AND c.conname = 'court_rules_jurisdiction_check';

  IF def IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN
      -- The value 00039 exists to admit, and the six that were already there — so a hand-edit cannot drop
      -- one while adding RAK. These clauses were always correct; only the closed-set test below was not.
      def LIKE '%''rak''%'
      AND def LIKE '%''dubai''%'
      AND def LIKE '%''abudhabi''%'
      AND def LIKE '%''difc''%'
      AND def LIKE '%''adgm''%'
      AND def LIKE '%''sharjah''%'
      AND def LIKE '%''federal''%'
      -- Still a CLOSED set. Without this, widening the constraint to admit anything at all would satisfy
      -- every clause above. Through the shared helper, which knows what Postgres actually stores.
      AND public.constraint_is_closed_set(def)
      AND def LIKE '%IS NOT NULL%';
END;
$$;

REVOKE ALL ON FUNCTION public.court_rules_coverage_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.court_rules_coverage_ok() TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- The 00040 probe, corrected. Definition MOVED here from 00040 C.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.court_rules_subject_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  def TEXT;
  dflt TEXT;
BEGIN
  SELECT pg_get_constraintdef(c.oid)
    INTO def
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public'
     AND t.relname = 'court_rules'
     AND c.conname = 'court_rules_subject_check';

  SELECT column_default
    INTO dflt
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = 'court_rules'
     AND column_name = 'subject';

  IF def IS NULL OR dflt IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN
      def LIKE '%''civil_commercial''%'
      AND def LIKE '%''personal_status''%'
      AND def LIKE '%''rental''%'
      AND def LIKE '%''other''%'
      -- Still closed, and still NULL-tolerant. Losing either breaks a different thing: without the closed
      -- set the label map is handed a value it has no entry for and renders raw; without NULL-tolerance
      -- every pre-00040 firm rule becomes unwritable on its next edit, because an UPDATE re-checks the row.
      AND public.constraint_is_closed_set(def)
      AND def LIKE '%IS NULL%'
      AND dflt LIKE '%civil_commercial%';
END;
$$;

REVOKE ALL ON FUNCTION public.court_rules_subject_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.court_rules_subject_ok() TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- Self-test, run at apply time, in the Editor where the operator can see it.
--
-- 🔴 THIS BLOCK USED TO END IN `RAISE EXCEPTION`, AND THAT DESTROYED THE MIGRATION IT WAS REPORTING ON.
-- Recorded rather than quietly swapped, because the failure is genuinely instructive and the pattern it
-- borrowed is prescribed elsewhere in this repo.
--
-- `supabase/verify/00034_signup_smoke_test.sql` ends in a deliberate `RAISE EXCEPTION` carrying its observed
-- values, and that is CORRECT — the Supabase SQL Editor does not display `RAISE NOTICE`, so a genuine pass
-- otherwise shows only "Success. No rows returned", and a verify script WRITES NOTHING, so aborting the
-- transaction is free. Rollback is the feature there. It doubles as the cleanup.
--
-- A MIGRATION is the opposite case, and the difference is total. DDL in Postgres is transactional: the SQL
-- Editor ran this file as one transaction, so the exception at the bottom rolled back every
-- `CREATE OR REPLACE FUNCTION` above it. The first apply printed
--
--     ✅ 00041 OK — court_rules_coverage_ok()=t court_rules_subject_ok()=t
--
-- and left the database with `constraint_is_closed_set` NOT EXISTING and both probes still running their
-- OLD broken bodies, still returning false. The report was true of a state its own final statement then
-- discarded — the most convincing possible way to be wrong, because ✅ with both values true is exactly
-- what a correct apply looks like.
--
-- ⚠️ THE GENERAL RULE, since this repo's canon prescribes the pattern without stating its precondition:
-- a self-test may only abort the transaction when the transaction contains nothing worth keeping. Ask
-- "what else is in this transaction?" before reaching for RAISE EXCEPTION. In `verify/` the answer is
-- nothing. In `migrations/` it is the entire migration.
--
-- A trailing `SELECT` solves the visibility problem without the rollback: the Editor renders result rows
-- prominently — more prominently than an error, in fact — and the transaction commits. Both probe values
-- are returned as their own columns so a ❌ says which half failed, and the verdict is a third column so
-- nobody has to read two booleans to get an answer.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT
  CASE
    WHEN public.court_rules_coverage_ok() AND public.court_rules_subject_ok()
      THEN '✅ 00041 OK — both probes now agree with the constraints they describe. Re-check /api/health: court_rules_coverage_00039 and court_rules_subject_00040 should both be true.'
    ELSE '❌ 00041 FAILED — read the two columns beside this one. If either is false, 00039/00040 did not apply, or a constraint was hand-edited after they did.'
  END                              AS verdict,
  public.court_rules_coverage_ok() AS court_rules_coverage_ok,
  public.court_rules_subject_ok()  AS court_rules_subject_ok;
