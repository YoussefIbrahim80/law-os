-- E-CASE — 00025: §5 client onboarding — make the checklist real, and give the firm editable templates.
--
-- 00002 created `onboarding` and `onboarding_steps` but nothing ever wrote to them: the page was 100% mock
-- (4 hardcoded records, a stored `progress` percentage that disagreed with its own step ratios, and step rows
-- with no click handler). This migration adds what a real, persisted, bilingual checklist needs:
--   A. Explicit table grants — 00002 predates the explicit-grant house style (00010+).
--   B. onboarding_templates + onboarding_template_steps — firm-authored, bilingual, reorderable checklists.
--   C. Columns the UI actually shows: an owning lawyer, a start date, per-step assignee/due/notes, Arabic
--      titles, a real completion timestamp, and template provenance.
--   D. A CHECK closing the previously open `status` text column, and NOT NULLs on two step columns.
--   E. THREE invariants enforced in the DATABASE, not the app: at most one default template per firm;
--      onboarding.status/completed_at DERIVED from the step rows on every write path; and a step's
--      completed_at forced to agree with its completed flag.
--   F. create_onboarding_from_template() — one atomic multi-row create, so a half-created checklist (parent
--      saved, steps not) is impossible. This is the 12-Jun revert bug's failure mode, closed structurally.
--   G. onboarding_progress (a view), onboarding_stats() for the KPI cards, onboarding_migrations_ok() for
--      /api/health.
--   H. Indexes for the queries the feature actually runs.
--
-- WHY THERE IS NO SEED HERE: the standard 12-step checklist is a BUILT-IN, defined bilingually in application
-- code (src/lib/onboarding.ts), not seeded per tenant. Seeding would cover the tenants that exist the day this
-- runs and silently miss every firm created afterwards — a new firm would open the feature to an empty picker.
-- The built-in is always available with zero configuration; these tables are purely ADDITIVE on top of it, and
-- a firm that wants to customise duplicates the built-in into an editable template.
--
-- ⚠️ BEFORE triggers fire ALPHABETICALLY by trigger name, so a new BEFORE trigger cannot read a column that
--    `set_tenant_id` has not stamped yet (the 00022 bug). The trigger in E.1 resolves the tenant with
--    COALESCE(NEW.tenant_id, public.get_user_tenant_id()) instead of trusting NEW.tenant_id; the triggers in
--    E.2 and E.3 deliberately depend on no such column.
-- ⚠️ `REVOKE … FROM PUBLIC` alone is a NO-OP on hosted Supabase (00022): the platform grants EXECUTE on every
--    new public function directly to anon/authenticated, and a REVOKE FROM PUBLIC does not remove a direct
--    role grant. Every function below is revoked from PUBLIC, anon (and authenticated where applicable).
-- ⚠️ A VIEW over an RLS table runs as its OWNER and BYPASSES RLS unless it is created WITH
--    (security_invoker = true) — the single most important clause in G.1 (the 00007 lesson).
-- ✅ No orphan sweep is needed: onboarding.client_id and onboarding_steps.onboarding_id are both
--    ON DELETE CASCADE, so neither a client nor an onboarding deletion can strand a row (unlike §9's tasks,
--    which are ON DELETE SET NULL and needed 00024's sweep).
--
-- KNOWN, DELIBERATELY DEFERRED: the new FKs (assigned_to, template_id) are single-column, so PostgreSQL's
-- referential-integrity check — which bypasses RLS by design — would accept a UUID the caller holds from
-- another tenant. Closing it properly needs composite (tenant_id, id) FKs and therefore a UNIQUE
-- (tenant_id, id) on `profiles`, i.e. a schema-wide convention change. The same shape pre-exists on
-- cases.created_by, tasks.assignee_id and onboarding_steps.onboarding_id, so this migration follows the house
-- pattern rather than introducing the class; it is worth its own migration, not a §5 side effect.
--
-- Additive + idempotent. Apply in the Supabase SQL Editor AFTER 00024.

SET search_path = public, extensions;

-- ============================================================
-- A. Explicit grants on the two 00002 tables.
--    RLS is what isolates tenants; the grant only says the role may attempt the statement at all. These have
--    been running on the Supabase default privileges — harmless, but every table since 00010 states its grants
--    explicitly so a hardened project (or a restored dump) does not silently lose access.
--
--    UPDATE stays table-wide rather than a column list: `recompute_onboarding_status` (E.2) is SECURITY
--    INVOKER, so its UPDATE of status/completed_at is ACL-checked against the CALLING user — revoking those
--    columns would turn every step tick into a 42501. The derivation is protected by the E.2 trigger instead,
--    which overwrites whatever the client sent.
-- ============================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON public.onboarding TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.onboarding_steps TO authenticated;

-- ============================================================
-- B. Firm-editable checklist templates.
--    Created BEFORE section C, which adds an onboarding.template_id foreign key pointing at this table.
--
--    Bilingual by column (name_en/name_ar, title_en/title_ar), not by message file: this is firm-authored
--    CONTENT, following the clients/lookup_codes pattern. A firm may author in one language only — the
--    renderer falls back rather than showing an empty string.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.onboarding_templates (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id  UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name_en    TEXT NOT NULL,
  name_ar    TEXT,
  -- At most one per tenant, enforced by the partial unique index in E.1 AND kept true by its trigger.
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID DEFAULT auth.uid() REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.onboarding_template_steps (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id   UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES public.onboarding_templates(id) ON DELETE CASCADE,
  title_en    TEXT NOT NULL,
  title_ar    TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  -- Days after the onboarding's start date that this step is due. Optional: without it every instantiated
  -- checklist would land with 12 empty due dates for the lawyer to fill in by hand.
  default_due_offset_days INTEGER,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- A step must carry a title in at least ONE language. title_en is NOT NULL but '' is storable, and an
-- all-blank row would instantiate into nothing (or, worse, into a nameless checklist item).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'onboarding_template_steps_title_present'
       AND conrelid = 'public.onboarding_template_steps'::regclass
  ) THEN
    ALTER TABLE public.onboarding_template_steps
      ADD CONSTRAINT onboarding_template_steps_title_present
      CHECK (btrim(coalesce(title_en, '')) <> '' OR btrim(coalesce(title_ar, '')) <> '') NOT VALID;
  END IF;
END $$;

-- RLS + tenant stamping, exactly as every other data table (00002 §4/§5, 00013 house form).
ALTER TABLE public.onboarding_templates      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_template_steps ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['onboarding_templates', 'onboarding_template_steps']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
       WHERE schemaname = 'public' AND tablename = tbl AND policyname = tbl || '_tenant_isolation'
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL USING (tenant_id = public.get_user_tenant_id()) '
        'WITH CHECK (tenant_id = public.get_user_tenant_id())',
        tbl || '_tenant_isolation', tbl);
    END IF;

    EXECUTE format('DROP TRIGGER IF EXISTS set_tenant_id ON public.%I', tbl);
    EXECUTE format('CREATE TRIGGER set_tenant_id BEFORE INSERT ON public.%I '
                   'FOR EACH ROW EXECUTE FUNCTION public.set_tenant_id()', tbl);
  END LOOP;
END $$;

DROP TRIGGER IF EXISTS set_updated_at ON public.onboarding_templates;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.onboarding_templates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.onboarding_templates      TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.onboarding_template_steps TO authenticated;

-- ============================================================
-- C. Columns the feature needs.
--    assigned_to is an FK to profiles, never free text: `time_entries.lawyer` was free text saved in the page's
--    language, so the same lawyer entered on /ar and /en split into two people and broke filtering (the §F bug).
--    An FK cannot split. ON DELETE SET NULL so a departing lawyer does not delete the firm's checklist.
-- ============================================================
ALTER TABLE public.onboarding
  ADD COLUMN IF NOT EXISTS assigned_to  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  -- Set by the trigger in E.2 when the last step is ticked, cleared when one is un-ticked. This is what makes
  -- the "Avg. time to complete" KPI a real measurement instead of the mock's hardcoded "4.2 days".
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  -- When the engagement actually STARTED, which is not the same as when the row was created: a firm can enter
  -- a checklist for an engagement that began last week. The step due dates are computed from this date, so
  -- without storing it the UI would show "started today" beside a step "due 6 days ago", and the duration KPI
  -- would measure from the wrong end.
  ADD COLUMN IF NOT EXISTS start_date   DATE,
  -- Provenance for a checklist created from a firm template. ON DELETE SET NULL because deleting a template
  -- must not rewrite history: the template_name/template_name_ar snapshot survives it.
  ADD COLUMN IF NOT EXISTS template_id  UUID REFERENCES public.onboarding_templates(id) ON DELETE SET NULL,
  -- The Arabic half of the name snapshot. Without it, deleting a template leaves an Arabic reader looking at
  -- the English name forever, even though name_ar existed at creation and could have been captured.
  ADD COLUMN IF NOT EXISTS template_name_ar TEXT;

ALTER TABLE public.onboarding_steps
  ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS due_date    DATE,
  ADD COLUMN IF NOT EXISTS notes       TEXT,
  -- The step title is firm-authored CONTENT, not UI chrome, so it follows the clients/lookup_codes pattern
  -- (name_en/name_ar) rather than the message files: `title` is the canonical/English value and title_ar is
  -- the Arabic one, rendered by locale with a fallback. Without this, a checklist created on /en shows English
  -- step titles to an Arabic reader forever — the step text is not re-translatable after the fact.
  ADD COLUMN IF NOT EXISTS title_ar    TEXT;

-- ============================================================
-- D. Close the open columns.
-- ============================================================
--    `status TEXT DEFAULT 'in_progress'` had no CHECK and no lookup_codes entry, so any string was storable and
--    the UI's t.has() guard would silently fall through to the raw value. The set is closed and DERIVED (E.2).
--    IS NOT NULL is folded into the CHECK rather than a separate SET NOT NULL: a bare `status IN (…)` PASSES
--    for NULL (NULL IN (…) is NULL, and a CHECK only fails on FALSE), which would leave the exact hole this is
--    closing. Folding it in also avoids the full-table scan SET NOT NULL would need on a populated database.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'onboarding_status_check' AND conrelid = 'public.onboarding'::regclass
  ) THEN
    ALTER TABLE public.onboarding
      ADD CONSTRAINT onboarding_status_check
      CHECK (status IS NOT NULL AND status IN ('in_progress', 'completed')) NOT VALID;
  END IF;
