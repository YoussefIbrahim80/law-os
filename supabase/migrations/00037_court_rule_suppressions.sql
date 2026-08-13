-- E-CASE — 00037: a firm can retire a built-in court rule it knows to be wrong.
--
-- The verified UAE corpus is BUILT-IN: 150 rules across seven court systems, defined bilingually in
-- src/lib/court-rules-catalogue.ts, deliberately in code rather than seeded per tenant (00031's "WHY THERE
-- IS NO SEED HERE" — a seed covers the firms that exist the day it runs and silently misses every firm
-- created afterwards). That decision is still the right one, and it has one consequence nobody costed at the
-- time: the corpus is READ-ONLY to the people who use it. A firm that finds an error in a shipped rule can
-- add a corrected rule of its own alongside it and cannot remove the wrong one.
--
-- 🔢 THE COUNT WAS 46 WHEN THIS FILE WAS WRITTEN AND IS 150 NOW (§3.1's coverage pass, which also added the
-- seventh court system). Restated here rather than left stale because E below REASONS FROM IT when choosing
-- the per-tenant cap, and a stale premise in a sizing argument is the version of "out of date" that gets
-- reused. Nothing about the applied schema changes with the number — this is a comment, and 00037 does not
-- need re-running.
--
-- What that produces on the page today is worse than a missing feature. The built-in renders ABOVE the firm's
-- correction (the merged list puts the official corpus first) and carries no "Firm rule" badge, while the
-- correction carries one — so of the two contradictory rules on screen, the WRONG one reads as the
-- authoritative one and the right one reads as somebody's private note. The only fix available is a code
-- change and a deploy, on a product whose whole claim is that the firm's own reference database is real.
--
-- This migration adds the missing verb. `court_rule_suppressions` records that a tenant has retired one
-- built-in rule, and WHY:
--
--   A. The table, its constraints, and why `reason` is NOT NULL.
--   B. RLS and the tenant stamp — the same shape as every other table this feature owns.
--   C. Grants. UPDATE is revoked from the roles BY NAME, so a stated reason cannot be rewritten later.
--   D. The admin gate, on EVERY verb that reaches the state — not just the one with a button.
--   E. The per-tenant cap, statement-level, in the 00033 style.
--   F. A behavioural probe.
--
-- WHY A REASON IS MANDATORY, AND WHY THERE IS NO SEPARATE "REPORT A PROBLEM": a suppression without a reason
-- is an unexplained hole in the reference list — the next lawyer sees a rule missing, cannot tell whether it
-- was retired deliberately or lost, and has no way back to the person who decided. Requiring the reason makes
-- the suppression self-documenting on the card AND makes the row a bug report against the shipped corpus in
-- the same stroke. Two mechanisms for one intention is how the product ends up with a "report a problem"
-- dialog nobody fills in and a corpus nobody trusts; one mechanism, required at the point of use, is how the
-- corpus actually gets corrected. The rows are the backlog for the next catalogue revision.
--
-- WHY SUPPRESS AND NOT DELETE, and why the row is not a tombstone in `court_rules`: a built-in has no
-- database row to delete. The suppression is a tenant-scoped OVERLAY on a global constant, which is why its
-- key is the catalogue's stable string key ('dubai/d1') and not a UUID. Stage B keeps the rule VISIBLE and
-- searchable but muted, showing the firm's reason, with Calculate and Add-to-case ABSENT rather than
-- disabled — the precedent set at court-rules/page.tsx:998, where a control that can never succeed is not
-- rendered at all instead of being rendered dead. Hiding the rule outright was considered and rejected: a
-- lawyer who has been told about a rule by a colleague or a court needs to find it and read why this firm
-- stopped relying on it, and a rule that vanishes from search teaches nothing.
--
-- ⚠️ `REVOKE … FROM PUBLIC` alone is a NO-OP on hosted Supabase (the 00022 correction): the platform grants
--    directly to anon/authenticated, and revoking from PUBLIC does not remove a direct role grant. Every
--    REVOKE below names anon and authenticated explicitly, and F asserts the ABSENCE of the privilege rather
--    than trusting that the statement did anything.
-- ⚠️ THIS FILE DOES NOT TOUCH `court_rules_migrations_ok()`. That probe is contested territory — it was
--    created in 00031 and again in 00032, corrected into 00033's sole ownership, and 00036 (which ships
--    alongside this file) takes ownership of it again in order to assert its own provenance columns. Every
--    one of those hand-overs happened because a later file did CREATE OR REPLACE on an object an earlier
--    file still creates, which is the defect this branch has now paid for four times. Adding this
--    migration's assertions there would make 00037 the third live claimant on one function, and closing
--    that properly means DELETING the block from the earlier file — which is not this file's to edit and
--    would change no live database anyway. So 00037 defines its own probe, `court_rule_suppressions_ok()`,
--    created only here and asserting only this file's objects, with a health key of its own. See F.
--
--    Consequently this file and 00036 are independent in both directions: neither creates an object the
--    other creates, and their apply order does not matter. 00036's own ⛔ still stands — do not re-run 00033
--    after 00036 — but nothing here is affected by it either way.
--
-- Additive + idempotent, and safe to re-apply. Depends only on 00002 (`set_tenant_id`, `get_user_tenant_id`,
-- `profiles`) and on 00031's feature conventions; it depends on nothing in 00034–00036. Apply in the Supabase
-- SQL Editor in numeric order.

