// GET /api/ai/contract-review/usage — the caller firm's AI token usage today vs the daily cap.
//
// Surfaces remaining budget so a firm managing spend isn't flying blind until a 429. RLS-scoped: the
// SECURITY DEFINER ai_tokens_used_today() derives the tenant from the session.

import { createClient } from "@/lib/supabase/server";
import { DAILY_TOKEN_CAP } from "@/lib/ai/usage";

export const runtime = "nodejs";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }
  const { data } = await supabase.rpc("ai_tokens_used_today");
  const used = typeof data === "string" ? Number(data) : typeof data === "number" ? data : 0;
  const cap = DAILY_TOKEN_CAP > 0 ? DAILY_TOKEN_CAP : null;
  return Response.json({
    usedTokens: used,
    capTokens: cap,
    remainingTokens: cap ? Math.max(0, cap - used) : null,
  });
}
