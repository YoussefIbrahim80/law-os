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

> **Note on `00004`:** the signup-hardening migration lives on the `feat/mohammed/harden-signup` branch,
> not in this branch's `migrations/` folder. When that branch merges, apply `00004` between `00003` and
> `00005`.

## Incremental (this branch adds §8 + hardening)

If the DB is already at `00013`, apply the new ones in order:

```
00014_documents_storage_path_tenant_scoped.sql
00015_contract_review_followups.sql
00016_ai_usage_audit_retention.sql
00017_contract_review_readiness.sql
```

Until `00015` is applied, the review route degrades gracefully (multi-chunk re-bill protection off,
weaker precedent exclusion). Until `00016`, the per-tenant token cap + usage ledger + audit are inactive
(the count rate-limit still applies). Until `00017`, the per-user consent record is not written (the
localStorage ack + firm-level `ai_enabled` gate still apply).

**Verify the migration state after deploy** with the health endpoint's `migrations` block — a plain
`GET /api/health` returns only `{ ok }` (liveness), which stays 200 even on a partial migration. Pass the
worker secret to see the detail:

```
curl -s -H "x-health-secret: $EMBED_CORPUS_SECRET" https://<APP_URL>/api/health | jq '{ok, migrationsComplete, migrations}'
```

`migrationsComplete: true` confirms `00015`+`00016` are applied (the token cap, usage ledger, re-bill
cache, and audit trail are live). If it is `false`, those protections are silently off — finish applying
before onboarding a firm.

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
