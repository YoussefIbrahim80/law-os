-- E-CASE — 00022: lock down the cross-tenant functions for real, and fix the email-link trigger.
--
-- Two defects, both found by testing the LIVE database (not by reading the code, which looked correct):
--
-- A) "REVOKE … FROM PUBLIC" DID NOT LOCK ANYTHING DOWN.
--    Every service_role-only function in this project (the global embed worklists, every prune) followed the
--    house pattern: REVOKE ALL … FROM PUBLIC, then GRANT EXECUTE … TO service_role. On hosted Supabase that
--    is a NO-OP against the roles that matter. Supabase ships ALTER DEFAULT PRIVILEGES that grant EXECUTE on
--    every new function in `public` DIRECTLY to `anon` and `authenticated` — and REVOKE … FROM PUBLIC does
--    not remove a direct role grant. Proven live: an ordinary authenticated user could call
--    prune_old_email_extractions (a CROSS-TENANT mass-delete) and the global embed worklists (which return
--    other tenants' ids). The prune is the dangerous one — one RPC of prune_old_email_extractions(0) would
--    erase every tenant's stored emails.
--    Fix: REVOKE from PUBLIC, anon AND authenticated explicitly, then GRANT only to service_role. This is the
--    correct pattern for any SECURITY DEFINER function that must not be reachable from a user session, and it
--    supersedes the "FROM PUBLIC is enough" guidance the earlier migrations used.
--
--    The app is unaffected: these functions are only ever called by the embed-corpus / embed-contracts /
--    cron paths, which use the SERVICE-ROLE client (role = service_role), not a user session. The RLS-scoped,
--    authenticated-facing siblings (e.g. select_unembedded_case_ids WITHOUT _global) are deliberately NOT
--    touched.
--
-- B) THE 00021 EMAIL-LINK INHERIT TRIGGER NEVER MATCHED A SIBLING.
--    inherit_email_link (00021) is a BEFORE INSERT trigger that reads WHERE e.tenant_id = NEW.tenant_id.
--    But another BEFORE INSERT trigger, set_tenant_id (00002), is what STAMPS NEW.tenant_id, and Postgres
--    fires BEFORE triggers in alphabetical order by NAME: 'inherit_email_link' < 'set_tenant_id', so the
--    inherit trigger ran while NEW.tenant_id was still NULL (the client never sends it). "tenant_id = NULL"
--    matches nothing, so a row that should have been born linked to its sibling's case came back unlinked —
--    exactly the "I still have to link it in both languages" symptom. The trigger was applied; it was blind.
--    Fix: resolve the tenant inside the trigger via get_user_tenant_id() (the same source set_tenant_id uses),
--    instead of trusting a column a later trigger has not filled yet. Order-independent and correct.
SET search_path = public, extensions;

-- ============================================================
-- A. Re-lock every cross-tenant, service_role-only function.
--    Idempotent: REVOKE/GRANT are declarative. Signatures must match the CREATE exactly.
-- ============================================================
DO $$
DECLARE
  fn TEXT;
  sigs TEXT[] := ARRAY[
    'public.prune_old_email_extractions(INT)',              -- 00020  (cross-tenant DELETE)
    'public.prune_old_contract_reviews(INTERVAL)',          -- 00016  (cross-tenant DELETE)
    'public.prune_ai_usage(INTERVAL)',                      -- 00016  (cross-tenant DELETE)
    'public.prune_contract_review_chunks(INTERVAL)',        -- 00015  (cross-tenant DELETE)
    'public.select_unembedded_case_ids_global(TEXT, INT)',  -- 00012  (cross-tenant READ)
    'public.select_unembedded_reviews_global(TEXT, INT)'    -- 00013  (cross-tenant READ)
  ];
BEGIN
  FOREACH fn IN ARRAY sigs LOOP
    -- Skip any that isn't present on this DB (an ancestor migration not applied) rather than fail the whole
    -- migration — this file must apply cleanly on top of whatever prefix exists.
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
    END IF;
  END LOOP;
END $$;

-- ============================================================
-- B. Fix inherit_email_link so it resolves the tenant itself.
--    CREATE OR REPLACE keeps the existing trigger binding; only the body changes.
-- ============================================================
CREATE OR REPLACE FUNCTION public.inherit_email_link()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  -- Resolve the tenant here rather than reading NEW.tenant_id: set_tenant_id has not run yet (it sorts after
  -- this trigger by name), so the column is still NULL at this point. get_user_tenant_id() is the same source
  -- set_tenant_id will use a moment later, and it is available because only the RLS session path inserts here.
  v_tenant UUID := COALESCE(NEW.tenant_id, public.get_user_tenant_id());
BEGIN
  IF NEW.matched_case_id IS NULL AND NEW.grounding_hash IS NOT NULL AND v_tenant IS NOT NULL THEN
    SELECT e.matched_case_id INTO NEW.matched_case_id
    FROM public.ai_email_extractions e
    WHERE e.tenant_id = v_tenant
      AND e.grounding_hash = NEW.grounding_hash
      AND e.matched_case_id IS NOT NULL
    ORDER BY e.created_at DESC
    LIMIT 1;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.inherit_email_link() FROM PUBLIC, anon, authenticated;

-- ============================================================
-- C. Back-fill again (idempotent): give every unlinked row the link its newest linked sibling holds.
--    00021 ran this once, but any row inserted since then under the BLIND trigger is still unlinked, so run
--    it again. It can only copy a link a human already confirmed for that exact email; it never invents one.
-- ============================================================
UPDATE public.ai_email_extractions target
   SET matched_case_id = src.matched_case_id
  FROM (
    SELECT DISTINCT ON (tenant_id, grounding_hash)
           tenant_id, grounding_hash, matched_case_id
      FROM public.ai_email_extractions
     WHERE matched_case_id IS NOT NULL
       AND grounding_hash IS NOT NULL
     ORDER BY tenant_id, grounding_hash, created_at DESC
  ) src
 WHERE target.tenant_id = src.tenant_id
   AND target.grounding_hash = src.grounding_hash
   AND target.matched_case_id IS NULL;
