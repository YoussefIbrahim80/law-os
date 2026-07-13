// POST /api/ai/consent   body: { feature: string }
//
// Persists a per-user acceptance of the AI data-processing notice ("your text is sent to OpenAI (US)") so
// the firm can EVIDENCE the PDPL notice step, beyond the per-browser localStorage flag.
//
// Feature-neutral replacement for §8's /api/ai/contract-review/consent (§9): the SECURITY DEFINER
// record_ai_consent RPC already took a p_feature argument, so only the route was contract-shaped. The
// audited identity + tenant are derived server-side and can never be forged by the caller.
//
// Defense-in-depth: the load-bearing consent boundary is the fail-closed, firm-level tenants.ai_enabled gate
// on each AI route; this only adds a tamper-proof acceptance record. Degrades quietly before 00017 is applied
// (200), but a failure on a MIGRATED DB is reported as 502 `consent_failed` — the caller must not persist its
// "already acknowledged" flag for a record that does not exist, or the UX gate and the compliance record
// diverge permanently on that browser.

import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AI_COMPLIANCE_FEATURES } from "@/lib/ai/usage";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const maxDuration = 15;

// Per-feature notice version — bump a feature's entry when its consent NOTICE TEXT changes, so each acceptance
// record reflects WHICH wording the user accepted. email_to_case -> v2 restores the cross-border "(US)" +
// third-party-AI disclosure the v1 wording had dropped (see emailToCase.consentNotice). §8 is unchanged.
const NOTICE_VERSION: Record<string, string> = { contract_review: "v1", email_to_case: "v2" };

// Allow-list rather than free text: `feature` lands in a compliance record, so a typo (or an injected value)
// must not silently create a phantom feature that nobody audits. AI_COMPLIANCE_FEATURES is shared with
// /api/ai/audit (see usage.ts) so the consent surface and the audit surface cannot drift apart.

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { feature?: unknown } | null;
  const feature =
    typeof body?.feature === "string" && AI_COMPLIANCE_FEATURES.has(body.feature) ? body.feature : null;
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
    p_notice_version: NOTICE_VERSION[feature] ?? "v1",
  });
  if (error) {
    const preMigration =
      error.code === "42883" || error.code === "42P01" || error.code === "PGRST202";
    if (preMigration) {
      // The record genuinely does not exist yet on this DB, and consent is not the security boundary (the
      // fail-closed tenants.ai_enabled gate is). Answer 200 so the client persists its UX flag and stops
      // re-nagging for something the schema cannot store.
      log.warn("record_consent_unavailable_pre_migration", { feature, code: error.code });
      return Response.json({ ok: true });
    }
    // On a MIGRATED DB this is a compliance failure, and answering ok:true made it invisible twice over: the
    // client wrote its localStorage flag, so the banner never returned, the POST was never retried, and the
    // firm was left with an "accepted" user and no acceptance row to show an auditor. Fail loudly instead and
    // let ConsentGate keep the acknowledgement in-session only, so the next visit re-attempts the record.
    log.error("record_consent_failed", { feature, code: error.code, msg: error.message });
    return Response.json(
      { error: "Could not record consent.", code: "consent_failed" },
      { status: 502 }
    );
  }
  return Response.json({ ok: true });
}
