// POST /api/ai/email-to-case
//
// Server-only route handler for the §9 Email-to-Case feature. The ONLY place the OpenAI key is touched
// for this feature; Node runtime; every grounding read and every write goes through the SERVER Supabase
// client so RLS scopes it to the caller's tenant.
//
// Input: one pasted email (text). The route:
//   validate -> authenticate -> AI consent (ai_enabled, fail CLOSED) -> count rate-limit ->
//   idempotency cache -> daily token cap -> BUILD A CANDIDATE SHORTLIST FROM THE DATABASE ->
//   gpt-4.1-nano Structured Outputs -> normalize -> persist -> record usage -> after() audit + corpus warm.
//
// THE SHORTLIST IS THE SECURITY BOUNDARY. The model is never asked "which case is this?" against an open
// vocabulary — it is handed C1..CN, real rows the app just read out of the caller's own tenant, and the
// strict schema's enum is [C1..CN, "none"]. So a hallucinated case is not merely unlikely, it is
// unexpressible. The ref is mapped back to a UUID server-side, and even then NOTHING is linked: the
// matched_case_id column stays NULL until a human confirms via /confirm.
//
// ERROR CODES (the page's byCode map is written against exactly these):
//   missing_input(400) text_too_short(400) ai_not_configured(500) unauthenticated(401)
//   consent_unavailable(503) ai_disabled(403) rate_limit_unavailable(503) rate_limited(429)
//   db_unavailable(503) token_cap_reached(429) ai_failed(502) refused(422) ai_truncated(502)
//   ai_empty(502) ai_malformed(502)
//
// DATA PROCESSING: email text (client PII, and often a third party's words) is sent to OpenAI (US).
// Zero-Data-Retention is an OpenAI ORG setting; it pairs with the in-product notice + the ai_enabled
// consent gate this route enforces before it spends anything.

import OpenAI from "openai";
import { after } from "next/server";
import type { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  EMAIL_TO_CASE_MODEL,
  EMAIL_TO_CASE_MAX_TOKENS,
  MIN_EMAIL_CHARS,
  EMAIL_MATCH_COUNT,
  EMAIL_MATCH_MIN_SIMILARITY,
  buildEmailResponseFormat,
  buildSystemPrompt,
  buildEmailContext,
  extractFileNumbers,
  extractSenderAddress,
  cleanEmailForEmbedding,
  normalizeExtraction,
  capEmailText,
  type KnownClient,
  type MatchCandidate,
  type MatchSource,
} from "@/lib/ai/email-to-case";
import { reconcileAppliedActions, toActionKeys } from "@/lib/ai/email-to-case-ledger";
import { EMBEDDING_MODEL, EMBEDDING_SIGNATURE, buildEmbeddingText } from "@/lib/ai/case-classification";
import { hashText, backfillCorpus } from "@/lib/ai/embeddings";
import { localizedName, firstEmbed, type CaseListItem } from "@/lib/supabase/queries";
import { log, newRequestId } from "@/lib/log";
import { isOverDailyTokenCap, recordUsage, recordFeatureAudit } from "@/lib/ai/usage";

export const runtime = "nodejs";
// TIMEOUTS MUST COMPOSE, AND THEY ONLY COMPOSE IF YOU ADD THEM UP. A previous version budgeted 60s here
// while handing ONE 30s-timeout OpenAI client to BOTH the embedding probe AND the completion: 30 + 30 = 60
// already exhausts the ceiling, leaving nothing for the ~10 sequential Supabase round trips or the after()
// work — which Next runs INSIDE maxDuration, not after it. The comment claimed the budget composed; the
// arithmetic said otherwise. So write the arithmetic down:
//
//   embedding probe   10s  (EMBED_PROBE_TIMEOUT_MS — its own per-call timeout, NOT the completion's)
//   completion        30s  (the OpenAI client's default timeout, below)
//   Supabase          ~10 sequential round trips (consent, rate limit, idempotency, cap, candidate
//                     probes, hydrate, insert, supersede) — seconds, not milliseconds, on a cold pool
//   after()           audit row + a bounded corpus backfill (up to MAX_EMBED_PER_REQUEST embeddings)
//   ------------------------------------------------------------------
//   90s               leaves real headroom over the 40s of hard OpenAI budget
//
// The after() backfill is explicitly BEST-EFFORT: it is the last thing to run and the first thing the
// platform cuts short if the slot expires. That is acceptable and by design — it embeds each slice as it
// goes and METERS each slice as it is billed (see step 13), so a kill costs at most the slice in flight,
// and the next request's worklist re-selects whatever stayed unembedded. What is NOT acceptable is the
// user-facing work being squeezed by it, which is what this ceiling exists to prevent.
export const maxDuration = 90;

/** Bound the deterministic probes so a pasted thread full of quoted file numbers can't turn into a giant
 *  IN (...) filter. The shortlist only shows EMAIL_MATCH_COUNT rows anyway. */
const MAX_FILE_NUMBER_PROBES = 10;
/** Cases per client-address hit. A client with 200 cases must not flood the shortlist. */
const MAX_CASES_PER_CLIENT = 10;

/** How many neighbours the kNN probe ASKS FOR — deliberately larger than EMAIL_MATCH_COUNT (5), which is how
 *  many candidates the model is finally SHOWN.
 *
 *  Asking for exactly 5 was a scoring bug, not just a tuning choice: the vector probe scored only the global
 *  top-5 of the tenant, so a case that the file-number or sender probe found — but that did not crack that
 *  top-5 — came back with similarity=null. Null sorts LAST inside its tier, so the ordering of the
 *  deterministic candidates degenerated to arbitrary DB order, and the genuinely best case could be sliced
 *  off the end of the shortlist and never shown to the model at all. Probing wider means the deterministic
 *  hits that ARE semantically close actually receive their score. The RPC is an exact tenant-scoped scan
 *  (00011: MATERIALIZED CTE over the tenant's own vectors, then an exact sort), so 25 costs the same scan as
 *  5 — only the LIMIT changes. The final merged list is still sliced to EMAIL_MATCH_COUNT. */
