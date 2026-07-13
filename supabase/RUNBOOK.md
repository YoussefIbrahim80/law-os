# Supabase runbook — migrations, seeds, scheduled jobs

All SQL is applied by hand in the Supabase **SQL Editor** (there is no migration runner yet). Files are
idempotent (`IF NOT EXISTS` / `CREATE OR REPLACE`), so re-applying is safe. Apply in the order below.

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
17. `migrations/00018` → `00019` → `00020` → `00021` → `00022` → `00023`  (§9 email-to-case + lockdown)

> **Note on `00004`:** the signup-hardening migration lives on the `feat/mohammed/harden-signup` branch,
> not in this branch's `migrations/` folder. When that branch merges, apply `00004` between `00003` and
> `00005`.

## Incremental (this branch adds §9 email-to-case)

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

`migrationsComplete: true` confirms the PROBEABLE schema migrations are applied — `00015`+`00016` (§8: token
cap, usage ledger, re-bill cache, audit trail) and `00018`+`00019` (§9: email extractions + the apply route's
task-dedupe columns). If it is `false`, those protections/routes are silently off or broken — finish applying
before onboarding a firm. The probe canNOT see the behavioural migrations `00020`–`00023` (functions, triggers
and grants have no table/column to head-count); verify those from this checklist.

## Storage

The private `contracts` bucket is created automatically by the upload route on first use (service-role).
No manual dashboard step. Objects live at `contracts/{tenant_id}/{uuid}.ext`.

## Scheduled jobs (after deploy)

Requires a public app URL + `EMBED_CORPUS_SECRET`. Edit and run `scheduled/crons.sql` in the SQL Editor
(needs `pg_cron` + `pg_net`): it schedules the durable embedding workers, the chunk-cache prune, and the
rate-limit/usage prunes. Contract **retention** (`prune_old_contract_reviews`) is intentionally NOT
scheduled — legal records are retained by default; enable it only per a firm's retention policy, and pair
it with a Storage-object sweep (Postgres cannot delete Storage objects).

## Env

See `.env.example`. The §8 Storage paths + workers require `SUPABASE_SECRET_KEY`; the workers also need
`EMBED_CORPUS_SECRET`. Optional `AI_TENANT_DAILY_TOKEN_CAP` sets the per-tenant daily token budget.
