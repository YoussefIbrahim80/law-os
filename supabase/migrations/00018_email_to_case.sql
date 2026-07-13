-- E-CASE — 00018: §9 Email-to-case — extraction persistence, apply-once guard, generalized AI audit trail.
--
-- Builds on the ALREADY-EXISTING ai_email_extractions table (00002) and the language / grounding_hash /
-- audit canon from 00006, 00013 and 00016. Everything here is additive + idempotent. Apply in the
-- Supabase SQL Editor AFTER 00017.
--
-- Two parts:
--   1. ai_email_extractions gains language + grounding_hash + applied_actions — per-locale EN/AR
--      coexistence (same reasoning as ai_summaries.language in 00006 and contract_reviews.language in
--      00013), idempotency caching (don't re-bill the model for the same email), and a server-side
--      record of which suggested actions have ALREADY been applied, so the "Apply" buttons cannot
--      double-create a task.
--   2. contract_review_audit is GENERALIZED into the audit trail for every AI feature (a "feature"
--      column + a record_ai_audit() writer), so §9 — and later §10/§11 — get a view/export trail without
--      each one growing its own audit table. §8's record_contract_review_audit() is left EXACTLY as-is.
--
-- RATE LIMITS: §9 needs NO DB change. It calls check_ai_rate_limit('email_to_case'), and 00016 only
--    tightens the ceilings for the expensive contract_review / contract_upload actions — every other
--    action falls through to the defaults (10/min · 100/user-day · 500/tenant-day). Because the counter
--    table is keyed on (tenant, user, action, window), a NEW action string gets its OWN bucket for free.
--    So "where do §9's limits live?" — right here, in that default branch of check_ai_rate_limit.
--
-- ⚠️ CREATE INDEX statements are plain (not CONCURRENTLY): at first apply these tables are empty or
--    tiny, so a brief write lock is harmless. To add an index to a LIVE large table later, run
--    CREATE INDEX CONCURRENTLY outside a transaction.
SET search_path = public, extensions;

-- ============================================================
-- 1. ai_email_extractions: per-language coexistence + idempotency + apply-once.
--    The table, its 4 RLS tenant-isolation policies, and the set_tenant_id BEFORE INSERT trigger all
--    already exist from 00002 — so this only adds columns/indexes/grants.
--
--    Like contract_reviews (00013) we deliberately do NOT add a "latest per case" view: an extraction is
--    EMAIL-centric and matched_case_id is nullable (an unmatched email still produces a stored
--    extraction), so "latest per (case, language)" would not group meaningfully. History is a plain
--    tenant-scoped ORDER BY created_at DESC list; the idempotency cache keys on (grounding_hash, language).
-- ============================================================
ALTER TABLE public.ai_email_extractions ADD COLUMN IF NOT EXISTS language       TEXT;
ALTER TABLE public.ai_email_extractions ADD COLUMN IF NOT EXISTS grounding_hash TEXT;

-- applied_actions: the keys of the suggested actions this extraction has ALREADY been applied for
-- (e.g. a deadline turned into a tasks row, or the email filed to a case). The "Apply" buttons are
-- idempotent ONLY because of this: the button lives in a page that can be reloaded, re-opened from
-- history, or double-clicked, and the client cannot be the source of truth for "did this already
-- happen". The route appends the action key here inside the apply write and REFUSES a key that is
-- already present, so an apply can never double-create a task. Existing rows (pre-§9) get '[]'.
ALTER TABLE public.ai_email_extractions
  ADD COLUMN IF NOT EXISTS applied_actions JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Idempotency cache lookup: return a stored extraction when the SAME email text is re-extracted in the
-- same language (unless force). RLS already scopes reads to the caller's tenant.
CREATE INDEX IF NOT EXISTS idx_ai_email_extractions_hash_lang
  ON public.ai_email_extractions (grounding_hash, language, created_at DESC);
-- "Recently Processed" history list (per tenant, newest first).
CREATE INDEX IF NOT EXISTS idx_ai_email_extractions_tenant_created
  ON public.ai_email_extractions (tenant_id, created_at DESC);
-- "Emails filed to this case" (per case, newest first).
CREATE INDEX IF NOT EXISTS idx_ai_email_extractions_case_created
  ON public.ai_email_extractions (matched_case_id, created_at DESC);

-- 00002 created this table before the explicit-grant house style (00010+) landed, so it leaned on the
-- Supabase defaults. Grant explicitly — RLS is what actually isolates tenants; the grant only says the
-- role may attempt the statement at all.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_email_extractions TO authenticated;

-- ============================================================
-- 2. Generalize the audit trail: one table for every AI feature's view/export/generate/delete events.
--
--    §8 (00016) shipped contract_review_audit because privileged contract text needed an access trail.
--    An extracted email is the same class of material, and §10/§11 will be too — so rather than one
--    audit table per feature, the existing table grows a "feature" discriminator and a generic writer.
--    We keep the TABLE NAME (renaming it would break §8's deployed route for zero gain) and keep
--    record_contract_review_audit() EXACTLY as-is — §8 still calls it, and its rows now pick up
--    feature = 'contract_review' from the column DEFAULT, which is precisely what they are.
--
--    The DEFAULT is what makes NOT NULL safe on a table that already has rows: every existing row IS a
--    contract-review event, so back-filling them with that value is correct, not a guess.
-- ============================================================
ALTER TABLE public.contract_review_audit
  ADD COLUMN IF NOT EXISTS feature TEXT NOT NULL DEFAULT 'contract_review';

-- Per-feature trail reads ("who viewed/exported this feature's output, newest first").
CREATE INDEX IF NOT EXISTS idx_contract_review_audit_tenant_feature
  ON public.contract_review_audit (tenant_id, feature, created_at DESC);

/** Record one AI access event for ANY feature. Tenant + actor are derived from the SESSION
 *  (get_user_tenant_id() / auth.uid()), NEVER from an argument — an audit row a caller can attribute to
 *  someone else is worse than no audit row. review_id is reused as the generic entity id (the reviewed
 *  contract, the extracted email, ...); renaming the column would break §8 for no behavioural gain.
 *  Returns silently when there is no tenant, so an audit write can never fail a user's request. */
CREATE OR REPLACE FUNCTION public.record_ai_audit(
  p_feature TEXT, p_action TEXT, p_entity_id UUID DEFAULT NULL, p_document_id UUID DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v_tenant UUID := public.get_user_tenant_id();
BEGIN
  IF v_tenant IS NULL THEN RETURN; END IF;
  INSERT INTO public.contract_review_audit (tenant_id, feature, actor_id, action, review_id, document_id)
  VALUES (v_tenant, COALESCE(NULLIF(p_feature, ''), 'contract_review'), auth.uid(), p_action, p_entity_id, p_document_id);
END; $$;
REVOKE ALL ON FUNCTION public.record_ai_audit(TEXT,TEXT,UUID,UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_ai_audit(TEXT,TEXT,UUID,UUID) TO authenticated;

-- ============================================================
-- 3. The daily token cap counts COMPLETION spend, not embedding spend.
--
--    §9 fixed a real hole — the corpus warm-up was billing OpenAI embeddings that the ledger never saw. But
--    feeding those tokens into the SAME ceiling as gpt-4.1 tokens creates the opposite failure: a token is
--    not a unit of money. text-embedding-3-small costs ~$0.02 per million tokens; gpt-4.1 costs ~$2-8 per
--    million. Counted 1:1, warming a large case corpus (a few CENTS of genuine spend) could exhaust a
--    2,000,000-token budget and 429-lock contract review for the rest of the day — a cap that denies the
--    expensive feature to pay for the cheap one.
--
--    The two kinds of spend also differ in SHAPE, which is the deciding argument. Embedding spend is
--    structurally BOUNDED: each case is embedded once per representation signature, the content-hash
--    skip-map suppresses re-embedding unchanged text, and permanent failures are poison-marked — so the
--    worklist converges and the total is a function of corpus size, not of how many requests are made.
--    Completion spend is UNBOUNDED: it is incurred afresh on every single request. A ceiling should bound
--    the thing that can run away.
--
--    So: ai_usage still RECORDS every embedding call (cost visibility, an auditable ledger, and the /usage
--    endpoint), but ai_tokens_used_today() — which is ONLY consumed by the daily-cap gate — excludes them.
--    This replaces 00016's version; it is strictly more permissive and cannot weaken the ceiling on the
--    expensive calls it was written to bound.
-- ============================================================
CREATE OR REPLACE FUNCTION public.ai_tokens_used_today() RETURNS BIGINT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT COALESCE(SUM(u.total_tokens), 0)::BIGINT
  FROM public.ai_usage u
  WHERE u.tenant_id = public.get_user_tenant_id()
    AND u.created_at >= date_trunc('day', now())
    -- Embedding rows stay in the ledger but out of the ceiling (see the rationale above).
    AND COALESCE(u.model, '') NOT LIKE 'text-embedding%';
$$;
REVOKE ALL ON FUNCTION public.ai_tokens_used_today() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ai_tokens_used_today() TO authenticated;
