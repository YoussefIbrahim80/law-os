// POST|GET /api/ai/embed-corpus
//
// DURABLE corpus-embedding worker for the §7 "Similar Cases" feature. Trigger it on a schedule
// (Supabase Cron + pg_net, Vercel Cron, or any external scheduler) so the embedding corpus converges
// for EVERY tenant independently of user traffic. The classify route's after() backfill is only a
// best-effort accelerator (non-durable); this is the guaranteed path.
//
// It processes the OLDEST cases across ALL tenants that still lack a current-signature embedding, one
// batch per call — so a scheduler can call it repeatedly (on an INTERVAL, with backoff) to drain a
// large cold corpus. Do NOT tight-loop on `remaining`: during an OpenAI outage a batch makes no progress
// and `remaining` stays true (transient failures are intentionally NOT poisoned so they retry after
// recovery — see isPermanentEmbedError), so a tight loop would spin re-issuing failing calls until the
// outage clears. It reuses the SAME embed engine as the route (lib/ai/embeddings), so vectors are
// identical/comparable, and stamps each vector with its own case's tenant_id.
//
// AUTH: a shared secret (EMBED_CORPUS_SECRET), NOT user auth — this endpoint holds the SERVICE-ROLE
// key (bypasses RLS), so it must be unreachable by users. Send `Authorization: Bearer <secret>` or
// `?secret=<secret>`.
//
// ENV required: EMBED_CORPUS_SECRET, OPENAI_API_KEY, NEXT_PUBLIC_SUPABASE_URL, and SUPABASE_SECRET_KEY
// (the `sb_secret_...` key — NOT the publishable/anon key).

import OpenAI from "openai";
import type { NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { EMBEDDING_SIGNATURE } from "@/lib/ai/case-classification";
import { embedCases, MAX_EMBED_PER_REQUEST } from "@/lib/ai/embeddings";

export const runtime = "nodejs";
// A batch is several OpenAI round-trips; allow a longer ceiling than the interactive route. Tune to
// your hosting plan (Vercel Hobby caps at 60s; Pro allows up to 300s).
export const maxDuration = 300;

async function handle(request: NextRequest): Promise<Response> {
  const secret = process.env.EMBED_CORPUS_SECRET;
  if (!secret) {
    return Response.json({ error: "Worker not configured.", code: "not_configured" }, { status: 500 });
  }
  const url = new URL(request.url);
  const authHeader = request.headers.get("authorization") ?? "";
  const provided = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : (url.searchParams.get("secret") ?? "");
  if (!provided || provided !== secret) {
    return Response.json({ error: "Unauthorized.", code: "unauthorized" }, { status: 401 });
  }

  if (!process.env.OPENAI_API_KEY) {
    return Response.json({ error: "AI is not configured.", code: "ai_not_configured" }, { status: 500 });
  }

  let supabase;
  try {
    supabase = createServiceClient();
  } catch (e) {
    console.error("embed-corpus: service client init failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Service credentials missing.", code: "service_unconfigured" }, { status: 500 });
  }
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 60_000, maxRetries: 1 });

  // Oldest cases across ALL tenants still lacking a current-signature embedding (service_role-only RPC).
  const limit = clampInt(url.searchParams.get("limit"), MAX_EMBED_PER_REQUEST, 1, 500);
  const { data, error } = await supabase.rpc("select_unembedded_case_ids_global", {
    p_signature: EMBEDDING_SIGNATURE,
    p_limit: limit,
  });
  if (error) {
    console.error("embed-corpus: worklist failed:", error.message);
    return Response.json({ error: "Worklist query failed.", code: "worklist_failed" }, { status: 502 });
  }
  const ids = ((data ?? []) as { id: string }[]).map((r) => r.id);
  if (!ids.length) {
    return Response.json({ ok: true, embedded: 0, remaining: false });
  }

  try {
    // embedCases skips already-current cases + stamps each vector's tenant_id from its case, so this is
    // safe cross-tenant and idempotent (upsert on case_id); a concurrent route after()-backfill at most
    // double-embeds a case transiently, never mis-files it.
    await embedCases(supabase, openai, ids);
  } catch (e) {
    console.error("embed-corpus: embed failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Embedding failed.", code: "embed_failed", attempted: ids.length }, { status: 502 });
  }

  // remaining=true hints the batch was full, so the corpus may not be fully warm — a scheduler can
  // keep calling until embedded=0 / remaining=false.
  return Response.json({ ok: true, embedded: ids.length, remaining: ids.length >= limit });
}

// pg_net posts; Vercel Cron and most simple schedulers GET. Accept both.
export const POST = handle;
export const GET = handle;

function clampInt(v: string | null, dflt: number, min: number, max: number): number {
  const n = v == null ? dflt : Number.parseInt(v, 10);
  if (!Number.isFinite(n)) return dflt;
  return Math.max(min, Math.min(max, n));
}