END $$;

--    `completed` and `sort_order` are nullable with defaults, so a direct write can store NULL. A NULL
--    `completed` is never counted by `count(*) FILTER (WHERE completed)`, which makes the checklist
--    PERMANENTLY uncompletable with no UI surface explaining why the last tick did nothing. Normalise the
--    existing rows (there are none today, and the DEFAULTs are what they would have got) and close it.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'onboarding_steps'
       AND column_name = 'completed' AND is_nullable = 'YES'
  ) THEN
    UPDATE public.onboarding_steps SET completed = FALSE WHERE completed IS NULL;
    ALTER TABLE public.onboarding_steps ALTER COLUMN completed SET NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'onboarding_steps'
       AND column_name = 'sort_order' AND is_nullable = 'YES'
  ) THEN
    UPDATE public.onboarding_steps SET sort_order = 0 WHERE sort_order IS NULL;
    ALTER TABLE public.onboarding_steps ALTER COLUMN sort_order SET NOT NULL;
  END IF;
END $$;

-- ============================================================
-- E. The invariants, enforced in the database.
--    "Two things that must agree" is an invariant, and an invariant enforced only by the app is one refactor
--    from false (the §9 lesson). All three of these are facts about the DATA, so all three live here.
-- ============================================================

-- E.1 At most one default template per firm.
--     The partial unique index is the guarantee; the trigger is what makes "set this one as default" a single
--     click instead of a clear-then-set pair the client could half-complete. It must run BEFORE so the old
--     default is already cleared when the index is checked. No recursion fence is needed: the sibling UPDATE
--     sets is_default = FALSE, and the trigger's WHEN clause only fires on TRUE.
--     ⚠️ Two sessions setting DIFFERENT templates default at the same instant: the loser's sibling-clear skips
--     the row the winner just cleared (READ COMMITTED re-check), so it hits the unique index and gets 23505.
--     That is correct — the invariant holds — and the page maps 23505 to a "try again" message.
CREATE UNIQUE INDEX IF NOT EXISTS onboarding_templates_one_default
  ON public.onboarding_templates (tenant_id) WHERE is_default;

