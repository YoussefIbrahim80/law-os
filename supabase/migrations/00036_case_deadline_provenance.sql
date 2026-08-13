-- E-CASE — 00036: a stored deadline remembers WHERE its date came from.
--
-- F2(b) of the §3 product-readiness review. `case_deadlines` records the date a firm actually relies on, and
-- carries nothing whatever about the authority behind it. So the Deadlines tab renders these two rows
-- identically:
--
--   • a deadline computed from a BUILT-IN rule whose citation was checked against the instrument's own text
--     on an official source (`verification: "primary"` in src/lib/court-rules-catalogue.ts), and
--   • a deadline computed from a rule a colleague typed into the firm's own list last week, with a citation
--     nobody verified and possibly no citation at all.
--
-- `source` holds the citation string for both, `deadline_type` holds the category for both, and there is no
-- link to click and no way to tell them apart. That is the same failure src/lib/court-rules.ts already names
-- for the rules list itself — "a legal reference database that cannot distinguish 'we read the article' from
-- 'we could not find this instrument' is worse than one that admits it, because a lawyer would rely on both
-- equally" — surviving on the one surface where the rule has stopped being reference material and has become
-- a date on a live matter.
--
-- What this migration adds:
--   A. Three provenance columns on case_deadlines: source_origin, source_url, source_verification.
--   B. Their CHECKs, as closed sets, in 00031 C's constraint-table form — plus the URL-scheme constraint
--      that stops the new clickable link from being a stored-XSS vector.
--   C. Column comments, so the next reader of this schema does not have to infer the vocabularies.
--   D. The health probe, extended BEHAVIOURALLY: the columns AND their CHECKs, present AND validated.
--
-- ⚠️ ALL THREE COLUMNS ARE NULLABLE, AND ALL FOUR CHECKS ARE NULL-TOLERANT. This is not laxity, it is the
--    only correct shape here, for two separate reasons:
--
--      1. Every row that exists today predates this file. A NOT NULL column or a CHECK that rejects NULL
--         would either refuse to be added at all or would have to invent a provenance for rows whose
--         provenance is genuinely unrecorded.
--      2. Stage B renders NULL as EXACTLY what the tab shows today — the citation string, no badge, no link.
--         It does NOT infer an origin from `source_key`. It would be easy to: the built-in keys carry a
--         slash ("dubai/d1") and a firm rule's key carries a UUID, so a `LIKE '%/%'` would guess right most
--         of the time. Most of the time is the problem. A provenance badge is a claim about how far a
--         citation was verified, and a claim derived from a string shape is a claim the product cannot
--         actually stand behind — it would present an inferred "primary" beside a real one, on a legal
--         deadline, indistinguishably. An absent claim is honest; a guessed one is not.
--
-- ⚠️ THE WRITER IS STAGE B, AND IT IS TWO CALL SITES, NOT ONE. `court-rules/page.tsx` reaches a stored
--    deadline by two paths and both must carry the provenance:
--      • the INSERT at page.tsx:1331 ("Add to case"), and
--      • the 23505 REPAIR `.update()` at page.tsx:1417, which fires when the row is already there under
--        `case_deadlines_source_unique` and the recomputed due date differs from the stored one.
--    Omitting the repair path would reproduce, exactly, the bug the comment at page.tsx:1409-1414 records:
--    that write already had to be taught to carry `deadline_type`, because the INSERT set it from
--    `rule.category` and the repair did not, so a rule whose category had been CORRECTED kept the superseded
--    classification while everything else on the row was repaired — and "nothing renders that column today,
--    which is exactly why it would have gone unnoticed until something did". Provenance is the same shape
--    with a sharper edge: a rule re-sourced from an official instrument would keep the badge it had when it
--    was still unverified, on the row a lawyer reads to decide whether to trust the date.
--
-- ✅ THE OTHER CALL SITES WERE ENUMERATED, not assumed. `grep -rn 'from("case_deadlines")' src/` returns six:
--      • page.tsx:1331 (INSERT) and page.tsx:1417 (repair UPDATE) — stage B writes provenance at both.
--      • page.tsx:1360 — the read-back SELECT on the duplicate path. A read; stage B widens its column list.
--      • cases/[id]/page.tsx:385 — `toggleDeadlineDone`, an UPDATE of `status` ALONE. It must stay that way.
--        Ticking a deadline off is a statement about the WORK, not about the authority the date came from,
--        and re-stamping provenance from a completion toggle would let a row's sourcing drift on a click
--        that has nothing to do with sourcing.
--      • cases/[id]/page.tsx:343 — a DELETE. No provenance to carry.
--      • queries.ts:659 — `getCaseDeadlines`, the Deadlines tab read. Stage B adds the three columns to its
--        select list and to `CaseDeadlineRow`.
--    So the state this file protects is reachable from exactly two writers, and the CHECKs below sit under
--    both of them — which is the point of putting them in the database rather than in the payload builder
--    the two call sites do not share.
--
-- ⚠️ `REVOKE … FROM PUBLIC` alone is a NO-OP on hosted Supabase (00022). The one function this file replaces
--    names anon and authenticated explicitly, as its 00033 original did.
--
-- 🔁 OWNERSHIP — READ THIS BEFORE RE-APPLYING ANYTHING. D takes over `court_rules_migrations_ok()` from
--    00033 E. The chain's rule is that where two files disagree about an object's form the creating file is
--    the LATER one, and this file is the later one: an object created in two files is not a duplicate, it is
--    a regression waiting for the next single-file re-apply. This project has now hit that trap four times in
--    three files (00031/00032 on the probe itself, 00031/00033 on the history-cap function, its trigger, and
--    the rules-list index), so the consequence is stated rather than left to be discovered:
--
--    (00037 ships alongside this file and deliberately does NOT contest the probe — it defines its own
--    `court_rule_suppressions_ok()`. Its header still describes 00033 as the probe's owner, which this file
--    makes stale; correcting that sentence belongs to whoever owns 00037. Nothing about the two files'
--    apply order depends on it, because neither creates an object the other creates.)
--
--      ✅ RESOLVED MECHANICALLY, not by comment. This block used to carry a ⛔ "DO NOT RE-RUN 00033 AFTER
--         THIS FILE", because 00033 E still held its own `CREATE OR REPLACE FUNCTION
--         public.court_rules_migrations_ok()` and a one-off re-run would have replaced the body below with
--         one that knows nothing about the provenance columns — `/api/health` green on a database where A
--         and B never landed. 00033 E has since been DELETED down to a comment, exactly as 00031's and
--         00032's copies were, so the probe is created in this file and nowhere else and the ordering
--         hazard no longer exists. Recorded rather than removed: a comment is a weaker enforcement point
--         than a deletion (the §5 lesson), and this is what it looks like when the deletion finally lands.
--
-- Additive + idempotent, and safe to re-apply on a database where it has already run: ADD COLUMN IF NOT
-- EXISTS, a guarded ADD CONSTRAINT, a VALIDATE that is a no-op on an already-validated constraint, and
-- CREATE OR REPLACE. Nothing here rewrites an existing row.
--
-- Apply in the Supabase SQL Editor AFTER 00035.
--
-- 🔁 RE-APPLY REQUIRED ON THE LIVE DATABASE (added with 00041's fix pass). D gained one clause: that a closed
--    set EXISTS on `court_rules.jurisdiction` at all. See the note beside it in D for why that is an
--    existence test rather than a content test. Re-run this whole file, then confirm with
--    `SELECT public.court_rules_migrations_ok();` — expected `t`, because the live database has carried the
--    constraint since 00039. The full ordered runbook for that pass is in 00041's header.

SET search_path = public, extensions;

-- ============================================================
-- A. The three provenance columns.
--
--    They are stored on the DEADLINE rather than resolved from the rule at render time, and that is the same
--    decision 00031 C made for `court_rule_calcs.rule_title` and 00025 C made for `template_name`: a firm
--    rule can be edited or deleted, and a stored deadline that has to join to a live rule to say where its
--    date came from will one day say nothing, or say something that has since changed. What the tab must
--    show is the authority the date was computed under AT THE TIME, which is a fact about this row.
--
--    `source_verification` deliberately reuses the vocabulary of `RuleVerification` in src/lib/court-rules.ts
--    rather than inventing a parallel one — 'primary' | 'secondary' | 'unverified' | 'firm', with the same
--    meanings, including 'firm' for "firm-authored: not ours to verify". A second vocabulary for the same
--    concept is how a label map ends up handed a value it has no entry for (the 00025 D lesson), and here the
--    value would be crossing from application code into a database column and back out to a badge.
--
--    `source_origin` is the coarser question — did this date come from the built-in corpus or from the firm's
--    own list — and it is stored SEPARATELY rather than derived from `source_verification = 'firm'`, because
--    those are two different facts that only happen to coincide today. A built-in rule that could not be
--    verified is 'builtin' + 'unverified'; collapsing the pair would make it indistinguishable from a firm
--    rule, which is the exact conflation this migration exists to remove.
-- ============================================================
ALTER TABLE public.case_deadlines
  -- Where the rule behind this date came from: the built-in verified corpus, or the firm's own rule list.
  ADD COLUMN IF NOT EXISTS source_origin       TEXT,
  -- The official instrument the rule cites, when there is one to link. Rendered as a clickable link by
  -- stage B, which is what makes B's scheme constraint load-bearing rather than tidy.
  ADD COLUMN IF NOT EXISTS source_url          TEXT,
  -- How far the citation behind this date was verified. Same vocabulary as RuleVerification.
  ADD COLUMN IF NOT EXISTS source_verification TEXT;

-- ============================================================
-- B. Closed sets, a URL scheme, and a length cap.
--
--    00031 C's constraint-table form, for the reason 00031 C gives: the page's label maps cannot be handed a
--    value they have no entry for and silently fall through to the raw string.
--
--    NULL-tolerance is folded into every expression EXPLICITLY, and that is not decoration either. A bare
--    `source_origin IN ('builtin','firm')` already PASSES for NULL — `NULL IN (…)` evaluates to NULL and a
--    CHECK only fails on FALSE — so the two forms happen to behave identically here. Writing the
--    `IS NULL OR` out loud is the difference between a constraint that tolerates NULL because someone decided
--    it should and one that tolerates NULL by accident, and 00031 C has an entry
--    (`case_deadlines_status_check`) that folds `IS NOT NULL` IN for exactly the opposite reason. A reader
--    comparing the two must be able to see which behaviour was chosen.
--
--    ⚠️ ADDED NOT VALID AND THEN VALIDATED, in two steps rather than one — and the end state, an ordinary
--    VALIDATED CHECK, is the point rather than the lock profile. Pasted into the SQL Editor the whole file
--    runs in ONE transaction, so the ACCESS EXCLUSIVE lock the ADD takes is held until commit regardless and
--    the usual reason for splitting the two (letting the row scan run under SHARE UPDATE EXCLUSIVE) does not
--    apply here. What the split buys is that the ADD and the VALIDATE are separately guarded, so a database
--    left half-done by an interrupted earlier run converges instead of sticking — see the note in the loop.
--
--    Validating at all is what departs from 00031 C, which left every constraint NOT VALID. The difference is
--    that 00031 C was constraining columns that ALREADY HELD DATA it had not audited, where a scan can fail
--    and take the migration down with it. These three columns were created eleven lines ago: every
--    pre-existing row holds NULL in all three, and NULL satisfies all four expressions, so the scan cannot
--    fail. That makes VALIDATED reachable here, and D is the reason it is worth reaching — an unvalidated
--    CHECK is an assertion nobody has ever made about the stored rows, and a probe that cannot tell those
--    apart is the failure 00033 E exists to end. `VALIDATE CONSTRAINT` on an already-validated constraint is
--    a no-op rather than an error, so the loop stays re-runnable.
-- ============================================================
DO $$
DECLARE
  c RECORD;
BEGIN
  FOR c IN
    SELECT * FROM (VALUES
      ('case_deadlines', 'case_deadlines_source_origin_check',
       'source_origin IS NULL OR source_origin IN (''builtin'', ''firm'')'),
      -- The four values of RuleVerification, unchanged. 'firm' is a value here and not merely the absence of
      -- one, because "the firm authored this and it is not ours to verify" is a positive statement a badge
      -- can make, and it is a different statement from "we do not know where this came from" — which is what
      -- NULL means on this column and what stage B renders as nothing at all.
      ('case_deadlines', 'case_deadlines_source_verification_check',
       'source_verification IS NULL OR source_verification IN (''primary'', ''secondary'', ''unverified'', ''firm'')'),
      -- ⚠️ SECURITY: the whole point of F2(b) is that stage B turns this column into an href on the case
      -- Deadlines tab — a page a colleague reads about a live matter, showing a value that reached the
      -- database from a FIRM-AUTHORED rule. An unconstrained value here is therefore a stored-XSS vector:
      -- `javascript:...` in an href executes in the reader's session. This is the identical constraint 00031
      -- B put on `court_rules.source_url` for the identical reason, and it is repeated rather than assumed
      -- because the value is COPIED between the two tables — a rule's URL is snapshotted onto the deadline,
      -- so the guard has to sit on the column that is rendered, not only on the column it was read from.
      -- Anchored at both ends so a scheme cannot be smuggled in front of it.
      ('case_deadlines', 'case_deadlines_source_url_scheme',
       'source_url IS NULL OR source_url ~ ''^https?://[^[:space:]]+$'''),
      -- The length cap, in 00031 C's `case_deadlines_len` style and at its `court_rules_citation_len` figure
      -- of 500 for a URL. A SEPARATE constraint rather than an extension of `case_deadlines_len`: that one is
      -- already applied live and owned by 00031, and widening it would mean dropping and re-adding it from
      -- here, which is the two-owners trap in miniature — the moment two files both describe
      -- `case_deadlines_len`, a re-run of the earlier one silently restores the narrower form. One object,
      -- one owner. `source_origin` and `source_verification` need no cap: the closed sets above bound them
      -- far more tightly than any char_length could.
      ('case_deadlines', 'case_deadlines_source_url_len',
       'char_length(coalesce(source_url, '''')) <= 500')
    ) AS v(tbl, conname, expr)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
       WHERE conname = c.conname AND conrelid = ('public.' || c.tbl)::regclass
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (%s) NOT VALID', c.tbl, c.conname, c.expr);
    END IF;
    -- Unconditional, and outside the IF on purpose: it is what repairs a database on which an earlier
    -- revision of this file added the constraint NOT VALID and stopped there. The guard above tests for
    -- ABSENCE, so on that database it would skip — and the constraint would stay unvalidated, and D would
    -- report false forever with nothing in the chain able to fix it.
    EXECUTE format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I', c.tbl, c.conname);
  END LOOP;
END $$;

-- ============================================================
-- C. What the columns mean, recorded where the next reader of the schema will be.
-- ============================================================
COMMENT ON COLUMN public.case_deadlines.source_origin IS
  'Where the rule behind this date came from: ''builtin'' (the verified corpus in src/lib/court-rules-catalogue.ts) or ''firm'' (the firm''s own court_rules row). NULL on rows written before 00036; rendered as no badge rather than guessed from source_key.';
COMMENT ON COLUMN public.case_deadlines.source_url IS
  'Official instrument the rule cites, snapshotted from the rule at the time the deadline was stored. CHECK-constrained to ^https?:// because it is rendered as a clickable link.';
COMMENT ON COLUMN public.case_deadlines.source_verification IS
  'How far the citation was verified, in the vocabulary of RuleVerification in src/lib/court-rules.ts: primary | secondary | unverified | firm. NULL means unrecorded, which is not the same claim as ''unverified''.';

-- ============================================================
-- D. The health probe — extended BEHAVIOURALLY, and now owned here.
--
--    Everything 00033 E asserted, verbatim, plus 00036 A and B. It is reproduced in full rather than
--    wrapped or delegated because this chain has already established what happens to a probe that lives in
--    two files, and a wrapper would be a third file describing the same object.
--
--    The 00036 clauses assert the columns AND the constraints, and assert the constraints as VALIDATED
--    rather than merely present. That distinction is the whole difference between a probe and a head-count
--    here, and it is the direct descendant of 00033 E's own lesson about
--    `to_regprocedure(...) IS NOT NULL` being true of both the broken body and the fixed one. A constraint
--    added NOT VALID and never validated exists — `pg_constraint` has a row, an EXISTS test goes green — and
--    yet it has never been checked against a single stored row, so a database carrying rows that violate it
--    reports healthy. `convalidated` is the property that says the assertion has actually been made about the
--    data, so `convalidated` is what is tested.
--
--    `conrelid` is pinned on every new clause. Constraint names are unique per TABLE, not per schema, so a
--    bare `conname = 'case_deadlines_source_url_len'` would be satisfied by a same-named constraint on any
--    other table in the database. The 00033 clauses above are left exactly as they were — narrowing them is
--    a change to assertions that are currently passing on the live database, and this file's business is the
--    provenance columns.
-- ============================================================
CREATE OR REPLACE FUNCTION public.court_rules_migrations_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  RETURN
     -- 00031 F: the firm-rule cap. 00031 G: the retention function.
         to_regprocedure('public.enforce_court_rule_cap()') IS NOT NULL
     AND to_regprocedure('public.prune_court_rule_calcs(interval)') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'court_rules_cap' AND NOT tgisinternal)
     -- 00031 D: the duplicate guard on Add-to-Case.
     AND EXISTS (SELECT 1 FROM pg_indexes
                  WHERE schemaname = 'public' AND indexname = 'case_deadlines_source_unique')
     -- 00031 B/C: the constraints that make a deadline reachable and a link safe.
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'case_deadlines_case_required')
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rules_source_url_scheme')
     AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rules_period_paired')
     -- 00031 B: there is a closed set on `jurisdiction` AT ALL. Added late, because there was a stretch of
     -- this chain where there was not one and nothing said so: the row had been lifted out of 00031's loop
     -- into 00039, which left every database applied 00031..00038 — a pause the RUNBOOK sanctions — storing
     -- any string at all in the column the rules page GROUPS BY, while this probe reported green.
     --
     -- ⚠️ DELIBERATELY AN EXISTENCE TEST, which 00039 B rightly derides for its own purposes. The two probes
     -- ask different questions and both are needed. `court_rules_coverage_ok()` asks "are the members the
     -- RIGHT SEVEN" — a content question, and the wrong one to ask here, because this function must stay
     -- green at 00036 on a database that has not reached 00039. This clause asks the FLOOR question: "is the
     -- column constrained to a fixed list at all". "There is no closed set" is precisely the hole, and it is
     -- precisely what a floor probe is for. `conrelid` is pinned per the note above.
     AND EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conname = 'court_rules_jurisdiction_check'
                    AND conrelid = 'public.court_rules'::regclass)
     -- 00031 B.1: the rename happened (a database still on 00002 has period_days).
     AND EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'court_rules'
                    AND column_name = 'period_unit')
     -- 00032: identity is enforced on INSERT, and the CHECK that made a used rule undeletable is GONE.
     AND to_regprocedure('public.court_rule_calc_identifies_rule()') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'court_rule_calcs_identify' AND NOT tgisinternal)
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'court_rule_calcs_rule_identified')
     -- 00033 B: the history cap is the RING BUFFER, not 00031's rejecting body. Three properties, all
     -- inside ONE EXISTS over pg_proc so the privilege test cannot be handed a function that is missing:
     --   • SECURITY DEFINER — load-bearing, not cosmetic. A alone revoked DELETE on this table from
     --     `authenticated`, so a trim running with the caller's rights is refused with 42501 on the very
     --     insert it is meant to make room for. 00031's rejecting body never needed it and never had it,
     --     which is what makes it the cleanest single signal that the wrong body is installed.
     --   • the source contains the trim. A future body could be SECURITY DEFINER and still not trim.
     --   • it is NOT executable by `authenticated`, asserted here rather than beside its two siblings
     --     below because this is the one of the three that runs as the owner.
     AND EXISTS (
           SELECT 1
             FROM pg_proc p
             JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public'
              AND p.proname  = 'enforce_court_rule_calc_cap'
              AND p.pronargs = 0
              AND p.prosecdef
              -- `position()`, not `LIKE`: `court_rule_calcs` contains three underscores, and `_` is LIKE's
              -- single-character wildcard, so the pattern this used to be also accepted a body deleting
              -- from `courtXruleXcalcs`. Harmless here in practice and a false green in principle — the
              -- same defect 00041 was re-opened for. One notation, no metacharacters, nothing to remember.
              AND position('DELETE FROM public.court_rule_calcs' in p.prosrc) > 0
              AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
         )
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'court_rule_calcs_cap' AND NOT tgisinternal)
     -- 00033 C: the third cap.
     AND to_regprocedure('public.enforce_case_deadline_cap()') IS NOT NULL
     AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'case_deadlines_cap' AND NOT tgisinternal)
     -- 00033 D: the index the read actually uses.
     AND EXISTS (SELECT 1 FROM pg_indexes
                  WHERE schemaname = 'public' AND indexname = 'court_rules_tenant_created_idx')
     -- 00033 A: history is append-only for a user session. Asserted as the ABSENCE of a privilege, which is
     -- the only way a revoke that silently failed to apply is distinguishable from one that worked.
     AND has_table_privilege('authenticated', 'public.court_rule_calcs', 'UPDATE') = FALSE
     AND has_table_privilege('authenticated', 'public.court_rule_calcs', 'DELETE') = FALSE
     AND has_table_privilege('authenticated', 'public.court_rule_calcs', 'INSERT') = TRUE
     -- The internal trigger functions must NOT be reachable from a user session.
     AND has_function_privilege('authenticated', 'public.enforce_court_rule_cap()', 'EXECUTE') = FALSE
     AND has_function_privilege('authenticated', 'public.enforce_case_deadline_cap()', 'EXECUTE') = FALSE
     AND has_function_privilege('authenticated', 'public.prune_court_rule_calcs(interval)', 'EXECUTE') = FALSE
     -- 00036 A: the three provenance columns exist. Asserted individually rather than by counting three of
     -- them, so a partially applied ALTER (one column added, the statement then interrupted) is reported as
     -- the incomplete state it is rather than passing on an arithmetic coincidence.
     AND EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'case_deadlines'
                    AND column_name = 'source_origin')
     AND EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'case_deadlines'
                    AND column_name = 'source_url')
     AND EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'case_deadlines'
                    AND column_name = 'source_verification')
     -- 00036 B: the CHECKs are PRESENT and VALIDATED. `convalidated` is the behavioural half — a constraint
     -- added NOT VALID and never validated has a pg_constraint row and has never been checked against a
     -- stored row, so an existence test alone would go green over a column that had never actually been
     -- constrained. `contype = 'c'` keeps a same-named object of another kind from satisfying the clause,
     -- and `conrelid` keeps a same-named constraint on another table from doing so.
     AND EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conname = 'case_deadlines_source_origin_check'
                    AND conrelid = 'public.case_deadlines'::regclass
                    AND contype = 'c' AND convalidated)
     AND EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conname = 'case_deadlines_source_verification_check'
                    AND conrelid = 'public.case_deadlines'::regclass
                    AND contype = 'c' AND convalidated)
     -- The XSS guard specifically. It is the one constraint here whose absence is a security regression
     -- rather than a data-quality one, which is why it is worth a probe line of its own.
     AND EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conname = 'case_deadlines_source_url_scheme'
                    AND conrelid = 'public.case_deadlines'::regclass
                    AND contype = 'c' AND convalidated)
     AND EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conname = 'case_deadlines_source_url_len'
                    AND conrelid = 'public.case_deadlines'::regclass
                    AND contype = 'c' AND convalidated);
END;
$$;
REVOKE ALL ON FUNCTION public.court_rules_migrations_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.court_rules_migrations_ok() TO service_role;
