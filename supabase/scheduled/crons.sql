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

-- 1. Warm the §8 clause-precedent corpus for every tenant (durable path). Every 5 minutes.
SELECT cron.schedule(
  'embed-contracts',
  '*/5 * * * *',
  $$
    SELECT net.http_post(
      url     := '<APP_URL>/api/ai/embed-contracts',
      headers := jsonb_build_object('Authorization', 'Bearer <EMBED_CORPUS_SECRET>'),
      body    := '{}'::jsonb
    );
  $$
);

-- 2. Warm the §7 case-similarity corpus (durable path). Every 5 minutes.
SELECT cron.schedule(
  'embed-corpus',
  '*/5 * * * *',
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

-- NOTE: contract retention (prune_old_contract_reviews) is intentionally NOT scheduled here — legal
-- records are retained by default. Schedule it only if a firm sets a retention policy, and pair it with
-- a Storage-object sweep (Postgres cannot delete Storage objects; see the delete route + a JS reconcile).

-- To remove a job:  SELECT cron.unschedule('embed-contracts');
