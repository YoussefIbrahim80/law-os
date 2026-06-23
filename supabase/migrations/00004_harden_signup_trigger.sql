-- E-CASE — 00004: harden the signup trigger (security follow-up to 00002 §0).
--
-- THE CATALYST: handle_new_user() trusted client-supplied raw_user_meta_data for
-- tenant_id, role AND permissions. raw_user_meta_data is fully controllable by the
-- client (anyone can call supabase.auth.signUp() directly), so signup metadata was
-- being treated as an authorization source. The register page even sends
-- role: "admin" from the browser, which the trigger honoured.
--
-- THE RISK: the server trusting client-supplied authorization fields.
--   1. A forged metadata tenant_id attaches the new profile to ANOTHER firm's tenant
--      (mitigated today only because tenant UUIDs are unguessable).
--   2. Forged role / permissions self-grant privileges.
-- Authorization must be decided server-side, never accepted from the client.
--
-- THE RESOLUTION: the database is now authoritative.
--   - Always create a FRESH tenant for a self-service signup; never honour a client
--     tenant_id (this closes the cross-tenant attach vector entirely).
--   - Assign role/permissions server-side, ignoring client metadata. The creator of
--     a brand-new firm is its admin (harmless: that tenant is empty and their own).
--   - Only self-descriptive fields (full_name, firm_name) are still read from metadata.
-- Joining an EXISTING firm must go through a future server-validated invite flow,
-- NOT signup metadata.
--
-- Idempotent: CREATE OR REPLACE replaces the 00002 definition. The
-- on_auth_user_created trigger (from 00001) already points at this function, so no
-- trigger changes are needed. Apply in the Supabase SQL Editor.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_tenant_id uuid;
BEGIN
  -- Always provision a fresh tenant. Ignore any client-supplied tenant_id so a
  -- signup can never attach itself to an existing firm. firm_name is self-descriptive.
  INSERT INTO public.tenants (name)
  VALUES (COALESCE(NULLIF(NEW.raw_user_meta_data->>'firm_name', ''), 'Demo Firm'))
  RETURNING id INTO new_tenant_id;

  -- Role and permissions are decided HERE, not by the client. The first user of a
  -- new firm is its admin; permissions start empty.
  INSERT INTO public.profiles (id, tenant_id, email, full_name_en, role, permissions)
  VALUES (
    NEW.id,
    new_tenant_id,
    NEW.email,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), NEW.email),
    'admin',
    '{}'
  );
  RETURN NEW;
END;
$$;