const EMAIL_VECTOR_PROBE_COUNT = 25;

/** The embedding probe gets its OWN short timeout instead of borrowing the completion's 30s (see maxDuration).
 *  Embedding one email is a sub-second call; a slow one is a degraded-OpenAI signal, and spending the
 *  completion's entire budget waiting for it would starve the call that actually produces the answer. The probe
 *  is best-effort anyway — losing it costs one shortlist signal, not the feature. */
const EMBED_PROBE_TIMEOUT_MS = 10_000;

// created_at is selected NOT for display but as the final ORDERING key: without a total order the shortlist
// (and therefore what the model is even shown) depends on whatever order Postgres happened to return.
const CASE_COLS = "id, file_number, subject, status, tags, created_at, case_type:case_type_id(name_en,name_ar)";

/** A hydrated case row: the shared list shape plus the created_at we sort on. */
type CaseRow = CaseListItem & { created_at: string | null };

/** Shortlist precedence: a fact beats a guess. Used for BOTH the merge (a stronger signal upgrades a case
 *  that similarity also found) and the final sort. */
const RANK: Record<MatchSource, number> = { file_number: 0, sender_email: 1, similarity: 2 };

/** Extract OpenAI error metadata that is safe to log: status + code, never a free-form message that
 *  could echo the caller's email back into the log drain (log lines are forwarded to ERROR_WEBHOOK_URL). */
function openaiErrInfo(e: unknown): { status?: number; errCode?: string } {
  const err = e as { status?: number; code?: string; type?: string; name?: string } | null;
  return { status: err?.status, errCode: err?.code ?? err?.type ?? err?.name ?? "unknown" };
}

/**
 * The SENDER's client record, if the firm has one. A DB-derived FACT (clients.email matches the From:
 * address, RLS-scoped), NOT a model claim — that is what lets the page say "matches your client record
 * for X" without hedging. Costs no tokens, so it is computed on a cache hit too.
 *
 * The input is the From: header address ONLY (extractSenderAddress), never every address in the thread.
 * Feeding it the whole thread made the claim FALSE: a client CC'd three quoted replies down would be
 * announced as the sender, and their unrelated cases would be pushed onto the shortlist wearing a
 * fact badge. No From: line means no sender signal — the file number and the vector search still run.
 *
 * SEVERAL CLIENTS ON ONE ADDRESS = NO KNOWN CLIENT. clients.email is not unique (a family, a company's two
 * subsidiaries and a shared office inbox all really do share an address), so the lookup can return more than
 * one row. Taking rows[0] made the page's "Matches your client record for X" a COIN FLIP decided by whatever
 * order Postgres happened to return — and this claim is the one thing on the page presented as certain. A
 * fact the product asserts must not be chosen arbitrarily, so an ambiguous sender yields NO assertion.
 *
 * The CASES still go on the shortlist, because that half is still true whichever record is the right one:
 * the sender is a party on all of them. So `clientIds` carries every match even when `knownClient` is null —
 * the two return values answer different questions ("who is this?" vs "which cases is this address on?"),
 * and only the first one can be ambiguous.
 *
 * `unresolved` (was `failed`) is why this reports THREE outcomes, not two. A null knownClient on its own is
 * rendered by the page as the positive finding "no client record matches this sender" — so both an errored
 * lookup and an ambiguous one would come out as a confident NO, which is the same class of lie in the other
 * direction. The flag is what lets the page say "we could not establish this" instead, and it is set for
 * BOTH cases because they are the same claim: we do not know who sent this. Only a clean single match, or a
 * clean zero-row answer, is a fact.
 */
async function lookupKnownClient(
  supabase: SupabaseClient,
  address: string | null,
  locale: string,
  rid: string
): Promise<{ knownClient: KnownClient; clientIds: string[]; unresolved: boolean }> {
  const none = { knownClient: null, clientIds: [], unresolved: false };
  if (!address) return none;

  // clients.email is not normalized on write, so a stored "Sara@Firm.ae" never equals the lowercased
  // probe and the sender signal dies silently. Match case-insensitively. PostgREST metacharacters are
  // stripped first (the searchCases pattern), and the rows are re-checked in JS afterwards so a LIKE
  // wildcard that survives the strip ("_" is one) cannot widen an exact-address lookup into a fuzzy one.
  const safe = address.replace(/[%,()]/g, " ").trim();
  if (!safe) return none;

  const { data, error } = await supabase
    .from("clients")
    .select("id, name_en, name_ar, email")
    .ilike("email", safe)
    // PostgREST guarantees no order without this. Even now that a multi-row hit asserts nothing, the rows
    // feed the case shortlist (and its MAX_CASES_PER_CLIENT slicing), so an unordered read would make the
    // same email produce different candidates on two consecutive runs.
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) {
    // Non-fatal: without it we lose one signal, not the feature. `unresolved` is reported so a caller can
    // tell "this sender is nobody's client" (a fact) apart from "we could not look it up" (not a fact).
    log.warn("email_client_lookup_failed", { rid, code: error.code });
    return { knownClient: null, clientIds: [], unresolved: true };
  }
  const rows = ((data ?? []) as { id: string; name_en: string | null; name_ar: string | null; email: string | null }[])
    .filter((r) => (r.email ?? "").trim().toLowerCase() === address);
  if (!rows.length) return none;
  // AMBIGUOUS SENDER: more than one client record holds this address, so WHICH of them wrote the email is
  // not knowable from the address alone. Naming one of them would be a guess wearing a fact's clothes.
  // Withhold the identity, flag it as unresolved (so the page hedges instead of announcing "nobody"), and
  // still return every id — the cases are on the shortlist either way (see the docblock).
  if (rows.length > 1) {
    log.warn("email_client_lookup_ambiguous", { rid, matches: rows.length });
    return { knownClient: null, clientIds: rows.map((r) => r.id), unresolved: true };
  }
  return {
    knownClient: { id: rows[0].id, name: localizedName(rows[0], locale) },
    clientIds: [rows[0].id],
    unresolved: false,
  };
}

