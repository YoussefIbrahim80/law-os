-- E-CASE — 00028: a user could grant themselves `role = 'admin'` (and rewrite their own tenant_id).
--
-- SECURITY FIX. Found by the security review of the §5 branch. The SQL at fault is 00001's, unchanged since
-- the first migration, so this is a cross-cutting fix rather than §5 work — it ships here because this is the
-- branch whose migrations are being applied, and the hole is live.
--
-- THE MECHANISM, in two halves that only bite together:
--
--   1. THE POLICY. 00001:422 is
--          CREATE POLICY "Users can update own profile" ON profiles
--            FOR UPDATE USING (id = auth.uid());
--      with no WITH CHECK. Postgres then reuses the USING expression as the check on the NEW row, and that
--      expression constrains only `id` — never `role`, `permissions` or `tenant_id`. The policy answers
--      "WHICH ROW may I write?" and was mistaken for an answer to "WHAT may I write into it?".
--
--   2. THE GRANT. No migration in 00001-00027 issues a single GRANT or REVOKE naming `profiles`; every
--      REVOKE in the tree is ON FUNCTION. So the table still runs on Supabase's bootstrap
--      ALTER DEFAULT PRIVILEGES, which grants ALL — including UPDATE — directly to `authenticated`. The
--      repo already acknowledges this state for its other un-granted tables (00018:61-63, 00025:52-54).
--
-- So any logged-in user, from the browser console with the public anon key:
--     await supabase.from('profiles').update({ role: 'admin' }).eq('id', user.id)
-- passes the id-only check and lands. `role` is read server-side at
-- src/app/api/admin/ai-enabled/route.ts:28 to gate the firm-wide AI kill switch, a SERVICE-ROLE write.
-- Setting `tenant_id` to another firm's uuid is the same one-liner, and since get_user_tenant_id() is
-- literally `SELECT tenant_id FROM profiles WHERE id = auth.uid()` (00001:408), every tenant-isolation
-- policy in the schema would then evaluate against the victim firm. That half additionally needs the
-- victim's tenants.id, which nothing in this app exposes cross-tenant — it is the reason this is a serious
-- latent hole rather than a one-step takeover.
--
-- ⚠️ WHY THIS IS NOT ALREADY FIXED BY 00004. The harden-signup branch's 00004 rewrites handle_new_user() so
-- signup stops trusting client metadata. That trigger is AFTER INSERT ON auth.users — it fires once, at
-- signup, on another table, and cannot observe a later UPDATE public.profiles. 00004 pins the INITIAL values;
-- nothing re-pins them. Merging 00004 alone would close the signup path and leave this one open, at which
-- point it becomes the ONLY self-escalation route — which is exactly the kind of "fixed it, we think"
-- outcome the 00022 REVOKE-FROM-PUBLIC no-op already cost this project once.
--
-- THE FIX is both halves, because either alone is insufficient:
--   A. Give the policy an explicit WITH CHECK, so the intent is stated rather than inherited.
--   B. Take away the ability to write the privilege-bearing columns AT ALL. A WITH CHECK on `id` still
--      permits a role self-write — the column-level grant is what actually closes it.
--
-- SAFE TO APPLY: the app never writes to `profiles`. Every access in src/ is a .select()
-- (queries.ts:136/245/584, sidebar.tsx:500, ai-enabled/route.ts:28, contract-review/page.tsx:314,
-- time-tracking/page.tsx:156). `specializations` and `rating` are written only by seed_demo_lawyers.sql,
-- which runs as the owner in the SQL Editor.
--
-- `service_role` is deliberately NOT named in the REVOKE, so the durable workers and any future server-side
-- admin route keep full access. `set_updated_at` (00001:493) keeps working: column privileges are checked
-- against the columns named in the STATEMENT, not against columns a trigger assigns to NEW.
--
-- Idempotent. Apply in the Supabase SQL Editor AFTER 00027.

SET search_path = public, extensions;

-- ============================================
-- A. State the check on the NEW row instead of inheriting an id-only one.
-- ============================================
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- ============================================
-- B. Column-level UPDATE. This is the half that actually closes the escalation.
--    🔴 anon and authenticated are named EXPLICITLY. `REVOKE … FROM PUBLIC` alone is a no-op on hosted
--    Supabase — the roles hold the grant directly, proven live in 00022.
-- ============================================
REVOKE UPDATE ON public.profiles FROM PUBLIC, anon, authenticated;

-- The three columns that are a person's own display identity. Everything else on this table is either
-- firm-maintained or a security boundary:
--   role, permissions  — authorization
--   tenant_id          — THE tenant boundary (get_user_tenant_id reads it)
--   rating             — "a firm-maintained judgement" (00011:8-9), and it ranks lawyers in §7 matching
--   specializations    — drives §7 team matching, so self-editing is self-promotion; firm-set by seed today
--   is_active, email   — account state, not self-service
-- Widen this list deliberately if a profile-edit screen ever needs more; do not widen it by default.
GRANT UPDATE (full_name_en, full_name_ar, avatar_url) ON public.profiles TO authenticated;

-- ============================================
-- C. Make a partial application VISIBLE.
--    A grant is precisely the kind of change that can silently not take (00022's whole lesson), and a
--    head-count of columns cannot see it. This answers "is the lockdown actually in force?" for
--    /api/health, the same way onboarding_migrations_ok() does for §5's behavioural half.
--    SECURITY DEFINER + pinned search_path, service-role only, returns a bare boolean.
-- ============================================
CREATE OR REPLACE FUNCTION public.profiles_update_locked_down()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_table_update BOOLEAN;
  v_role_col     BOOLEAN;
  v_tenant_col   BOOLEAN;
  v_name_col     BOOLEAN;
  v_with_check   BOOLEAN;
BEGIN
  -- Whole-table UPDATE must be gone for BOTH user-facing roles...
  SELECT bool_or(has_table_privilege(r, 'public.profiles', 'UPDATE'))
    INTO v_table_update
    FROM unnest(ARRAY['anon', 'authenticated']) AS r;

  -- ...the privilege-bearing columns specifically unwritable...
  SELECT has_column_privilege('authenticated', 'public.profiles', 'role', 'UPDATE')
    INTO v_role_col;
  SELECT has_column_privilege('authenticated', 'public.profiles', 'tenant_id', 'UPDATE')
    INTO v_tenant_col;

  -- ...and the identity columns still writable, so a too-broad REVOKE is caught as well as a missing one.
  SELECT has_column_privilege('authenticated', 'public.profiles', 'full_name_en', 'UPDATE')
    INTO v_name_col;

  -- The policy half: an explicit WITH CHECK, not an inherited one.
  SELECT EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'profiles'
      AND p.polcmd = 'w'                -- UPDATE
      AND p.polwithcheck IS NOT NULL
  ) INTO v_with_check;

  RETURN (v_table_update IS NOT TRUE)
     AND (v_role_col IS NOT TRUE)
     AND (v_tenant_col IS NOT TRUE)
     AND v_name_col
     AND v_with_check;
END;
$$;
REVOKE ALL ON FUNCTION public.profiles_update_locked_down() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.profiles_update_locked_down() TO service_role;
