-- E-CASE — 00006: per-language AI case summaries.
--
-- Each ai_summaries row is now tagged with the language it was generated in, so the
-- page can show the summary that matches the current page locale (/en vs /ar) instead
-- of "the latest summary of ANY language". With this, the English and Arabic summaries
-- for a case coexist (each generated once); switching locale no longer shows a summary
-- in the wrong language.
--
-- IMPORTANT: we do NOT backfill existing rows. The feature has emitted locale-aware
-- output since its first version, so a pre-existing NULL-language row may be EITHER
-- English or Arabic — assuming "English" would mislabel real Arabic summaries and show
-- Arabic text on /en (the very bug this fixes), irreversibly. Instead the read path
-- treats a NULL/unknown language as "not in any specific locale": the case still counts
-- as summarised, and opening it in a given locale generates a correctly-tagged version
-- on demand. New rows are always written with their language by the route.
--
-- Apply in the Supabase SQL Editor. Idempotent (IF NOT EXISTS).

ALTER TABLE public.ai_summaries
  ADD COLUMN IF NOT EXISTS language TEXT;
