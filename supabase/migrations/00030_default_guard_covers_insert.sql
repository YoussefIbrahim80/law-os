-- E-CASE — 00030: the admin-only guard on the firm default did not cover INSERT.
--
-- 00029 D restricted "which template is the firm DEFAULT" to admins with a BEFORE **UPDATE** trigger. That
-- guards the "Set as default" button — and nothing else. A member could simply create a template that was
-- already the default:
--
--     await supabase.from('onboarding_templates').insert({ name_en: 'x', is_default: true })
--
-- Proven live against the demo firm before this migration: ACCEPTED, and the row came back
-- `is_default = true` from a session whose profiles.role is 'lawyer'.
--
-- This is precisely the failure 00029 was written to fix, reproduced inside 00029 itself: a rule enforced on
-- one of the two paths that can reach the column. Note 00025's own single-default trigger got this right —
-- it is `BEFORE INSERT OR UPDATE OF is_default` (00025:256-258). The new guard next to it covered half of
-- that surface, which is exactly the kind of divergence that is invisible until something writes the other
-- path.
--
-- FIX: the same guard on both events.
--   * INSERT — refuse when the new row arrives already flagged default.
--   * UPDATE — refuse when the flag CHANGES in either direction. Clearing the firm default is as much a
--     firm-wide change as setting it, and the pairing matters mechanically too: 00025's trigger clears the
--     previous default with its own UPDATE, so an admin's legitimate "set as default" runs that clear under
--     the admin's own session and passes, while a non-admin never gets far enough to fire it.
--
-- auth.uid() IS NULL means the service role (or a seed running as owner), which keeps working — that is how
-- seed_demo_lawyers.sql and any future server-side admin route set a default.
--
-- Idempotent. Apply in the Supabase SQL Editor AFTER 00029.

SET search_path = public, extensions;

CREATE OR REPLACE FUNCTION public.guard_template_default_change()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  v_touching_default BOOLEAN;
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- OLD does not exist here. Arriving already-default is the case 00029 missed.
    v_touching_default := coalesce(NEW.is_default, FALSE);
  ELSE
    v_touching_default := NEW.is_default IS DISTINCT FROM OLD.is_default;
  END IF;

  IF v_touching_default
     AND auth.uid() IS NOT NULL
     AND coalesce((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()), '') <> 'admin' THEN
    RAISE EXCEPTION 'only an admin may set the firm default checklist' USING ERRCODE = 'OB007';
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_template_default_change() FROM PUBLIC, anon, authenticated;

-- Recreate the trigger for BOTH events. Still named to sort after `enforce_single_default_template`
-- (BEFORE triggers fire alphabetically), so a non-admin gets the permission error rather than a confusing
-- uniqueness one.
DROP TRIGGER IF EXISTS guard_default_change ON public.onboarding_templates;
CREATE TRIGGER guard_default_change
  BEFORE INSERT OR UPDATE ON public.onboarding_templates
  FOR EACH ROW EXECUTE FUNCTION public.guard_template_default_change();

-- Extend the readiness probe to assert the trigger covers insert as well as update, so a database still
-- carrying 00029's update-only version does not report green.
CREATE OR REPLACE FUNCTION public.onboarding_readiness_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  RETURN to_regprocedure('public.swap_onboarding_step_order(uuid, uuid)') IS NOT NULL
     AND to_regprocedure('public.enforce_onboarding_step_cap()') IS NOT NULL
     AND to_regprocedure('public.guard_template_default_change()') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'onboarding_steps_cap' AND NOT tgisinternal)
     -- tgtype bit 2 (value 4) = INSERT, bit 4 (value 16) = UPDATE. Both must be set.
     AND EXISTS (
       SELECT 1 FROM pg_trigger
        WHERE tgname = 'guard_default_change' AND NOT tgisinternal
          AND (tgtype & 4) <> 0 AND (tgtype & 16) <> 0
     )
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'onboarding_steps_notes_len');
END;
$$;
REVOKE ALL ON FUNCTION public.onboarding_readiness_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.onboarding_readiness_ok() TO service_role;
