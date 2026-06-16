-- E-CASE — Demo data seed for the §F migration.
-- Run this in the Supabase SQL Editor AFTER applying 00002_internship_features.sql,
-- and AFTER the demo auth user admin@ecase.ae exists (with a profiles row).
--
-- Idempotent: it resolves the demo tenant from the admin@ecase.ae profile and
-- skips entirely if that tenant already has cases, so re-running is safe.

DO $$
DECLARE
  v_user   UUID;
  v_tenant UUID;

  -- lookup ids (system lookups have tenant_id IS NULL)
  ct_real_estate UUID;
  ct_labor       UUID;
  ct_commercial  UUID;
  ct_civil       UUID;
  court_civil_first    UUID;
  court_labor          UUID;
  court_commercial     UUID;
  court_real_estate    UUID;
  court_civil_appeal   UUID;

  -- client ids
  cl_rashid UUID;
  cl_sarah  UUID;
  cl_deyaar UUID;
  cl_dubai  UUID;
  cl_alnoor UUID;

  -- case ids
  c1 UUID; c2 UUID; c3 UUID; c4 UUID; c5 UUID;

  -- invoice ids
  i1 UUID; i2 UUID; i3 UUID; i4 UUID;
BEGIN
  SELECT id, tenant_id INTO v_user, v_tenant
  FROM public.profiles WHERE email = 'admin@ecase.ae' LIMIT 1;

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Demo user admin@ecase.ae has no profile/tenant. Create + confirm the auth user first.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.cases WHERE tenant_id = v_tenant) THEN
    RAISE NOTICE 'Demo data already present for this tenant — skipping.';
    RETURN;
  END IF;

  -- Resolve lookup ids by exact name_en (verified to match the app labels).
  SELECT id INTO ct_real_estate FROM public.lookup_codes WHERE category='case_type' AND name_en='Real Estate' AND tenant_id IS NULL;
  SELECT id INTO ct_labor       FROM public.lookup_codes WHERE category='case_type' AND name_en='Labor' AND tenant_id IS NULL;
  SELECT id INTO ct_commercial  FROM public.lookup_codes WHERE category='case_type' AND name_en='Commercial' AND tenant_id IS NULL;
  SELECT id INTO ct_civil       FROM public.lookup_codes WHERE category='case_type' AND name_en='Civil' AND tenant_id IS NULL;

  SELECT id INTO court_civil_first  FROM public.lookup_codes WHERE category='court' AND name_en='Civil Court of First Instance' AND tenant_id IS NULL;
  SELECT id INTO court_labor        FROM public.lookup_codes WHERE category='court' AND name_en='Labor Court' AND tenant_id IS NULL;
  SELECT id INTO court_commercial   FROM public.lookup_codes WHERE category='court' AND name_en='Commercial Court' AND tenant_id IS NULL;
  SELECT id INTO court_real_estate  FROM public.lookup_codes WHERE category='court' AND name_en='Real Estate Court' AND tenant_id IS NULL;
  SELECT id INTO court_civil_appeal FROM public.lookup_codes WHERE category='court' AND name_en='Civil Court of Appeal' AND tenant_id IS NULL;

  -- ---------- Clients (incl. Arabic names) ----------
  INSERT INTO public.clients (tenant_id, name_en, name_ar, contact_person, phone, email, address, portal_access)
    VALUES (v_tenant, 'Mohammed Al Rashid', 'محمد الراشد', 'Mohammed', '+971 50 123 4567', 'm.rashid@email.com', 'Dubai Marina, Dubai', TRUE)
    RETURNING id INTO cl_rashid;
  INSERT INTO public.clients (tenant_id, name_en, name_ar, contact_person, phone, email, address, portal_access)
    VALUES (v_tenant, 'Sarah Holdings LLC', 'سارة القابضة', 'Sarah Ahmed', '+971 4 567 8900', 'legal@sarah.ae', 'DIFC, Dubai', TRUE)
    RETURNING id INTO cl_sarah;
  INSERT INTO public.clients (tenant_id, name_en, name_ar, contact_person, phone, email, address, portal_access)
    VALUES (v_tenant, 'Deyaar Development', 'ديار للتطوير', 'Khalid Omar', '+971 4 321 9876', 'legal@deyaar.ae', 'Business Bay, Dubai', FALSE)
    RETURNING id INTO cl_deyaar;
  INSERT INTO public.clients (tenant_id, name_en, name_ar, contact_person, phone, email, address, portal_access)
    VALUES (v_tenant, 'Dubai Trade Co.', 'دبي للتجارة', 'Ali Hassan', '+971 4 111 2233', 'info@dubaitrade.ae', 'Jebel Ali, Dubai', FALSE)
    RETURNING id INTO cl_dubai;
  INSERT INTO public.clients (tenant_id, name_en, name_ar, contact_person, phone, email, address, portal_access)
    VALUES (v_tenant, 'Al Noor Insurance', 'النور للتأمين', 'Fatima Noor', '+971 2 445 6677', 'claims@alnoor.ae', 'Corniche, Abu Dhabi', TRUE)
    RETURNING id INTO cl_alnoor;

  -- ---------- Cases ----------
  INSERT INTO public.cases (tenant_id, file_number, subject, case_type_id, court_id, status, filing_date, created_by)
    VALUES (v_tenant, '2024/001', 'Property Dispute - Al Barsha Villa', ct_real_estate, court_civil_first, 'open', '2024-01-15', v_user)
    RETURNING id INTO c1;
  INSERT INTO public.cases (tenant_id, file_number, subject, case_type_id, court_id, status, filing_date, created_by)
    VALUES (v_tenant, '2024/002', 'Employment Contract Termination', ct_labor, court_labor, 'in_progress', '2024-02-20', v_user)
    RETURNING id INTO c2;
  INSERT INTO public.cases (tenant_id, file_number, subject, case_type_id, court_id, status, filing_date, created_by)
    VALUES (v_tenant, '2024/003', 'Commercial Fraud Claim', ct_commercial, court_commercial, 'pending_hearing', '2024-03-10', v_user)
    RETURNING id INTO c3;
  INSERT INTO public.cases (tenant_id, file_number, subject, case_type_id, court_id, status, filing_date, created_by)
    VALUES (v_tenant, '2024/004', 'Tenancy Eviction - Deyaar Building 5', ct_real_estate, court_real_estate, 'pending_judgment', '2024-03-25', v_user)
    RETURNING id INTO c4;
  INSERT INTO public.cases (tenant_id, file_number, subject, case_type_id, court_id, status, filing_date, created_by)
    VALUES (v_tenant, '2024/005', 'Insurance Claim Dispute', ct_civil, court_civil_appeal, 'appealed', '2024-04-05', v_user)
    RETURNING id INTO c5;

  -- ---------- Case <-> Client links (many-to-many) ----------
  INSERT INTO public.case_parties (case_id, party_type, party_id, capacity) VALUES
    (c1, 'client', cl_rashid, 'plaintiff'),
    (c2, 'client', cl_sarah,  'plaintiff'),
    (c3, 'client', cl_dubai,  'plaintiff'),
    (c4, 'client', cl_deyaar, 'plaintiff'),
    (c5, 'client', cl_alnoor, 'defendant');

  -- ---------- Case notes ----------
  INSERT INTO public.case_notes (tenant_id, case_id, text, author_id) VALUES
    (v_tenant, c1, 'Initial consultation completed. Client provided property documents.', v_user),
    (v_tenant, c3, 'Court hearing scheduled for next week.', v_user);

  -- ---------- Invoices + payments ----------
  INSERT INTO public.invoices (tenant_id, case_id, invoice_number, amount, status, due_date, paid_date)
    VALUES (v_tenant, c1, 'INV-2024-001', 50000, 'paid', '2024-02-15', '2024-02-10') RETURNING id INTO i1;
  INSERT INTO public.invoices (tenant_id, case_id, invoice_number, amount, status, due_date)
    VALUES (v_tenant, c2, 'INV-2024-002', 25000, 'sent', '2024-07-01') RETURNING id INTO i2;
  INSERT INTO public.invoices (tenant_id, case_id, invoice_number, amount, status, due_date)
    VALUES (v_tenant, c3, 'INV-2024-003', 75000, 'overdue', '2024-05-01') RETURNING id INTO i3;
  INSERT INTO public.invoices (tenant_id, case_id, invoice_number, amount, status, due_date, paid_date)
    VALUES (v_tenant, c4, 'INV-2024-004', 100000, 'paid', '2024-04-15', '2024-04-14') RETURNING id INTO i4;

  INSERT INTO public.payments (tenant_id, invoice_id, amount, payment_method, payment_date) VALUES
    (v_tenant, i1, 50000, 'Bank Transfer', '2024-02-10'),
    (v_tenant, i3, 25000, 'Cheque', '2024-04-15'),
    (v_tenant, i4, 100000, 'Bank Transfer', '2024-04-14');

  -- ---------- Time entries (lawyer is free-text by design) ----------
  INSERT INTO public.time_entries (tenant_id, case_id, entry_date, description, duration, rate, billable, lawyer, created_by) VALUES
    (v_tenant, c1, '2024-06-18', 'Drafted defense memorandum', 3.5, 500, TRUE, 'Ahmed Al Mansouri', v_user),
    (v_tenant, c3, '2024-06-18', 'Court hearing attendance', 4.0, 750, TRUE, 'Ahmed Al Mansouri', v_user),
    (v_tenant, c2, '2024-06-17', 'Client consultation call', 1.5, 500, TRUE, 'Fatima Al Hashimi', v_user),
    (v_tenant, c5, '2024-06-17', 'Legal research - precedent analysis', 2.0, 400, TRUE, 'Fatima Al Hashimi', v_user),
    (v_tenant, c4, '2024-06-16', 'Expert witness meeting preparation', 1.0, 500, TRUE, 'Omar Al Suwaidi', v_user),
    (v_tenant, c1, '2024-06-15', 'Internal case strategy meeting', 1.5, 500, FALSE, 'Ahmed Al Mansouri', v_user);

  -- ---------- Expenses (paid_by free-text; mapped to the real cases) ----------
  INSERT INTO public.expenses (tenant_id, case_id, description, category, amount, expense_date, paid_by, reimbursable, reimbursed, receipt_status, created_by) VALUES
    (v_tenant, c1, 'رسوم استئناف حكم ابتدائي', 'Court Filing Fees', 1875, '2024-06-14', 'أحمد المنصوري', TRUE, FALSE, 'attached', v_user),
    (v_tenant, c4, 'أتعاب خبير هندسي', 'Expert Fees', 15000, '2024-06-17', 'عمر السويدي', TRUE, FALSE, 'attached', v_user),
    (v_tenant, c3, 'ترجمة عقد إلى الإنجليزية (12 صفحة)', 'Translation', 960, '2024-06-17', 'فاطمة الهاشمي', TRUE, FALSE, 'attached', v_user),
    (v_tenant, c1, 'سفر إلى أبوظبي - حضور جلسة', 'Travel', 450, '2024-06-16', 'أحمد المنصوري', TRUE, TRUE, 'attached', v_user),
    (v_tenant, c5, 'توثيق توكيل رسمي', 'Notarization', 300, '2024-06-16', 'نورة الكعبي', FALSE, FALSE, 'attached', v_user),
    (v_tenant, c3, 'أتعاب خبير محاسبي', 'Expert Fees', 8000, '2024-06-14', 'فاطمة الهاشمي', TRUE, FALSE, 'attached', v_user);

  -- ---------- Documents (so §2 e-signatures has something to sign) ----------
  INSERT INTO public.documents (tenant_id, case_id, name, file_type, storage_path, size_bytes, uploaded_by) VALUES
    (v_tenant, c1, 'Property Sale Agreement.pdf', 'pdf', 'demo/property-sale-agreement.pdf', 248000, v_user),
    (v_tenant, c2, 'Employment Contract.pdf', 'pdf', 'demo/employment-contract.pdf', 132000, v_user),
    (v_tenant, c3, 'Settlement Proposal.docx', 'docx', 'demo/settlement-proposal.docx', 64000, v_user);

  RAISE NOTICE 'Demo data seeded under tenant %.', v_tenant;
END $$;
