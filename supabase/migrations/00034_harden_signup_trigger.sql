-- E-CASE — 00034: the signup trigger stops treating client metadata as an authorization source.
--
-- SECURITY FIX (HIGH). The SQL at fault is 00001's, kept by 00002 §0, and live on this database since the
-- first day of the project. It is not §3 work — it ships on this branch because this is the branch whose
-- migrations are being applied, and the hole is open right now.
--
-- THE MECHANISM. `handle_new_user()` is an AFTER INSERT trigger on `auth.users`, and it populates three
-- fields of the new profile row straight out of `NEW.raw_user_meta_data`:
--
--     tenant_id     ←  the metadata key of the same name (00001:520, and again at 00002:24-25)
--     role          ←  the metadata key of the same name (00001:523, 00002:38)
--     permissions   ←  the metadata array of the same name (00001:525, 00002:40)
--
-- `raw_user_meta_data` is whatever the CALLER passed to `supabase.auth.signUp({ options: { data } })`. That
-- call needs no session and no secret — the publishable anon key is enough, and it is in the browser bundle.
-- So all three of those fields are, today, attacker-supplied. RLS does not help: policies are not evaluated
-- inside a SECURITY DEFINER function, and in any case `profiles` has NO INSERT POLICY at all (00001:419-423
-- defines a SELECT and an UPDATE policy and nothing else), which means this trigger is the ONLY writer of a
-- profile row in the entire system. That is why this cannot be closed by revoking DML the way 00028 closed
-- the UPDATE half — there is no grant to take away. The body itself has to stop trusting its input.
--
-- Nothing downstream re-validates any of the three:
--   • `profiles.role` has no CHECK constraint (00001:30), and `role = 'admin'` is the SOLE authorization
--     test at src/app/api/admin/ai-enabled/route.ts:29 — immediately before a SERVICE-ROLE write, i.e. one
--     that bypasses RLS entirely — at queries.ts:264, and inside guard_template_default_change() (00030:46).
--   • `profiles.permissions` carries no constraint either. Dormant in today's product, but it is stored as
--     authorization and will be read as authorization the moment anything reads it.
--   • `profiles.tenant_id` has only an FK to `tenants(id)`. It is not "a column"; it IS the tenant boundary.
--     get_user_tenant_id() is literally `SELECT tenant_id FROM profiles WHERE id = auth.uid()` (00001:409),
--     so that one self-declared value is what EVERY tenant-isolation policy in the schema resolves against.
--
-- THE EXPLOIT, with no uuid guessing required. 00028 recorded the cross-tenant attach as "a serious latent
-- hole rather than a one-step takeover" because it needs the victim firm's `tenants.id`, which nothing
-- exposes cross-tenant. That reasoning does not survive contact with an INSIDER, and an insider is the
-- ordinary case here — every user of this product is a member of some firm:
--
--     1. An ordinary lawyer at firm A reads their OWN tenant_id. They are entitled to it; it is on their own
--        profile row, which their own SELECT policy returns.
--     2. They sign up a second account with { tenant_id: <firm A>, role: 'admin' }.
--     3. The trigger obeys, and they hold a firm-admin identity inside firm A.
--
-- No unguessable value was ever needed. And note the shape of the mitigation 00028 leaned on: "the uuid is
-- unguessable" is an argument about difficulty, not an argument about authorization. This migration removes
-- the read rather than trying to validate it, which is the only form of that fix that does not depend on a
-- secret staying secret.
--
-- THE RESOLUTION — the database decides, and it decides three things:
--
--   1. A SELF-SERVICE SIGNUP ALWAYS PROVISIONS A BRAND-NEW FIRM. The metadata `tenant_id` is not validated,
--      it is not read. There is no join-an-existing-firm flow anywhere in src/ to preserve: an exhaustive
--      grep finds exactly ONE signUp call in the whole tree (register/page.tsx:40), zero calls to
--      inviteUserByEmail / admin.createUser / signInWithOtp, no API route that creates users, and no
--      `tenant_id` under (auth)/ at all. When an invite flow is eventually built it must resolve the tenant
--      from a server-validated token consumed in a server route or a SECURITY DEFINER function — never from
--      signup metadata, which is the client talking about itself.
--
--   2. ROLE IS 'admin', ASSIGNED HERE. This deliberately departs from an earlier plan that said to force
--      'lawyer'. Forcing 'lawyer' would leave every newly created firm with nobody able to administer it,
--      which is a product defect dressed as a security control. 'admin' is safe precisely BECAUSE of
--      decision 1: it is admin over a freshly minted, empty, single-member tenant whose only member is the
--      person being granted it. The escalation was only ever "admin of SOMEONE ELSE'S firm", and a fresh
--      tenant makes that unreachable. Two files already on this branch read it the same way —
--      00028:31-36 and seed_demo_lawyers.sql:88-99 ("the firm's creator is its admin").
--
--   3. PERMISSIONS START EMPTY, and are firm-maintained thereafter.
--
-- Only `full_name` and `firm_name` are still read from metadata, because they are self-descriptive prose
-- about the caller, visible only inside the caller's own brand-new single-member tenant. Both are now
-- CLAMPED to 200 characters: `profiles.full_name_en` and `tenants.name` are unbounded TEXT (00001:12,
-- 00001:28) written here from an entirely UNAUTHENTICATED caller, so a signup could store a multi-megabyte
-- name. `full_name_ar` is deliberately NOT added — nothing sends it, and the trusted surface should not be
-- widened for a caller that does not exist.
--
-- ⚠️ THIS FILE DOES NOT ALSO CLOSE THE UPDATE PATH, AND 00028 DOES NOT CLOSE THIS ONE. They are two
-- different writes to the same three columns. 00028 took away column-level UPDATE on `profiles` so a user
-- cannot re-write their role after the fact; this migration pins the INITIAL values so a user cannot ask for
-- the wrong ones at creation. Either one alone leaves the other open, which is exactly what 00028:31-36
-- warned about in the opposite direction.
--
-- ⚠️ ON 00004. The sibling branch feat/mohammed/harden-signup carries a 00004 with the same three decisions
-- and a semantically equivalent body. That branch is NOT an ancestor of HEAD, so this stack has to be safe
-- standing alone — hence 00034. If that branch later merges, numeric order puts 00034 last on a fresh
-- database and this body is the one that survives. The dangerous direction is the other one: re-applying
-- 00004 onto a database already at 00034. That is survivable but lossy, and section D says exactly how.
--
-- Idempotent, and safe to re-apply: CREATE OR REPLACE throughout, a trigger repaired only if absent, and a
-- REVOKE of privileges that are already gone the second time.
--
-- Apply in the Supabase SQL Editor AFTER 00033.