CREATE OR REPLACE FUNCTION public.enforce_single_default_template()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  -- NOT NEW.tenant_id: this trigger sorts before `set_tenant_id` alphabetically, so on INSERT the column is
  -- still NULL here. Resolve the tenant from its source instead (the 00022 fix, applied pre-emptively).
  v_tenant UUID := COALESCE(NEW.tenant_id, public.get_user_tenant_id());
BEGIN
  UPDATE public.onboarding_templates
     SET is_default = FALSE
   WHERE tenant_id = v_tenant
     AND is_default
     AND id <> NEW.id;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.enforce_single_default_template() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_single_default_template ON public.onboarding_templates;
CREATE TRIGGER enforce_single_default_template
  BEFORE INSERT OR UPDATE OF is_default ON public.onboarding_templates
  FOR EACH ROW WHEN (NEW.is_default) EXECUTE FUNCTION public.enforce_single_default_template();

-- E.2 status + completed_at are DERIVED from the step rows.
--     The mock stored a `progress` percentage that disagreed with its own steps (75% over a 9/12 list, 42%
--     over 5/12). Deriving makes that class of disagreement unrepresentable — the same rule as §6's
--     "derive the risk level from the score so the badge and the number cannot contradict".
--
--     TWO triggers, because there are two ways to desync:
--       (a) a step changes            -> recompute_onboarding_status (AFTER, on onboarding_steps)
--       (b) the parent is written directly -> derive_onboarding_status (BEFORE, on onboarding)
--     Without (b) the derivation is only a side effect of child churn: `authenticated` holds table-wide DML on
--     `onboarding`, so a hand-crafted PATCH could set status='completed' on a checklist with 0/12 ticked and it
--     would stick until someone happened to touch a step — landing in the KPI counts and skewing avg_days.
--     (b) overwrites whatever the client sent, on every path, so the column is genuinely derived.

