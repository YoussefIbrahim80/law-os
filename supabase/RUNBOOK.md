# Supabase runbook — migrations, seeds, scheduled jobs

All SQL is applied by hand in the Supabase **SQL Editor** (there is no migration runner yet). Every file is
individually idempotent (`IF NOT EXISTS` / `CREATE OR REPLACE`), so **running a file twice cannot fail**.
That is not the same claim as "re-applying is safe", and the difference has bitten this project five times.

> ⚠️ **Re-apply the CHAIN FROM THAT FILE FORWARD, never one file out of the middle.**
>
> Idempotent means each file converges to *its own* end state. A file in the middle of a chain converges to
> the state of the schema **as it was when that file was written** — which a later file may deliberately have
> moved on from. An `IF NOT EXISTS` guard tests for ABSENCE, and a later migration that dropped or replaced
> something is exactly what makes that guard pass, so the earlier file puts the old form straight back. A
> `CREATE OR REPLACE` does not even need a guard to fail this way: it simply wins.
>
> This has happened **five times** on the `00031`–`00036` chain alone. Re-running `00031` alone used to put
> back the CHECK that `00032` drops (making a used firm rule undeletable), restore the *rejecting* body of the
> calculation-history cap that `00033` replaces with a ring buffer (wedging every Calculate click for a firm
> past 5000 rows), re-create an index `00033` drops, **and** overwrite the shared health probe with an older
> body that reported green through all of it. The fifth is the same object one file further along: `00036`
> must strengthen `court_rules_migrations_ok()` to assert its new provenance columns, so `00033` and `00036`
> would both have created it.
>
> All five are fixed the same way — every object is now created in exactly one file, and where two files
> disagree about its form, that file is the LAST one — and the probe now checks the cap function's *body*
> rather than its existence, so a restored old body reports `court_rules_behaviour_00031: false` instead of
> green. **The rule still stands regardless:** if you need to re-apply anything, re-apply from that file
> forward to the end of the chain. It is the only procedure that is safe without reading the files first.
>
> ### 📌 The rule this chain has now paid for five times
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
```

> 🔴 **`00039` AND `00040` ARE A PAIR. Apply both or neither.**
>
> Between them the product is in a state neither file is responsible for. `00039` alone widens the
> jurisdiction CHECK, so the UI offers a Ras Al Khaimah tab and the database accepts rules filed under it —
> but `COURT_RULE_COLS` selects `subject`, which `00040` adds, so every firm-rules read takes its 42703
> fallback and loses `jurisdiction`, the column the page GROUPS BY. `00040` alone adds a filter for a court
> system that cannot be saved. Neither failure is loud.
>
> ⚠️ **`00039` MOVES AN OBJECT OUT OF `00031`.** `court_rules_jurisdiction_check` used to be created inside
> `00031`'s DO-loop and its row there is now a comment. That is deliberate — one object, one owner, the
> defect this chain hit five times — but it has a consequence for anyone re-running files: **re-running
> `00031` on a database at `00039` no longer restores the jurisdiction CHECK at all.** It is dropped and
> recreated only by `00039`. If you re-run `00031`, re-run `00039` after it.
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
> Health probes: `court_rules_coverage_00039` and `court_rules_subject_00040`, reported separately because
> they fail for different reasons and need different fixes. Both assert the CHECK's *definition text* rather
> than its existence — the six-value constraint `00039` replaces satisfies every existence test there is.

**All of them, in order.** `00031` alone leaves a defect `00032` fixes, and leaves
`court_rules_migrations_ok()` undefined — `00036` owns it, as the last file that has to change it — so
`/api/health` will report `court_rules_behaviour_00031: false` until the chain is complete. That is accurate
rather than alarming.

`00034` and `00035` are **not §3 work**. They ship on this branch because this is the branch whose migrations
are being applied and both holes are open on the live database right now: `00034` stops the signup trigger
treating client-supplied `raw_user_meta_data` as an authorization source (`tenant_id`, `role`, `permissions`
were all attacker-supplied through the anon key that sits in the browser bundle), and `00035` removes the
bootstrap `GRANT ALL` on `documents` and replaces `00014`'s prefix CHECK, which a `..` segment walked
straight through into another tenant's Storage prefix. Apply them promptly and out of order with the §3 work
if that is what gets them applied sooner — neither touches a §3 object.

> ⚠️ **STATUS OF `00036`–`00038` IS DISPUTED — CHECK BEFORE TRUSTING EITHER CLAIM.** This warning says they
> are unapplied. The session notes for 8 Aug 2026 say the opposite: `00031`–`00038` all applied and verified
> live, with `/api/health` reporting `migrationsComplete: true` and 16/16 probes green. One of the two is
> stale and this file cannot tell which. Resolve it by calling `/api/health` with the secret header and
> reading the `migrations` map, which is the only source here that observes the database rather than
> remembering it. The original warning follows, unedited:
>
> ⚠️ **`00036`, `00037` and `00038` are NOT yet applied to the live database.** The application code degrades
> rather than breaks without them (see below), and `/api/health` reports `migrationsComplete: false` with
> `court_rules_behaviour_00031`, `court_rule_suppressions_00037` and `audit_lockdown_00038` all reading
> false. That is the honest answer for a chain that is not fully applied.

### `00036` — `case_deadlines` remembers where its date came from

Adds `source_origin`, `source_url` and `source_verification`, their CHECKs as closed NULL-tolerant sets, the
URL-scheme constraint that stops the new clickable link being a stored-XSS vector, and column comments. It
also takes over `court_rules_migrations_ok()` from `00033` — read the ⛔ note further down before re-running
anything.

Every column is nullable and every CHECK tolerates NULL, deliberately: existing rows predate the file and
their provenance is genuinely unrecorded, and the page renders NULL as exactly what the tab shows today
rather than *inferring* an origin from the shape of `source_key`. An inferred "primary" beside a real one, on
a legal deadline, is a claim the product cannot stand behind.

**Verify after applying:**

```sql
SELECT public.court_rules_migrations_ok();          -- must be true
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
> ⛔ **`00033` still carries its own `CREATE OR REPLACE FUNCTION public.court_rules_migrations_ok()`, and
> `00036` replaces that function with a body that also asserts the provenance columns.** So if both must be
> applied, the order is **`00033` THEN `00036`**. Re-running `00033` *after* `00036` reinstalls a probe body
> that knows nothing about `00036 A`/`B`, leaving `/api/health` reporting `court_rules_behaviour_00031: true`
> on a database where the provenance columns never landed — green while incomplete, which is the precise
> failure `00033` was written to end, one file further along. The mechanical fix is to delete `00033`'s probe
> block exactly as `00031` and `00032` had theirs deleted, so the definition lives in one file; until someone
> does that, **this paragraph is the whole of the protection**, and a note in a runbook is a weaker
> enforcement point than a deletion. That is the §5 canon admitted rather than papered over.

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
`src/lib/court-rules-catalogue.ts`, not a seed, so all the rules, the search, the six jurisdictions and the
whole deadline calculator run with no database at all. What degrades: the firm's own added rules read as
empty (with an amber "needs a database update" banner rather than a retry loop), calculation history is not
saved, and "Add to case" fails on the missing `source_feature`/`source_key` columns. Nothing white-screens.

