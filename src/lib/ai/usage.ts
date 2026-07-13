// AI usage ledger + per-tenant daily TOKEN spend cap.
//
// The request-COUNT rate limit (check_ai_rate_limit) bounds how OFTEN, but not how MUCH: a 1-chunk
// paste and a 12-chunk token-dense contract differ ~50x in cost under the same count. This adds a
// dollar-denominated ceiling (in tokens, so it's pricing-independent): before an expensive call we
// check whether the tenant has ALREADY spent its daily token budget (we can't know a call's tokens in
// advance), and after the call we record actual usage (00016 ai_usage + record_ai_usage/ai_tokens_used_today).

import type { SupabaseClient } from "@supabase/supabase-js";
import { log } from "@/lib/log";

/** Per-tenant daily token budget. Env-tunable; default 2,000,000 tokens/day (≈ a few dollars of
 *  gpt-4.1). Set AI_TENANT_DAILY_TOKEN_CAP=0 to disable the cap (the count rate-limit still applies). */
export const DAILY_TOKEN_CAP =
  Number.isFinite(Number(process.env.AI_TENANT_DAILY_TOKEN_CAP))
    ? Number(process.env.AI_TENANT_DAILY_TOKEN_CAP)
    : 2_000_000;

/** The AI features that carry a per-user CONSENT record and an ACCESS AUDIT trail (§8 contract_review, §9
 *  email_to_case). ONE allow-list, shared by /api/ai/consent and /api/ai/audit, so a new AI feature is opted
 *  into the compliance surface in a SINGLE place: a feature present in one route's list but not the other's
 *  would silently accept consent it never audits, or record audit events it never took consent for. */
export const AI_COMPLIANCE_FEATURES = new Set(["contract_review", "email_to_case"]);

type Usage = { prompt_tokens?: number; completion_tokens?: number } | null | undefined;

/** True if the tenant has ALREADY exceeded its daily token budget. Best-effort: on an RPC error, or
 *  with the cap disabled / not-yet-migrated, does NOT block (fails open — the count rate-limit and the
 *  ai_enabled gate remain, and blocking on a transient ledger read would deny a paid-for feature). */
export async function isOverDailyTokenCap(supabase: SupabaseClient): Promise<{ over: boolean; used: number }> {
  if (!DAILY_TOKEN_CAP || DAILY_TOKEN_CAP <= 0) return { over: false, used: 0 };
  const { data, error } = await supabase.rpc("ai_tokens_used_today");
  if (error) {
    // A missing function/table is expected pre-migration (00016) — quietly fail open. Any OTHER error
    // means the dollar ceiling is silently off on a live DB, so log at ERROR (alertable), still failing
    // open (blocking on a transient ledger read would deny a paid-for feature; the count limit remains).
    const preMigration = error.code === "42883" || error.code === "42P01" || error.code === "PGRST202";
    if (preMigration) log.warn("token_cap_check_unavailable_pre_migration", { code: error.code });
    else log.error("token_cap_check_failed_gate_open", { code: error.code, msg: error.message });
    return { over: false, used: 0 };
  }
  const used = typeof data === "string" ? Number(data) : typeof data === "number" ? data : 0;
  return { over: used >= DAILY_TOKEN_CAP, used };
}

