-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- 00044 — case_deadlines carries BOTH languages of the legal statement it copies.
--
-- THE DEFECT, AND IT WAS FOUND BY DRIVING THE PRODUCT, NOT BY READING IT. `case_deadlines.title` held ONE
-- string, written in whichever locale the lawyer happened to be using when they pressed "Add to case". The
-- click-through attached difc/f12 from /en, then attached the same provision from /ar at the same event
-- date, then opened the case Deadlines tab on /ar — and read an ENGLISH legal statement, with an f12 row
-- count of 1.
--
-- The row count is the point. Round 2 gave the deadline a CANONICAL identity (`provisionId#forumGroup@date`)
-- so that one obligation attached from two tabs is refused as a duplicate instead of appearing twice. That
-- fix is correct and stays. But it FROZE the language: before it, the second attach from /ar created its own
-- row carrying the Arabic title, so an Arabic reader at least had one. Now the first writer's language is
-- permanent. The dedup did not cause the single-column defect; it removed the accident that was concealing it.
--
-- WHY THIS TABLE WAS THE ONE LEFT SINGLE-VALUED. The sibling durable copy in this same feature,
-- `court_rule_calcs`, has carried `rule_title` AND `rule_title_ar` since 00031, and the attach page has
-- always written both. `case_deadlines` — the copy that lands on a real matter and outlives every screen —
-- was the one that was missed. docs/court-rules.md already recorded this under "Deliberately not fixed", and
-- already recorded that the objection which deferred it ("an un-applied column-adding migration breaks the
-- tab outright rather than degrading it") had been DISPROVED by 00036, leaving it "a straightforward piece
-- of work waiting for someone to judge it worth a migration". The click-through is that judgement.
--
-- WHAT WAS REJECTED, so the choice is on the record rather than merely un-chosen. Resolving the title
-- against the live corpus at render time was considered and refused. `due_date` was computed ONCE, at attach
-- time, from the period the rule carried then, and `deadlineSourceKey` deliberately excludes the period so
-- that re-attaching COLLIDES and the 23505 repair path rewrites the date. Refreshing only the TEXT would
-- therefore render a corrected sentence ("within 30 days") beside a due date computed at 60 — a
-- self-contradicting row that reads as more authoritative than the one it replaced, on the surface a lawyer
-- works from. Staleness is a property of the whole row, not of the title, and the system already has the
-- right answer to it: detect → name the affected matters → re-attach → one write rewrites date, title,
-- description, category and provenance together.
--
-- ⬜ THE REAL GAP THAT ARGUMENT WAS REACHING FOR IS STILL OPEN AND IS NOT THIS FILE'S: `ImpactPanel` covers
-- corrections to a FIRM's own rules and nothing at all covers corrections to the BUILT-IN corpus, which ship
-- as a deploy and tell nobody. Five rules on this branch were found stating the law wrong, four of them
-- overstating the time available. That is a real hole; it needs an impact channel, not a title that floats
-- free of its own date.
--
-- NO NEW ARABIC IS INTRODUCED HERE. `title_ar` comes from the verified corpus or from the firm's own
-- `court_rules.title_ar`; `description_ar` is composed from message keys that already exist in ar.json and
-- already pass EN/AR parity. Nothing in this change needs a translator to write a sentence. What IS new is
-- that the composed Arabic description is now assembled for a row attached from /en — a native read of that
-- composition is worth having, and it is listed in the runbook rather than assumed.
--
-- ⛔ DO NOT RE-RUN 00042 AFTER THIS FILE expecting it to cover the new columns. It does not and must not:
--    00042 owns `case_deadlines_len` and `court_rules_durable_len_ok()`, both of which stay exactly as they
--    are. The _ar bound lives in its OWN constraint, for two reasons stated at section B.
-- ⛔ DO NOT RE-RUN 00031. Its jurisdiction row is name-guarded create-if-missing and exists for fresh
--    bootstraps only.
--
-- APPLY AFTER 00043. Confirm `court_rules_durable_len_00042` is true at /api/health BEFORE pasting this,
-- because section C's coupling assertion is read against 00042's caps and is meaningless if those are absent.
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
SET search_path = public, extensions;

-- ── 0. DEPENDENCY GUARD — RAISE HERE, WHERE THE TRANSACTION HOLDS NOTHING, OR NOT AT ALL ─────────────
-- Section C's probe and section E's self-test both call `public.constraint_len_cap(text, text)`, which is
-- defined by 00042 and NOT by this file. Without this guard, applying 00044 to a database that never took
-- 00042 gets all the way to the closing SELECT before failing with
-- `function public.constraint_len_cap(text, text) does not exist` — and because the whole file is one
-- transaction, that error DISCARDS section A's ADD COLUMN and section B's constraint, while naming a probe
-- helper rather than the missing migration. The operator reads it as a probe fault, the columns are never
-- created, and every "Add to case" silently drops to the single-language rung.
--
-- 🔴 THAT IS 00041'S DEFECT WEARING A DIFFERENT COAT, IN THE FILE THAT CLAIMS TO HAVE DESIGNED IT OUT.
-- Section D of this file argues at length that it contains no RAISE because a self-test must never discard
-- the migration it vouches for — and then reintroduced exactly that abort through a FUNCTION CALL. The rule
-- was never "no RAISE"; it is "a raise is safe only when the transaction holds nothing worth keeping". So
-- the check moves to the ONE point where that is true: before any DDL has run.
DO $guard$
BEGIN
  IF to_regprocedure('public.constraint_len_cap(text, text)') IS NULL THEN
    RAISE EXCEPTION
      'ABORTED BEFORE ANY CHANGE: 00044 needs public.constraint_len_cap(text,text), which migration 00042 creates. Apply 00042 first, then re-run this file. Nothing was altered by this attempt.';
  END IF;
END
$guard$;

-- ── A. The columns ───────────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.case_deadlines
  ADD COLUMN IF NOT EXISTS title_ar       TEXT,
  ADD COLUMN IF NOT EXISTS description_ar TEXT;

COMMENT ON COLUMN public.case_deadlines.title_ar IS
  'The Arabic text of the legal statement this deadline copies. From 00044 onward `title` holds the English '
  'text (or the only language a firm rule has) and this holds the Arabic. A row written BEFORE 00044 may '
  'hold ARABIC in `title`, and there is NO BACKFILL, because nothing ever recorded which locale attached a '
  'row — so it cannot be reconstructed and must not be guessed at from the script of the stored string. The '
  'renderer''s fallback is one-sided for exactly that reason: ar falls back to `title`, en never falls back '
  'to `title_ar`.';

COMMENT ON COLUMN public.case_deadlines.description_ar IS
  'The Arabic composition of the deadline description, assembled at attach time from ar.json message keys. '
  'NULL is legitimate and is not a fault: an attach whose Arabic translator failed to load writes the date '
  'and loses the commentary, which is the same trade the provenance fallback already makes.';

-- ── B. The length bound, in its OWN constraint and not folded into case_deadlines_len ─────────────────
-- (i) 00036 B set exactly this precedent on exactly this table with `case_deadlines_source_url_len`. 00042
--     owns `case_deadlines_len`; re-running it — which its own header contemplates — would silently restore
--     a definition without the _ar clauses and drop this bound with no signal anywhere.
-- (ii) `constraint_len_cap` (00042 D) locates a column by PLAIN SUBSTRING: `position('title' in def)` matches
--     inside `title_ar`. Folding the _ar columns into `case_deadlines_len` would make 00042's still-live
--     probe read the wrong cap and STAY GREEN unless the bare names happened to come first. Keeping the _ar
--     pair in their own constraint removes that ordering hazard rather than documenting it — and within THIS
--     constraint `title_ar` must still precede `description_ar` for the same reason.
-- NOT VALID matches the house style: this is a widening on columns that are NULL on every existing row, so
-- there is nothing to re-check and no lock worth taking.
ALTER TABLE public.case_deadlines DROP CONSTRAINT IF EXISTS case_deadlines_bilingual_len;
ALTER TABLE public.case_deadlines
  ADD CONSTRAINT case_deadlines_bilingual_len
  CHECK (
    char_length(coalesce(title_ar, ''))       <= 1000
    AND char_length(coalesce(description_ar, '')) <= 2000
  ) NOT VALID;

COMMENT ON CONSTRAINT case_deadlines_bilingual_len ON public.case_deadlines IS
  'Mirrors DURABLE_TEXT_LIMITS in src/lib/court-rules.ts for the Arabic pair. 1000/2000 are the same numbers '
  '00042 put on `title`/`description`, and they are the same numbers because the Arabic text of a rule is '
  'the same statement in another script — the corpus maximum for titleAr is 415. Kept out of '
  'case_deadlines_len deliberately; see section B of 00044 for the two reasons.';

-- ── C. The probe ─────────────────────────────────────────────────────────────────────────────────────
-- Asserts FOUR things, and the first is the one the application actually depends on: the app's SELECT names
-- these columns, so their ABSENCE is a 42703 on the read, not a subtle mis-sizing.
--
-- ⚠️ WHAT THIS CANNOT SEE, stated because this chain has shipped seven green ticks over unobserved state:
-- it is CATALOGUE-READING. It proves the columns and their bound exist. It CANNOT prove the application ever
-- writes `title_ar` — a build that shipped the migration and forgot the write reports true here. The only
-- thing that observes the write is the browser gate in the runbook: attach from /en, read on /ar.
CREATE OR REPLACE FUNCTION public.court_rules_bilingual_deadline_ok()
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  has_title_ar BOOLEAN;
  has_desc_ar  BOOLEAN;
  bl_def       TEXT;
  cap_title_ar INTEGER;
  cap_desc_ar  INTEGER;
BEGIN
  SELECT
    count(*) FILTER (WHERE column_name = 'title_ar')       > 0,
    count(*) FILTER (WHERE column_name = 'description_ar') > 0
    INTO has_title_ar, has_desc_ar
    FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'case_deadlines';

  IF NOT (coalesce(has_title_ar, FALSE) AND coalesce(has_desc_ar, FALSE)) THEN
    RETURN FALSE;
  END IF;

  SELECT pg_get_constraintdef(c.oid)
    INTO bl_def
    FROM pg_constraint c
    JOIN pg_class t     ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public'
     AND t.relname = 'case_deadlines'
     AND c.conname = 'case_deadlines_bilingual_len';

  IF bl_def IS NULL THEN
    RETURN FALSE;                       -- NULL is a FAILURE, never a pass. 00042 D's note applies verbatim:
  END IF;                               -- `NULL >= 1000` is NULL, and a NULL return would read as green.

  cap_title_ar := public.constraint_len_cap(bl_def, 'title_ar');
  cap_desc_ar  := public.constraint_len_cap(bl_def, 'description_ar');

  RETURN cap_title_ar IS NOT NULL
     AND cap_desc_ar  IS NOT NULL
     AND cap_title_ar >= 1000
     AND cap_desc_ar  >= 2000
     -- The same coupling 00042 enforces on the English pair, with the same 843: a title cap the description
     -- cap cannot absorb merely relocates the overflow from one column to the other. 843 is the ENGLISH
     -- overhead and the Arabic composition measures 754 — the larger figure is used on purpose, so there is
     -- ONE number to keep in step with DESCRIPTION_OVERHEAD_BUDGET rather than two.
     AND cap_desc_ar >= cap_title_ar + 843;
END;
$$;

REVOKE ALL ON FUNCTION public.court_rules_bilingual_deadline_ok() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.court_rules_bilingual_deadline_ok() TO service_role;

COMMENT ON FUNCTION public.court_rules_bilingual_deadline_ok() IS
  'True when case_deadlines carries title_ar and description_ar and case_deadlines_bilingual_len bounds them '
  'at >= 1000 / >= 2000 with the description cap absorbing a 843-character composition overhead. '
  'CATALOGUE-READING, exactly like court_rules_durable_len_ok(): it observes the schema, never a write. A '
  'deployment that applied 00044 and shipped an application that never writes title_ar reports TRUE here. '
  'The write is observed only by attaching a deadline from /en and reading the case on /ar.';

-- ── D. The self-test, which COMMITS ──────────────────────────────────────────────────────────────────
-- NO RAISE, conditional or otherwise. Migration 00041 ended in a deliberate RAISE EXCEPTION, printed
-- "✅ 00041 OK" with both probe values true, and then discarded every CREATE OR REPLACE in its own
-- transaction — the most convincing possible way to be wrong. A self-test may abort only when the
-- transaction holds nothing worth keeping, which inside migrations/ is false by definition. The component
-- most likely to be wrong when this test fails is section C's READER, not sections A and B; a raise here
-- would delete a correct migration on the strength of a faulty probe.
--
-- Scalar subqueries in a FROM-less SELECT, so exactly ONE row is returned even when the constraint is
-- absent — zero rows is 00041's rollback signature and must not be reachable by any other means.
SELECT
  CASE
    WHEN public.court_rules_bilingual_deadline_ok()
      THEN '✅ 00044 OK — case_deadlines now carries both languages. An Arabic reader sees the Arabic legal statement on the case Deadlines tab regardless of which locale attached it. NEXT STEP IS NOT OPTIONAL AND IS NOT SQL: call /api/health with the secret header, confirm court_rules_bilingual_deadline_00044 is true AND that the map holds 22 keys — an ABSENT key is not a false one, because migrationsComplete is every() over the keys that are THERE. Then attach difc/f12 from /en and read the case on /ar: this file cannot observe the write, only the columns.'
    ELSE '❌ 00044 FAILED — read the columns beside this one. Both *_present false = section A did not run. Caps NULL = case_deadlines_bilingual_len is missing or section C cannot read this Postgres version''s rendering of it, in which case the constraint may be correct and the PROBE wrong. Check by hand: SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = ''case_deadlines_bilingual_len'';'
  END                                                                          AS verdict,
  public.court_rules_bilingual_deadline_ok()                                   AS bilingual_deadline_ok,
  (SELECT count(*) > 0 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'case_deadlines'
      AND column_name = 'title_ar')                                            AS title_ar_present,
  (SELECT count(*) > 0 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'case_deadlines'
      AND column_name = 'description_ar')                                      AS description_ar_present,
  public.constraint_len_cap(
    (SELECT pg_get_constraintdef(c.oid) FROM pg_constraint c
       JOIN pg_class t ON t.oid = c.conrelid
       JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public' AND t.relname = 'case_deadlines'
        AND c.conname = 'case_deadlines_bilingual_len'), 'title_ar')           AS title_ar_cap,
  public.constraint_len_cap(
    (SELECT pg_get_constraintdef(c.oid) FROM pg_constraint c
       JOIN pg_class t ON t.oid = c.conrelid
       JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public' AND t.relname = 'case_deadlines'
        AND c.conname = 'case_deadlines_bilingual_len'), 'description_ar')     AS description_ar_cap;
