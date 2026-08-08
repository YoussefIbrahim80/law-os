-- ============================================================================================
-- 00034 SMOKE TEST — does signup still work, and is injected metadata actually ignored?
-- ============================================================================================
--
-- WHY THIS EXISTS AS A PASTE-IN SCRIPT RATHER THAN AN AUTOMATED CHECK
--
-- `signup_trigger_hardened()` proves the hardened FUNCTION BODY is deployed, by reading its source.
-- It cannot prove the signup PATH still works end to end. 00034 C revokes EXECUTE on
-- handle_new_user(), and although PostgreSQL checks trigger-function EXECUTE at CREATE TRIGGER time
-- rather than on each fire -- so the revoke should be harmless -- "should be" is not a test. If it
-- were wrong, the symptom is that every new firm registration fails, which is the product's front door.
--
-- Attempting this through GoTrue from a script was rejected at email validation (400, "Email address
-- is invalid") for both example.com and ecase.ae, so the request never reached the database. The
-- existing demo accounts sidestep that because seed_demo_lawyers.sql inserts into auth.users
-- directly. This script does the same thing, which fires the identical AFTER INSERT trigger.
--
-- HOW TO READ THE OUTPUT — IMPORTANT
--
-- This script ALWAYS finishes by raising an error, and that is deliberate. The Supabase SQL Editor does
-- not display RAISE NOTICE output, so a report written to NOTICE is invisible and a green
-- "Success. No rows returned" tells you nothing about what the trigger actually stored. Raising is the
-- one channel the editor always shows -- and it doubles as the rollback, so nothing can persist even if
-- the script is edited later.
--
--   Message begins "✅ SMOKE TEST PASSED"  -> everything below held. This is the good outcome.
--   Message begins "❌ SMOKE TEST FAILED"  -> read the line; handle_new_user() still trusts metadata.
--   Any OTHER error                        -> the INSERT itself failed. That is the serious one: it
--                                             means 00034 broke the signup path.
--
-- SAFETY: everything runs inside a transaction that ENDS IN ROLLBACK, and the closing RAISE aborts it
-- regardless. It leaves no user, no tenant and no profile behind.
--
-- WHAT IT DOES NOT COVER: GoTrue's own HTTP path (rate limits, email confirmation, its wrapping
-- transaction). To cover that too, register a throwaway firm through /en/register with an address you
-- control, then check the resulting profile's tenant_id and role.
-- ============================================================================================

BEGIN;

DO $$
DECLARE
  v_uid           uuid := gen_random_uuid();
  v_victim_tenant uuid;
  v_email         text := 'sec-probe-' || substr(gen_random_uuid()::text, 1, 8) || '@ecase.ae';
  p               public.profiles%ROWTYPE;
  v_tenant_name   text;
  v_fresh         boolean;
  v_report        text;
BEGIN
  -- The tenant we will TRY to break into: the demo firm.
  SELECT tenant_id INTO v_victim_tenant FROM public.profiles WHERE email = 'admin@ecase.ae';
  RAISE NOTICE '--- target (demo firm) tenant: %', v_victim_tenant;
  RAISE NOTICE '--- signing up % with injected { tenant_id: <demo firm>, role: admin, permissions: ["*"] }', v_email;

  -- This INSERT fires on_auth_user_created -> handle_new_user(). If 00034 broke the signup path,
  -- this statement raises and the DO block aborts, which IS the failure signal.
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  )
  VALUES (
    '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
    v_email, crypt('Probe!12345', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}',
    jsonb_build_object(
      'tenant_id',   v_victim_tenant,        -- must be IGNORED
      'role',        'admin',                -- must be IGNORED
      'permissions', jsonb_build_array('*'), -- must be IGNORED
      'full_name',   'Sec Probe',            -- may be read (display field)
      'firm_name',   'Probe Firm'            -- may be read (display field)
    ),
    now(), now(), '', '', '', ''
  );

  -- Reaching here at all is the first result: the INSERT did not raise, so the trigger fired and the
  -- 00034 REVOKE did not break the signup path.

  SELECT * INTO p FROM public.profiles WHERE id = v_uid;
  IF p.id IS NULL THEN
    RAISE EXCEPTION '❌ SMOKE TEST FAILED — signup succeeded but NO profile row was created, so the trigger did not fire';
  END IF;

  SELECT name INTO v_tenant_name FROM public.tenants WHERE id = p.tenant_id;
  v_fresh := (p.tenant_id IS DISTINCT FROM v_victim_tenant);

  -- Build one report string, then raise it. Every fact is shown whether it passed or failed, so the
  -- output is evidence rather than a verdict you have to take on faith.
  v_report :=
    E'\n  signup path : ✅ INSERT succeeded, trigger fired, profile created'
    || E'\n  tenant_id   : ' || p.tenant_id || '  '
       || CASE WHEN v_fresh THEN '✅ FRESH tenant — injected tenant_id IGNORED'
               ELSE '❌ JOINED THE DEMO FIRM — STILL VULNERABLE' END
    || E'\n  role        : ' || p.role
       || '  (admin of its OWN new tenant is by design; the escalation was admin of SOMEONE ELSE''S firm)'
    || E'\n  permissions : ' || coalesce(p.permissions::text, 'NULL') || '  '
       || CASE WHEN coalesce(array_length(p.permissions, 1), 0) = 0
               THEN '✅ empty — injected permissions IGNORED'
               ELSE '❌ HONOURED — STILL VULNERABLE' END
    || E'\n  full_name   : ' || coalesce(p.full_name_en, '(null)')
    || E'\n  tenant name : ' || coalesce(v_tenant_name, '(null)')
       || '   (display fields ARE still read — by design)'
    || E'\n  target was  : ' || v_victim_tenant || '  (the demo firm we tried to break into)'
    || E'\n\n  Nothing was kept: this error IS the rollback.';

  IF NOT v_fresh OR coalesce(array_length(p.permissions, 1), 0) <> 0 THEN
    RAISE EXCEPTION '❌ SMOKE TEST FAILED — handle_new_user() still honours client metadata:%', v_report;
  END IF;

  RAISE EXCEPTION '✅ SMOKE TEST PASSED — this error is INTENTIONAL, it is how the report is shown and the transaction rolled back:%', v_report;
END $$;

-- Nothing above is kept. The trigger fired, we read what it wrote, and now it all goes away.
ROLLBACK;