SET search_path = public, extensions;

-- ============================================================
-- A. The table.
--
--    Deliberately narrow. There is no `is_active`, no `restored_at` and no soft delete: a suppression is
--    either in force or it is not, and "restore the rule" is DELETE of this row. The alternative — a boolean
--    that the page toggles — is the shape that gave §5 a stored progress percentage disagreeing with its own
--    step list, because it invents a second place for one fact to live.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.court_rule_suppressions (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id  UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,

  -- The catalogue's stable key, e.g. 'dubai/d1'. NOT a foreign key and NOT a UUID: the corpus is code, so
  -- there is nothing to reference. `court_rule_calcs.builtin_rule_key` already stores exactly this, for the
  -- same reason and in the same form.
  builtin_rule_key TEXT NOT NULL,

  -- Required, and required in the DATABASE rather than only in the dialog, because the dialog is one path of
  -- two — the other being any direct PostgREST call with the public anon key, which is this app's threat
  -- model and the reason every rule in this feature is enforced here (the §5 canon).
  reason TEXT NOT NULL,

  created_by UUID DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- One suppression per rule per firm. This is the whole uniqueness story of the table, and it doubles as
  -- the index the only read this feature issues needs — `tenant_id` is its leading column, so
  -- "this firm's suppressions" is an index scan without a second index. 00033 D is the reason no extra
  -- index is created here: an index whose comment describes a query nobody sends is a trap for whoever
  -- tunes this next, and the query this feature sends carries no predicate beyond the tenant.
  CONSTRAINT court_rule_suppressions_unique UNIQUE (tenant_id, builtin_rule_key),

  -- The key must LOOK like a catalogue key. Every key in src/lib/court-rules-catalogue.ts is
  -- `<jurisdiction>/<short id>` — all 150 of them, 'abudhabi/a1' first and 'sharjah/s6' last in sort order,
  -- the longest being 'abudhabi/ps15' at 13 characters, comfortably inside the 64 below — and the SLASH is
  -- what carries the protection: a UUID has none, so this also refuses a firm rule's id being filed here —
  -- which would be a silent no-op, since a firm rule is deleted rather than suppressed and nothing would
  -- ever read the row again. That is the same "a UUID has no slash" property `DisplayRule.key` already
  -- relies on to keep built-in and firm identities from colliding.
  --
  -- The character class is wider than today's corpus needs (hyphens and digits on both sides) on purpose:
  -- the constraint exists to exclude a UUID and junk, not to pin the catalogue's naming scheme, and a
  -- CHECK that has to be migrated every time somebody names a rule 'ras-al-khaimah/rak1' is a constraint
  -- that will eventually be dropped rather than widened. 64 characters matches the bound
  -- `court_rule_calcs_len` already puts on the very same value.
  CONSTRAINT court_rule_suppressions_key_shape
    CHECK (builtin_rule_key ~ '^[a-z0-9-]+/[a-z0-9-]+$' AND char_length(builtin_rule_key) <= 64),

  -- NOT NULL is not enough: '' is storable and would render as a card that says a rule was retired and
  -- refuses to say why, which is the state the required reason exists to prevent (the 00025 B lesson, and
  -- the same reason `court_rules_title_present` exists one migration up the chain). The 500-character
  -- ceiling is a bound on something rendered inline on a list card, not on a document.
  CONSTRAINT court_rule_suppressions_reason_present
    CHECK (btrim(reason) <> '' AND char_length(reason) <= 500)
);

