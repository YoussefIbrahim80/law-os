-- E-CASE — 00016: AI usage ledger + spend cap, access audit trail, per-action rate limits, retention.
--
-- Closes the product-readiness gaps around cost visibility, spend control, and access auditing for the
-- expensive AI features (esp. §8 contract review). Additive + idempotent. Apply AFTER 00015.
--
--   1. ai_usage — per-call token ledger (written only via a SECURITY DEFINER function; read is tenant-
--      scoped). Feeds a per-tenant DAILY TOKEN CAP (a dollar/token ceiling, not just a request count)
--      and an admin usage view.
--   2. check_ai_rate_limit — PER-ACTION limits (contract_review is ~10-50x the cost of the §6/§7 calls,
--      so its count ceiling is tightened; cheap actions keep the old defaults).
--   3. contract_review_audit — who generated / viewed / exported / downloaded / deleted a review.
--   4. Retention prunes (opt-in, service_role) for reviews + usage rows.
SET search_path = public, extensions;

-- ============================================================
-- 1. ai_usage: token ledger. Deny-all writes (RLS on, only a SELECT policy); the SECURITY DEFINER
--    record function is the sole writer, so a client cannot forge or delete usage.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.ai_usage (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id         UUID NOT NULL,
  user_id           UUID,
  action            TEXT NOT NULL,
  model             TEXT,
  prompt_tokens     INT  NOT NULL DEFAULT 0,
  completion_tokens INT  NOT NULL DEFAULT 0,
  total_tokens      INT  NOT NULL DEFAULT 0,
  review_id         UUID,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='ai_usage' AND policyname='ai_usage_tenant_read') THEN
    CREATE POLICY ai_usage_tenant_read ON public.ai_usage FOR SELECT USING (tenant_id = public.get_user_tenant_id());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_ai_usage_tenant_day ON public.ai_usage (tenant_id, created_at);
-- Only SELECT is granted; INSERT/UPDATE/DELETE go through record_ai_usage (definer) so usage is tamper-proof.
GRANT SELECT ON public.ai_usage TO authenticated;

