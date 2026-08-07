-- E-CASE — Internship feature migration (§F: move the app onto Supabase)
-- Applies on top of 00001_initial_schema.sql.
-- Safe to re-run: uses IF NOT EXISTS / DROP ... IF EXISTS throughout.
--
-- Apply this in the Supabase SQL Editor BEFORE running supabase/seed_demo.sql.

-- ============================================================
-- 0. Fix the broken signup trigger (confirmed live, 12 Jun)
--    Two bugs: (a) SECURITY DEFINER with no search_path so unqualified
--    table refs don't resolve; (b) it set profiles.tenant_id to a random
--    uuid with no matching tenants row (FK violation). Both fixed here.
--
--    ⚠️ THE AUTHORITATIVE DEFINITION OF THIS FUNCTION IS 00034, NOT THIS FILE.
--    The body below used to read tenant_id, role and permissions out of
--    NEW.raw_user_meta_data -- which is whatever an anonymous caller passed to
--    supabase.auth.signUp() -- and 00034 removes those three reads. The full
--    write-up of the vulnerability, the exploit and every design decision lives
--    in that file's header; it is not repeated here.
--
--    So why does the hardened body appear THREE times -- here, in 00001, and in
--    00034? Because a fix that lives only in the later file is not a fix, it is
--    a race with whoever still has an earlier one open in a SQL Editor tab.
--    Two things go wrong if an earlier copy stays vulnerable: a FRESH database
--    installs the exploitable body on its way past that file and carries it
--    until 00034 runs, and a re-run of that file alone on an already-hardened
--    database silently REVERTS 00034 while every existence check stays green.
--    That is the one-object-two-owners trap this branch was bitten by four
--    times across 00031-00033. All three copies are kept byte-identical on
--    purpose; 00034 D's probe reads the DEPLOYED source, so /api/health can
--    tell which of them is actually installed.
--
--    EDITING THIS FILE DOES NOT REACH THE LIVE DATABASE. 00001-00033 are all
--    applied; only a NEW migration changes a running database. 00034 is what
--    the live database needs, and it must be applied.
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  new_tenant_id uuid;
BEGIN
  -- Unconditionally mint the firm. Nothing the caller sends can aim this row at an existing tenant, which
  -- closes the cross-tenant attach outright instead of resting it on a firm's uuid staying unguessable --
  -- and an ordinary member of a firm already knows their own firm's uuid.
  --
  -- firm_name is self-descriptive prose, so it is still read. It is clamped because tenants.name is an
  -- unbounded TEXT column written at this point by a caller who has not authenticated to anything.
  INSERT INTO public.tenants (name)
  VALUES (left(COALESCE(NULLIF(NEW.raw_user_meta_data->>'firm_name', ''), 'Demo Firm'), 200))
  RETURNING id INTO new_tenant_id;

  -- Role and permissions are decided HERE. The creator of a brand-new firm is that firm's admin, and that
  -- is a grant over an empty tenant whose only member is the grantee -- not an escalation. The escalation
  -- was only ever "admin of someone else's firm", and the fresh tenant above made it unreachable. Forcing
  -- 'lawyer' instead, which an earlier plan called for, would leave every newly created firm with nobody
  -- able to administer it. permissions starts empty and is firm-maintained from then on.
  --
  -- full_name is clamped for the same reason firm_name is: unbounded TEXT, unauthenticated writer.
  INSERT INTO public.profiles (id, tenant_id, email, full_name_en, role, permissions)
  VALUES (
    NEW.id,
    new_tenant_id,
    NEW.email,
    left(COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), NEW.email), 200),
    'admin',
    '{}'
  );
  RETURN NEW;
END;
$$;
-- (The on_auth_user_created trigger from 00001 already points at this function.
--  00034 B re-attaches it only if it has gone missing, and 00034 C revokes
--  EXECUTE on it from anon and authenticated -- neither belongs here, because
--  this file must stay re-runnable on a database that has never seen 00034.)

-- ============================================================
-- 1. Generic BEFORE INSERT trigger: stamp tenant_id from the
--    logged-in user so the client never has to send it.
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_tenant_id()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.tenant_id IS NULL THEN
    NEW.tenant_id := public.get_user_tenant_id();
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================
-- 2. Reconcile EXISTING tables with what the app renders.
-- ============================================================
-- cases: tags (classification §7), custom_values (§4), tenant/owner defaults.
ALTER TABLE cases ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';
ALTER TABLE cases ADD COLUMN IF NOT EXISTS custom_values JSONB DEFAULT '{}';
ALTER TABLE cases ALTER COLUMN created_by SET DEFAULT auth.uid();

