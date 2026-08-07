-- E-CASE — 00035: `documents.storage_path` was attacker-writable, and the guard that was supposed to
-- contain it was a wildcard a `..` segment walks straight through.
--
-- SECURITY FIX (HIGH). The vulnerable object is 00014's CHECK, which this file replaces; the vulnerable
-- privilege is Supabase's bootstrap grant on a table 00001 created, which this file removes. Neither is
-- §3 work — it ships on this branch because this is the branch whose migrations are being applied, and
-- the hole is live.
--
-- THE MECHANISM, in three halves that only bite together:
--
--   1. THE GRANT. `grep -n "GRANT\|REVOKE" supabase/migrations/*.sql` returns not one statement naming
--      `public.documents`. Every REVOKE in the tree is ON FUNCTION, and the table-level GRANTs that do
--      exist name other tables (00010, 00013, 00015, 00018, 00025, 00031). So `documents` still runs on
--      Supabase's bootstrap ALTER DEFAULT PRIVILEGES, which hands ALL — including INSERT and UPDATE —
--      directly to `anon` and `authenticated`. This is the same state 00028 found on `profiles`, on a
--      different table, for the same reason.
--
--   2. THE RLS POLICY. 00001:401,430 enables RLS and generates the four-policy loop, every one of which
--      tests `tenant_id = get_user_tenant_id()`. That answers "WHICH ROW may I write?" and says nothing
--      whatever about `storage_path`. A member of a firm may therefore plant a row in their OWN tenant
--      carrying ANY storage_path they like — 00028's lesson, restated: a policy constrains the row, not
--      the column values in it.
--
--   3. THE CHECK THAT WAS MEANT TO STOP 2. 00014 added
--          storage_path NOT LIKE 'contracts/%' OR storage_path LIKE 'contracts/' || tenant_id::text || '/%'
--      A trailing `%` matches any number of any characters, INCLUDING further slashes and dot segments.
--      So `contracts/<attacker-tenant>/../<victim-tenant>/<uuid>.pdf` satisfies it, because the string
--      does begin with `contracts/<attacker-tenant>/`. A prefix test can say where a path STARTS. It
--      cannot say where the path ENDS UP, and for a filesystem-shaped key those are different questions.
--
-- WHY THAT IS EXPLOITABLE RATHER THAN UNTIDY. /api/ai/contract-review/document strips the bucket
-- segment (`storagePath.slice(BUCKET.length + 1)`) and applies the app-side twin of 00014's guard,
-- `objectKey.split("/")[0] !== rowTenantId` — which reads only the FIRST segment and is satisfied by the
-- same payload. The remainder is handed to the SERVICE-ROLE client, which bypasses RLS and Storage
-- policies. @supabase/storage-js then interpolates the key raw into `${url}/object/sign/${path}`
-- (node_modules/@supabase/storage-js/dist/index.cjs:1030), and the WHATWG URL parser COLLAPSES the dot
-- segments before the request leaves the process — verified empirically. `/object/sign/contracts/<A>/../
-- <B>/<uuid>.pdf` is sent as `/object/sign/contracts/<B>/<uuid>.pdf`, and the caller receives a signed
-- URL for another firm's contract. Enough `../` segments escape the bucket entirely.
--
-- THE FIX IS THE PAIR, because either half alone leaves the product wrong:
--   A. Take away INSERT and UPDATE. `storage_path` is written in exactly ONE place in the whole tree —
--      upload/route.ts:167, on the SERVICE client — so no user-facing role has any business writing this
--      table at all. This is what actually removes the attacker's ability to plant or rewrite the value.
--   B. Replace the wildcard with an end-anchored regex for the ONE key shape the upload route emits, so
--      the shape is enforced against every future writer including `service_role` (a CHECK is not
--      bypassable by any role) and so a regression in the TypeScript guard is not exploitable on its own.
--   C. A probe, because a grant is exactly the kind of change that can silently not take (00022's whole
--      lesson) and neither half of this fix adds a column that /api/health could head-count.
--
-- SAFE TO APPLY — every reader and writer of the table was enumerated first:
--   • INSERT: one caller, upload/route.ts:161, on createServiceClient(). `service_role` is untouched by a
--     revoke aimed at anon/authenticated. seed_demo.sql:142 inserts three rows too, but it runs in the
--     SQL Editor as the owner, to whom table grants do not apply.
--   • UPDATE: ZERO callers anywhere in src/. `documents` has no updated_at, no version bump path, and no
--     custom-fields writer (00002 adds custom_values to cases/clients/tasks only; /custom-fields lists
--     "documents" as a definable entity but that page imports no Supabase client and persists nothing).
--   • SELECT is RETAINED: the /cases/[id] documents tab (page.tsx:187) and the contract-review library
--     (page.tsx:238) both read through the BROWSER client as `authenticated`. Revoking SELECT blanks both.
--   • DELETE is RETAINED: delete/route.ts:81 and document/route.ts:162 delete through the USER-scoped
--     client deliberately ("so we can never remove another tenant's row"). Revoking DELETE would break
--     PDPL right-to-erasure for orphaned uploads and strand the Storage objects behind them.
--   • prune_old_contract_reviews() (00016:179) deletes from this table as SECURITY DEFINER with
--     service_role-only EXECUTE, so it runs with owner rights and is unaffected.
--   • set_tenant_id (00003:21) is a BEFORE INSERT trigger; triggers do not consult table grants.
--   • The /documents and /e-signatures pages are pure mock — neither imports a Supabase client, so
--     grants on this table are invisible to them.
--
-- Idempotent, and safe to re-apply. Apply in the Supabase SQL Editor AFTER 00034.