CREATE OR REPLACE FUNCTION public.recompute_onboarding_status()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  v_onboarding UUID;
  v_total INTEGER;
  v_done  INTEGER;
BEGIN
  -- NEW is null on DELETE, so branch on TG_OP rather than COALESCE-ing across the two records.
  IF TG_OP = 'DELETE' THEN
    v_onboarding := OLD.onboarding_id;
  ELSE
    v_onboarding := NEW.onboarding_id;
  END IF;

  -- Lock the parent BEFORE counting. Without this, two steps ticked at the same instant each count on their
  -- own pre-commit snapshot; the second UPDATE then blocks, and on re-check applies counts computed before the
  -- first committed (v_total/v_done are PL/pgSQL params, so EvalPlanQual does not recompute them). The result
  -- is a fully-ticked checklist stuck at 'in_progress'. Taking the lock first makes the count run on a
  -- snapshot after the competing writer committed. Matches zero rows during a cascade delete, where the parent
  -- is already gone — the same harmless no-op as the UPDATE below.
  PERFORM 1 FROM public.onboarding WHERE id = v_onboarding FOR UPDATE;

  SELECT count(*), count(*) FILTER (WHERE completed)
    INTO v_total, v_done
    FROM public.onboarding_steps
   WHERE onboarding_id = v_onboarding;

  -- An onboarding with zero steps is in_progress, not complete: "0 of 0 done" is an empty checklist someone
  -- still has to fill in, and reporting it as finished would be a false green in the KPI cards.
  UPDATE public.onboarding
     SET status = CASE WHEN v_total > 0 AND v_done = v_total THEN 'completed' ELSE 'in_progress' END,
         -- COALESCE keeps the ORIGINAL completion time when an already-complete checklist is touched again;
         -- un-ticking a step clears it so the duration KPI never measures a reopened checklist.
         completed_at = CASE WHEN v_total > 0 AND v_done = v_total
                             THEN COALESCE(completed_at, now())
                             ELSE NULL END
   WHERE id = v_onboarding;

  RETURN NULL;
END; $$;
REVOKE ALL ON FUNCTION public.recompute_onboarding_status() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS recompute_onboarding_status ON public.onboarding_steps;
CREATE TRIGGER recompute_onboarding_status
  AFTER INSERT OR UPDATE OR DELETE ON public.onboarding_steps
  FOR EACH ROW EXECUTE FUNCTION public.recompute_onboarding_status();

CREATE OR REPLACE FUNCTION public.derive_onboarding_status()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  v_total INTEGER;
  v_done  INTEGER;
BEGIN
  SELECT count(*), count(*) FILTER (WHERE completed)
    INTO v_total, v_done
    FROM public.onboarding_steps
   WHERE onboarding_id = NEW.id;

  IF v_total > 0 AND v_done = v_total THEN
    NEW.status := 'completed';
    NEW.completed_at := COALESCE(CASE WHEN TG_OP = 'UPDATE' THEN OLD.completed_at END, now());
  ELSE
    NEW.status := 'in_progress';
    NEW.completed_at := NULL;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.derive_onboarding_status() FROM PUBLIC, anon, authenticated;

-- `UPDATE OF status, completed_at` so an ordinary edit (reassigning the owner, renaming) does not pay for a
-- step count. recompute_onboarding_status names both columns, so its write re-fires this and lands on the
-- same values — the two triggers converge rather than fight.
DROP TRIGGER IF EXISTS derive_onboarding_status ON public.onboarding;
CREATE TRIGGER derive_onboarding_status
  BEFORE INSERT OR UPDATE OF status, completed_at ON public.onboarding
  FOR EACH ROW EXECUTE FUNCTION public.derive_onboarding_status();

