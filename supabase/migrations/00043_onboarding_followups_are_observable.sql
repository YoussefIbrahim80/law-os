-- E-CASE — 00043: /api/health reported §5 as fully migrated on a database missing two of its migrations.
--
-- ⚠️ THIS DEFECT BELONGS TO §5 CLIENT ONBOARDING / PR #7, NOT TO §3 COURT RULES. It is fixed on the §3.1
-- coverage branch only because that is where it was found, and because a false green is not something to
-- carry around until the branch that owns it comes back around. Nothing in this file touches a court rule,
-- a jurisdiction, a deadline or anything else §3 owns; it adds one read-only probe function over the
-- onboarding chain and nothing else. A reviewer of PR #9 should read it as "a §5 hole closed in passing",
-- and a reviewer of PR #7 should read it as the missing half of 00026/00027.
--
-- 🔴 THE DEFECT. `migrationsComplete: true` was reachable on a database that had applied 00025 and NEITHER
-- 00026 NOR 00027 — including one whose onboarding "Avg. time" KPI still renders a NEGATIVE number of days,
-- which is the exact defect 00027 exists to fix and which the live click-through found at -0.1 and then at
-- -14.6 days.
--
-- WHY THE EXISTING PROBE CANNOT SEE IT, which is the transferable part. 00025's `onboarding_migrations_ok()`
-- resolves every function it checks by SIGNATURE, through `to_regprocedure()`:
--
--     create_fn := to_regprocedure('public.create_onboarding_from_template(uuid, text, text, uuid, jsonb, uuid, date)');
--     stats_fn  := to_regprocedure('public.onboarding_stats()');
--
-- and both follow-ups are `CREATE OR REPLACE` at an UNCHANGED SIGNATURE:
--
--   • 00026 B replaces `create_onboarding_from_template` with the same seven arguments, in the same order,
--     with the same defaults — byte-identical parameter list, verified against both files rather than
--     against this comment. Its change is entirely inside the body: one `c_max_offset` constant now bounds
--     the due-date offset on BOTH create paths, where 00025 bounded the template path at ±3650 and the
--     built-in path at ±9999 through the regex `^-?\d{1,4}$`.
--   • 00026 A likewise replaces `recompute_onboarding_status()`, a no-argument trigger function, adding the
--     no-change guard (`status IS DISTINCT FROM v_status`) that stops the parent row being rewritten twelve
--     times to create a twelve-step checklist.
--   • 00027 replaces `onboarding_stats()` at an unchanged `RETURNS TABLE(in_progress BIGINT, completed
--     BIGINT, total BIGINT, avg_days NUMERIC)` shape, wrapping each row's contribution in `GREATEST(…, 0)`
--     INSIDE `avg()`.
--
-- Every OTHER assertion `onboarding_migrations_ok()` makes — the four triggers being attached, the
-- one-default unique index, the `security_invoker` view, the EXECUTE grants in both directions — is
-- satisfied by 00025 ALONE. So it returns TRUE, `onboarding_behaviour_00025` reads green, and
-- `migrationsComplete` reads true over two unapplied migrations. That is not a GAP in the map (a missing
-- key, which reads red and says so); it is a FALSE GREEN, which says the opposite of the truth.
--
-- It is the same shape as this chain's `court_rules_migrations_ok()` incident, stated in 00036 and in
-- RUNBOOK.md: an EXISTENCE check cannot tell you WHICH BODY is installed. There, re-running an older file
-- silently reinstalled a superseded body and the probe went on reporting green over a database that was
-- refusing every Calculate click. Here nobody had to re-run anything — simply stopping after 00025 is
-- enough, and the RUNBOOK explicitly sanctions applying 00026 late ("safe to apply late — until it lands
-- the feature is correct, just wasteful"). That sentence is true of 00026 and NOT true of 00027, and the
-- probe could not tell an operator which of the two they were missing because it could not tell that
-- either was missing.
--
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- WHAT THIS FILE DOES.
--
--   A. `public.function_body_code(text)` — a helper returning a function's SOURCE with its comments removed.
--   B. `public.onboarding_followups_ok()` — asserts the BODIES of the three replaced functions, the way
--      00036 asserts that the history cap's body actually contains its `DELETE FROM public.court_rule_calcs`.
--   C. A note recording which route key calls B, and why it is seeded rather than assigned.
--   D. A self-test that RENDERS a verdict and does not raise.
--
-- WHAT IT DELIBERATELY DOES NOT DO.
--
--   • It does not re-run, edit or supersede 00025, 00026 or 00027. Those three are applied on the live
--     database and this file only observes them. It is READ-ONLY apart from creating two functions, which
--     is what makes it safe to apply on a database at 00042 and correct on a fresh bootstrap alike.
--   • It does not touch `onboarding_migrations_ok()`. Widening 00025's probe in place would recreate the
--     two-file ownership problem that produced the incident above — the function would then be defined in
--     00025 and here, and re-running 00025 would silently reinstall the narrower body while the health key
--     went on reporting green. Each `*_ok()` on this chain is owned by exactly one file. This one adds a
--     SECOND function and a SECOND key rather than editing the first, so `onboarding_behaviour_00025` keeps
--     answering exactly the question it has always answered and the new key answers the new one.
--   • It does not assert 00026 D (two redundant indexes dropped), although it DOES assert 00026 C (the
--     `created_by` foreign key gaining `ON DELETE SET NULL`), which is catalogue-exact and costs nothing.
--     D is left out on purpose — the absence of a redundant index is a performance property, not a correctness
--     one, and a future migration that legitimately re-adds `idx_onboarding_tenant` for a query this
--     feature does not have yet would turn a correctness probe red for a reason that is not a defect.
--     Asserting an absence is only worth it when the presence is the bug (00036 does it for the CHECK that
--     made a used rule undeletable). Here it is not.
--
-- Idempotent: two `CREATE OR REPLACE FUNCTION`s and a `SELECT`. No DDL on any table, no data written, no
-- lock taken on anything a user session touches. Apply in the Supabase SQL Editor AFTER 00042 — and it is
-- equally correct applied straight after 00030 on a database that never had §3, since nothing here reads a
-- court-rules object.

SET search_path = public, extensions;

-- ── 0. DEPENDENCY GUARD — RAISE HERE OR NOT AT ALL ───────────────────────────────────────────────────
-- This file creates only read-only probe functions, so an abort costs nothing — but an abort with a
-- MISLEADING MESSAGE costs the operator an hour. The closing SELECT casts 'public.onboarding_templates'
-- to regclass, which RAISES on a database that never took 00025, reporting a relation that does not exist
-- rather than the migration that is missing. Those casts are now `to_regclass`, which returns NULL instead
-- of raising, and the real precondition is stated once, here, before anything runs.
DO $guard$
BEGIN
  IF to_regclass('public.onboarding_templates') IS NULL THEN
    RAISE EXCEPTION
      'ABORTED BEFORE ANY CHANGE: 00043 probes the bodies installed by 00025/00026/00027, and public.onboarding_templates does not exist. Apply the §5 onboarding chain first. Nothing was created by this attempt.';
  END IF;
END
$guard$;
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- A. Read a function's body WITHOUT its comments.
--
-- 🔴 WHY THE STRIPPING IS NOT COSMETIC, and why this helper exists at all rather than the probe below
-- matching `p.prosrc` directly the way 00036 does. `prosrc` is the VERBATIM text between the dollar quotes,
-- COMMENTS INCLUDED. Every function in this repo carries heavy WHY-comments, and 00027's body opens with
--
--     -- GREATEST is applied per ROW, inside avg(), not to the finished average: …
--
-- So a probe searching `prosrc` for `GREATEST` would be satisfied by the SENTENCE DESCRIBING the fix, on a
-- body that no longer performs it. That is not a hypothetical rewrite: reverting a clamp while leaving the
-- paragraph that explains it is the single most likely way this regresses, because the paragraph reads as
-- documentation and the `GREATEST(…)` reads as an expression somebody is refactoring. A probe defeated by
-- its own subject's commentary is exactly the green-over-the-unobserved class this round exists to kill,
-- and 00036's clause is only safe from it because `DELETE FROM public.court_rule_calcs` happens not to
-- appear in that function's prose.
--
-- It also makes the ORDER assertion in B meaningful. Unstripped, the first `GREATEST` and the first `avg(`
-- in 00027 both live inside that one comment line, in the wrong order, so "the clamp is inside the average"
-- would read FALSE on a perfectly correct database — a probe red on a healthy database, which is precisely
-- what 00039, 00040 and 00041 each shipped.
--
-- HOW IT STRIPS, and where it can be wrong:
--   • Block comments first (`.` matches a newline in Postgres by default, so the non-greedy `.*?` spans
--     lines), then line comments with the `n` flag, which is what makes `.` stop at the newline. Doing line
--     comments first would let a `--` inside a block comment eat the rest of that line and nothing else,
--     which is harmless; doing them in this order is simply exact.
--   • ⚠️ A `--` or `/*` INSIDE A STRING LITERAL would be treated as the start of a comment and the rest of
--     the line (or of the file, to the next `*/`) would be dropped. No body on this chain contains one. The
--     failure direction if one ever does is a needle disappearing and the probe going RED on a correct
--     database — visible and answerable, not a false green. It is not silently lenient.
--   • Comments are replaced with a SPACE, not with the empty string, so two tokens either side of a stripped
--     comment cannot be concatenated into a third token that was never in the source.
--
-- Returns NULL when the function does not exist (`to_regprocedure` gives NULL, so the WHERE matches no row
-- and a zero-row `LANGUAGE sql` function returns NULL rather than erroring) and
-- NULL when the body is empty — which is the case for a `LANGUAGE sql` function written with the SQL-standard
-- `BEGIN ATOMIC` body, where the parse tree lives in `prosqlbody` and `prosrc` is blank. None of the three
-- functions here is written that way, but a future rewrite could be, and NULL is the honest answer for
-- "there is no source text to read" — the caller below treats it as FALSE and never as a pass.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.function_body_code(p_signature TEXT)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  -- 🔴 POSTGRES BLOCK COMMENTS NEST, AND THIS STRIPPER DOES NOT. `/\*.*?\*/` is non-greedy and single-level,
  -- so `/* TODO: /* was */ GREATEST(...) */` is consumed only to the INNER `*/`, leaving
  -- `GREATEST(...) */` in text this function calls comment-free. Every `position()` marker downstream then
  -- matches on PROSE, and a body whose clamp was reverted reports as present — the false green this whole
  -- migration exists to remove, reintroduced through the stripper itself.
  --
  -- NOT FIXED BY PARSING. Nested comments are not a regular language and a cleverer regexp here would be a
  -- second thing to be wrong about. Fixed by FAILING CLOSED instead: if a comment delimiter SURVIVES the
  -- strip, the text was not fully strippable, so return NULL. The caller already treats NULL as "there is
  -- no source text to read" — FALSE, never a pass — and the closing SELECT reports
  -- `all_three_bodies_readable = f`, which sends the operator to the body rather than to a marker.
  -- The cost is a false RED on a body containing a legitimate nested comment. That is the safe direction,
  -- and it is the direction this file's header already commits to.
  SELECT CASE
           WHEN stripped LIKE '%/*%' OR stripped LIKE '%*/%' THEN NULL
           ELSE NULLIF(btrim(stripped), '')
         END
    FROM (
      SELECT regexp_replace(
               regexp_replace(p.prosrc, '/\*.*?\*/', ' ', 'g'),
               '--.*', ' ', 'gn') AS stripped
        FROM pg_proc p
   -- Cast written out rather than left to an implicit coercion between `oid` and `regprocedure`: the two are
   -- binary-coercible and this would resolve either way, but an explicit cast is one less thing that depends
   -- on which operator the planner picks for a comparison between two oid-family types.
       WHERE p.oid = to_regprocedure(p_signature)::oid
    ) AS body;
$$;

REVOKE ALL ON FUNCTION public.function_body_code(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.function_body_code(TEXT) TO service_role;

COMMENT ON FUNCTION public.function_body_code(TEXT) IS
  'Returns a function''s source text with block and line comments replaced by spaces, for probes that must '
  'assert what a body DOES rather than what its comments SAY it does. Takes a signature as to_regprocedure() '
  'spells it. Returns NULL when the function does not exist and when the body is empty (a BEGIN ATOMIC '
  'LANGUAGE sql body keeps its parse tree in prosqlbody, not prosrc); callers must treat NULL as FALSE.';

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- B. The probe: are 00026 and 00027 actually installed?
--
-- SIX ASSERTIONS, each chosen to be LOAD-BEARING — the thing that would have to be true for the migration
-- to have done its job — rather than merely characteristic of the file's text.
--
--   1. 00027, presence:  the clamp exists at all.        `GREATEST` appears in `onboarding_stats`'s code.
--   2. 00027, structure: the clamp is PER ROW.           `GREATEST` appears AFTER `avg(`.
--   3. 00026 B, both sides of the correction:            `c_max_offset` present AND `\d{1,4}` gone.
--   4. 00026 B, the constant is USED, not just declared: it occurs at least three times.
--   5. 00026 A, the no-change guard:                     `IS DISTINCT FROM` in the recompute body.
--   6. 00026 C, catalogue-exact:                         `created_by` releases its reference on delete.
--
-- 🔴 WHY 2 IS WORTH A CLAUSE OF ITS OWN. 00027's header states the property in its own words: clamping the
-- FINISHED average instead of each row would let one future-dated checklist cancel real elapsed days out of
-- other checklists and still report a plausible non-negative number. `GREATEST(round(avg(…)), 0)` satisfies
-- assertion 1 and is the wrong fix. Textual order is a weak proxy for nesting in general, but here it is
-- exact in the direction that matters: the clamp cannot be inside the aggregate without opening after it.
--
-- 🔴 WHY 3 IS TWO-SIDED. §3's canon, stated in 00042 C: a correction is two claims, and asserting only the
-- new one leaves a body that carries both. `c_max_offset` present with `^-?\d{1,4}$` still deciding the
-- built-in path is exactly the half-applied state this is for — the four-digit regex WAS the ±9999 bound,
-- and 00026's whole point is that it now guards only the cast while one constant decides on both paths.
--
-- 🔴 WHY 4 EXISTS, which is the answer to "what wrong state would still let this print success". Assertion 3
-- is satisfied by a body that DECLARES `c_max_offset` and never reads it — a plausible half-revert, since
-- deleting a `BETWEEN` is a smaller edit than deleting the DECLARE block line above it, and the compiler says
-- nothing about an unused plpgsql constant. Counting occurrences closes the cheapest version of that: the
-- declaration is one, and any body that genuinely bounds a path reads it at least twice more (`BETWEEN
-- -c_max_offset AND c_max_offset` is two on its own, and even an `abs(x) <= c_max_offset` rewrite is one per
-- path). Three is a FLOOR, not the current count, which is five — a floor cannot be broken by reformatting,
-- and this file's business is asserting properties, not counting characters.
--
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- ⚠️ AND WHAT WOULD STILL PRINT SUCCESS, stated because a probe that only lists its false reds is doing the
-- same thing this file was written to stop. These are the states this returns TRUE over, and none of them is
-- closable by a source-text marker — closing them needs the behavioural test named at the end of this block:
--
--   • A body carrying `GREATEST` after `avg(` that clamps SOMETHING OTHER than each row's duration, or a
--     `GREATEST` living inside a string literal (literals are NOT stripped — only comments are, because a
--     literal is a value the function uses and a comment is not).
--   • A body reading `c_max_offset` three times while bounding only ONE of the two create paths, if the
--     other path's bound were removed and the constant read twice on the survivor. Assertion 4 is a floor,
--     and a floor is exactly as strong as its number.
--   • Any change to a part of these three functions no marker names — 00026's dense `row_number()`
--     renumbering, the `OB00x` SQLSTATEs, the 100-step caps, the `security_invoker` view. Those are 00025's
--     and are covered by `onboarding_behaviour_00025`; nothing here re-checks them.
--   • The whole of 00028, 00029 and 00030, which have their own keys, and everything in the §5 chain that
--     is neither a function body nor the one foreign key in assertion 6.
--
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- ⚠️ THE FAILURE MODE OF THIS PROBE IS A FALSE RED, AND HERE IS THE EXACT WORDING THAT WOULD CAUSE ONE.
-- It is stated rather than left to be discovered by whoever gets the red, because every clause below is a
-- claim about SOURCE TEXT and source text is rewritten by people who are not thinking about this file:
--
--   • Rewriting the clamp as `CASE WHEN … < 0 THEN 0 ELSE … END`, or as `abs()`, or via a `LEAST`/`GREATEST`
--     swap: behaviourally identical, assertion 1 red. `GREATEST` is the ONE token here that a correct
--     rewrite could legitimately drop.
--   • Moving the clamp into a subquery or a lateral that is written BEFORE the `round((avg(` — assertion 2
--     red on a correct body. (The obvious refactor, `FROM (SELECT GREATEST(…) AS d FROM onboarding) s`,
--     still puts `avg(` first and stays green; the fragile case is a CTE that computes `d` above the SELECT.)
--   • Inlining `3650` at both call sites and deleting the constant: assertions 3 and 4 red on a body that is
--     correct and arguably clearer. The constant is asserted because ONE bound in ONE place is 00026's
--     actual fix, but nothing forces it to stay a named constant.
--   • Reintroducing the string `\d{1,4}` anywhere in that function for an unrelated reason — a four-digit
--     year, say — turns assertion 3 red. Narrow, but it is a substring match over the whole body.
--   • Rewriting the no-change guard as `status <> v_status OR …` with explicit NULL handling: assertion 5
--     red, same behaviour.
--
-- WHAT TO DO ABOUT A RED, in order: read the per-clause columns the self-test in section D prints — they
-- name WHICH assertion failed, which is the difference between "00027 was never applied" and "somebody
-- reworded the clamp". If the body is genuinely correct and the marker moved, UPDATE THE MARKER HERE in a
-- new migration and say so; do not delete the clause and do not relax it to an existence test, which is the
-- state this file was written to end.
--
-- ⚠️ AND THE SMALLER CLAIM THIS MAKES, recorded rather than glossed, exactly as 00042 D records its own:
-- this is a SOURCE-READING probe, not a behavioural one. It proves the deployed body contains the fix. It
-- does not prove the fix WORKS — the honest test of 00027 is to complete a checklist with a future start
-- date and read the KPI, which needs a tenant, a client and a click, none of which exist here. Green here
-- plus the §5 click-through is what proves it; green here alone is a smaller claim than
-- `signup_hardened_00034` makes, and it is a far larger one than `onboarding_behaviour_00025` was making.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.onboarding_followups_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  stats_code     TEXT := public.function_body_code('public.onboarding_stats()');
  create_code    TEXT := public.function_body_code(
                           'public.create_onboarding_from_template(uuid, text, text, uuid, jsonb, uuid, date)');
  recompute_code TEXT := public.function_body_code('public.recompute_onboarding_status()');
  p_avg          INTEGER;
  p_greatest     INTEGER;
BEGIN
  -- A missing function, or one whose source cannot be read, is NOT a pass. Stated as its own branch because
  -- `position(… in NULL)` is NULL and `NULL AND TRUE` is NULL, and a function returning NULL to /api/health
  -- is a third state the endpoint has no column for — the same trap 00042 D names. Everything below this
  -- line therefore operates on three non-null strings.
  IF stats_code IS NULL OR create_code IS NULL OR recompute_code IS NULL THEN
    RETURN FALSE;
  END IF;

  p_avg      := position('avg(' in stats_code);
  p_greatest := position('GREATEST' in stats_code);

  RETURN
      -- 1 + 2. 00027: the per-row clamp that stops the average-completion KPI rendering NEGATIVE days.
      --        `position()`, never `LIKE`: `avg(` and `c_max_offset` below both carry characters `LIKE`
      --        reads as wildcards (`_` matches any single character), which on this branch green-lit values
      --        00041 never verified. One notation, no metacharacters, nothing to remember.
          p_greatest > 0
      AND p_avg > 0
      AND p_greatest > p_avg
      -- 3. 00026 B: one due-date offset bound, on both create paths. Both sides of the correction.
      AND position('c_max_offset' in create_code) > 0
      AND position('\d{1,4}' in create_code) = 0
      -- 4. 00026 B, continued: the constant is READ, not merely DECLARED. Occurrences counted the
      --    substring-arithmetic way — `replace()` takes a literal, not a pattern, so this stays inside the
      --    no-metacharacters rule that `position()` is here for. Integer division on an exact multiple, so
      --    there is no rounding to reason about. THREE IS A FLOOR AND NOT THE CURRENT COUNT (five): a floor
      --    survives reformatting and an `abs(x) <= c_max_offset` rewrite, an exact count survives neither.
      AND (length(create_code) - length(replace(create_code, 'c_max_offset', '')))
            / length('c_max_offset') >= 3
      -- 5. 00026 A: the no-change guard on the derived-status write.
      AND position('IS DISTINCT FROM' in recompute_code) > 0
      -- 6. 00026 C: a template's author can be deleted again. `confdeltype = 'n'` is SET NULL; 00025 left
      --    this foreign key on the implicit NO ACTION (`'a'`), so deleting the profile that created a
      --    template failed with a foreign-key violation instead of releasing the reference. Read from the
      --    catalogue rather than from source text, so none of the false-red modes above applies to it.
      --    `conrelid` is pinned: constraint names are unique per TABLE, not per schema.
      AND EXISTS (
            SELECT 1
              FROM pg_constraint c
             WHERE c.conrelid = to_regclass('public.onboarding_templates')
               AND c.contype  = 'f'
               AND c.confdeltype = 'n'
               AND c.conkey = ARRAY[(SELECT a.attnum FROM pg_attribute a
                                      WHERE a.attrelid = to_regclass('public.onboarding_templates')
                                        AND a.attname  = 'created_by')]
          );
END;
$$;

REVOKE ALL ON FUNCTION public.onboarding_followups_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.onboarding_followups_ok() TO service_role;

COMMENT ON FUNCTION public.onboarding_followups_ok() IS
  'Are §5''s follow-up migrations 00026 and 00027 actually installed? 00025''s onboarding_migrations_ok() '
  'cannot answer this: both follow-ups are CREATE OR REPLACE at unchanged signatures, and it resolves every '
  'function by signature. This asserts the BODIES — 00027''s GREATEST clamp inside avg(), 00026''s single '
  'c_max_offset bound with the old four-digit regex gone, its IS DISTINCT FROM no-change guard — plus the '
  'ON DELETE SET NULL 00026 gave onboarding_templates.created_by. Source-reading, not behavioural: it proves '
  'the deployed body carries the fix, not that the fix works. Its failure mode is a false RED after a '
  'reword; the markers and the wordings that would break them are documented in migration 00043.';

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- C. WHO CALLS THIS. src/app/api/health/route.ts carries an `onboarding_followups_00027` key that calls this
-- function, SEEDED `false` in the defaults literal beside the others rather than created when the RPC
-- succeeds. That distinction is the whole of it, and it is stated here as a description of what exists and
-- NOT as a request to a future reader: `migrationsComplete` is `.every(Boolean)` over the keys that are
-- THERE, so a key that appears only on success is ABSENT rather than false, and an absent probe is
-- indistinguishable from a passing one. Adding an unseeded key to observe a false green would have
-- reproduced the false green one column to the right.
--
-- The key is named for 00027 rather than for 00026 because 00027 is the half with a USER-VISIBLE
-- consequence — a KPI card that reads below zero — while 00026's items are correctness-under-load and waste.
-- The RUNBOOK entry names both, and this function asserts both.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- D. The self-test, run at apply time, in the Editor where the operator can see it.
--
-- 🔴 IT DOES NOT RAISE. NOT EVEN ON FAILURE — the rule 00041 paid for and 00042 generalised. DDL in Postgres
-- is transactional and the SQL Editor runs a pasted file as one transaction, so an exception at the bottom
-- of a migration rolls back every `CREATE OR REPLACE FUNCTION` above it: 00041 printed a green tick over a
-- state its own final statement then discarded. A CONDITIONAL raise has the same edge, and the component
-- most likely to be wrong here is not the two function definitions — which either parse or do not — but the
-- MARKERS in section B, whose whole documented failure mode is going red on a healthy database. A raise here
-- would mean a probe bug deleting the probe, leaving the operator with no probe AND a false report that
-- §5's follow-ups are missing. So this ends in a plain SELECT: the transaction commits, the Editor renders
-- the result row prominently, and every clause the verdict was computed from is a column of its own so a ❌
-- says WHICH one — including the case where all three bodies are correct and only a marker has moved.
--
-- The comment-free code is computed ONCE in the CTE and every column reads from it, so the columns cannot
-- disagree with each other about what the body says. A CTE of scalar subqueries returns exactly one row even
-- when a function is missing entirely (its column simply reads NULL); a construction that could return zero
-- rows would print "Success. No rows returned", which on this chain is the signature of the rollback bug
-- above and would be read as one.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
WITH src AS (
  SELECT
    public.function_body_code('public.onboarding_stats()')             AS stats_code,
    public.function_body_code(
      'public.create_onboarding_from_template(uuid, text, text, uuid, jsonb, uuid, date)')
                                                                       AS create_code,
    public.function_body_code('public.recompute_onboarding_status()')  AS recompute_code
)
SELECT
  CASE
    WHEN public.onboarding_followups_ok()
      THEN '✅ 00043 OK — §5''s follow-ups 00026 and 00027 are installed and now OBSERVABLE. The onboarding average-completion KPI cannot render negative days, one bound governs the due-date offset on both create paths, and the derived-status write no longer rewrites the parent row per step. NEXT STEP IS NOT OPTIONAL: call /api/health with the secret header and confirm onboarding_followups_00027 is true and the map holds every key it declares (21 on this branch, and the number GROWS — count it, do not memorise it). The route key already exists — an ABSENT key means you are running an older build, and migrationsComplete is every() over the keys that are THERE, so absent reads as passing.'
    ELSE '❌ 00043 REPORTS §5 INCOMPLETE — read the per-clause columns beside this one. If clamp_00027_inside_avg is false, apply 00027_onboarding_avg_time_clamp.sql: until you do, the onboarding "Avg. time" card can read a NEGATIVE number of days. If any of one_offset_bound_00026 / four_digit_bound_gone_00026 / no_change_guard_00026 / created_by_releases_00026 is false, or c_max_offset_uses_00026 reads below 3, apply 00026_onboarding_review_followups.sql — that count is 5 on a correct body, 1 means the constant is declared and never read, 3 means only one of the two create paths is bounded. If a column is NULL the function itself is missing — apply 00025 first. ⚠️ AND ONE OTHER POSSIBILITY, because this probe reads SOURCE TEXT: if the §5 chain is fully applied and a body was legitimately reworded, the marker moved and the PROBE is what is wrong. Section B lists the exact rewordings that do this. Fix the marker in a new migration; do not relax it.'
  END                                                                      AS verdict,
  public.onboarding_followups_ok()                                         AS onboarding_followups_ok,
  -- 00027, split into its two assertions so "no clamp at all" and "the clamp is outside the average" are
  -- distinguishable. The `> 0` guards are what stop a missing token reading as a satisfied ordering.
  (position('GREATEST' in src.stats_code) > 0)                             AS clamp_00027_present,
  (position('GREATEST' in src.stats_code) > 0
   AND position('avg(' in src.stats_code) > 0
   AND position('GREATEST' in src.stats_code) > position('avg(' in src.stats_code))
                                                                           AS clamp_00027_inside_avg,
  (position('c_max_offset' in src.create_code) > 0)                        AS one_offset_bound_00026,
  (position('\d{1,4}' in src.create_code) = 0)                             AS four_digit_bound_gone_00026,
  -- Reported as the COUNT rather than as a boolean: if this ever fails, the number is the diagnosis. 1 means
  -- declared and never read, 3 means one path bounded, 5 is what a correct 00026 body reads today.
  ((length(src.create_code) - length(replace(src.create_code, 'c_max_offset', '')))
     / length('c_max_offset'))                                             AS c_max_offset_uses_00026,
  (position('IS DISTINCT FROM' in src.recompute_code) > 0)                 AS no_change_guard_00026,
  EXISTS (SELECT 1 FROM pg_constraint c
           WHERE c.conrelid = to_regclass('public.onboarding_templates')
             AND c.contype = 'f' AND c.confdeltype = 'n'
             AND c.conkey = ARRAY[(SELECT a.attnum FROM pg_attribute a
                                    WHERE a.attrelid = to_regclass('public.onboarding_templates')
                                      AND a.attname = 'created_by')])      AS created_by_releases_00026,
  -- NULL in any of the three means the function is absent (or its body is unreadable), which is a different
  -- problem from a marker that failed to match and is answered by a different migration.
  (src.stats_code IS NOT NULL
   AND src.create_code IS NOT NULL
   AND src.recompute_code IS NOT NULL)                                     AS all_three_bodies_readable
FROM src;