COMMENT ON TABLE public.court_rule_suppressions IS
  'A tenant-scoped overlay retiring one BUILT-IN court rule (src/lib/court-rules-catalogue.ts). The corpus is code and has no rows to delete, so a firm that finds an error records it here instead. The required reason is both the explanation rendered on the muted card and the firm''s bug report against the shipped corpus.';
COMMENT ON COLUMN public.court_rule_suppressions.builtin_rule_key IS
  'Stable catalogue key such as ''dubai/d1''. Never a UUID: a firm''s own rule is deleted, not suppressed.';
COMMENT ON COLUMN public.court_rule_suppressions.reason IS
  'Why this firm stopped relying on the rule. Required, immutable, and rendered to every colleague who finds the rule.';

-- ============================================================
-- B. Tenant isolation.
--
--    The house form since 00013: ONE policy, FOR ALL, with WITH CHECK stated EXPLICITLY rather than left to
--    fall back to USING. 00031 A explains why the fallback happens to be safe on `court_rules` and 00028
--    explains the case where it was catastrophic — the difference is whether the USING expression happens to
--    constrain WHAT is written or only WHICH ROW may be written. Relying on that distinction being noticed
--    again is not a security posture, so it is written out.
--
--    `set_tenant_id` stamps the column server-side and only when the client left it NULL; a forged value is
--    then refused by the policy's WITH CHECK. That pairing is what makes tenant_id untrusted-input-safe, and
--    it is the same pairing every other table in this feature uses.
-- ============================================================
ALTER TABLE public.court_rule_suppressions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'court_rule_suppressions'
       AND policyname = 'court_rule_suppressions_tenant_isolation'
  ) THEN
    CREATE POLICY court_rule_suppressions_tenant_isolation ON public.court_rule_suppressions
      FOR ALL USING (tenant_id = public.get_user_tenant_id())
      WITH CHECK (tenant_id = public.get_user_tenant_id());
  END IF;
END $$;

DROP TRIGGER IF EXISTS set_tenant_id ON public.court_rule_suppressions;
CREATE TRIGGER set_tenant_id BEFORE INSERT ON public.court_rule_suppressions
  FOR EACH ROW EXECUTE FUNCTION public.set_tenant_id();

