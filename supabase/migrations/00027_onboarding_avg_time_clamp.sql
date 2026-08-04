-- E-CASE — 00027: §5 client onboarding — the "Avg. time" KPI could report a NEGATIVE duration.
--
-- Found by the live bilingual click-through, not by review: the stat card rendered "Avg. time -0.1 days" on
-- /en and "‎-0.1 يوم" on /ar straight after a checklist was ticked through.
--
-- CAUSE. onboarding_stats() measures a completed checklist as
--     completed_at - COALESCE(start_date::timestamptz, created_at)
-- and nothing stops that difference from being negative, because the two operands are not the same KIND of
-- value and neither is constrained relative to the other:
--
--   1. `start_date` is a DATE the user chooses. The create dialog defaults it to TODAY in LOCAL calendar
--      parts (src/lib/format-date.ts todayIsoDay, deliberately — the UTC date is yesterday for the first
--      four hours of every Gulf day, and a checklist "started yesterday" back-dates every due date with it).
--      `start_date::timestamptz` then resolves to midnight in the SESSION timezone, which for PostgREST is
--      UTC. So a checklist created at 01:00 Dubai time carries start_date = today while completed_at is
--      still yesterday ~21:00Z: a difference of -3 hours. Observed live at -0.099 days -> "-0.1 days".
--
--   2. Far more common, and nothing to do with timezones: the start date is an ORDINARY editable field, so
--      "this engagement begins on the 1st" is a normal thing to enter. Complete that checklist today and the
--      row contributes about -30 days. Measured live: one such row pulled the firm-wide average to -14.6.
--
-- FIX. Floor each row's contribution at zero before averaging. A checklist cannot take negative time, so the
-- honest reading of "completed before its recorded start" is "no measurable elapsed time", not a negative
-- number that silently drags the firm's average down.
--
-- Why clamp rather than EXCLUDE such rows: excluding is a second, quieter lie. It would drop real completions
-- out of a KPI the page presents as covering the firm, and if every completed checklist had a future start
-- the average would come back NULL — which the page renders as "—", i.e. "nothing has completed yet", when
-- something has. 0.0 is a floor the reader can interpret; a hidden row is not.
--
-- Not fixed here, deliberately: a genuinely future start date is still ACCEPTED. Refusing it would break the
-- legitimate "we begin next month" case, and the checklist itself is unaffected — only this one average was
-- reading it as a duration.
--
-- Idempotent (CREATE OR REPLACE, unchanged signature). Apply in the Supabase SQL Editor AFTER 00026.

SET search_path = public, extensions;

CREATE OR REPLACE FUNCTION public.onboarding_stats()
RETURNS TABLE(in_progress BIGINT, completed BIGINT, total BIGINT, avg_days NUMERIC)
LANGUAGE sql STABLE SET search_path = public, extensions AS $$
  SELECT
    count(*) FILTER (WHERE status = 'in_progress'),
    count(*) FILTER (WHERE status = 'completed'),
    count(*),
    -- GREATEST is applied per ROW, inside avg(), not to the finished average: clamping afterwards would let
    -- one future-dated row cancel out real elapsed days from other checklists and still report a plausible
    -- non-negative number. Clamping first keeps every other row's contribution honest.
    -- The round((…)::NUMERIC, 1) shape is load-bearing: round(double precision, int) does not exist in
    -- Postgres, and the cast has to wrap the whole FILTERed aggregate rather than its filter.
    round((avg(
             GREATEST(
               EXTRACT(EPOCH FROM (completed_at - COALESCE(start_date::timestamptz, created_at))) / 86400.0,
               0
             )
           ) FILTER (WHERE status = 'completed' AND completed_at IS NOT NULL))::NUMERIC, 1)
  FROM public.onboarding;
$$;

-- Re-assert the lockdown. CREATE OR REPLACE keeps the existing ACL, but stating it here means this file is
-- correct on a fresh database too, where the function is being created rather than replaced.
-- 🔴 REVOKE … FROM PUBLIC alone is a NO-OP on hosted Supabase: anon and authenticated hold their grants
-- directly, so they must be named. (Same correction as 00022/00023.)
REVOKE ALL ON FUNCTION public.onboarding_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.onboarding_stats() TO authenticated;
