-- E-CASE — 00031: §3 court rules — make the reference database real, and let a deadline reach a case.
--
-- 00002 created `court_rules` and `case_deadlines` and nothing ever wrote to either. The page was 100% mock:
-- 51 rules hardcoded in the component, a "Total Rules 42" card that disagreed with them, five fabricated
-- calculation-history rows, and an "Add to Case" button with no onClick at all.
--
-- What this migration adds:
--   A. Explicit table grants on the two 00002 tables (they still run on Supabase's bootstrap privileges).
--   B. The columns a real rule needs: Arabic text, a category, a jurisdiction, and a period whose UNIT is
--      recorded rather than assumed.
--   C. court_rule_calcs — the deadline-calculation history, which had no home at all.
--   D. Closing the open columns on case_deadlines, including the one that matters most: a deadline with no
--      case is invisible in this product, so it must not be storable.
--   E. Provenance + a duplicate guard on case_deadlines, so "Add to Case" twice cannot make two rows.
--   F. Caps and length limits, enforced for EVERY path that inserts (the §5 lesson).
--   G. Retention for the append-only history table.
--
-- What this file deliberately does NOT define, though earlier drafts of it did: `court_rules_migrations_ok()`,
-- the calculation-history cap, and the rules-list index. Every one of those is corrected or replaced further
-- down the chain, so every one of them is created ONLY in the later file that knows the corrected form. An
-- earlier file that also creates them is not a harmless duplicate — it is a regression waiting for the next
-- single-file re-apply. See E, F and H for each case.
--
-- ⚠️ ONE DELIBERATE EXCEPTION, and it is an exception to the REASON rather than to the rule.
-- `court_rules_jurisdiction_check` is defined BOTH here (B, seven values) and in 00039, which is the
-- upgrade path for the six-value form every existing database bootstrapped. That is safe only because B's
-- loop is a name-guarded create-if-missing and therefore cannot overwrite anything, unlike `CREATE OR
-- REPLACE FUNCTION`. It was briefly removed from here on the strength of the rule alone, which left every
-- database applied 00031..00038 with NO closed set on the column the rules page groups by. The full
-- argument is in B, beside the row. NO LIVE ACTION IS NEEDED FOR IT: a database at 00039 already has the
-- constraint, the guard skips the row, and this file should NOT be re-run.
--
-- WHY THERE IS NO SEED HERE — the same reason 00025 gives, and it is the reason this table has stayed empty:
-- `court_rules.tenant_id` is NOT NULL, so seeding the official UAE rules would cover the firms that exist the
-- day this runs and silently miss every firm created afterwards, which would open the feature to an empty
-- database. The verified official corpus is therefore a BUILT-IN, defined bilingually in application code
-- (src/lib/court-rules.ts), always available with zero configuration. This table holds only what a FIRM adds
-- on top (`is_official = FALSE`), which is why B adds the columns a firm-authored rule needs.
--
-- ⚠️ `REVOKE … FROM PUBLIC` alone is a NO-OP on hosted Supabase (00022): the platform grants EXECUTE on every
--    new public function directly to anon/authenticated, and a REVOKE FROM PUBLIC does not remove a direct
--    role grant. Every function below names anon and authenticated explicitly.
-- ⚠️ BEFORE triggers fire ALPHABETICALLY by trigger name, so nothing here reads a column `set_tenant_id` may
--    not have stamped yet (the 00022 bug). The cap trigger in F is statement-level and resolves nothing from
--    NEW at all.
-- ✅ Checked, not assumed: the legacy 00002 UPDATE policy on these two tables omits WITH CHECK, which is the
--    00028 defect shape — but here it is harmless. Postgres falls back to the USING expression for the new
--    row, and that expression IS `tenant_id = get_user_tenant_id()`, so a tenant move is already blocked.
--    (00028's `profiles` case differed because its USING was `id = auth.uid()`, which constrains WHICH row
--    may be written and says nothing about WHAT.) The policies are therefore left as 00002 wrote them, exactly
--    as 00025 A left onboarding's; only the missing GRANTs are retro-fitted.
-- ✅ No orphan sweep is needed: case_deadlines.case_id is ON DELETE CASCADE (unlike §9's tasks, which are
--    ON DELETE SET NULL and needed 00024's sweep), and D makes it NOT NULL besides.
--
-- Additive + idempotent. Apply in the Supabase SQL Editor AFTER 00030.

SET search_path = public, extensions;

-- ============================================================
-- A. Explicit grants on the two 00002 tables.
--    RLS is what isolates tenants; a grant only says the role may attempt the statement at all. Both tables
--    predate the explicit-grant house style (00010+) and have been running on Supabase's defaults — harmless
--    today, and exactly the kind of thing a hardened project or a restored dump loses silently.
-- ============================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON public.court_rules     TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_deadlines  TO authenticated;

-- ============================================================
-- B. The columns a real rule needs.
--
--    B.1 The period's UNIT, and an honest name for its magnitude.
--
--    `period_days INTEGER` was the only field describing a deadline, so the mock had nowhere to record that
--    "within 48 hours" is not two days and that "within 30 days" is not thirty WORKING days. It stored 2 and
--    30 and the page counted business days for both — which is how the shipped calculator answered 42
--    calendar days for a 30-day appeal window.
--
--    The unit is a property of the RULE, so it belongs beside the number. `period_days` is RENAMED rather
--    than joined by a second column: two columns describing one quantity is the same class of bug as the
--    mock's stored progress percentage sitting next to its own step list. The rename is safe here in a way
--    it would not normally be — the table has never had a row and `grep -rn court_rules src/` returns
--    nothing, so there is no reader to break — and it is guarded so re-applying is a no-op.
-- ============================================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'court_rules' AND column_name = 'period_days'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'court_rules' AND column_name = 'period_value'
  ) THEN
    ALTER TABLE public.court_rules RENAME COLUMN period_days TO period_value;
  END IF;
END $$;

ALTER TABLE public.court_rules
  -- Kept nullable: most procedural and service rules are requirements, not deadlines, and a rule with no
  -- period must be storable without inventing a zero (§6's "absent is not zero").
  ADD COLUMN IF NOT EXISTS period_value INTEGER,
  -- The unit `period_value` is counted in. NULL only when there is no period at all.
  ADD COLUMN IF NOT EXISTS period_unit  TEXT,
  -- Firm-authored CONTENT is bilingual by COLUMN, following clients.name_en/name_ar and 00025's
  -- title/title_ar — not by message file. A rule a firm writes on /en must still read to an Arabic
  -- colleague, and rule text cannot be re-translated after the fact.
  ADD COLUMN IF NOT EXISTS title_ar       TEXT,
  ADD COLUMN IF NOT EXISTS description_ar TEXT,
  -- Which of the three sections the rule appears under.
  ADD COLUMN IF NOT EXISTS category     TEXT,
  -- Which court system the rule belongs to.
  --
  -- NOT the existing `emirate` column, deliberately: three of the seven values (difc, adgm, federal) are not
  -- emirates, and storing them in a column named `emirate` would make every future reader of this schema
  -- wrong about what it holds. `emirate` stays available for a genuine emirate value and is unused by §3.
  ADD COLUMN IF NOT EXISTS jurisdiction TEXT;

COMMENT ON COLUMN public.court_rules.period_value IS
  'Magnitude of the rule''s time limit, counted in the unit named by period_unit. NULL when the rule is a requirement rather than a deadline.';
COMMENT ON COLUMN public.court_rules.jurisdiction IS
  'Court system the rule belongs to. Not an emirate: difc/adgm/federal are not emirates.';

-- Closed sets, so the page's label maps cannot be handed a value they have no entry for and silently fall
-- through to the raw string (the 00025 D lesson). NOT VALID: no existing row is re-checked and no long lock
-- is taken; new and updated rows are checked from now on.
--
-- NULL-tolerance is deliberate and differs per column. `category` and `jurisdiction` are what the UI groups
-- by, so a row missing either would be invisible in every tab — those fold IS NOT NULL into the CHECK.
-- `period_unit` is genuinely absent for a requirement, so it is constrained only when present, and paired
-- with period_value so neither can exist without the other.
DO $$
DECLARE
  c RECORD;
BEGIN
  FOR c IN
    SELECT * FROM (VALUES
      ('court_rules', 'court_rules_category_check',
       'category IS NOT NULL AND category IN (''filing'', ''procedural'', ''service'')'),
      -- ⚠️ CO-DEFINED WITH 00039, DELIBERATELY, AND THIS IS THE ONE PLACE IN THE CHAIN WHERE THAT IS RIGHT.
      -- Read this before "fixing" it back to a pointer at 00039 — it was a pointer, and that was the bug.
      --
      -- (a) WHY IT HAS TO BE HERE. A database applied 00031..00038 and no further had NO closed set on
      --     `jurisdiction` at all: any string was storable in the column the page GROUPS BY, and the 00036
      --     probe stayed green because it never asserted this constraint. That window opens at 00031 and
      --     the RUNBOOK explicitly sanctions stopping inside it (00034/00035 are applied out of order and
      --     ahead of the rest). A later migration cannot close a window that opens before it — an operator
      --     sitting at 00038 never reaches 00039. Only a bootstrap-path file can fix a bootstrap-path hole.
      --
      -- (b) WHY CO-DEFINITION IS SAFE HERE AND NOWHERE ELSE. The hazard 00039 named — whoever runs LAST
      --     wins, so re-applying 00031 reinstates the six-value omission — cannot fire through THIS loop,
      --     because the loop below is a name-guarded create-if-missing (`IF NOT EXISTS (… conname = …) THEN
      --     ADD CONSTRAINT`). On a database already at 00039 the constraint exists under this name, so the
      --     row is SKIPPED and nothing is overwritten. That guard is LOAD-BEARING, not incidental: convert
      --     this loop to the `DROP CONSTRAINT IF EXISTS` + `ADD` shape 00039 itself uses and the regression
      --     becomes real and silent. The hazard is genuine for `CREATE OR REPLACE FUNCTION`, which is why
      --     `court_rules_migrations_ok()` and the two coverage probes are single-owner — it was simply the
      --     wrong remedy for a construct that never had the problem.
      --
      -- (c) SEVEN VALUES, NOT THE HISTORICAL SIX, so the schema agrees with the shipped code at EVERY
      --     stopping point: `JURISDICTIONS` in src/lib/court-rules.ts offers the `rak` tab unconditionally,
      --     and a six-value CHECK here would refuse every rule filed under it with 23514 — 00039's own
      --     "must ship WITH the code that adds the bucket, not after it", applied to the bootstrap path.
      --     THE TWO LISTS MUST BE KEPT IN STEP: an eighth court system has to be added HERE and in 00039.
      --     00039 remains the file that EXPLAINS the membership (Art. Two(2) of the decree issuing Federal
      --     Decree-Law No. 42 of 2022) and owns the UPGRADE — it is the only thing that widens a database
      --     that already ran the original six-value form, which is every database in existence today.
      ('court_rules', 'court_rules_jurisdiction_check',
       'jurisdiction IS NOT NULL AND jurisdiction IN (''dubai'', ''abudhabi'', ''difc'', ''adgm'', ''sharjah'', ''rak'', ''federal'')'),
      ('court_rules', 'court_rules_period_unit_check',
       'period_unit IS NULL OR period_unit IN (''calendar_days'', ''working_days'', ''hours'', ''months'', ''years'')'),
      -- A period is a (magnitude, unit) pair or it is nothing. Half of one is unrenderable: a bare "30" with
      -- no unit is exactly the ambiguity B.1 exists to remove.
      ('court_rules', 'court_rules_period_paired',
       '(period_value IS NULL AND period_unit IS NULL) OR (period_value IS NOT NULL AND period_unit IS NOT NULL)'),
      -- A zero or negative limit is not a deadline, and an absurd one is a typo that would render a date in
      -- the year 3000 beside a real matter.
      ('court_rules', 'court_rules_period_range',
       'period_value IS NULL OR (period_value > 0 AND period_value <= 3650)'),
      -- ⚠️ SECURITY: source_url is rendered as a clickable link on a page that lists FIRM-AUTHORED rows, so
      -- an unconstrained value here is a stored-XSS vector — `javascript:...` in an href executes in the
      -- reader's session, and this is the one column in the feature a user types that becomes a URL. The page
      -- validates too, but the page is an affordance and this is the enforcement (the §5 canon). Anchored at
      -- both ends so a scheme cannot be smuggled in front of it.
      ('court_rules', 'court_rules_source_url_scheme',
       'source_url IS NULL OR source_url ~ ''^https?://[^[:space:]]+$'''),
      ('court_rules', 'court_rules_title_len',
       'char_length(title) <= 300 AND char_length(coalesce(title_ar, '''')) <= 300'),
      ('court_rules', 'court_rules_text_len',
       'char_length(coalesce(description, '''')) <= 2000 AND char_length(coalesce(description_ar, '''')) <= 2000'),
      ('court_rules', 'court_rules_citation_len',
       'char_length(coalesce(citation, '''')) <= 300 AND char_length(coalesce(source_url, '''')) <= 500'),
      -- A rule must carry text in at least ONE language. `title` is NOT NULL but '' is storable, and a blank
      -- row would render as an empty card no one can identify or delete by name (the 00025 B lesson).
      ('court_rules', 'court_rules_title_present',
       'btrim(coalesce(title, '''')) <> '''' OR btrim(coalesce(title_ar, '''')) <> '''''),
      -- case_deadlines: `status TEXT DEFAULT ''pending''` had no CHECK, so any string was storable and the
      -- page's label map would fall through to the raw value. IS NOT NULL is folded in because a bare
      -- `status IN (…)` PASSES for NULL (NULL IN (…) is NULL, and a CHECK only fails on FALSE).
      ('case_deadlines', 'case_deadlines_status_check',
       'status IS NOT NULL AND status IN (''pending'', ''done'', ''cancelled'')'),
      -- ⚠️ A deadline with no case is INVISIBLE in this product — every surface that renders one hangs off a
      -- case — so a caseless row is a write that reports success and shows the user nothing. This is exactly
      -- why §9 refuses to create a task without a linked case (apply/route.ts, HTTP 409 `not_linked`); the
      -- difference is that here the rule can live in the database, so it does.
      ('case_deadlines', 'case_deadlines_case_required',
       'case_id IS NOT NULL'),
      -- Likewise a deadline with no date: it would sort nowhere and warn about nothing.
      ('case_deadlines', 'case_deadlines_due_date_required',
       'due_date IS NOT NULL'),
      ('case_deadlines', 'case_deadlines_title_present',
       'btrim(coalesce(title, '''')) <> '''''),
      ('case_deadlines', 'case_deadlines_len',
       'char_length(title) <= 300 AND char_length(coalesce(description, '''')) <= 2000 AND char_length(coalesce(source, '''')) <= 300')
    ) AS v(tbl, conname, expr)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
       WHERE conname = c.conname AND conrelid = ('public.' || c.tbl)::regclass
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (%s) NOT VALID', c.tbl, c.conname, c.expr);
    END IF;
  END LOOP;
END $$;

-- ============================================================
-- C. The deadline-calculation history.
--
--    The mock kept five fabricated rows in useState — numbers no calculation had produced (its "June 22"
--    for 2026-05-10 + 30 is not what its own function returns) and which vanished on reload.
--
--    The rule is SNAPSHOTTED, not only referenced, for the reason 00025 C snapshots template_name: a firm
--    rule can be deleted, and a history entry that then reads "(deleted rule) — due 12 August" is useless
--    evidence of what was computed. The FK is kept alongside so a live rule can still be linked.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.court_rule_calcs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id   UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- Set when the calculation used a FIRM rule. ON DELETE SET NULL so deleting a rule does not delete the
  -- record that it was once used — the snapshot below survives it.
  rule_id     UUID REFERENCES public.court_rules(id) ON DELETE SET NULL,
  -- Set when the calculation used a BUILT-IN rule, which has no database row to point at. This is the stable
  -- key from src/lib/court-rules.ts (e.g. 'dubai/d1'), not a UUID, so it can never collide with rule_id.
  builtin_rule_key TEXT,
  -- The snapshot. NOT NULL: a history row that cannot say which rule it was for is not history.
  rule_title    TEXT NOT NULL,
  rule_title_ar TEXT,
  jurisdiction  TEXT NOT NULL,
  event_date    DATE NOT NULL,
  due_date      DATE NOT NULL,
  period_value  INTEGER NOT NULL,
  period_unit   TEXT NOT NULL,
  -- Whether the holiday table covered every year the computation spanned. A working-days count across a year
  -- we have no published holiday list for is still the best available answer, but it is a WEAKER answer, and
  -- a stored result that does not remember that would present as more certain than it was.
  holidays_complete BOOLEAN NOT NULL DEFAULT TRUE,
  created_by  UUID DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ⚠️ A `court_rule_calcs_rule_identified` CHECK used to be added here, requiring every history row to name
-- its rule. It was REMOVED rather than left with a guard, because a guard would not have been enough.
--
-- The invariant was true of every INSERT but NOT of every ROW: `rule_id` is `ON DELETE SET NULL` by design
-- (the snapshot is what preserves history), so deleting a firm rule that had ever been used in a calculation
-- nulled the column, drove both sides of the CHECK false, and Postgres refused the PARENT delete with 23514.
-- The rule became undeletable. 00032 drops it and re-states the invariant as a BEFORE INSERT trigger, which
-- an FK-driven UPDATE cannot trip.
--
-- Leaving the block here under its `IF NOT EXISTS` guard was itself the bug: the guard tests for ABSENCE, and
-- 00032 makes it absent — so re-running this file on an already-fixed database (which the RUNBOOK calls safe,
-- and which this project has done before with 00007) put the constraint straight back. Enforcement of this
-- invariant now lives in exactly one file: 00032.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'court_rule_calcs_unit_check' AND conrelid = 'public.court_rule_calcs'::regclass
  ) THEN
    ALTER TABLE public.court_rule_calcs
      ADD CONSTRAINT court_rule_calcs_unit_check
      CHECK (period_unit IN ('calendar_days', 'working_days', 'hours', 'months', 'years')) NOT VALID;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'court_rule_calcs_len' AND conrelid = 'public.court_rule_calcs'::regclass
  ) THEN
    ALTER TABLE public.court_rule_calcs
      ADD CONSTRAINT court_rule_calcs_len
      CHECK (char_length(rule_title) <= 300 AND char_length(coalesce(rule_title_ar, '')) <= 300
             AND char_length(coalesce(builtin_rule_key, '')) <= 64) NOT VALID;
  END IF;
END $$;

ALTER TABLE public.court_rule_calcs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'court_rule_calcs'
       AND policyname = 'court_rule_calcs_tenant_isolation'
  ) THEN
    -- The house form since 00013: ONE policy, FOR ALL, with WITH CHECK stated explicitly rather than left to
    -- fall back to USING (the 00028 lesson — an omitted WITH CHECK is only accidentally correct).
    CREATE POLICY court_rule_calcs_tenant_isolation ON public.court_rule_calcs
      FOR ALL USING (tenant_id = public.get_user_tenant_id())
      WITH CHECK (tenant_id = public.get_user_tenant_id());
  END IF;
END $$;

DROP TRIGGER IF EXISTS set_tenant_id ON public.court_rule_calcs;
CREATE TRIGGER set_tenant_id BEFORE INSERT ON public.court_rule_calcs
  FOR EACH ROW EXECUTE FUNCTION public.set_tenant_id();

-- SELECT and INSERT only. This table is the record of what the product TOLD the lawyer — which is why it
-- snapshots `rule_title` instead of joining, and why `holidays_complete` is stored rather than recomputed.
-- Handing `authenticated` UPDATE and DELETE let any tenant member PATCH a history row through PostgREST to
-- rewrite a due date or flip `holidays_complete` to true, which makes the record worth less than not keeping
-- one. The house form for an audit table is SELECT + a controlled writer (00016). 00033 revokes the two
-- verbs on databases where this file already ran.
GRANT SELECT, INSERT ON public.court_rule_calcs TO authenticated;

-- ============================================================
-- D. Provenance + the duplicate guard on case_deadlines.
--
--    "Add to Case" is one click that writes one row, so a double-click writes two identical deadlines onto a
--    live matter. §9 solved exactly this for tasks with a partial unique index (00019) rather than a
--    client-side in-flight flag, because the guard has to hold for every path that can reach the row —
--    including a retry after a timeout, where the first write actually landed. Same shape here.
--
--    source_key identifies the OBLIGATION: the rule plus the event date it was computed from. Recomputing the
--    same rule from the same event date onto the same case is the same deadline, so it collapses; the same
--    rule from a DIFFERENT event date is a genuinely different obligation and does not.
-- ============================================================
ALTER TABLE public.case_deadlines
  ADD COLUMN IF NOT EXISTS source_feature TEXT,
  ADD COLUMN IF NOT EXISTS source_key     TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS case_deadlines_source_unique
  ON public.case_deadlines (tenant_id, case_id, source_feature, source_key)
  WHERE source_feature IS NOT NULL;

-- ============================================================
-- E. Indexes for the queries this feature actually runs.
-- ============================================================
-- The rules list. Its index is NOT created here either, and for the same reason as F.
--
-- This file used to create `court_rules_tenant_jurisdiction_idx` on (tenant_id, jurisdiction), described as
-- "the rules list, filtered by tab" — a predicate `getFirmCourtRules` never actually sends, because the tab
-- filter is client-side over the merged built-in + firm set. 00033 D drops it and creates
-- (tenant_id, created_at DESC), which is the order the read really asks for. A `CREATE INDEX IF NOT EXISTS`
-- left here would pass its own guard on a database where 00033 had already dropped it — the guard tests for
-- ABSENCE, and the later file is what makes it absent — and put the wrong index straight back. Harmless to
-- correctness and bounded by the 500-row cap, but it is the identical shape to the constraint in C and the
-- function in F, so it is resolved the identical way: one object, one owner, and the owner is 00033 D.
--
-- 00002's idx_court_rules_tenant is dropped here regardless, because (tenant_id) is a redundant leading
-- prefix of either candidate and nothing about that depends on which one the chain settles on.
DROP INDEX IF EXISTS public.idx_court_rules_tenant;

-- The history panel: this firm's calculations, newest first.
CREATE INDEX IF NOT EXISTS court_rule_calcs_tenant_created_idx
  ON public.court_rule_calcs (tenant_id, created_at DESC);

-- The case Deadlines tab: one case's deadlines, soonest first. Supersedes 00002's case-only index.
CREATE INDEX IF NOT EXISTS case_deadlines_case_due_idx
  ON public.case_deadlines (case_id, due_date);
DROP INDEX IF EXISTS public.idx_case_deadlines_case;

-- ⚠️ CREATE INDEX here is deliberately NOT CONCURRENTLY: the SQL Editor wraps a pasted script in a single
--    transaction, and CONCURRENTLY cannot run inside one. These tables are empty or tiny today. Adding an
--    index to a large live table later needs CONCURRENTLY, outside a transaction.

-- ============================================================
-- F. One cap, enforced on every path that inserts.
--
--    A firm's rule list is rendered in full on one page, so an unbounded one is both a denial-of-service on
--    the reader and a way to push a real rule past the list's row cap. The §5 canon: the cap is enforced at
--    the single point every path crosses, which is the database — not the "Add rule" dialog, which is one
--    path of two (the other being any direct PostgREST call with the public anon key, which is this app's
--    threat model).
--
--    STATEMENT-level with a transition table, not BEFORE-EACH-ROW: a per-row trigger counting existing rows
--    does not see rows inserted earlier in its own statement, so a bulk insert would slip straight past it
--    (the 00029 A lesson). This fires once per statement, after the rows land, and counts what is there.
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_court_rule_cap()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM public.court_rules r
     WHERE r.tenant_id IN (SELECT DISTINCT n.tenant_id FROM newrows n)
     GROUP BY r.tenant_id
    HAVING count(*) > 500
  ) THEN
    RAISE EXCEPTION 'too many firm rules' USING ERRCODE = 'CR001';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_court_rule_cap() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS court_rules_cap ON public.court_rules;
CREATE TRIGGER court_rules_cap
  AFTER INSERT ON public.court_rules
  REFERENCING NEW TABLE AS newrows
  FOR EACH STATEMENT EXECUTE FUNCTION public.enforce_court_rule_cap();

-- The calculation history needs a ceiling of its own — one user can otherwise grow it without bound by
-- holding down a button — but NEITHER that function NOR its trigger is defined here.
--
-- This file used to carry a `CREATE OR REPLACE FUNCTION public.enforce_court_rule_calc_cap()` whose body
-- REFUSED the insert once a tenant held more than 5000 rows (`RAISE EXCEPTION … ERRCODE = 'CR002'`), and
-- 00033 B carries a `CREATE OR REPLACE` of the very same function with a self-trimming ring buffer instead.
-- One function, two owners, and the later owner only wins while it happens to run last. Re-applying this file
-- on a database already at 00033 — which the RUNBOOK invited, and which this project has actually done —
-- silently restored the rejecting body and dropped its SECURITY DEFINER along with it. A firm already past
-- 5000 stored calculations would then have had every Calculate click refused, permanently: the only other
-- relief is `prune_court_rule_calcs`, which is service_role-only and deletes by AGE, and a history that has
-- just hit a count cap is by definition recent.
--
-- Four objects in this three-file chain turned out to have two owners, each found only after the previous
-- one was fixed: the constraint in C, the probe in H, the index in E, and this. That is the §5 canon failing
-- in a new dimension — the lesson there was to enumerate every path that WRITES a piece of state, and the
-- one here is that a schema object has paths too, and a migration file is one of them. The rule the chain now
-- holds to: an object is CREATED in exactly one file, and where the files disagree about its form, that file
-- is the LAST one, because it is the only one that knows which form is correct.
--
-- The trigger moves with the function rather than staying behind, because it cannot outlive it: a
-- CREATE TRIGGER here would name a function this file no longer creates, and on a fresh database 00031 runs
-- before 00033. Both now live in 00033 B. Between the two files a fresh database therefore has no ceiling on
-- the history table, which is the same window in which it also has no rows.

-- ============================================================
-- G. Retention for the append-only history table.
--
--    court_rule_calcs gains a row per calculation forever, which is the pattern 00016/00020/00024 already
--    prune. Unlike those, this holds no correspondence and no PII beyond a rule title and two dates, so it is
--    SAFE to schedule (§8's retention prune is not, because it cannot reach Storage objects) — it is added to
--    scheduled/crons.sql.
--
--    service_role only. A cross-tenant mass DELETE reachable from a user session is precisely the hole 00022
--    found open across §7/§8, and REVOKE FROM PUBLIC alone would not close it.
-- ============================================================
CREATE OR REPLACE FUNCTION public.prune_court_rule_calcs(p_older_than INTERVAL DEFAULT INTERVAL '18 months')
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_deleted INTEGER;
BEGIN
  DELETE FROM public.court_rule_calcs WHERE created_at < NOW() - p_older_than;
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;
REVOKE ALL ON FUNCTION public.prune_court_rule_calcs(INTERVAL) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_court_rule_calcs(INTERVAL) TO service_role;

-- ============================================================
-- H. Health probe — DEFINED IN THE LAST FILE OF THE CHAIN, NOT HERE.
--
--    `public.court_rules_migrations_ok()` used to be defined in this file with CREATE OR REPLACE, and again
--    in 00032 with the same signature. That is one function with two owners, and the later owner loses:
--    re-running 00031 on a database already at 00032 silently replaced the probe with the older body, which
--    does not assert 00032's objects. The probe built to catch a regression was erased BY the regression's
--    own cause, and /api/health went on reporting green.
--
--    A probe must be defined exactly once, by the migration that knows the most — the last one. It now lives
--    in 00033, asserting the objects from all three files. Applying 00031 alone therefore leaves
--    `court_rules_behaviour_00031` false, which is correct: the chain is not complete.
--
--    What the probe asserts and why is unchanged, including both directions of the lockdown per 00025 G.3 —
--    the internal functions must NOT be callable by `authenticated`, so a too-narrow REVOKE is caught as
--    well as a missing one.
-- ============================================================
