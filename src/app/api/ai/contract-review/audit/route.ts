// POST /api/ai/contract-review/audit
//
// Records a client-initiated access event on a contract review — 'export' (redline PDF generated in the
// browser) or 'view' (a stored review reopened). These leave no server round-trip of their own, so the
// page pings this endpoint to complete the access/export audit trail (00016 contract_review_audit) that
// the product documents. The audited identity + tenant are derived server-side by the SECURITY DEFINER
// record_contract_review_audit RPC (never from the client), so this route only needs an authenticated
// session; it is best-effort and never blocks the user.

import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { recordAudit } from "@/lib/ai/usage";

export const runtime = "nodejs";
export const maxDuration = 15;

const ALLOWED = new Set(["export", "view"]);

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as
    | { action?: unknown; reviewId?: unknown; documentId?: unknown }
    | null;
  const action = typeof body?.action === "string" && ALLOWED.has(body.action) ? (body.action as "export" | "view") : null;
  const reviewId = typeof body?.reviewId === "string" && body.reviewId ? body.reviewId : null;
  const documentId = typeof body?.documentId === "string" && body.documentId ? body.documentId : null;
  if (!action) {
    return Response.json({ error: "Invalid audit action.", code: "bad_action" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  await recordAudit(supabase, action, reviewId, documentId);
  return Response.json({ ok: true });
}
