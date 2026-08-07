# Supabase runbook — migrations, seeds, scheduled jobs

All SQL is applied by hand in the Supabase **SQL Editor** (there is no migration runner yet). Every file is
individually idempotent (`IF NOT EXISTS` / `CREATE OR REPLACE`), so **running a file twice cannot fail**.
That is not the same claim as "re-applying is safe", and the difference has bitten this project four times.

> ⚠️ **Re-apply the CHAIN FROM THAT FILE FORWARD, never one file out of the middle.**
>
> Idempotent means each file converges to *its own* end state. A file in the middle of a chain converges to
> the state of the schema **as it was when that file was written** — which a later file may deliberately have
> moved on from. An `IF NOT EXISTS` guard tests for ABSENCE, and a later migration that dropped or replaced
> something is exactly what makes that guard pass, so the earlier file puts the old form straight back. A
> `CREATE OR REPLACE` does not even need a guard to fail this way: it simply wins.
>
> This has happened four times on the `00031`–`00033` chain alone. Re-running `00031` alone used to put back
> the CHECK that `00032` drops (making a used firm rule undeletable), restore the *rejecting* body of the
> calculation-history cap that `00033` replaces with a ring buffer (wedging every Calculate click for a firm
> past 5000 rows), re-create an index `00033` drops, **and** overwrite the shared health probe with an older
> body that reported green through all of it.
>
> All four are fixed the same way — every object is now created in exactly one file, and where two files
> disagree about its form, that file is the LAST one — and the probe now checks the cap function's *body*
> rather than its existence, so a restored old body reports `court_rules_behaviour_00031: false` instead of
> green. **The rule still stands regardless:** if you need to re-apply anything, re-apply from that file
> forward to the end of the chain. It is the only procedure that is safe without reading the files first.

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
26. `migrations/00033_court_rules_review_fixes.sql`              (§3 code review: grants, caps, index, probe)

> **Note on `00004`:** the signup-hardening migration lives on the `feat/mohammed/harden-signup` branch,
> not in this branch's `migrations/` folder. When that branch merges, apply `00004` between `00003` and
> `00005`.

## Incremental (this branch adds §3 court rules)

The base of this branch is §5 (client onboarding), so an existing DB should already be at `00030`. Apply
these three files, in order:

```
00031_court_rules.sql
00032_calc_identity_is_insert_only.sql
00033_court_rules_review_fixes.sql
```

**All three, in order.** `00031` alone leaves a defect `00032` fixes, and leaves
`court_rules_migrations_ok()` undefined — `00033` owns it — so `/api/health` will report
`court_rules_behaviour_00031: false` until the chain is complete. That is accurate rather than alarming.

**`00033` is the database half of the §3 code review.** It revokes `UPDATE`/`DELETE` on the append-only
`court_rule_calcs` from `authenticated` (any tenant member could otherwise PATCH a stored due date), turns the
5000-row history cap into a ring buffer (it previously wedged: once hit, every calculation failed to save
forever, and the only relief was a service_role prune that deletes by AGE), adds the missing per-case cap on
`case_deadlines`, replaces an index built for a predicate the feature never sends, and takes sole ownership of
the health probe.

> 🔁 **If your database was migrated before this revision, re-run `00033` once.** It is the last file in the
> chain, every statement in it is `CREATE OR REPLACE` / `IF NOT EXISTS` / a re-attached identical trigger / a
> REVOKE of an already-absent privilege, and it is safe to run against a database where it has already run.
> Nothing about the schema changes; what changes is that `00033` now also CREATES the history-cap function's
> trigger (`00031` no longer does) and that `court_rules_migrations_ok()` now asserts the cap function is the
> SECURITY DEFINER ring buffer rather than merely that a function of that name exists. Until you re-run it,
> `/api/health` cannot tell you which body is installed — it will still report `true` either way, which is the
> exact blind spot being closed.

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
- `court_rules_behaviour_00031` — `00033`'s `court_rules_migrations_ok()` (the key name is historical; the
  function is owned by the last file in the chain, not the first): the three statement-level cap triggers are
  attached, the Add-to-case duplicate index exists, the caseless-deadline and source-URL-scheme CHECKs are
  present, the `period_days` → `period_value` rename actually ran, `00032`'s identity trigger replaced the
  CHECK that made a used rule undeletable, `court_rule_calcs` is append-only for a user session, and the
  prune/cap functions are NOT callable by `authenticated`. One assertion goes further than existence: the
  history cap must be the **ring buffer** — SECURITY DEFINER, with a body that actually trims — because
  `00031`'s superseded body had the same name and signature, so a probe that only asked whether the function
  existed reported green on a database where every Calculate click was being refused.

So a half-migrated deploy where a trigger, a grant or the view's `security_invoker` is missing now reports
`migrationsComplete: false`. If it is `false`, those protections/routes are silently off or broken — finish
applying before onboarding a firm.

## Storage

The private `contracts` bucket is created automatically by the upload route on first use (service-role).
No manual dashboard step. Objects live at `contracts/{tenant_id}/{uuid}.ext`.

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

- **One scheduled job.** `prune_court_rule_calcs(INTERVAL)` (default 18 months) trims the append-only
  calculation history and is scheduled in `scheduled/crons.sql`. Unlike §8's and §9's retention jobs it is
  safe to enable by default: it touches no Storage object and holds no correspondence — a row is a rule
  title, two dates and a period.
- **No orphan sweep is needed.** `case_deadlines.case_id` is `ON DELETE CASCADE` (unlike §9's tasks, which
  are `ON DELETE SET NULL` and needed 00024's sweep), and `00031` makes the column NOT NULL besides, so a
  case deletion cannot strand a deadline in an invisible state.
- **No AI, no spend.** §3 makes no model call, so none of the token-cap, consent or DPA machinery applies.
- **The rule corpus is CODE, not data.** Correcting a citation, adding a jurisdiction or updating the public
  holiday list is a deploy of `src/lib/court-rules-catalogue.ts`, not a migration and not a SQL edit. That is
  deliberate — a per-tenant seed would have missed every firm created after it ran — but it does mean the
  holiday table has a coverage window that someone has to extend. The calculator says so on screen when a
  computation crosses an uncovered year rather than silently skipping no holidays, which is what the mock did
  for every date after 2026.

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