SET search_path = public, extensions;

-- ============================================================
-- A. Take the write privileges away. This is the half that closes the hole.
--
--    🔴 anon and authenticated are named EXPLICITLY. `REVOKE … FROM PUBLIC` alone is a no-op on hosted
--    Supabase — the roles hold the grant directly, proven live in 00022. PUBLIC is named ANYWAY, which is
--    a deliberate departure from the usual "PUBLIC is pointless here" note: C's probe uses
--    has_table_privilege, which is inheritance-aware, so a grant sitting on PUBLIC would keep the probe
--    red even after the direct grants were removed. Naming all three is what makes the assertion in C
--    both true and meaningful.
--
--    `service_role` is deliberately NOT named: the upload route is the only legitimate writer and it runs
--    as service_role, so revoking there would break the feature this fix exists to protect.
--
--    ONE RESIDUAL, PRE-EXISTING AND KNOWINGLY LEFT OPEN. Retaining DELETE means a tenant member can
--    `DELETE /documents?id=eq.…` straight through PostgREST, skipping the routes' "still in use by a
--    review" 409 and orphaning the Storage object behind the row (00013's FKs are ON DELETE SET NULL, so
--    the review survives pointing at nothing). That is the price of keeping the two legitimate delete
--    paths, which are the erasure story. Closing it properly means a controlled-writer RPC — SELECT plus
--    a SECURITY DEFINER delete function, the shape 00016 already uses — and that is a larger change than
--    this security fix should carry. It is a data-integrity annoyance, not a confidentiality boundary:
--    nothing about it reads or signs another tenant's object.
-- ============================================================
REVOKE INSERT, UPDATE ON public.documents FROM PUBLIC, anon, authenticated;

-- A table-level REVOKE does not remove a COLUMN-level grant — the two are stored separately and a column
-- grant survives its table-level parent being taken away. Nothing in this repo ever issued one, so this
-- is a belt-and-braces statement against a grant applied by hand in the dashboard, and against the state
-- where somebody "fixes" a future need by granting a single column back.
--
-- Both columns, not just the obvious one. `storage_path` is the value that is dereferenced, but the CHECK
-- in B ties the path to `tenant_id` — so a write to EITHER half of that pair could make the pair agree on
-- a lie. RLS already blocks moving a row to another tenant (the UPDATE policy's USING is reused as the
-- check on the new row), but that is a second mechanism's guarantee, and this fix should not depend on it.
REVOKE INSERT (storage_path, tenant_id), UPDATE (storage_path, tenant_id)
  ON public.documents FROM PUBLIC, anon, authenticated;

