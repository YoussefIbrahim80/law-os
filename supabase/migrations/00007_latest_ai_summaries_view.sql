-- 00007_latest_ai_summaries_view.sql
--
-- The §6 case-summaries page needs, per case, only the LATEST summary in each
-- language. ai_summaries keeps EVERY regeneration as its own row, so selecting the
-- whole table and folding to "latest per (case, language)" in JS transfers all the
-- historical `result` JSONB. This view does the DISTINCT ON in Postgres so the page
-- reads at most one row per (case_id, language).
--
-- This migration is a pure PERFORMANCE optimization: the page still works without it
-- (it falls back to selecting the base ai_summaries table). It is safe to apply at any
-- time and does not change any data.
--
-- SECURITY: `security_invoker = true` (PG 15+) makes the view run with the QUERYING
-- user's privileges, so the ai_summaries RLS policies are still evaluated per-caller and
-- rows stay scoped to the caller's tenant. WITHOUT this flag a view runs as its owner
-- (a superuser/table owner that bypasses RLS) and would expose every tenant's summaries.

-- A composite index lets the DISTINCT ON read rows already grouped + ordered instead of
-- sorting the whole table on every page load. ai_summaries grows by a row per regeneration,
-- so without this the per-load sort cost climbs over time. The index column order/direction
-- matches the view's ORDER BY exactly (incl. the id tiebreaker) so the planner can use it.
create index if not exists ai_summaries_case_lang_recent_idx
  on public.ai_summaries (case_id, language, created_at desc, id desc);

create or replace view public.latest_ai_summaries
with (security_invoker = true) as
select distinct on (case_id, language)
  case_id,
  language,
  result,
  model,
  created_at
from public.ai_summaries
-- created_at desc picks the newest row per (case, language); `id desc` is a deterministic
-- tiebreaker so two rows sharing a created_at (bulk insert / clock-resolution collision)
-- can't make DISTINCT ON return the OLDER summary nondeterministically.
order by case_id, language, created_at desc, id desc;

-- PostgREST only exposes the view to signed-in users once SELECT is granted.
grant select on public.latest_ai_summaries to authenticated;
