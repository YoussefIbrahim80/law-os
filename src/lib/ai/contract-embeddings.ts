// Shared clause-embedding engine for the §8 "Similar Precedent Clauses" feature.
//
// Mirrors the §7 case-embedding engine (lib/ai/embeddings.ts) — same guarantees, clause-flavoured:
//   - ONE representation (buildClauseEmbeddingText) for BOTH the stored corpus AND the on-demand query
//     clause, so cosine compares like with like;
//   - per-chunk persist so a later chunk's failure can't discard billed work;
//   - a null-vector POISON MARKER for an un-embeddable clause so the warmer stops re-billing it;
//   - content-hash skip so re-running is idempotent and cheap;
//   - tenant_id ALWAYS stamped explicitly from each review's own row, so the SERVICE-ROLE worker (no
//     auth.uid(), so the set_tenant_id trigger can't fire) still files every vector under the right
//     tenant, and the RLS route's WITH CHECK (tenant_id = get_user_tenant_id()) still passes.
//
// Corpus source: a review's clauses live in contract_reviews.result->'clauses' (JSONB). A review is
// IMMUTABLE (re-review = a new row), so there is no edit-staleness to chase — only a signature bump
// re-embeds. The upsert key is (review_id, clause_index).

import OpenAI from "openai";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CLAUSE_EMBEDDING_MODEL,
  CLAUSE_EMBEDDING_SIGNATURE,
  buildClauseEmbeddingText,
} from "@/lib/ai/contract-review";
import { hashText, isPermanentEmbedError } from "@/lib/ai/embeddings";

/** How many reviews one warmer pass drains (each may contribute several clauses). */
export const MAX_EMBED_REVIEWS = 25;
/** Cap the per-request embeddings payload so a note-heavy / Arabic batch can't exceed OpenAI's
 *  per-request token limit (which 400s the whole call). Chars are a cheap proxy for tokens. */
const EMBED_BATCH_MAX_CHARS = 120_000;
const EMBED_BATCH_MAX_ITEMS = 64;
/** How much clause text to persist for display in the "similar precedent" panel. */
const STORED_CLAUSE_TEXT_CHARS = 1200;

type ReviewRow = {
  id: string;
  tenant_id: string;
  document_id: string | null;
  language: string | null;
  result: unknown;
};

type ClauseInput = {
  review_id: string;
  tenant_id: string;
  document_id: string | null;
  language: string | null;
  clause_index: number;
  title: string;
  text: string;
};

type PendingClause = ClauseInput & { embedText: string; hash: string };

type ClauseEmbeddingRow = {
  review_id: string;
  tenant_id: string;
  document_id: string | null;
  clause_index: number;
  clause_title: string;
  clause_text: string;
  language: string | null;
  embedding: string | null;
  embedding_hash: string;
  model: string;
  updated_at: string;
};

/** Pull the clause list out of a persisted review's result JSONB, defensively. */
function extractClauses(result: unknown): { title: string; text: string }[] {
  const r = (result ?? {}) as Record<string, unknown>;
  const clauses = r.clauses;
  if (!Array.isArray(clauses)) return [];
  return clauses.map((c) => {
    const o = (c ?? {}) as Record<string, unknown>;
    return {
      title: typeof o.title === "string" ? o.title : "",
      text: typeof o.originalText === "string" ? o.originalText : "",
    };
  });
}

/** Embed one chunk of clauses and PERSIST immediately (so a later chunk's failure can't discard this
 *  chunk's billed work). On a batch failure — usually one token-dense input exceeding the per-input
 *  8191-token cap, which 400s the whole call and the SDK does NOT retry — fall back to per-input; an
 *  input that still fails gets a null-vector poison marker so the warmer stops re-billing it. */
