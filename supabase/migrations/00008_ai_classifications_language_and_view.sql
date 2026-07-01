-- E-CASE — 00008: per-language AI case classifications + latest-per-(case,language) view.
--
-- §7 (case-classification) reuses the §6 (case-summaries) conventions verbatim:
--   * ai_classifications keeps EVERY (re)classification as its own row;
--   * each row is tagged with the language it was generated in, so the page shows the
--     classification matching the current page locale (/en vs /ar) instead of "the latest
--     of ANY language". English and Arabic classifications for a case coexist (each
--     generated once); switching locale no longer shows output in the wrong language.
--
-- This mirrors 00006 (ai_summaries.language) + 00007 (latest_ai_summaries view).
--
-- IMPORTANT (same as 00006): we do NOT backfill existing rows. A pre-existing
-- NULL-language row could be EITHER language, so guessing 'en' would mislabel real Arabic
-- data irreversibly. The read path treats NULL/unknown language as "not in any specific
-- locale": the case still counts as classified, and opening it in a given locale generates
-- a correctly-tagged version on demand. New rows are always written with their language.
--
-- SECURITY: the view uses `security_invoker = true` (PG 15+) so it runs with the QUERYING
-- user's privileges and the ai_classifications RLS policies are still evaluated per-caller.
-- WITHOUT this flag a view runs as its owner and BYPASSES RLS, exposing every tenant's rows.
--
-- Apply in the Supabase SQL Editor. Idempotent (IF NOT EXISTS / CREATE OR REPLACE).

ALTER TABLE public.ai_classifications
  ADD COLUMN IF NOT EXISTS language TEXT;

-- A composite index lets the DISTINCT ON read rows already grouped + ordered instead of
-- sorting the whole table on every page load. The column order/direction matches the view's
-- ORDER BY exactly (incl. the id tiebreaker) so the planner can use it.
CREATE INDEX IF NOT EXISTS ai_classifications_case_lang_recent_idx
  ON public.ai_classifications (case_id, language, created_at DESC, id DESC);

CREATE OR REPLACE VIEW public.latest_ai_classifications
WITH (security_invoker = true) AS
SELECT DISTINCT ON (case_id, language)
  case_id,
  language,
  result,
  model,
  created_at
FROM public.ai_classifications
-- created_at desc picks the newest row per (case, language); `id desc` is a deterministic
-- tiebreaker so two rows sharing a created_at can't make DISTINCT ON return the OLDER one.
ORDER BY case_id, language, created_at DESC, id DESC;

-- PostgREST only exposes the view to signed-in users once SELECT is granted.
GRANT SELECT ON public.latest_ai_classifications TO authenticated;
