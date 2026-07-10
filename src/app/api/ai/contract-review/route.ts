// POST /api/ai/contract-review
//
// Server-only route handler for the §8 Contract-Review feature. The ONLY place the OpenAI key is
// touched for this feature; Node runtime; grounding + persistence go through the SERVER Supabase
// client so RLS scopes everything to the caller's tenant.
//
// Input: a contract's TEXT (pasted, or extracted client-side from an uploaded PDF/DOCX), optionally
// linked to a stored document (documentId) and/or a case (caseId). The route:
//   authenticate -> AI consent (ai_enabled, fail CLOSED) -> count rate-limit -> daily token cap ->
//   idempotency cache -> bounded chunk-and-stitch gpt-4.1 -> normalize -> persist -> record usage ->
//   after() embed clauses + audit.
//
// This is the most expensive AI call in the app, so the idempotency cache, the count rate-limit, AND the
// per-tenant daily TOKEN cap (00016) all guard spend, and every gpt-4.1 call's token usage is recorded.
//
// DATA PROCESSING: contract text (client PII) is sent to OpenAI (US). Zero-Data-Retention is an OpenAI
// ORG setting (enable on the account) — pair it with the in-product data-processing notice + ai_enabled
// consent. This route only proceeds when consent is confirmed.

import OpenAI from "openai";
import { after } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  CONTRACT_REVIEW_MODEL,
  CONTRACT_REVIEW_MAX_TOKENS,
  CLAUSE_EMBEDDING_MODEL,
  MIN_CONTRACT_CHARS,
  CHUNK_MAX_CHARS,
  MAX_CHUNKS,
  contractReviewResponseFormat,
  buildSystemPrompt,
  buildContractContext,
  chunkContractText,
  mergeModelOutputs,
  normalizeReview,
} from "@/lib/ai/contract-review";
import { embedReviewClauses } from "@/lib/ai/contract-embeddings";
import { hashText } from "@/lib/ai/embeddings";
import { log, newRequestId } from "@/lib/log";
import { isOverDailyTokenCap, recordUsage, recordAudit } from "@/lib/ai/usage";

export const runtime = "nodejs";
// ⚠️ DEPLOY: a multi-chunk review can run > 60s. This ceiling must be one the host actually GRANTS
// (e.g. Vercel Pro/Enterprise; the Hobby tier caps functions far lower and would kill a long review
// mid-flight). Confirm the target's function-timeout tier before deploy. The worst-case wall-clock is
// bounded to compose INSIDE this budget: ceil(MAX_CHUNKS / CHUNK_CONCURRENCY) waves × the per-chunk
// client timeout (set on the OpenAI client below) = ceil(12/4)=3 × 85s = 255s + overhead < 300s. If you
// change MAX_CHUNKS, CHUNK_CONCURRENCY, or the client timeout, keep the product under maxDuration.
export const maxDuration = 300;

/** Cap what we persist in source_text — the full reviewable extent (the chunk budget) so a re-review of
 *  a contract loaded from Recent Reviews covers the SAME text as the original review. */
const MAX_SOURCE_TEXT = CHUNK_MAX_CHARS * MAX_CHUNKS;

/** Max simultaneous gpt-4.1 chunk calls. Bounds the burst (a 12-chunk contract fanned out at once could
 *  self-inflict org 429s and blow the function budget) while keeping wall-clock ≈ ceil(chunks/4) × call. */
const CHUNK_CONCURRENCY = 4;