async function embedAndPersistSlice(
  supabase: SupabaseClient,
  openai: OpenAI,
  slice: PendingClause[],
  now: string
): Promise<number> {
  if (!slice.length) return 0;
  const rows: ClauseEmbeddingRow[] = [];
  let tokens = 0;

  const rowFor = (p: PendingClause, embedding: string | null): ClauseEmbeddingRow => ({
    review_id: p.review_id,
    tenant_id: p.tenant_id,
    document_id: p.document_id,
    clause_index: p.clause_index,
    clause_title: p.title.slice(0, 300),
    clause_text: p.text.slice(0, STORED_CLAUSE_TEXT_CHARS),
    language: p.language,
    embedding,
    embedding_hash: p.hash,
    model: CLAUSE_EMBEDDING_SIGNATURE,
    updated_at: now,
  });

  try {
    const res = await openai.embeddings.create({ model: CLAUSE_EMBEDDING_MODEL, input: slice.map((p) => p.embedText) });
    tokens += res.usage?.total_tokens ?? 0;
    if (!Array.isArray(res.data) || res.data.length !== slice.length) {
      throw new Error(`embeddings: expected ${slice.length} vectors, got ${res.data?.length ?? 0}`);
    }
    // Map by response index (NOT array position) — the API doesn't guarantee input order.
    const vecByIndex = new Map<number, number[]>();
    for (const item of res.data) vecByIndex.set(item.index, item.embedding);
    for (let i = 0; i < slice.length; i += 1) {
      const embedding = vecByIndex.get(i);
      if (!embedding) throw new Error(`embeddings: missing vector for index ${i}`);
      rows.push(rowFor(slice[i], `[${embedding.join(",")}]`));
    }
  } catch (batchErr) {
    console.error("clause embeddings batch failed, retrying per-input:", batchErr instanceof Error ? batchErr.message : batchErr);
    for (const p of slice) {
      try {
        const one = await openai.embeddings.create({ model: CLAUSE_EMBEDDING_MODEL, input: [p.embedText] });
        tokens += one.usage?.total_tokens ?? 0;
        const embedding = one.data?.[0]?.embedding;
        if (!embedding) throw new Error("no vector returned");
        rows.push(rowFor(p, `[${embedding.join(",")}]`));
      } catch (inputErr) {
        if (isPermanentEmbedError(inputErr)) {
          console.error(
            `clause embedding poison ${p.review_id}#${p.clause_index} (permanent failure, marking so it isn't retried forever):`,
            inputErr instanceof Error ? inputErr.message : inputErr
          );
          rows.push(rowFor(p, null));
        } else {
          // Transient failure (429 / 5xx / timeout / network): push NO row so the worklist + hash
          // skip-map re-embed this clause on a later pass once OpenAI recovers, instead of poisoning it
          // (which would silence the clause from precedent search until a signature bump).
          console.error(
            `clause embedding transient failure ${p.review_id}#${p.clause_index} (leaving for retry):`,
            inputErr instanceof Error ? inputErr.message : inputErr
          );
        }
      }
    }
  }

  if (rows.length) {
    const { error } = await supabase.from("clause_embeddings").upsert(rows, { onConflict: "review_id,clause_index" });
    if (error) throw error;
  }
  return tokens;
}

/** Split an array into fixed-size chunks (keeps an in()-list GET URL under the 414 limit). */
function chunkArray<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/** Fetch the given reviews, chunking the id list so a large worker batch's in() query can't overflow
 *  the GET URL length. */
async function fetchReviewsByIds(supabase: SupabaseClient, reviewIds: string[]): Promise<ReviewRow[]> {
  const out: ReviewRow[] = [];
  for (const chunk of chunkArray(reviewIds, 100)) {
    const { data, error } = await supabase
      .from("contract_reviews")
      .select("id, tenant_id, document_id, language, result")
      .in("id", chunk);
    if (error) throw error;
    out.push(...((data ?? []) as ReviewRow[]));
  }
  return out;
}

/** Fetch existing clause-embedding metadata keyed by "review_id:clause_index". There is ONE row PER
 *  CLAUSE, so a batch of reviews can hold far more than PostgREST's default max-rows cap (1000). We
 *  PAGINATE with range() (and chunk the id list) so the skip-map is COMPLETE — a truncated map would
 *  defeat the content-hash skip and re-bill already-current clauses on every worker pass. */
async function fetchClauseMeta(
  supabase: SupabaseClient,
  reviewIds: string[]
): Promise<Map<string, { hash: string | null; model: string | null }>> {
  const map = new Map<string, { hash: string | null; model: string | null }>();
  const PAGE = 1000;
  for (const chunk of chunkArray(reviewIds, 40)) {
    let from = 0;
    for (;;) {
      const { data, error } = await supabase
        .from("clause_embeddings")
        .select("review_id, clause_index, embedding_hash, model")
        .in("review_id", chunk)
        .order("review_id", { ascending: true })
        .order("clause_index", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) throw error;
      const rows = data ?? [];
      for (const m of rows) {
        map.set(`${m.review_id}:${m.clause_index}`, {
          hash: (m.embedding_hash as string | null) ?? null,
          model: (m.model as string | null) ?? null,
        });
      }
      if (rows.length < PAGE) break;
      from += PAGE;
    }
  }
  return map;
}

