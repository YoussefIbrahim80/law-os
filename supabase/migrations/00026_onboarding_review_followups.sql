-- E-CASE — 00026: §5 client-onboarding follow-ups from the code review of 00025.
--
-- 00025 is already APPLIED, so these corrections ship as their own migration rather than as edits to a live
-- file. Nothing here changes what the feature does; each item removes waste or closes a gap the review found:
--   A. recompute_onboarding_status() wrote the parent row once PER STEP, even when the derived values were
--      unchanged — 12 row versions to create a 12-step checklist.
--   B. The built-in and template paths of create_onboarding_from_template() bounded the due-date offset
--      DIFFERENTLY (±9999 vs ±3650), so the same offset behaved differently depending on which path made it.
--   C. onboarding_templates.created_by had no ON DELETE action, unlike every other profiles FK in 00025, so
--      deleting a template's author would ERROR instead of releasing the reference.
--   D. Two 00002 indexes are strict prefixes of indexes 00025 added, so they were being maintained on every
--      write for nothing.
--
-- Additive + idempotent. Apply in the Supabase SQL Editor AFTER 00025.

SET search_path = public, extensions;

-- ============================================================
-- A. Stop rewriting the parent row when the derivation has not moved.
--    The trigger is AFTER … FOR EACH ROW, so a create that inserts 12 steps in one INSERT … SELECT fired it
--    12 times, each running the same UPDATE with the same result: 12 tuple versions, and 12 firings of
--    00002's set_updated_at on `onboarding`. Adding the no-change guard to the UPDATE's WHERE makes every
--    firing after the first a no-op at zero correctness cost, because the values are DERIVED — if they have
--    not changed there is nothing to write.
--    ⚠️ Deliberate consequence: `onboarding.updated_at` no longer bumps for a step tick that leaves the
--    status alone. That column tracks changes to the onboarding ROW; step activity is recorded on the step
--    (completed_at) and read through the progress view, so nothing depends on it moving here.
-- ============================================================
CREATE OR REPLACE FUNCTION public.recompute_onboarding_status()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  v_onboarding UUID;
  v_total INTEGER;
  v_done  INTEGER;
  v_status TEXT;
BEGIN
  -- NEW is null on DELETE, so branch on TG_OP rather than COALESCE-ing across the two records.
  IF TG_OP = 'DELETE' THEN
    v_onboarding := OLD.onboarding_id;
  ELSE
    v_onboarding := NEW.onboarding_id;
  END IF;

  -- Lock the parent BEFORE counting. Without this, two steps ticked at the same instant each count on their
  -- own pre-commit snapshot and the second UPDATE applies counts computed before the first committed
  -- (v_total/v_done are PL/pgSQL params, so EvalPlanQual does not recompute them), leaving a fully-ticked
  -- checklist stuck at 'in_progress'. Matches zero rows during a cascade delete, where the parent is
  -- already gone — the same harmless no-op as the UPDATE below.
  PERFORM 1 FROM public.onboarding WHERE id = v_onboarding FOR UPDATE;

  SELECT count(*), count(*) FILTER (WHERE completed)
    INTO v_total, v_done
    FROM public.onboarding_steps
   WHERE onboarding_id = v_onboarding;

  -- An onboarding with zero steps is in_progress, not complete: "0 of 0 done" is an empty checklist someone
  -- still has to fill in, and reporting it as finished would be a false green in the KPI cards.
  v_status := CASE WHEN v_total > 0 AND v_done = v_total THEN 'completed' ELSE 'in_progress' END;

  UPDATE public.onboarding
     SET status = v_status,
         -- COALESCE keeps the ORIGINAL completion time when an already-complete checklist is touched again;
         -- un-ticking a step clears it so the duration KPI never measures a reopened checklist.
         completed_at = CASE WHEN v_status = 'completed' THEN COALESCE(completed_at, now()) END
   WHERE id = v_onboarding
     -- The no-change guard. `completed_at IS NULL` is the only thing that can still differ once the status
     -- matches, so this is exact rather than approximate: it skips the write only when the write would have
     -- produced the row it already holds.
     AND (status IS DISTINCT FROM v_status
          OR (v_status = 'completed' AND completed_at IS NULL)
          OR (v_status = 'in_progress' AND completed_at IS NOT NULL));

  RETURN NULL;
END; $$;
REVOKE ALL ON FUNCTION public.recompute_onboarding_status() FROM PUBLIC, anon, authenticated;