-- clients: portal_access flag the UI already exposes (the schema only had a
-- portal_user_id FK, which can't represent the simple on/off toggle), + custom_values (§4).
ALTER TABLE clients ADD COLUMN IF NOT EXISTS portal_access BOOLEAN DEFAULT FALSE;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS custom_values JSONB DEFAULT '{}';

-- tasks: the page's Task shape (priority + nested arrays) + custom_values,
--        and owner defaults so inserts can omit them (mapping happens in §10).
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS priority TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS comments JSONB DEFAULT '[]';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS subtasks JSONB DEFAULT '[]';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS time_logs JSONB DEFAULT '[]';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS custom_values JSONB DEFAULT '{}';
ALTER TABLE tasks ALTER COLUMN created_by SET DEFAULT auth.uid();
ALTER TABLE tasks ALTER COLUMN assignee_id SET DEFAULT auth.uid();

-- ============================================================
-- 3. New domain + feature tables.
--    Normalized domain entities get real FKs; schemaless AI payloads
--    and custom-field values live in JSONB (no EAV).
-- ============================================================

-- Finance: expenses (paid_by/lawyer are free-text names by design; a FK to
-- profiles is a documented future step). case_id is a real FK.
CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID REFERENCES cases(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  category TEXT,
  amount NUMERIC(15,2) NOT NULL DEFAULT 0,
  expense_date DATE,
  paid_by TEXT,
  reimbursable BOOLEAN DEFAULT FALSE,
  reimbursed BOOLEAN DEFAULT FALSE,
  receipt_status TEXT DEFAULT 'pending',
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_expenses_tenant ON expenses(tenant_id);
CREATE INDEX IF NOT EXISTS idx_expenses_case ON expenses(case_id);

CREATE TABLE IF NOT EXISTS time_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID REFERENCES cases(id) ON DELETE SET NULL,
  entry_date DATE,
  description TEXT,
  duration NUMERIC(6,2) NOT NULL DEFAULT 0,
  rate NUMERIC(15,2) NOT NULL DEFAULT 0,
  billable BOOLEAN DEFAULT TRUE,
  lawyer TEXT,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_time_entries_tenant ON time_entries(tenant_id);
CREATE INDEX IF NOT EXISTS idx_time_entries_case ON time_entries(case_id);

-- case_notes replaces the app's nested Note[] on cases/clients.
CREATE TABLE IF NOT EXISTS case_notes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID REFERENCES cases(id) ON DELETE CASCADE,
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  author_id UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_case_notes_tenant ON case_notes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_case_notes_case ON case_notes(case_id);
CREATE INDEX IF NOT EXISTS idx_case_notes_client ON case_notes(client_id);
CREATE INDEX IF NOT EXISTS idx_case_notes_invoice ON case_notes(invoice_id);

-- court-rules §3
CREATE TABLE IF NOT EXISTS case_deadlines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID REFERENCES cases(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  due_date DATE,
  deadline_type TEXT,
  source TEXT,
  status TEXT DEFAULT 'pending',
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_case_deadlines_tenant ON case_deadlines(tenant_id);
CREATE INDEX IF NOT EXISTS idx_case_deadlines_case ON case_deadlines(case_id);

CREATE TABLE IF NOT EXISTS court_rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  court_id UUID REFERENCES lookup_codes(id),
  emirate TEXT,
  description TEXT,
  citation TEXT,
  source_url TEXT,
  period_days INTEGER,
  is_official BOOLEAN DEFAULT TRUE,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_court_rules_tenant ON court_rules(tenant_id);

-- onboarding §5
CREATE TABLE IF NOT EXISTS onboarding (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  template_name TEXT,
  status TEXT DEFAULT 'in_progress',
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_onboarding_tenant ON onboarding(tenant_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_client ON onboarding(client_id);

CREATE TABLE IF NOT EXISTS onboarding_steps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  onboarding_id UUID NOT NULL REFERENCES onboarding(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_onboarding_steps_tenant ON onboarding_steps(tenant_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_steps_parent ON onboarding_steps(onboarding_id);

-- LEDES §1
CREATE TABLE IF NOT EXISTS ledes_mappings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  utbms_task_code TEXT,
  utbms_activity_code TEXT,
  timekeeper_id TEXT,
  timekeeper_classification TEXT,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ledes_mappings_tenant ON ledes_mappings(tenant_id);

CREATE TABLE IF NOT EXISTS ledes_exports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  format TEXT NOT NULL,
  invoice_ids UUID[] DEFAULT '{}',
  result JSONB,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ledes_exports_tenant ON ledes_exports(tenant_id);

-- e-signatures §2 (SES: draw/type signature, stamp doc, persist)
CREATE TABLE IF NOT EXISTS e_signatures (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
  signer_name TEXT,
  signer_email TEXT,
  status TEXT DEFAULT 'pending',
  signature_data TEXT,
  signed_at TIMESTAMPTZ,
  result JSONB,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_e_signatures_tenant ON e_signatures(tenant_id);

-- custom field definitions §4 (values live in each record's custom_values JSONB)
CREATE TABLE IF NOT EXISTS custom_field_defs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  field_key TEXT NOT NULL,
  label_en TEXT NOT NULL,
  label_ar TEXT,
  field_type TEXT NOT NULL DEFAULT 'text',
  options JSONB DEFAULT '[]',
  required BOOLEAN DEFAULT FALSE,
  show_in_list BOOLEAN DEFAULT FALSE,
  sort_order INTEGER DEFAULT 0,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_custom_field_defs_tenant ON custom_field_defs(tenant_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_field_defs_key
  ON custom_field_defs(tenant_id, entity_type, field_key);

-- AI feature tables — schemaless model output in result JSONB.
CREATE TABLE IF NOT EXISTS ai_summaries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID REFERENCES cases(id) ON DELETE CASCADE,
  result JSONB,
  model TEXT,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_summaries_tenant ON ai_summaries(tenant_id);
CREATE INDEX IF NOT EXISTS idx_ai_summaries_case ON ai_summaries(case_id);

CREATE TABLE IF NOT EXISTS ai_classifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID REFERENCES cases(id) ON DELETE CASCADE,
  result JSONB,
  model TEXT,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_classifications_tenant ON ai_classifications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_ai_classifications_case ON ai_classifications(case_id);

CREATE TABLE IF NOT EXISTS ai_email_extractions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  raw_email TEXT,
  matched_case_id UUID REFERENCES cases(id) ON DELETE SET NULL,
  result JSONB,
  model TEXT,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_email_extractions_tenant ON ai_email_extractions(tenant_id);

CREATE TABLE IF NOT EXISTS ai_meeting_notes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID REFERENCES cases(id) ON DELETE SET NULL,
  transcript TEXT,
  result JSONB,
  model TEXT,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_meeting_notes_tenant ON ai_meeting_notes(tenant_id);

CREATE TABLE IF NOT EXISTS contract_reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID REFERENCES cases(id) ON DELETE SET NULL,
  document_name TEXT,
  source_text TEXT,
  result JSONB,
  model TEXT,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contract_reviews_tenant ON contract_reviews(tenant_id);

CREATE TABLE IF NOT EXISTS ai_voice_notes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID REFERENCES cases(id) ON DELETE SET NULL,
  audio_path TEXT,
  transcript TEXT,
  language TEXT,
  duration_seconds NUMERIC(8,2),
  result JSONB,
  model TEXT,
  created_by UUID DEFAULT auth.uid() REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_voice_notes_tenant ON ai_voice_notes(tenant_id);

-- ============================================================
-- 4. Row Level Security: enable + tenant-isolation policies on every
--    new table, mirroring the 00001 "Tenant isolation" pattern.
-- ============================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'expenses', 'time_entries', 'case_notes', 'case_deadlines', 'court_rules',
    'onboarding', 'onboarding_steps', 'ledes_mappings', 'ledes_exports',
    'e_signatures', 'custom_field_defs', 'ai_summaries', 'ai_classifications',
    'ai_email_extractions', 'ai_meeting_notes', 'contract_reviews', 'ai_voice_notes'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "Tenant isolation select" ON %I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Tenant isolation insert" ON %I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Tenant isolation update" ON %I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Tenant isolation delete" ON %I', tbl);

    EXECUTE format('CREATE POLICY "Tenant isolation select" ON %I FOR SELECT USING (tenant_id = get_user_tenant_id())', tbl);
    EXECUTE format('CREATE POLICY "Tenant isolation insert" ON %I FOR INSERT WITH CHECK (tenant_id = get_user_tenant_id())', tbl);
    EXECUTE format('CREATE POLICY "Tenant isolation update" ON %I FOR UPDATE USING (tenant_id = get_user_tenant_id())', tbl);
    EXECUTE format('CREATE POLICY "Tenant isolation delete" ON %I FOR DELETE USING (tenant_id = get_user_tenant_id())', tbl);
  END LOOP;
END $$;

-- ============================================================
-- 5. Triggers: tenant_id stamping on insert (incl. existing cases/tasks)
--    + updated_at maintenance on mutable tables.
-- ============================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  -- BEFORE INSERT tenant stamping. cases/tasks already existed but had no
  -- way to receive tenant_id from the client; add it here too.
  FOREACH tbl IN ARRAY ARRAY[
    'cases', 'tasks', 'expenses', 'time_entries', 'case_notes', 'case_deadlines',
    'court_rules', 'onboarding', 'onboarding_steps', 'ledes_mappings',
    'ledes_exports', 'e_signatures', 'custom_field_defs', 'ai_summaries',
    'ai_classifications', 'ai_email_extractions', 'ai_meeting_notes',
    'contract_reviews', 'ai_voice_notes'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_tenant_id ON %I', tbl);
    EXECUTE format('CREATE TRIGGER set_tenant_id BEFORE INSERT ON %I FOR EACH ROW EXECUTE FUNCTION set_tenant_id()', tbl);
  END LOOP;

  -- updated_at maintenance for mutable tables.
  FOREACH tbl IN ARRAY ARRAY[
    'expenses', 'time_entries', 'case_deadlines', 'court_rules',
    'onboarding', 'e_signatures'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at ON %I', tbl);
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at()', tbl);
  END LOOP;
END $$;
