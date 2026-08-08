-- E-CASE — scheduled jobs (Supabase Cron + pg_net). Apply AFTER deploy, once the app has a public URL.
-- NOT part of the numbered migrations because it needs a real APP_URL + the worker secret and is a
-- per-environment operational step. Requires the pg_cron and pg_net extensions (Supabase: enable in
-- Dashboard → Database → Extensions).
--
-- Replace <APP_URL> with the deployed origin and <EMBED_CORPUS_SECRET> with the value from the env.
-- These are the durable counterparts to the review route's best-effort after() hook and the
-- success-path chunk-cache cleanup — without them the precedent corpus only warms opportunistically and
-- abandoned partial-review chunks are never pruned.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 1. Warm the §8 clause-precedent corpus for every tenant (durable path). Every 10 minutes — the interval
--    MUST exceed the worker's maxDuration (300s): the worklist hands out unembedded reviews without a run
--    claim/lock, so a tick still running when the next fires would re-embed (and re-bill) the same clauses.
--    Keep interval > maxDuration (or add an advisory-lock claim to the route before shortening it).
SELECT cron.schedule(
  'embed-contracts',
  '*/10 * * * *',
  $$
    SELECT net.http_post(
      url     := '<APP_URL>/api/ai/embed-contracts',
      headers := jsonb_build_object('Authorization', 'Bearer <EMBED_CORPUS_SECRET>'),
      body    := '{}'::jsonb
    );
  $$
);

-- 2. Warm the §7 case-similarity corpus (durable path). Every 10 minutes (same interval-> maxDuration rule).
SELECT cron.schedule(
  'embed-corpus',
  '*/10 * * * *',
  $$
    SELECT net.http_post(
      url     := '<APP_URL>/api/ai/embed-corpus',
      headers := jsonb_build_object('Authorization', 'Bearer <EMBED_CORPUS_SECRET>'),
      body    := '{}'::jsonb
    );
  $$
);

-- 3. Prune abandoned multi-chunk partial reviews (00015). Hourly.
SELECT cron.schedule('prune-contract-review-chunks', '0 * * * *',
  $$ SELECT public.prune_contract_review_chunks('1 day'); $$);

-- 4. Prune old rate-limit windows (00012 already schedules this on Supabase; harmless if duplicated).
SELECT cron.schedule('prune-ai-rate-limits', '17 3 * * *',
  $$ DELETE FROM public.ai_rate_limits WHERE window_start < now() - INTERVAL '2 days'; $$);

-- 5. (OPTIONAL) Trim the AI usage ledger. Daily.
SELECT cron.schedule('prune-ai-usage', '23 3 * * *', $$ SELECT public.prune_ai_usage('180 days'); $$);

-- 6. Sweep §9 email-derived tasks orphaned by a case deletion (00024). Daily, safe maintenance: an orphaned
--    AI task has no case, no UI surface, and cannot be erased through the product; a 30-day grace is built in.
SELECT cron.schedule('prune-orphaned-email-tasks', '30 3 * * *',
  $$ SELECT public.prune_orphaned_email_tasks('30 days'); $$);

-- 7. (OPTIONAL) Trim the generalised AI audit table (00024). Long default window — audit warrants retention,
--    but the reopen-audits-on-every-view path makes it the highest-write-rate table, so give it a lever.
SELECT cron.schedule('prune-ai-audit', '35 3 * * *', $$ SELECT public.prune_ai_audit('730 days'); $$);

-- 8. Trim §3 court-rule calculation history (00031). Safe to schedule by DEFAULT, unlike the two retention
--    jobs below: a row here is a rule title, an event date, a due date and a period — no correspondence, no
--    document, and no Storage object, so nothing orphans and nothing privileged is destroyed.
SELECT cron.schedule('prune-court-rule-calcs', '40 3 * * *',
  $$ SELECT public.prune_court_rule_calcs('18 months'); $$);

-- NOTE: §9 email retention (prune_old_email_extractions, 00020) is intentionally NOT scheduled — like §8
-- contract retention, ai_email_extractions.raw_email is verbatim client/opposing-party correspondence, kept
-- by default. §9 is PASTE-ONLY (no Storage objects), so unlike §8 it needs no Storage sweep first — enable it
-- per a firm's retention policy when required:
--   SELECT cron.schedule('prune-email-extractions', '30 3 * * *',
--     $$ SELECT public.prune_old_email_extractions(365); $$);

-- NOTE: contract retention (prune_old_contract_reviews) is intentionally NOT scheduled here — legal
-- records are retained by default. It now also deletes the now-unreferenced documents ROWS, but Postgres
-- STILL cannot delete Storage OBJECTS, so the source contract files would orphan in the bucket. ⚠️ A
-- service-role Storage-object sweep does NOT exist yet — do NOT schedule this prune (or enable retention
-- for any firm) until that sweep is built. When it exists, schedule it here alongside the prune.

-- To remove a job:  SELECT cron.unschedule('embed-contracts');
