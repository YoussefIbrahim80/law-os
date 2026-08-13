-- 00045 — `criminal` joins the court_rules subject set.
--
-- WHY, and it is a COVERAGE finding rather than a bug: §7 (case classification) sorts a case into eight
-- practice areas, one of which is `criminal`. §3's corpus has ZERO criminal rules and, until this file, no
-- `criminal` SUBJECT either — so the only home for a firm's own criminal-procedure rule was `other`, the
-- bucket whose documented meaning is "something this corpus does not cover". A custody-hearing deadline and
-- a tax rule landed in one undifferentiated list, and "show me the criminal rules" was a question the filter
-- could not be asked.
--
-- The product could therefore tell a lawyer "this is a criminal matter" (§7) and then hand them a deadline
-- calculator with nothing in it and no way to even name the gap. Neither feature is wrong alone; the
-- contradiction is only visible across them. Diff every enum against every other enum describing the same
-- domain — 00040 wrote that sentence about `family`, which has since been answered with 76 personal-status
-- rules. This is the other half of the same sentence.
--
-- 🔢 ZERO BUILT-INS CARRY IT, DELIBERATELY. `SHIP THE DISCRIMINATOR BEFORE THE ROWS THAT NEED IT` — the same
-- order `personal_status` was added in. Selecting "Criminal" and reading "No rules in this court system are
-- filed under Criminal" is the DISCLOSURE working, not an empty screen: it is what makes "we do not cover
-- this" distinguishable from "this does not apply to you".
--
-- Labour, tax, administrative, juvenile and military are NOT added. They are named as excluded in the UI's
-- `scopeNote`, and five permanently-empty filter options would cost the control its legibility. That is a
-- deferral recorded on purpose, not an oversight.
--
-- ⚠️ DEPENDS ON 00040 (the constraint and the column) and 00041 (`constraint_is_closed_set`). The guard
-- below aborts BEFORE any DDL if either is absent, because a `RAISE` after the `ALTER TABLE` would discard
-- the very change it was reporting on — 00041's own headline defect, and 00043/00044 carry the same guard.
--
-- Idempotent, and safe to re-run. Apply in the Supabase SQL Editor AFTER 00044.

SET search_path = public, extensions;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- A. Dependency guard. BEFORE any DDL, so nothing is rolled back by the abort.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
DO $guard$
BEGIN
  IF to_regclass('public.court_rules') IS NULL THEN
    RAISE EXCEPTION '00045 ABORTED: public.court_rules does not exist — apply 00031 first.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'court_rules' AND column_name = 'subject'
  ) THEN
    RAISE EXCEPTION '00045 ABORTED: court_rules.subject does not exist — apply 00040 first.';
  END IF;

  IF to_regprocedure('public.constraint_is_closed_set(text)') IS NULL THEN
    RAISE EXCEPTION '00045 ABORTED: constraint_is_closed_set(text) is missing — apply 00041 first. '
                    'Without it the probe below cannot tell a widened set from an open one.';
  END IF;
END
$guard$;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- B. The constraint, widened by exactly one value.
--
-- STILL `NOT VALID`, matching 00040 — and the reason is NOT that a widening could be violated. It cannot:
-- every row satisfying the four-value set satisfies the five-value one. It is that 00040 itself was NOT
-- VALID, so a row predating it may violate BOTH sets, and validating here would fail the whole migration on
-- data this file has no opinion about. A widening is the wrong place to adopt a backlog.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.court_rules DROP CONSTRAINT IF EXISTS court_rules_subject_check;

ALTER TABLE public.court_rules
  ADD CONSTRAINT court_rules_subject_check
  CHECK (
    subject IS NULL
    OR subject IN ('civil_commercial', 'personal_status', 'rental', 'criminal', 'other')
  ) NOT VALID;

COMMENT ON CONSTRAINT court_rules_subject_check ON public.court_rules IS
  'Closed subject set, NULL-tolerant. Widened by 00045 to admit criminal — zero built-ins carry it; it '
  'exists so a firm can file its own criminal rule under a name the filter can ask for.';

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- C. Its own probe.
--
-- WHY A NEW FUNCTION rather than editing `court_rules_subject_ok()`: that probe asserts the PRESENCE of the
-- four values it knows about, so a five-value constraint satisfies it unchanged. It would therefore stay
-- green on a database where 00045 was never applied — the exact "reporting layer green about a state it does
-- not observe" this branch has now hit ten times. One key per migration, and a key that can only be true
-- when its own migration ran.
--
-- Content, not existence. `position()` and NOT `LIKE`: `_` is LIKE's single-character wildcard, and this
-- branch has already shipped two false greens to that exact character.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.court_rules_subject_criminal_ok()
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
     AND c.conname = 'court_rules_subject_check';

  IF def IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN
      -- The value this migration exists to admit.
      position('''criminal''' in def) > 0
      -- AND the four that were already there, so a hand-edit cannot trade one away for it.
      AND position('''civil_commercial''' in def) > 0
      AND position('''personal_status''' in def) > 0
      AND position('''rental''' in def) > 0
      AND position('''other''' in def) > 0
      -- Still a CLOSED set: without this, widening the constraint to admit anything at all would satisfy
      -- every clause above.
      AND public.constraint_is_closed_set(def)
      -- Still NULL-tolerant: losing this makes every pre-00040 firm rule unwritable on its next edit,
      -- because an UPDATE re-checks the whole row.
      AND position('IS NULL' in def) > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.court_rules_subject_criminal_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.court_rules_subject_criminal_ok() TO service_role;

COMMENT ON FUNCTION public.court_rules_subject_criminal_ok() IS
  'Does court_rules_subject_check admit criminal AND still restrict to a closed, NULL-tolerant set? '
  'Backs the court_rules_subject_criminal_00045 key in GET /api/health.';

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- D. The verdict, as a RESULT ROW.
--
-- NOT a `RAISE EXCEPTION`. DDL in Postgres is transactional and the SQL Editor runs this file as ONE
-- transaction, so a raise here would roll back every statement above it while printing a convincing green
-- tick — which is precisely what 00041 did. The Editor renders result rows prominently; a row commits.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT
  CASE WHEN public.court_rules_subject_criminal_ok()
       THEN '✅ 00045 OK — criminal admitted, set still closed and NULL-tolerant'
       ELSE '❌ 00045 FAILED — inspect court_rules_subject_check below'
  END                                            AS verdict,
  public.court_rules_subject_criminal_ok()       AS court_rules_subject_criminal_ok,
  public.court_rules_subject_ok()                AS court_rules_subject_ok_still_true,
  (SELECT pg_get_constraintdef(c.oid)
     FROM pg_constraint c
     JOIN pg_class t ON t.oid = c.conrelid
     JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'court_rules'
      AND c.conname = 'court_rules_subject_check')  AS constraint_now;