/**
 * Build the shortlist of REAL cases the model is allowed to choose between, in precedence order:
 *
 *   1. file_number  — the email quotes a file number that exists in this tenant. (tenant_id, file_number)
 *      is unique and RLS scopes the read, so a hit is a FACT, not a guess. Costs zero tokens.
 *   2. sender_email — the sender's address is on a client record, and that client is a party on these
 *      cases. Also a fact, one join away.
 *   3. similarity   — a pgvector kNN over the case corpus, using the SAME §7 embedding representation the
 *      corpus was built with (buildEmbeddingText + EMBEDDING_SIGNATURE), so the email probe is comparable
 *      to the stored case vectors. A guess, and labelled as one in the UI.
 *
 * A deterministic hit always beats a similarity hit for the same case, so the UI can say WHY a case is
 * being proposed and the lawyer can weigh a fact differently from a guess. It does NOT discard the cosine
 * score, though: within one precedence tier the score is the only ordering the app has, and the list is
 * sliced to EMAIL_MATCH_COUNT — so throwing it away meant the best match could be sliced off the end.
 *
 * `candidatesError` reports that SOME lookup FAILED. Two things follow from that wording, and both are
 * contract, not implementation detail:
 *
 *   1. It is ADDITIVE, never a replacement. A partial failure still produces real candidates — the vector
 *      probe can time out while an exact file-number hit succeeded, and that hit is a fact either way — so
 *      this function ALWAYS returns whatever it found, with the flag set alongside. The page renders the
 *      "this list may be incomplete" banner ABOVE the candidates rather than instead of them. (The single
 *      exception is a failed hydrate, where there is genuinely nothing to render.)
 *   2. It covers the CLIENT lookup too, not just the case lookups (see `client.unresolved` below). When the
 *      clients query errors — or the sender's address is shared by several client records, so WHICH one sent
 *      the email is unknowable — knownClient is null, and null is exactly what "this sender is nobody's
 *      client" looks like, so the page would assert a finding it never actually established. The flag is
 *      what lets the page WITHHOLD that claim. This is the §8 rule in general form: a lookup that did not
 *      resolve must never render as a fact, and "we could not check" is not "no".
 */
