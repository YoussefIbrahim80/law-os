-- E-CASE — 00040: what KIND OF MATTER a rule governs, which nothing recorded.
--
-- §3's corpus had one axis for the forum (`jurisdiction`) and, from 00039, a second for the division within
-- it. It had none for the subject, and all 46 original rules were civil or commercial procedure — zero on
-- personal status, zero on criminal — in a product whose users practise both.
--
-- 🔢 READ THAT IN THE PAST TENSE, because the rows this file was clearing the way for have since ARRIVED.
-- The corpus is now 150 rules: 71 civil or commercial (which state no subject and take the default), 76
-- personal status and 3 rental — measured against BUILT_IN_RULES through `subjectOf()`, not counted by hand.
-- CRIMINAL PROCEDURE IS STILL ABSENT, and the gap is now one step smaller rather than closed: not one rule
-- carries `other`, which is the only value this closed set offers it, so the cross-feature contradiction
-- above still holds for a case §7 classifies as criminal.
--
-- A single-axis model of a multi-axis domain does not fail loudly. It pins every other axis to one implicit
-- value, silently. `category` (filing / procedural / service) even LOOKS like a subject tag while actually
-- being a lifecycle tag, so "this corpus is civil-only" was true, unstatable and untestable at once.
--
-- 🔴 The contradiction that is only visible ACROSS features: §7 classifies a case into the seeded
-- `case_type` codes, two of which are `criminal` and `family`. So the product could tell a lawyer "this is
-- a family matter" and then hand them a deadline calculator with nothing at all for family matters, and say
-- nothing about it. Neither feature is wrong alone. Diff every enum against every other enum describing the
-- same domain.
--
-- This migration ships the DISCRIMINATOR AHEAD OF THE ROWS THAT NEED IT, deliberately. Adding personal-
-- status rules to a corpus with no subject field would put a custody deadline and a commercial one in one
-- undifferentiated list — worse than the honest silence it replaced.
--
-- Idempotent, and safe to re-run. Apply in the Supabase SQL Editor AFTER 00039.

SET search_path = public, extensions;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- A. The column.
--
-- ⚠️ EXISTING ROWS ARE LEFT NULL, AND THAT IS A DECISION RATHER THAN AN OMISSION. The obvious move — add
-- the column WITH a default, which in modern Postgres backfills every existing row — would stamp
-- `civil_commercial` onto rules that firms wrote and nobody has read. It costs nothing to be wrong about
-- and it looks exactly like a fact somebody checked, which is the failure mode this whole feature was
-- rebuilt to remove. The built-in corpus can carry a default honestly, and the reason has CHANGED with the
-- corpus rather than lapsed with it: when this was written all 46 entries had been verified to be civil or
-- commercial procedure, so the default was safe by uniformity; today the 79 entries that are NOT state their
-- subject explicitly (76 personal status, 3 rental), so omission has become a positive claim rather than a
-- property of a single-subject corpus. A firm's own rule about who-knows-what carries neither.
--
-- So: add the column bare, THEN set the default. New rows get `civil_commercial` (the right guess for a
-- firm that does not pick), existing rows stay NULL, and NULL means "never stated" rather than
-- "civil_commercial". The reader-side convention is centralised in `subjectOf()` in
-- src/lib/court-rules-catalogue.ts so the two shapes cannot disagree about it.
--
-- NULL must NOT hide a row. `jurisdiction` and `category` fold IS NOT NULL into their CHECKs because they
-- are what the UI GROUPS BY, and a row missing either would be invisible in every tab (the 00031 reasoning).
-- `subject` is a FILTER, not a tab, so an unstated value has to fall through it rather than disappear behind
-- it — the §5 lesson about a truncation notice that rendered only in the branch where it did not matter.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.court_rules
  ADD COLUMN IF NOT EXISTS subject TEXT;

ALTER TABLE public.court_rules
  ALTER COLUMN subject SET DEFAULT 'civil_commercial';

COMMENT ON COLUMN public.court_rules.subject IS
  'What kind of matter the rule governs: civil_commercial | personal_status | rental | other. NULL means a '
  'firm never stated it, NOT that it is civil_commercial — rows predating 00040 were deliberately not '
  'backfilled. Readers apply the default through subjectOf() in src/lib/court-rules-catalogue.ts.';

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- B. The closed set.
--
-- NOT VALID, like every other CHECK on this table: no existing row is re-checked and no long lock is taken.
-- Here that is doing real work rather than being a formality, because the existing rows are exactly the
-- ones this constraint would have to guess about — and NULL satisfies it anyway.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.court_rules DROP CONSTRAINT IF EXISTS court_rules_subject_check;

ALTER TABLE public.court_rules
  ADD CONSTRAINT court_rules_subject_check
  CHECK (
    subject IS NULL
    OR subject IN ('civil_commercial', 'personal_status', 'rental', 'other')
  ) NOT VALID;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- C. The probe.
--
-- Content, not existence — the same reasoning as 00039 B. `EXISTS (... WHERE conname = ...)` would be true
-- of a constraint listing three of the four values, or of one widened to `subject IS NOT NULL`.
--
-- It also asserts the DEFAULT is present, because the default is the entire mechanism by which a firm rule
-- created through the editor acquires a subject at all. A silently-missing default is invisible: rows keep
-- being written, they just arrive NULL, and the filter quietly stops distinguishing anything.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- ⚠️ `court_rules_subject_ok()` IS NOT DEFINED HERE ANY MORE. It moved to 00041, for the same reason and
-- with the same defect as its sibling in 00039: a `def LIKE '%IN %'` clause that matched the SQL written
-- above rather than the `= ANY (ARRAY[...])` form Postgres actually stores, making the probe permanently
-- false against a database where the constraint and the column default were both perfect.
