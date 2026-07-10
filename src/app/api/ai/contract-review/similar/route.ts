// POST /api/ai/contract-review/similar
//
// "Similar Precedent Clauses" lookup for a single selected clause. It embeds the clause through the SAME
// representation the stored corpus uses (buildClauseEmbeddingText) so the query vector is comparable,
// then runs the exact tenant-scoped cosine-kNN RPC (grounding-aware: it excludes every review of the
// same contract, not just the current one).
//
// COST: the review's OWN clauses are already embedded after the review, so we look the query embedding up
// by content hash (embedding_hash) FIRST and reuse it — no OpenAI call, no rate-limit spend. Only a
// clause with no stored embedding (e.g. viewed in the brief window before the after() embed lands) falls
// back to a fresh, rate-limited OpenAI embedding.

import OpenAI from "openai";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  CLAUSE_EMBEDDING_MODEL,
  CLAUSE_EMBEDDING_SIGNATURE,
  SIMILAR_CLAUSE_MATCH_COUNT,
  SIMILAR_CLAUSE_MIN_SIMILARITY,
  buildClauseEmbeddingText,
} from "@/lib/ai/contract-review";
import { hashText } from "@/lib/ai/embeddings";
import { log, newRequestId } from "@/lib/log";
import { recordUsage } from "@/lib/ai/usage";

export const runtime = "nodejs";
export const maxDuration = 30;

/** A clause needs some substance before a similarity search is meaningful. */
const MIN_CLAUSE_CHARS = 20;

export async function POST(request: NextRequest) {
  const rid = newRequestId();
  const body = (await request.json().catch(() => null)) as
    | { text?: unknown; title?: unknown; reviewId?: unknown }
    | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const reviewId = typeof body?.reviewId === "string" && body.reviewId ? body.reviewId : null;

  const embedText = buildClauseEmbeddingText({ title, text });
  if (embedText.length < MIN_CLAUSE_CHARS) {
    return Response.json({ matches: [] });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  // Per-tenant AI opt-out (tenants.ai_enabled): honor the same firm-level kill switch as the review
  // route. Fails OPEN if the column doesn't exist yet (pre-00012).
  const { data: tenantRow, error: tenantErr } = await supabase.from("tenants").select("ai_enabled").maybeSingle();
  if (!tenantErr && tenantRow && (tenantRow as { ai_enabled?: boolean }).ai_enabled === false) {
    return Response.json({ error: "AI features are disabled for your firm.", code: "ai_disabled" }, { status: 403 });
  }

  // 1. Reuse the STORED embedding of this exact clause (content-addressed by embedding_hash at the
  //    current signature). RLS scopes the read to the caller's tenant. This is the common path (viewing
  //    your own review's clauses) and spends NOTHING — so browsing a many-clause review no longer burns
  //    the per-minute rate-limit budget.
  const embeddingHash = hashText(embedText);
  let pEmbedding: string | null = null;
  const { data: stored, error: storedErr } = await supabase
    .from("clause_embeddings")
    .select("embedding")
    .eq("embedding_hash", embeddingHash)
    .eq("model", CLAUSE_EMBEDDING_SIGNATURE)
    .not("embedding", "is", null)
    .limit(1)
    .maybeSingle();
  if (storedErr) log.warn("similar_stored_lookup_failed", { rid, code: storedErr.code });
  const rawStored = (stored as { embedding?: unknown } | null)?.embedding;
  if (typeof rawStored === "string" && rawStored.length > 0) pEmbedding = rawStored;
  else if (Array.isArray(rawStored)) pEmbedding = `[${(rawStored as number[]).join(",")}]`;

  // 2. Fallback: no stored embedding -> a fresh OpenAI embedding, which DOES spend, so gate it on the
  //    rate limit (fail CLOSED except pre-migration codes) and require the key.
  if (!pEmbedding) {
    if (!process.env.OPENAI_API_KEY) {
      return Response.json({ error: "AI is not configured on the server.", code: "ai_not_configured" }, { status: 500 });
    }
    const { data: rlData, error: rlErr } = await supabase.rpc("check_ai_rate_limit", { p_action: "contract_similar" });
    const rl = rlData as { allowed?: boolean; retry_after?: number } | null;
    if (rlErr) {
      const preMigration = rlErr.code === "42883" || rlErr.code === "42P01" || rlErr.code === "PGRST202";
      if (!preMigration) {
        log.error("similar_rate_limit_failed", { rid, code: rlErr.code });
        return Response.json(
          { error: "AI is temporarily unavailable.", code: "rate_limit_unavailable", retryAfter: 30 },
          { status: 503, headers: { "Retry-After": "30" } }
        );
      }
    } else if (rl && rl.allowed === false) {
      const retryAfter = typeof rl.retry_after === "number" ? rl.retry_after : 60;
      return Response.json(
        { error: "Rate limit exceeded. Please slow down.", code: "rate_limited", retryAfter },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 30_000, maxRetries: 1 });
    let queryVec: number[] | undefined;
    try {
      const emb = await openai.embeddings.create({ model: CLAUSE_EMBEDDING_MODEL, input: [embedText] });
      queryVec = emb.data?.[0]?.embedding;
      await recordUsage(supabase, "contract_similar", CLAUSE_EMBEDDING_MODEL, emb.usage as { prompt_tokens?: number } | null);
    } catch (e) {
      log.error("similar_embedding_failed", { rid, err: e instanceof Error ? e.message : String(e) });
      return Response.json({ error: "The similarity search failed.", code: "ai_failed" }, { status: 502 });
    }
    if (!queryVec) {
      return Response.json({ error: "The similarity search failed.", code: "ai_empty" }, { status: 502 });
    }
    pEmbedding = `[${queryVec.join(",")}]`;
  }

  const { data: sim, error: simErr } = await supabase.rpc("match_similar_clauses_by_embedding", {
    p_embedding: pEmbedding,
    p_match_count: SIMILAR_CLAUSE_MATCH_COUNT,
    p_min_similarity: SIMILAR_CLAUSE_MIN_SIMILARITY,
    p_model: CLAUSE_EMBEDDING_SIGNATURE,
    p_exclude_review: reviewId,
  });
  if (simErr) {
    log.error("similar_match_rpc_failed", { rid, code: simErr.code });
    return Response.json({ error: "The similarity search failed.", code: "match_failed" }, { status: 502 });
  }

  return Response.json({ matches: Array.isArray(sim) ? sim : [] });
}