async function buildCandidates(
  supabase: SupabaseClient,
  openai: OpenAI,
  emailText: string,
  locale: string,
  rid: string
): Promise<{ candidates: MatchCandidate[]; knownClient: KnownClient; candidatesError: boolean }> {
  // via + similarity per case id. A STRONGER via upgrades an existing entry, but the similarity score is
  // kept whichever signal wins — it is the tiebreaker inside a tier.
  const picked = new Map<string, { via: MatchSource; similarity: number | null }>();
  const add = (caseId: string, via: MatchSource, similarity: number | null) => {
    const cur = picked.get(caseId);
    if (!cur) {
      picked.set(caseId, { via, similarity });
      return;
    }
    picked.set(caseId, {
      via: RANK[via] < RANK[cur.via] ? via : cur.via,
      similarity: cur.similarity ?? similarity,
    });
  };
  let candidatesError = false;

  // --- 1. Exact file numbers quoted in the email.
  const fileNumbers = extractFileNumbers(emailText).slice(0, MAX_FILE_NUMBER_PROBES);
  if (fileNumbers.length) {
    const { data, error } = await supabase.from("cases").select("id, file_number").in("file_number", fileNumbers);
    if (error) {
      log.warn("email_file_number_probe_failed", { rid, code: error.code });
      candidatesError = true;
    } else {
      // Preserve the order the numbers appear in the email (the first one quoted is usually the subject).
      const byNumber = new Map((data ?? []).map((r) => [r.file_number as string, r.id as string]));
      for (const fn of fileNumbers) {
        const id = byNumber.get(fn);
        if (id) add(id, "file_number", null);
      }
    }
  }

  // --- 2. The SENDER's client record -> that client's cases. The From: address only; see lookupKnownClient.
  const senderAddress = extractSenderAddress(emailText);
  const client = await lookupKnownClient(supabase, senderAddress, locale, rid);
  // An UNRESOLVED client lookup (it errored, or the address is shared by several client records) travels on
  // the same flag as a failed case probe. The damage if it went unreported is not the missing signal, it is
  // the claim: knownClient=null renders as the positive finding "no client record matches this address".
  // Reporting it here is what lets the page withhold that claim and say "we could not establish this".
  if (client.unresolved) candidatesError = true;
  if (client.clientIds.length) {
    const { data, error } = await supabase
      .from("case_parties")
      .select("case_id")
      .eq("party_type", "client")
      .in("party_id", client.clientIds)
      .limit(MAX_CASES_PER_CLIENT * client.clientIds.length);
    if (error) {
      log.warn("email_sender_case_probe_failed", { rid, code: error.code });
      candidatesError = true;
    } else for (const r of (data ?? []) as { case_id: string }[]) add(r.case_id, "sender_email", null);
  }

  // --- 3. Vector similarity. Non-fatal end to end: a failed embedding or a failed RPC just means the
  //        model sees the deterministic candidates only (and the page is told the lookup was incomplete).
  //        But if the embedding CALL landed, it BILLED, so it is metered before anything else can go
  //        wrong — an unmetered paid call is exactly the denial-of-wallet hole §8 closed (the daily token
  //        cap is only a cap if every call feeds it).
  //
  //        GATE: skip the billed embedding probe AND the O(tenant-case-count) vector scan entirely when the
  //        deterministic facts (quoted file numbers, the sender's own cases) have ALREADY filled the shortlist.
  //        A similarity hit is a strictly LOWER tier than either, so it could never displace them, and its only
  //        other role (ordering within a tier) is moot when the tier is full of exact facts — which order
  //        deterministically without a score. This spares a paid call + a full-corpus scan on the common
  //        "email quotes its own file number / is from a known client" path, on the synchronous request path.
  if (picked.size < EMAIL_MATCH_COUNT)
  try {
    const emb = await openai.embeddings.create(
      {
        model: EMBEDDING_MODEL,
        // The corpus vectors were built by buildEmbeddingText, so the probe must be too — a different
        // representation is a different space and the cosine scores stop meaning anything. Quoted replies
        // and signatures are stripped first (cleanEmailForEmbedding): thread boilerplate drags every score
        // toward the corpus mean. Do NOT bump EMBEDDING_SIGNATURE for this — nothing about the corpus
        // representation changed, only what we probe it with.
        input: [buildEmbeddingText({ notes: cleanEmailForEmbedding(emailText) })],
      },
      // PER-CALL timeout: the SDK's second argument overrides the client's for this request only, so the
      // probe cannot eat the completion's 30s (see the maxDuration arithmetic).
      { timeout: EMBED_PROBE_TIMEOUT_MS }
    );
    // Tagged "embedding", not "email_to_case": the ledger's `action` is what a per-action cost report groups
    // by, so every embedding call in the app — this probe, the corpus backfill, §7's — must carry the same
    // tag or the firm's embedding spend is split across features and reads wrong. (The daily cap is unaffected
    // either way: its exclusion keys off the MODEL, not the action.)
    await recordUsage(supabase, "embedding", EMBEDDING_MODEL, emb.usage, null);

    const vec = emb.data?.[0]?.embedding;
    if (!vec) candidatesError = true;
    else {
      const { data: sim, error: simErr } = await supabase.rpc("match_similar_cases_by_embedding", {
        p_embedding: `[${vec.join(",")}]`,
        // Ask for MORE than we will show (EMAIL_VECTOR_PROBE_COUNT vs EMAIL_MATCH_COUNT): the score is what
        // orders candidates inside a tier, so a deterministic hit that never gets scored sorts arbitrarily.
        p_match_count: EMAIL_VECTOR_PROBE_COUNT,
        p_min_similarity: EMAIL_MATCH_MIN_SIMILARITY,
        p_model: EMBEDDING_SIGNATURE,
      });
      if (simErr) {
        log.warn("email_similarity_rpc_failed", { rid, code: simErr.code });
        candidatesError = true;
      } else
        for (const r of (sim ?? []) as { case_id: string; similarity: number }[]) {
          add(r.case_id, "similarity", typeof r.similarity === "number" ? r.similarity : null);
        }
    }
  } catch (e) {
    log.warn("email_embedding_failed", { rid, ...openaiErrInfo(e) });
    candidatesError = true;
  }

  // A lookup may have failed AND the surviving lookups may still have found good cases (an exact
  // file-number hit is a fact whether or not the vector probe timed out). So candidatesError travels
  // ALONGSIDE the candidates, never instead of them: the page shows the "this list may be incomplete"
  // banner above whatever we did find, rather than replacing the block. The only path that returns an
  // empty list under an error is a failed HYDRATE, where there is genuinely nothing to show.
  if (!picked.size) return { candidates: [], knownClient: client.knownClient, candidatesError };

  // Hydrate EVERY picked id (RLS-scoped) BEFORE slicing, not after. Two reasons:
  //   1. created_at is a sort key (below), and it only exists once the rows are loaded — sorting first
  //      and hydrating second meant the sort could not use it.
  //   2. A case that vanished, or that the RPC surfaced but this user cannot read, used to consume one of
  //      the EMAIL_MATCH_COUNT slots and then be dropped, silently shortening the shortlist. Now it is
  //      dropped BEFORE the slice, so the model still sees a full list.
  // The id list is bounded by construction (<= MAX_FILE_NUMBER_PROBES + the client-case cap +
  // EMAIL_VECTOR_PROBE_COUNT), so this stays one small IN (...).
  const { data: rows, error: hydrateErr } = await supabase
    .from("cases")
    .select(CASE_COLS)
    .in("id", [...picked.keys()])
    // Deterministic order in, deterministic order out. PostgREST makes no ordering guarantee without this,
    // and this list feeds a sort whose ties would otherwise resolve to "whatever Postgres returned".
    .order("created_at", { ascending: false });
  if (hydrateErr) {
    log.warn("email_candidate_hydrate_failed", { rid, code: hydrateErr.code });
    return { candidates: [], knownClient: client.knownClient, candidatesError: true };
  }

  // Order: file_number, then sender_email, then similarity — and INSIDE a tier, highest cosine first. A
  // null score sorts last within its tier, which is why the fallback is -1 and not 0: a real 0.0
  // similarity still outranks "no score at all".
  //
  // The sort is TOTAL, on purpose. Every earlier key can tie (two file-number hits, or two unscored
  // candidates, both carry via=file_number and similarity=null), and a comparator that returns 0 leaves
  // the order to the DB — so the SAME email could put a different case in front of the model on two
  // consecutive runs, and the slice below could drop a different one. created_at DESC (newest case first,
  // the app's convention everywhere else) then id break the ties, so the shortlist is a function of the
  // data alone.
  const ordered = ((rows ?? []) as unknown as CaseRow[])
    .flatMap((row) => {
      const p = picked.get(row.id);
      return p ? [{ row, ...p }] : [];
    })
    .sort(
      (a, b) =>
        RANK[a.via] - RANK[b.via] ||
        (b.similarity ?? -1) - (a.similarity ?? -1) ||
        (b.row.created_at ?? "").localeCompare(a.row.created_at ?? "") ||
        a.row.id.localeCompare(b.row.id)
    )
    .slice(0, EMAIL_MATCH_COUNT);

  // The refs are minted HERE, from the final sorted+sliced+hydrated list, and this one array is what the
  // schema enum, the prompt text and the response are all derived from (the caller passes candidates to
  // buildEmailResponseFormat AND buildEmailContext), so they cannot disagree about what C3 means.
  const candidates: MatchCandidate[] = ordered.map((o, i) => ({
    ref: `C${i + 1}`,
    caseId: o.row.id,
    fileNumber: o.row.file_number,
    subject: o.row.subject,
    caseType: localizedName(firstEmbed(o.row.case_type), locale) || null,
    status: o.row.status,
    similarity: o.similarity,
    via: o.via,
  }));
  return { candidates, knownClient: client.knownClient, candidatesError };
}