SET search_path = public, extensions;

-- ============================================================
-- A. The trigger body. Authorization is decided here, not received here.
--
--    Note what is NOT in this body: no read of `tenant_id`, no read of `role`, no read of `permissions`. The
--    fix is subtraction. There is no validation step to get wrong later, and no branch in which a
--    sufficiently clever metadata payload takes a different path, because there is no branch at all.
--
--    search_path is pinned to `pg_catalog, public` rather than 00002's bare `public` — the 00012 form. A
--    SECURITY DEFINER function that writes the only table with no INSERT policy is precisely the function
--    you do not want resolving `left`, `coalesce` or `nullif` against a schema someone else can create in.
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

-- ============================================================
-- B. Repair the attachment only if it is missing or points elsewhere.
--
--    A hardened function that nothing calls protects nothing, and the failure mode is worse than it sounds:
--    with no trigger on auth.users, signup succeeds and silently creates NO profile row, so the account
--    exists in auth and is invisible to every RLS policy in the schema.
--
--    But this is deliberately NOT a blind DROP + CREATE. `auth.users` is not our table. A DROP TRIGGER
--    followed by a CREATE TRIGGER puts the one path that must never break -- signup -- behind two statements
--    whose success depends on the SQL Editor role's rights over a table owned by the auth service, and it
--    briefly leaves the trigger absent. Asking first costs nothing and is a no-op on this database, where
--    00001:533 attached it and it is still attached.
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_trigger t
      JOIN pg_class     c  ON c.oid  = t.tgrelid
      JOIN pg_namespace n  ON n.oid  = c.relnamespace
      JOIN pg_proc      pr ON pr.oid = t.tgfoid
      JOIN pg_namespace pn ON pn.oid = pr.pronamespace
     WHERE NOT t.tgisinternal
       AND n.nspname  = 'auth'   AND c.relname  = 'users'
       AND pn.nspname = 'public' AND pr.proname = 'handle_new_user'
  ) THEN
    EXECUTE 'CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users '
            'FOR EACH ROW EXECUTE FUNCTION public.handle_new_user()';
  END IF;
END $$;

