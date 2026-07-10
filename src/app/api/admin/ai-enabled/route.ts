// POST /api/admin/ai-enabled  { enabled: boolean }
//
// Firm-admin control for the tenants.ai_enabled AI kill switch, so disabling AI for a firm no longer
// requires a raw SQL UPDATE. Only a profile with role='admin' may flip it; the write uses the
// service-role client (tenants has no UPDATE RLS policy) AFTER confirming the caller is an admin of the
// tenant it resolves, and the change is audited.

import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { log, newRequestId } from "@/lib/log";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const rid = newRequestId();
  const body = (await request.json().catch(() => null)) as { enabled?: unknown } | null;
  const enabled = body?.enabled === true;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if ((profile as { role?: string } | null)?.role !== "admin") {
    return Response.json({ error: "Admins only.", code: "forbidden" }, { status: 403 });
  }
  const { data: tenantId } = await supabase.rpc("get_user_tenant_id");
  if (typeof tenantId !== "string" || !tenantId) {
    return Response.json({ error: "Could not resolve your firm.", code: "no_tenant" }, { status: 500 });
  }

  try {
    const service = createServiceClient();
    const { error } = await service.from("tenants").update({ ai_enabled: enabled }).eq("id", tenantId);
    if (error) {
      log.error("admin_ai_enabled_update_failed", { rid, code: error.code });
      return Response.json({ error: "Could not update the setting.", code: "update_failed" }, { status: 502 });
    }
  } catch (e) {
    log.error("admin_ai_enabled_service_failed", { rid, err: e instanceof Error ? e.message : String(e) });
    return Response.json({ error: "Could not update the setting.", code: "service_error" }, { status: 500 });
  }

  try {
    await supabase.rpc("record_contract_review_audit", { p_action: enabled ? "ai_enabled_on" : "ai_enabled_off" });
  } catch {
    /* audit is best-effort */
  }

  return Response.json({ ok: true, enabled });
}
