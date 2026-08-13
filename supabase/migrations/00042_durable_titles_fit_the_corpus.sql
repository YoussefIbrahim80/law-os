-- E-CASE — 00042: the durable copies of a rule's text did not fit the columns they are copied into.
--
-- 🔴 THE DEFECT. "Add to case" and "Calculate" do not merely display a rule — they COPY it. The title goes
-- into `case_deadlines.title` and into `court_rule_calcs.rule_title` / `rule_title_ar`; the citation goes into
-- `case_deadlines.source`. Every one of those columns carries a length CHECK from 00031 F set at 300
-- characters. FOURTEEN built-in rules with a computable period — the only ones that reach the write, because
-- only a rule with a period is offered the button — carry a title longer than that:
--
--     dubai/d17 307en   dubai/d19 322en   abudhabi/a2 307en   difc/f12 445en/373ar   adgm/g3 341en
--     adgm/g12 462en/457ar   adgm/g16 354en/304ar   rak/k5 307en   {dubai,abudhabi,sharjah,rak,federal}/ps2 348en
--     difc/f13 462en/349ar
--
-- ⚠️ THIS LIST AND ITS COUNT WERE STALE FOR A WHILE, AND THE REASON IS THE INTERESTING PART. It said THIRTEEN
-- and omitted difc/f13. A later primary-source pass added RDC 44.80's missing third trigger limb to f13 and
-- the missing judicial-review carve-out (r. 227(2)/r. 223) to g12, which pushed f13 from 445 to 462 and g12
-- from 316/325 to 462/457. The rules changed; the count that described them did not. That is this corpus's
-- own standard broken by the pass that was enforcing it: an unchecked count stated in the confident register
-- of a verified fact is worse than none. RE-MEASURE THIS LIST WHENEVER A TITLE CHANGES — the predicate is
-- `titleEn.length > 300 || titleAr.length > 300` filtered to rules carrying a `period`.
--
-- A lawyer picks one, enters an event date and presses the button. The INSERT is refused with 23514, which
-- the page maps to "Something in that rule is not valid. Check what you entered." — naming a field the lawyer
-- never filled in, on a rule they did not write, with no edit that could make it succeed.
--
-- ⚠️ AND THE FAILURE IS LOCALE-DEPENDENT, which is the part that makes it a trust bug rather than an error
-- message. All five copies of `ps2` are 348 characters in English and 297 in Arabic. The identical click, on
-- the identical matter, on the identical day, FAILS on /en and SUCCEEDS on /ar. A colleague who attached it
-- from the Arabic UI sees the deadline on the case; the one who tried from the English UI is told their input
-- was invalid.
--
-- ⚠️ TWO OF THE FOURTEEN PREDATE THIS BRANCH. `dubai/d17` and `abudhabi/a2` are on `feat/mohammed/court-rules`
-- (PR #8), so THIS MIGRATION IS REQUIRED BY PR #8 TOO, not only by the §3.1 coverage branch. Any database
-- running PR #8's code needs it. Nine more arrived with the coverage pass and the last two (`difc/f12`,
-- `adgm/g12`) arrived with the review fix that wrote each ADGM/DIFC division into its own title — a defect
-- that GREW while it was being fixed, which is the argument for bounding the whole set rather than counting
-- the offenders once.
--
-- ⚠️ AND THIS FILE ITSELF WAS THE THIRD INSTANCE OF THIS BRANCH'S SIGNATURE FAILURE. The code-side mirror of
-- this migration shipped BEFORE the migration did: `DURABLE_TEXT_LIMITS` in src/lib/court-rules.ts and three
-- assertions in src/lib/court-rules.check.mts were all written naming "migration 00042" IN THE PAST TENSE
-- while no such file existed. The check script printed
--
--     ok  every rule title fits case_deadlines.title and court_rule_calcs.rule_title/_ar (1000, migration 00042)
--
-- over live databases whose CHECKs still said 300, on a corpus the same pass had just lengthened past 300 in
-- two more places. A GREEN TICK OVER A STATE THE REPORTER DOES NOT OBSERVE, for the third time on this branch
-- (00039/00040's probes matched the SQL their author typed rather than the SQL Postgres stores; 00041 printed
-- a green tick and then rolled itself back). The check script has since been given something to observe — it
-- now asserts that a file named `00042_*.sql` exists and mentions both constraint names and both numbers.
-- That is the repo-side half. The database-side half is section D below.
--
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- WHAT THIS FILE DOES, AND WHAT IT DELIBERATELY DOES NOT.
--
-- It widens the TWO constraints on the COPY-TARGET columns:
--
--     case_deadlines_len     title  300 → 1000     source  300 → 500     description  2000 (unchanged)
--     court_rule_calcs_len   rule_title  300 → 1000    rule_title_ar  300 → 1000    builtin_rule_key 64 (unchanged)
--
-- It leaves `court_rules_title_len` and `court_rules_citation_len` — the constraints on the columns a lawyer
-- TYPES into — at 300, untouched.
--
-- ⚠️ THAT ASYMMETRY IS THE FIX, NOT AN INCONSISTENCY IN IT. 00031 F's own section header says what its caps
-- are for: bounding an unbounded direct PostgREST write, and 300 was chosen to mirror the `maxLength={300}`
-- on the firm-rule editor's fields. That is a hostile-input bound sized for a text box. `case_deadlines.title`
-- and `court_rule_calcs.rule_title` never receive typed input — they receive a COPY of a code-authored,
-- source-verified statement of UAE law, whose length is not editorial padding. The abuse bound survives at
-- 1000: still hard, still bounded, still double the longest thing the corpus holds.
--
-- 🔴 THE TITLES WERE NOT SHORTENED, AND THAT WAS THE WHOLE DECISION. In this corpus the length IS the
-- content: the qualifiers sit at the END of exactly these titles. `ps2` ends "and personal-status proceedings
-- are governed by their own statute"; `d19` names the Rental Disputes Settlement Centre; `g3`/`g16` name the
-- ADGM division whose disapplication of r. 44(1) is the entire reason the `track` axis exists. Cutting to fit
-- a CHECK — or truncating at write time — deletes the limitation and leaves a fluent, confident, WRONG
-- sentence in the one row that outlives every screen. Fit the code to the law, never the reverse.
--
-- WHY 1000 SPECIFICALLY — IT IS DERIVED, NOT PICKED, AND IT WAS RE-MEASURED AGAINST THIS TREE.
--   • BELOW: it must clear the WHOLE corpus, not merely the rules that can reach the write today. The longest
--     built-in title is 481 characters (`abudhabi/a10`, English; 415 Arabic) on a rule with NO period, so it
--     cannot fail right now — and the day someone gives that rule a period the bug is live again, in the one
--     edit nobody would think to check a length against. Seven such rules exist (`abudhabi/a10` 481, the five
--     copies of `ps15` at 388, `rak/k6` at 369). Sizing to the reachable subset instead of to the whole set is
--     precisely the mistake §3.1 exists to correct, applied to a number instead of to a closed set.
--   • ABOVE: `case_deadlines.description` is BUILT from the title — the attach handler interpolates it into
--     `deadlineDescription`, prefixes the forum sentence and appends every caveat that fired — so the
--     description is always the longer string and its 2000 cap is the real ceiling. The overhead was
--     RE-MEASURED by rebuilding that composition from src/i18n/messages/{en,ar}.json with an EMPTY title:
--
--         en  62 forum sentence (the longest of the seven labels, `federal`)
--           +  43 `deadlineDescription` minus `{rule}`, with `{event}` rendered
--           + 732 all five caveats (263 + 132 + 135 + 103 + 99)
--           +   4 spaces joining the caveats  +  2 spaces joining the three parts   =  843
--         ar  63 + 49 + 636 (229 + 124 + 111 + 89 + 83) + 4 + 2                     =  754
--
--     So 843 is the worst case across BOTH locales, and 1000 + 843 = 1843 leaves 157 characters under the
--     2000 cap even with a title at the cap. Raising `title` past 1157 without raising `description` would
--     not fix anything; it would MOVE the same refusal onto the next column along.
--
--     Section D asserts that coupling in the database, and it does so CAP AGAINST CAP, which is a strictly
--     different statement from "the corpus fits". The corpus-scoped version — longest title 481, so
--     481 + 843 = 1324 — clears 2000 with any title cap whatsoever, including one somebody widens to 1900
--     tomorrow, because the corpus's longest title is not a function of the cap. Only a comparison of the two
--     CAPS notices that edit, and the stored constraint definitions are the one place both are readable.
--
--     ⚠️ 843 REPLACES AN EARLIER 800, AND THE EARLIER FIGURE WAS NOT MERELY ROUNDED — it came from a
--     component sum (725 en / 627 ar) that predates the forum sentence this branch adds to the description,
--     and a later revision of the same sum reached 859 by budgeting each of the two interpolated dates at 20
--     characters when `formatIsoDay` renders at most 12 (en, "Jan 10, 2020") and 14 (ar, a day in the month
--     with the longest Arabic name), measured over every day from 2020 to 2032. Both the low figure and the
--     high one were arithmetic about the message files rather than a measurement of them. (No Arabic sample
--     is quoted here on purpose: this file is pasted into the SQL Editor by hand, and a right-to-left run
--     inside a comment is the kind of thing an editor reflows.)
--
--     ⚠️ AND WHAT 843 DOES NOT PROVE, because this file is in a chain that has shipped six green ticks over
--     unobserved state. It is a NUMBER COPIED INTO SQL. Postgres cannot read src/i18n/messages, so section D
--     mirrors `DESCRIPTION_OVERHEAD_BUDGET` in src/lib/court-rules.ts (the definition site, measured there)
--     and NOTHING IN POSTGRES COMPARES THE TWO. Be precise about the residue, because an overclaim here is
--     how a true warning gets discounted: lengthening a caveat string DOES turn a gate red — the check script
--     re-measures the composition from the message files and fails — but that red points at the TypeScript
--     constant only. Nothing at all reconciles this SQL literal with it, so the two can drift apart in the
--     one direction Postgres will never notice. The mirror is the least-bad option available inside a
--     migration — the alternative is asserting no coupling at all — and it is stated here rather than
--     implied so that the next person to widen a cap knows the number has to be re-measured, not re-derived.
--
-- MEASURED, NOT ASSUMED, AND MEASURED TWICE. The corpus was re-measured against this working tree before this
-- file was written, because it had changed since the widening was decided: 150 rules, longest titleEn 481
-- (`abudhabi/a10`), longest titleAr 415 (`abudhabi/a10`), longest citation 344 (`rak/k6` — already over the
-- old 300 `source` cap, and one added `period` away from failing identically). At the proposed caps: ZERO
-- titles and ZERO citations over. If a future edit changes that, `court-rules.check.mts` fails before a
-- lawyer does.
--
-- WHY `source` MOVES TOO, when the reported defect is about titles. `case_deadlines_len` is ONE constraint
-- spanning three columns, so re-stating it forces a number for each; `source` receives the CITATION, which is
-- the same class of copied corpus value; `rak/k6`'s is already 344; and 500 is the figure 00036 already chose
-- for `case_deadlines_source_url_len` on the sibling provenance column, so the table's copied-provenance
-- columns stay consistent with each other.
--
-- 00031 IS NOT RE-RUN AND ITS 300s ARE NOT EDITED. Its loop is a name-guarded create-if-missing
-- (`IF NOT EXISTS (… conname = …) THEN ADD CONSTRAINT`), and this file reuses BOTH constraint names — so once
-- 00042 has run, re-applying 00031 finds the widened constraints under those names and SKIPS them. It cannot
-- reinstate 300. That is the same guard-is-load-bearing property 00039 A records, and it is why the
-- `court_rules_jurisdiction_check` precedent (moving a row OUT of 00031) is deliberately not followed here.
--
-- Idempotent, and safe to re-run: each constraint is dropped by name before it is added, so a database that
-- already carries the widened form converges to the same place.
--
-- ⚠️ NOT VALID, AND FOR A STRONGER REASON THAN LOCK AVOIDANCE. `case_deadlines` was created in 00002, long
-- before 00031 first constrained it, and 00031 added its CHECK `NOT VALID` — so no row written between 00002
-- and 00031 has ever been checked against any length at all. A `VALIDATE CONSTRAINT` here would scan those
-- rows, and one legacy row over 1000 characters would raise, which in a transactional DDL file means ROLLING
-- BACK THIS ENTIRE MIGRATION over a row that has nothing to do with the defect. That is 00041's failure mode
-- wearing different clothes. A `NOT VALID` CHECK is still enforced on every INSERT and UPDATE, which is the
-- whole of what the copy path needs.
--
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════
-- 📋 WHAT MOHAMMED RUNS FOR THIS FILE. IT IS ONE STEP, AND IT GOES ON TOP OF 00041's LIST — IT DOES NOT
--    REPLACE IT. Run 00036 → `SELECT public.court_rules_migrations_ok();` → 00041 first, exactly as 00041's
--    own header says, and only then this file.
--
--   STEP 5 (00041's header ends at step 4). Paste ALL of THIS file into the Supabase SQL Editor and run it.
--          It ends in a SELECT, so the Editor renders ONE ROW with eight columns. Expected:
--
--              verdict                          = '✅ 00042 OK — the durable copy targets now fit the corpus…'
--              durable_len_ok                   = t
--              case_deadlines_title_cap         = 1000
--              case_deadlines_source_cap        = 500
--              case_deadlines_description_cap   = 2000
--              calcs_rule_title_cap             = 1000
--              calcs_rule_title_ar_cap          = 1000
--              jurisdiction_comment_corrected   = t
--
--          ❌ "Success. No rows returned" means you ran a copy of this file that ended in `RAISE EXCEPTION`.
--             There is no such copy — but if you ever see that, the transaction rolled back and nothing
--             applied. Re-run this version.
--          ❌ Any cap column reading 300 means the DROP-then-ADD did not take. Any cap column reading NULL
--             means the constraint is missing entirely, or Postgres renders `pg_get_constraintdef` in a shape
--             section D cannot read — in which case the CONSTRAINTS may well be correct and the PROBE wrong,
--             which is exactly the 00039/00040 mistake. Check by hand before touching the constraints:
--
--                 SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
--                  WHERE conname IN ('case_deadlines_len', 'court_rule_calcs_len');
--
--   STEP 6. Call /api/health with the secret header. Expected: `court_rules_durable_len_00042: true`, every
--           other migration key still true, and `migrationsComplete: true`.
--           The key EXISTS: src/app/api/health/route.ts seeds `court_rules_durable_len_00042: false` in the
--           defaults literal and assigns it from this file's RPC. Count the keys as well as reading them —
--           `jq '.migrations | length'` must read 19. An ABSENT key is not a false one: `migrationsComplete`
--           is `.every(Boolean)` over the keys that are THERE, so a route that had never added this one would
--           report true on a database that has never applied 00042. `null` for this key means exactly that.
--
--   VERIFY IN THE PRODUCT, which is the gate this repo requires. TWO FIXTURES, chosen for what each one
--   exercises rather than for coverage of the list:
--     • `difc/f12` on /en AND on /ar. At 445 English / 373 Arabic it is the LONGEST title on any rule that has
--       a period, and it is over 300 in BOTH languages — so one attach exercises `case_deadlines.title`,
--       `court_rule_calcs.rule_title` and `rule_title_ar` at once, in either locale. (`adgm/g12` 316/325 and
--       `adgm/g16` 354/304 are over in both languages too; f12 is simply the largest.) Confirm a row appears
--       in the calculation-history panel AND on the case Deadlines tab, in both locales.
--     • Any `*/ps2` rule on /en. At 348 English / 297 Arabic it is the LOCALE-SPLIT case — before this file
--       it fails on /en and succeeds on /ar for the same rule on the same matter — so it is the one that
--       proves the asymmetry is gone rather than merely that the cap moved.
--
-- ⛔ DO NOT RE-RUN 00031. Its rows for both constraints are name-guarded and would be skipped; re-running it
--    would change nothing here while taking locks across the whole rest of the file.
-- ⛔ DO NOT RE-RUN 00039 OR 00040 AFTER THIS FILE, for the reason 00041's header gives. Section C below
--    exists precisely so that a stale COMMENT stored by 00039 can be corrected WITHOUT re-running it.
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════

SET search_path = public, extensions;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- A. `case_deadlines_len` — the constraint the "Add to case" INSERT hits.
--
-- DROP-then-ADD rather than a second constraint, because a CHECK is ONE object and these three columns share
-- it: adding a wider one alongside would leave the 300 in force and change nothing a lawyer can see. Same
-- name, so 00031's guarded row is inert afterwards (see the header).
--
-- ⚠️ THE CLAUSE-ORDER WARNING THAT USED TO SIT HERE WAS ON THE WRONG CONSTRAINT, and that is worse than
-- having none: it steered readers away from the safe table and toward the dangerous one. It is FALSE of
-- this constraint. `constraint_len_cap` finds a column with `position(p_col in p_def)`, and none of
-- `title`, `description`, `source` is a substring of another — so each lookup lands on its own clause in
-- ANY order and the probe reads the right cap however these three are arranged. Reorder them freely.
-- The real hazard is on `court_rule_calcs_len` in section B, where it IS live. See the warning there.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.case_deadlines DROP CONSTRAINT IF EXISTS case_deadlines_len;

ALTER TABLE public.case_deadlines
  ADD CONSTRAINT case_deadlines_len
  CHECK (
    char_length(title) <= 1000
    AND char_length(coalesce(description, '')) <= 2000
    AND char_length(coalesce(source, '')) <= 500
  ) NOT VALID;

COMMENT ON CONSTRAINT case_deadlines_len ON public.case_deadlines IS
  'Bounds the DURABLE COPY of a court rule, not typed input. title 1000 and source 500 (widened from 300 by '
  '00042) clear the whole built-in corpus rather than the rules that have a period today: longest title 481, '
  'longest citation 344. description stays at 2000 and is the real ceiling, because it is built by '
  'interpolating the title, prefixing the forum and appending caveats: 1000 + 843 of overhead, measured '
  'across both locales from the message files (the derivation is on DESCRIPTION_OVERHEAD_BUDGET in '
  'src/lib/court-rules.ts). The firm-rule editor columns '
  'court_rules.title and court_rules.citation keep their own 300, which bounds what a lawyer TYPES.';

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- B. `court_rule_calcs_len` — the constraint the "Calculate" history INSERT hits.
--
-- BOTH title columns move, not only `rule_title`. `adgm/g16` is 304 characters in Arabic and `adgm/g12` is
-- 325, so `rule_title_ar` violates on its own — widening only the English column would leave the same defect
-- with the locales swapped, which is how it was hidden in the first place.
--
-- `builtin_rule_key` STAYS AT 64. It holds a code-generated `<jurisdiction>/<localId>` key, never user text,
-- and 00037's `court_rule_suppressions_key_shape` deliberately mirrors this exact figure on the same value;
-- moving one and not the other would desynchronise the two silently. (Cited by CONSTRAINT NAME, not by line
-- number: this sentence said "00037 line 110" and went stale the moment 00037's comments were edited, which
-- is the same failure the route.ts audit block dropped line numbers to avoid. A name is one grep from being
-- checked; a line number is a claim about a file that changes without telling you.)
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- 🔴 CLAUSE ORDER IS LOAD-BEARING HERE, AND ONLY HERE. `rule_title` IS A SUBSTRING OF `rule_title_ar`, so
-- `position('rule_title' in def)` matches inside the `rule_title_ar` clause if that clause comes first.
-- Section D would then read the ARABIC column's cap and report it as the English one. Widen `rule_title_ar`
-- to 2000 in that shape while leaving `rule_title` at 1000 and the probe returns 2000 >= 1000,
-- /api/health reports `court_rules_durable_len_00042: true`, and the English column is unprotected behind a
-- green tick — this branch's signature failure, reachable by nothing more exotic than a tidy-up that
-- reorders two clauses. KEEP `rule_title` BEFORE `rule_title_ar`, or change section D to match by word
-- boundary before you touch this.
ALTER TABLE public.court_rule_calcs DROP CONSTRAINT IF EXISTS court_rule_calcs_len;

ALTER TABLE public.court_rule_calcs
  ADD CONSTRAINT court_rule_calcs_len
  CHECK (
    char_length(rule_title) <= 1000
    AND char_length(coalesce(rule_title_ar, '')) <= 1000
    AND char_length(coalesce(builtin_rule_key, '')) <= 64
  ) NOT VALID;

COMMENT ON CONSTRAINT court_rule_calcs_len ON public.court_rule_calcs IS
  'The SNAPSHOT of a rule taken when a deadline was calculated. Both title columns are 1000 (widened from 300 '
  'by 00042) because the corpus is over 300 in Arabic as well as in English. builtin_rule_key stays at 64: it '
  'is a generated jurisdiction/localId key, and 00037 mirrors that same figure on the same value.';

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- C. A CORRECTION THAT IS NOT ABOUT LENGTHS AT ALL, and it is here because of WHERE it has to land.
--
-- 00039 stamped this onto the live database:
--
--     COMMENT ON CONSTRAINT court_rules_jurisdiction_check ON public.court_rules IS '… Defined in 00039, not 00031.'
--
-- That last sentence became FALSE when the seven-value row was restored to 00031's bootstrap loop. The two
-- files now state the requirement correctly — 00031 (c) says "THE TWO LISTS MUST BE KEPT IN STEP: an eighth
-- court system has to be added HERE and in 00039", and 00039 A says the same — while the string SITTING IN
-- THE DATABASE says the opposite.
--
-- ⚠️ AND THAT STRING IS THE ONE A DBA ACTUALLY READS. `\d+ public.court_rules` and
-- `SELECT obj_description(oid, 'pg_constraint') …` print the STORED comment, not the file. It is the only
-- artefact in this chain that survives a checkout of a different branch. Someone widening the set for an
-- eighth court system reads "Defined in 00039, not 00031", edits only 00039, and re-opens the bootstrap hole
-- 00039 A was written to close — reaching it from the database rather than from the repo.
--
-- 🔴 SO FIXING 00039's TEXT ALONE WOULD CHANGE NOTHING LIVE. Every database that exists already ran 00039,
-- and 00041's header forbids re-running it (00041 is the sole owner of the two probe functions, and 00039's
-- unguarded DROP-then-ADD is the only thing that widens an already-six-value constraint). A correction that
-- can only be delivered by re-running a file nobody may re-run is not a correction.
--
-- THE FIX THEREFORE MOVES OWNERSHIP, following the precedent 00039 B set for `court_rules_coverage_ok()`:
-- 00039's `COMMENT ON CONSTRAINT` statement is REPLACED THERE by a pointer to this file, and the comment is
-- stated HERE instead. `COMMENT ON` is unconditional — like `CREATE OR REPLACE FUNCTION` and unlike a
-- name-guarded `ADD CONSTRAINT` — so two owners really would mean whichever ran last wins, and this chain has
-- learned that lesson enough times. One object, one owner: the LAST file that needs it.
--
--   • LIVE DATABASE (at 00041, stale comment stored): this statement overwrites it. ✅
--   • FRESH BOOTSTRAP (00031 creates the constraint, 00039 re-adds it and now emits no comment, 00042 comments
--     it): identical end state. ✅
--   • The two agree, which is the requirement.
--
-- GUARDED BY EXISTENCE, deliberately. A bare `COMMENT ON CONSTRAINT` raises if the constraint is absent, and
-- an aborted statement here would roll back sections A and B — the whole point of this migration — over a
-- comment. Any database in the historical window where 00031 carried the row as a comment and 00039 had not
-- yet run has no such constraint. Cosmetic object, non-fatal failure.
--
-- No apostrophes in the comment text below, on purpose: it is emitted through EXECUTE inside a dollar-quoted
-- block, and a doubled quote inside a nested quoting level is exactly the kind of detail that is right when
-- written and wrong after the next edit.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
DO $do$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'court_rules_jurisdiction_check'
       AND conrelid = 'public.court_rules'::regclass
  ) THEN
    EXECUTE $c$
      COMMENT ON CONSTRAINT court_rules_jurisdiction_check ON public.court_rules IS
        'The seven UAE court systems. Membership is defined by an external authority, not by this product: '
        'Art. Two(2) of the decree issuing Federal Decree-Law No. 42 of 2022 turns on whether an emirate has '
        'transferred its local judiciary to the federal judiciary. Abu Dhabi, Dubai and Ras Al Khaimah have '
        'not; Sharjah acquired its own from 1 June 2025 (Sharjah Law No. 7 of 2025). Ajman, Umm Al Quwain and '
        'Fujairah have no local judiciary, so the federal courts ARE their courts and they need no value of '
        'their own. DIFC and ADGM are the only two free-zone court systems. CO-DEFINED BY TWO FILES, ON '
        'PURPOSE: 00031 creates this constraint on a fresh database through a name-guarded loop, and 00039 is '
        'the only thing that WIDENS one that already exists. AN EIGHTH COURT SYSTEM MUST BE ADDED IN BOTH, '
        'and in JURISDICTIONS in src/lib/court-rules.ts. This text is stamped by 00042 rather than by 00039, '
        'because it corrects a version 00039 had already written to every existing database and 00039 must '
        'not be re-run on a database that has passed it.'
    $c$;
  END IF;
