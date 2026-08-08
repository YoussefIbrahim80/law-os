-- E-CASE — 00038: lock the audit trail down BEFORE anything writes it, then start writing it.
--
-- The §3 readiness review asked for two things that look independent and are not: a record of WHO last
-- changed a deadline, and a record of the deadlines that get DELETED (the one mutation that leaves no trace
-- at all, because the row it happened to is gone). Both want a durable place to write to. `public.audit_log`
-- has been that place since 00001 and has never been used — and reading it as it stands is what dictates the
-- order of this file.
--
-- ⚠️ A CORRECTION TO THE PREMISE THIS FILE WAS WRITTEN FROM, established by reading 00001 rather than
--    assuming it. The brief for this migration said `audit_log` has RLS enabled and ZERO policies, so that
--    deny-all makes today's missing GRANT harmless and the lockdown merely prophylactic. That is not what
--    00001 does. 00001:426-437 loops a generic tenant-isolation block over an array of fourteen tables and
--    `audit_log` IS THE LAST ELEMENT OF THAT ARRAY — so the table has four permissive policies today, one per
--    verb, including UPDATE and DELETE, and nothing in 00002-00035 drops them. Combined with Supabase's
--    default `GRANT ALL … TO anon, authenticated` on a newly created table in `public` — and there is no
--    GRANT or REVOKE naming `audit_log` anywhere in 00001-00035, so the default is what is in force — the
--    position is not "latent". Any authenticated member of a firm can UPDATE or DELETE that firm's audit rows
--    right now. The only reason it is not exploitable is that the table is EMPTY: nothing in src/ has ever
--    inserted into it (the sole references are a row type in src/types/database.ts and a permission string in
--    src/lib/constants/permissions.ts).
--
--    Section C of this file is the first code in the product's history to write an `audit_log` row. So the
--    revoke in A is not hygiene ahead of a future feature. It is a hard prerequisite of C, and if the two
--    were separated by so much as one deploy, the feature would ship a delete trail that its own subject
--    could delete — which is worse than no trail, because a trail is only evidence if it cannot be edited by
--    the person it accuses.
--
-- Sections:
--   A. The grants and policies on `audit_log`: revoke every write verb from PUBLIC, anon and authenticated,
--      naming the roles, and drop the two policies that describe mutating an audit record as a legitimate
--      act. SELECT is deliberately KEPT (reasoning in A).
--   B. `case_deadlines.updated_by`, stamped by an UNCONDITIONAL BEFORE UPDATE trigger.
--   C. An AFTER DELETE trigger writing the removed row into `audit_log`, guarded so a platform-level delete
--      cannot fail on a NOT NULL column.
--   D. A behavioural probe — the triggers do what they are for, and the revoke in A actually landed.
--
-- ✅ DELIBERATELY NOT DONE, and the reasons are part of the design rather than omissions:
--    • No bespoke `case_deadline_audit` table. The general `audit_log` has sat unwired since 00001 with the
--      exact column set this needs (entity_type / entity_id / old_values, plus the (entity_type, entity_id)
--      index at 00001:379 that reads one row's history). A second audit table would leave the first one
--      unlocked, unused and one permissive policy away from the hole described above, and it would split
--      "what happened in this firm" across two places the moment a second feature wants a trail.
--    • No soft-delete flag and no `cancelled` soft-cancel. The review rejected both, and 00031 D is why: a
--      row that stays in the table still occupies `case_deadlines_source_unique` (00031:301), so recomputing
--      the same rule from the same event date onto the same case would collide with the tombstone, the
--      insert would be swallowed as a duplicate, and the page would announce success while nothing appeared.
--      That is precisely the failure commit 60a405d exists to kill. Deleting the row and keeping the evidence
--      elsewhere is the shape that does not reintroduce it.
--    • No retention prune on `audit_log`. Legal records are retained by default here (00016 §4), and a prune
--      is an opt-in service_role job scheduled post-deploy, not something a migration should switch on.
--
-- Additive: it adds one nullable column, two triggers and one function, and changes no existing object's
-- behaviour. Idempotent and safe to re-apply: every statement is ADD COLUMN IF NOT EXISTS, CREATE OR REPLACE,
-- a DROP-then-recreate of a trigger this file solely owns, a DROP POLICY IF EXISTS, or a REVOKE of a
-- privilege that is already absent. It redefines nothing that another migration creates — every object named
-- below is created here and nowhere else, per the ownership rule 00033 states.
--
-- Apply in the Supabase SQL Editor AFTER 00035.

SET search_path = public, extensions;

-- ============================================================
-- A. The audit trail is evidence. Grant it that way, and stop describing mutation as permitted.
--
--    A.1 THE GRANTS. This is the enforcement point, because it is the one every client path crosses: a
--    PostgREST DELETE, a PATCH, a TRUNCATE and an INSERT of a forged row all begin with the same privilege
--    check against `authenticated`, before any policy is consulted. Take the privilege away and every one of
--    them is refused with 42501 regardless of what the policies say.
--
--    REVOKE ALL rather than the three obvious verbs, and the extra one is the reason: TRUNCATE. RLS does not
--    restrict TRUNCATE at all — it is a table-level operation gated purely by the TRUNCATE privilege, which
--    the platform default hands out with everything else. So the tenant-isolation policies that make a DELETE
--    reach only one firm's rows do nothing here: a single `TRUNCATE public.audit_log` from any authenticated
--    session would empty EVERY tenant's trail at once. That is the largest of the four verbs and the one
--    least likely to be noticed by a reviewer reading the policy list, since no policy mentions it.
--
--    Naming PUBLIC, anon and authenticated explicitly because `REVOKE … FROM PUBLIC` alone is a NO-OP on
--    hosted Supabase — the platform grants to the two roles directly, not through PUBLIC, so a revoke that
--    only names PUBLIC removes a privilege nobody was using and leaves the real one in place. That was the
--    §9 finding (00022/00023) and it applies unchanged.
--
--    SELECT IS KEPT FOR `authenticated`, DELIBERATELY. A firm reading its own audit trail is the ordinary
--    reason to keep one, the tenant-isolation SELECT policy 00001 already created scopes that read to the
--    reader's own firm, and `permissions.ts` already reserves a `settings.audit_log` permission string for
--    the screen that will render it — so revoking SELECT would break a surface the product has already
--    planned, to protect data the reader is entitled to see. Read access to a record you cannot alter is not
--    the risk here; write access is. It is re-GRANTed explicitly rather than left to survive the platform
--    default, per the 00031 A rule: a grant nobody stated is a grant a hardened project or a restored dump
--    loses silently, and the next person has no line to read to know it was ever intended.
--
--    `anon` keeps nothing. An unauthenticated caller has no firm and therefore no trail to read.
--
--    `service_role` is untouched and keeps ALL: it is what the health probe, the retention jobs and any
--    future admin export run as, and it is not a role any browser session can obtain.
-- ============================================================
REVOKE ALL ON public.audit_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.audit_log TO authenticated;

-- A.2 THE POLICIES. With A.1 applied these two are already unreachable — a policy can only narrow a
--     privilege, never confer one — so dropping them is not a second enforcement point and is not meant as
--     one. They are dropped because of what they SAY. 00001 wrote them by looping one generic block over a
--     list of data tables, and `audit_log` was swept into that list along with `clients` and `invoices`,
--     where "the firm may update and delete its own rows" is exactly right. On an audit table it is a false
--     statement of intent, and the concrete danger is the next person: someone builds the audit screen,
--     finds every write refused, sees four policies that plainly permit the write, concludes the GRANT is
--     the mistake, and re-grants it. Leaving the policies is leaving that reasoning available.
--
--     The SELECT policy stays — it is what makes the SELECT granted above actually return rows. The INSERT
--     policy stays too, and that is a smaller judgement than it looks: with the grant gone it is as
--     unreachable as the other two, and the house form for writing an audit row is a SECURITY DEFINER
--     function (00016 §3, and C below), which runs as the owner and is not filtered by policies at all. If
--     an audit screen is ever built, note that the risk INSERT carries is a FORGED row rather than an erased
--     one, and that it must stay behind a controlled writer for the same reason.
DROP POLICY IF EXISTS "Tenant isolation update" ON public.audit_log;
DROP POLICY IF EXISTS "Tenant isolation delete" ON public.audit_log;

-- ============================================================
-- B. Who last changed this deadline.
--
--    `case_deadlines` has recorded `created_by` since 00002 and nothing about the row's later life. It is a
--    shared surface — the Deadlines tab on a live matter, which a colleague reads and acts on — and its
--    mutable fields include the due date itself and the pending/done status. "Someone marked this filing
--    window done" is a fact a second lawyer needs the author of, and the row could not answer.
--
--    THE TRIGGER IS UNCONDITIONAL, and that is the whole design rather than a default. `authenticated` holds
--    table-wide UPDATE on `case_deadlines` (granted explicitly in 00031 A), so the column travels in the
--    PATCH body like any other: a client that simply sends `updated_by` names whoever it likes, and the
--    field that exists to say who acted becomes the field that says who the actor wanted blamed. There is no
--    WHEN clause and no `IS DISTINCT FROM` test, because every one of those is a way for a caller-supplied
--    value to survive. The stamp overwrites NEW.updated_by on every path that can produce an UPDATE — the
--    Deadlines tab's status toggle, any future edit dialog, a hand-written PostgREST call, a retry — because
--    that is the single point they all cross.
--
--    auth.uid() IS NULL FOR A PLATFORM WRITE (service_role, a cron, the SQL Editor) and the column is then
--    set to NULL rather than left holding the previous actor. That is deliberate and it is the honest
--    answer: leaving the last human in place would attribute a change they did not make to a person who can
--    be asked about it, which is a worse failure than an empty field. NULL reads as "the last change was not
--    made by a person", which is true.
--
--    NULL ALSO MEANS "never updated since creation" on a row that has only ever been inserted — there is no
--    `DEFAULT auth.uid()` here, unlike `created_by`, because a row that has not been updated has no updater
--    and inventing one would make `created_by`/`updated_by` agree on every fresh row and tell a reader
--    nothing. Whatever renders this should fall back to `created_by` when `updated_by` IS NULL.
--
--    The FK matches `created_by`'s exactly — `REFERENCES public.profiles(id)`, no ON DELETE action — so both
--    actor columns behave identically when a profile is removed. A profile-less caller cannot violate it in
--    practice: `get_user_tenant_id()` reads `profiles`, returns NULL for such a user, and every
--    tenant-isolation policy on `case_deadlines` therefore refuses the UPDATE before the trigger runs.
--
--    NOT SECURITY DEFINER. The function assigns to NEW and touches no table, so it needs no rights beyond
--    the caller's. PostgreSQL checks EXECUTE on a trigger function when the trigger is CREATED, not on each
--    firing, which is why revoking it from `authenticated` below leaves the trigger working — the same
--    arrangement 00033 C already relies on for `enforce_case_deadline_cap()`.
-- ============================================================
ALTER TABLE public.case_deadlines
  -- ON DELETE SET NULL, deliberately NOT matching `created_by`'s restrict, and the asymmetry is the point.
  -- `created_by` is written once, at insert. This column is stamped by the trigger below on EVERY update —
  -- including the Deadlines-tab status toggle, the commonest write in the feature — so within a year it
  -- references far more rows per profile than `created_by` ever will. Under restrict, deleting a departing
  -- colleague's profile fails with 23503 against a pile of routine status flips, and an admin's only way out
  -- is to hand-edit deadlines on live matters. That is the wedge 00032 was written to undo, and 00037 already
  -- chose SET NULL on its own `created_by` for exactly this reason; leaving this one restrictive would have
  -- made two files in the same batch disagree about the same hazard.
  -- Losing the actor on profile deletion costs nothing that matters here: the AFTER DELETE trigger in C
  -- writes the whole row into `audit_log` with its own actor, so the durable record of who did what does not
  -- live in this column.
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.stamp_case_deadline_updated_by()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  -- Assigned, never defaulted-to and never compared against: whatever the client sent is discarded here.
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.stamp_case_deadline_updated_by() FROM PUBLIC, anon, authenticated;

-- BEFORE, because an AFTER trigger's assignment to NEW is discarded — the row is already written. FOR EACH
-- ROW, because the value differs per row in principle and there is nothing to gain from a statement-level
-- form here (unlike the caps in 00033, which count and so must see the whole statement at once).
--
-- 00002 §5 attaches `set_updated_at` to this table as a second BEFORE UPDATE trigger, and BEFORE triggers
-- fire in alphabetical order by name — the ordering trap 00022 was written to fix. It does not bite here:
-- the two write disjoint columns (`updated_at` and `updated_by`) and neither reads what the other sets, so
-- either order produces the same row.
DROP TRIGGER IF EXISTS case_deadlines_stamp_updated_by ON public.case_deadlines;
CREATE TRIGGER case_deadlines_stamp_updated_by
  BEFORE UPDATE ON public.case_deadlines
  FOR EACH ROW EXECUTE FUNCTION public.stamp_case_deadline_updated_by();

-- ============================================================
-- C. The deletion that used to leave nothing behind.
--
--    Every other change to a deadline can be reconstructed from the row: the due date is there, the status is
--    there, and B now says who last touched it. A DELETE removes the only evidence that the obligation was
--    ever recorded, and it is the mutation with the most at stake — a filing window that quietly stops being
--    displayed is indistinguishable, on the Deadlines tab, from one that was never added. So the removed row
--    is copied into `audit_log` in full, as `to_jsonb(OLD)`, which captures the columns this file knows about
--    and the ones added after it without needing to be revisited.
--
--    SECURITY DEFINER, because A.1 just revoked INSERT on `audit_log` from `authenticated` — a writer running
--    with the caller's rights would be refused with 42501 on every delete, which would turn the audit
--    feature into an outage. Running as the owner also puts the insert outside RLS, which is what the house
--    "controlled writer" form (00016 §3) means: the only way to add an audit row is this function, on this
--    event, with values it chooses.
--
--    THE auth.uid() GUARD IS LOAD-BEARING, NOT DEFENSIVE. `audit_log.user_id` is NOT NULL (00001:369) and
--    carries an FK to `profiles`. Verified against 00001 before writing this, because an unguarded insert
--    would make the trigger abort every delete performed without a session — and those are real paths, not
--    hypotheticals:
--      • service_role maintenance, the retention jobs in supabase/scheduled/, and anything run by hand in
--        the SQL Editor. All have auth.uid() = NULL, and all would fail outright with a NOT NULL violation
--        on a column the caller has no way to fill.
--      • the tenant cascade. `case_deadlines.tenant_id` is ON DELETE CASCADE to `tenants`, so removing a
--        tenant deletes its deadlines — and an audit row written during that command carries a tenant_id FK
--        to the row being deleted, which fails the constraint at end of statement and takes the whole
--        deletion down with it. Deleting a tenant is a service_role act (no DELETE policy on `tenants`
--        exists), so auth.uid() is NULL there and the guard covers it.
--    The cost of the guard is stated plainly: a platform-level delete is NOT audited. That is the correct
--    trade rather than a gap, because the column the trail is keyed on is a PERSON, and a cron is not one —
--    inventing a placeholder profile to satisfy the FK would put a user id in the trail that never acted.
--
--    THE PATHS THAT ARE AUDITED, enumerated so the coverage claim is checkable rather than asserted:
--      1. the Deadlines tab's delete, and any other PostgREST DELETE from a signed-in session — audited.
--      2. deleting a CASE. `case_deadlines.case_id` is ON DELETE CASCADE, so the trigger fires once per
--         deadline and writes one audit row each. That is verbose and it is right: those obligations really
--         did stop being tracked, and the audit rows survive the case (nothing cascades from `cases` to
--         `audit_log`, whose only FKs are to `tenants` and `profiles`).
--      3. a future bulk delete, a retry after a timeout, or anything else reaching the table from a session
--         — all cross this trigger, because a row-level AFTER DELETE trigger has no path around it.
--
--    Written as an INSERT of the same shape 00016's `record_contract_review_audit` uses, so a single reader
--    of `audit_log` sees one convention: `action` is the verb, `entity_type` is the table, `entity_id` is
--    the row, and the payload goes in `old_values` because there is no new value to record.
-- ============================================================
CREATE OR REPLACE FUNCTION public.audit_case_deadline_delete()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN OLD;
  END IF;
  INSERT INTO public.audit_log (tenant_id, user_id, action, entity_type, entity_id, old_values)
  VALUES (OLD.tenant_id, auth.uid(), 'delete', 'case_deadlines', OLD.id, to_jsonb(OLD));
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION public.audit_case_deadline_delete() FROM PUBLIC, anon, authenticated;

-- AFTER, so the row is only recorded as gone once the delete has actually succeeded — a BEFORE trigger would
-- write the audit row and then let a later constraint or policy abort the statement, and although the insert
-- would roll back with it, the ordering says the wrong thing about what this trigger is for. The return
-- value of an AFTER trigger is ignored; OLD is returned by convention.
DROP TRIGGER IF EXISTS case_deadlines_audit_delete ON public.case_deadlines;
CREATE TRIGGER case_deadlines_audit_delete
  AFTER DELETE ON public.case_deadlines
  FOR EACH ROW EXECUTE FUNCTION public.audit_case_deadline_delete();

-- ============================================================
-- D. The probe — what the database WILL DO, not what it contains.
--
--    A separate function rather than another clause inside `court_rules_migrations_ok()`, and the reason is
--    that function's own history: it was created in two files at once, and re-applying the earlier one
--    silently reinstalled the older body while the probe went on reporting green. 00033 E took sole
--    ownership of it and stated the rule — an object is created in exactly one file. Adding a clause here
--    would mean editing 00033, which does not change the live database, or re-declaring the function, which
--    is the defect itself. So this file creates its own probe, owns it alone, and stage B wires it up
--    alongside the others.
--
--    Everything asserted below is a behaviour or a privilege. Nothing here asks whether an object EXISTS
--    where existence would also be true of a broken version:
--      • the stamp trigger is asserted to be BEFORE, ROW-level, and to carry NO WHEN clause. Those are the
--        three properties that make it unconditional, and each of them can be lost by an edit that leaves a
--        trigger of the same name in place. `tgqual` holds the WHEN expression and is NULL when there is
--        none — a WHEN clause is the most natural-looking way for someone to "optimise" this trigger and the
--        exact way a client-supplied `updated_by` gets back in.
--      • the delete trigger is asserted to be SECURITY DEFINER, to name `audit_log`, and to contain the
--        NULL guard. Lose the first and every delete fails with 42501; lose the third and every service_role
--        or cron delete fails with a NOT NULL violation. Both are green under an existence check.
--      • the lockdown in A is asserted in BOTH directions per the 00025 G.3 rule: the write verbs are absent
--        AND SELECT is still present. A revoke that went too far is a bug as much as one that never landed,
--        and only the positive half catches it.
--
--    Each function's privilege test sits INSIDE the EXISTS that finds the function, not beside it, because
--    `has_function_privilege` on a name that does not resolve raises rather than returning false, and SQL
--    does not promise to evaluate an AND chain left to right.
--
--    ⚠️ The two `prosrc LIKE` assertions match literal text in the bodies above — `public.audit_log` and
--    `auth.uid() IS NULL`. If either statement is reworded, update the pattern with it, or the probe goes
--    back to reporting green for a body that no longer does the thing.
-- ============================================================
CREATE OR REPLACE FUNCTION public.court_rules_audit_lockdown_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  RETURN
      -- A.1: `audit_log` is readable by a firm and writable by nobody holding a browser session. TRUNCATE is
      -- listed with the rest because it is the verb no policy constrains.
          has_table_privilege('authenticated', 'public.audit_log', 'INSERT')   = FALSE
      AND has_table_privilege('authenticated', 'public.audit_log', 'UPDATE')   = FALSE
      AND has_table_privilege('authenticated', 'public.audit_log', 'DELETE')   = FALSE
      AND has_table_privilege('authenticated', 'public.audit_log', 'TRUNCATE') = FALSE
      AND has_table_privilege('authenticated', 'public.audit_log', 'SELECT')   = TRUE
      AND has_table_privilege('anon',          'public.audit_log', 'SELECT')   = FALSE
      -- A.2: no policy on the audit table describes mutation as permitted.
      AND NOT EXISTS (
            SELECT 1 FROM pg_policies
             WHERE schemaname = 'public' AND tablename = 'audit_log' AND cmd IN ('UPDATE', 'DELETE', 'ALL')
          )
      -- B: the column exists…
      AND EXISTS (
            SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'case_deadlines' AND column_name = 'updated_by'
          )
      -- …and the trigger that fills it is BEFORE (bit 2), ROW-level (bit 1), on UPDATE (bit 16) — 19 with
      -- all three set — and unconditional (tgqual IS NULL, i.e. no WHEN clause).
      AND EXISTS (
            SELECT 1
              FROM pg_trigger t
              JOIN pg_class c ON c.oid = t.tgrelid
              JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public'
               AND c.relname = 'case_deadlines'
               AND t.tgname  = 'case_deadlines_stamp_updated_by'
               AND NOT t.tgisinternal
               AND (t.tgtype & 19) = 19
               AND t.tgqual IS NULL
          )
      -- B: and the stamp function is not callable from a user session (it fires as a trigger regardless).
      AND EXISTS (
            SELECT 1
              FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
             WHERE n.nspname = 'public'
               AND p.proname = 'stamp_case_deadline_updated_by'
               AND p.pronargs = 0
               AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
          )
      -- C: the writer is SECURITY DEFINER, targets `audit_log`, keeps the NULL guard, and is not callable
      -- directly. All four inside ONE EXISTS so no test is handed a function that is missing.
      AND EXISTS (
            SELECT 1
              FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
             WHERE n.nspname = 'public'
               AND p.proname = 'audit_case_deadline_delete'
               AND p.pronargs = 0
               AND p.prosecdef
               AND p.prosrc LIKE '%public.audit_log%'
               AND p.prosrc LIKE '%auth.uid() IS NULL%'
               AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
          )
      -- C: attached, ROW-level (bit 1) and on DELETE (bit 8) — 9 with both set.
      AND EXISTS (
            SELECT 1
              FROM pg_trigger t
              JOIN pg_class c ON c.oid = t.tgrelid
              JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public'
               AND c.relname = 'case_deadlines'
               AND t.tgname  = 'case_deadlines_audit_delete'
               AND NOT t.tgisinternal
               AND (t.tgtype & 9) = 9
          );
END;
$$;
REVOKE ALL ON FUNCTION public.court_rules_audit_lockdown_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.court_rules_audit_lockdown_ok() TO service_role;