-- E.3 A step's completed_at agrees with its completed flag, on every write path.
--     E.2 is an AFTER trigger on the parent, so it structurally cannot fix the step's OWN column: a direct
--     PATCH of {completed: true} alone would render a done step with a blank completion date, and
--     {completed: false} would leave a stale timestamp on an un-ticked step that nothing ever clears.
CREATE OR REPLACE FUNCTION public.sync_onboarding_step_completed_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.completed THEN
    NEW.completed_at := COALESCE(CASE WHEN TG_OP = 'UPDATE' THEN OLD.completed_at END, NEW.completed_at, now());
  ELSE
    NEW.completed_at := NULL;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.sync_onboarding_step_completed_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sync_onboarding_step_completed_at ON public.onboarding_steps;
CREATE TRIGGER sync_onboarding_step_completed_at
  BEFORE INSERT OR UPDATE OF completed, completed_at ON public.onboarding_steps
  FOR EACH ROW EXECUTE FUNCTION public.sync_onboarding_step_completed_at();

-- ============================================================
-- F. Atomic create-from-template.
--    A checklist is a parent row plus N step rows. Done as two client calls, a failure between them leaves an
--    onboarding with no steps and the user looking at a success screen — exactly the partial-save that caused
--    the 12-Jun revert. One function, one transaction, and the failure mode stops existing.
--
--    Takes EITHER p_template_id (a firm template — its steps are read here, server-side, so the client cannot
--    send steps that do not match the template it named) OR p_steps (the built-in checklist, which lives in
--    application code and therefore has no row to read).
--
--    SECURITY INVOKER by design: RLS is the tenant check. A template_id or client_id belonging to another firm
--    is simply not visible to these SELECTs, so it raises not-found rather than needing a hand-written guard —
--    and a hand-written guard is the thing that rots when a policy changes.
--
--    The OB0xx SQLSTATEs are the contract; the English message that travels with them is for the server log.
--    PostgREST has no mapping for a custom SQLSTATE class, so these land on its catch-all HTTP 400 — which is
--    the right shape anyway — while supabase-js preserves `error.code`, which is what the page localizes from.
--    (PostgREST's PT-prefixed codes could pin a specific status, but that would cost the OB0xx value and with
--    it the ability to tell "client deleted" from "template deleted".) The UI validates existence before
--    calling, so every raise here is a genuine race rather than an expected path.
-- ============================================================

-- The parameter list changed while this migration was still unapplied (p_template_name_ar was added). Drop the
-- earlier signature if a pre-release copy of this file was ever pasted, so the two cannot coexist as overloads
-- and leave PostgREST unable to choose.
DROP FUNCTION IF EXISTS public.create_onboarding_from_template(UUID, TEXT, UUID, JSONB, UUID, DATE);