-- ============================================================
-- B. Enforce the SHAPE of the key, end to end, instead of its first few characters.
--
--    The upload route emits exactly one shape and nothing else can reach this column legitimately:
--      BUCKET is the constant "contracts" (upload/route.ts:21); `ext` is rejected unless it is a key of
--      EXT_CONTENT_TYPE (L91), leaving only lowercase `pdf` and `docx`; `tenantId` comes from the
--      get_user_tenant_id() RPC (L119) so it is a Postgres uuid rendered canonically — lowercase 8-4-4-4-12
--      hex; the file segment is crypto.randomUUID(), likewise canonical lowercase. The key is assembled at
--      L140-141 as `contracts/<tenant-uuid>/<file-uuid>.<ext>` and stored at L167.
--
--    So the constraint is an ALLOW-LIST of that one shape, anchored at BOTH ends. Anchoring is the whole
--    point and is worth stating plainly: `^` fixes where the string starts, `$` fixes where it ends, and
--    the character class in between — [0-9a-f], hyphen, slash, and the two literal extensions — fixes
--    every byte in the middle. That closes traversal not by naming `..` and hoping the list is complete,
--    but by making a dot segment unrepresentable: `.` occurs in the pattern only inside the final
--    `\.(pdf|docx)`, and the segment count is pinned at three. The same property disposes of `//`, a
--    trailing slash, a backslash, a leading `/`, `%2e%2e` and every deeper encoding of it (neither `%`
--    nor any uppercase letter is in the alphabet), a NUL or newline, a `?` or `#` that would inject a
--    query or fragment into the signed URL, and any homoglyph. An allow-list of the full shape does not
--    go stale when somebody discovers a new encoding; a deny-list of traversal tokens always does.
--
--    Postgres regex is newline-INSENSITIVE by default, so `$` here means end-of-string and not
--    end-of-line. No embedded-newline escape is possible through this branch.
--
--    The tenant segment is compared to the ROW'S OWN tenant_id, so this is stronger than a shape check:
--    a well-formed key naming a different firm still fails. `tenant_id::text` renders as hex and hyphens
--    only, so it carries no regex metacharacter and the concatenation needs no escaping.
--
--    THE `NOT LIKE 'contracts/%'` ESCAPE HATCH IS REQUIRED, AND IS NOT A HOLE. seed_demo.sql:142 inserts
--    three live rows whose paths are `demo/property-sale-agreement.pdf` and friends — files that were
--    never uploaded to Storage at all. Every route that dereferences a path refuses one that does not
--    begin with `contracts/` before Storage is ever touched (document/route.ts:50 and :146,
--    delete/route.ts:74), returning `no_file`. A path outside the contracts bucket is therefore
--    unreachable rather than merely unvalidated.
--
--    A NEW NAME, and 00014's constraint dropped. 00035 owns this object outright. Two files that both
--    create one object under one name is the trap this branch has already been bitten by four times
--    (00031/00033), and it bites hardest when the two forms disagree about strength. Under separate names
--    the disagreement cannot resolve the wrong way: the new constraint is strictly stronger than the old
--    (any path matching the regex also matches `contracts/<tenant_id>/%`), so re-applying 00014 after
--    this file can only re-add a redundant weaker CHECK beside the strict one — it can never remove it,
--    and both would have to pass. That state is still WRONG, just not dangerous, so C asserts the old
--    constraint's ABSENCE and /api/health reports it. The remedy is to re-run THIS file.
--
--    ⚠️ 00014 itself is not edited: it is already applied live, editing it would change nothing about
--    this database, and it is not this file's to change. A fresh database gets the loose constraint from
--    00014 and then has it dropped and replaced here, in order.
-- ============================================================
ALTER TABLE public.documents DROP CONSTRAINT IF EXISTS documents_contracts_path_tenant_scoped;

-- NOT VALID, deliberately: adding it is then a metadata-only operation that cannot fail on live data,
-- which matters because 00014 was itself added NOT VALID and never validated, so NOTHING has ever proven
-- that the stored rows conform. A NOT VALID CHECK still constrains every future INSERT and UPDATE by
-- every role including service_role — CHECK constraints are not role-bypassable — so the guard is in
-- full force from this statement onward regardless of what validation finds below.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'documents_contracts_path_shape'
  ) THEN
    ALTER TABLE public.documents
      ADD CONSTRAINT documents_contracts_path_shape
      CHECK (
        storage_path NOT LIKE 'contracts/%'
        OR storage_path ~ ('^contracts/' || tenant_id::text ||
             '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|docx)$')
      ) NOT VALID;
  END IF;