END
$do$;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- D. The probe, and a shared helper that reads a cap out of a stored constraint definition.
--
-- ⚠️ READ THIS BEFORE COPYING THE PATTERN, because the obvious version of it is the bug 00041 exists for.
-- The natural way to write this is
--
--     substring(def from 'char_length\(title\) <= (\d+)')::int
--
-- and it carries the SAME defect twice over. First, it asserts a SYNTACTIC FORM the database is free to
-- rewrite: `pg_get_constraintdef` returns Postgres's own rendering of the parsed expression, not the SQL
-- above — it re-parenthesises, upper-cases `COALESCE`, appends `::text` to literals, and is at liberty to
-- render `char_length` under the name of the function it actually resolves to. Any of those and the pattern
-- matches nothing, the cap reads NULL, and the probe goes RED ON A PERFECTLY MIGRATED DATABASE. That is
-- 00039/00040's bug exactly. Second, the needle is interpolated INTO a pattern language, so a column name
-- containing a metacharacter would be silently reinterpreted — 00041's second bug, the `civil_commercial`
-- underscore.
--
-- SO THE HELPER SPLITS THE TWO JOBS AND USES A PATTERN LANGUAGE FOR NEITHER OF THEM WHERE IT MATTERS:
--   1. `position(p_col in p_def)` locates the COLUMN NAME as a plain literal. No metacharacters, nothing to
--      escape, nothing to remember — 00041's rule, applied to the caller-supplied half.
--   2. Only then does a FIXED, non-interpolated regex read the first `<=` after it. It never mentions
--      `char_length`, `coalesce`, parentheses or casts, so every rendering choice Postgres is entitled to make
--      is invisible to it. What is left is the one thing the constraint is actually about: the NUMBER.
--
-- And the comparison in the probe is `>=`, not `=`. A future migration widening these further must not turn
-- this red — the assertion is "at least this much room", which is the property the corpus needs.
--
-- ⚠️ IT IS STILL NOT A BEHAVIOURAL PROBE, AND SAYING SO IS PART OF THE FIX. The honest test is to insert a
-- 1000-character title and watch what the database does, and there is no way to do that here without a real
-- tenant and a real case. This reads the catalogue. It is materially better than an existence check — the
-- number under test is the number compared, so a database still at 300 reports red — but it cannot prove the
-- constraint is ENFORCED. The click-through in the header is what proves that.
--
-- The clause order in A and B is what makes `position()` land on the right cap; both are stated together here
-- so the coupling is not discovered by a failing probe six months from now.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.constraint_len_cap(p_def TEXT, p_col TEXT)
RETURNS INTEGER LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, public AS $$
  SELECT CASE
           WHEN p_def IS NULL OR p_col IS NULL          THEN NULL
           WHEN position(p_col in p_def) = 0            THEN NULL
           ELSE substring(substr(p_def, position(p_col in p_def)) from '<= *([0-9]+)')
         END::integer;