CREATE OR REPLACE FUNCTION public.create_onboarding_from_template(
  p_client_id        UUID,
  p_template_name    TEXT,
  p_template_name_ar TEXT  DEFAULT NULL,
  p_template_id      UUID  DEFAULT NULL,
  p_steps            JSONB DEFAULT NULL,
  p_assigned_to      UUID  DEFAULT NULL,
  p_start_date       DATE  DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql SET search_path = public, extensions AS $$
DECLARE
  v_onboarding UUID;
  v_count      INTEGER;
  v_name_en    TEXT;
  v_name_ar    TEXT;
  v_start      DATE := COALESCE(p_start_date, CURRENT_DATE);
BEGIN
  -- The client must exist and be visible to the caller. RLS makes "another firm's client" and "no such client"
  -- the same answer, which is the correct amount to tell someone probing for ids.
  IF p_client_id IS NULL
     OR NOT EXISTS (SELECT 1 FROM public.clients WHERE id = p_client_id) THEN
    RAISE EXCEPTION 'client not found' USING ERRCODE = 'OB002';
  END IF;

  IF p_assigned_to IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_assigned_to) THEN
    RAISE EXCEPTION 'assignee not found' USING ERRCODE = 'OB005';
  END IF;

  v_name_en := NULLIF(btrim(coalesce(p_template_name, '')), '');
  v_name_ar := NULLIF(btrim(coalesce(p_template_name_ar, '')), '');

  IF p_template_id IS NOT NULL THEN
    -- Read the name from the template row rather than trusting the caller's copy, and fall back to it when the
    -- caller sent none: an empty snapshot plus the later ON DELETE SET NULL of template_id would leave a
    -- checklist with no provenance at all, which is exactly what the snapshot exists to prevent.
    SELECT COALESCE(v_name_en, NULLIF(btrim(coalesce(tpl.name_en, '')), '')),
           COALESCE(v_name_ar, NULLIF(btrim(coalesce(tpl.name_ar, '')), ''))
      INTO v_name_en, v_name_ar
      FROM public.onboarding_templates tpl
     WHERE tpl.id = p_template_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'template not found' USING ERRCODE = 'OB001';
    END IF;

    -- The same bound the built-in path applies below. Without it here, a firm could seed a template with
    -- thousands of steps (it holds INSERT on the table) and instantiating it would fire the per-row recompute
    -- trigger thousands of times, running into the statement timeout.
    SELECT count(*) INTO v_count
      FROM public.onboarding_template_steps WHERE template_id = p_template_id;
    IF v_count > 100 THEN
      RAISE EXCEPTION 'too many steps' USING ERRCODE = 'OB004';
    END IF;
  END IF;

  INSERT INTO public.onboarding (
    client_id, template_id, template_name, template_name_ar, assigned_to, start_date, status
  )
  VALUES (p_client_id, p_template_id, v_name_en, v_name_ar, p_assigned_to, v_start, 'in_progress')
  RETURNING id INTO v_onboarding;

  IF p_template_id IS NOT NULL THEN
    INSERT INTO public.onboarding_steps (onboarding_id, title, title_ar, sort_order, due_date)
    SELECT v_onboarding,
           -- Promote an Arabic-only template step into the NOT NULL canonical column, exactly as the step
           -- editor does. Copying title_en blindly would drop every Arabic-only step, and a template made
           -- entirely of them would instantiate zero rows and raise a misleading "template has no steps".
           COALESCE(NULLIF(btrim(s.title_en), ''), btrim(s.title_ar)),
           s.title_ar,
           -- Renumber densely rather than copying sort_order. A template step inserted without an explicit
           -- order lands on the column DEFAULT of 0; copying that verbatim gives every instantiated step the
           -- same order, so display order falls back to the id tiebreaker (arbitrary), and the next appended
           -- step (MAX + 1 = 1) sorts into the MIDDLE of the list.
           (row_number() OVER (ORDER BY s.sort_order, s.created_at, s.id))::INTEGER,
           CASE WHEN s.default_due_offset_days BETWEEN -3650 AND 3650
                THEN v_start + s.default_due_offset_days
           END
      FROM public.onboarding_template_steps s
     WHERE s.template_id = p_template_id
       AND (btrim(coalesce(s.title_en, '')) <> '' OR btrim(coalesce(s.title_ar, '')) <> '');
  ELSE
    -- The built-in path. Steps arrive as [{title, title_ar, due_offset_days}, …]. Blank titles are dropped
    -- rather than stored: `title` is NOT NULL and a nameless checklist row is not a task anyone can do.
    IF p_steps IS NULL OR jsonb_typeof(p_steps) <> 'array' THEN
      RAISE EXCEPTION 'no steps supplied' USING ERRCODE = 'OB003';
    END IF;
    -- Bound what one call can create. Nothing in the UI approaches this; it exists so a crafted request
    -- cannot turn one insert into an unbounded write.
    IF jsonb_array_length(p_steps) > 100 THEN
      RAISE EXCEPTION 'too many steps' USING ERRCODE = 'OB004';
    END IF;

    INSERT INTO public.onboarding_steps (onboarding_id, title, title_ar, sort_order, due_date)
    SELECT v_onboarding,
           COALESCE(
             NULLIF(btrim(coalesce(e.value ->> 'title', '')), ''),
             btrim(e.value ->> 'title_ar')
           ),
           NULLIF(btrim(coalesce(e.value ->> 'title_ar', '')), ''),
           e.ordinality::INTEGER,
           -- The digit bound matters: an unbounded '^-?\d+$' accepts "99999999999", which then overflows
           -- ::INTEGER (22003) or blows past the date range (22008) and aborts the whole create with a code
           -- the page cannot map. Bounded, an out-of-range value degrades to "no due date" — the same way a
           -- non-integer already does, so one malformed input class has one behaviour.
           CASE WHEN (e.value ->> 'due_offset_days') ~ '^-?\d{1,4}$'
                THEN v_start + (e.value ->> 'due_offset_days')::INTEGER
           END
      FROM jsonb_array_elements(p_steps) WITH ORDINALITY AS e(value, ordinality)
     WHERE btrim(coalesce(e.value ->> 'title', '')) <> ''
        OR btrim(coalesce(e.value ->> 'title_ar', '')) <> '';
  END IF;

  -- A checklist with no steps is not a checklist. Raising here rolls the parent row back with it, so the
  -- caller never lands on a detail screen for something that was not created.
  SELECT count(*) INTO v_count FROM public.onboarding_steps WHERE onboarding_id = v_onboarding;
  IF v_count = 0 THEN
    RAISE EXCEPTION 'template has no steps' USING ERRCODE = 'OB003';
  END IF;

  RETURN v_onboarding;
