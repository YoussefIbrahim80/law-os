-- E-CASE — 00029: §5 client onboarding, product-readiness follow-ups (DB half).
--
-- Four items from the readiness review. None changes what the feature does for a user acting normally;
-- each closes a rule that was stated in one place and not enforced in another.
--
--   A. The 100-step cap was enforced on CREATE and nowhere else, so a checklist grew past it one
--      "Add step" at a time.
--   B. Title/notes length limits existed only as HTML `maxLength` attributes.
--   C. Reordering a step was two separate UPDATEs; a half-applied swap left two steps sharing a
--      sort_order.
--   D. `is_default` is a FIRM-WIDE setting — the checklist every colleague gets by default — and any
--      member could change it.
--
-- Additive + idempotent. Apply in the Supabase SQL Editor AFTER 00028.

SET search_path = public, extensions;

-- ============================================================
-- A. One step cap, enforced on every path that inserts.
--    00025 F raises OB004 when a CREATE asks for more than 100 steps, but the page's own "Add step"
--    (a plain INSERT from the browser) was bounded by nothing at all.
--
--    A STATEMENT-level AFTER trigger with a transition table, not BEFORE-EACH-ROW: a per-row trigger
--    counting existing rows does not see the rows inserted earlier in its own statement, so the RPC's
--    bulk INSERT … SELECT of a whole template would slip past it. This fires once per statement, after
--    the rows are in, and counts what is actually there — correct for one row and for a hundred.
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_onboarding_step_cap()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM public.onboarding_steps s
     WHERE s.onboarding_id IN (SELECT DISTINCT n.onboarding_id FROM newrows n)
     GROUP BY s.onboarding_id
    HAVING count(*) > 100
  ) THEN
    -- Same SQLSTATE the create path already raises, so the page's existing OB004 -> "That checklist has
    -- too many steps" mapping covers this without a new string.
    RAISE EXCEPTION 'too many steps' USING ERRCODE = 'OB004';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_onboarding_step_cap() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS onboarding_steps_cap ON public.onboarding_steps;
CREATE TRIGGER onboarding_steps_cap
  AFTER INSERT ON public.onboarding_steps
  REFERENCING NEW TABLE AS newrows
  FOR EACH STATEMENT EXECUTE FUNCTION public.enforce_onboarding_step_cap();

-- ============================================================
-- B. Length limits in the database, not only in the markup.
--    `maxLength` is an input attribute; PostgREST accepts whatever is sent. A 1 MB note is then rendered
--    to every colleague in the firm. NOT VALID so no existing row is re-checked and no long lock is taken;
--    new and updated rows are checked from now on.
-- ============================================================
DO $$
DECLARE
  c RECORD;