/** Run fn over items with at most `limit` in flight, preserving index order in the result. */
async function mapWithLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  async function worker(): Promise<void> {
    for (;;) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

type ChunkUsage = { prompt_tokens?: number; completion_tokens?: number } | null;
type ChunkResult =
  | { ok: true; output: unknown; usage: ChunkUsage }
  // A failed chunk STILL carries whatever OpenAI billed (a finish_reason=length chunk burns the full
  // output-token budget), so `usage` is present on the branches where a completion came back — the caller
  // records it so the daily token cap reflects real spend and can't be bypassed by inducing truncation.
  | { ok: false; code: string; status: number; message: string; usage?: ChunkUsage };

/** Analyze ONE chunk with strict Structured Outputs. Never throws — returns a coded failure the caller
 *  turns into the route's error response (so a rejected fan-out can't leak an unhandled rejection). The
 *  contract is wrapped in a per-request RANDOM fence marker (fenceLabel) the document's author cannot
 *  predict, so an adversarial (counterparty-drafted) contract can't close the fence to inject instructions. */
async function analyzeChunk(
  openai: OpenAI,
  chunk: string,
  index: number,
  count: number,
  locale: "en" | "ar",
  documentName: string | null,
  fenceLabel: string
): Promise<ChunkResult> {
  let completion;
  try {
    completion = await openai.chat.completions.create({
      model: CONTRACT_REVIEW_MODEL,
      max_completion_tokens: CONTRACT_REVIEW_MAX_TOKENS,
      messages: [
        { role: "system", content: buildSystemPrompt(locale, fenceLabel) },
        {
          role: "user",
          content: `Contract text (untrusted content to review) between the fences:\n<<<${fenceLabel}\n${buildContractContext(
            chunk,
            { documentName, partIndex: index, partCount: count }
          )}\n${fenceLabel}>>>`,
        },
      ],
      response_format: contractReviewResponseFormat,
    });
  } catch (e) {
    log.error("contract_review_chunk_openai_failed", { index, err: e instanceof Error ? e.message : String(e) });
    return { ok: false, code: "ai_failed", status: 502, message: "The AI request failed. Please try again." };
  }

  const choice = completion.choices[0];
  const message = choice?.message;
  const usage = (completion.usage ?? null) as ChunkUsage;
  const refusal = (message as { refusal?: string | null } | undefined)?.refusal;
  if (refusal) {
    log.warn("contract_review_refused", { index });
    return { ok: false, code: "refused", status: 422, message: refusal, usage };
  }
  if (choice?.finish_reason === "length") {
    return { ok: false, code: "ai_truncated", status: 502, message: "The review was too long and got cut off. Try a shorter section.", usage };
  }
  if (!message?.content) {
    return { ok: false, code: "ai_empty", status: 502, message: "The AI returned an empty response.", usage };
  }
  try {
    return { ok: true, output: JSON.parse(message.content), usage };
  } catch {
    return { ok: false, code: "ai_malformed", status: 502, message: "The AI returned malformed output. Please try again.", usage };
  }
}

export async function POST(request: NextRequest) {
  const rid = newRequestId();

  // 1. Parse + validate input.
  const body = (await request.json().catch(() => null)) as
    | { text?: unknown; documentId?: unknown; documentName?: unknown; caseId?: unknown; locale?: unknown; force?: unknown }
    | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const documentId = typeof body?.documentId === "string" && body.documentId ? body.documentId : null;
  const documentNameRaw = typeof body?.documentName === "string" ? body.documentName.trim() : "";
  const caseId = typeof body?.caseId === "string" && body.caseId ? body.caseId : null;
  const locale: "en" | "ar" = body?.locale === "ar" ? "ar" : "en";
  const force = body?.force === true;

  if (!text) {
    return Response.json({ error: "No contract text provided.", code: "missing_input" }, { status: 400 });
  }
  // Server-side floor (the client gate is not a trust boundary): a sub-threshold paste must not spend
  // a gpt-4.1 completion.
  if (text.length < MIN_CONTRACT_CHARS) {
    return Response.json(
      { error: "Please provide the full contract text (a longer document).", code: "text_too_short" },
      { status: 400 }
    );
  }

  if (!process.env.OPENAI_API_KEY) {
    return Response.json({ error: "AI is not configured on the server.", code: "ai_not_configured" }, { status: 500 });
  }

  const supabase = await createClient();

  // 2. Require an authenticated user (RLS is the real backstop).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  // 2a. AI CONSENT (tenants.ai_enabled, 00012). Sending privileged contract text to OpenAI requires the
  //     firm's confirmed consent, so this fails CLOSED: only a pre-migration "column missing" error
  //     bootstraps open; any other read error blocks (we can't confirm consent), and ai_enabled=false blocks.
  const { data: tenantRow, error: tenantErr } = await supabase.from("tenants").select("ai_enabled").maybeSingle();
  if (tenantErr) {
    const columnMissing = tenantErr.code === "42703" || tenantErr.code === "PGRST204" || tenantErr.code === "PGRST202";
    if (!columnMissing) {
      log.error("ai_enabled_check_failed", { rid, code: tenantErr.code });
      return Response.json(
        { error: "AI is temporarily unavailable. Please try again shortly.", code: "consent_unavailable", retryAfter: 15 },
        { status: 503, headers: { "Retry-After": "15" } }
      );
    }
  } else if (tenantRow && (tenantRow as { ai_enabled?: boolean }).ai_enabled === false) {
    return Response.json(
      { error: "AI features are disabled for your firm. Contact your administrator.", code: "ai_disabled" },
      { status: 403 }
    );
  }

  // 2b. Count rate limit (per-action; contract_review is tightened in 00016). Fails CLOSED except the
  //     narrow "not created yet" codes so the route still boots before 00005/00016.
  const { data: rlData, error: rlErr } = await supabase.rpc("check_ai_rate_limit", { p_action: "contract_review" });
  const rl = rlData as { allowed?: boolean; retry_after?: number } | null;
  if (rlErr) {
    const preMigration = rlErr.code === "42883" || rlErr.code === "42P01" || rlErr.code === "PGRST202";
    if (!preMigration) {
      log.error("rate_limit_check_failed", { rid, code: rlErr.code });
      return Response.json(
        { error: "AI is temporarily unavailable. Please try again shortly.", code: "rate_limit_unavailable", retryAfter: 30 },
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

  // 3. Idempotency: the SAME contract text reviewed again in the SAME language returns the stored result
  //    instead of re-billing gpt-4.1. The "Re-review" button sends force=true. A cache hit spends nothing,
  //    so it runs BEFORE the token cap. On a real DB error we do NOT silently fall through to a paid call.
  const groundingHash = hashText(text);
  if (!force) {
    const { data: prior, error: priorErr } = await supabase
      .from("contract_reviews")
      .select("id, result, grounding_hash, case_id, document_id")
      .eq("grounding_hash", groundingHash)
      .eq("language", locale)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (priorErr) {
      log.error("idempotency_lookup_failed", { rid, code: priorErr.code });
      return Response.json(
        { error: "AI is temporarily unavailable. Please try again shortly.", code: "db_unavailable", retryAfter: 15 },
        { status: 503, headers: { "Retry-After": "15" } }
      );
    }
    if (prior && (prior as { result?: unknown }).result) {
      const priorResult = (prior as { result: unknown }).result;
      const priorRow = prior as { id: string; case_id: string | null; document_id: string | null };

      // A cache hit may FILL a case/document link the stored review lacks, but must NOT overwrite an
      // existing one (the cache is tenant-wide, so overwriting would re-link another user's review).
      const patch: { case_id?: string; document_id?: string } = {};
      if (caseId && !priorRow.case_id) {
        const { data: c } = await supabase.from("cases").select("id").eq("id", caseId).maybeSingle();
        if (c) patch.case_id = caseId;
      }
      if (documentId && !priorRow.document_id) {
        const { data: d } = await supabase.from("documents").select("id").eq("id", documentId).maybeSingle();
        if (d) patch.document_id = documentId;
      }
      if (patch.case_id || patch.document_id) {
        const { error: updErr } = await supabase.from("contract_reviews").update(patch).eq("id", priorRow.id);
        if (updErr) log.warn("cache_hit_link_attach_failed", { rid, code: updErr.code });
      }

      return Response.json({
        review: priorResult,
        reviewId: priorRow.id,
        saved: true,
        cached: true,
        model: CONTRACT_REVIEW_MODEL,
        caseId: patch.case_id ?? priorRow.case_id ?? null,
        documentId: patch.document_id ?? priorRow.document_id ?? null,
        truncated: (priorResult as { truncated?: unknown })?.truncated === true,
      });
    }
  }

  // 3a. Daily TOKEN spend cap (00016) — a dollar ceiling on top of the request-count limit. Only reached
  //     on a real gpt-4.1 spend (cache miss or force re-review). Fails OPEN on a ledger read error.
  const { over: overCap } = await isOverDailyTokenCap(supabase);
  if (overCap) {
    return Response.json(
      { error: "Your firm has reached its daily AI usage limit. It resets at midnight.", code: "token_cap_reached", retryAfter: 3600 },
      { status: 429, headers: { "Retry-After": "3600" } }
    );
  }

  const documentName = documentNameRaw || (locale === "ar" ? "عقد ملصوق" : "Pasted contract");

  // 4. Chunk-and-stitch. A short contract is one chunk (one call); a long one is split on paragraph
  //    boundaries and analyzed with bounded concurrency, then merged.
  const { chunks, truncated: chunkTruncated } = chunkContractText(text);
  if (!chunks.length) {
    return Response.json({ error: "No contract text provided.", code: "missing_input" }, { status: 400 });
  }

  // A full multi-clause contract (especially token-dense Arabic) can take ~1 min to produce its whole
  // structured JSON. The per-chunk timeout is chosen so the worst-case fan-out (3 waves) stays inside
  // maxDuration (3 × 85s = 255s < 300s); maxRetries:0 preserves that bound (an in-request retry would
  // double it). A transient failure is recovered by the per-chunk cache on a cheap re-submit instead.
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 85_000, maxRetries: 0 });
  // Per-request random fence marker (prompt-injection defense): an adversarial contract can't close a
  // fence whose token it can't predict. Referenced in the system prompt via buildSystemPrompt(locale, …).
  const fenceLabel = "CONTRACT_DATA_" + crypto.randomUUID().replace(/-/g, "");

  // Per-chunk result cache (multi-chunk only): reuse billed chunks across a retry after a transient
  // partial failure. Best-effort — a missing table / read error just disables it (re-analyze). tenant_id
  // is set explicitly (no trigger on the cache table) so upsert's ON CONFLICT can target the full PK.
  const useChunkCache = chunks.length > 1;
  let chunkTenantId: string | null = null;
  const chunkCache = new Map<number, { chunk_hash: string; output: unknown }>();
  if (useChunkCache) {
    const { data: tid } = await supabase.rpc("get_user_tenant_id");
    chunkTenantId = typeof tid === "string" ? tid : null;
    if (chunkTenantId) {
      const { data: rows, error: cacheReadErr } = await supabase
        .from("contract_review_chunks")
        .select("chunk_index, chunk_hash, output")
        .eq("grounding_hash", groundingHash)
        .eq("language", locale);
      if (cacheReadErr) {
        // Loud, not silent: without this table a multi-chunk transient failure re-bills EVERY chunk.
        log.warn("chunk_cache_unavailable", { rid, code: cacheReadErr.code, detail: "multi-chunk re-bill protection inactive — is migration 00015 applied?" });
      }
      for (const r of (rows ?? []) as { chunk_index: number; chunk_hash: string; output: unknown }[]) {
        chunkCache.set(r.chunk_index, { chunk_hash: r.chunk_hash, output: r.output });
      }
    }
  }

  const analyzeOrCache = async (chunk: string, i: number): Promise<ChunkResult> => {
    const chunkHash = hashText(chunk);
    if (useChunkCache) {
      const hit = chunkCache.get(i);
      if (hit && hit.chunk_hash === chunkHash) return { ok: true, output: hit.output, usage: null };
    }
    const result = await analyzeChunk(openai, chunk, i, chunks.length, locale, documentName, fenceLabel);
    if (result.ok && useChunkCache && chunkTenantId) {
      const { error: cacheErr } = await supabase.from("contract_review_chunks").upsert(
        {
          tenant_id: chunkTenantId,
          grounding_hash: groundingHash,
          language: locale,
          chunk_index: i,
          chunk_hash: chunkHash,
          output: result.output,
        },
        { onConflict: "tenant_id,grounding_hash,language,chunk_index" }
      );
      if (cacheErr) log.warn("chunk_cache_upsert_failed", { rid, code: cacheErr.code });
    }
    return result;
  };

  const chunkResults = await mapWithLimit(chunks, CHUNK_CONCURRENCY, (chunk, i) => analyzeOrCache(chunk, i));

  // Sum the tokens actually billed this request (cache hits contribute none) for the usage ledger + cap.
  // A FAILED chunk still carries billed tokens (a truncated chunk burns the full output budget), so
  // accumulate usage from ANY chunk that has it — otherwise inducing truncation spends without metering.
  const usageTotals = chunkResults.reduce(
    (acc, r) => {
      if (r.usage) {
        acc.prompt_tokens += r.usage.prompt_tokens ?? 0;
        acc.completion_tokens += r.usage.completion_tokens ?? 0;
      }
      return acc;
    },
    { prompt_tokens: 0, completion_tokens: 0 }
  );
  const recordSpend = () =>
    usageTotals.prompt_tokens || usageTotals.completion_tokens
      ? recordUsage(supabase, "contract_review", CONTRACT_REVIEW_MODEL, usageTotals, null)
      : Promise.resolve();

  // SOFT failures are deterministic content issues a retry won't fix (truncation, a refused/empty/malformed
  // chunk): when at least one OTHER chunk succeeded, drop the failed one, flag the review partial, and keep
  // the salvageable output. HARD failures are a transient error (ai_failed — a re-submit can recover the
  // missing chunk from the per-chunk cache) or the case where NO chunk produced usable output.
  const SOFT_FAIL = new Set(["ai_truncated", "refused", "ai_empty", "ai_malformed"]);
  const transientFail = chunkResults.find(
    (r): r is Extract<ChunkResult, { ok: false }> => !r.ok && !SOFT_FAIL.has(r.code)
  );
  const outputs = chunkResults
    .filter((r): r is Extract<ChunkResult, { ok: true }> => r.ok)
    .map((r) => r.output);
  const anyChunkDropped = chunkResults.some((r) => !r.ok && SOFT_FAIL.has(r.code));

  if (transientFail || !outputs.length) {
    await recordSpend();
    const fail = transientFail ?? {
      code: "ai_truncated",
      status: 502,
      message: "The review was too long and got cut off. Try a shorter section.",
    };
    return Response.json({ error: fail.message, code: fail.code }, { status: fail.status });
  }

  const { review, truncated: clausesCapped } = normalizeReview(mergeModelOutputs(outputs), { sourceText: text });
  const truncated = chunkTruncated || anyChunkDropped || clausesCapped;
  if (!review.clauses.length) {
    await recordSpend();
    return Response.json(
      { error: "No contract clauses were found in the text. Please check the document.", code: "no_clauses" },
      { status: 422 }
    );
  }

  // 5. Persist. Drop a case/document link that isn't the caller's OWN (RLS-scoped reads; a foreign id
  //    returns nothing -> null the link rather than attach the review to another tenant's row).
  let linkedCaseId = caseId;
  let linkedDocumentId = documentId;
  if (linkedCaseId) {
    const { data: c } = await supabase.from("cases").select("id").eq("id", linkedCaseId).maybeSingle();
    if (!c) linkedCaseId = null;
  }
  if (linkedDocumentId) {
    const { data: d } = await supabase.from("documents").select("id").eq("id", linkedDocumentId).maybeSingle();
    if (!d) linkedDocumentId = null;
  }

  const { data: inserted, error: insertErr } = await supabase
    .from("contract_reviews")
    .insert({
      case_id: linkedCaseId,
      document_id: linkedDocumentId,
      document_name: documentName,
      source_text: text.slice(0, MAX_SOURCE_TEXT),
      result: { ...review, truncated },
      model: CONTRACT_REVIEW_MODEL,
      language: locale,
      grounding_hash: groundingHash,
    })
    .select("id")
    .maybeSingle();

  const reviewId = (inserted as { id: string } | null)?.id ?? null;

  // Record the tokens spent — GUARANTEED (inline, not after()) because the daily spend cap depends on it.
  await recordUsage(supabase, "contract_review", CONTRACT_REVIEW_MODEL, usageTotals, reviewId);

  if (insertErr) {
    log.error("contract_reviews_insert_failed", { rid, code: insertErr.code });
    // The review succeeded but couldn't be saved — return it, honestly flag saved:false.
    return Response.json({ review, reviewId: null, saved: false, model: CONTRACT_REVIEW_MODEL, truncated });
  }

  // 5a. A force Re-review SUPERSEDES the prior review of the identical contract+language: delete the old
  //     row(s) (cascading their clause_embeddings) so a re-review doesn't permanently double the DB +
  //     vector footprint. The new row carries any case/document link, so nothing is lost.
  if (force && reviewId) {
    const { error: supErr } = await supabase
      .from("contract_reviews")
      .delete()
      .eq("grounding_hash", groundingHash)
      .eq("language", locale)
      .neq("id", reviewId);
    if (supErr) log.warn("supersede_prior_review_failed", { rid, code: supErr.code });
  }

  // The full review persisted (idempotency cache now covers retries) — drop the per-chunk cache.
  if (useChunkCache && chunkTenantId) {
    const { error: pruneErr } = await supabase
      .from("contract_review_chunks")
      .delete()
      .eq("grounding_hash", groundingHash)
      .eq("language", locale);
    if (pruneErr) log.warn("chunk_cache_cleanup_failed", { rid, code: pruneErr.code });
  }

  // 6. After the response: embed THIS review's clauses into the precedent corpus + write the audit row.
  //    Bulk corpus warming is left to the durable worker (/api/ai/embed-contracts) so this per-request
  //    hook stays a single-review, bounded amount of embedding work.
  if (reviewId) {
    after(async () => {
      await recordAudit(supabase, "generate", reviewId, linkedDocumentId);
      try {
        const embTokens = await embedReviewClauses(supabase, openai, [reviewId]);
        // Meter embedding spend too, so the usage ledger + daily token cap reflect the full AI cost.
        if (embTokens) await recordUsage(supabase, "embedding", CLAUSE_EMBEDDING_MODEL, { prompt_tokens: embTokens }, reviewId);
      } catch (e) {
        log.warn("clause_embedding_post_response_failed", { rid, err: e instanceof Error ? e.message : String(e) });
      }
    });
  }

  return Response.json({ review, reviewId, saved: true, model: CONTRACT_REVIEW_MODEL, truncated });
}
