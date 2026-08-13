-- E-CASE — 00041: the 00039/00040 probes reported red on a database where both migrations were perfect.
--
-- 🔴 THE BUG IS IN THE PROBE, NOT THE CONSTRAINT, and the way it is wrong is the transferable part. TWICE:
-- the red-on-healthy defect this file was opened for, and then a FALSE GREEN inside its own correction.
-- Both are below, in that order, because reading them apart loses the point.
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
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- 🔴 AND THEN THE CORRECTION WAS WRONG THE SAME WAY, IN THE OTHER DIRECTION. Recorded here rather than
-- silently repaired, because the second bug is the first bug's twin and the pair is the actual lesson.
--
-- Having stopped matching the constraint's TEXT for its closed-set clause, this file still matched its
-- VALUES as text — and matched them with `LIKE`:
--
--     AND def  LIKE '%''civil_commercial''%'   -- "...and personal_status, rental, other"
--     AND dflt LIKE '%civil_commercial%'       -- "...and the column default is civil_commercial"
--
-- `_` is LIKE's SINGLE-CHARACTER WILDCARD. Unescaped, `civil_commercial` is the pattern "civil, any one
-- character, commercial" — so `civil-commercial`, `civil commercial` and `civilXcommercial` all satisfy it,
-- as do `personal status` and `personalXstatus`. The default clause was the worst of them: unquoted as well
-- as wildcarded, so a hand-edit to `ALTER COLUMN subject SET DEFAULT 'civil-commercial'` — a value the
-- closed set immediately above it REFUSES — left this probe reporting green on a database where every rule
-- the editor created would fail its own CHECK with 23514 and surface as "Something in that rule is not
-- valid." A FALSE GREEN, which is the exact failure mode the whole file was written to eliminate, in the
-- direction the first bug happened not to take.
--
-- ⚠️ THE GENERAL RULE, and it is the same rule twice: A PROBE MUST NOT ASSERT ITS SUBJECT THROUGH A
-- LANGUAGE THAT REINTERPRETS IT. First Postgres rewrote the constraint text out from under a probe that had
-- assumed the author's spelling; then LIKE rewrote the probe's own needle out from under it. Both times the
-- assertion was made in a notation with rules of its own, and both times those rules were forgotten at the
-- moment of writing rather than misunderstood. So every literal comparison in this file now goes through
-- `position(needle in haystack) > 0`, which has no metacharacters and therefore nothing to remember. Not
-- `LIKE ... ESCAPE '\'`: that fixes today's three underscores and leaves the class open for the next value
-- somebody adds. Removing the pattern language removes the class.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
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
--
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════
-- 📋 WHAT MOHAMMED RUNS FOR THIS FIX, IN ORDER. EXACTLY TWO FILES, AND 00031 IS NOT ONE OF THEM.
--
--   STEP 1. Paste ALL of `supabase/migrations/00036_case_deadline_provenance.sql` into the SQL Editor and
--           run it. Expected: "Success. No rows returned".
--           (It re-replaces `court_rules_migrations_ok()` to add the new jurisdiction-existence clause. Safe
--           to re-run by construction: ADD COLUMN IF NOT EXISTS, a name-guarded ADD CONSTRAINT, a VALIDATE
--           that no-ops on an already-validated constraint, and CREATE OR REPLACE.)
--
--   STEP 2. Run, on its own, and confirm it returns TRUE:
--
--               SELECT public.court_rules_migrations_ok();
--
--           Expected: `t`. This is the ONE call that proves the new clause did not go red on the live
--           database. If it returns `f`, STOP and report it — do not proceed to step 3.
--
--   STEP 3. Paste ALL of THIS file (00041) into the SQL Editor and run it. It ends in a SELECT, so the
--           Editor renders ONE ROW with three columns. Expected:
--
--               verdict                  = '✅ 00041 OK — both probes now agree with the constraints…'
--               court_rules_coverage_ok  = t
--               court_rules_subject_ok   = t
--
--           ❌ with `court_rules_subject_ok = f` after this fix most likely means the column default is not
--           the exact literal `'civil_commercial'::text` — check with:
--
--               SELECT column_default FROM information_schema.columns
--                WHERE table_schema='public' AND table_name='court_rules' AND column_name='subject';
--
--   STEP 4. Call /api/health with the secret header. Expected, AT THIS POINT IN THE CHAIN: the 18 keys
--           00041 and everything before it install, ALL true. The map in src/app/api/health/route.ts
--           holds 22 today — 00042, 00043, 00044 and 00045 each add one — so if those files have not
--           been applied yet their keys read FALSE here, which is correct and not a failure of this
--           step. `migrationsComplete` goes true only after the whole chain is in. What must never
--           happen is a key being ABSENT: every() over the keys that are THERE reads an unseeded key
--           as a pass.
--           Historic note: this line used to say "Expected: 18 migration keys present, ALL true, and"
--           full stop, which was true the day it was written and became a false instruction four
--           migrations later.
--           `migrationsComplete: true`.
--
-- ⛔ DO NOT RE-RUN 00031. The live database already carries the seven-value constraint from 00039, and the
--    row restored to 00031's loop is name-guarded, so re-running would change nothing about it while taking
--    locks across the whole rest of the file. The 00031 edit exists for FRESH BOOTSTRAPS only and needs no
--    action on any database that has already reached 00039.
-- ⛔ DO NOT RE-RUN 00039 OR 00040 AFTER THIS FILE. Both are safe in themselves, but 00041 is the sole owner
--    of the two probe functions, and the ordering rule for this chain is unchanged: later file last.
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════

