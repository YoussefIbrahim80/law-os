// POST /api/ai/audit   body: { feature, action, entityId?, documentId? }
//
// Records a client-initiated access event that leaves no server round-trip of its own — reopening a stored
// result, or exporting one that is generated in the browser. §8's lesson, the hard way: an audit trail you
// advertise but never write is worse than none, and a client-side PDF export never touches the server, so
// nothing was recorded until the page started pinging an endpoint like this one.
//
// Feature-neutral replacement for §8's /api/ai/contract-review/audit (§9). The audited identity + tenant are
// derived server-side by the SECURITY DEFINER record_ai_audit RPC (never from the client), so this route only
// needs an authenticated session. It is best-effort and never blocks the user.

import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AI_COMPLIANCE_FEATURES, recordFeatureAudit } from "@/lib/ai/usage";

export const runtime = "nodejs";
export const maxDuration = 15;

/** Both allow-listed: a compliance ledger must not accept arbitrary strings from the browser. The feature
 *  allow-list is shared with /api/ai/consent (AI_COMPLIANCE_FEATURES) so the two cannot drift apart. */
const ALLOWED_ACTIONS = new Set(["view", "export"]);

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as
    | { feature?: unknown; action?: unknown; entityId?: unknown; documentId?: unknown }
    | null;

  const feature =
    typeof body?.feature === "string" && AI_COMPLIANCE_FEATURES.has(body.feature) ? body.feature : null;
  const action =
    typeof body?.action === "string" && ALLOWED_ACTIONS.has(body.action) ? body.action : null;
  const entityId = typeof body?.entityId === "string" && body.entityId ? body.entityId : null;
  const documentId = typeof body?.documentId === "string" && body.documentId ? body.documentId : null;

  if (!feature || !action) {
    return Response.json({ error: "Invalid audit event.", code: "bad_action" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  await recordFeatureAudit(supabase, feature, action, entityId, documentId);
  return Response.json({ ok: true });
}