-- ============================================================
-- C. Grants — and the one verb that is deliberately absent.
--
--    A new table in `public` arrives holding Supabase's platform default grant, which is why 00033 A had to
--    REVOKE privileges that 00031 never granted. The REVOKE therefore comes FIRST and takes everything back,
--    including TRUNCATE (which no trigger can intercept — a BEFORE DELETE trigger does not fire on a
--    TRUNCATE, so the only enforcement point for that verb is the grant), and the three verbs the product
--    needs are then granted back explicitly.
--
--    UPDATE IS NOT AMONG THEM, and that is the point of the section rather than an oversight. The reason on
--    a suppression is the firm's account of why it stopped trusting a published rule, read later by
--    colleagues who were not in the room. A reason that can be rewritten after the fact is worth less than
--    no reason at all, in exactly the way 00033 A found the calculation history worth less while any tenant
--    member could PATCH a stored due date. Changing one's mind is expressible: DELETE the suppression and
--    insert a new one, which both go through D's admin gate and both leave `created_by` and `created_at`
--    telling the truth about who decided and when.
--
--    `anon` gets nothing at all. Every read and write here belongs to a signed-in member of a firm.
-- ============================================================
REVOKE ALL ON public.court_rule_suppressions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.court_rule_suppressions TO authenticated;