/** Record one AI call's token usage. Identity is derived from the session (never a client arg). */
CREATE OR REPLACE FUNCTION public.record_ai_usage(
  p_action TEXT, p_model TEXT, p_prompt_tokens INT, p_completion_tokens INT, p_review_id UUID DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v_tenant UUID := public.get_user_tenant_id();
BEGIN
  IF v_tenant IS NULL THEN RETURN; END IF;
  INSERT INTO public.ai_usage (tenant_id, user_id, action, model, prompt_tokens, completion_tokens, total_tokens, review_id)
  VALUES (v_tenant, auth.uid(), p_action, p_model,
          GREATEST(COALESCE(p_prompt_tokens,0),0), GREATEST(COALESCE(p_completion_tokens,0),0),
          GREATEST(COALESCE(p_prompt_tokens,0),0) + GREATEST(COALESCE(p_completion_tokens,0),0), p_review_id);
END; $$;
REVOKE ALL ON FUNCTION public.record_ai_usage(TEXT,TEXT,INT,INT,UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_ai_usage(TEXT,TEXT,INT,INT,UUID) TO authenticated;

/** Tokens this tenant has spent since local midnight — the denominator of the daily spend cap. */
CREATE OR REPLACE FUNCTION public.ai_tokens_used_today()
RETURNS BIGINT LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT COALESCE(sum(total_tokens), 0)::BIGINT FROM public.ai_usage
  WHERE tenant_id = public.get_user_tenant_id() AND created_at >= date_trunc('day', now());
$$;
REVOKE ALL ON FUNCTION public.ai_tokens_used_today() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ai_tokens_used_today() TO authenticated;

-- ============================================================
-- 2. check_ai_rate_limit — now PER-ACTION. contract_review/contract_upload are tightened; every other
--    action keeps the original 10/min · 100/user-day · 500/tenant-day. Identity + limits stay server-set.
-- ============================================================
CREATE OR REPLACE FUNCTION public.check_ai_rate_limit(p_action TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_user      UUID := auth.uid();
  v_tenant    UUID := public.get_user_tenant_id();
  v_zero      UUID := '00000000-0000-0000-0000-000000000000';
  v_now       TIMESTAMPTZ := now();
  v_min_start TIMESTAMPTZ := date_trunc('minute', now());
  v_day_start TIMESTAMPTZ := date_trunc('day', now());
  c_user_min   INT := 10;
  c_user_day   INT := 100;
  c_tenant_day INT := 500;
  v_count INT;
BEGIN
  -- Per-action tightening for the expensive calls (a review can be ~10-50x a summary/classification).
  IF p_action = 'contract_review' THEN
    c_user_min := 5; c_user_day := 30; c_tenant_day := 150;
  ELSIF p_action = 'contract_upload' THEN
    c_user_min := 10; c_user_day := 40; c_tenant_day := 200;
  END IF;

  IF v_user IS NULL OR v_tenant IS NULL THEN
    RETURN jsonb_build_object('allowed', false, 'retry_after', 60, 'scope', 'unauthenticated');
  END IF;

  INSERT INTO public.ai_rate_limits (tenant_id, user_id, action, window_kind, window_start, count)
  VALUES (v_tenant, v_user, p_action, 'minute', v_min_start, 1)
  ON CONFLICT (tenant_id, user_id, action, window_kind, window_start)
  DO UPDATE SET count = public.ai_rate_limits.count + 1 RETURNING count INTO v_count;
  IF v_count > c_user_min THEN
    RETURN jsonb_build_object('allowed', false, 'retry_after', CEIL(EXTRACT(EPOCH FROM (v_min_start + INTERVAL '1 minute' - v_now)))::INT, 'scope', 'user_minute');
  END IF;

  INSERT INTO public.ai_rate_limits (tenant_id, user_id, action, window_kind, window_start, count)
  VALUES (v_tenant, v_user, p_action, 'day', v_day_start, 1)
  ON CONFLICT (tenant_id, user_id, action, window_kind, window_start)
  DO UPDATE SET count = public.ai_rate_limits.count + 1 RETURNING count INTO v_count;
  IF v_count > c_user_day THEN
    RETURN jsonb_build_object('allowed', false, 'retry_after', CEIL(EXTRACT(EPOCH FROM (v_day_start + INTERVAL '1 day' - v_now)))::INT, 'scope', 'user_day');
  END IF;

  INSERT INTO public.ai_rate_limits (tenant_id, user_id, action, window_kind, window_start, count)
  VALUES (v_tenant, v_zero, p_action, 'tenant_day', v_day_start, 1)
  ON CONFLICT (tenant_id, user_id, action, window_kind, window_start)
  DO UPDATE SET count = public.ai_rate_limits.count + 1 RETURNING count INTO v_count;
  IF v_count > c_tenant_day THEN
    RETURN jsonb_build_object('allowed', false, 'retry_after', CEIL(EXTRACT(EPOCH FROM (v_day_start + INTERVAL '1 day' - v_now)))::INT, 'scope', 'tenant_day');
  END IF;

  RETURN jsonb_build_object('allowed', true);
END; $$;
REVOKE ALL ON FUNCTION public.check_ai_rate_limit(TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.check_ai_rate_limit(TEXT) TO authenticated;

-- ============================================================
-- 3. contract_review_audit: access/export trail for privileged material.
-- ============================================================
CREATE TABLE IF NOT EXISTS public.contract_review_audit (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id   UUID NOT NULL,
  actor_id    UUID,
  action      TEXT NOT NULL,   -- generate | view | export | download | delete
  review_id   UUID,
  document_id UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.contract_review_audit ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='contract_review_audit' AND policyname='contract_review_audit_read') THEN
    CREATE POLICY contract_review_audit_read ON public.contract_review_audit FOR SELECT USING (tenant_id = public.get_user_tenant_id());
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_contract_review_audit_tenant ON public.contract_review_audit (tenant_id, created_at DESC);
GRANT SELECT ON public.contract_review_audit TO authenticated;

CREATE OR REPLACE FUNCTION public.record_contract_review_audit(
  p_action TEXT, p_review_id UUID DEFAULT NULL, p_document_id UUID DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v_tenant UUID := public.get_user_tenant_id();
BEGIN
  IF v_tenant IS NULL THEN RETURN; END IF;
  INSERT INTO public.contract_review_audit (tenant_id, actor_id, action, review_id, document_id)
  VALUES (v_tenant, auth.uid(), p_action, p_review_id, p_document_id);
END; $$;
REVOKE ALL ON FUNCTION public.record_contract_review_audit(TEXT,UUID,UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_contract_review_audit(TEXT,UUID,UUID) TO authenticated;

-- ============================================================
-- 4. Retention prunes (OPT-IN, service_role). Legal records are retained by default — schedule these
--    only if a firm sets a retention window. Deleting a review cascades its clause_embeddings; Storage
--    objects must be swept separately (see supabase/scheduled/ + the delete route).
-- ============================================================
CREATE OR REPLACE FUNCTION public.prune_old_contract_reviews(p_older_than INTERVAL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE n integer;
BEGIN
  DELETE FROM public.contract_reviews WHERE created_at < now() - p_older_than;
  GET DIAGNOSTICS n = ROW_COUNT;
  -- Also remove now-UNREFERENCED uploaded contract documents (their document_id was SET NULL on the
  -- cascade) so the prune does not leave orphaned documents ROWS behind. ⚠️ This deletes DB rows only —
  -- Postgres cannot delete Storage OBJECTS, so a service-role Storage sweep must still reconcile the
  -- bucket. Do NOT enable this prune for a firm until that sweep exists (see supabase/scheduled/), or the
  -- source contract FILES orphan in the bucket.
  DELETE FROM public.documents d
  WHERE d.storage_path LIKE 'contracts/%'
    AND d.created_at < now() - p_older_than
    AND NOT EXISTS (SELECT 1 FROM public.contract_reviews cr WHERE cr.document_id = d.id);
  RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.prune_old_contract_reviews(INTERVAL) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.prune_old_contract_reviews(INTERVAL) TO service_role;

CREATE OR REPLACE FUNCTION public.prune_ai_usage(p_older_than INTERVAL DEFAULT '180 days')
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  DELETE FROM public.ai_usage WHERE created_at < now() - p_older_than;
$$;
REVOKE ALL ON FUNCTION public.prune_ai_usage(INTERVAL) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.prune_ai_usage(INTERVAL) TO service_role;