-- ============================================================
-- C. House rule (00033 E, 00022): an internal trigger function is not reachable from a user session.
--
--    🔴 anon and authenticated are named EXPLICITLY. `REVOKE ... FROM PUBLIC` alone is a no-op on hosted
--    Supabase -- those roles hold the grant directly, proven live in 00022.
--
--    Safe after B, and safe for signup generally: EXECUTE on a trigger function is checked when the TRIGGER
--    IS CREATED, not each time it fires, and the function's owner keeps EXECUTE regardless of this
--    statement. `service_role` is deliberately not named, consistently with 00028.
-- ============================================================
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- ============================================================
-- D. Can the health probe tell a hardened body from a reverted one?
--
--    The failure this must catch is specific and has already happened four times on the 00031-00033 chain:
--    an OLD COPY of an earlier file is re-run from a SQL Editor tab that is still open, and it
--    CREATE OR REPLACEs the object back to its vulnerable form while every existence check stays green.
--    `handle_new_user()` is now defined in THREE files -- 00001, 00002 and this one -- so it is the same
--    shape of exposure, with a security hole on the other end of it. A probe that asserted the function
--    EXISTS would report green on the exact body this migration was written to remove.
--
--    So this reads the DEPLOYED source out of pg_proc and asserts a PROPERTY: that the three authorization
--    fields are not read out of client-controlled metadata, and that a tenant is minted unconditionally.
--    A property rather than a body fingerprint, deliberately -- 00004 on feat/mohammed/harden-signup
--    installs a semantically equivalent body, and if that branch merges and 00004 is ever re-applied the
--    probe must stay GREEN, because the database really is hardened. A probe that goes red on a genuinely
--    safe database is how a probe gets ignored. Only 00001's body and 00002's body fail it.
--
--    THE COST OF THAT CHOICE, STATED PLAINLY: a 00004 re-apply silently drops this file's two `left(...)`
--    clamps and reverts search_path to bare `public`, and the probe will not notice, because neither is the
--    vulnerability. That is the correct trade -- the probe exists to detect the hole, not to police
--    cosmetics -- but it is why the RUNBOOK must say: NEVER RE-APPLY 00004 TO A DATABASE ALREADY AT 00034.
--
--    ⚠️ NORMALISATION ORDER IS LOAD-BEARING. Line comments are stripped BEFORE whitespace is collapsed.
--    Collapse first and there are no newlines left for `--[^\n]*` to stop at, so the strip eats the entire
--    rest of the body and every negative test below passes vacuously -- a probe that is green no matter
--    what, which is the worst object in this repository. And the strip is also what lets section A be
--    commented in house style at all: unstripped, that body's own prose ("Role and permissions are decided
--    HERE", and the column list `..., role, permissions)`) satisfies a naive `%raw_user_meta_data%role%`
--    match and reports the hardened body as vulnerable.
--
--    WHAT THIS DOES NOT CATCH, since a probe whose limits are unwritten gets trusted past them: it matches
--    ACCESSOR EXPRESSIONS, not taint. A body that reached the same keys another way -- `#>> '{role}'`,
--    jsonb_extract_path_text(), a concatenated key literal, `raw_app_meta_data`, or the widest realistic
--    gap, assigning `m := NEW.raw_user_meta_data` first so the accessor no longer names the column -- would
--    pass. None of those appear anywhere in the tree, and all of them require somebody to hand-write a NEW
--    vulnerable body rather than re-run an old one, which is the threat this exists for.
-- ============================================================
CREATE OR REPLACE FUNCTION public.signup_trigger_hardened()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_src      TEXT;
  v_secdef   BOOLEAN;
  v_path_set BOOLEAN;