END; $$;
REVOKE ALL ON FUNCTION public.create_onboarding_from_template(UUID, TEXT, TEXT, UUID, JSONB, UUID, DATE)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_onboarding_from_template(UUID, TEXT, TEXT, UUID, JSONB, UUID, DATE)
  TO authenticated;

-- ============================================================
-- G. Reporting + ops.
-- ============================================================

-- G.1 Per-checklist progress, aggregated in Postgres.
--     The page needs done/total for every onboarding in the list. Reading the step ROWS to count them client
--     side does not just cost payload — Supabase ships PostgREST with db-max-rows = 1000 by default, and the
--     truncation is SILENT. A firm with ~84 twelve-step checklists would ask for 1200 step rows, get 1000, and
--     render "0 of 0" for the checklists whose rows fell off the end: completed work displayed as untouched,
--     with no error anywhere. One row per onboarding keeps the result far under any cap.
--     ⚠️ security_invoker: without it this view would run as its OWNER and bypass RLS, exposing every tenant's
--     progress. It is the single most important clause here (the 00007 lesson).
CREATE OR REPLACE VIEW public.onboarding_progress
WITH (security_invoker = true) AS
  SELECT onboarding_id,
         count(*) AS total,
         count(*) FILTER (WHERE completed) AS done
    FROM public.onboarding_steps
   GROUP BY onboarding_id;
GRANT SELECT ON public.onboarding_progress TO authenticated;

-- G.2 The four KPI cards, computed in Postgres.
--     The mock hardcoded all four ("4", "4.2 days", "96%", "47"). Computing them in the page would mean
--     fetching every onboarding row just to count them; this aggregates server-side and returns four numbers.
--     SECURITY INVOKER — RLS scopes it to the caller's firm, so there is no tenant argument and no way to
--     read another firm's numbers. avg_days is NULL (not 0) when nothing has completed yet: the page renders
--     a dash for NULL, because "no data" and "zero days" are different claims.
--     The duration is measured from start_date where one is recorded, so a backdated checklist reports the
--     real elapsed time rather than the time since the row happened to be typed in.
CREATE OR REPLACE FUNCTION public.onboarding_stats()
RETURNS TABLE(in_progress BIGINT, completed BIGINT, total BIGINT, avg_days NUMERIC)
LANGUAGE sql STABLE SET search_path = public, extensions AS $$
  SELECT
    count(*) FILTER (WHERE status = 'in_progress'),
    count(*) FILTER (WHERE status = 'completed'),
    count(*),
    -- Parenthesised, then cast: round(double precision, int) does not exist in Postgres, only
    -- round(numeric, int), and the cast must apply to the whole FILTERed aggregate, not to its filter.
    round((avg(
             EXTRACT(EPOCH FROM (completed_at - COALESCE(start_date::timestamptz, created_at))) / 86400.0
           ) FILTER (WHERE status = 'completed' AND completed_at IS NOT NULL))::NUMERIC, 1)
  FROM public.onboarding;
$$;
REVOKE ALL ON FUNCTION public.onboarding_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.onboarding_stats() TO authenticated;

-- G.3 Verify the BEHAVIOURAL half of this migration for /api/health.
--     The columns and tables above can be head-counted by PostgREST; the triggers, the derivation, the RPCs
--     and the grant lockdown cannot. Without this, migrationsComplete would go green while ticking a step
--     silently failed to update the parent's status — the exact false all-clear 00024 was written to end.
CREATE OR REPLACE FUNCTION public.onboarding_migrations_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  recompute_fn regprocedure := to_regprocedure('public.recompute_onboarding_status()');
  derive_fn    regprocedure := to_regprocedure('public.derive_onboarding_status()');
  syncstep_fn  regprocedure := to_regprocedure('public.sync_onboarding_step_completed_at()');
  default_fn   regprocedure := to_regprocedure('public.enforce_single_default_template()');
  create_fn    regprocedure := to_regprocedure(
    'public.create_onboarding_from_template(uuid, text, text, uuid, jsonb, uuid, date)');
  stats_fn     regprocedure := to_regprocedure('public.onboarding_stats()');
