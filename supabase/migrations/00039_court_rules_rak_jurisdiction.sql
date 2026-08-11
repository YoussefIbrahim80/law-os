-- E-CASE — 00039: the closed set of court systems was missing one, and the database enforced the omission.
--
-- §3 shipped six `jurisdiction` values. The set was wrong: Ras Al Khaimah has run its own Courts Department
-- since 1971 and its own Court of Tamyeez since 2006, so it is one of the emirates Article Two(2) of the
-- decree issuing Federal Decree-Law No. 42 of 2022 describes as not having transferred its local judiciary.
-- A RAK lawyer had no tab, and the closest-looking one — `federal` — routes a cassation appeal to the
-- Federal Supreme Court, which does not hear it.
--
-- ⚠️ WHY NO REVIEW COULD HAVE CAUGHT THIS, which is the transferable part. Two code reviews, a whole-branch
-- security review, an eight-dimension readiness pass, a ten-agent audit of all 46 rules against primary
-- sources, 79 engine assertions and a 24/24 bilingual click-through all passed over the six-value set. Not
-- one of them could have failed, because every one of them is written AGAINST the set: the check script
-- iterates `JURISDICTIONS`, the parity gate confirms both locales carry a label for each member, the
-- TypeScript `Record<Jurisdiction, CourtCalendar>` refuses to compile only for a value somebody has already
-- added, and the CHECK constraint below enforced exactly the six it was given. An audit that walks the list
-- cannot find what is not on the list. Verify the members; then, separately, challenge the membership.
--
-- ⚠️ THIS MIGRATION MUST SHIP WITH THE CODE THAT ADDS THE BUCKET, NOT AFTER IT. Between the two the UI
-- offers a seventh tab and the database refuses every firm rule filed under it with 23514, which surfaces to
-- the user as "check what you entered" about a value they picked from a list we gave them.
--
-- Idempotent, and safe to re-run: the constraint is dropped by name before it is added, so a database that
-- already has the seven-value form converges to the same place. NOT VALID, so no existing row is re-checked
-- and no long lock is taken — the six values are a strict subset of the seven, so every existing row already
-- satisfies the new form in any case.
--
-- Apply in the Supabase SQL Editor AFTER 00038.

SET search_path = public, extensions;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- A. The court-system set, which now lives HERE and nowhere else.
--
-- 🔴 ONE OBJECT, ONE OWNER. `court_rules_jurisdiction_check` was created in 00031's DO-loop over a VALUES
-- list. Its row has been REMOVED from that list and replaced with a comment pointing at this file, rather
-- than left in place and overridden here — because this chain has already been bitten five times by the
-- other choice. A constraint (or function) created in two files means whichever runs LAST wins, and the
-- RUNBOOK invites re-running a single file: with the six-value version still sitting in 00031, re-applying
-- it on a database already at 00039 would silently reinstate the omission, and every existence check —
-- including this file's own probe, had it only asked whether the constraint exists — would stay green while
-- the RAK tab started failing again.
--
-- "Each file is idempotent" and "re-applying any file is safe" are different claims. Only the first was
-- ever true. Moving the definition is what makes the second true for this object.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.court_rules DROP CONSTRAINT IF EXISTS court_rules_jurisdiction_check;

ALTER TABLE public.court_rules
  ADD CONSTRAINT court_rules_jurisdiction_check
  CHECK (
    jurisdiction IS NOT NULL
    AND jurisdiction IN ('dubai', 'abudhabi', 'difc', 'adgm', 'sharjah', 'rak', 'federal')
  ) NOT VALID;

COMMENT ON CONSTRAINT court_rules_jurisdiction_check ON public.court_rules IS
  'The seven UAE court systems. Membership is defined by an external authority, not by this product: '
  'Art. Two(2) of the decree issuing Federal Decree-Law No. 42 of 2022 turns on whether an emirate has '
  'transferred its local judiciary to the federal judiciary. Abu Dhabi, Dubai and Ras Al Khaimah have not; '
  'Sharjah acquired its own from 1 June 2025 (Sharjah Law No. 7 of 2025). Ajman, Umm Al Quwain and Fujairah '
  'have no local judiciary, so the federal courts ARE their courts and they need no value of their own. '
  'DIFC and ADGM are the only two free-zone court systems. Defined in 00039, not 00031.';

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- B. The probe.
--
-- A separate function rather than another clause inside `court_rules_migrations_ok()`, following 00037 and
-- 00038 — that probe already has more claimants than one object should, and adding an eighth is how it
-- acquired the problem in the first place.
--
-- ⚠️ IT ASSERTS THE CONSTRAINT'S CONTENT, NOT ITS EXISTENCE. `EXISTS (SELECT 1 FROM pg_constraint WHERE
-- conname = ...)` is true of the six-value body too, so it would report green on exactly the database this
-- migration exists to fix. `pg_get_constraintdef` is the constraint-level equivalent of matching `prosrc` to
-- tell one function body from another: it is the only thing that distinguishes the version that admits RAK
-- from the version that does not.
--
-- Both directions, per the §3 lesson that a lockdown is two claims: the new value is admitted AND a value
-- that is not a court system is still refused. A probe that only checks what was added reports green on a
-- database where somebody widened the CHECK to `jurisdiction IS NOT NULL` and lost the closed set entirely.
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
      -- The value this migration exists to admit.
      def LIKE '%''rak''%'
      -- ...and the six that were already there, so a hand-edit cannot drop one while adding RAK.
      AND def LIKE '%''dubai''%'
      AND def LIKE '%''abudhabi''%'
      AND def LIKE '%''difc''%'
      AND def LIKE '%''adgm''%'
      AND def LIKE '%''sharjah''%'
      AND def LIKE '%''federal''%'
      -- ...and it is still a CLOSED set. Without this, widening the constraint to admit anything at all
      -- would satisfy every clause above.
      AND def LIKE '%IN %'
      AND def LIKE '%IS NOT NULL%';
END;
$$;

REVOKE ALL ON FUNCTION public.court_rules_coverage_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.court_rules_coverage_ok() TO service_role;

COMMENT ON FUNCTION public.court_rules_coverage_ok() IS
  'Readiness probe for 00039. Asserts the jurisdiction CHECK admits all seven court systems AND is still a '
  'closed set — content, not existence, because the six-value body satisfies an existence test.';