END $$;

-- Audit, then validate only if the audit is clean. Validating proves the existing rows conform, which is
-- what lets C assert `convalidated` and what turns "we believe nothing was planted" into a checked fact.
--
-- A violator is NOT auto-repaired, and must not be: it is either a legacy path that a human has to
-- repoint, or evidence of an actual planted row that a human has to investigate. Rewriting either from a
-- migration would destroy the only record of which it was. So the failure mode is a WARNING naming the
-- ids, the constraint stays NOT VALID, and `documents_lockdown_00035` stays false until someone acts.
DO $$
DECLARE
  v_bad BIGINT;
  v_ids TEXT;
BEGIN
  SELECT count(*) INTO v_bad
    FROM public.documents d
   WHERE d.storage_path LIKE 'contracts/%'
     AND d.storage_path !~ ('^contracts/' || d.tenant_id::text ||
           '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|docx)$');

  IF v_bad = 0 THEN
    ALTER TABLE public.documents VALIDATE CONSTRAINT documents_contracts_path_shape;
    RAISE NOTICE 'documents_contracts_path_shape validated: every stored contracts/ path conforms.';
  ELSE
    SELECT string_agg(t.id::text, ', ') INTO v_ids FROM (
      SELECT d.id
        FROM public.documents d
       WHERE d.storage_path LIKE 'contracts/%'
         AND d.storage_path !~ ('^contracts/' || d.tenant_id::text ||
               '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|docx)$')
       ORDER BY d.created_at
       LIMIT 20
    ) t;
    RAISE WARNING USING MESSAGE = format(
      '%s documents row(s) violate documents_contracts_path_shape; constraint left NOT VALID. '
      'Inspect these ids (first 20): %s. Repair or remove them by hand, then re-run 00035.', v_bad, v_ids);
  END IF;
END $$;

-- ============================================================
-- C. Make a partial application VISIBLE.
--
--    Modelled on profiles_update_locked_down() (00028 C), including its idea that a too-BROAD revoke must
--    be caught as well as a missing one: this feature needs SELECT and DELETE to survive, and a
--    well-meaning `REVOKE ALL` would blank the documents tab and silently break right-to-erasure without
--    tripping any test that only asks whether the write privileges are gone.
--
--    Asserted here as BEHAVIOUR rather than existence, because `documents` has been in the schema since
--    00001 and this migration adds no column — nothing about the table's shape reveals whether the
--    lockdown landed. Wire as `documents_lockdown_00035` in /api/health.
--
--    WHAT IT DELIBERATELY CANNOT SEE, stated so nobody reads green as more than it means:
--      • a grant to a role other than anon/authenticated/PUBLIC — a custom role named in a JWT `role`
--        claim would be invisible here;
--      • whether RLS is still enabled on the table and 00001's four policies still exist;
--      • anything about storage.objects policies or the bucket's public/private flag — another table in
--        another schema;
--      • whether parseContractObjectKey is actually CALLED by the three routes. A TypeScript regression
--        that drops the call is completely invisible to SQL. That is precisely why both ends are fixed:
--        the CHECK is what makes such a regression non-exploitable;
--      • a row whose tenant_id is itself wrong. The CHECK ties the path to tenant_id, not to reality;
--        RLS and the service-role insert path are what keep tenant_id honest;
--      • the LIKE tests on pg_get_constraintdef are text assertions, not executions. An expression
--        containing those substrings but semantically weaker would pass. A genuinely behavioural probe
--        would INSERT a traversal row inside a sub-transaction and catch check_violation, but it needs a
--        valid tenant_id/uploaded_by pair to clear the NOT NULL FKs, it fires set_tenant_id, and it
--        writes-then-aborts inside a health check. Rejected as not worth it; the gap is stated instead.
-- ============================================================
CREATE OR REPLACE FUNCTION public.documents_storage_path_locked_down()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
DECLARE
  v_write     BOOLEAN;  -- table-level INSERT/UPDATE for either user-facing role
  v_col_write BOOLEAN;  -- column-level INSERT/UPDATE on the two columns that carry the vulnerability
  v_select    BOOLEAN;  -- still readable
  v_delete    BOOLEAN;  -- still deletable
  v_writer    BOOLEAN;  -- service_role can still INSERT, i.e. uploads still work
  v_shape     BOOLEAN;  -- the strict CHECK, by name AND by expression AND validated
  v_loose     BOOLEAN;  -- 00014's superseded CHECK must be gone