/** Embed the clauses of the GIVEN reviews: read each review's clause list, skip any already current
 *  (same content hash AND signature), chunk-embed the rest with per-chunk persistence, and mark
 *  empty-text clauses with a null-vector marker so they aren't rescanned forever. Works with an RLS
 *  client (route) or a service-role client (worker). */
export async function embedReviewClauses(
  supabase: SupabaseClient,
  openai: OpenAI,
  reviewIds: string[]
): Promise<number> {
  if (!reviewIds.length) return 0;

  const [reviews, metaByKey] = await Promise.all([
    fetchReviewsByIds(supabase, reviewIds),
    fetchClauseMeta(supabase, reviewIds),
  ]);

  const EMPTY_HASH = hashText("");
  const pending: PendingClause[] = [];
  const markers: ClauseInput[] = [];

  for (const rev of reviews) {
    const clauses = extractClauses(rev.result);
    for (let i = 0; i < clauses.length; i += 1) {
      const input: ClauseInput = {
        review_id: rev.id,
        tenant_id: rev.tenant_id,
        document_id: rev.document_id,
        language: rev.language,
        clause_index: i,
        title: clauses[i].title,
        text: clauses[i].text,
      };
      const embedText = buildClauseEmbeddingText({ title: clauses[i].title, text: clauses[i].text });
      const m = metaByKey.get(`${rev.id}:${i}`);
      if (!embedText) {
        if (!m || m.model !== CLAUSE_EMBEDDING_SIGNATURE || m.hash !== EMPTY_HASH) markers.push(input);
        continue;
      }
      const hash = hashText(embedText);
      if (m && m.hash === hash && m.model === CLAUSE_EMBEDDING_SIGNATURE) continue;
      pending.push({ ...input, embedText, hash });
    }
  }

  if (!pending.length && !markers.length) return 0;

  const now = new Date().toISOString();
  let tokens = 0;

  if (markers.length) {
    const markerRows: ClauseEmbeddingRow[] = markers.map((mk) => ({
      review_id: mk.review_id,
      tenant_id: mk.tenant_id,
      document_id: mk.document_id,
      clause_index: mk.clause_index,
      clause_title: mk.title.slice(0, 300),
      clause_text: mk.text.slice(0, STORED_CLAUSE_TEXT_CHARS),
      language: mk.language,
      embedding: null,
      embedding_hash: EMPTY_HASH,
      model: CLAUSE_EMBEDDING_SIGNATURE,
      updated_at: now,
    }));
    const { error } = await supabase.from("clause_embeddings").upsert(markerRows, { onConflict: "review_id,clause_index" });
    if (error) throw error;
  }

  let start = 0;
  while (start < pending.length) {
    let end = start;
    let chars = 0;
    do {
      chars += pending[end].embedText.length;
      end += 1;
    } while (
      end < pending.length &&
      end - start < EMBED_BATCH_MAX_ITEMS &&
      chars + pending[end].embedText.length <= EMBED_BATCH_MAX_CHARS
    );
    tokens += await embedAndPersistSlice(supabase, openai, pending.slice(start, end), now);
    start = end;
  }
  return tokens;
}

/** Best-effort clause-corpus top-up for the review route (RLS client): embed the oldest reviews still
 *  lacking current-signature clause vectors, tenant-scoped via select_unembedded_reviews. `excludeId`
 *  skips the review embedded inline this request. The DURABLE warmer is /api/ai/embed-contracts. */
export async function backfillReviewClauses(supabase: SupabaseClient, openai: OpenAI, excludeId?: string) {
  const { data, error } = await supabase.rpc("select_unembedded_reviews", {
    p_signature: CLAUSE_EMBEDDING_SIGNATURE,
    p_limit: MAX_EMBED_REVIEWS,
  });
  if (error) {
    console.error("clause backfill worklist failed (non-fatal):", error.message);
    return;
  }
  const ids = ((data ?? []) as { id: string }[]).map((r) => r.id).filter((id) => id !== excludeId);
  if (!ids.length) return;
  await embedReviewClauses(supabase, openai, ids);
}
