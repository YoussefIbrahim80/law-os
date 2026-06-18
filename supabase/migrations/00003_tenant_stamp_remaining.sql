-- E-CASE — §F follow-up: stamp tenant_id on the REMAINING 00001 tables.
--
-- 00002 added a BEFORE INSERT set_tenant_id() trigger to cases, tasks, and the
-- new feature tables, so the client never has to send tenant_id. But the other
-- 00001 data tables (clients, invoices, payments, ...) still have tenant_id
-- NOT NULL + RLS with no trigger to populate it — so an insert that omits
-- tenant_id fails. The migrated app inserts into clients / invoices / payments
-- without sending tenant_id (use-auth exposes no tenant_id, by design), so they
-- need the same trigger. This attaches set_tenant_id() to every remaining
-- tenant-scoped 00001 table for consistency.
--
-- Idempotent: DROP TRIGGER IF EXISTS before each CREATE. set_tenant_id() is
-- defined in 00002. Apply in the Supabase SQL Editor (same project, already live).

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'clients', 'opponents', 'experts', 'buildings', 'units',
    'invoices', 'payments', 'hearings', 'documents',
    'notifications', 'alert_rules'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_tenant_id ON %I', tbl);
    EXECUTE format('CREATE TRIGGER set_tenant_id BEFORE INSERT ON %I FOR EACH ROW EXECUTE FUNCTION set_tenant_id()', tbl);
  END LOOP;
END $$;
