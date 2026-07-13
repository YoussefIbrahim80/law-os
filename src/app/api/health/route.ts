// GET /api/health — readiness probe for the host + post-deploy smoke test.
//
// Reports the PRESENCE (never the value) of the config the app needs, a cheap DB ping, AND whether the
// later migrations (§8: 00015 chunk cache, 00016 usage ledger + audit; §9: 00018 email extractions +
// generalized audit) are actually applied — so a partially-migrated deploy (where the daily token cap,
// usage ledger, re-bill protection, and audit trail are silently inactive) is VISIBLE instead of a false
// all-clear. Returns 200 only when every CRITICAL check passes; the feature migrations are surfaced
// (migrationsComplete) but do not fail the probe, since the routes degrade gracefully until they are applied.
//
// The detailed check map is disclosure-sensitive (config posture), so anonymous callers get ONLY { ok };
// the full body requires the x-health-secret header (= EMBED_CORPUS_SECRET). The DB/migration probe is
// cached briefly so a public endpoint can't be used to hammer the database.

import type { NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";

type Body = {
  ok: boolean;
  checks: Record<string, boolean>;
  migrations: Record<string, boolean>;
  migrationsComplete: boolean;
};

const CACHE_MS = 5000;
let cache: { at: number; body: Body } | null = null;

async function probe(): Promise<Body> {
  const checks: Record<string, boolean> = {
    openai_key: !!process.env.OPENAI_API_KEY,
    supabase_url: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
    supabase_anon: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    supabase_secret: !!(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY),
    embed_worker_secret: !!process.env.EMBED_CORPUS_SECRET, // optional
    db: false,
  };
  // Whether each later feature migration's objects exist (service-role bypasses RLS, so a head count on a
  // present table succeeds and a missing table errors — a reliable "is this migration applied?" signal).
  const migrations: Record<string, boolean> = {
    chunks_00015: false,
    usage_00016: false,
    audit_00016: false,
    email_00018: false,
  };
  try {
    const service = createServiceClient();
    const head = (table: string) => service.from(table).select("tenant_id", { head: true, count: "exact" }).limit(1);
    // 00018 is a COLUMN probe, not a table probe: ai_email_extractions has existed since 00002, so its
    // presence proves nothing. Selecting a column 00018 adds (grounding_hash) errors with 42703 until the
    // migration lands. The other half of 00018 — record_ai_audit() — can't be probed the same way, since
    // calling the RPC would write an audit row; the two ship in one migration, so the column stands in.
    const [db, chunks, usage, audit, email] = await Promise.all([
      service.from("tenants").select("id", { head: true, count: "exact" }).limit(1),
      head("contract_review_chunks"),
      head("ai_usage"),
      head("contract_review_audit"),
      service.from("ai_email_extractions").select("grounding_hash", { head: true, count: "exact" }).limit(1),
    ]);
    checks.db = !db.error;
    migrations.chunks_00015 = !chunks.error;
    migrations.usage_00016 = !usage.error;
    migrations.audit_00016 = !audit.error;
    migrations.email_00018 = !email.error;
  } catch {
    checks.db = false;
  }
  const critical = ["openai_key", "supabase_url", "supabase_anon", "supabase_secret", "db"] as const;
  const ok = critical.every((k) => checks[k]);
  const migrationsComplete = Object.values(migrations).every(Boolean);
  return { ok, checks, migrations, migrationsComplete };
}

export async function GET(request: NextRequest) {
  const now = Date.now();
  if (!cache || now - cache.at > CACHE_MS) cache = { at: now, body: await probe() };
  const body = cache.body;
  const status = body.ok ? 200 : 503;

  const secret = process.env.EMBED_CORPUS_SECRET;
  const authed = !!secret && request.headers.get("x-health-secret") === secret;
  // Anonymous callers get only liveness; the detailed posture (incl. migration state) needs the secret.
  return authed ? Response.json(body, { status }) : Response.json({ ok: body.ok }, { status });
}
