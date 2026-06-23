-- E-CASE — 00005: rate limiting for the AI routes (denial-of-wallet guard).
--
-- Persistent + atomic in Postgres so it works across stateless serverless
-- instances (an in-memory limiter would not — each instance has its own memory).
--
-- Security model: the counter table denies ALL direct client access (RLS enabled,
-- no policies). Only the SECURITY DEFINER function below may read/write it, so a
-- user cannot DELETE their own counter to reset their limit. The function derives
-- identity from auth.uid()/get_user_tenant_id() (never from a client argument) and
-- the limits are baked in here (the caller cannot raise them).
--
-- Apply in the Supabase SQL Editor. Idempotent (IF NOT EXISTS / CREATE OR REPLACE).

-- ============================================================
-- 1. Counter table: one row per (tenant, user, action, window).
--    Tenant-wide windows use the all-zero user_id sentinel.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.ai_rate_limits (
  tenant_id    UUID        NOT NULL,
  user_id      UUID        NOT NULL,
  action       TEXT        NOT NULL,
  window_kind  TEXT        NOT NULL,   -- 'minute' | 'day' | 'tenant_day'
  window_start TIMESTAMPTZ NOT NULL,
  count        INTEGER     NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, user_id, action, window_kind, window_start)
);

-- Helps an optional cleanup job prune old windows (correctness does not need it).
CREATE INDEX IF NOT EXISTS idx_ai_rate_limits_window ON public.ai_rate_limits(window_start);

-- Deny-all: RLS on, NO policies. Normal roles cannot touch this table; only the
-- SECURITY DEFINER function (running as the table owner) bypasses RLS.
ALTER TABLE public.ai_rate_limits ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 2. Atomic check-and-increment. Returns { allowed, retry_after, scope }.
--    Short-circuits on the first window that is over its limit so a
--    minute-blocked request does not also consume the day/tenant quota.
-- ============================================================
CREATE OR REPLACE FUNCTION public.check_ai_rate_limit(p_action TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user      UUID := auth.uid();
  v_tenant    UUID := public.get_user_tenant_id();
  v_zero      UUID := '00000000-0000-0000-0000-000000000000';
  v_now       TIMESTAMPTZ := now();
  v_min_start TIMESTAMPTZ := date_trunc('minute', now());
  v_day_start TIMESTAMPTZ := date_trunc('day', now());

  -- Limits (tune here; server-authoritative — the caller cannot change them).
  c_user_min   INT := 10;
  c_user_day   INT := 100;
  c_tenant_day INT := 500;

  v_count INT;
BEGIN
  -- No identity -> deny (the route already 401s, this is defence in depth).
  IF v_user IS NULL OR v_tenant IS NULL THEN
    RETURN jsonb_build_object('allowed', false, 'retry_after', 60, 'scope', 'unauthenticated');
  END IF;

  -- Per-user, per-minute.
  INSERT INTO public.ai_rate_limits (tenant_id, user_id, action, window_kind, window_start, count)
  VALUES (v_tenant, v_user, p_action, 'minute', v_min_start, 1)
  ON CONFLICT (tenant_id, user_id, action, window_kind, window_start)
  DO UPDATE SET count = public.ai_rate_limits.count + 1
  RETURNING count INTO v_count;
  IF v_count > c_user_min THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'retry_after', CEIL(EXTRACT(EPOCH FROM (v_min_start + INTERVAL '1 minute' - v_now)))::INT,
      'scope', 'user_minute');
  END IF;

  -- Per-user, per-day.
  INSERT INTO public.ai_rate_limits (tenant_id, user_id, action, window_kind, window_start, count)
  VALUES (v_tenant, v_user, p_action, 'day', v_day_start, 1)
  ON CONFLICT (tenant_id, user_id, action, window_kind, window_start)
  DO UPDATE SET count = public.ai_rate_limits.count + 1
  RETURNING count INTO v_count;
  IF v_count > c_user_day THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'retry_after', CEIL(EXTRACT(EPOCH FROM (v_day_start + INTERVAL '1 day' - v_now)))::INT,
      'scope', 'user_day');
  END IF;

  -- Per-tenant, per-day (firm-wide budget guard; shared row via the zero sentinel).
  INSERT INTO public.ai_rate_limits (tenant_id, user_id, action, window_kind, window_start, count)
  VALUES (v_tenant, v_zero, p_action, 'tenant_day', v_day_start, 1)
  ON CONFLICT (tenant_id, user_id, action, window_kind, window_start)
  DO UPDATE SET count = public.ai_rate_limits.count + 1
  RETURNING count INTO v_count;
  IF v_count > c_tenant_day THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'retry_after', CEIL(EXTRACT(EPOCH FROM (v_day_start + INTERVAL '1 day' - v_now)))::INT,
      'scope', 'tenant_day');
  END IF;

  RETURN jsonb_build_object('allowed', true);
END;
$$;

-- Only logged-in users may call it (anon would get 'unauthenticated' anyway).
REVOKE ALL ON FUNCTION public.check_ai_rate_limit(TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.check_ai_rate_limit(TEXT) TO authenticated;
