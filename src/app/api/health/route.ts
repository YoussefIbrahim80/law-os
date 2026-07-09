// GET /api/health — readiness probe for the host + post-deploy smoke test.
//
// Reports the PRESENCE (never the value) of the config the app needs and a cheap DB ping, so a missing
// secret or unreachable database is caught on deploy rather than by a user hitting a 500. Returns 200
// only when every CRITICAL check passes; the embed-worker secret is optional (its absence disables the
// durable corpus warmer but not the app).

import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";

export async function GET() {
  const checks: Record<string, boolean> = {
    openai_key: !!process.env.OPENAI_API_KEY,
    supabase_url: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
    supabase_anon: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    supabase_secret: !!(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY),
    embed_worker_secret: !!process.env.EMBED_CORPUS_SECRET, // optional
    db: false,
  };
  try {
    const service = createServiceClient();
    const { error } = await service.from("tenants").select("id", { head: true, count: "exact" }).limit(1);
    checks.db = !error;
  } catch {
    checks.db = false;
  }
  const critical = ["openai_key", "supabase_url", "supabase_anon", "supabase_secret", "db"] as const;
  const ok = critical.every((k) => checks[k]);
  return Response.json({ ok, checks }, { status: ok ? 200 : 503 });
}