/** Record one AI call's token usage. Best-effort — never throws into the request path. */
export async function recordUsage(
  supabase: SupabaseClient,
  action: string,
  model: string,
  usage: Usage,
  reviewId?: string | null
): Promise<void> {
  try {
    // supabase-js RETURNS the PostgREST error rather than throwing it, so ignoring it here made a failing
    // ledger completely silent: every write would no-op, ai_tokens_used_today would keep reading 0, and
    // the daily token cap — the only dollar ceiling on this app — would quietly become a no-op that nobody
    // noticed until the invoice. Same gate-open logging as isOverDailyTokenCap, and still never throws: a
    // ledger write must not be able to fail a user's request.
    const { error } = await supabase.rpc("record_ai_usage", {
      p_action: action,
      p_model: model,
      p_prompt_tokens: usage?.prompt_tokens ?? 0,
      p_completion_tokens: usage?.completion_tokens ?? 0,
      p_review_id: reviewId ?? null,
    });
    if (error) {
      const preMigration = error.code === "42883" || error.code === "42P01" || error.code === "PGRST202";
      if (preMigration) log.warn("record_usage_unavailable_pre_migration", { action, code: error.code });
      else log.error("record_usage_failed_cap_blind", { action, code: error.code, msg: error.message });
    }
  } catch (e) {
    log.warn("record_usage_failed", { action, err: e instanceof Error ? e.message : String(e) });
  }
}

/** Best-effort access/export audit (00016 contract_review_audit). Never throws into the request path. */
export async function recordAudit(
  supabase: SupabaseClient,
  action: "generate" | "view" | "export" | "download" | "delete",
  reviewId?: string | null,
  documentId?: string | null
): Promise<void> {
  try {
    // supabase-js RETURNS the PostgREST error rather than throwing it, so discarding the result made this
    // write completely silent: §8's whole generate/view/export/download/delete trail could be failing on a
    // live DB and the logs would say nothing. An audit trail you advertise but never write is worse than
    // none — so a genuine failure is loud (log.error is alertable + forwarded to ERROR_WEBHOOK_URL), while
    // a not-yet-migrated DB stays quiet. Still never throws: an audit write must not fail a user's request.
    const { error } = await supabase.rpc("record_contract_review_audit", {
      p_action: action,
      p_review_id: reviewId ?? null,
      p_document_id: documentId ?? null,
    });
    if (error) {
      const preMigration = error.code === "42883" || error.code === "42P01" || error.code === "PGRST202";
      if (preMigration) log.warn("record_audit_unavailable_pre_migration", { action, code: error.code });
      else log.error("record_audit_failed_trail_missing", { action, code: error.code, msg: error.message });
    }
  } catch (e) {
    log.warn("record_audit_failed", { action, err: e instanceof Error ? e.message : String(e) });
  }
}

/** Feature-tagged audit (00018 generalized the §8 table with a `feature` column). Use this for any AI
 *  feature other than contract review — the rows are otherwise indistinguishable in the audit view.
 *  Best-effort, like recordAudit: an audit write must never fail a user's request. */
export async function recordFeatureAudit(
  supabase: SupabaseClient,
  feature: string,
  action: string,
  entityId?: string | null,
  documentId?: string | null
): Promise<void> {
  try {
    const { error } = await supabase.rpc("record_ai_audit", {
      p_feature: feature,
      p_action: action,
      p_entity_id: entityId ?? null,
      p_document_id: documentId ?? null,
    });
    if (error) {
      const preMigration =
        error.code === "42883" || error.code === "42P01" || error.code === "PGRST202";
      if (preMigration) {
        // 00018 is not applied yet. §8 used to write its trail through 00016's record_contract_review_audit,
        // which IS applied — so routing §8 through this function would otherwise SILENTLY stop recording the
        // audit trail §8 was specifically hardened to guarantee. Fall back to the old writer rather than
        // degrade a shipped compliance feature on a partially-migrated deploy.
        log.warn("audit_pre_migration_fallback", { feature, action, code: error.code });
        if (feature === "contract_review") {
          await recordAudit(
            supabase,
            action as "generate" | "view" | "export" | "download" | "delete",
            entityId,
            documentId
          );
        }
      } else {
        // An audit trail you advertise but never write is worse than none — make the failure loud.
        log.error("record_feature_audit_failed", { feature, action, code: error.code });
      }
    }
  } catch (e) {
    log.warn("record_feature_audit_threw", {
      feature,
      action,
      err: e instanceof Error ? e.message : String(e),
    });
  }
}
