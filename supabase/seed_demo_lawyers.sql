-- E-CASE — seed_demo_lawyers.sql
--
-- Makes the §7 "Suggested Team" card real. The demo tenant ships with only ONE real lawyer
-- profile (Ahmed Al Mansouri / admin@ecase.ae). The names Fatima / Omar / Noura already exist
-- in the demo, but only as FREE-TEXT strings in time_entries.lawyer and expenses.paid_by — not
-- as profiles — so there is no one to recommend and no way to match a lawyer to a case type.
--
-- This seed turns those three into REAL lawyer profiles in the demo tenant, gives every lawyer
-- (incl. Ahmed) `specializations` + a firm `rating`, seeds a spread of case `outcome`s (so the
-- card's WIN RATE is a real computed number), and populates `case_teams` so "cases handled" is a
-- genuine COUNT — none of the team-card stats are hardcoded.
--
-- PREREQUISITES: run migrations 00009 (profiles.specializations) + 00011 (cases.outcome,
-- profiles.rating) FIRST. The demo admin (admin@ecase.ae) must already exist
-- (seed_demo / seed_demo_extra).
--
-- HOW IT PLACES THE PROFILES (no superuser needed): each auth.users row carries `tenant_id` in
-- raw_user_meta_data, and the existing handle_new_user trigger (00002) honors that — it creates
-- the profile DIRECTLY in the demo tenant (no orphan tenant, no NOT NULL violation). So we do
-- NOT disable triggers (the earlier session_replication_role approach needed a superuser GUC the
-- hosted `postgres` role lacks). Step 2's ON CONFLICT upsert then fills full_name_ar +
-- specializations and is also robust if a hardened trigger placed the row in another tenant
-- (it forces tenant_id back to the demo tenant).
--
-- Idempotent: fixed UUIDs + ON CONFLICT, so re-running is safe. Passwords = 'demo1234'
-- (email-confirmed) so you can log in AS these lawyers to demo a multi-user firm.
-- Apply in the Supabase SQL Editor AFTER the migrations.

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- crypt() / gen_salt() for the password hash

DO $$
DECLARE
  v_tenant UUID;
  v_fatima UUID := 'f0000000-0000-4000-a000-000000000001';
  v_omar   UUID := 'f0000000-0000-4000-a000-000000000002';
  v_noura  UUID := 'f0000000-0000-4000-a000-000000000003';
BEGIN
  SELECT tenant_id INTO v_tenant FROM public.profiles WHERE email = 'admin@ecase.ae' LIMIT 1;
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Demo admin (admin@ecase.ae) not found — run seed_demo first.';
  END IF;

  -- 1. auth.users (minimal, email-confirmed). raw_user_meta_data carries tenant_id + full_name +
  --    role so handle_new_user creates each profile in the demo tenant. The trailing empty-string
  --    token columns are the classic NOT NULL-with-default GoTrue columns; '' keeps this portable.
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  )
  VALUES
    ('00000000-0000-0000-0000-000000000000', v_fatima, 'authenticated', 'authenticated',
     'fatima@ecase.ae', crypt('demo1234', gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}',
     jsonb_build_object('tenant_id', v_tenant, 'full_name', 'Fatima Al Hashimi', 'role', 'lawyer'),
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', v_omar, 'authenticated', 'authenticated',
     'omar@ecase.ae', crypt('demo1234', gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}',
     jsonb_build_object('tenant_id', v_tenant, 'full_name', 'Omar Al Suwaidi', 'role', 'lawyer'),
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', v_noura, 'authenticated', 'authenticated',
     'noura@ecase.ae', crypt('demo1234', gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}',
     jsonb_build_object('tenant_id', v_tenant, 'full_name', 'Noura Al Kaabi', 'role', 'lawyer'),
     now(), now(), '', '', '', '')
  ON CONFLICT (id) DO NOTHING;

  -- 2. Ensure each profile is in the demo tenant with Arabic name + specializations (the trigger
  --    sets neither full_name_ar nor specializations). ON CONFLICT also forces tenant_id back to
  --    the demo tenant if a hardened trigger placed the row elsewhere.
  INSERT INTO public.profiles (id, tenant_id, email, full_name_en, full_name_ar, role, specializations, rating, is_active)
  VALUES
    (v_fatima, v_tenant, 'fatima@ecase.ae', 'Fatima Al Hashimi', 'فاطمة الهاشمي', 'lawyer',
     ARRAY['labor','commercial','civil'], 4.8, TRUE),
    (v_omar, v_tenant, 'omar@ecase.ae', 'Omar Al Suwaidi', 'عمر السويدي', 'lawyer',
     ARRAY['real_estate','execution'], 4.5, TRUE),
    (v_noura, v_tenant, 'noura@ecase.ae', 'Noura Al Kaabi', 'نورة الكعبي', 'lawyer',
     ARRAY['family','criminal','administrative'], 4.6, TRUE)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id       = EXCLUDED.tenant_id,
    full_name_en    = EXCLUDED.full_name_en,
    full_name_ar    = EXCLUDED.full_name_ar,
    specializations = EXCLUDED.specializations,
    rating          = EXCLUDED.rating,
    is_active       = TRUE;

  -- 3. Give the demo admin (Ahmed) specializations + a rating too (without clobbering existing).
  --    ...and actually make him an admin. This comment has called him "the demo admin" since it was
  --    written, but nothing ever SET the role: the account was created before register/page.tsx sent
  --    role='admin' for a firm creator, so handle_new_user fell through to its 'lawyer' default and the
  --    live row has said 'lawyer' ever since. profiles.role is read at
  --    src/app/api/admin/ai-enabled/route.ts:28 to gate the firm-wide AI kill switch, and mirrored into
  --    the toggle's visibility at ai/contract-review/page.tsx:319 — so on the one account anyone demos
  --    with, that control is invisible and the route would 403. The firm's creator is its admin
  --    (which is exactly what 00004 assigns server-side on the harden-signup branch); this makes the
  --    seeded account agree with that.
  --    Nothing else keys off the value: no query filters role='lawyer' (the 'lawyer' strings in src/ are
  --    case_teams.role, a different column, plus i18n labels).
  UPDATE public.profiles
    SET specializations = COALESCE(NULLIF(specializations, '{}'), ARRAY['real_estate','commercial']),
        rating          = COALESCE(rating, 4.9),
        role            = 'admin'
    WHERE email = 'admin@ecase.ae';

  -- 3b. Seed a deterministic spread of case outcomes across the tenant's cases so WIN RATE is a
  --     real computed number (won/(won+lost) over each lawyer's case_teams cases). Only fills
  --     cases still at the default 'pending', so re-running is stable.
  WITH ranked AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) AS rn
    FROM public.cases
    WHERE tenant_id = v_tenant
  )
  UPDATE public.cases c
    SET outcome = CASE (r.rn % 5)
                    WHEN 0 THEN 'won'
                    WHEN 1 THEN 'won'
                    WHEN 2 THEN 'lost'
                    WHEN 3 THEN 'settled'
                    ELSE 'pending'
                  END
  FROM ranked r
  WHERE c.id = r.id
    AND c.outcome = 'pending';

  -- 4. case_teams: assign each lawyer to existing demo cases whose case_type matches one of their
  --    specializations, so "cases handled" is a real count. One 'lead' per case (lowest user_id),
  --    the rest 'member'. NOT EXISTS keeps re-runs from duplicating (case_teams has no unique key).
  --    The lead is elected ONLY when the case has no lead yet (the NOT EXISTS ... role='lead' guard,
  --    evaluated against the pre-insert state): otherwise re-running after a lawyer gains a new
  --    specialization — where the only fresh candidate ranks rn=1 among the newly-added rows — would
  --    add a SECOND 'lead' to a case that already has one.
  INSERT INTO public.case_teams (case_id, user_id, role)
  SELECT m.case_id, m.user_id,
         CASE WHEN ROW_NUMBER() OVER (PARTITION BY m.case_id ORDER BY m.user_id) = 1
                   AND NOT EXISTS (
                     SELECT 1 FROM public.case_teams ct2
                     WHERE ct2.case_id = m.case_id AND ct2.role = 'lead'
                   )
              THEN 'lead' ELSE 'member' END
  FROM (
    SELECT c.id AS case_id, p.id AS user_id
    FROM public.cases c
    JOIN public.lookup_codes lc ON lc.id = c.case_type_id
    JOIN public.profiles p ON p.tenant_id = v_tenant AND lc.code = ANY(p.specializations)
    WHERE c.tenant_id = v_tenant
      AND NOT EXISTS (
        SELECT 1 FROM public.case_teams ct WHERE ct.case_id = c.id AND ct.user_id = p.id
      )
  ) m;
END $$;

-- ------------------------------------------------------------------------------------------
-- TEARDOWN (to undo this seed):
--   DELETE FROM public.case_teams WHERE user_id IN
--     ('f0000000-0000-4000-a000-000000000001','f0000000-0000-4000-a000-000000000002','f0000000-0000-4000-a000-000000000003');
--   DELETE FROM public.profiles  WHERE id IN ( ...same three... );
--   DELETE FROM auth.users       WHERE id IN ( ...same three... );
--
-- DASHBOARD FALLBACK (only if your GoTrue version rejects the auth.users INSERT): create the
-- three users in Authentication -> Users -> Add user (emails above, password demo1234,
-- auto-confirm), then re-run ONLY steps 2-4 with the UUIDs replaced by
--   (SELECT id FROM auth.users WHERE email = 'fatima@ecase.ae')  -- etc.
-- ------------------------------------------------------------------------------------------
