-- E-CASE Legal Case Management System
-- Initial Database Schema

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- TENANTS (Law Firms)
-- ============================================
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  name_ar TEXT,
  logo_url TEXT,
  settings JSONB DEFAULT '{}',
  subscription_plan TEXT DEFAULT 'basic',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PROFILES (Users)
-- ============================================
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name_en TEXT NOT NULL,
  full_name_ar TEXT,
  role TEXT NOT NULL DEFAULT 'lawyer',
  permissions TEXT[] DEFAULT '{}',
  avatar_url TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_profiles_tenant ON profiles(tenant_id);
CREATE INDEX idx_profiles_role ON profiles(role);

-- ============================================
-- LOOKUP CODES (Reference Data)
-- ============================================
CREATE TABLE lookup_codes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  code TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ar TEXT,
  parent_id UUID REFERENCES lookup_codes(id),
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_lookup_category ON lookup_codes(category);
CREATE INDEX idx_lookup_tenant ON lookup_codes(tenant_id);

-- ============================================
-- CLIENTS
-- ============================================
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ar TEXT,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  portal_user_id UUID REFERENCES auth.users(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_clients_tenant ON clients(tenant_id);
CREATE INDEX idx_clients_name ON clients(name_en);

-- ============================================
-- OPPONENTS
-- ============================================
CREATE TABLE opponents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ar TEXT,
  lawyer_name TEXT,
  lawyer_phone TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_opponents_tenant ON opponents(tenant_id);

-- ============================================
-- EXPERTS
-- ============================================
CREATE TABLE experts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ar TEXT,
  specialization TEXT,
  phone TEXT,
  email TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_experts_tenant ON experts(tenant_id);

-- ============================================
-- BUILDINGS
-- ============================================
CREATE TABLE buildings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  building_no TEXT NOT NULL,
  emirate TEXT,
  address TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_buildings_tenant ON buildings(tenant_id);

-- ============================================
-- UNITS
-- ============================================
CREATE TABLE units (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  unit_no TEXT NOT NULL,
  unit_type TEXT,
  status TEXT,
  owner TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_units_building ON units(building_id);
CREATE INDEX idx_units_tenant ON units(tenant_id);

-- ============================================
-- CASES
-- ============================================
CREATE TABLE cases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  file_number TEXT NOT NULL,
  case_uid TEXT,
  subject TEXT NOT NULL,
  case_type_id UUID REFERENCES lookup_codes(id),
  court_id UUID REFERENCES lookup_codes(id),
  status TEXT NOT NULL DEFAULT 'open',
  filing_date DATE,
  financial_claim NUMERIC(15,2),
  contract_no TEXT,
  unit_id UUID REFERENCES units(id),
  building_id UUID REFERENCES buildings(id),
  notes TEXT,
  created_by UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cases_tenant ON cases(tenant_id);
CREATE INDEX idx_cases_file_number ON cases(file_number);
CREATE INDEX idx_cases_status ON cases(status);
CREATE INDEX idx_cases_court ON cases(court_id);
CREATE UNIQUE INDEX idx_cases_file_tenant ON cases(tenant_id, file_number);

-- ============================================
-- CASE PARTIES
-- ============================================
CREATE TABLE case_parties (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  party_type TEXT NOT NULL CHECK (party_type IN ('client', 'opponent')),
  party_id UUID NOT NULL,
  capacity TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_case_parties_case ON case_parties(case_id);
CREATE INDEX idx_case_parties_party ON case_parties(party_id);

-- ============================================
-- CASE STAGES
-- ============================================
CREATE TABLE case_stages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  stage_name TEXT NOT NULL,
  stage_name_ar TEXT,
  status TEXT DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_case_stages_case ON case_stages(case_id);

-- ============================================
-- CASE TEAMS
-- ============================================
CREATE TABLE case_teams (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id),
  role TEXT NOT NULL,
  assigned_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_case_teams_case ON case_teams(case_id);
CREATE INDEX idx_case_teams_user ON case_teams(user_id);

-- ============================================
-- HEARINGS
-- ============================================
CREATE TABLE hearings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  hearing_date DATE NOT NULL,
  hall TEXT,
  hearing_type_id UUID REFERENCES lookup_codes(id),
  decision TEXT,
  needs TEXT,
  assigned_lawyer_id UUID REFERENCES profiles(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_hearings_tenant ON hearings(tenant_id);
CREATE INDEX idx_hearings_case ON hearings(case_id);
CREATE INDEX idx_hearings_date ON hearings(hearing_date);
CREATE INDEX idx_hearings_lawyer ON hearings(assigned_lawyer_id);

-- ============================================
-- TASKS
-- ============================================
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID REFERENCES cases(id) ON DELETE SET NULL,
  hearing_id UUID REFERENCES hearings(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  task_type TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  assignee_id UUID NOT NULL REFERENCES profiles(id),
  start_date DATE,
  due_date DATE,
  completion_date DATE,
  hours_logged NUMERIC(6,2) DEFAULT 0,
  notes TEXT,
  created_by UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_tasks_tenant ON tasks(tenant_id);
CREATE INDEX idx_tasks_assignee ON tasks(assignee_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);

-- ============================================
-- DOCUMENTS
-- ============================================
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID REFERENCES cases(id) ON DELETE SET NULL,
  hearing_id UUID REFERENCES hearings(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  size_bytes BIGINT,
  version INTEGER DEFAULT 1,
  uploaded_by UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_documents_tenant ON documents(tenant_id);
CREATE INDEX idx_documents_case ON documents(case_id);

-- ============================================
-- INVOICES
-- ============================================
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL,
  amount NUMERIC(15,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  due_date DATE,
  paid_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_invoices_tenant ON invoices(tenant_id);
CREATE INDEX idx_invoices_case ON invoices(case_id);
CREATE UNIQUE INDEX idx_invoices_number_tenant ON invoices(tenant_id, invoice_number);

-- ============================================
-- PAYMENTS
-- ============================================
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount NUMERIC(15,2) NOT NULL,
  payment_method TEXT,
  payment_date DATE NOT NULL,
  reference TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payments_invoice ON payments(invoice_id);
CREATE INDEX idx_payments_tenant ON payments(tenant_id);

-- ============================================
-- NOTIFICATIONS
-- ============================================
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  case_id UUID REFERENCES cases(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read) WHERE is_read = FALSE;

-- ============================================
-- ALERT RULES
-- ============================================
CREATE TABLE alert_rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  rule_type TEXT NOT NULL,
  config JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- AUDIT LOG
-- ============================================
CREATE TABLE audit_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  old_values JSONB,
  new_values JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_audit_tenant ON audit_log(tenant_id);
CREATE INDEX idx_audit_entity ON audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_user ON audit_log(user_id);
CREATE INDEX idx_audit_date ON audit_log(created_at);

-- ============================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE lookup_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE opponents ENABLE ROW LEVEL SECURITY;
ALTER TABLE experts ENABLE ROW LEVEL SECURITY;
ALTER TABLE buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE units ENABLE ROW LEVEL SECURITY;
ALTER TABLE cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE case_parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE case_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE case_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE hearings ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE alert_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user's tenant_id
CREATE OR REPLACE FUNCTION get_user_tenant_id()
RETURNS UUID AS $$
  SELECT tenant_id FROM profiles WHERE id = auth.uid();
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Tenants: users can only see their own tenant
CREATE POLICY "Users can view own tenant" ON tenants
  FOR SELECT USING (id = get_user_tenant_id());

-- Profiles: users can see profiles in their tenant
CREATE POLICY "Users can view tenant profiles" ON profiles
  FOR SELECT USING (tenant_id = get_user_tenant_id());

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (id = auth.uid());

-- Generic tenant isolation policies for all data tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['clients', 'opponents', 'experts', 'buildings', 'units', 'cases', 'hearings', 'tasks', 'documents', 'invoices', 'payments', 'notifications', 'alert_rules', 'audit_log']
  LOOP
    EXECUTE format('CREATE POLICY "Tenant isolation select" ON %I FOR SELECT USING (tenant_id = get_user_tenant_id())', tbl);
    EXECUTE format('CREATE POLICY "Tenant isolation insert" ON %I FOR INSERT WITH CHECK (tenant_id = get_user_tenant_id())', tbl);
    EXECUTE format('CREATE POLICY "Tenant isolation update" ON %I FOR UPDATE USING (tenant_id = get_user_tenant_id())', tbl);
    EXECUTE format('CREATE POLICY "Tenant isolation delete" ON %I FOR DELETE USING (tenant_id = get_user_tenant_id())', tbl);
  END LOOP;
END $$;

-- Lookup codes: shared (null tenant_id) + tenant-specific
CREATE POLICY "Lookup codes visible" ON lookup_codes
  FOR SELECT USING (tenant_id IS NULL OR tenant_id = get_user_tenant_id());

CREATE POLICY "Tenant can manage own codes" ON lookup_codes
  FOR INSERT WITH CHECK (tenant_id = get_user_tenant_id());

CREATE POLICY "Tenant can update own codes" ON lookup_codes
  FOR UPDATE USING (tenant_id = get_user_tenant_id());

-- Case parties, stages, teams: access through case ownership
CREATE POLICY "Case parties through case" ON case_parties
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM cases WHERE cases.id = case_parties.case_id AND cases.tenant_id = get_user_tenant_id())
  );

CREATE POLICY "Case parties insert" ON case_parties
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM cases WHERE cases.id = case_parties.case_id AND cases.tenant_id = get_user_tenant_id())
  );

CREATE POLICY "Case parties update" ON case_parties
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM cases WHERE cases.id = case_parties.case_id AND cases.tenant_id = get_user_tenant_id())
  );

CREATE POLICY "Case parties delete" ON case_parties
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM cases WHERE cases.id = case_parties.case_id AND cases.tenant_id = get_user_tenant_id())
  );

