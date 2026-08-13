// POST|GET /api/ai/embed-contracts
//
// DURABLE clause-embedding worker for the §8 "Similar Precedent Clauses" feature. Trigger it on a
// schedule (Supabase Cron + pg_net, Vercel Cron, or any external scheduler) so the clause corpus
// converges for EVERY tenant independently of user traffic. The review route's after() backfill is
// only a best-effort accelerator (non-durable); this is the guaranteed path.
//
// It processes the OLDEST reviews across ALL tenants whose clauses aren't fully embedded at the
// current signature, one batch per call — so a scheduler can call it repeatedly (on an INTERVAL, with
// backoff) to drain a cold corpus. Do NOT tight-loop on `remaining`: during an OpenAI outage a batch
// makes no progress and `remaining` stays true (transient failures are intentionally NOT poisoned so
// they retry after recovery — see isPermanentEmbedError), so a tight loop would spin re-issuing failing
// calls until the outage clears. Same embed engine as the route, so vectors are comparable, and each
// clause vector is stamped with its own review's tenant_id.
//
// AUTH: a shared secret (EMBED_CORPUS_SECRET), NOT user auth — this endpoint holds the SERVICE-ROLE
// key (bypasses RLS) and must be unreachable by users. Send `Authorization: Bearer <secret>`; the
// header is the ONLY accepted form (a `?secret=` query fallback was removed — a secret in a URL leaks
// into access logs and browser history, CWE-598). Reuses the §7 secret so one cron credential covers
// both embed workers.
//
// ENV required: EMBED_CORPUS_SECRET, OPENAI_API_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY.

import OpenAI from "openai";
import type { NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { CLAUSE_EMBEDDING_SIGNATURE } from "@/lib/ai/contract-review";
import { embedReviewClauses, MAX_EMBED_REVIEWS } from "@/lib/ai/contract-embeddings";

export const runtime = "nodejs";
// A batch is several OpenAI round-trips; allow a longer ceiling than the interactive route.
export const maxDuration = 300;

async function handle(request: NextRequest): Promise<Response> {
  const secret = process.env.EMBED_CORPUS_SECRET;
  if (!secret) {
    return Response.json({ error: "Worker not configured.", code: "not_configured" }, { status: 500 });
  }
  const url = new URL(request.url);
  // Bearer header ONLY. A `?secret=` query fallback used to be accepted here, but a secret in a URL
  // leaks into hosting/proxy access logs and browser history (CWE-598), and nothing used it —
  // supabase/scheduled/crons.sql authenticates both jobs with `Authorization: Bearer`.
  const authHeader = request.headers.get("authorization") ?? "";
  const provided = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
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
    console.error("embed-contracts: service client init failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Service credentials missing.", code: "service_unconfigured" }, { status: 500 });
  }
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 60_000, maxRetries: 1 });

  const limit = clampInt(url.searchParams.get("limit"), MAX_EMBED_REVIEWS, 1, 200);
  const { data, error } = await supabase.rpc("select_unembedded_reviews_global", {
    p_signature: CLAUSE_EMBEDDING_SIGNATURE,
    p_limit: limit,
  });
  if (error) {
    console.error("embed-contracts: worklist failed:", error.message);
    return Response.json({ error: "Worklist query failed.", code: "worklist_failed" }, { status: 502 });
  }
  const ids = ((data ?? []) as { id: string }[]).map((r) => r.id);
  if (!ids.length) {
    return Response.json({ ok: true, embedded: 0, remaining: false });
  }

  try {
    await embedReviewClauses(supabase, openai, ids);
  } catch (e) {
    console.error("embed-contracts: embed failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Embedding failed.", code: "embed_failed", attempted: ids.length }, { status: 502 });
  }

  return Response.json({ ok: true, embedded: ids.length, remaining: ids.length >= limit });
}

export const POST = handle;
export const GET = handle;

function clampInt(v: string | null, dflt: number, min: number, max: number): number {
  const n = v == null ? dflt : Number.parseInt(v, 10);
  if (!Number.isFinite(n)) return dflt;
  return Math.max(min, Math.min(max, n));
}
