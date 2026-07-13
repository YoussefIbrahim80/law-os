// Shared case-embedding engine for the §7 similarity feature.
//
// Extracted from the classify route so BOTH callers share ONE representation (if the embedding text
// differed by a character, the vectors wouldn't be comparable and similarity would silently break):
//   - the classify route (RLS client, the user's session) — inline + best-effort after() backfill;
//   - the durable corpus worker (SERVICE-ROLE client, no user) — /api/ai/embed-corpus.
//
// KEY DIFFERENCE handled here: the RLS route relies on the set_tenant_id trigger to stamp
// case_embeddings.tenant_id, but the service-role worker has no auth.uid() so that trigger can't.
// So we ALWAYS set tenant_id EXPLICITLY (fetched from each case). This is safe in BOTH contexts: the
// trigger only stamps when tenant_id IS NULL (so an explicit value is left alone), and the RLS
// WITH CHECK (tenant_id = get_user_tenant_id()) passes because the case already belongs to the
// caller's tenant. Each vector is stamped with ITS OWN case's tenant_id, so a cross-tenant batch
// (the worker) can never mis-file a vector.

import OpenAI from "openai";
import { createHash } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { firstEmbed } from "@/lib/supabase/queries";
import { EMBEDDING_MODEL, EMBEDDING_SIGNATURE, buildEmbeddingText } from "@/lib/ai/case-classification";

// Bound how many cases one embed pass (re)embeds.
export const MAX_EMBED_PER_REQUEST = 100;
// Newest case_notes rows folded into a case's embedding text (the same substance the classifier reads).
const MAX_EMBED_NOTES = 12;
// Cap the per-request embeddings payload so a note-heavy / Arabic batch can't exceed OpenAI's
// per-request token limit (which 400s the whole call). Chars are a cheap proxy for tokens.
const EMBED_BATCH_MAX_CHARS = 120_000;
const EMBED_BATCH_MAX_ITEMS = 64;
// How many per-case note queries run at once in a backfill wave.
const NOTES_FETCH_CONCURRENCY = 8;

/** Classify an embedding-call failure so ONLY a genuinely permanent one gets poisoned. Poison (null
 *  marker) only when the INPUT itself can never be embedded as-is — 400 (e.g. over the 8191-token cap),
 *  413 (payload too large), 422 (unprocessable). EVERYTHING else is a transient / environment failure
 *  that must NOT poison: 429 rate limit, any 5xx, timeouts and connection errors (no numeric status),
 *  and recoverable auth/quota conditions (401 rotated key, 403 billing hard-limit, 408). Writing no row
 *  lets the count-based worklist + content-hash skip-map re-embed the item on a later pass once the
 *  condition clears. Shared by the case (§7) and clause (§8) engines so both treat an outage the same. */
export function isPermanentEmbedError(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  return status === 400 || status === 413 || status === 422;
}

type CaseEmbedRow = {
  id: string;
  tenant_id: string;
  subject: string | null;
  notes: string | null;
  case_type: { name_en?: string } | { name_en?: string }[] | null;
};

type EmbeddingRow = {
  case_id: string;
  tenant_id: string;
  embedding: string | null;
  embedding_hash: string;
  model: string;
  updated_at: string;
};

type PendingEmbed = { id: string; tenant_id: string; text: string; hash: string };

/** Called with the tokens billed by each embeddings.create() call, as soon as OpenAI reports them.
 *
 *  Metering has to be incremental, not a single total returned at the end: the engine can throw (a failed
 *  upsert) or be killed (after() runs inside the route's maxDuration), and either would discard the count for
 *  work OpenAI has already charged for — re-opening the very denial-of-wallet hole the metering was added to
 *  close. Recording at billing time means we lose at most the call in flight. */
export type EmbedMeter = (tokens: number) => Promise<void>;