CREATE POLICY "Case stages through case" ON case_stages
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM cases WHERE cases.id = case_stages.case_id AND cases.tenant_id = get_user_tenant_id())
  );

CREATE POLICY "Case stages insert" ON case_stages
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM cases WHERE cases.id = case_stages.case_id AND cases.tenant_id = get_user_tenant_id())
  );

CREATE POLICY "Case teams through case" ON case_teams
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM cases WHERE cases.id = case_teams.case_id AND cases.tenant_id = get_user_tenant_id())
  );

CREATE POLICY "Case teams insert" ON case_teams
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM cases WHERE cases.id = case_teams.case_id AND cases.tenant_id = get_user_tenant_id())
  );

-- ============================================
-- UPDATED_AT TRIGGER
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['tenants', 'profiles', 'clients', 'opponents', 'experts', 'buildings', 'units', 'cases', 'hearings', 'tasks', 'invoices']
  LOOP
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at()', tbl);
  END LOOP;
END $$;

-- ============================================
-- FUNCTION: Create profile on user signup
-- ============================================
-- The authoritative definition of this function is 00034. The hardened body is repeated here, and in
-- 00002 §0, for one reason: `CREATE OR REPLACE` means whichever file runs LAST wins, so a file left
-- carrying a vulnerable body is a loaded gun aimed at every later fix. This branch has already been bitten
-- four times by one object with two owners. Re-running any of the three files now converges on the same
-- hardened body instead of silently reopening the hole, and `signup_trigger_hardened()` (00034 D) asserts
-- the DEPLOYED body is the hardened one rather than merely that the function exists.
--
-- What it must never do: read `tenant_id`, `role` or `permissions` from `raw_user_meta_data`. That column is
-- whatever an anonymous caller passed to `supabase.auth.signUp({ options: { data } })`, and `profiles` has
-- no INSERT policy, so this SECURITY DEFINER trigger is the ONLY writer of a profile row. Trusting it let a
-- caller name the tenant that `get_user_tenant_id()` — and therefore every RLS policy in the schema —
-- resolves against, and self-declare `role = 'admin'`.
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

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
