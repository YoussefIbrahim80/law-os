// POST /api/ai/consent   body: { feature: string }
//
// Persists a per-user acceptance of the AI data-processing notice ("your text is sent to OpenAI (US)") so
// the firm can EVIDENCE the PDPL notice step, beyond the per-browser localStorage flag.
//
// Feature-neutral replacement for §8's /api/ai/contract-review/consent (§9): the SECURITY DEFINER
// record_ai_consent RPC already took a p_feature argument, so only the route was contract-shaped. The
// audited identity + tenant are derived server-side and can never be forged by the caller.
//
// Best-effort + defense-in-depth: the load-bearing consent boundary is the fail-closed, firm-level
// tenants.ai_enabled gate on each AI route; this only adds a tamper-proof acceptance record. Degrades
// quietly before 00017 is applied.

import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const maxDuration = 15;

const NOTICE_VERSION = "v1";

/** Allow-list rather than free text: `feature` lands in a compliance record, so a typo (or an injected
 *  value) must not silently create a phantom feature that nobody audits. */
const ALLOWED_FEATURES = new Set(["contract_review", "email_to_case"]);

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { feature?: unknown } | null;
  const feature =
    typeof body?.feature === "string" && ALLOWED_FEATURES.has(body.feature) ? body.feature : null;
  if (!feature) {
    return Response.json({ error: "Unknown feature.", code: "bad_feature" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  const { error } = await supabase.rpc("record_ai_consent", {
    p_feature: feature,
    p_notice_version: NOTICE_VERSION,
  });
  if (error) {
    const preMigration =
      error.code === "42883" || error.code === "42P01" || error.code === "PGRST202";
    if (!preMigration) log.warn("record_consent_failed", { feature, code: error.code });
  }
  return Response.json({ ok: true });
}