-- ============================================================
-- D. The admin gate, on every verb that reaches the state.
--
--    Retiring a rule from the firm's reference database is a FIRM-WIDE act: it changes what every colleague
--    sees on a page they rely on, and it removes an obligation from the calculator. That is an admin
--    decision, on the same footing as "which checklist is the firm default" in 00029/00030.
--
--    00030 is why this trigger covers three events and not one. 00029 D put the admin check on BEFORE UPDATE
--    only, which guarded the "Set as default" button and nothing else — a member simply INSERTED a row that
--    was already the default, and it was accepted, proven live against the demo firm. The lesson this branch
--    has now paid for four separate times is to enumerate EVERY path that reaches the state and enforce where
--    they all cross. For this table the paths are:
--
--      • INSERT — the "Retire this rule" dialog, and any direct PostgREST insert. Gated on role here.
--      • DELETE — the "Restore" control, and any direct delete. Gated on role here. Restoring a rule the
--        firm decided to retire is as firm-wide as retiring it, so it is not the lesser act it looks like.
--      • UPDATE — refused OUTRIGHT, for admins too, because of C. C revokes the privilege, so this branch is
--        unreachable from a user session today by design; it is here so that the immutability survives a
--        future migration that re-grants the verb without remembering why it was taken away. A protection
--        that exists in exactly one place is one edit away from not existing.
--      • TRUNCATE — not interceptable by any trigger, and closed by C's REVOKE instead.
--
--    ⚠️ THE UPDATE BRANCH HAS ONE EXEMPTION, AND LEAVING IT OUT WAS A BUG IN THIS FILE'S FIRST DRAFT. It is
--    the 00031→00032 scar exactly: a rule that is true of every INSERT need not be true of every ROW,
--    because a FOREIGN KEY can rewrite a row without anybody issuing a statement against it. `created_by` is
--    `ON DELETE SET NULL`, so deleting a `profiles` row — an ordinary thing, a colleague leaving the firm —
--    makes Postgres UPDATE every suppression that person created. A blanket refusal here would have turned
--    that into a 'CR007' raised from inside the parent DELETE, and the profile would have become
--    undeletable: the identical failure that made a used court rule undeletable and cost 00032. So the
--    branch refuses a CHANGE (00030's shape) rather than the event, and permits precisely the one the FK
--    performs — every other column identical and `created_by` moving TO NULL. Rewriting `created_by` to
--    somebody else's id, which is how you would forge who retired a rule, is not that, and is refused.
--
--    Tenant deletion cascades to this table too, but that path needs no exemption: `tenants` carries RLS
--    with no DELETE policy, so a user session deletes zero rows there and the cascade only ever runs as the
--    service role, where auth.uid() is NULL and the whole gate is skipped.
--
--    NOT SECURITY DEFINER: the function reads the CALLER's own `profiles` row, which the caller can already
--    read under RLS, so it needs no elevation — and 00028 is why reading `profiles.role` is trustworthy at
--    all. Before it, `authenticated` held a table-wide UPDATE grant on `profiles` with no WITH CHECK, so any
--    user could set their own role to 'admin' and pass this exact check. This gate rests on that fix.
--
--    `auth.uid() IS NULL` means the service role or a seed running as owner, which keeps working — the same
--    carve-out 00030 makes, and for the same reason: that is how a future server-side route or a fixture
--    sets up state.
--
--    BEFORE triggers fire ALPHABETICALLY (the 00022 scar), so `guard_suppression_change` runs before
--    `set_tenant_id`. That ordering is harmless here — the guard resolves identity from auth.uid() and reads
--    no column of NEW — and it is the friendlier of the two orders, since a non-admin gets the permission
--    error rather than something downstream.
-- ============================================================
CREATE OR REPLACE FUNCTION public.guard_court_rule_suppression()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'UPDATE' THEN
      -- Anything but the FK's own `created_by` → NULL. Note this is a test on the CHANGE, not on the event:
      -- an UPDATE that alters nothing is not an edit, and the one alteration Postgres itself makes on behalf
      -- of `ON DELETE SET NULL` must pass or a departing colleague's profile can never be deleted.
      IF    NEW.id              IS DISTINCT FROM OLD.id
         OR NEW.tenant_id        IS DISTINCT FROM OLD.tenant_id
         OR NEW.builtin_rule_key IS DISTINCT FROM OLD.builtin_rule_key
         OR NEW.reason           IS DISTINCT FROM OLD.reason
         OR NEW.created_at       IS DISTINCT FROM OLD.created_at
         OR NEW.created_by       IS NOT NULL THEN
        RAISE EXCEPTION 'a court rule suppression is immutable' USING ERRCODE = 'CR007';
      END IF;
      -- Falls through WITHOUT the role check: this is the database's own housekeeping, not a firm decision,
      -- and requiring an admin session for it would wedge the parent DELETE for everyone else.
    ELSIF coalesce((SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()), '') <> 'admin' THEN
      RAISE EXCEPTION 'only an admin may retire or restore a built-in court rule' USING ERRCODE = 'CR006';
    END IF;
  END IF;

  -- OLD is the only assigned record on a DELETE, and returning NULL there would silently cancel the delete.
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_court_rule_suppression() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_suppression_change ON public.court_rule_suppressions;
CREATE TRIGGER guard_suppression_change
  BEFORE INSERT OR UPDATE OR DELETE ON public.court_rule_suppressions
  FOR EACH ROW EXECUTE FUNCTION public.guard_court_rule_suppression();

-- ============================================================
-- E. The per-tenant cap.
--
--    A suppression whose key matches no catalogue entry is INERT — it mutes nothing and renders nothing — so
--    the cap is not protecting the page from a wrong-looking list. It is protecting the read: stage B loads
--    the whole suppression set on every visit to the rules page in order to mute the built-ins, and an
--    unbounded set is a growing cost on a page that has nothing to do with it. 00033 C is the precedent
--    (`case_deadlines` was the one table in this feature that shipped without a ceiling while its two
--    siblings had one each).
--
--    500 matches MAX_FIRM_RULES, which is convenient but not the argument. The argument is that the corpus
--    this table overlays holds 150 rules today; a firm that has retired all of them has stopped using the
--    feature, and 500 leaves headroom for the catalogue to grow into.
--
--    ⚠️ THE CONCLUSION SURVIVED A CHANGE ITS REASONING DID NOT. That sentence read "46 rules today" and
--    "an order of magnitude of headroom" until §3.1 took the corpus to 150, at which point the headroom is
--    3.3x. 500 is still comfortably above the whole corpus, so the CAP does not move — but the margin a
--    future author would reuse when asked "can we raise the corpus again?" is a third of what the old
--    sentence implied, and the right way to answer that question is to re-check this line against
--    BUILT_IN_RULES.length rather than against the adjective. The cap must clear the WHOLE corpus, since
--    retiring every built-in rule is a state one firm can legitimately reach.
--
--    STATEMENT-level with a transition table, not BEFORE-EACH-ROW: a per-row trigger counting existing rows
--    cannot see rows inserted earlier in its own statement, so a bulk insert slips straight past it (the
--    00029 A lesson, restated in 00031 F and again in 00033 B/C).
--
--    REJECTING rather than trimming, which is the opposite of what 00033 B decided for `court_rule_calcs`,
--    and deliberately so. That table fills by ordinary use — one row per Calculate click, forever — so a
--    hard cap there wedged the product permanently and a ring buffer was the honest fix. This table gains a
--    row only when an admin deliberately retires a rule, so reaching 500 is not ordinary use, and silently
--    deleting the OLDEST suppression to make room would un-retire a rule a firm decided was wrong, which is
--    a legal-correctness change made by a trigger nobody asked. Refusing is the safe failure.
-- ============================================================
CREATE OR REPLACE FUNCTION public.enforce_court_rule_suppression_cap()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM public.court_rule_suppressions s
     WHERE s.tenant_id IN (SELECT DISTINCT n.tenant_id FROM newrows n WHERE n.tenant_id IS NOT NULL)
     GROUP BY s.tenant_id
    HAVING count(*) > 500
  ) THEN
    RAISE EXCEPTION 'too many suppressed court rules' USING ERRCODE = 'CR005';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_court_rule_suppression_cap() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS court_rule_suppressions_cap ON public.court_rule_suppressions;