$$;

REVOKE ALL ON FUNCTION public.constraint_len_cap(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.constraint_len_cap(TEXT, TEXT) TO service_role;

COMMENT ON FUNCTION public.constraint_len_cap(TEXT, TEXT) IS
  'Reads the character cap a CHECK places on one column out of pg_get_constraintdef output. Finds the column '
  'name with position() — no pattern language, so a column name containing _ or % cannot be reinterpreted — '
  'then reads the first <= number after it with a fixed regex that never mentions char_length, coalesce or '
  'any other rendering Postgres is free to change. Returns NULL when the column is absent from the '
  'definition, which the caller must treat as FALSE and not as a pass.';

CREATE OR REPLACE FUNCTION public.court_rules_durable_len_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  dl_def        TEXT;
  calc_def      TEXT;
  dl_title      INTEGER;
  dl_desc       INTEGER;
  dl_source     INTEGER;
  calc_title    INTEGER;
  calc_title_ar INTEGER;
BEGIN
  SELECT pg_get_constraintdef(c.oid)
    INTO dl_def
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public'
     AND t.relname = 'case_deadlines'
     AND c.conname = 'case_deadlines_len';

  SELECT pg_get_constraintdef(c.oid)
    INTO calc_def
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public'
     AND t.relname = 'court_rule_calcs'
     AND c.conname = 'court_rule_calcs_len';

  IF dl_def IS NULL OR calc_def IS NULL THEN
    RETURN FALSE;
  END IF;

  dl_title      := public.constraint_len_cap(dl_def,   'title');
  dl_desc       := public.constraint_len_cap(dl_def,   'description');
  dl_source     := public.constraint_len_cap(dl_def,   'source');
  calc_title    := public.constraint_len_cap(calc_def, 'rule_title');
  calc_title_ar := public.constraint_len_cap(calc_def, 'rule_title_ar');

  -- NULL IS NOT A PASS, AND IN plpgsql IT IS NOT AUTOMATICALLY A FAIL EITHER — `NULL >= 1000` is NULL, and a
  -- function returning NULL to /api/health is a third state the endpoint has no column for. Stated
  -- explicitly so an unreadable definition reports the same red as a definition that reads 300.
  IF dl_title IS NULL OR dl_desc IS NULL OR dl_source IS NULL
     OR calc_title IS NULL OR calc_title_ar IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN
      dl_title      >= 1000
      AND dl_source >= 500
      AND dl_desc   >= 2000
      AND calc_title    >= 1000
      AND calc_title_ar >= 1000
      -- THE COUPLING, ASSERTED IN THE DATABASE AND NOT ONLY IN THE CHECK SCRIPT. `description` is built from
      -- the forum sentence, `title` interpolated into a template, and every caveat that fired — a worst case
      -- of 843 characters measured across both locales (en 843, ar 754; the term-by-term derivation is in
      -- this file's header and on `DESCRIPTION_OVERHEAD_BUDGET` in src/lib/court-rules.ts, which is where a
      -- re-measure belongs). A title cap that does not leave that much room under the description cap simply
      -- moves the 23514 one column along, where the error message is even less answerable. Without this
      -- clause, someone raising `title` to 1900 in SQL alone passes every line above and re-opens the defect.
      --
      -- ⚠️ 843 IS A MIRROR AND NOTHING RECONCILES IT. Postgres cannot read the message files, so this number
      -- is only as current as the last person to re-measure it; if a caveat string grows, this clause goes on
      -- returning TRUE while reserving too little. It errs in the safe direction for the caps in force today
      -- (2000 >= 1000 + 843, 157 spare) and it is deliberately NOT rounded down to a friendlier figure,
      -- because a lenient mirror is indistinguishable from a correct one at every layer that reads it.
      AND dl_desc >= dl_title + 843;
END;
$$;

REVOKE ALL ON FUNCTION public.court_rules_durable_len_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.court_rules_durable_len_ok() TO service_role;

COMMENT ON FUNCTION public.court_rules_durable_len_ok() IS
  'Do the columns that receive a COPY of a court rule have room for the corpus? Asserts the numeric caps in '
  'case_deadlines_len and court_rule_calcs_len as widened by 00042, plus the coupling that description must '
  'stay at least 843 above title — the measured worst-case overhead of the sentence the attach handler '
  'builds around the title, mirrored from DESCRIPTION_OVERHEAD_BUDGET in src/lib/court-rules.ts and not '
  'recomputable here. Catalogue-reading, not behavioural: it cannot prove the constraint is '
  'enforced, only that the number it carries is large enough.';

-- WHO CALLS THIS, AND WHY THE SHAPE OF THE CALL MATTERED. src/app/api/health/route.ts carries a
-- `court_rules_durable_len_00042` key that calls this function, and it is SEEDED `false` in the defaults
-- literal beside the other eighteen rather than being created when the RPC succeeds. That distinction is the
-- whole of it: a key that only appears on success is ABSENT, not false, and `migrationsComplete` computes
-- `.every(Boolean)` over the keys that are THERE — so an unseeded probe would have reported green on a
-- database that had never applied this file, which is the same shape of green-over-the-unobserved that
-- produced it. (This paragraph used to be a hand-off asking for that key. It was taken; the paragraph now
-- describes what exists, because a request left in a file nobody owns is not a delivery mechanism.)

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- E. The self-test, run at apply time, in the Editor where the operator can see it.
--
-- 🔴 IT DOES NOT RAISE. NOT EVEN ON FAILURE. That is a deliberate departure from the shape this fix was
-- specified in, and the reason is 00041's lesson taken one step further than 00041 took it.
--
-- 00041 learned that a self-test must not end in an UNCONDITIONAL `RAISE EXCEPTION`: DDL in Postgres is
-- transactional, the SQL Editor runs a pasted file as one transaction, so the exception at the bottom rolled
-- back every `CREATE OR REPLACE FUNCTION` above it. It printed a green tick over a state its own final
-- statement then discarded.
--
-- A CONDITIONAL raise has the same edge, and this file is the worst possible place for it. Ask what would be
-- discarded: sections A and B — the actual fix, the widened CHECKs — plus C's correction. And ask what is most
-- likely to be wrong when the test fails: NOT the two `ALTER TABLE` statements, which either parse or do not,
-- but section D's reading of `pg_get_constraintdef`. That is the component with a history in this chain: 00039
-- and 00040 both shipped probes that were red on healthy databases. A raise here would mean A PROBE BUG
-- DELETING A CORRECT MIGRATION — the constraints widened, the reader unable to see it, the transaction rolled
-- back, and the operator told the widening failed when it had succeeded.
--
-- ⚠️ THE GENERAL RULE, stated as the precondition 00041 identified: a self-test may abort the transaction only
-- when the transaction holds nothing worth keeping. In `supabase/verify/` that is true and rollback is the
-- feature. In `migrations/` it is false by definition. Here it is emphatically false, so this ends in a plain
-- SELECT: the Editor renders result rows prominently, the transaction COMMITS, and every number the verdict
-- was computed from is a column of its own so a ❌ says WHICH one — including the case where the caps are all
-- correct and only the probe cannot read them.
--
-- The scalar-subquery CTE guarantees exactly one row even when a constraint is missing entirely (the columns
-- read NULL). A construction that could return zero rows would print "Success. No rows returned", which in
-- this chain is the signature of the rollback bug above and would be read as one.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
WITH defs AS (
  SELECT
    (SELECT pg_get_constraintdef(oid) FROM pg_constraint
      WHERE conname = 'case_deadlines_len'   AND conrelid = 'public.case_deadlines'::regclass)   AS dl,
    (SELECT pg_get_constraintdef(oid) FROM pg_constraint
      WHERE conname = 'court_rule_calcs_len' AND conrelid = 'public.court_rule_calcs'::regclass) AS cc,
    (SELECT obj_description(oid, 'pg_constraint') FROM pg_constraint
      WHERE conname = 'court_rules_jurisdiction_check' AND conrelid = 'public.court_rules'::regclass) AS jc
)
SELECT
  CASE
    WHEN public.court_rules_durable_len_ok()
      THEN '✅ 00042 OK — the durable copy targets now fit the corpus. Add-to-case and Calculate no longer refuse the 13 period-bearing rules whose title exceeds 300, and */ps2 stops failing on /en while succeeding on /ar. NEXT STEP IS NOT OPTIONAL: call /api/health with the secret header and confirm court_rules_durable_len_00042 is true. Do NOT hard-code a key count from this message: the map grows, and it was 19 when this file was written and is 21 once 00043 and 00044 are applied. RUNBOOK.md carries the current number; what matters here is that THIS key is present and true. The route key already exists — an ABSENT key means you are running an older build, and migrationsComplete is every() over the keys that are THERE, so absent reads as passing.'
    ELSE '❌ 00042 FAILED — read the cap columns beside this one. 300 means the DROP-then-ADD did not take; NULL means the constraint is missing OR that section D cannot read this Postgres version''s rendering of it, in which case the constraints may be correct and the PROBE wrong. Check by hand with: SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conname IN (''case_deadlines_len'', ''court_rule_calcs_len'');'
  END                                                AS verdict,
  public.court_rules_durable_len_ok()                AS durable_len_ok,
  public.constraint_len_cap(defs.dl, 'title')        AS case_deadlines_title_cap,
  public.constraint_len_cap(defs.dl, 'source')       AS case_deadlines_source_cap,
  public.constraint_len_cap(defs.dl, 'description')  AS case_deadlines_description_cap,
  public.constraint_len_cap(defs.cc, 'rule_title')   AS calcs_rule_title_cap,
  public.constraint_len_cap(defs.cc, 'rule_title_ar') AS calcs_rule_title_ar_cap,
  -- Section C, asserted rather than assumed, and asserted from BOTH sides — the §3 canon that a correction is
  -- two claims. The old sentence must be GONE and the new one must be THERE: absence alone would also be
  -- satisfied by a NULL comment or by any unrelated string somebody stamped by hand, and presence alone would
  -- be satisfied by a comment that carried both. `position()`, not `LIKE`, per 00041.
  --
  -- ⚠️ THE NEEDLE MUST NOT APPEAR IN THE REPLACEMENT TEXT. Section C therefore describes the old wording
  -- rather than quoting it; quoting it there would make this column read false on a correctly applied
  -- database — a probe defeated by its own subject, which is this chain's recurring shape.
  (
    defs.jc IS NOT NULL
    AND position('Defined in 00039, not 00031' in defs.jc) = 0
    AND position('CO-DEFINED BY TWO FILES' in defs.jc) > 0
  )                                                  AS jurisdiction_comment_corrected
FROM defs;
