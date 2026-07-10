-- E-CASE — 00017: §8 contract-review product-readiness follow-ups.
--
-- Per-user AI data-processing consent record — an AUDITABLE, tamper-proof complement to the fail-closed
-- firm-level ai_enabled gate and the client-side localStorage acknowledgment, so a firm can EVIDENCE that
-- each lawyer accepted the "contract text is sent to OpenAI (US)" notice (UAE PDPL). Additive + idempotent;
-- apply AFTER 00016. (The other readiness fixes — SECURITY DEFINER search_path, and the retention prune
-- also clearing orphaned document rows — are folded into 00016 since it is not yet applied.)
SET search_path = public, extensions;

-- Deny-all writes (RLS on, only a self read); the SECURITY DEFINER record function is the sole writer, so
-- an acceptance row cannot be forged, back-dated, or deleted by a client.
CREATE TABLE IF NOT EXISTS public.user_ai_consent (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id      UUID NOT NULL,
  user_id        UUID NOT NULL,
  feature        TEXT NOT NULL,
  notice_version TEXT NOT NULL,
  accepted_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.user_ai_consent ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_ai_consent' AND policyname='user_ai_consent_self_read') THEN
    CREATE POLICY user_ai_consent_self_read ON public.user_ai_consent FOR SELECT USING (user_id = auth.uid());
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_user_ai_consent_user ON public.user_ai_consent (user_id, feature, accepted_at DESC);
GRANT SELECT ON public.user_ai_consent TO authenticated;

/** Record a user's acceptance of an AI data-processing notice. Identity + tenant come from the session
 *  (never a client arg), so the acceptance row is attributable and tamper-proof. */
CREATE OR REPLACE FUNCTION public.record_ai_consent(p_feature TEXT, p_notice_version TEXT)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v_tenant UUID := public.get_user_tenant_id(); v_user UUID := auth.uid();
BEGIN
  IF v_tenant IS NULL OR v_user IS NULL THEN RETURN; END IF;
  INSERT INTO public.user_ai_consent (tenant_id, user_id, feature, notice_version)
  VALUES (v_tenant, v_user, COALESCE(NULLIF(p_feature, ''), 'contract_review'), COALESCE(NULLIF(p_notice_version, ''), 'v1'));
END; $$;
REVOKE ALL ON FUNCTION public.record_ai_consent(TEXT,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_ai_consent(TEXT,TEXT) TO authenticated;