BEGIN
  FOR c IN
    SELECT * FROM (VALUES
      ('onboarding_steps',          'onboarding_steps_title_len',       'char_length(title) <= 200'),
      ('onboarding_steps',          'onboarding_steps_title_ar_len',    'title_ar IS NULL OR char_length(title_ar) <= 200'),
      ('onboarding_steps',          'onboarding_steps_notes_len',       'notes IS NULL OR char_length(notes) <= 1000'),
      ('onboarding_templates',      'onboarding_templates_name_len',    'char_length(coalesce(name_en, '''')) <= 200 AND char_length(coalesce(name_ar, '''')) <= 200'),
      ('onboarding_template_steps', 'onboarding_tpl_steps_title_len',   'char_length(coalesce(title_en, '''')) <= 200 AND char_length(coalesce(title_ar, '''')) <= 200')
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
-- C. Swap two steps' order in ONE statement.
--    The page did it as two UPDATEs. If the first landed and the second failed, both rows held the same
--    sort_order — the display stayed stable (the read has an id tiebreaker) but the user's move was
--    silently half-applied. A single UPDATE … FROM cannot half-apply.
--
--    SECURITY INVOKER: both rows are read and written under the caller's RLS, so this grants no reach
--    beyond what the caller already had. It only removes the window between two writes.
-- ============================================================
CREATE OR REPLACE FUNCTION public.swap_onboarding_step_order(p_a UUID, p_b UUID)
RETURNS VOID LANGUAGE plpgsql SET search_path = public, extensions AS $$
DECLARE
  v_a_parent UUID;
  v_b_parent UUID;
  v_a_order  INTEGER;
  v_b_order  INTEGER;
BEGIN
  SELECT onboarding_id, sort_order INTO v_a_parent, v_a_order
    FROM public.onboarding_steps WHERE id = p_a FOR UPDATE;
  SELECT onboarding_id, sort_order INTO v_b_parent, v_b_order
    FROM public.onboarding_steps WHERE id = p_b FOR UPDATE;

  -- Not found, or not siblings. Refusing a cross-checklist swap keeps one checklist's ordering from being
  -- rewritten by a request that names a step in another — and RLS has already hidden other firms entirely.
  IF v_a_parent IS NULL OR v_b_parent IS NULL OR v_a_parent <> v_b_parent THEN
    RAISE EXCEPTION 'steps are not siblings' USING ERRCODE = 'OB006';
  END IF;

  UPDATE public.onboarding_steps
     SET sort_order = CASE id WHEN p_a THEN v_b_order ELSE v_a_order END
   WHERE id IN (p_a, p_b);
END;
$$;
REVOKE ALL ON FUNCTION public.swap_onboarding_step_order(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.swap_onboarding_step_order(UUID, UUID) TO authenticated;

-- ============================================================
-- D. Only an admin may change which template is the firm's DEFAULT.
--
--    Scope of this, deliberately narrow. `is_default` decides what every colleague gets when they start a
--    checklist, so it is firm configuration rather than collaborative content — the same class as the AI
--    kill switch, which is already admin-only. Creating, renaming, editing and deleting templates stay
--    open to every member: gating template DELETE while leaving step-delete open would be theatre (you
--    could empty a template step by step), and per-checklist deletion is the same class as deleting a case
--    or a client, which this app already lets any member do. Tightening THAT is an app-wide decision, not
--    a §5 one — see docs/client-onboarding.md.
--
--    A trigger, not an RLS policy: an UPDATE policy sees the old row in USING and the new row in WITH
--    CHECK, and cannot compare the two — so it cannot express "this column may not CHANGE" while leaving
--    the rest of the row editable.
--
--    ⚠️ Requires the firm to actually have an admin. profiles.role is 'lawyer' for accounts created before
--    register/page.tsx sent role='admin'; see seed_demo_lawyers.sql §3.
-- ============================================================
CREATE OR REPLACE FUNCTION public.guard_template_default_change()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.is_default IS DISTINCT FROM OLD.is_default THEN
    -- Read the caller's own role under their own privileges. auth.uid() is NULL for the service role,
    -- which is how a server-side/admin path (and the seeds) keep working.
    IF auth.uid() IS NOT NULL
       AND coalesce((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()), '') <> 'admin' THEN
      RAISE EXCEPTION 'only an admin may set the firm default checklist' USING ERRCODE = 'OB007';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_template_default_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_default_change ON public.onboarding_templates;
-- Name it so it sorts AFTER `enforce_single_default` (BEFORE triggers fire in alphabetical order — the
-- 00021 lesson). Either order is correct here, but keeping the permission check last means a non-admin
-- gets the permission error rather than a confusing uniqueness one.
CREATE TRIGGER guard_default_change
  BEFORE UPDATE ON public.onboarding_templates
  FOR EACH ROW EXECUTE FUNCTION public.guard_template_default_change();

-- ============================================================
-- E. Extend the health probe to cover what this migration adds, for the same reason 00025 G.3 exists:
--    triggers and functions are invisible to a column head-count.
-- ============================================================
CREATE OR REPLACE FUNCTION public.onboarding_readiness_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  RETURN to_regprocedure('public.swap_onboarding_step_order(uuid, uuid)') IS NOT NULL
     AND to_regprocedure('public.enforce_onboarding_step_cap()') IS NOT NULL
     AND to_regprocedure('public.guard_template_default_change()') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'onboarding_steps_cap' AND NOT tgisinternal)
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'guard_default_change' AND NOT tgisinternal)
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'onboarding_steps_notes_len');
END;
$$;
REVOKE ALL ON FUNCTION public.onboarding_readiness_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.onboarding_readiness_ok() TO service_role;