BEGIN
  -- Neither user-facing role may write the table at all. has_table_privilege is INHERITANCE-AWARE, so a
  -- lingering GRANT … TO PUBLIC would still make this true — which is exactly what a probe should notice.
  SELECT bool_or(has_table_privilege(r, 'public.documents', p))
    INTO v_write
    FROM unnest(ARRAY['anon', 'authenticated']) AS r,
         unnest(ARRAY['INSERT', 'UPDATE'])      AS p;

  -- A table-level revoke does not remove a column-level grant, so ask about the two columns directly.
  SELECT bool_or(has_column_privilege(r, 'public.documents', c, p))
    INTO v_col_write
    FROM unnest(ARRAY['anon', 'authenticated'])       AS r,
         unnest(ARRAY['storage_path', 'tenant_id'])   AS c,
         unnest(ARRAY['INSERT', 'UPDATE'])            AS p;

  -- ...and the two verbs the product genuinely uses must SURVIVE.
  SELECT has_table_privilege('authenticated', 'public.documents', 'SELECT') INTO v_select;
  SELECT has_table_privilege('authenticated', 'public.documents', 'DELETE') INTO v_delete;

  -- The writer must survive too. A probe that only checks what was TAKEN AWAY reports green on a database
  -- where somebody widened the revoke — `REVOKE ALL ON public.documents FROM PUBLIC` also strips
  -- service_role — and every contract upload would then fail at upload/route.ts's insert while this
  -- function still said the lockdown was correctly in force. A lockdown is two claims, not one: the
  -- attacker cannot write, AND the legitimate writer still can.
  SELECT has_table_privilege('service_role', 'public.documents', 'INSERT') INTO v_writer;

  -- The CHECK half. By NAME, so 00014's loose LIKE cannot satisfy it. By EXPRESSION, so a hand-edited
  -- weak body wearing the right name cannot either — the two fragments matched are the tail of the uuid
  -- pattern and the extension alternation, i.e. the parts that only an anchored full-shape regex has.
  -- And VALIDATED, so green additionally means no stored row violates it.
  --
  -- ⚠️ If the regex in B is ever reworded, update these two LIKE fragments with it, or the probe goes
  -- back to reporting green for a weaker constraint — the failure 00033 E exists to end.
  SELECT EXISTS (
    SELECT 1
      FROM pg_constraint c
      JOIN pg_class     t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
     WHERE n.nspname = 'public'
       AND t.relname = 'documents'
       AND c.conname = 'documents_contracts_path_shape'
       AND c.contype = 'c'
       AND c.convalidated
       AND pg_get_constraintdef(c.oid) LIKE '%[0-9a-f]{12}%'
       AND pg_get_constraintdef(c.oid) LIKE '%(pdf|docx)%'
  ) INTO v_shape;

  -- 00014's constraint must be ABSENT. Its presence alongside the strict one is not exploitable — both
  -- would have to pass, and the strict one is strictly stronger — but it is the one automatic signal
  -- available that 00014 has been re-applied after 00035 and that the file chain now disagrees about this
  -- object. Since this file cannot harden 00014, this assertion IS the mitigation for that. The fix when
  -- it trips is to re-run 00035, whose first statement in B drops it.
  SELECT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'documents_contracts_path_tenant_scoped'
  ) INTO v_loose;

  RETURN (v_write     IS NOT TRUE)
     AND (v_col_write IS NOT TRUE)
     AND v_select
     AND v_delete
     AND v_writer
     AND v_shape
     AND (v_loose IS NOT TRUE);
END;
$$;
REVOKE ALL ON FUNCTION public.documents_storage_path_locked_down() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.documents_storage_path_locked_down() TO service_role;