-- ============================================================
-- B. One bound for the due-date offset, on both paths.
--    The template path used `BETWEEN -3650 AND 3650`; the built-in path used a regex that admits four digits,
--    i.e. ±9999. So an offset of 5000 produced a due date through one path and silently none through the
--    other. The regex still guards the CAST (an unbounded digit string would overflow ::INTEGER), and the
--    range check now decides in both places.
-- ============================================================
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
  -- The single bound both paths use. Ten years is far past any real onboarding step.
  c_max_offset CONSTANT INTEGER := 3650;
BEGIN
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
    SELECT COALESCE(v_name_en, NULLIF(btrim(coalesce(tpl.name_en, '')), '')),
           COALESCE(v_name_ar, NULLIF(btrim(coalesce(tpl.name_ar, '')), ''))
      INTO v_name_en, v_name_ar
      FROM public.onboarding_templates tpl
     WHERE tpl.id = p_template_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'template not found' USING ERRCODE = 'OB001';
    END IF;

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
           -- editor does; copying title_en blindly would drop every Arabic-only step.
           COALESCE(NULLIF(btrim(s.title_en), ''), btrim(s.title_ar)),
           s.title_ar,
           -- Renumber densely: a template step inserted without an explicit order lands on the column
           -- DEFAULT of 0, and copying that verbatim gives every instantiated step the same order.
           (row_number() OVER (ORDER BY s.sort_order, s.created_at, s.id))::INTEGER,
           CASE WHEN s.default_due_offset_days BETWEEN -c_max_offset AND c_max_offset
                THEN v_start + s.default_due_offset_days
           END
      FROM public.onboarding_template_steps s
     WHERE s.template_id = p_template_id
       AND (btrim(coalesce(s.title_en, '')) <> '' OR btrim(coalesce(s.title_ar, '')) <> '');
  ELSE
    IF p_steps IS NULL OR jsonb_typeof(p_steps) <> 'array' THEN
      RAISE EXCEPTION 'no steps supplied' USING ERRCODE = 'OB003';
    END IF;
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
           -- The regex still guards the CAST (an unbounded digit string overflows ::INTEGER and aborts the
           -- whole create); the range check is what DECIDES, and it is now the same one the template path
           -- above applies. Anything outside it degrades to "no due date", as a non-integer already does.
           CASE WHEN (e.value ->> 'due_offset_days') ~ '^-?\d{1,9}$'
                 AND (e.value ->> 'due_offset_days')::INTEGER BETWEEN -c_max_offset AND c_max_offset
                THEN v_start + (e.value ->> 'due_offset_days')::INTEGER
           END
      FROM jsonb_array_elements(p_steps) WITH ORDINALITY AS e(value, ordinality)
     WHERE btrim(coalesce(e.value ->> 'title', '')) <> ''
        OR btrim(coalesce(e.value ->> 'title_ar', '')) <> '';
  END IF;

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
-- C. Let a template's author be deleted.
--    00025 gave assigned_to and template_id explicit ON DELETE actions but left created_by with the implicit
--    NO ACTION, so deleting the profile that created a template would fail with a foreign-key violation
--    rather than releasing the reference — and the column was un-indexed, so the check was a sequential scan.
-- ============================================================
DO $$
DECLARE con_name TEXT;
BEGIN
  SELECT conname INTO con_name
    FROM pg_constraint
   WHERE conrelid = 'public.onboarding_templates'::regclass
     AND contype = 'f'
     AND conkey = ARRAY[(SELECT attnum FROM pg_attribute
                          WHERE attrelid = 'public.onboarding_templates'::regclass
                            AND attname = 'created_by')]
     AND confdeltype = 'a';  -- 'a' = NO ACTION, i.e. not already corrected

  IF con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.onboarding_templates DROP CONSTRAINT %I', con_name);
    ALTER TABLE public.onboarding_templates
      ADD CONSTRAINT onboarding_templates_created_by_fkey
      FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_onboarding_templates_created_by
  ON public.onboarding_templates (created_by) WHERE created_by IS NOT NULL;

-- ============================================================
-- D. Drop two indexes that 00025 made redundant.
--    A B-tree on (a) is a strict prefix of one on (a, b), so the composite serves every query the single
--    column one did. Keeping both costs an extra index write on every insert, update and delete for nothing.
--      idx_onboarding_tenant (tenant_id)            ⊂ idx_onboarding_tenant_created (tenant_id, created_at)
--      idx_onboarding_steps_parent (onboarding_id)  ⊂ idx_onboarding_steps_parent_order (onboarding_id, sort_order)
--    Guarded on the covering index existing, so this can never leave the table with neither.
-- ============================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_onboarding_tenant_created') THEN
    DROP INDEX IF EXISTS public.idx_onboarding_tenant;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'idx_onboarding_steps_parent_order') THEN
    DROP INDEX IF EXISTS public.idx_onboarding_steps_parent;
  END IF;
END $$;