CREATE TRIGGER court_rule_suppressions_cap
  AFTER INSERT ON public.court_rule_suppressions
  REFERENCING NEW TABLE AS newrows
  FOR EACH STATEMENT EXECUTE FUNCTION public.enforce_court_rule_suppression_cap();

-- ============================================================
-- F. The probe — what this database will DO, not what it contains.
--
--    Created ONLY here, and asserting only this migration's objects. It is a second function rather than an
--    extension of `court_rules_migrations_ok()` because that function already has more claimants than it
--    should — 00033 creates it and 00036 creates it again — and a CREATE OR REPLACE from here would add a
--    third, recreating for the fifth time on this branch the defect the chain keeps writing migrations to
--    undo: two files creating one object, where the later one wins only until somebody re-applies an
--    earlier one. A probe for a table that no other migration mentions has no reason to be entangled with
--    that at all.
--
--    Every assertion below is shaped by a failure this project has actually had, and none of them is
--    satisfied by the object merely existing:
--
--      • THE TRIGGER'S EVENT BITMAP. `to_regprocedure(...) IS NOT NULL` on the guard is true of an
--        insert-only guard, an update-only guard and the correct one alike — and an update-only guard is
--        precisely what 00029 shipped and 00030 had to fix. tgtype bit 2 (4) = INSERT, bit 3 (8) = DELETE,
--        bit 4 (16) = UPDATE; all three must be set or the gate has a hole with no outward symptom.
--      • THE PRIVILEGES, IN BOTH DIRECTIONS (the 00025 G.3 form). Asserting the ABSENCE of UPDATE is the
--        only way a REVOKE that silently did nothing — which is what `REVOKE … FROM PUBLIC` alone does on
--        hosted Supabase — is distinguishable from one that worked. Asserting the PRESENCE of SELECT,
--        INSERT and DELETE catches the opposite error: a too-broad revoke that leaves the product unable to
--        write the row at all.
--      • THE POLICY'S WITH CHECK. `pg_policies.with_check IS NOT NULL` is the 00028 defect shape asked
--        directly. A policy that exists but omits WITH CHECK falls back to USING, and whether that is safe
--        depends on what USING happens to say — a question no existence check asks.
--      • THE SQLSTATEs, matched in the function sources. The CODE is the contract with
--        src/lib/court-rules.ts, which maps it to localized copy; the English message beside it is for the
--        server log. A migration that reworded or renumbered a raise would leave every structural check
--        green while a lawyer read a generic failure instead of "only an admin can do this".
--
--    ⚠️ Those last assertions match the function sources for the literals 'CR005', 'CR006' and 'CR007'. If
--       you renumber any of them, update this probe and COURT_RULE_ERROR_CODES together, or the probe goes
--       back to reporting green for a body that raises something the app cannot explain.
-- ============================================================
CREATE OR REPLACE FUNCTION public.court_rule_suppressions_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  RETURN
     -- A: the table, with the uniqueness that makes one rule suppressible once per firm, and the two CHECKs
     -- that keep an inert or unexplained row out of it.
         to_regclass('public.court_rule_suppressions') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rule_suppressions_unique')
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rule_suppressions_key_shape')
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rule_suppressions_reason_present')
     -- B: RLS is ON (a policy on a table with RLS disabled protects nothing), the tenant stamp is attached,
     -- and the policy constrains the NEW row as well as the visible one.
     AND EXISTS (
           SELECT 1 FROM pg_class c
             JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relname = 'court_rule_suppressions' AND c.relrowsecurity
         )
     AND EXISTS (
           SELECT 1 FROM pg_policies
            WHERE schemaname = 'public' AND tablename = 'court_rule_suppressions'
              AND policyname = 'court_rule_suppressions_tenant_isolation'
              AND qual IS NOT NULL AND with_check IS NOT NULL
         )
     AND EXISTS (
           SELECT 1 FROM pg_trigger
            WHERE tgname = 'set_tenant_id' AND NOT tgisinternal
              AND tgrelid = 'public.court_rule_suppressions'::regclass
         )
     -- C: the reason is immutable for a user session, and the three verbs the product needs still work.
     AND has_table_privilege('authenticated', 'public.court_rule_suppressions', 'UPDATE')   = FALSE
     AND has_table_privilege('authenticated', 'public.court_rule_suppressions', 'TRUNCATE') = FALSE
     AND has_table_privilege('authenticated', 'public.court_rule_suppressions', 'SELECT')   = TRUE
     AND has_table_privilege('authenticated', 'public.court_rule_suppressions', 'INSERT')   = TRUE
     AND has_table_privilege('authenticated', 'public.court_rule_suppressions', 'DELETE')   = TRUE
     AND has_table_privilege('anon', 'public.court_rule_suppressions', 'SELECT')            = FALSE
     AND has_table_privilege('anon', 'public.court_rule_suppressions', 'INSERT')            = FALSE
     AND has_table_privilege('anon', 'public.court_rule_suppressions', 'DELETE')            = FALSE
     -- D: the gate is attached to ALL THREE write verbs and raises the code the app maps to copy.
     AND EXISTS (
           SELECT 1 FROM pg_proc p
             JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public'
              AND p.proname = 'guard_court_rule_suppression'
              AND p.pronargs = 0
              AND p.prosrc LIKE '%CR006%'
              AND p.prosrc LIKE '%CR007%'
              AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
         )
     AND EXISTS (
           SELECT 1 FROM pg_trigger
            WHERE tgname = 'guard_suppression_change' AND NOT tgisinternal
              AND tgrelid = 'public.court_rule_suppressions'::regclass
              AND (tgtype & 4) <> 0 AND (tgtype & 8) <> 0 AND (tgtype & 16) <> 0
         )
     -- E: the cap refuses rather than trims, so its code must actually be raised.
     AND EXISTS (
           SELECT 1 FROM pg_proc p
             JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public'
              AND p.proname = 'enforce_court_rule_suppression_cap'
              AND p.pronargs = 0
              AND p.prosrc LIKE '%CR005%'
              AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
         )
     AND EXISTS (
           SELECT 1 FROM pg_trigger
            WHERE tgname = 'court_rule_suppressions_cap' AND NOT tgisinternal
              AND tgrelid = 'public.court_rule_suppressions'::regclass
         );
END;
$$;
REVOKE ALL ON FUNCTION public.court_rule_suppressions_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.court_rule_suppressions_ok() TO service_role;
