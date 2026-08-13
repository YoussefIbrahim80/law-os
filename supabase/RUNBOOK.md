# Supabase runbook — migrations, seeds, scheduled jobs

All SQL is applied by hand in the Supabase **SQL Editor** (there is no migration runner yet). Every file is
individually idempotent (`IF NOT EXISTS` / `CREATE OR REPLACE`), so **running a file twice cannot fail**.
That is not the same claim as "re-applying is safe", and the difference has bitten this project six times.

> 🔧 **RUN THIS ON THE LIVE DATABASE — the §3.1 review-fix pass.**
>
> The §3.1 review pass edited files that are **already applied**, so "the chain is at `00041`" is no longer
> the same statement as "the database matches the repo". Two files (`00036`, `00041`) carry behaviour changes
> that only a re-run installs, and one file (`00042`) is NEW — the head of the chain is now `00042`, not
> `00041`. The steps below are the whole of it, in order, and each one names what the SQL Editor should
> print — an expected output is the only part of an apply step that can be checked.
>
> 1. **Paste ALL of `migrations/00036_case_deadline_provenance.sql` and run it.** Expected:
>    *Success. No rows returned.* `court_rules_migrations_ok()` gained a clause asserting that a closed set
>    exists on `court_rules.jurisdiction` **at all**, and one `prosrc LIKE` became `position()` — see the
>    `00036` section below. Safe to re-run by construction (`ADD COLUMN IF NOT EXISTS`, a name-guarded
>    `ADD CONSTRAINT`, a `VALIDATE` that no-ops when already validated, `CREATE OR REPLACE`).
> 2. **Run, on its own:** `SELECT public.court_rules_migrations_ok();` — expected `t`. This is the one call
>    that proves the new clause did not go red on the live database. **If it returns `f`, STOP and report
>    it; do not go on to step 3.**
> 3. **Paste ALL of `migrations/00041_coverage_probes_match_stored_sql.sql` and run it.** It ends in a
>    `SELECT`, so the Editor renders **one row, three columns**: `verdict = '✅ 00041 OK — …'`,
>    `court_rules_coverage_ok = t`, `court_rules_subject_ok = t`. A ❌ verdict means a probe still disagrees
>    with its constraint — the file's own header says what to check. *Success. No rows returned* means you
>    pasted the superseded copy that ended in `RAISE EXCEPTION` and rolled itself back; see the note in the
>    `00039`/`00040` block below.
> 4. **Paste ALL of `migrations/00042_durable_titles_fit_the_corpus.sql` and run it.** This is the file the
>    slot here used to reserve, and it is **not optional**: until it runs, the fourteen built-in rules that
>    carry a computable period AND a title over 300 characters are refused by `case_deadlines` with `23514`
>    on Add-to-case and by
>    `court_rule_calcs` on Calculate — including all five `*/ps2` copies, which fail from `/en` (348 chars)
>    and succeed from `/ar` (297) on the same rule, the same matter and the same day. It ends in a `SELECT`,
>    so the Editor renders **one row, eight columns**. Expected (this is `00042`'s own STEP 5 — compare it
>    literally):
>
>    ```
>    verdict                          = '✅ 00042 OK — the durable copy targets now fit the corpus…'
>    durable_len_ok                   = t
>    case_deadlines_title_cap         = 1000
>    case_deadlines_source_cap        = 500
>    case_deadlines_description_cap   = 2000
>    calcs_rule_title_cap             = 1000
>    calcs_rule_title_ar_cap          = 1000
>    jurisdiction_comment_corrected   = t
>    ```
>
>    (The stored verdict string continues past the ellipsis; what you are checking is the `✅`, the five cap
>    numbers and both `t`s. `jurisdiction_comment_corrected` is section C, not a length — it reports that the
>    stored `court_rules_jurisdiction_check` comment has been corrected, asserted from both sides: the old
>    sentence gone AND the new one present. See the `00039`/`00040` block below for why this file stamps it.)
>
>    - ❌ ***Success. No rows returned*** — STOP. That is the `00041` signature: a file that raised and rolled
>      itself back. This version of `00042` contains no `RAISE` at all, so it should be unreachable; if you
>      see it, **nothing applied** — report it rather than re-running.
>    - ❌ **Any cap column reading `300`** — the DROP-then-ADD did not take. Report it; do not hand-edit the
>      constraint.
>    - ❌ **Any cap column reading NULL** — either the constraint is missing, or section D cannot read this
>      Postgres version's rendering of it. **The CONSTRAINTS MAY BE CORRECT AND THE PROBE WRONG, which is the
>      `00039`/`00040` mistake.** Check by hand BEFORE changing anything:
>
>      ```sql
>      SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
>       WHERE conname IN ('case_deadlines_len', 'court_rule_calcs_len');
>      ```
>
>      **Read the NUMBERS, not the wording.** `pg_get_constraintdef` prints Postgres's own rendering of the
>      parsed expression, not the SQL `00042` contains — that is the whole reason section D reads it the way
>      it does, and an operator who compares against a literal string here will report a correct migration as
>      failed. What survives the re-rendering is only this: **each column name appears, and the first `<=`
>      after it carries its cap.** Check those five facts and nothing else:
>
>      - `case_deadlines_len` — `title` → `<= 1000`, `description` → `<= 2000`, `source` → `<= 500`
>      - `court_rule_calcs_len` — `rule_title` → `<= 1000`, `rule_title_ar` → `<= 1000`
>
>      **Everything else on those lines is Postgres's choice and none of it is a fault**, so do not treat any
>      of it as a mismatch: `char_length` may print as `length` or under whatever function the call actually
>      resolved to; `coalesce` may be upper-cased; `''` may gain a `::text` cast and the column a `(col)::text`
>      one; extra parentheses may appear around the whole expression and around each comparison; and because
>      both constraints are deliberately `NOT VALID` (`00042`'s header says why — a legacy row over the cap
>      would otherwise roll the whole migration back), **the definition ends in `NOT VALID`** — that is
>      expected, not a half-applied migration.
>
>      If all five numbers are right, **the migration succeeded and the probe is what needs fixing** — report
>      it that way round, and do not hand-edit the constraints. If a number reads `300`, the DROP-then-ADD did
>      not take and the database is still on `00031`'s form. If a column name does not appear **at all**, that
>      is a different thing again: `00031`'s form names the very same columns, so an absent column name means
>      the constraint under that name is not either version — report it, do not widen it by hand.
>
>      ⚠️ There is no non-circular way to settle this from SQL alone: every other check available here —
>      `court_rules_durable_len_ok()`, `constraint_len_cap()`, this endpoint key — reads the same rendered
>      text through the same helper, so agreeing with it proves nothing about it. Your eyes on the five
>      numbers are the independent reading. The genuinely independent test is behavioural and lives in the
>      product — the **verify in the PRODUCT** paragraph at the end of this box, attaching `difc/f12`.
> 5. **Paste ALL of `migrations/00043_onboarding_followups_are_observable.sql` and run it.**
>
>    ⚠️ **THIS ONE IS NOT §3 WORK AT ALL — it is a §5 / PR #7 defect, fixed here because this is where it was
>    found.** It touches no court-rules object; it adds two read-only functions and nothing else. It is in
>    this box because step 6 below cannot pass without it: the route already carries the key.
>
>    What it closes: `/api/health` reported `migrationsComplete: true` on a database that had applied
>    `00025` and NEITHER `00026` NOR `00027` — including one whose onboarding **"Avg. time" KPI still renders
>    a NEGATIVE number of days**, the exact defect `00027` exists to fix. Both follow-ups are
>    `CREATE OR REPLACE` at **unchanged signatures**, and `00025`'s `onboarding_migrations_ok()` resolves
>    every function by signature and satisfies every other assertion it makes out of `00025` alone. A **false
>    green**, not a gap: a missing key reads red and says so, this one said the opposite of the truth.
>
>    It ends in a `SELECT`, so the Editor renders **one row, ten columns**. Expected:
>
>    ```
>    verdict                      = '✅ 00043 OK — §5's follow-ups 00026 and 00027 are installed…'
>    onboarding_followups_ok      = t
>    clamp_00027_present          = t
>    clamp_00027_inside_avg       = t
>    one_offset_bound_00026       = t
>    four_digit_bound_gone_00026  = t
>    c_max_offset_uses_00026      = 5
>    no_change_guard_00026        = t
>    created_by_releases_00026    = t
>    all_three_bodies_readable    = t
>    ```
>
>    - ❌ **`all_three_bodies_readable = f`, or any column NULL** — a function is missing entirely. Apply
>      `00025` first; this is not a marker failure.
>    - ❌ **`clamp_00027_inside_avg = f`** — apply `00027_onboarding_avg_time_clamp.sql`. Until you do, the
>      onboarding KPI card can read below zero.
>    - ❌ **any `*_00026` boolean `f`, or `c_max_offset_uses_00026` below 3** — apply
>      `00026_onboarding_review_followups.sql`. That count is a **diagnosis, not a version number**: `1` means
>      the bound constant is declared and never read, `3` means only one of the two create paths is bounded,
>      `5` is a correct `00026`. The probe's floor is 3 rather than 5 so that reformatting the body cannot
>      turn it red.
>    - ⚠️ **AND THE READING THAT IS UNIQUE TO THIS PROBE.** Its markers are **substrings of function source
>      text**, so unlike every other probe on this endpoint it can go **wrongly RED** when a body is
>      legitimately reworded — `GREATEST(…, 0)` rewritten as a `CASE`, the `c_max_offset` constant inlined,
>      the no-change guard restated with `<>`. `00043`'s section B lists the exact rewordings, one per
>      marker. If the §5 chain is genuinely fully applied, **the probe is what is wrong**: fix the marker in
>      a NEW migration and say so. Do not relax it back to an existence test — that state is what `00043`
>      was written to end.
> 6. **Paste ALL of `migrations/00044_case_deadline_titles_are_bilingual.sql` and run it.**
>
>    What it closes: `case_deadlines.title` held **one** language, written by whichever locale pressed "Add
>    to case", so an Arabic reader opening a case's Deadlines tab read an **English legal statement**. Found
>    by the browser gate, not by review — attaching `difc/f12` from `/en` and reading it on `/ar`. The
>    sibling `court_rule_calcs` has carried `rule_title`/`rule_title_ar` since `00031`; this table was the
>    one durable copy left single-valued.
>
>    It ends in a `SELECT`, so the Editor renders **one row, six columns**. Expected:
>
>    ```
>    verdict                = '✅ 00044 OK — case_deadlines now carries both languages…'
>    bilingual_deadline_ok  = t
>    title_ar_present       = t
>    description_ar_present = t
>    title_ar_cap           = 1000
>    description_ar_cap     = 2000
>    ```
>
>    - ❌ **either `*_present` = `f`** — section A did not run.
>    - ❌ **either cap NULL** — `case_deadlines_bilingual_len` is missing, OR section C cannot read this
>      Postgres version's rendering of it, in which case the constraint may be correct and the **probe**
>      wrong. Check by hand: `SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conname =
>      'case_deadlines_bilingual_len';`
>    - ⛔ **Do NOT re-run `00042` afterwards** expecting it to cover the new columns. It owns
>      `case_deadlines_len` and must not carry the `_ar` pair: `constraint_len_cap` finds a column by plain
>      substring, and `position('title' in def)` matches inside `title_ar`, so folding them together would
>      make `00042`'s still-live probe read the wrong cap **and stay green**.
> 7. **Paste ALL of `migrations/00045_court_rules_subject_criminal.sql` and run it.**
>
>    What it closes: a **COVERAGE** finding, not a bug. §7 sorts a case into eight practice areas including
>    `criminal`; §3's subject set had no `criminal` value, so a firm's own criminal rule could only be filed
>    under `other` ("something this corpus does not cover") and the filter could not be asked the question.
>    The product could therefore say "this is a criminal matter" and hand over a calculator with nothing in
>    it. **Zero built-ins carry the new value, deliberately** — ship the discriminator before the rows.
>
>    It ends in a `SELECT`, so the Editor renders **one row, four columns**. Expected:
>
>    ```
>    verdict                          = '✅ 00045 OK — criminal admitted, set still closed…'
>    court_rules_subject_criminal_ok  = t
>    court_rules_subject_ok_still_true = t
>    constraint_now                   = CHECK (((subject IS NULL) OR (subject = ANY (ARRAY['civil_commercial'::text, …, 'criminal'::text, 'other'::text]))))
>    ```
>
>    - ❌ **aborts with `00045 ABORTED: …`** — a dependency is missing (`00031`, `00040` or `00041`). The
>      guard runs BEFORE any DDL precisely so the abort leaves nothing half-applied.
>    - ❌ **`court_rules_subject_criminal_ok` = `f` while `constraint_now` looks right** — the set stopped
>      being closed, or lost its `IS NULL` arm. Both are checked, and losing the second makes every
>      pre-`00040` firm rule unwritable on its next edit.
>    - ⚠️ **`court_rules_subject_ok_still_true` is shown for a reason.** `00040`'s probe asserts the presence
>      of its four values, so a five-value constraint satisfies it unchanged — which is exactly why `00045`
>      ships its **own** key rather than tightening that one. A probe that cannot go red for its own
>      migration is the defect this branch has hit repeatedly.
> 8. **Confirm with the endpoint, not with this file** —
>    `curl -s -H "x-health-secret: $EMBED_CORPUS_SECRET" https://<APP_URL>/api/health | jq '{migrationsComplete, migrations}'`.
>    Every migration key true — **including `court_rules_durable_len_00042`**, the key `00042` requires
>    `src/app/api/health/route.ts` to carry (seeded `false` beside the others, calling
>    `court_rules_durable_len_ok()`), **and `onboarding_followups_00027`**, `00043`'s, **and `court_rules_bilingual_deadline_00044`**, `00044`'s, **and `court_rules_subject_criminal_00045`**, `00045`'s — **22 keys**.
>
>    ⚠️ **An ABSENT key is a FAILED step, not a passing one.** `migrationsComplete` is `.every(Boolean)` over
>    the keys that are THERE, so a route that never added one of these reports `true` on a database that has
>    never applied `00042` and still refuses fourteen rules. Do not read the booleans alone — **count the
>    keys and look for both by name**:
>
>    ```
>    curl -s -H "x-health-secret: $EMBED_CORPUS_SECRET" https://<APP_URL>/api/health \
>      | jq '{n: (.migrations | length), durable: .migrations.court_rules_durable_len_00042,
>             onboarding: .migrations.onboarding_followups_00027, migrationsComplete}'
>    ```
>
>    Expected `n: 21`, `durable: true`, `onboarding: true`, `bilingual: true`. Either one reading `null` means the route has not
>    added that key: the SQL half landed and nothing observes it, so treat `migrationsComplete: true` beside
>    it as unproven — check the caps with the hand query in step 4, and re-run `00043`'s closing `SELECT` for
>    the onboarding half.
>
>    ⚠️ **`00042`'s own text says `n: 19`, in its header and in its success verdict, and that number was superseded twice —
>    superseded — the correct count is 20.** `00042` is applied and is deliberately not being edited, so the
>    stale figure is recorded here rather than corrected there. It was right when it was written, on a map
>    that did not yet carry `onboarding_followups_00027`. A count in a file is a claim about a map that
>    changes without telling it.
>
> **Then verify in the PRODUCT, which is the gate this repo actually requires** (`00042` names the two
> fixtures and why each was chosen): `difc/f12` on **both** `/en` and `/ar` — 445 characters English, 373
> Arabic, the longest title on any rule that has a period and over 300 in both languages, so one attach
> exercises `case_deadlines.title`, `court_rule_calcs.rule_title` and `rule_title_ar` at once; a row must
> appear in the calculation-history panel **and** on the case Deadlines tab. Then any `*/ps2` rule from
> `/en` — the locale-split case, which is what proves the asymmetry is gone rather than merely that the cap
> moved. Before `00042` both of these fail with "Something in that rule is not valid."
>
> ⛔ **`00031`, `00037`, `00039` and `00040` are explicitly NOT on that list.** All four were edited in the
> same pass and none of them needs re-running on a database that has already reached `00041`:
> - **`00031`** — its jurisdiction row is name-guarded create-if-missing, so on a database at `00039` it is
>   skipped. The edit exists for **fresh bootstraps only**. Re-running it changes nothing about the
>   constraint while taking locks across the whole rest of the file.
> - **`00037` / `00040`** — **comment-only corrections, with no executable line touched.** Both files
>   reasoned in prose from a corpus of "46 rules" that §3.1 took to **150**: `00037` sized its 500-row
>   suppression cap on that number (the cap is unchanged and still clears the corpus — the *headroom* is
>   3.3×, not the order of magnitude the old sentence claimed), and `00040` justified the `subject` default
>   by a corpus that was uniformly civil/commercial and no longer is. **A `--` comment is not stored in the
>   database**, so the live schema is byte-for-byte unaffected by either edit and re-running them would
>   change nothing. `git diff` showing them modified is not an apply step.
> - **`00039` / `00040`** (`00040` for a second, independent reason) — `00041` is the sole owner of both
>   probe functions, and this chain's ordering rule is unchanged: the later file has the last word. `00042`
>   section C exists **precisely** so that the stale `COMMENT ON CONSTRAINT` `00039` stamped onto every
>   existing database can be corrected without re-running `00039` — so a stale constraint comment is never a
>   reason to go back to it.
>
>   ⚠️ The distinction that makes the `00037`/`00040` line safe and the `00039` line necessary: a `--`
>   comment lives only in the repo, a `COMMENT ON` **is stored state and can go stale in the database**.
>   Before calling any prose fix "no re-apply needed", check which kind it is. Neither `00037` nor `00040`
>   carries a corpus count inside a `COMMENT ON` string or a function body — both were checked for exactly
>   that, and that check is the only thing this bullet rests on.
>
> ℹ️ **Step 1 re-runs a file out of the middle of the chain, which the box immediately below tells you never
> to do. That is deliberate and narrow, and it is worth saying why rather than letting a reader decide the
> rule is soft.** The hazard that box describes is a middle file putting back the older form of an object a
> LATER file owns. `00036` is the sole owner of `court_rules_migrations_ok()` (`00033`'s copy has been
> deleted down to a pointer comment) and nothing in `00037`, `00038`, `00039`, `00040` or `00041` creates
> any object `00036` creates. There is nothing downstream for it to overwrite. **If you cannot establish
> that for a file, apply from it forward to the end of the chain instead.**

