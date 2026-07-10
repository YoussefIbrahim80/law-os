-- E-CASE — 00014: bind documents.storage_path to the row's own tenant (defense-in-depth for the §8
-- contract-review download route).
--
-- The §8 download route (/api/ai/contract-review/document) signs a Storage object derived from a
-- documents row's storage_path using the SERVICE-ROLE client (which bypasses RLS + Storage policies).
-- The documents INSERT RLS policy only constrains tenant_id (not storage_path), so without this an
-- authenticated user could plant a row IN THEIR OWN tenant whose storage_path points at ANOTHER
-- tenant's object in the shared 'contracts/' bucket and receive a signed URL for it. The route itself
-- now re-checks the object's tenant prefix, and this constraint stops the malicious row existing at all
-- (so any future consumer of documents.storage_path is protected too).
--
-- A storage_path that targets the shared 'contracts/' bucket MUST live under this row's own tenant
-- prefix ('contracts/<tenant_id>/…', exactly how the upload route writes it). Legacy / seeded rows with
-- non-'contracts/' storage_paths are unaffected.
--
-- NOT VALID: enforce on all subsequent INSERT/UPDATE without scanning existing rows, so applying this
-- can never fail on current data (already-uploaded contract docs are written under the correct prefix
-- and would pass anyway). Idempotent — apply in the Supabase SQL Editor.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'documents_contracts_path_tenant_scoped'
  ) THEN
    ALTER TABLE public.documents
      ADD CONSTRAINT documents_contracts_path_tenant_scoped
      CHECK (
        storage_path NOT LIKE 'contracts/%'
        OR storage_path LIKE 'contracts/' || tenant_id::text || '/%'
      ) NOT VALID;
  END IF;
END $$;