BEGIN
  IF recompute_fn IS NULL OR derive_fn IS NULL OR syncstep_fn IS NULL OR default_fn IS NULL
     OR create_fn IS NULL OR stats_fn IS NULL THEN
    RETURN FALSE;
  END IF;

  -- The triggers are actually attached (a function that exists but is not wired changes nothing).
  IF NOT EXISTS (SELECT 1 FROM pg_trigger
                  WHERE tgname = 'recompute_onboarding_status'
                    AND tgrelid = 'public.onboarding_steps'::regclass)
     OR NOT EXISTS (SELECT 1 FROM pg_trigger
                  WHERE tgname = 'sync_onboarding_step_completed_at'
                    AND tgrelid = 'public.onboarding_steps'::regclass)
     OR NOT EXISTS (SELECT 1 FROM pg_trigger
                  WHERE tgname = 'derive_onboarding_status'
                    AND tgrelid = 'public.onboarding'::regclass)
     OR NOT EXISTS (SELECT 1 FROM pg_trigger
                  WHERE tgname = 'enforce_single_default_template'
                    AND tgrelid = 'public.onboarding_templates'::regclass)
  THEN RETURN FALSE; END IF;

  -- The one-default guarantee is present.
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE c.relname = 'onboarding_templates_one_default' AND n.nspname = 'public'
  ) THEN RETURN FALSE; END IF;

  -- The progress view exists AND runs as the invoker. A view over an RLS table without security_invoker is
  -- a cross-tenant read, so "the view exists" is not the question worth asking.
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE c.relname = 'onboarding_progress' AND n.nspname = 'public' AND c.relkind = 'v'
       AND c.reloptions @> ARRAY['security_invoker=true']
  ) THEN RETURN FALSE; END IF;

  -- The lockdown held: the trigger functions are not reachable from a user session, and the user-facing RPCs
  -- are. Both directions matter — a missing GRANT breaks the feature just as surely as a stray one leaks it.
  IF has_function_privilege('authenticated', recompute_fn, 'EXECUTE')
     OR has_function_privilege('authenticated', derive_fn, 'EXECUTE')
     OR has_function_privilege('authenticated', syncstep_fn, 'EXECUTE')
     OR has_function_privilege('authenticated', default_fn, 'EXECUTE')
  THEN RETURN FALSE; END IF;
  IF NOT has_function_privilege('authenticated', create_fn, 'EXECUTE')
     OR NOT has_function_privilege('authenticated', stats_fn, 'EXECUTE')
  THEN RETURN FALSE; END IF;

  RETURN TRUE;
END; $$;
REVOKE ALL ON FUNCTION public.onboarding_migrations_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.onboarding_migrations_ok() TO service_role;

-- ============================================================
-- H. Indexes for the queries this feature actually runs.
--    Column order and direction match each query's filter + ORDER BY. CREATE INDEX is plain, not CONCURRENTLY:
--    the SQL Editor wraps a pasted script in one transaction. These tables are small or empty today; adding an
--    index to a large live table later needs CONCURRENTLY outside a transaction.
-- ============================================================
-- The list view: this firm's onboardings, newest first.
CREATE INDEX IF NOT EXISTS idx_onboarding_tenant_created
  ON public.onboarding (tenant_id, created_at DESC);
-- The KPI cards' FILTER (WHERE status = …) and any status-filtered list.
CREATE INDEX IF NOT EXISTS idx_onboarding_tenant_status
  ON public.onboarding (tenant_id, status);
-- Reading one checklist's steps in display order, the recompute trigger's count, and the progress view's
-- GROUP BY.
CREATE INDEX IF NOT EXISTS idx_onboarding_steps_parent_order
  ON public.onboarding_steps (onboarding_id, sort_order);
-- The template picker, and the templates page listing.
CREATE INDEX IF NOT EXISTS idx_onboarding_templates_tenant
  ON public.onboarding_templates (tenant_id, created_at DESC);
-- Reading one template's steps in display order (the create-from-template SELECT above).
CREATE INDEX IF NOT EXISTS idx_onboarding_template_steps_template
  ON public.onboarding_template_steps (template_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_onboarding_template_steps_tenant
  ON public.onboarding_template_steps (tenant_id);

-- The three ON DELETE SET NULL foreign keys added in section C. An un-indexed FK referent makes the
-- referential action a sequential scan while holding locks: deleting one template would scan all of
-- `onboarding`, and deleting a profile would scan `onboarding` and `onboarding_steps`. Partial, because only
-- the rows that actually carry a reference are ever matched.
CREATE INDEX IF NOT EXISTS idx_onboarding_template_ref
  ON public.onboarding (template_id) WHERE template_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_onboarding_assigned_to
  ON public.onboarding (assigned_to) WHERE assigned_to IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_onboarding_steps_assigned_to
  ON public.onboarding_steps (assigned_to) WHERE assigned_to IS NOT NULL;