> ⚠️ **Re-apply the CHAIN FROM THAT FILE FORWARD, never one file out of the middle.**
>
> Idempotent means each file converges to *its own* end state. A file in the middle of a chain converges to
> the state of the schema **as it was when that file was written** — which a later file may deliberately have
> moved on from. An `IF NOT EXISTS` guard tests for ABSENCE, and a later migration that dropped or replaced
> something is exactly what makes that guard pass, so the earlier file puts the old form straight back. A
> `CREATE OR REPLACE` does not even need a guard to fail this way: it simply wins.
>
> This has happened **six times** on the `00031`–`00041` chain. Re-running `00031` alone used to put
> back the CHECK that `00032` drops (making a used firm rule undeletable), restore the *rejecting* body of the
> calculation-history cap that `00033` replaces with a ring buffer (wedging every Calculate click for a firm
> past 5000 rows), re-create an index `00033` drops, **and** overwrite the shared health probe with an older
> body that reported green through all of it. The fifth is the same object one file further along: `00036`
> must strengthen `court_rules_migrations_ok()` to assert its new provenance columns, so `00033` and `00036`
> would both have created it. The sixth is §3.1's: `00041` has to correct the two coverage probes `00039` and
> `00040` shipped, so it MOVES `court_rules_coverage_ok()` and `court_rules_subject_ok()` out of those files
> rather than replacing them from a distance.
>
> All six are fixed the same way — every one of those objects is now created in exactly one file, and where
> two files disagree about its form, that file is the LAST one — and the probe now checks the cap function's
> *body* rather than its existence, so a restored old body reports `court_rules_behaviour_00031: false`
> instead of green. **The rule still stands regardless:** if you need to re-apply anything, re-apply from
> that file forward to the end of the chain. It is the only procedure that is safe without reading the files
> first.
>
> ⚠️ **"One object, one owner" is a rule about `CREATE OR REPLACE`, and it does not generalise to every
> object.** It was over-applied once on this branch, and the over-application was the more expensive bug.
> `court_rules_jurisdiction_check` was lifted out of `00031`'s DO-loop so that `00039` could be its only
> creator — which left every database applied `00031`..`00038` (a pause this runbook explicitly sanctions)
> with **no closed set on `jurisdiction` at all**, and the probe green over it. That row is now back in
> `00031`, with the seven values, and `00039` still owns the upgrade. The distinction that matters:
> `CREATE OR REPLACE FUNCTION` **overwrites**, so two owners means whoever ran last wins; `00031`'s loop is
> a **name-guarded create-if-missing**, which on a database that already has the constraint does nothing at
> all. Co-definition is safe for the second shape and unsafe for the first. See the `00039`/`00040` block
> below for what each file owns now.
>
> ### 📌 The rule this chain has now paid for six times
>
> **When a later migration must strengthen a function, MOVE the definition. Do not copy it.**
>
> `court_rules_migrations_ok()` was created in `00031`, moved to `00033`, and has now moved again to
> `00036`, which is the only file that knows about the provenance columns. Each move deleted the earlier
> file's block and left a pointer comment in its place explaining where the definition went and why. Copying
> instead would have been the obvious, tidy-looking thing to do, and it is the defect: two `CREATE OR REPLACE`
> statements for one function means whichever file ran last wins, and the file that runs last during a
> re-apply is chosen by whoever is debugging at the time — not by which body is correct.
>
> The failure mode is specific and it is why this keeps costing something: the object being duplicated is the
> **health probe**, so the copy does not merely revert a behaviour, it reverts the thing that would have told
> you a behaviour was reverted. Green while incomplete, every time.
>
> There is **no compatibility loss** from moving it. On a fresh database the probe does not exist until
> `00036` runs, and `/api/health` reports `court_rules_behaviour_00031: false` until the chain is complete —
> which is accurate, not alarming. On a database already at `00033` the function is present and `00036`
> replaces it in place.