BEGIN
  SELECT
      -- Comments out, then whitespace out, then case-folded: what remains is behaviour, matched
      -- insensitively to formatting. Folding cannot hide a key, because jsonb keys ARE case-sensitive and
      -- 'role', 'tenant_id' and 'permissions' are lowercase in every spelling that exists in this repo.
      lower(regexp_replace(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), '\s+', '', 'g')),
      p.prosecdef,
      EXISTS (
        SELECT 1 FROM unnest(coalesce(p.proconfig, ARRAY[]::text[])) AS c
         WHERE split_part(c, '=', 1) = 'search_path'
      )
    INTO v_src, v_secdef, v_path_set
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'handle_new_user' AND p.pronargs = 0;

  -- No function at all is not "unknown", it is broken: signup then creates no profile row, and a user with
  -- no profile has no tenant, so nothing in the app can see them.
  IF v_src IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN
      -- It writes public.profiles, the one table with no INSERT policy, so it can only ever be SECURITY
      -- DEFINER -- and a definer function with an unpinned search_path is a different vulnerability (00012).
      v_secdef
  AND v_path_set
      -- The three authorization fields, in every spelling the two vulnerable bodies use, plus the mirrored
      -- arrow of each for symmetry. 00001 reads tenant_id with ->>, 00002 additionally TESTS for it with the
      -- containment operator ?, and permissions is read with the single arrow -> because the value is fed
      -- to jsonb_array_elements_text. `?` is not a LIKE wildcard, so it matches literally.
  AND v_src NOT LIKE '%raw_user_meta_data->>''role''%'
  AND v_src NOT LIKE '%raw_user_meta_data->''role''%'
  AND v_src NOT LIKE '%raw_user_meta_data->>''permissions''%'
  AND v_src NOT LIKE '%raw_user_meta_data->''permissions''%'
  AND v_src NOT LIKE '%raw_user_meta_data->>''tenant_id''%'
  AND v_src NOT LIKE '%raw_user_meta_data->''tenant_id''%'
  AND v_src NOT LIKE '%raw_user_meta_data?''tenant_id''%'
      -- The positive half. Absence of the reads is not by itself proof that the tenant is fresh -- a body
      -- could stop reading metadata and still resolve a tenant some other way. This asserts the row is
      -- MINTED. It is why section A qualifies the table: an unqualified `INSERT INTO tenants`, or a mint
      -- moved into a CTE or a helper function, would read as a false red. Same contract 00033 B already
      -- carries for the literal `DELETE FROM public.court_rule_calcs` -- reword the statement and this line
      -- must be reworded with it.
  AND v_src LIKE '%insertintopublic.tenants%'
      -- A hardened function nothing calls is not a fix. Row-level, on INSERT, on auth.users, dispatching to
      -- THIS function. Timing (BEFORE vs AFTER) is intentionally not asserted: moving it earlier would be
      -- harmless, and pinning it buys nothing but a false red.
  AND EXISTS (
        SELECT 1
          FROM pg_trigger t
          JOIN pg_class     c  ON c.oid  = t.tgrelid
          JOIN pg_namespace n  ON n.oid  = c.relnamespace
          JOIN pg_proc      pr ON pr.oid = t.tgfoid
          JOIN pg_namespace pn ON pn.oid = pr.pronamespace
         WHERE NOT t.tgisinternal
           AND n.nspname  = 'auth'   AND c.relname  = 'users'
           AND pn.nspname = 'public' AND pr.proname = 'handle_new_user'
           AND (t.tgtype & 1) <> 0   -- FOR EACH ROW
           AND (t.tgtype & 4) <> 0   -- ON INSERT
      )
      -- Section C, asserted as the ABSENCE of a privilege -- the only form in which a revoke that silently
      -- failed to apply is distinguishable from one that worked (00022, 00033 E).
  AND has_function_privilege('anon',          'public.handle_new_user()', 'EXECUTE') = FALSE
  AND has_function_privilege('authenticated', 'public.handle_new_user()', 'EXECUTE') = FALSE;
END;
$$;
REVOKE ALL ON FUNCTION public.signup_trigger_hardened() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.signup_trigger_hardened() TO service_role;

-- ============================================================
-- E. What changes for the product, and what someone has to check by hand.
--
--    1. NOTHING BREAKS AT REGISTER. src/app/[locale]/(auth)/register/page.tsx:46 sends role: "admin" from
--       the browser, which the live trigger obeys today. After section A the trigger assigns 'admin'
--       regardless, so the OBSERVABLE OUTCOME IS IDENTICAL whether that line stays or goes. It should still
--       go -- leaving it implies the client decides the role, and the next person to read it will believe
--       that -- but it is a zero-behaviour deletion, not a coordination problem.
--
--    2. 🔴 ON A FRESH REBUILD, seed_demo_lawyers.sql GAINS THREE EXTRA FIRM ADMINS. Its step 2
--       `ON CONFLICT (id) DO UPDATE` (lines 81-87) forces tenant_id, names, specializations, rating and
--       is_active back onto the seeded profile rows -- but NOT `role`. Under the old trigger those three
--       lawyers took role='lawyer' from their signup metadata; under this one they take 'admin', and nothing
--       corrects it. Since role='admin' is the only gate on /api/admin/ai-enabled and on
--       guard_template_default_change(), the demo firm would quietly have four admins. The fix is one line
--       in that seed's DO UPDATE list -- `role = EXCLUDED.role` -- and it is not this file's to make.
--       THE LIVE DATABASE IS UNAFFECTED: those three auth.users rows already exist, the insert is
--       ON CONFLICT DO NOTHING, so the trigger never re-fires and the rows stay 'lawyer'.
--
--    3. A fresh rebuild also leaves three orphan 'Demo Firm' tenants, one per seeded lawyer, because this
--       trigger mints a tenant before the seed's step 2 moves the profile into the demo firm. Cosmetic, and
--       that seed's own comment at lines 70-73 already anticipates a hardened trigger placing the row
--       elsewhere.
--
--    4. THE SMOKE TEST THAT CANNOT BE SKIPPED. One real supabase.auth.signUp after applying this, checking
--       that a profile row appears with a FRESH tenant_id, role='admin' and permissions='{}'. Section C
--       revokes EXECUTE on a function that runs on the signup path, and signup is the one path where a
--       wrong assumption costs everything. If that test fails, the two has_function_privilege lines at the
--       end of D are the ones to drop along with the REVOKE -- they are the only part of this migration
--       that is house convention rather than the fix.
-- ============================================================