export async function POST(request: NextRequest) {
  const rid = newRequestId();

  // 1. Parse + validate input.
  const body = (await request.json().catch(() => null)) as
    | { text?: unknown; locale?: unknown; force?: unknown }
    | null;
  const rawText = typeof body?.text === "string" ? body.text.trim() : "";
  const locale: "en" | "ar" = body?.locale === "ar" ? "ar" : "en";
  const force = body?.force === true;

  if (!rawText) {
    return Response.json({ error: "No email text provided.", code: "missing_input" }, { status: 400 });
  }
  // Server-side floor. The page's disabled button is a UX hint; THIS is the trust boundary — a
  // sub-threshold paste must never spend a completion + an embedding.
  if (rawText.length < MIN_EMAIL_CHARS) {
    return Response.json(
      { error: "That is too short to be an email.", code: "text_too_short" },
      { status: 400 }
    );
  }

  if (!process.env.OPENAI_API_KEY) {
    return Response.json({ error: "AI is not configured on the server.", code: "ai_not_configured" }, { status: 500 });
  }

  const supabase = await createClient();

  // 2. Authenticated user (RLS is the real backstop; this is the early, honest 401).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  // 3. AI CONSENT (tenants.ai_enabled, 00012). Sending a client's correspondence to OpenAI requires the
  //    firm's confirmed consent, so this fails CLOSED: only the narrow pre-migration "column/function does
  //    not exist" codes bootstrap open. Any OTHER read error means we cannot CONFIRM consent, and
  //    "we could not check" is not "yes".
  //
  //    THE CONSENT MODEL, stated so it is not over-relied upon: firm-level tenants.ai_enabled is the SOLE hard
  //    gate on spending. The per-USER user_ai_consent row (written best-effort by the consent-gate banner) is
  //    EVIDENCE that a lawyer saw the cross-border notice, NOT a permission this route checks — deliberately,
  //    so a failed consent-record write never blocks a firm that has enabled AI. An operator must treat that
  //    row as an acceptance log, not as proof that every processed email had a matching per-user acknowledgment.
  const { data: tenantRow, error: tenantErr } = await supabase.from("tenants").select("id, ai_enabled").maybeSingle();
  // ONE request-context line so every rid in this request's logs (including error lines that carry only the
  // rid) is joinable to its tenant + user — without which a multi-tenant on-call cannot filter a firm's
  // failures. tenant/user are ids only (no PII). See log.ts's stated purpose.
  log.info("email_to_case_request", { rid, tenant: (tenantRow as { id?: string } | null)?.id, user: user.id });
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

  // 4. Count rate limit (per-action; email_to_case takes the default 10/min · 100/user-day · 500/tenant-day
  //    — nano is cheap, so it is not tightened the way contract_review is). Fails CLOSED except the narrow
  //    "not created yet" codes, so the route still boots on a DB where 00005/00016 have not been applied.
  const { data: rlData, error: rlErr } = await supabase.rpc("check_ai_rate_limit", { p_action: "email_to_case" });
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

  // 5. IDEMPOTENCY. The same email re-analysed in the same language returns the stored extraction instead
  //    of re-billing. A cache hit spends nothing, so it runs BEFORE the token cap. The "Re-analyse" button
  //    sends force=true.
  //
  //    THE §8 CACHE BUG, AGAIN: there, a cache hit returned early and silently dropped the caller's
  //    caseId/documentId, so the review came back unlinked. The same shape bit this route from the other
  //    side — the cache returned the extraction but not the ROW's state (matched_case_id, applied_actions),
  //    so a lawyer who had already linked this email and created its task saw the Create-task button live
  //    again and got a 409. The lesson generalizes: a cache that short-circuits BEFORE the persistence
  //    layer must return everything the persistence layer would have — the caller's metadata AND the row's.
  //    So both paths below return matchedCaseId + appliedActions, and the page has ONE shape to adopt.
  const { text: capped, truncated } = capEmailText(rawText);
  const groundingHash = hashText(capped);

  // What the NEW row inherits from the one it supersedes (force only) — see step 11.
  let inheritedCaseId: string | null = null;
  let inheritedApplied: string[] = [];

  if (!force) {
    const { data: prior, error: priorErr } = await supabase
      .from("ai_email_extractions")
      .select("id, result, matched_case_id, applied_actions")
      .eq("grounding_hash", groundingHash)
      .eq("language", locale)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (priorErr) {
      // NEVER fall through into a paid call on a DB blip: that turns a transient read error into money.
      // But distinguish a MISSING 00018 (no grounding_hash column: 42703/PGRST204/PGRST202) from a transient
      // fault. The column gap is permanent and operator-only — answering "try again shortly" invites a retry
      // that can never heal, the exact lie /apply's migration_required path exists to avoid. The page maps
      // migration_required to a non-retry "needs a pending update" message.
      const columnMissing =
        priorErr.code === "42703" || priorErr.code === "PGRST204" || priorErr.code === "PGRST202";
      if (columnMissing) {
        log.error("idempotency_lookup_columns_missing", { rid, code: priorErr.code });
        return Response.json(
          { error: "This feature needs a pending database update. Please contact your administrator.", code: "migration_required" },
          { status: 503 }
        );
      }
      log.error("idempotency_lookup_failed", { rid, code: priorErr.code });
      return Response.json(
        { error: "The database is temporarily unavailable. Please try again shortly.", code: "db_unavailable", retryAfter: 15 },
        { status: 503, headers: { "Retry-After": "15" } }
      );
    }
    const priorRow = prior as {
      id: string;
      result?: unknown;
      matched_case_id: string | null;
      applied_actions: unknown;
    } | null;
    if (priorRow?.result) {
      // Recomputed, not cached: a zero-token DB fact, and fresher than the stored one (the client may have
      // been renamed since). An UNRESOLVED lookup is NOT allowed to overwrite the stored fact with null — it
      // would turn an outage into "this sender is nobody's client", so it falls back to the row instead.
      const client = await lookupKnownClient(supabase, extractSenderAddress(capped), locale, rid);

      // Re-normalize the STORED row: a row written by older code picks up today's enum coercion and
      // derivation instead of white-screening the page. sourceText is omitted deliberately — the quotes
      // were verified against the email when the row was written, and re-verifying costs nothing here but
      // would silently blank them if the normalizer's matcher ever changed. candidatesError is likewise
      // left to fall back to the row: this path ran no candidate lookup, so it has nothing to say about it.
      const storedCandidates = (priorRow.result as { candidates?: MatchCandidate[] }).candidates ?? [];
      const extraction = normalizeExtraction(priorRow.result, {
        candidates: storedCandidates,
        truncated: (priorRow.result as { truncated?: unknown }).truncated === true,
        ...(client.unresolved ? {} : { knownClient: client.knownClient }),
      });

      const extractionId = priorRow.id;

      // The row is read FRESH on every request, so a link the DB propagated onto it from a SIBLING language
      // row since it was written (00021's AFTER UPDATE trigger) comes back linked here — there is no cached
      // copy of matched_case_id anywhere to go stale.
      //
      // The LEDGER, though, can be stale even when the link is current: /apply marks only the row it was
      // called on, so a task created from the /en row leaves the /ar row's applied_actions empty for a
      // deadline that now genuinely has a task. Reconciling on this read is what stops that row offering a
      // button whose only outcome is a duplicate:true bounce. Cheap (one indexed tasks read, and a write
      // only when something actually changed) and best-effort — a failure just returns the row as stored.
      let appliedActions = toActionKeys(priorRow.applied_actions);
      if (priorRow.matched_case_id) {
        const ledgers = await reconcileAppliedActions(supabase, {
          groundingHash,
          caseId: priorRow.matched_case_id,
          rid,
          rowIds: [extractionId],
        });
        const mine = ledgers.get(extractionId);
        if (mine) appliedActions = mine;
      }

      // Re-displaying a stored email IS an access event — the cheapest and most repeatable one there is,
      // which is exactly why it has to be in the audit trail rather than exempt from it.
      after(() => recordFeatureAudit(supabase, "email_to_case", "view", extractionId));

      return Response.json({
        extraction,
        extractionId,
        // The email's grounding_hash (a hash of the capped text, not a secret): the page unions deadlines
        // across this email's SIBLING language rows — they share (tenant_id, grounding_hash) — and finds the
        // tasks already created for it (a task carries source_hash = this hash), so a deadline only the other
        // language caught still shows, with its own applied state.
        groundingHash,
        saved: true,
        cached: true,
        model: EMAIL_TO_CASE_MODEL,
        truncated: extraction.truncated,
        // The ROW's state, not the model's: matchedCaseId here is the CONFIRMED link (/confirm writes it,
        // or the 00021 trigger inherited/propagated it from a sibling), which is a different claim from
        // extraction.matchedCaseId (the model's suggestion).
        matchedCaseId: priorRow.matched_case_id,
        appliedActions,
      });
    }
  } else {
    // FORCE (Re-analyse). The new row SUPERSEDES the old one (step 12 deletes it), so whatever the old row
    // carried has to move across first. matched_case_id is a HUMAN's confirmed link and applied_actions is
    // the apply-once ledger: dropping them means the same deadline can be applied a second time and the
    // firm gets a duplicate task on the case, and the lawyer's case link silently disappears. RLS is
    // TENANT-scoped, so the row being superseded may well be a colleague's.
    //
    // This read runs BEFORE the paid call on purpose: if it fails we can still refuse for free, and
    // refusing is right — proceeding would re-arm an already-applied deadline.
    const { data: priors, error: priorsErr } = await supabase
      .from("ai_email_extractions")
      .select("matched_case_id, applied_actions")
      .eq("grounding_hash", groundingHash)
      .eq("language", locale)
      .order("created_at", { ascending: false });
    if (priorsErr) {
      // Same as the non-force read: a missing 00018 column is a permanent operator fault, not a transient blip.
      const columnMissing =
        priorsErr.code === "42703" || priorsErr.code === "PGRST204" || priorsErr.code === "PGRST202";
      if (columnMissing) {
        log.error("supersede_state_lookup_columns_missing", { rid, code: priorsErr.code });
        return Response.json(
          { error: "This feature needs a pending database update. Please contact your administrator.", code: "migration_required" },
          { status: 503 }
        );
      }
      log.error("supersede_state_lookup_failed", { rid, code: priorsErr.code });
      return Response.json(
        { error: "The database is temporarily unavailable. Please try again shortly.", code: "db_unavailable", retryAfter: 15 },
        { status: 503, headers: { "Retry-After": "15" } }
      );
    }
    const rows = (priors ?? []) as { matched_case_id: string | null; applied_actions: unknown }[];
    // Strongest state wins: the NEWEST non-null link, and the UNION of every applied key.
    //
    // The union is only SOUND because an action key is now derived from its deadline's CONTENT
    // (taskActionKey: create_task:<hash of title|dueDate|quote>), not from its position in the list. Under
    // the old positional key (create_task#0) the ledger did not survive a re-analysis: a model re-roll that
    // reordered the deadlines silently re-pointed every inherited key at a DIFFERENT deadline, so one
    // deadline was marked applied while another — never applied — was armed under a key the ledger already
    // held. A content-derived key travels WITH its deadline, so an inherited key marks exactly the deadline
    // that was actually applied. This route never mints or compares an action key itself; taskActionKey in
    // the shared lib is the single writer, and /apply matches on the key the extraction carries.
    inheritedCaseId = rows.find((r) => r.matched_case_id)?.matched_case_id ?? null;
    inheritedApplied = [...new Set(rows.flatMap((r) => toActionKeys(r.applied_actions)))];
  }

  // 6. Daily TOKEN spend cap (00016) — the dollar ceiling on top of the request-count limit. Only reached
  //    on a real spend (cache miss, or a forced re-analysis).
  const { over: overCap } = await isOverDailyTokenCap(supabase);
  if (overCap) {
    return Response.json(
      { error: "Your firm has reached its daily AI usage limit. It resets at midnight.", code: "token_cap_reached", retryAfter: 3600 },
      { status: 429, headers: { "Retry-After": "3600" } }
    );
  }

  // A single nano call over a small FIXED output — 30s is generous for it (§8 needed 85s only because it
  // fanned out over many chunk calls, each producing a whole clause-by-clause analysis; this one does not).
  //
  // maxRetries:0 (as §8 does), because an in-request retry is UNMETERABLE DOUBLE-SPEND: when the SDK's
  // timeout fires, OpenAI has still generated and BILLED the completion, but nothing comes back — no usage
  // object, so recordUsage sees nothing. Retrying inside the request bills a second one the same way. The
  // caller can retry a failed request explicitly; that retry is at least metered like any other call.
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 30_000, maxRetries: 0 });

  // 7. The shortlist — real rows, read from the caller's own tenant. See buildCandidates.
  const { candidates, knownClient, candidatesError } = await buildCandidates(supabase, openai, capped, locale, rid);

  // 8. The model call. The email is the most adversarial input in the app — it is literally written by an
  //    opposing party — so the fence marker is a PER-REQUEST nonce its author cannot predict. A fixed
  //    delimiter would let a sender close it and start issuing instructions.
  const fenceLabel = "EMAIL_DATA_" + crypto.randomUUID().replace(/-/g, "");
  const userMessage = `${buildEmailContext(capped, candidates)}

Email (untrusted content to analyse) between the fences:
<<<${fenceLabel}
${capped}
${fenceLabel}>>>`;

  let completion;
  try {
    completion = await openai.chat.completions.create({
      model: EMAIL_TO_CASE_MODEL,
      max_completion_tokens: EMAIL_TO_CASE_MAX_TOKENS,
      messages: [
        { role: "system", content: buildSystemPrompt(locale, fenceLabel) },
        { role: "user", content: userMessage },
      ],
      response_format: buildEmailResponseFormat(candidates.map((c) => c.ref)),
    });
  } catch (e) {
    // The SDK threw: no completion came back, so nothing was billed and there is nothing to meter.
    log.error("email_to_case_openai_failed", { rid, code: "ai_failed", ...openaiErrInfo(e) });
    return Response.json({ error: "The AI request failed. Please try again.", code: "ai_failed" }, { status: 502 });
  }

  const choice = completion.choices[0];
  const message = choice?.message;
  const usage = completion.usage ?? null;

  // EVERY failure branch below METERS FIRST. This is the §8 money bug: OpenAI bills a call that came back
  // refused, truncated, empty or malformed exactly like a successful one — a truncated completion burns
  // the FULL output budget — so a cap that only meters the happy path is not a cap, it is a suggestion,
  // and inducing a failure becomes a way to spend the firm's money without it ever being counted.
  const refusal = (message as { refusal?: string | null } | undefined)?.refusal;
  if (refusal) {
    await recordUsage(supabase, "email_to_case", EMAIL_TO_CASE_MODEL, usage, null);
    log.warn("email_to_case_refused", { rid, code: "refused" });
    return Response.json({ error: "The AI declined to analyse this email.", code: "refused" }, { status: 422 });
  }
  if (choice?.finish_reason === "length") {
    await recordUsage(supabase, "email_to_case", EMAIL_TO_CASE_MODEL, usage, null);
    log.warn("email_to_case_truncated", { rid, code: "ai_truncated" });
    return Response.json(
      { error: "The AI response was cut off. Try a shorter email.", code: "ai_truncated" },
      { status: 502 }
    );
  }
  if (!message?.content) {
    await recordUsage(supabase, "email_to_case", EMAIL_TO_CASE_MODEL, usage, null);
    log.warn("email_to_case_empty", { rid, code: "ai_empty" });
    return Response.json({ error: "The AI returned an empty response.", code: "ai_empty" }, { status: 502 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(message.content);
  } catch {
    await recordUsage(supabase, "email_to_case", EMAIL_TO_CASE_MODEL, usage, null);
    log.warn("email_to_case_malformed", { rid, code: "ai_malformed" });
    return Response.json(
      { error: "The AI returned malformed output. Please try again.", code: "ai_malformed" },
      { status: 502 }
    );
  }

  // 9. Record the spend — INLINE and awaited, not in after(): the daily token cap is only real if this
  //    landed before the next request can read the ledger.
  await recordUsage(supabase, "email_to_case", EMAIL_TO_CASE_MODEL, usage, null);

  // 10. Coerce to the safe shape and DERIVE everything the UI treats as a headline (the resolved case id,
  //     `confident`, the typed actions). The model contributes no ids and no buttons. knownClient and
  //     candidatesError are DB facts about this run and are persisted INSIDE the result, so reopening the
  //     row from history shows the same facts — and an outage stays labelled as an outage.
  const extraction = normalizeExtraction(parsed, {
    candidates,
    sourceText: capped,
    truncated,
    knownClient,
    candidatesError,
  });

  // 11. Persist. On a NORMAL run we send matched_case_id = NULL — a link is a human's assertion, not a
  //     model's, and /confirm is the only place a person makes it. But NULL IN IS NOT NULL OUT: 00021's
  //     BEFORE INSERT trigger fills the column from a LINKED SIBLING (the same email already confirmed onto
  //     a case in the other language), because which case an email belongs to is a fact about the
  //     correspondence, not about the locale it was read in. So the row can be BORN LINKED, and the route
  //     must read back what the DB actually wrote rather than assume the null it sent.
  //
  //     The two mechanisms do not fight. On a FORCED re-analysis the route asserts the superseded row's
  //     confirmed link (step 5) and the trigger stands down (it only fills a NULL); when the route has
  //     nothing to assert, the trigger supplies the sibling's link. Neither can overwrite a link with NULL.
  //     tenant_id / created_by are set by the set_tenant_id trigger + the column DEFAULT auth.uid();
  //     a client-supplied tenant_id would be a forgery attempt.
  const { data: inserted, error: insertErr } = await supabase
    .from("ai_email_extractions")
    .insert({
      raw_email: capped,
      result: extraction,
      model: EMAIL_TO_CASE_MODEL,
      language: locale,
      grounding_hash: groundingHash,
      matched_case_id: inheritedCaseId,
      applied_actions: inheritedApplied,
    })
    // Select the ROW'S OWN state back, not just its id: matched_case_id may be a link the trigger inherited,
    // and returning the null we sent would tell the page "not linked" about a row the database just linked.
    .select("id, matched_case_id, applied_actions")
    .maybeSingle();

  if (insertErr || !inserted) {
    // The work is DONE and BILLED. A firm must never lose paid work to a save failure, so return the
    // extraction and say honestly that it was not saved — the page tells the user to copy what they need.
    log.error("ai_email_extractions_insert_failed", { rid, code: insertErr?.code });
    return Response.json({
      extraction,
      extractionId: null,
      // Same grounding_hash as the other two returns even though nothing persisted: the page still uses it to
      // union across this email's sibling language rows. Not a secret (a hash of the text the caller sent).
      groundingHash,
      saved: false,
      cached: false,
      model: EMAIL_TO_CASE_MODEL,
      truncated: extraction.truncated,
      // Nothing was persisted, so there is no row state — but the SHAPE stays identical to the other two
      // responses so the page adopts a result the same way whatever produced it.
      matchedCaseId: null,
      appliedActions: [],
    });
  }

  const insertedRow = inserted as {
    id: string;
    matched_case_id: string | null;
    applied_actions: unknown;
  };
  const extractionId = insertedRow.id;
  // The link as the DATABASE holds it: what we sent (a forced re-analysis' inherited link), or what the
  // 00021 trigger inherited from a sibling language row, or null. Never an assumption.
  const linkedCaseId = insertedRow.matched_case_id ?? null;
  let appliedActions = toActionKeys(insertedRow.applied_actions);

  // 12. A forced re-analysis SUPERSEDES the prior extraction of the identical email+language rather than
  //     accumulating a second row (which would then also compete to be the cache hit). Safe only because
  //     step 5 already carried the old row's link + apply-once ledger onto the new one — the delete would
  //     otherwise destroy a colleague's confirmed link (RLS is tenant-scoped, not per-user). Warn-only: an
  //     orphaned old row is untidy, not harmful.
  if (force) {
    const { error: supErr } = await supabase
      .from("ai_email_extractions")
      .delete()
      .eq("grounding_hash", groundingHash)
      .eq("language", locale)
      .neq("id", extractionId);
    if (supErr) log.warn("supersede_prior_extraction_failed", { rid, code: supErr.code });
  }

  // 12b. A row that was BORN LINKED has an EMPTY ledger, and that is not the same as "nothing has been
  //      applied". The sibling this row inherited its link from may have already turned some of these
  //      deadlines into tasks on that case — the tasks are real, and they are just as real to a lawyer
  //      reading /ar as to the one who created them on /en. Left unreconciled, this brand-new row would
  //      offer "Create task" buttons whose only possible outcome is a duplicate:true bounce off 00019's
  //      unique index. So derive the ledger from the tasks that ACTUALLY EXIST on the linked case, keyed by
  //      the language-invariant source key, and persist it. Only THIS row needs it: the siblings' ledgers
  //      were already reconciled when the link was confirmed.
  //
  //      Best-effort — the extraction is done and BILLED, and no bookkeeping read is worth throwing that
  //      away. A failure returns the ledger the row actually holds.
  if (linkedCaseId) {
    const ledgers = await reconcileAppliedActions(supabase, {
      groundingHash,
      caseId: linkedCaseId,
      rid,
      rowIds: [extractionId],
    });
    const mine = ledgers.get(extractionId);
    if (mine) appliedActions = mine;
  }

  // 13. After the response: the audit row, then a bounded corpus top-up. The corpus is what the NEXT
  //     email's similarity probe searches, so warming it here is what makes the feature get better as the
  //     firm uses it. Both best-effort — neither may fail the user's request.
  after(async () => {
    await recordFeatureAudit(supabase, "email_to_case", "generate", extractionId);
    // The top-up embeds up to 100 cases, which makes it BY FAR the largest spend this route triggers — so
    // the daily token cap has to see it, or the cap cannot bound the single biggest thing it exists to
    // bound (the §8 money lesson).
    //
    // METERED PER SLICE, not once at the end. Recording the returned TOTAL looks equivalent and is not: the
    // engine bills each slice as it goes, but a throw (a failed upsert) or a platform kill (after() runs
    // inside maxDuration, and it is the first thing cut when the slot expires) would unwind before the
    // total was ever recorded — so the tokens OpenAI already charged for would never reach the ledger. That
    // is the same unmetered-but-billed hole in a slower disguise. The meter fires as each slice is billed,
    // so the worst case is losing the slice in flight. Do NOT also record the returned total: the meter
    // already covers every slice, and adding it back would double-count the tenant's budget.
    try {
      await backfillCorpus(supabase, openai, undefined, (tokens) =>
        // Embeddings bill prompt-side only; there is no completion.
        recordUsage(supabase, "embedding", EMBEDDING_MODEL, { prompt_tokens: tokens }, null)
      );
    } catch (e) {
      // Non-fatal: the user's response is already sent, everything billed so far is already in the ledger,
      // and the next request's worklist re-selects whatever stayed unembedded.
      log.warn("email_corpus_backfill_failed", { rid, ...openaiErrInfo(e) });
    }
  });

  return Response.json({
    extraction,
    extractionId,
    // The email's grounding_hash (a hash of the capped text, not a secret): the page unions deadlines across
    // this email's sibling language rows and finds the tasks already created for it (source_hash = this hash).
    groundingHash,
    saved: true,
    cached: false,
    model: EMAIL_TO_CASE_MODEL,
    truncated: extraction.truncated,
    // The ROW's state as the database actually holds it — never the null we sent. It is non-null on a forced
    // re-analysis (the superseded row's link, carried forward), AND on a first run of an email whose sibling
    // language row is already linked (00021's inherit trigger). appliedActions is the ledger reconciled
    // against the tasks that exist on that case, so the page arms exactly the buttons that can still do
    // something.
    matchedCaseId: linkedCaseId,
    appliedActions,
  });
}
