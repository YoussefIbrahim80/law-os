// POST /api/ai/contract-review/consent
//
// Persists a per-user acceptance of the AI data-processing notice ("contract text is sent to OpenAI (US)")
// so the firm can EVIDENCE the PDPL notice step, beyond the per-browser localStorage flag. Best-effort +
// defense-in-depth: the load-bearing consent boundary is still the fail-closed firm-level ai_enabled gate
// on the review route; this only adds a tamper-proof acceptance record (identity derived server-side by
// the SECURITY DEFINER record_ai_consent RPC). Degrades gracefully before 00017 is applied.

import { createClient } from "@/lib/supabase/server";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const maxDuration = 15;

const NOTICE_VERSION = "v1";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }
  const { error } = await supabase.rpc("record_ai_consent", {
    p_feature: "contract_review",
    p_notice_version: NOTICE_VERSION,
  });
  if (error) {
    const preMigration = error.code === "42883" || error.code === "42P01" || error.code === "PGRST202";
    if (!preMigration) log.warn("record_consent_failed", { code: error.code });
  }
  return Response.json({ ok: true });
}