SET search_path = public, extensions;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- A shared helper, so the two probes cannot drift on the one question that broke them.
--
-- Accepts EITHER rendering: `= ANY (ARRAY[...])`, which is what Postgres stores for an `IN` list, and
-- `IN (`, in case a future hand-written constraint is stored verbatim or a later Postgres changes its
-- normalisation. Asserting the union of both is not hedging — it is the honest statement of what "this
-- column is restricted to a fixed list" looks like in the catalogue, which is the property being tested.
--
-- Neither needle here contains a LIKE metacharacter, so the `LIKE` this originally used was not itself
-- wrong. It is converted to `position()` anyway so that this file asks "does the definition contain this
-- literal" exactly ONE way, and a reader auditing the next clause never has to work out which of the two
-- notations a given line is written in — which is how the underscore in `civil_commercial` survived review.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.constraint_is_closed_set(p_def TEXT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, public AS $$
  SELECT p_def IS NOT NULL
     AND (position('= ANY ' in p_def) > 0 OR position('IN (' in p_def) > 0);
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
      -- one while adding RAK. Matched with `position()`, NOT `LIKE`: see the header. `position()` has no
      -- pattern language at all, so a court-system key containing `_` or `%` cannot be reinterpreted here.
      -- The literals are quoted because that is how they appear inside `= ANY (ARRAY['dubai'::text, ...])`;
      -- requiring the quotes stops a bare token elsewhere in the definition from satisfying the clause.
      position('''rak''' in def) > 0
      AND position('''dubai''' in def) > 0
      AND position('''abudhabi''' in def) > 0
      AND position('''difc''' in def) > 0
      AND position('''adgm''' in def) > 0
      AND position('''sharjah''' in def) > 0
      AND position('''federal''' in def) > 0
      -- Still a CLOSED set. Without this, widening the constraint to admit anything at all would satisfy
      -- every clause above. Through the shared helper, which knows what Postgres actually stores.
      AND public.constraint_is_closed_set(def)
      AND position('IS NOT NULL' in def) > 0;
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
      -- 🔴 `position()`, NOT `LIKE`. Two of these four values contain an underscore, and `_` is LIKE's
      -- single-character wildcard: `def LIKE '%''civil_commercial''%'` also matches `'civil-commercial'`,
      -- `'civil commercial'` and `'civilXcommercial'`. See the header — this was the SECOND false green.
      position('''civil_commercial''' in def) > 0
      AND position('''personal_status''' in def) > 0
      AND position('''rental''' in def) > 0
      AND position('''other''' in def) > 0
      -- Still closed, and still NULL-tolerant. Losing either breaks a different thing: without the closed
      -- set the label map is handed a value it has no entry for and renders raw; without NULL-tolerance
      -- every pre-00040 firm rule becomes unwritable on its next edit, because an UPDATE re-checks the row.
      AND public.constraint_is_closed_set(def)
      AND position('IS NULL' in def) > 0
      -- The DEFAULT, matched as the QUOTED literal. `information_schema.columns.column_default` renders a
      -- text default as `'civil_commercial'::text`, so requiring the quotes is free here and it refuses both
      -- a bare unquoted token and a hand-edit to a neighbouring spelling. The old form was the worst of the
      -- three: unquoted AND wildcarded, so `DEFAULT 'civil-commercial'` — a value the CHECK immediately
      -- above then refuses — certified this probe green.
      AND position('''civil_commercial''' in dflt) > 0;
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
