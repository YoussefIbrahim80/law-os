-- E-CASE — 00023: finish 00022's lockdown — propagate_email_link() is the one link trigger it missed.
--
-- 00022 re-REVOKEd every cross-tenant / service_role-only function from PUBLIC, anon AND authenticated,
-- because on hosted Supabase "REVOKE ... FROM PUBLIC" is a no-op against the ALTER DEFAULT PRIVILEGES grant
-- that hands EXECUTE on every new public function DIRECTLY to anon + authenticated. It re-revoked
-- inherit_email_link() explicitly (00022 §B), but its SIBLING propagate_email_link() (00021) still carries
-- only the original REVOKE ... FROM PUBLIC — so it remains EXECUTE-able by anon/authenticated.
--
-- This is DEFENSE IN DEPTH, not an open hole. propagate_email_link() is a TRIGGER function (RETURNS TRIGGER):
-- PostgREST does not expose trigger functions as RPCs, and a direct call outside a trigger context errors on
-- the unassigned NEW record before it could ever run its cross-tenant UPDATE. There is no attack path today.
-- But a matched pair of link triggers must be locked down identically — the asymmetry is exactly what a later
-- change (a refactor that makes the body reachable, or a new caller) would turn into a real gap — so lock it
-- to match, using 00022's correct pattern. No re-GRANT: like inherit_email_link, it is only ever invoked BY
-- its trigger, never called directly. Idempotent, and guarded so it applies cleanly even if 00021 was skipped.
SET search_path = public, extensions;

DO $$
BEGIN
  IF to_regprocedure('public.propagate_email_link()') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.propagate_email_link() FROM PUBLIC, anon, authenticated';
  END IF;
END $$;
