-- E-CASE — 00020: §9 email-to-case retention — the other half of the consent/audit story.
--
-- WHY. ai_email_extractions.raw_email stores the VERBATIM email: a client's own words, an opposing party's
-- words, names and addresses. §9 already asks for consent before the first call and already audits who
-- generated / viewed / applied / deleted an extraction — but consent and an audit trail describe how the
-- data is handled while it is HELD, and neither of them ever ends. Holding a client's correspondence
-- forever, by default, because nothing was ever written to stop holding it, is not a retention policy; it
-- is the absence of one. 00016 gave §8 a prune for exactly this reason. This is §9's.
--
-- Two ways the data actually goes away, and they are not the same thing:
--   • ON DEMAND — POST /api/ai/email-to-case/delete, driven by a person ("delete what you hold about me").
--   • ON A CLOCK — this function, driven by a firm's retention window.
-- The route without the prune leaves erasure dependent on somebody remembering. The prune without the route
-- leaves a client waiting up to a year. A firm needs both.
--
-- ✅ NO STORAGE SWEEP IS NEEDED HERE, and that is worth stating rather than leaving to be re-derived.
--    00016's prune_old_contract_reviews carries a hard warning: DO NOT enable it before a service-role
--    Storage sweep exists, because Postgres can delete a documents ROW but cannot delete the uploaded
--    OBJECT, so pruning §8 first would orphan the source contract FILES in the bucket. That warning does
--    NOT apply to §9. §9 is PASTE-ONLY: it has no upload, writes no Supabase Storage object and creates no
--    documents row — the email body is a TEXT column and nothing else. Deleting the row therefore erases
--    100% of what the feature persisted. Copying §8's warning across would invent a blocker for a problem
--    that cannot occur here, and a false blocker is how a safety note stops being read.
--
-- ⚠️ WHAT THE PRUNE DOES NOT DELETE — same rule as the delete route, for the same reason: the TASKS /apply
--    created on a case. They hold provenance strings (source_feature/source_hash/source_key), not a foreign
--    key, so nothing cascades to them. A deadline on a live matter is the firm's work product; retiring the
--    email it was extracted from must not silently remove a deadline from a case. Likewise the audit rows
--    (contract_review_audit) survive: they record that material was held and erased, and are the evidence
--    the erasure happened — deleting them with it would defeat the point. They have their own lifecycle.
--
-- ⚠️ NOT SCHEDULED HERE. The app is not deployed, and a cloud cron cannot reach localhost — the same reason
--    §8's crons are documented but not scheduled. Wiring pg_cron/Supabase Cron to call this is a DEPLOY-TIME
--    step, and a deliberate one: retention is opt-in per firm. Legal records are kept by default; a firm
--    that has chosen a window turns it on. Nothing here starts deleting anything on its own.
--
-- Additive + idempotent. Apply in the Supabase SQL Editor AFTER 00019.
SET search_path = public, extensions;

/** Delete extractions older than p_days. Returns how many rows went, so a scheduled run is auditable
 *  rather than silent.
 *
 *  SECURITY DEFINER + service_role ONLY. This function is CROSS-TENANT by design (a scheduled job runs
 *  under no session, so get_user_tenant_id() is NULL and a tenant-scoped WHERE would silently delete
 *  nothing) — which is precisely why `authenticated` must never hold EXECUTE on it: a logged-in user
 *  calling prune_old_email_extractions(0) would erase EVERY tenant's stored emails, from a browser, with
 *  one RPC. The definer's power is safe only while the grant is narrow, so the REVOKE is not boilerplate.
 *
 *  p_days is clamped at 0 so a negative argument cannot turn "older than -30 days" into "everything,
 *  including today's". search_path is pinned so a rogue schema cannot shadow the table being deleted from. */
CREATE OR REPLACE FUNCTION public.prune_old_email_extractions(p_days INT DEFAULT 365)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_days INT := GREATEST(COALESCE(p_days, 365), 0);
  n integer;
BEGIN
  DELETE FROM public.ai_email_extractions
  WHERE created_at < now() - make_interval(days => v_days);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END; $$;

REVOKE ALL ON FUNCTION public.prune_old_email_extractions(INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.prune_old_email_extractions(INT) TO service_role;

-- The prune scans by age across all tenants; created_at alone is what it filters on. (The existing
-- idx_ai_email_extractions_tenant_created leads with tenant_id, so it cannot serve an un-scoped age scan.)
CREATE INDEX IF NOT EXISTS idx_ai_email_extractions_created ON public.ai_email_extractions (created_at);

-- DEPLOY-TIME, once a firm has chosen a retention window (NOT run here — see the header):
--   SELECT cron.schedule('prune-email-extractions', '30 3 * * *',
--                        $cron$ SELECT public.prune_old_email_extractions(365); $cron$);