**The same holds for `00036`–`00038`, which is why they can sit unapplied while the branch is reviewed.**
Each read against a new column or table tolerates its absence — a `42703` (undefined column), `42P01`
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

Three things in `00031` are worth knowing before you hand-edit it:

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
```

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
  `authenticated`, and the two user-facing RPCs ARE).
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
  not merely present.
- `court_rule_suppressions_00037` — `00037`'s `court_rule_suppressions_ok()`: the suppression table with its
  uniqueness and its two CHECKs, RLS on, the tenant policy carrying a `WITH CHECK` and not only a `USING`,
  the admin guard covering `INSERT` and `DELETE` rather than one of them, the privileges in both directions,
  and the `CR005`/`CR006`/`CR007` SQLSTATEs the bodies raise.
- `audit_lockdown_00038` — `00038`'s `court_rules_audit_lockdown_ok()`: `audit_log` is readable by a firm and
  writable by nobody holding a browser session, the `updated_by` stamp is `BEFORE`, row-level and
  unconditional, and the delete auditor is `SECURITY DEFINER` with its NULL guard intact.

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
| 1 | Apply every migration through `00038`, in numeric order | SQL Editor | see the sections above |
| 2 | Confirm `migrationsComplete: true` with every probe green | `GET /api/health` with `x-health-secret` | — |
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
  `source_feature = 'court_rules' AND source_key LIKE '<ruleKey>@%' AND status = 'pending'`, then re-attach
  each through the product so the existing `23505` repair branch performs the write. Do not repair them with
  a hand-written `UPDATE` — the repair path also carries the deadline type, the caveat text and the
  provenance columns, and a bare `due_date` update leaves a row whose date is right and whose stated
  reasoning describes the rule that was wrong. A firm can also **suppress** a built-in rule it knows to be
  wrong (`00037`) while it waits for the deploy.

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