/** sha256 of the embedding/grounding text, so we only re-embed a case when its text actually changed.
 *  Also used by the classify route for classification idempotency (hashing the grounding context). */
export function hashText(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

/** The embedding text for one case: subject + type + the inline notes field + the newest case_notes
 *  ROWS — the SAME substance the classifier grounds on. Label-free + capped by buildEmbeddingText.
 *  When this representation changes, EMBEDDING_SIGNATURE is bumped so old vectors re-embed. */
function caseEmbeddingText(c: CaseEmbedRow, noteTexts: string[]): string {
  const typeName = (firstEmbed(c.case_type) as { name_en?: string } | null)?.name_en ?? null;
  const notes = [c.notes, ...noteTexts]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join("\n");
  return buildEmbeddingText({ subject: c.subject, caseType: typeName, notes });
}

/** Newest (up to perCase) non-empty case_notes texts for each given case. Fetched PER CASE in fixed
 *  concurrent waves (not one shared-LIMIT query, which let a note-heavy case starve later cases), so
 *  every case deterministically gets its own newest rows. */
async function newestNotesByCase(
  supabase: SupabaseClient,
  caseIds: string[],
  perCase: number
): Promise<Map<string, string[]>> {
  const byCase = new Map<string, string[]>();
  if (!caseIds.length) return byCase;
  for (let i = 0; i < caseIds.length; i += NOTES_FETCH_CONCURRENCY) {
    const wave = caseIds.slice(i, i + NOTES_FETCH_CONCURRENCY);
    const results = await Promise.all(
      wave.map(async (id) => {
        const { data, error } = await supabase
          .from("case_notes")
          .select("text")
          .eq("case_id", id)
          .neq("text", "")
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(perCase);
        if (error) throw error;
        return { id, texts: (data ?? []).map((r) => r.text as string).filter(Boolean) };
      })
    );
    for (const { id, texts } of results) {
      if (texts.length) byCase.set(id, texts);
    }
  }
  return byCase;
}

/** Embed one chunk and PERSIST it immediately, so a later chunk's failure can't discard this chunk's
 *  billed work. On a batch failure — most often a single token-dense input exceeding the per-input
 *  8191-token cap, which 400s the whole call and the SDK does NOT retry — fall back to embedding each
 *  input singly: the good cases still persist, and an input that still fails gets a null-vector POISON
 *  MARKER at the current signature + its content hash, so the warmer stops re-selecting/re-billing it
 *  (it re-embeds only if the case content changes -> new hash, or the signature bumps).
 *
 *  The `meter` fires the moment each embeddings.create() returns — BEFORE the upsert, not after it, and
 *  not in the caller once this function returns. The receipt is BILLED-SPEND accounting: OpenAI has
 *  already charged for those tokens, so it must not be conditional on OUR persistence succeeding. Metering
 *  after the upsert meant a failed upsert (which throws) discarded the receipt for tokens we had paid for
 *  — the same unmetered-but-billed hole the incremental metering was added to close, one layer in. */
async function embedAndPersistSlice(
  supabase: SupabaseClient,
  openai: OpenAI,
  slice: PendingEmbed[],
  now: string,
  meter?: EmbedMeter
): Promise<number> {
  if (!slice.length) return 0;
  const rows: EmbeddingRow[] = [];
  // Tokens OpenAI actually billed for this slice. Still returned up the stack for callers that report a
  // total; the ledger write itself now happens here, at billing time.
  let tokens = 0;
  /** Record billed tokens immediately. Never lets a ledger failure abort the embed: the tokens are spent
   *  either way, and dropping the vectors we just paid for would only make us pay for them twice. */
  const bill = async (n: number) => {
    if (!n || !meter) return;
    try {
      await meter(n);
    } catch (meterErr) {
      console.error("embedding meter failed (tokens billed but unrecorded):", meterErr);
    }
  };
  try {
    const res = await openai.embeddings.create({ model: EMBEDDING_MODEL, input: slice.map((p) => p.text) });
    const billed = res.usage?.total_tokens ?? 0;
    tokens += billed;
    await bill(billed);
    if (!Array.isArray(res.data) || res.data.length !== slice.length) {
      throw new Error(`embeddings: expected ${slice.length} vectors, got ${res.data?.length ?? 0}`);
    }
    // Map by response index (NOT array position) — the API doesn't guarantee input order.
    const vecByIndex = new Map<number, number[]>();
    for (const item of res.data) vecByIndex.set(item.index, item.embedding);
    for (let i = 0; i < slice.length; i += 1) {
      const embedding = vecByIndex.get(i);
      if (!embedding) throw new Error(`embeddings: missing vector for index ${i}`);
      rows.push({
        case_id: slice[i].id,
        tenant_id: slice[i].tenant_id,
        embedding: `[${embedding.join(",")}]`,
        embedding_hash: slice[i].hash,
        model: EMBEDDING_SIGNATURE,
        updated_at: now,
      });
    }
  } catch (batchErr) {
    console.error(
      "embeddings batch failed, retrying per-input:",
      batchErr instanceof Error ? batchErr.message : batchErr
    );
    for (const p of slice) {
      try {
        const one = await openai.embeddings.create({ model: EMBEDDING_MODEL, input: [p.text] });
        const billed = one.usage?.total_tokens ?? 0;
        tokens += billed;
        // A retry that succeeded is billed even if the batch attempt above already was, and even if the
        // upsert below never happens. Record it now.
        await bill(billed);
        const embedding = one.data?.[0]?.embedding;
        if (!embedding) throw new Error("no vector returned");
        rows.push({
          case_id: p.id,
          tenant_id: p.tenant_id,
          embedding: `[${embedding.join(",")}]`,
          embedding_hash: p.hash,
          model: EMBEDDING_SIGNATURE,
          updated_at: now,
        });
      } catch (inputErr) {
        if (isPermanentEmbedError(inputErr)) {
          console.error(
            `embedding poison case ${p.id} (permanent failure, marking so it isn't retried forever):`,
            inputErr instanceof Error ? inputErr.message : inputErr
          );
          rows.push({
            case_id: p.id,
            tenant_id: p.tenant_id,
            embedding: null,
            embedding_hash: p.hash,
            model: EMBEDDING_SIGNATURE,
            updated_at: now,
          });
        } else {
          // Transient failure (429 / 5xx / timeout / network): write NO row so the worklist + hash
          // skip-map re-select this case on a later pass once OpenAI recovers, instead of permanently
          // poisoning it (which would hide the case from similarity until a signature bump).
          console.error(
            `embedding transient failure case ${p.id} (leaving unembedded for retry):`,
            inputErr instanceof Error ? inputErr.message : inputErr
          );
        }
      }
    }
  }
  if (rows.length) {
    const { error: upsertErr } = await supabase.from("case_embeddings").upsert(rows, { onConflict: "case_id" });
    if (upsertErr) throw upsertErr;
  }
  return tokens;
}

/** Embed the GIVEN cases: fetch their fields + tenant + newest notes, skip any already current (same
 *  content hash AND signature), chunk-embed the rest with per-chunk persistence, and mark empty-text
 *  cases with a null-vector marker so they aren't rescanned forever. Works with an RLS client (route)
 *  or a service-role client (worker) — tenant_id is always stamped explicitly from each case. */
export async function embedCases(
  supabase: SupabaseClient,
  openai: OpenAI,
  ids: string[],
  meter?: EmbedMeter
): Promise<number> {
  if (!ids.length) return 0;

  const [caseRes, metaRes, notesByCase] = await Promise.all([
    supabase.from("cases").select("id, tenant_id, subject, notes, case_type:case_type_id(name_en)").in("id", ids),
    supabase.from("case_embeddings").select("case_id, embedding_hash, model").in("case_id", ids),
    newestNotesByCase(supabase, ids, MAX_EMBED_NOTES),
  ]);
  if (caseRes.error) throw caseRes.error;
  if (metaRes.error) throw metaRes.error;

  const metaById = new Map<string, { hash: string | null; model: string | null }>();
  for (const r of metaRes.data ?? []) {
    metaById.set(r.case_id as string, {
      hash: (r.embedding_hash as string | null) ?? null,
      model: (r.model as string | null) ?? null,
    });
  }

  const EMPTY_HASH = hashText("");
  const pending: PendingEmbed[] = [];
  const markers: { id: string; tenant_id: string }[] = [];
  for (const c of (caseRes.data ?? []) as CaseEmbedRow[]) {
    const id = c.id;
    const tenantId = c.tenant_id;
    const text = caseEmbeddingText(c, notesByCase.get(id) ?? []);
    const m = metaById.get(id);
    if (!text) {
      if (!m || m.model !== EMBEDDING_SIGNATURE || m.hash !== EMPTY_HASH) markers.push({ id, tenant_id: tenantId });
      continue;
    }
    const hash = hashText(text);
    if (m && m.hash === hash && m.model === EMBEDDING_SIGNATURE) continue;
    pending.push({ id, tenant_id: tenantId, text, hash });
  }
  if (!pending.length && !markers.length) return 0;

  const now = new Date().toISOString();

  if (markers.length) {
    const markerRows: EmbeddingRow[] = markers.map((mk) => ({
      case_id: mk.id,
      tenant_id: mk.tenant_id,
      embedding: null,
      embedding_hash: EMPTY_HASH,
      model: EMBEDDING_SIGNATURE,
      updated_at: now,
    }));
    const { error } = await supabase.from("case_embeddings").upsert(markerRows, { onConflict: "case_id" });
    if (error) throw error;
  }

  let start = 0;
  let tokens = 0;
  while (start < pending.length) {
    let end = start;
    let chars = 0;
    do {
      chars += pending[end].text.length;
      end += 1;
    } while (
      end < pending.length &&
      end - start < EMBED_BATCH_MAX_ITEMS &&
      chars + pending[end].text.length <= EMBED_BATCH_MAX_CHARS
    );
    // The meter is handed DOWN rather than called on the returned total: the slice records its own spend at
    // billing time, so a slice whose upsert throws has still paid its receipt into the ledger.
    tokens += await embedAndPersistSlice(supabase, openai, pending.slice(start, end), now, meter);
    start = end;
  }
  return tokens;
}

/** Best-effort corpus top-up for the classify route (RLS client): embed the oldest cases still
 *  lacking a current-signature embedding, tenant-scoped via the select_unembedded_case_ids RPC (walks
 *  the WHOLE corpus over successive runs, no 2000-row cap; an empty result = corpus warm). `excludeId`
 *  skips the case embedded inline this request. The DURABLE, guaranteed warmer is /api/ai/embed-corpus. */
export async function backfillCorpus(
  supabase: SupabaseClient,
  openai: OpenAI,
  excludeId?: string,
  meter?: EmbedMeter
): Promise<number> {
  const { data, error } = await supabase.rpc("select_unembedded_case_ids", {
    p_signature: EMBEDDING_SIGNATURE,
    p_limit: MAX_EMBED_PER_REQUEST,
  });
  if (error) {
    console.error("backfill worklist failed (non-fatal):", error.message);
    return 0;
  }
  const ids = ((data ?? []) as { id: string }[]).map((r) => r.id).filter((id) => id !== excludeId);
  if (!ids.length) return 0;
  // Metered at billing time via `meter` (see EmbedMeter). This top-up can embed up to MAX_EMBED_PER_REQUEST cases,
  // which is by far the largest spend a single request triggers — leaving it unmetered would let the daily
  // token cap under-count the very thing it exists to bound.
  return embedCases(supabase, openai, ids, meter);
}
