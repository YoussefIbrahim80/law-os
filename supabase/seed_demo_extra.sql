-- E-CASE — extra demo data for the §F follow-up.
-- Adds opponents, buildings, units (so the New Case dropdowns aren't empty) and
-- gives the demo user a real display name (it was showing the login email).
--
-- Run AFTER 00003_tenant_stamp_remaining.sql. Idempotent: resolves the demo
-- tenant from the admin@ecase.ae profile and skips inserts that already exist.

DO $$
DECLARE
  v_user   UUID;
  v_tenant UUID;
  b1 UUID; b2 UUID;
BEGIN
  SELECT id, tenant_id INTO v_user, v_tenant
  FROM public.profiles WHERE email = 'admin@ecase.ae' LIMIT 1;

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Demo user admin@ecase.ae has no profile/tenant.';
  END IF;

  -- Give the demo user a real name (was defaulting to the email).
  UPDATE public.profiles
    SET full_name_en = 'Ahmed Al Mansouri', full_name_ar = 'أحمد المنصوري'
    WHERE id = v_user AND (full_name_en IS NULL OR full_name_en = '' OR full_name_en LIKE '%@%');

  -- Opponents.
  IF NOT EXISTS (SELECT 1 FROM public.opponents WHERE tenant_id = v_tenant) THEN
    INSERT INTO public.opponents (tenant_id, name_en, name_ar, lawyer_name) VALUES
      (v_tenant, 'Emirates Trading LLC', 'الإمارات للتجارة', 'Khalid Bin Saeed'),
      (v_tenant, 'National Properties Co.', 'الوطنية للعقارات', 'Mariam Al Zaabi'),
      (v_tenant, 'Gulf Construction Group', 'مجموعة الخليج للإنشاءات', 'Yousef Al Ali');
  END IF;

  -- Buildings + units.
  IF NOT EXISTS (SELECT 1 FROM public.buildings WHERE tenant_id = v_tenant) THEN
    INSERT INTO public.buildings (tenant_id, name, building_no, emirate, address)
      VALUES (v_tenant, 'Al Barsha Tower', 'B-101', 'Dubai', 'Al Barsha 1, Dubai')
      RETURNING id INTO b1;
    INSERT INTO public.buildings (tenant_id, name, building_no, emirate, address)
      VALUES (v_tenant, 'Marina Heights', 'B-202', 'Dubai', 'Dubai Marina, Dubai')
      RETURNING id INTO b2;

    INSERT INTO public.units (tenant_id, building_id, unit_no, unit_type, status) VALUES
      (v_tenant, b1, '101', 'residential', 'occupied'),
      (v_tenant, b1, '102', 'residential', 'vacant'),
      (v_tenant, b2, '201', 'commercial', 'occupied'),
      (v_tenant, b2, '202', 'commercial', 'vacant');
  END IF;

  RAISE NOTICE 'Extra demo data ensured for tenant %.', v_tenant;
END $$;