## Fresh database (from empty)

1. `migrations/00001_initial_schema.sql`  — base schema + RLS
2. `seed.sql`                             — lookup codes (58)
3. `migrations/00002_internship_features.sql`
4. `migrations/00003_tenant_stamp_remaining.sql`
5. **Create the demo auth user** `admin@ecase.ae` (Dashboard → Authentication), email-confirmed
6. `seed_demo.sql`  then  `seed_demo_extra.sql`
7. `migrations/00005_ai_rate_limits.sql`
8. `migrations/00006_ai_summary_language.sql`
9. `migrations/00007_latest_ai_summaries_view.sql`
10. `migrations/00008` → `00009` → `00010` → `00011` → `00012`  (§7 case-classification)
11. `seed_demo_lawyers.sql`
12. `migrations/00013_contract_review.sql`                       (§8 contract review)
13. `migrations/00014_documents_storage_path_tenant_scoped.sql`
14. `migrations/00015_contract_review_followups.sql`
15. `migrations/00016_ai_usage_audit_retention.sql`
16. `migrations/00017_contract_review_readiness.sql`
17. `migrations/00018` → `00019` → `00020` → `00021` → `00022` → `00023` → `00024`  (§9 email-to-case,
    lockdown + readiness)
18. `migrations/00025_client_onboarding.sql`                     (§5 client onboarding)
19. `migrations/00026_onboarding_review_followups.sql`           (§5 code-review follow-ups)
20. `migrations/00027_onboarding_avg_time_clamp.sql`             (§5 click-through fix: negative avg time)
21. `migrations/00028_profiles_privilege_lockdown.sql`           (SECURITY: profiles self-escalation)
22. `migrations/00029_onboarding_readiness.sql`                  (§5 product-readiness follow-ups)
23. `migrations/00030_default_guard_covers_insert.sql`           (SECURITY: 00029's guard missed INSERT)
24. `migrations/00031_court_rules.sql`                           (§3 court rules + case deadlines)
25. `migrations/00032_calc_identity_is_insert_only.sql`          (§3 fix: could not delete a used rule)
26. `migrations/00033_court_rules_review_fixes.sql`              (§3 code review: grants, caps, index)
27. `migrations/00034_harden_signup_trigger.sql`                 (SECURITY: signup trusted client metadata)
28. `migrations/00035_documents_storage_path_lockdown.sql`       (SECURITY: `..` walked out of the tenant)
29. `migrations/00036_case_deadline_provenance.sql`              (§3 readiness: deadline provenance + probe)
30. `migrations/00037_court_rule_suppressions.sql`               (§3 readiness: suppress a wrong built-in)
31. `migrations/00038_audit_lockdown_and_deadline_actor.sql`     (SECURITY + §3: audit_log lockdown, actor)
32. `migrations/00039_court_rules_rak_jurisdiction.sql`           (§3.1 coverage: a SEVENTH court system)
33. `migrations/00040_court_rules_subject.sql`                    (§3.1 coverage: what kind of matter)
34. `migrations/00041_coverage_probes_match_stored_sql.sql`        (fixes 00039/00040's own probes)
35. `migrations/00042_durable_titles_fit_the_corpus.sql`  (§3 fix: the durable copies did not fit)
    — widens `case_deadlines_len` (`title` 300 → 1000, `source` 300 → 500) and `court_rule_calcs_len`
    (`rule_title` and `rule_title_ar` 300 → 1000), and stamps the `court_rules_jurisdiction_check` comment
    `00039` no longer emits. **Not optional on a fresh database either:** without it the chain enforces
    300-character titles against a corpus that exceeds them in fourteen period-bearing rules, so
    Add-to-case fails with `23514` on a rule the lawyer did not write. It ends in a `SELECT` — the expected
    eight-column row is in the 🔧 box at the top of this file.

> **Note on `00004`:** the older signup-hardening migration lives on the `feat/mohammed/harden-signup`
> branch, not in this branch's `migrations/` folder. **`00034` on this branch does the same job** and is the
> one the health probe (`signup_hardened_00034`) asserts, so a database migrated from this chain alone does
> not need `00004`. If that branch merges anyway, `00004` applies between `00003` and `00005` and `00034`
> still has the last word — it is the later file, which is this chain's whole rule about two files owning one
> object.

## Incremental (this branch adds §3 court rules)

The base of this branch is §5 (client onboarding), so an existing DB should already be at `00030`. Apply
these files, in numeric order:

```
00031_court_rules.sql
00032_calc_identity_is_insert_only.sql
00033_court_rules_review_fixes.sql
00034_harden_signup_trigger.sql                  ← SECURITY, not §3
00035_documents_storage_path_lockdown.sql        ← SECURITY, not §3
00036_case_deadline_provenance.sql               ← §3 product readiness
00037_court_rule_suppressions.sql                ← §3 product readiness
00038_audit_lockdown_and_deadline_actor.sql      ← SECURITY + §3 product readiness
00039_court_rules_rak_jurisdiction.sql            ← §3.1 coverage — APPLY WITH 00040
00040_court_rules_subject.sql                    ← §3.1 coverage — APPLY WITH 00039
00041_coverage_probes_match_stored_sql.sql       ← fixes the two probes above; self-tests on apply
00042_durable_titles_fit_the_corpus.sql          ← durable-text CHECK widening; REQUIRED BY PR #8 TOO
00043_onboarding_followups_are_observable.sql    ← §5 / PR #7, NOT §3 — see the note directly below
00044_case_deadline_titles_are_bilingual.sql     ← §3 — case_deadlines carries BOTH languages; NEEDS 00042
```

> 🔴 **`00044` WAS MISSING FROM THIS LIST WHILE THE DEPLOY CHECKLIST DEMANDED ITS HEALTH KEY.** An operator
> who followed the ordered list — the artefact this repo treats as THE apply procedure — never ran it, so
> `case_deadlines.title_ar` did not exist, `/api/health` reported `court_rules_bilingual_deadline_00044:
> false` and `migrationsComplete: false` on a deploy the checklist had just declared complete, and every
> "Add to case" silently took the single-language rung while Arabic readers kept seeing English. The list
> and the checklist disagreed, and the list is the one people follow. **When a migration is added, it goes
> in BOTH — and `00044` also has a hard prerequisite: it opens with a guard that aborts before any DDL if
> `00042`'s `constraint_len_cap` is absent, so applying it out of order fails loudly and changes nothing.**

> 🔵 **`00043` IS §5 WORK SITTING IN THE §3 LIST, and that is not an accident of numbering.** It fixes a
> defect in the ONBOARDING chain — `/api/health` reported `migrationsComplete: true` on a database that had
> `00025` and neither `00026` nor `00027`, because both are `CREATE OR REPLACE` at unchanged signatures and
> `onboarding_migrations_ok()` resolves everything it checks by signature. One of the states it reported as
> fully migrated is a database whose onboarding **"Avg. time" KPI still renders a NEGATIVE number of days**.
> It is listed here because this branch is where it was found and where the health route gained the key; it
> reads no court-rules object and creates nothing but two functions, so it is equally correct applied
> straight after `00030` on a database that has never had §3. A reviewer of PR #9 should read it as a §5
> hole closed in passing; a reviewer of PR #7 should read it as the missing half of `00026`/`00027`.

> 🔴 **`00042` IS NOT §3.1-ONLY WORK — a database running PR #8's code needs it as well.** Two of the
> fourteen over-length titles (`dubai/d17`, `abudhabi/a2`) are on `feat/mohammed/court-rules` and predate
> the coverage pass, so PR #8 shipped the same `23514` on Add-to-case for those two rules. The coverage pass
> added nine more and the review fix that wrote each ADGM/DIFC division into its own title added the last
> two — a defect that GREW while it was being fixed, which is why `00042` sizes the caps to the WHOLE corpus
> (longest title 481, longest citation 344) and not to the rules that can reach the write today.

> 🔴 **`00039` AND `00040` ARE A PAIR. Apply both or neither.**
>
> Between them the product is missing an axis. `00039` alone widens the jurisdiction CHECK, so the UI offers
> a Ras Al Khaimah tab and the database accepts rules filed under it, while `subject` — which `00040` adds
> and `COURT_RULE_SELECTS.full` asks for — does not exist. `getFirmCourtRules` handles that on its own axis:
> the 42703 retry drops **only** `subject` and asks again, so the firm's rules still list and
> `jurisdiction`, the column the page GROUPS BY, is still there. What is lost is the matter-type filter,
> which the page then hides rather than filing every rule under the column default. `00040` alone is the
> worse half: on a database that has not had `00039`, it adds a filter for a court system whose rules the
> jurisdiction CHECK still refuses with 23514. Neither failure is loud, so apply both — but treat the
> `00039`-only state as **degraded and recoverable**, not as a blocking incident.
>
> ⚠️ **BEFORE `00039`, THE PAGE STILL OFFERS THE SEVENTH COURT SYSTEM — the option is not gated on the
> migration, and that is a known open gap rather than an oversight this file can close.** `JURISDICTIONS` in
> `src/lib/court-rules.ts` is rendered unconditionally in both the tab strip and the firm-rule editor's
> Select; nothing in the page reads `court_rules_coverage_00039`. So on any database bootstrapped from the
> original six-value `00031` and not yet at `00039` — which is every database this branch has ever touched —
> a lawyer can pick **Ras Al Khaimah**, save, and be refused with `23514`. The message they get is the
> narrow one ("Part of this feature needs a database update that has not been applied. Contact your
> administrator.") rather than "Something in that rule is not valid", which is an improvement in the
> *message* and not a closing of the *path* — and it is recognised by matching the constraint name inside
> the Postgres error text, so it falls back to the generic wording if PostgREST ever stops forwarding it. Two operator consequences: apply `00039` before a firm is
> onboarded onto a RAK matter, and if a colleague reports that error, the answer is this migration and not
> anything they typed. The built-in RAK rules themselves need no migration — the corpus is code, and reading
> it touches no constrained column.
>
> ⚠️ **`00031` AND `00039` CO-DEFINE `court_rules_jurisdiction_check`, ON PURPOSE.** An earlier revision of
> this block said the opposite — that `00031`'s row "is now a comment" and the constraint is "dropped and
> recreated only by `00039`", with an instruction to re-run `00039` after `00031`. **That design was
> reversed and both sentences are false.** Removing the row left every database applied `00031`..`00038`
> with no closed set on `jurisdiction` at all, which is a worse hole than the one the removal feared: a
> migration cannot close a window that opens before it, and an operator paused at `00038` never reaches
> `00039`. So:
>
> - **`00031` carries the seven-value row again**, inside its name-guarded create-if-missing loop. On a
>   database already at `00039` the constraint exists under that name and the row is **skipped**, so
>   co-definition cannot overwrite anything and **re-running `00031` no longer requires re-running `00039`**.
>   That guard is load-bearing: convert the loop to `00039`'s `DROP CONSTRAINT IF EXISTS` + `ADD` shape and
>   the regression becomes real and silent.
> - **`00039` owns the UPGRADE.** Its unguarded DROP-then-ADD is the only thing that widens an *existing*
>   six-value constraint, which is every database bootstrapped before §3.1 — i.e. every database in
>   existence today. `00031`'s guarded ADD will not do it.
> - **`00042` owns the EXPLANATION — `00039` no longer does, and an earlier revision of this line said it
>   did.** The sourced membership statement (Art. Two(2) of the decree issuing Federal Decree-Law No. 42 of
>   2022) is stamped by a `COMMENT ON CONSTRAINT` in `00042` section C. It moved because `00039`'s version
>   ended "Defined in 00039, not 00031." — true of the design that pulled the row out of `00031`'s loop, and
>   **false from the moment that removal was reversed** — and because a `COMMENT` is *stored in the
>   database*: correcting the text inside `00039` would have changed nothing on any database that had
>   already run it, which is every database that exists, and this runbook forbids re-running it. `COMMENT ON`
>   is unconditional (like `CREATE OR REPLACE FUNCTION`, unlike a name-guarded `ADD CONSTRAINT`), so two
>   owners really would mean whichever ran last wins — hence one owner, the last file that needs it.
>   `00042`'s trailing `SELECT` returns `jurisdiction_comment_corrected` so the operator can see it landed,
>   asserted from both sides: the old sentence gone AND the new one present.
>
>   ⚠️ **Between `00039` and `00042` the constraint carries NO comment at all.** That is the cost, and it is
>   the better of the two states — an absent explanation sends a DBA to the migrations, a wrong one sends
>   them to the wrong file — but a database paused in that window has no stored account of who owns the set.
>   It is one more reason `00042` is not optional on any chain that runs `00039`.
>
> ⚠️ **DRIFT RISK, stated because nothing mechanically prevents it: an eighth court system must be added in
> BOTH SQL places** — `00031`'s `VALUES` row and `00039`'s `ADD CONSTRAINT` (and, for a database that already
> exists, only `00039`'s form is what actually widens it). No probe compares the two lists; they can
> silently disagree, and a fresh bootstrap would then enforce a different set from an upgraded database.
> Both files say so at the site; this line exists so the operator-facing document says so too.
>
> **And two more places outside the constraint itself**, neither of which any probe compares against it:
> `JURISDICTIONS` in `src/lib/court-rules.ts` (the page renders all of them unconditionally, so a value the
> code offers and the CHECK refuses is a `23514` a lawyer cannot answer — the reverse, a value the CHECK
> allows and the code never offers, is invisible), and the **stored constraint comment stamped by `00042`
> section C**, whose text opens "The seven UAE court systems" and enumerates which emirates have their own
> judiciary. Widening the set without re-stating that comment leaves the database narrating a set it no
> longer enforces.
>
> ⚠️ **If `court_rules_behaviour_00031` reads red on a database that has not yet reached `00039` (i.e.
> anywhere in `00036`..`00038`, since `00036` is where that probe comes into existence), the fix is to
> re-run the FIXED `00031` — not `00039`.** That probe now asserts, among much else, that a closed set
> exists on `jurisdiction`, so it partly reports on a constraint `00039` also owns. `00039` is a later file
> in the chain and running it out of order to satisfy an earlier probe is the mistake this whole runbook is
> written against.
>
> ⚠️ **`00041` IS NOT OPTIONAL POLISH — without it both probes above report RED on a correct database.**
> Their original bodies asserted `def LIKE '%IN %'` against `pg_get_constraintdef()`, matching the SQL as
> written rather than as Postgres stores it. Postgres normalises `IN (a, b, c)` to `= ANY (ARRAY[...])`, so
> that clause is false everywhere and `migrationsComplete` is pinned false forever — which then hides the
> next migration that genuinely does not land. `00041` moves both function definitions out of `00039`/`00040`
> (one object, one owner) and **ends in a trailing `SELECT` returning a verdict row plus both probe values**,
> so the SQL Editor shows you ✅ or ❌ rather than "Success. No rows returned".
>
> ⚠️ **An earlier copy of `00041` ended in `RAISE EXCEPTION` instead, and applying it did NOTHING.** DDL is
> transactional, so the exception rolled back every `CREATE OR REPLACE FUNCTION` in the same file — after
> printing a green ✅ about the state it was in the act of discarding. If you ran that version, re-run this
> one. The rule the canon leaves unstated: **`RAISE EXCEPTION` as a self-test belongs in `verify/`, where the
> transaction contains nothing worth keeping, and never in `migrations/`, where it contains the migration.**
>
> ⚠️ **And `00041` was then corrected a second time, which is why a re-run is on the apply list at the top
> even if you already ran a copy of it.** Its first correction stopped matching the constraint's *syntax*
> but still matched its *values* with `LIKE` — and `_` is `LIKE`'s single-character wildcard, so
> `civil_commercial` also accepted `civil-commercial`, a value the closed set immediately above it refuses.
> That is a FALSE GREEN, the failure mode the file exists to remove, in the opposite direction. Every
> literal comparison now goes through `position(needle in haystack) > 0`, which has no metacharacters.
>
> Health probes: `court_rules_coverage_00039` and `court_rules_subject_00040`, reported separately because
> they fail for different reasons and need different fixes. Both assert the CHECK's *definition text* rather
> than its existence — the six-value constraint `00039` replaces satisfies every existence test there is —
> through a shared `constraint_is_closed_set()` helper that accepts either of Postgres's renderings, so the
> two cannot drift on the one question that broke them.

**All of them, in order.** `00031` alone leaves a defect `00032` fixes, and leaves
`court_rules_migrations_ok()` undefined — `00036` owns it, as the last file that has to change it — so
`/api/health` will report `court_rules_behaviour_00031: false` until the chain is complete. That is accurate
rather than alarming.

`00034` and `00035` are **not §3 work**. They ship on this branch because this is the branch whose migrations
are being applied, and both holes were open on the live database until it reached them — they are applied
there now (`signup_hardened_00034` and `documents_lockdown_00035` are two of the migration keys in the authed
`/api/health` body), and they
are open on any environment that has not: `00034` stops the signup trigger
treating client-supplied `raw_user_meta_data` as an authorization source (`tenant_id`, `role`, `permissions`
were all attacker-supplied through the anon key that sits in the browser bundle), and `00035` removes the
bootstrap `GRANT ALL` on `documents` and replaces `00014`'s prefix CHECK, which a `..` segment walked
straight through into another tenant's Storage prefix. Apply them promptly and out of order with the §3 work
if that is what gets them applied sooner — neither touches a §3 object.

> ✅ **`00036`, `00037` and `00038` ARE applied to the live database** — but read the 🔧 box at the top of
> this file before concluding the database matches the repo: the §3.1 review pass **edited `00036` after it
> was applied**, so the live probe body is the superseded one until step 1 of that box is run. "Applied" and
> "current" are different claims, and this branch has now produced a defect out of each of them. Two
> contradictory blocks used to
> stand here — one asserting they were applied, one that they were not — and a runbook that cannot say which
> is worse than one that says nothing. The evidence that settles it is in this repo:
>
> - `migrationsComplete` is `every(Boolean)` over the whole `migrations` map in
>   `src/app/api/health/route.ts`, and that map contains `court_rules_behaviour_00031` (the probe `00036`
>   owns), `court_rule_suppressions_00037` and `audit_lockdown_00038`. It cannot read `true` on a database
>   missing any one of the three.
> - That map held exactly **16** keys at commit `365ed1f` — the last commit before §3.1 added
>   `court_rules_coverage_00039` and `court_rules_subject_00040`, taking it to the 18 `00041` leaves
>   (`00042` requires a nineteenth — see the key-count note further down). So the
>   8 Aug 2026 reading of "`migrationsComplete: true`, 16/16 green" is a reading of that 16-key map, three of
>   whose keys are these three files. The arithmetic corroborates the claim rather than merely repeating it.
> - Independently of the probes, that same session observed the database directly: `audit_log` allowed
>   `SELECT` and refused `INSERT`/`UPDATE`/`DELETE` with `42501` from a real user session (`00038`'s revoke
>   in force), and `court_rule_suppressions` accepted an admin insert, refused a non-admin with `CR006` and
>   refused a rewrite of a stated reason (`00037`'s table, admin guard and `UPDATE` revoke all present).
>
> The stale claim was the "not yet applied" warning: it was written while the chain was in flight and never
> updated once it landed. What survives from it is the degradation story below — the app tolerates the
> absence of all three — which is what a database that has *not* reached `00038` (a fresh environment, a
> colleague's local copy) actually gets.
>
> **Confirm per environment rather than trusting this line.** A runbook remembers; only the endpoint
> observes:
>
> ```
> curl -s -H "x-health-secret: $EMBED_CORPUS_SECRET" https://<APP_URL>/api/health | jq '{migrationsComplete, migrations}'
> ```

### `00036` — `case_deadlines` remembers where its date came from

Adds `source_origin`, `source_url` and `source_verification`, their CHECKs as closed NULL-tolerant sets, the
URL-scheme constraint that stops the new clickable link being a stored-XSS vector, and column comments. It
is also the **sole owner** of `court_rules_migrations_ok()`, which it took over from `00033` — see the ✅
box further down, which records that hazard as resolved by a deletion rather than by a warning.

🔁 **`00036` must be RE-APPLIED to the live database as part of the §3.1 review-fix pass** (step 1 of the
box at the top of this file). Its probe gained one clause — that a closed set exists on
`court_rules.jurisdiction` at all, the hole described in the `00039`/`00040` block — and one `prosrc LIKE`
became `position()`, because `court_rule_calcs` contains three underscores and `_` is `LIKE`'s
single-character wildcard, so the old pattern also accepted a body deleting from `courtXruleXcalcs`.
Deliberately an EXISTENCE test and not a content test: this function has to stay green at `00036` on a
database that has not reached `00039`, so it asks the floor question ("is the column restricted to a fixed
list") and leaves "are the members the right seven" to `court_rules_coverage_ok()`.

Every column is nullable and every CHECK tolerates NULL, deliberately: existing rows predate the file and
their provenance is genuinely unrecorded, and the page renders NULL as exactly what the tab shows today
rather than *inferring* an origin from the shape of `source_key`. An inferred "primary" beside a real one, on
a legal deadline, is a claim the product cannot stand behind.

**Verify after applying:**

```sql
SELECT public.court_rules_migrations_ok();          -- must be true (expect `t`)
```

That single call is the verification — the probe asserts the three columns AND that their constraints are
present **and `convalidated`**, on top of everything `00033` already asserted. A constraint added `NOT VALID`
exists without ever having been checked against the stored rows, which is exactly the state a probe that only
looked for the row in `pg_constraint` would report green. Confirm it surfaces as
`court_rules_behaviour_00031: true` in the authed `/api/health` body (the key name is historical — it is the
whole §3 chain's behavioural probe, owned by `00036`).

### `00037` — a firm can suppress a built-in rule it knows to be wrong

The verified corpus is application code, so correcting it is a deploy. Until one ships, a firm that has found
an error can add a corrected rule beside the wrong one but cannot remove it — and because the list is
`[...builtIn, ...firm]`, the wrong rule renders **above** the correction and carries no "Firm rule" badge, so
it reads as the authoritative of the two. `00037` adds `court_rule_suppressions`, and a suppression
**requires a reason** because the reason *is* the bug report: one mechanism rather than a suppression plus a
"report a problem" nobody wires up.

Admin-gated on `INSERT` **and** `DELETE` (`00030` exists because a guard covered `UPDATE` and not `INSERT` —
enumerate every verb that reaches the state), `UPDATE` revoked from `anon` and `authenticated` **by name** so
a stated reason cannot be rewritten after the fact, a per-tenant cap in the `00033` style, and its own probe.

**Verify after applying:**

```sql
SELECT public.court_rule_suppressions_ok();         -- must be true
```

The probe asserts the privileges in **both** directions — `UPDATE` absent *and* `SELECT`/`INSERT`/`DELETE`
present — so a revoke that overshot is caught as well as one that never landed; that the tenant policy has a
`WITH CHECK` and not just a `USING` (the `00028` defect shape, asked directly); the guard trigger's event
bitmap; and that the bodies still raise the literal SQLSTATEs `CR005`, `CR006` and `CR007`. Those codes are
the contract with `COURT_RULE_ERROR_CODES` in `src/lib/court-rules.ts`: renumber one without the other and
every structural check stays green while a lawyer reads "could not save, try again" — advice that can never
work for a non-admin, who stays a non-admin however many times they retry. Surfaces as
`court_rule_suppressions_00037`.

### `00038` — lock the audit trail down BEFORE anything writes it

`public.audit_log` has existed since `00001` with RLS enabled and **zero policies** — deny-all, so not
exploitable today — but with no `GRANT` or `REVOKE` anywhere in `00001`–`00035`, which by this project's own
`00022`/`00028` canon means it still runs on Supabase's bootstrap `GRANT ALL … TO authenticated`. The first
permissive policy anyone adds to make an audit feature work would hand `authenticated` every verb including
`UPDATE` and `DELETE`: a self-erasable trail, which reads as a trail and is worse than none. So the revoke
lands **first**, before the first writer.

Then `case_deadlines.updated_by`, stamped by an **unconditional** `BEFORE UPDATE` trigger — the column exists
to say who acted, and a conditional stamp is a way for a caller-supplied value to survive. Then an
`AFTER DELETE` trigger writing the removed row into `audit_log`, guarded on `auth.uid() IS NULL` because
`audit_log.user_id` is `NOT NULL` and an unguarded insert would make every `service_role` and cron delete
fail outright.

`updated_by` is `ON DELETE SET NULL`, deliberately unlike `created_by`'s restrict: `created_by` is written
once, while this is stamped on every status toggle, so under restrict a departing colleague's profile
deletion would fail against a pile of routine flips. The durable record of who did what lives in `audit_log`,
not in this column.

**Verify after applying:**

```sql
SELECT public.court_rules_audit_lockdown_ok();      -- must be true
```

The probe asks what the database will **do**: that the stamp trigger is `BEFORE`, row-level and carries **no
`WHEN` clause** (a `WHEN` clause is the most natural-looking "optimisation" to add here and is exactly how a
client-supplied `updated_by` gets back in); that the delete auditor is `SECURITY DEFINER` and still names
`audit_log` and still contains the NULL guard; and that the lockdown holds in both directions — the write
verbs absent AND `SELECT` still present. Surfaces as `audit_lockdown_00038`.

⚠️ Two of the probe's assertions match literal text in the trigger bodies (`public.audit_log` and
`auth.uid() IS NULL`). If either statement is ever reworded, update the pattern with it, or the probe goes
back to reporting green for a body that no longer does the thing.

**`00033` is the database half of the §3 code review.** It revokes `UPDATE`/`DELETE` on the append-only
`court_rule_calcs` from `authenticated` (any tenant member could otherwise PATCH a stored due date), turns the
5000-row history cap into a ring buffer (it previously wedged: once hit, every calculation failed to save
forever, and the only relief was a service_role prune that deletes by AGE), adds the missing per-case cap on
`case_deadlines`, and replaces an index built for a predicate the feature never sends.

> 🔁 **If your database was migrated before the `00033` revision, re-run `00033` once — but only in the right
> order.** Every statement in it is `CREATE OR REPLACE` / `IF NOT EXISTS` / a re-attached identical trigger /
> a REVOKE of an already-absent privilege, so it is safe to run against a database where it has already run.
> Nothing about the schema changes; what changes is that `00033` now also CREATES the history-cap function's
> trigger (`00031` no longer does).
>
> ✅ **`00033` no longer carries `court_rules_migrations_ok()` — the deletion was made, so the runbook is no
> longer the protection.** An earlier revision of this box warned that `00033` and `00036` both created that
> function, so re-running `00033` *after* `00036` reinstalled a probe body knowing nothing about the
> provenance columns and left `/api/health` reporting `court_rules_behaviour_00031: true` on a database where
> they never landed — green while incomplete. `00033`'s section E is now a pointer comment (as `00031`'s and
> `00032`'s already were) and `00036` is the sole owner, so the ordering hazard is gone rather than merely
> documented. **The general rule below still applies**: re-apply from a file FORWARD to the end of the chain,
> never one file out of the middle.

**`00032` fixes a defect in `00031` and must be applied with it.** `00031` gave `court_rule_calcs` a CHECK
requiring every history row to name its rule (`rule_id IS NOT NULL OR builtin_rule_key <> ''`). That is right
for an INSERT and wrong as a CHECK, because a CHECK is re-evaluated on every UPDATE — including the one
Postgres performs itself when `rule_id`'s `ON DELETE SET NULL` fires. So deleting a firm rule that had ever
been used in a calculation was **refused** with `23514`, and the rule could never be removed. `00032` drops
the CHECK and enforces the same rule with a `BEFORE INSERT` trigger, which the FK cannot trip. Found by
clicking the app's own delete button.

`00031` wires up the two tables `00002` created and never used. It adds the columns a real rule needs
(Arabic text, a category, a jurisdiction, and — the important one — the UNIT a period is counted in),
creates `court_rule_calcs` for the calculation history, and closes the open columns on `case_deadlines`.

**Until it is applied the feature still works.** The verified official corpus is a BUILT-IN defined in
`src/lib/court-rules-catalogue.ts`, not a seed, so all the rules, the search, the seven court systems (§3.1
widened them from six) and the whole deadline calculator run with no database at all. What degrades: the
firm's own added rules read as empty (with an amber "needs a database update" banner rather than a retry loop), calculation history is not
saved, and "Add to case" fails on the missing `source_feature`/`source_key` columns. Nothing white-screens.

**The same holds for `00036`–`00038` — which is why they could sit unapplied while the branch was reviewed,
and why a database still behind them degrades rather than breaks.** Each read against a new column or table
tolerates its absence — a `42703` (undefined column), `42P01`
(undefined table) or `PGRST205` (unknown relation) degrades the surface instead of breaking it:

- **`00036`** — the Deadlines tab falls back to the legacy column list on `42703`, so it renders exactly as it
  did before provenance existed: the citation string, no badge, no source link. This is the one argument that
  was ever raised against adding columns to `case_deadlines` — that an un-applied column-adding migration
  breaks the tab outright — and the fallback is what answers it. The write side degrades the same way: the
  insert and the `23505` repair drop the provenance fields rather than failing the attach.
- **`00037`** — the table is absent, so the read fails with `PGRST205`, and the page is **tolerant to the
  point of silence, deliberately**. There is no banner for it. The read returns "not asked" rather than an
  empty result, and the only consequence is that the suppress control is not offered — a firm that has never
  suppressed a rule and a firm whose database lacks the table see the same screen, the rules. Offering a
  control whose sole possible outcome is an error would be worse than not offering it, and a suppression is
  additive: the feature without it is the feature exactly as it shipped. Note this read folds `42501` in with
  the absent-table codes, unlike the firm-rules and history reads which report a permission fault separately.
  The distinction those two draw exists because the firm's OWN rows are missing from a list that claims to
  show them; here no list is making a claim, so both faults produce the same honest UI.
- **`00038`** — deadlines still toggle and delete. `updated_by` is stamped by a trigger that does not exist
  yet and the delete writes no `audit_log` row, so the *attribution* is missing while the operation is not.
  Nothing in the app writes either object directly, which is exactly why they belong in the database.

Some things in `00031` are worth knowing before you hand-edit it:

- **Its DO-loop carries the SEVEN-value `court_rules_jurisdiction_check` row, co-defined with `00039`.** It
  is not a comment and it is not `00039`'s alone — see the `00039`/`00040` block above for why the removal
  was reversed, which file owns the upgrade, and the standing drift risk. **An eighth court system has to be
  added HERE as well as in `00039`.**

- **It RENAMES `court_rules.period_days` to `period_value`.** Safe here in a way it normally would not be —
  the table has never held a row and `grep -rn court_rules src/` returned nothing before this branch — and
  guarded so re-applying is a no-op. The rename exists because a column called `period_days` cannot honestly
  hold the `48` of "within 48 hours", which is exactly the ambiguity that made the shipped calculator answer
  42 calendar days for a 30-day appeal window.
- **A `case_deadlines` row must now name a case and a date** (`case_deadlines_case_required`,
  `case_deadlines_due_date_required`). A deadline with no case is invisible in this product — every surface
  that renders one hangs off a case — so a caseless row is a write that reports success and shows the user
  nothing. This is the same rule §9 enforces in its apply route with a 409; here it lives in the database.
- **`court_rules.source_url` is CHECK-constrained to `^https?://`.** It is rendered as a clickable link on a
  page listing firm-authored rows, so an unconstrained value is a stored-XSS vector (`javascript:` in an
  href executes in the reader's session). The page validates too, but the page is only the affordance.
- **Three objects it reads as though it should create, it deliberately does not:** the calculation-history cap
  function and its trigger, the rules-list index, and `court_rules_migrations_ok()`. Each is corrected further
  down the chain, so each is created only in the file that knows the corrected form (`00033` for all three).
  In-file comments say so at each site. Do not "restore" them here — that is the bug, not a tidy-up.
- **Its `00031 F` length caps of 300 on `case_deadlines_len` and `court_rule_calcs_len` are SUPERSEDED by
  `00042`, and the rows are left in place on purpose.** `00042` re-adds both constraints under the SAME
  names, so `00031`'s name-guarded rows are inert on any database that has run it and cannot reinstate 300.
  Do not "align" the numbers by editing `00031` and do not lower them back: those columns receive a COPY of
  a code-authored, source-verified statement of UAE law, where the length IS the content — the qualifier
  that makes the rule true sits at the END of exactly the longest titles. The 300 that remains correct is on
  `court_rules.title` / `court_rules.citation`, which bound what a lawyer TYPES into the firm-rule editor.
  That asymmetry is the fix, not an inconsistency in it.

## Incremental (§5 client onboarding)

The base of this branch is §9 (email-to-case), so an existing DB should already be at `00024`. Apply these
files, in order:

```
00025_client_onboarding.sql
00026_onboarding_review_followups.sql
00027_onboarding_avg_time_clamp.sql
00028_profiles_privilege_lockdown.sql
00029_onboarding_readiness.sql
00030_default_guard_covers_insert.sql
00043_onboarding_followups_are_observable.sql    ← out of sequence; §5's, written on the §3.1 branch
```

**`00043` closes a FALSE GREEN over `00026` and `00027`, and it is the reason those two cannot be treated as
optional any more.** Until it is applied, `/api/health` reports `migrationsComplete: true` on a database that
has `00025` and neither follow-up: both are `CREATE OR REPLACE` at **unchanged signatures**, and `00025`'s
`onboarding_migrations_ok()` resolves every function it checks by signature through `to_regprocedure()` while
satisfying every other assertion it makes out of `00025` alone. So the endpoint reported §5 fully migrated on
databases whose onboarding **"Avg. time" KPI still rendered a NEGATIVE number of days** — the exact defect
`00027` exists to fix. `00043` asserts the function BODIES instead and surfaces the answer as
`onboarding_followups_00027`. It is safe to apply at any point after `00027`, out of numeric order, and on a
database that has never had §3: it creates two read-only functions and reads nothing outside the onboarding
chain. ⚠️ Its markers are substrings of source text, so it is the one probe on this endpoint that can go
wrongly **red** after a legitimate reword — see its section B, and the probe list under *Verify the migration
state after deploy*.

**`00030` closes a hole in `00029` and must be applied with it.** 00029 D restricted the firm DEFAULT to
admins with a BEFORE **UPDATE** trigger, which guards the "Set as default" button and nothing else — a member
could `insert({ name_en: 'x', is_default: true })` and become the firm default. Proven live before the fix:
accepted, from a session whose `profiles.role` is `lawyer`. 00030 puts the same guard on INSERT and UPDATE.
(00025's own single-default trigger had this right all along — `BEFORE INSERT OR UPDATE OF is_default`.)
The app itself never inserts `is_default`, so this was reachable only by a direct API call, which is exactly
why the rule belongs in the database rather than the page.

`00029` carries the DB half of the §5 product-readiness review. It changes nothing for a user acting
normally; each item enforces a rule that was stated in one place and not the other: the 100-step cap now
applies to the incremental "Add step" as well as to create (a statement-level trigger, so it is correct for
one row and for a template's hundred); title/notes length limits exist in the database and not only as
`maxLength` attributes; reordering a step is one statement instead of two, so a half-applied swap can no
longer leave two steps sharing a `sort_order`; and only a firm admin may change which template is the
DEFAULT, since that decides what every colleague gets.

⚠️ That last item needs the firm to actually HAVE an admin. Accounts created before `register/page.tsx` sent
`role='admin'` carry `role='lawyer'` — including the demo account. See `seed_demo_lawyers.sql` §3, or run
`UPDATE public.profiles SET role = 'admin' WHERE email = 'admin@ecase.ae';`. Without it, "Set as default"
is hidden on the demo account and the trigger refuses the write.

**`00028` is a SECURITY fix and is not §5 work** — apply it promptly. `profiles` had an UPDATE policy with no
`WITH CHECK` (so Postgres reused the id-only `USING` expression as the new-row check) and still ran on
Supabase's default table grants, which means any logged-in user could run
`supabase.from('profiles').update({ role: 'admin' })` — or rewrite their own `tenant_id`, the value
`get_user_tenant_id()` derives the entire tenant boundary from. 00028 adds the explicit `WITH CHECK` and
replaces whole-table UPDATE with a column grant covering only `full_name_en`, `full_name_ar`, `avatar_url`.
Nothing in the app writes to `profiles`, so this breaks no code path, and `service_role` is untouched.

Note this is **not** fixed by `00004` on the harden-signup branch: that hardens `handle_new_user()`, an
`AFTER INSERT ON auth.users` trigger, which cannot constrain a later `UPDATE public.profiles`. 00004 pins the
initial values; 00028 keeps them pinned. Verify with `profiles_update_locked_down()` — surfaced in the authed
`/api/health` body as `profiles_lockdown_00028`, and false until the grants are genuinely in force.

`00027` fixes a defect the live click-through surfaced: the "Avg. time" KPI could report a NEGATIVE duration,
because `completed_at - start_date` is unconstrained in sign. `start_date` is a user-chosen DATE that defaults
to today in LOCAL calendar parts, so a checklist created and finished in the first hours of a Gulf day
measured about -0.1 days; and a perfectly ordinary future start date ("the engagement begins on the 1st")
measured about -30, which alone pulled the firm-wide average to -14.6 in testing. Each row's contribution is
now floored at zero inside the average. Until it is applied the feature works and every other number is
right — only this one card can read below zero.

`00026` carries the SQL corrections from the code review of `00025`. It changes no behaviour: the derived
status trigger stops rewriting the parent row when the derivation has not moved (12 row versions to create a
12-step checklist), the due-date offset is bounded identically on both create paths (they differed, ±9999 vs
±3650), a template's author can be deleted again (`created_by` had the implicit `NO ACTION`), and two 00002
indexes that `00025` made redundant prefixes are dropped. Safe to apply late — until it lands the feature is
correct, just wasteful.

⚠️ **"Safe to apply late" was a claim about BEHAVIOUR, and it was read as a claim about the health endpoint.**
It is not one, and it never was of `00027`, whose absence a lawyer can see on a KPI card. Before `00043`
nothing on `/api/health` could tell you whether either had been applied, so an operator who deferred `00026`
on the strength of this paragraph got a green `migrationsComplete` that said the deferral had not happened.
Apply `00043` and the endpoint answers the question directly.

Until it is applied the onboarding pages still LOAD — the list read falls back to the 00002 columns and the
templates read degrades to "no firm templates", so nothing white-screens — but the feature does not work:
creating an onboarding fails (`create_onboarding_from_template` does not exist) with a clear
"contact your administrator" message rather than a retry loop, the owner/start-date/Arabic-title columns are
absent, the built-in checklist is the only template offered, and the KPI cards fall back to counting the
loaded rows. The derivation is the part that matters most: without `00025` nothing computes an onboarding's
`status`/`completed_at` from its steps, so a fully-ticked checklist would never report itself complete.

`00025` is also the first migration to add a **view** (`onboarding_progress`). It is created
`WITH (security_invoker = true)` — without that clause a view over an RLS table runs as its owner and
returns every tenant's rows, so if you ever hand-edit it, keep that clause.

## Incremental (§9 email-to-case)

The base of this branch is §8 (contract review), so an existing DB should already be at `00017`. Apply the
§9 migrations in order:

```
00018_email_to_case.sql
00019_task_source_dedupe.sql
00020_email_retention.sql
00021_email_link_is_per_email.sql
00022_lockdown_and_link_trigger_fix.sql
00023_lockdown_propagate_email_link.sql
```

Until `00018` is applied, the email-to-case route degrades gracefully (the generalized audit trail falls back
to §8's writer and the daily token cap stays off). Until `00019`, the "Create task" apply route hard-fails —
it needs the `tasks.source_*` columns + the duplicate-task unique index — and returns a clear
`migration_required` rather than a retry loop. `00020` (retention prune) and `00021`+`00022`+`00023` (the
per-email link triggers and their grant lockdown) are behavioural: without them an email's case link does not
carry across its language rows, so the product asks you to link the same email twice.

> **§8 base**, if the DB is older than `00017`: apply `00014` → `00015` → `00016` → `00017` first (until
> `00015` the review route's re-bill protection is off; until `00016` the token cap / usage ledger / audit are
> inactive; until `00017` the per-user consent record is not written).

**Verify the migration state after deploy** with the health endpoint's `migrations` block — a plain
`GET /api/health` returns only `{ ok }` (liveness), which stays 200 even on a partial migration. Pass the
worker secret to see the detail:

```
curl -s -H "x-health-secret: $EMBED_CORPUS_SECRET" https://<APP_URL>/api/health | jq '{ok, migrationsComplete, migrations}'
```

`migrationsComplete: true` now confirms BOTH the schema migrations (`00015`+`00016` §8; `00018`+`00019` §9;
`00025` §5 — all head-counted by probing a column the migration adds) AND the BEHAVIOURAL ones, via two RPC
probes:

- `email_link_00021_00023` — `00024`'s `email_to_case_migrations_ok()`: the §9 link triggers exist and the
  cross-tenant grant lockdown held.
- `onboarding_behaviour_00025` — `00025`'s `onboarding_migrations_ok()`: the three §5 derivation triggers are
  attached, the create/stats RPCs exist, the one-default-per-firm unique index is present, the progress view
  is `security_invoker`, and the lockdown held in BOTH directions (the trigger functions are NOT callable by
  `authenticated`, and the two user-facing RPCs ARE). ⚠️ **It speaks for `00025` and for nothing else** —
  every assertion it makes is satisfied by that one file, which is why the key below had to exist.
- `onboarding_followups_00027` — **`00043`'s** `onboarding_followups_ok()`, and the reason it exists is that
  the key above **read green over two unapplied migrations**. `00026` and `00027` are `CREATE OR REPLACE` at
  **unchanged signatures** — `create_onboarding_from_template` keeps a byte-identical seven-argument list,
  `recompute_onboarding_status` stays a no-arg trigger function, `onboarding_stats` keeps its `RETURNS TABLE`
  shape — and `onboarding_migrations_ok()` resolves all three through `to_regprocedure()`, i.e. by signature.
  So `migrationsComplete` could read `true` on a database whose onboarding **"Avg. time" KPI still renders a
  NEGATIVE number of days**, which is the exact defect `00027` exists to fix and which the live click-through
  had already seen at −0.1 and at −14.6. That is a **false green, not a gap**: a missing key reads red and
  says so. This probe asserts the BODIES instead — `00027`'s `GREATEST` clamp positioned **inside** `avg()`
  and not around the finished average, `00026`'s single `c_max_offset` bound with the old four-digit regex
  gone, its `IS DISTINCT FROM` no-change guard, and the `ON DELETE SET NULL` it gave
  `onboarding_templates.created_by`. It reads the deployed source **with comments stripped**, because every
  body in this repo carries heavy WHY-comments and `00027`'s opens by naming `GREATEST` in prose: unstripped,
  the probe would be satisfied by the sentence describing the fix on a body that no longer performs it.
  ⚠️ **THE DEFECT IS §5's / PR #7's, not §3's**, and ⚠️ **this is the one key on the endpoint whose failure
  mode runs the other way**: the rest go wrongly green when a migration is missed, this one can go wrongly
  RED when a body is legitimately reworded, since its markers are substrings of source text. `00043`'s
  section B lists the exact rewordings. A red therefore has two readings, and `00043`'s closing `SELECT`
  prints a column per clause so the operator can tell which.
- `court_rules_behaviour_00031` — **`00036`'s** `court_rules_migrations_ok()` (the key name is historical;
  so, now, is the file number in every earlier revision of this line — the function is owned by the LAST file
  that has to change it, which is `00036`): the three statement-level cap triggers are
  attached, the Add-to-case duplicate index exists, the caseless-deadline and source-URL-scheme CHECKs are
  present, the `period_days` → `period_value` rename actually ran, `00032`'s identity trigger replaced the
  CHECK that made a used rule undeletable, `court_rule_calcs` is append-only for a user session, and the
  prune/cap functions are NOT callable by `authenticated`. One assertion goes further than existence: the
  history cap must be the **ring buffer** — SECURITY DEFINER, with a body that actually trims — because
  `00031`'s superseded body had the same name and signature, so a probe that only asked whether the function
  existed reported green on a database where every Calculate click was being refused. `00036` adds the three
  `case_deadlines` provenance columns and their constraints to the same call, asserted as **validated** and
  not merely present, plus a floor clause that a closed set exists on `court_rules.jurisdiction` **at all**
  — which means this probe now partly reports on a constraint `00039` also owns. Red on a database in the
  `00031`..`00038` range is answered by re-running the FIXED `00031`, not by jumping ahead to `00039`.
- `court_rule_suppressions_00037` — `00037`'s `court_rule_suppressions_ok()`: the suppression table with its
  uniqueness and its two CHECKs, RLS on, the tenant policy carrying a `WITH CHECK` and not only a `USING`,
  the admin guard covering `INSERT` and `DELETE` rather than one of them, the privileges in both directions,
  and the `CR005`/`CR006`/`CR007` SQLSTATEs the bodies raise.
- `audit_lockdown_00038` — `00038`'s `court_rules_audit_lockdown_ok()`: `audit_log` is readable by a firm and
  writable by nobody holding a browser session, the `updated_by` stamp is `BEFORE`, row-level and
  unconditional, and the delete auditor is `SECURITY DEFINER` with its NULL guard intact.
- `court_rules_coverage_00039` and `court_rules_subject_00040` — `00041`'s `court_rules_coverage_ok()` and
  `court_rules_subject_ok()`: the jurisdiction CHECK admits the seven court systems the corpus covers, and
  the `subject` column carries its own closed-set CHECK. Both assert the constraint's *content*, through a
  helper that knows both of Postgres's renderings of a closed set — the six-value constraint `00039`
  replaces satisfies every existence test there is, and the first version of these two probes matched the
  `IN (…)` text as written rather than the `= ANY (ARRAY[…])` Postgres stores.
- `court_rules_durable_len_00042` — `00042`'s `court_rules_durable_len_ok()`: the columns that receive a
  *copy* of a court rule have room for the corpus — `case_deadlines.title` ≥ 1000, `source` ≥ 500,
  `description` ≥ 2000, `court_rule_calcs.rule_title` and `rule_title_ar` ≥ 1000 — plus the **coupling** that
  `description` must stay at least **843** above `title`, since the description is built by prefixing the
  forum sentence, interpolating the title and appending every caveat that fired, so a title cap raised alone
  only moves the `23514` one column along. 843 is the worst case of that composition **measured across both
  locales** from `src/i18n/messages/{en,ar}.json` (en 843, ar 754), not a round number: the derivation is on
  `DESCRIPTION_OVERHEAD_BUDGET` in `src/lib/court-rules.ts` and in `00042`'s header. ⚠️ **The database cannot
  read the message files, so the figure in the SQL is a MIRROR and nothing reconciles the two** — lengthen a
  caveat string and this probe stays green while reserving too little. It errs safely at the caps in force
  (`2000 ≥ 1000 + 843`, 157 spare) and it is the number to re-measure, never to re-derive. Reads the
  caps out of `pg_get_constraintdef` by locating the column name with `position()` and then a fixed regex for
  the number, so no rendering choice Postgres is entitled to make can turn it red on a healthy database. It
  is **catalogue-reading, not behavioural**: `NULL` (column absent from the definition) is treated as FALSE
  and not as a pass, but nothing here proves the constraint is *enforced* — the click-through in the 🔧 box
  is what proves that.

> 🔴 **THE KEY COUNT IS WRITTEN IN FIVE PLACES AND WAS WRONG IN THREE OF THEM — 18, 19 AND 20 AGAINST A
> BUILD SHIPPING 21.** The control built to catch an unobserved migration could not pass on a correct
> deploy, which makes it worse than absent: an operator who trusts it reads a green deploy as broken, and
> one who learns to ignore it has lost the check entirely. THE COUNT GROWS WITH EVERY MIGRATION THAT ADDS A
> PROBE. Do not memorise it and do not copy it into a migration header — **count it** with
> `jq '.migrations | length'` and compare against the seeded literal in `src/app/api/health/route.ts`,
> which is the only artefact that can be right by construction.

**The map holds 22 keys** — the 18 `00041` leaves, plus `court_rules_durable_len_00042`,
`court_rules_bilingual_deadline_00044`, `court_rules_subject_criminal_00045` and
`onboarding_followups_00027`, every one seeded `false` in the defaults map like the rest. `migrationsComplete` is
`true` only when every key present is, which is exactly why the seeding matters: **a key that appears only
when its RPC succeeds is absent, not false**, and an absent probe is indistinguishable from a passing one.
The count is stated here so a disagreement between this file and `src/app/api/health/route.ts` is visible
rather than assumed — **if `jq '.migrations | length'` reads fewer than 21 and there is no
`court_rules_durable_len_00042`, the route has not taken `00042`'s hand-off and the endpoint cannot see
whether the durable-text widening ever landed; if it reads 19 and there is no `onboarding_followups_00027`,
the same is true of `00043` and of §5's two follow-ups.** That is the green-over-the-unobserved shape this
chain has now produced five times; do not read it as "nothing to apply".

⚠️ **`00042`'s own header and success verdict both say the map holds 19, and both are now superseded.** They
were correct when written. `00042` is applied and is deliberately not being edited to correct a count, so the
current figure lives here and in `route.ts`, which is the map itself — **when the two disagree, the map
wins.** This is the same failure this section is about, one layer up: a total stated as present fact in a
file that cannot observe the thing it counts.

Two further behavioural probes cover the security migrations on this branch, and neither is visible to a
column head-count: `signup_hardened_00034` asks whether the *deployed body* of `handle_new_user()` is the
hardened one (the vulnerable and fixed versions are indistinguishable from outside, so an existence check
would have reported green for the entire window in which any anonymous caller could sign up as a firm admin
inside an existing tenant), and `documents_lockdown_00035` asserts the privilege state itself, because a
REVOKE is the least visible kind of migration there is — no column appears, no column disappears, and a head
count on `documents` succeeds identically either way.

So a half-migrated deploy where a trigger, a grant or the view's `security_invoker` is missing now reports
`migrationsComplete: false`. If it is `false`, those protections/routes are silently off or broken — finish
applying before onboarding a firm.

## Storage

The private `contracts` bucket is created automatically by the upload route on first use (service-role).
No manual dashboard step. Objects live at `contracts/{tenant_id}/{uuid}.ext`.

## Deploy checklist

Written down because more than one deferral in this repo has been justified by pointing at a step that lives
in a file nobody has run. A scheduled job is not a control until someone schedules it.

| | Step | Where | Done? |
|---|---|---|---|
| 1 | Apply every migration through `00044`, in numeric order | SQL Editor | see the sections above — and the 🔧 apply box at the top of this file, whose six steps are the whole of the §3.1 pass, `00042` and `00043` included (`00043` is §5's, riding along) |
| 2 | Confirm `migrationsComplete: true` with every probe green — **22 keys, `court_rules_durable_len_00042`, `court_rules_bilingual_deadline_00044`, `court_rules_subject_criminal_00045` and `onboarding_followups_00027` among them** | `GET /api/health` with `x-health-secret` | — |
| 2a | Attach `difc/f12` to a case from `/en` **and** from `/ar`, and a `*/ps2` rule from `/en` | the app | the only step that proves the widened CHECKs are enforced rather than merely stored |
| 3 | **Run `supabase/scheduled/crons.sql`** | SQL Editor (needs `pg_cron` + `pg_net`) | ⬜ **never yet run — the app has never been deployed** |
| 4 | Set `ERROR_WEBHOOK_URL` to a real collector | env | ⬜ |
| 5 | Set `OPENAI_DPA_ACK=1` once the DPA + ZDR are in place | env | ⬜ |
| 6 | Grant the demo account `role = 'admin'` if the admin paths are to be demoable | SQL Editor | ⬜ |

Step 3 is the one that keeps being assumed. `scheduled/crons.sql` is a **hand-run file**, not something a
deploy performs, so every job in it — the embedding workers, the prunes, and §3's
`prune_court_rule_calcs` — is currently unscheduled on every environment. Nothing in §3 depends on it
(`00033` made the history cap self-trimming precisely so the prune is optional), but do not let a decision
elsewhere cite it as an active control until this box is ticked.

## Scheduled jobs (after deploy)

Requires a public app URL + `EMBED_CORPUS_SECRET`. Edit and run `scheduled/crons.sql` in the SQL Editor
(needs `pg_cron` + `pg_net`): it schedules the durable embedding workers, the chunk-cache prune, the
rate-limit/usage prunes, and the §9 maintenance jobs — the orphaned-email-task sweep (`prune_orphaned_email_tasks`,
00024) and the AI-audit prune (`prune_ai_audit`, 00024). Two **retention** jobs are intentionally NOT scheduled,
both because they clear verbatim client correspondence kept by default: §8 `prune_old_contract_reviews` (enable
only WITH a Storage-object sweep, which does not exist yet) and §9 `prune_old_email_extractions` (§9 is
paste-only, so no Storage sweep is needed — enable it per a firm's retention policy). Both are documented
in-file in `crons.sql`.

## Operability notes (§9)

- **DPA/ZDR:** set `OPENAI_DPA_ACK=1` once OpenAI's DPA + Zero-Data-Retention are in place. It shows as
  `openai_dpa_ack` in the authed `/api/health` body — do not route real client correspondence with it unset.
- **Spend cap backstop:** the per-tenant daily TOKEN cap fails OPEN on a ledger read/write error (deliberate —
  a transient blip must not deny a paid-for feature) and logs `token_cap_check_failed_gate_open` /
  `record_usage_failed_cap_blind` at ERROR (→ `ERROR_WEBHOOK_URL`). If the cap goes blind, the request-COUNT
  rate limit (500/tenant/day) is the hard backstop; size it, and alert on those two log codes.
- **Silent match-quality degradation:** `email_embedding_failed` / `email_similarity_rpc_failed` /
  `email_corpus_backfill_failed` log at WARN (requests still succeed on deterministic candidates), so they do
  NOT reach the error webhook. A SUSTAINED WARN rate on these is the alert condition — wire a log-drain rule.
- **`maxDuration=90`:** the extraction route's `after()` corpus-warm runs inside it. Confirm the deploy tier's
  per-function cap is ≥ 90s (or lower `maxDuration` to match); a lower clamp only shortens the best-effort
  corpus warm, never the user-facing extraction.

## Operability notes (§3)

- **The history bound in force is `00033`'s ring buffer, NOT the cron.** This bullet used to say
  `prune_court_rule_calcs` "is scheduled in `scheduled/crons.sql`", which is true of the file and false of
  every environment — see the deploy checklist. What actually bounds `court_rule_calcs` is `00033 B`: the
  5000-row per-tenant cap is a **self-trimming ring buffer**, deleting the oldest rows past the cap inside
  the trigger on the write that would have exceeded it. No schedule, no operator, no deploy step. That is why
  §3 can ship with the cron unrun, and it is the right dependency direction for a step nobody tracks.
  `prune_court_rule_calcs(INTERVAL)` (default 18 months) is a **post-deploy addition** on top of it: a
  retention policy that trims by AGE, not a size guarantee. Unlike §8's and §9's retention jobs it is safe to
  enable by default — it touches no Storage object and holds no correspondence, since a row is a rule title,
  two dates and a period. The ring buffer's honest cost is that it trims **silently**: nothing records a
  high-water mark, so a firm past 5000 calculations cannot distinguish a history that was never written from
  one that rotated out. Surfacing that is backlog, and it affects no deadline of record — the deadline of
  record lives on the case, not in this log.
- **No orphan sweep is needed.** `case_deadlines.case_id` is `ON DELETE CASCADE` (unlike §9's tasks, which
  are `ON DELETE SET NULL` and needed 00024's sweep), and `00031` makes the column NOT NULL besides, so a
  case deletion cannot strand a deadline in an invisible state.
- **No AI, no spend.** §3 makes no model call, so none of the token-cap, consent or DPA machinery applies.
- **The rule corpus is CODE, not data.** Correcting a citation, adding a jurisdiction or updating the public
  holiday list is a deploy of `src/lib/court-rules-catalogue.ts`, not a migration and not a SQL edit. That is
  deliberate — a per-tenant seed would have missed every firm created after it ran — but it does mean the
  holiday table has a coverage window that someone has to extend. The calculator says so on screen when a
  computation crosses an uncovered year rather than silently skipping no holidays, which is what the mock did
  for every date after 2026. The corpus now dates itself: `CORPUS_VERIFIED_AS_OF` is rendered on the page and
  `corpusIsStale()` turns it amber after 180 days, so an environment running an un-redeployed build says so
  rather than presenting stale citations as current. **That is an operator signal — when it goes amber, the
  action is a corpus re-verification and a deploy, not a database change.**
- **Correcting a built-in rule is an OPERATOR PROCEDURE with a manual follow-up.** Because the corpus is code,
  a correction ships in a deploy — and a deploy has no user session to hang an in-app notice on, so the
  product cannot tell a firm that deadlines already on their matters were computed from the superseded
  version. Those rows keep the old date with a live urgency badge. **The procedure is written up in
  `docs/court-rules.md` under "The corrections procedure"**: find the affected rows with
  `source_feature = 'court_rules' AND source_key LIKE '<identity>@%' AND status = 'pending'`, then re-attach
  each through the product so the existing `23505` repair branch performs the write. Do not repair them with
  a hand-written `UPDATE` — the repair path also carries the deadline type, the caveat text and the
  provenance columns, and a bare `due_date` update leaves a row whose date is right and whose stated
  reasoning describes the rule that was wrong. A firm can also **suppress** a built-in rule it knows to be
  wrong (`00037`) while it waits for the deploy.

  🔴 **`<identity>` IS NOT THE RULE KEY FOR EVERY RULE, AND THE OLDER WORDING OF THIS BULLET — `source_key
  LIKE '<ruleKey>@%'` — IS NOW FALSE FOR THE MOST-ATTACHED RULES IN THE CORPUS.** A `case_deadlines` row is
  keyed on `deadlineIdentity(rule)` (`src/lib/court-rules.ts`), not on `rule.key`:

  - A rule with **no** `provisionId` keys as `<jurisdiction>/<localId>@<eventDate>` — e.g.
    `difc/f12@2026-01-07`. For those, `<ruleKey>` and `<identity>` are the same string and the old query was
    right.
  - A rule that is one of the onshore **expansions** of a single federal provision keys as
    `provision/<localId>#<forumGroup>@<eventDate>` — e.g. `provision/ps2#onshore5@2026-01-07`, where the
    group token is `onshore5` for Dubai / Abu Dhabi / RAK / Federal and `onshore4` for Sharjah, which is
    split off because its four-day week genuinely computes a different date — on seven of the fifteen
    expanded provisions, on 52 or 53 event dates a year, by up to three days. Fifteen provisions expand
    this way. `LIKE 'dubai/ps2@%'` matches **none** of them and returns zero rows — which an operator
    reads as "no matter is affected" while every affected matter sits there. Use `LIKE 'provision/ps2#%'`,
    or run it per group if you mean only one calendar.

  ⚠️ Two further traps in that query, both this chain's own lessons: `_` and `%` are LIKE wildcards, so a
  key containing either is matched more loosely than it reads (no built-in key does today — they are
  `<forum>/<letter><digits>` and `provision/<localId>` — but a firm rule's identity is its row UUID, and
  nothing constrains a future local id). And rows written **before** the identity changed do not match the
  new key at all: `dubai/ps2@<date>` (keyed on the forum) and `provision/ps2@<date>` (keyed on the bare
  provision) both exist in the wild, nothing backfills them, and re-attaching writes a second row rather
  than repairing the first. When you are hunting affected rows rather than repairing one, search on the
  local id alone (`source_key LIKE '%ps2#%' OR source_key LIKE '%/ps2@%'`) and read what you get before
  acting on it.

## Operability notes (§5)

- **No scheduled job, and none needed.** `onboarding.client_id` and `onboarding_steps.onboarding_id` are both
  `ON DELETE CASCADE`, so neither a client nor a checklist deletion can strand a row the way §9's
  `ON DELETE SET NULL` tasks could. There is nothing to add to `scheduled/crons.sql`.
- **No AI, no spend.** §5 makes no model call, so none of the token-cap, consent or DPA machinery applies to
  it. It is the first feature on this stack for which `/api/health`'s `openai_*` checks are irrelevant.
- **Deleting a client destroys their checklist.** That is intended (a checklist without its client is
  meaningless), and the clients page now spells out the row counts in its delete confirm. If a firm ever needs
  checklists to survive a client deletion, that is a schema change (`ON DELETE SET NULL` plus an
  "unattached" UI state), not a config toggle.

## Env

See `.env.example`. The §8 Storage paths + workers require `SUPABASE_SECRET_KEY`; the workers also need
`EMBED_CORPUS_SECRET`. Optional `AI_TENANT_DAILY_TOKEN_CAP` sets the per-tenant daily token budget;
`OPENAI_DPA_ACK=1` attests the OpenAI DPA/ZDR are in place (surfaced in `/api/health`).
