// POST /api/ai/case-classification
//
// Server-only route handler for the §7 Case-Classification feature. Mirrors the §6
// case-summaries route: the ONLY place the OpenAI key is touched, Node runtime, grounding loaded
// via the SERVER Supabase client so RLS scopes everything to the caller's tenant.
//
// Two modes:
//   * { caseId } — classify an EXISTING case (grounded in its fields + notes), persist the result
//     per language, and refresh the pgvector embeddings that power the "Similar Cases" card.
//   * { text }  — classify FREE TEXT the user pasted (no case row): no persistence, and "similar"
//     cases are found by embedding the text and kNN-ing against the corpus.
//
// Flow (both): authenticate -> rate-limit -> build grounding -> idempotency cache -> daily token cap ->
// gpt-4.1 Structured Outputs -> record usage -> normalise -> (case mode) persist + refresh embeddings /
// (text mode) embed + similar.
//
// SPEND: every OpenAI call this route makes — the gpt-4.1 completion AND every embedding — is recorded to
// the ai_usage ledger, including the completion's failure paths (a refused / truncated / empty / malformed
// completion is billed exactly like a good one). §7 shipped before the ledger existed and metered nothing,
// which meant the app's most expensive call was invisible to the daily token cap that exists to bound it.
// RECORDING IS NOT GATING, though, and for a while this route only did the first: it counted against the cap
// without ever being stopped by it, so §7 could spend the firm's whole day and lock §8/§9 out while carrying
// on itself. Step 3c is the gate.

import OpenAI from "openai";
import { after } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { localizedName, firstEmbed, getClientsByIds } from "@/lib/supabase/queries";
import {
  CASE_CLASSIFICATION_MODEL,
  CASE_CLASSIFICATION_MAX_TOKENS,
  EMBEDDING_MODEL,
  EMBEDDING_SIGNATURE,
  MAX_NOTES,
  MIN_TEXT_CHARS,
  SIMILAR_MATCH_COUNT,
  SIMILAR_MIN_SIMILARITY,
  caseClassificationResponseFormat,
  buildCaseContext,
  buildSystemPrompt,
  buildEmbeddingText,
  normalizeClassification,
  type ClassificationGroundingInput,
} from "@/lib/ai/case-classification";
import { embedCases, backfillCorpus, hashText, type EmbedMeter } from "@/lib/ai/embeddings";
import { isOverDailyTokenCap, recordUsage } from "@/lib/ai/usage";

export const runtime = "nodejs";
// Cap how long a hung request can hold a serverless slot (defense against a degraded OpenAI). The
// OpenAI client also carries its own 30s timeout; this is the outer route ceiling.
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  // 1. Parse + validate. Accept either a caseId (existing case) or free text.
  const body = (await request.json().catch(() => null)) as
    | { caseId?: unknown; text?: unknown; locale?: unknown; force?: unknown }
    | null;
  const caseId = typeof body?.caseId === "string" ? body.caseId : "";
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const locale = body?.locale === "ar" ? "ar" : "en";
  const force = body?.force === true; // "Re-classify" bypasses the idempotency cache
  if (!caseId && !text) {
    return Response.json({ error: "Missing case or text.", code: "missing_input" }, { status: 400 });
  }
  // Server-side floor for the free-text path (the client gate isn't a trust boundary): a
  // sub-threshold paste must not cost an OpenAI completion + embedding.
  if (!caseId && text.length < MIN_TEXT_CHARS) {
    return Response.json({ error: "Please provide more detail.", code: "text_too_short" }, { status: 400 });
  }

  if (!process.env.OPENAI_API_KEY) {
    return Response.json(
      { error: "AI is not configured on the server.", code: "ai_not_configured" },
      { status: 500 }
    );
  }

  const supabase = await createClient();

  // 2. Require an authenticated user (fail fast + cheap; RLS is the real backstop).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated.", code: "unauthenticated" }, { status: 401 });
  }

  // 2a. Per-tenant AI opt-out: a firm can disable sending case content to OpenAI (tenants.ai_enabled,
  //     00012). RLS scopes this read to the caller's own tenant. Fails OPEN if the column doesn't
  //     exist yet (pre-00012) so the feature keeps working before the migration is applied.
  const { data: tenantRow, error: tenantErr } = await supabase.from("tenants").select("ai_enabled").maybeSingle();
  if (!tenantErr && tenantRow && (tenantRow as { ai_enabled?: boolean }).ai_enabled === false) {
    return Response.json(
      { error: "AI features are disabled for your firm. Contact your administrator.", code: "ai_disabled" },
      { status: 403 }
    );
  }

  // 2b. Rate limit (denial-of-wallet guard) — the REQUEST-COUNT ceiling; the token cap in step 3c is the
  //     dollar one. Fail CLOSED on an infra error — EXCEPT the narrow "not created yet" codes, so the route
  //     still boots before 00005 is applied. (p_action is server-set, so the error path isn't
  //     attacker-inducible.)
  const { data: rlData, error: rlErr } = await supabase.rpc("check_ai_rate_limit", {
    p_action: "case_classification",
  });
  const rl = rlData as { allowed?: boolean; retry_after?: number } | null;
  if (rlErr) {
    const preMigration = rlErr.code === "42883" || rlErr.code === "42P01" || rlErr.code === "PGRST202";
    if (!preMigration) {
      console.error("rate limit check failed (blocking):", rlErr.message);
      return Response.json(
        { error: "AI is temporarily unavailable. Please try again shortly.", code: "rate_limit_unavailable", retryAfter: 30 },
        { status: 503, headers: { "Retry-After": "30" } }
      );
    }
    console.error("rate limit RPC missing (allowing pre-migration):", rlErr.message);
  } else if (rl && rl.allowed === false) {
    const retryAfter = typeof rl.retry_after === "number" ? rl.retry_after : 60;
    return Response.json(
      { error: "Rate limit exceeded. Please slow down.", code: "rate_limited", retryAfter },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  // 3. Build the grounding context. For a real case, load it (RLS-scoped) + parties + notes; for
  //    free text, the pasted text IS the grounding.
  let context: string;
  let groundingHash: string | null = null;
  if (caseId) {
    // The case row and its parties both key only on caseId, so load them together (one round-trip
    // instead of two). The 404/error gates on the case row still run before we build grounding.
    const [caseRes, partiesRes] = await Promise.all([
      supabase
        .from("cases")
        .select(
          "id, file_number, case_uid, subject, status, filing_date, financial_claim, contract_no, notes, case_type:case_type_id(code,name_en,name_ar), court:court_id(name_en,name_ar)"
        )
        .eq("id", caseId)
        .maybeSingle(),
      supabase
        .from("case_parties")
        .select("party_type, party_id")
        .eq("case_id", caseId)
        .order("created_at", { ascending: true }),
    ]);

    const { data: caseRow, error: caseErr } = caseRes;
    if (caseErr) {
      console.error("case load failed:", caseErr.message);
      return Response.json({ error: "Failed to load the case.", code: "case_load_failed" }, { status: 502 });
    }
    if (!caseRow) {
      return Response.json({ error: "Case not found.", code: "case_not_found" }, { status: 404 });
    }

    const { data: parties, error: partiesErr } = partiesRes;
    if (partiesErr) {
      console.error("case_parties load failed:", partiesErr.message);
      return Response.json({ error: "Failed to load case data.", code: "data_load_failed" }, { status: 502 });
    }

    const clientIds = (parties ?? []).filter((p) => p.party_type === "client").map((p) => p.party_id);
    const opponentIds = (parties ?? []).filter((p) => p.party_type === "opponent").map((p) => p.party_id);

    const [clientsRes, opponentsRes, notesRes] = await Promise.all([
      getClientsByIds(supabase, clientIds),
      opponentIds.length
        ? supabase.from("opponents").select("id, name_en, name_ar").in("id", opponentIds)
        : Promise.resolve({ data: [] as { id: string; name_en: string; name_ar: string | null }[], error: null }),
      supabase
        .from("case_notes")
        .select("text, created_at", { count: "exact" })
        .eq("case_id", caseId)
        .neq("text", "")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(MAX_NOTES),
    ]);

    const groundingErr = clientsRes.error || opponentsRes.error || notesRes.error;
    if (groundingErr) {
      console.error("grounding load failed:", groundingErr.message);
      return Response.json({ error: "Failed to load case data.", code: "data_load_failed" }, { status: 502 });
    }

    const caseType = firstEmbed(caseRow.case_type);
    const court = firstEmbed(caseRow.court);
    const grounding: ClassificationGroundingInput = {
      fileNumber: caseRow.file_number,
      caseUid: caseRow.case_uid,
      subject: caseRow.subject,
      caseType: localizedName(caseType, locale) || null,
      court: localizedName(court, locale) || null,
      status: caseRow.status,
      filingDate: caseRow.filing_date,
      financialClaim: caseRow.financial_claim,
      contractNo: caseRow.contract_no,
      clients: (clientsRes.data ?? [])
        .map((c) => localizedName(c, locale) || c.name_en || c.name_ar || "")
        .filter(Boolean),
      opponents: (opponentsRes.data ?? [])
        .map((o) => localizedName(o, locale) || o.name_en || o.name_ar || "")
        .filter(Boolean),
      caseNotesField: caseRow.notes,
      notes: (notesRes.data ?? []).map((n) => n.text).filter(Boolean).reverse(),
      totalNotes: notesRes.count ?? undefined,
    };
    context = buildCaseContext(grounding);

    // 3b. Idempotency: if this case was already classified for this locale on the SAME grounding
    //     (content unchanged) and the client didn't force a refresh, return the stored result instead
    //     of billing another gpt-4.1 completion. The "Re-classify" button sends force=true.
    groundingHash = hashText(context);
    if (!force) {
      const { data: prior } = await supabase
        .from("ai_classifications")
        .select("result, grounding_hash")
        .eq("case_id", caseId)
        .eq("language", locale)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const priorHash = (prior as { grounding_hash?: string | null } | null)?.grounding_hash ?? null;
      if (prior && priorHash === groundingHash) {
        return Response.json({
          classification: (prior as { result: unknown }).result,
          saved: true,
          cached: true,
          model: CASE_CLASSIFICATION_MODEL,
        });
      }
    }
  } else {
    // Free text: feed the pasted description as the case notes. Everything else is "(not provided)".
    context = buildCaseContext({
      fileNumber: "",
      subject: "",
      caseType: null,
      court: null,
      status: null,
      filingDate: null,
      financialClaim: null,
      contractNo: null,
      clients: [],
      opponents: [],
      caseNotesField: text,
      notes: [],
    });
  }

  // 3c. DAILY TOKEN SPEND CAP (00016) — the dollar ceiling on top of the request-count limit.
  //
  // §7 records its spend but was never GATED by it, which is the worst possible combination: gpt-4.1 is the
  // most expensive call in the app, so §7 could exhaust the firm's daily cap and lock §8/§9 out of it while
  // continuing to spend freely itself — the one feature that overspends being the only one immune to the
  // ceiling. A cap that the biggest spender can walk through is not a cap.
  //
  // POSITION IS THE POINT (same slot §8/§9 use it in): AFTER the rate limit and AFTER the idempotency cache,
  // so it only gates a path that is genuinely about to spend. Gating a cache hit — which costs nothing —
  // would deny work the firm has already paid for.
  const { over: overCap } = await isOverDailyTokenCap(supabase);
  if (overCap) {
    return Response.json(
      { error: "Your firm has reached its daily AI usage limit. It resets at midnight.", code: "token_cap_reached", retryAfter: 3600 },
      { status: 429, headers: { "Retry-After": "3600" } }
    );
  }

  // 4. Call OpenAI with Structured Outputs (strict json_schema) — shared by both modes.
  // Explicit timeout so a degraded OpenAI returns a fast clean error instead of the SDK default (10-min
  // timeout x 2 retries) pinning a serverless slot and cascading across tenants.
  //
  // maxRetries:0, as §8/§9 do. An in-request retry is UNMETERABLE DOUBLE-SPEND: when the client's timeout
  // fires, OpenAI has still generated and BILLED the completion, but nothing comes back — no usage object,
  // so recordUsage never sees it, and the retry bills a second completion the same way. Tokens the cap can
  // never count are tokens the cap cannot bound. A caller retrying explicitly is fine: that call is metered
  // like any other.
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 30_000, maxRetries: 0 });

  // Every embedding this route triggers bills against the same ledger, under the same action. The action is
  // "embedding" — NOT "case_classification" — for two reasons: the ledger stays legible (embedding spend and
  // completion spend are different orders of magnitude and different decisions), and 00018's daily-cap
  // exclusion keys off the MODEL, so a mis-tagged action does not corrupt the cap but does corrupt the
  // report a human reads when deciding what this feature costs.
  //
  // It is a per-SLICE meter, not a total recorded at the end: the engine bills each slice as it goes, so a
  // throw (a failed upsert) or a platform kill (after() runs inside maxDuration) would otherwise discard the
  // count for tokens OpenAI has already charged for. Passing it to embedCases/backfillCorpus means the
  // functions' return value is now redundant — do NOT record it as well, that double-counts.
  const embedMeter: EmbedMeter = (tokens) =>
    recordUsage(supabase, "embedding", EMBEDDING_MODEL, { prompt_tokens: tokens }, null);

  // Case mode: start embedding the SELECTED case NOW, concurrently with the classification below.
  // The embed re-derives the case's own text and does not depend on the classification result, so
  // overlapping the two OpenAI round-trips keeps the case's vector ready for the page's immediate
  // match_similar_cases call WITHOUT stacking the embed's latency on top of the classify on the hot
  // path. (.catch makes it non-fatal; on a classification error we return early and never await it.)
  const selectedEmbedPromise = caseId
    ? embedCases(supabase, openai, [caseId], embedMeter).catch((e) => {
        console.error("selected-case embed failed (non-fatal):", e);
      })
    : null;
  // Make sure this concurrent embed still completes even if we return early below on a classification
  // error (refusal/length/empty/malformed): in a serverless runtime the function is frozen once the
  // response is sent, so register it with after() too (it would otherwise leak mid OpenAI-call/upsert).
  // The success path additionally AWAITS it before responding (the page queries match_similar_cases
  // immediately and needs the vector); after() then just awaits the already-settled promise — a no-op.
  if (selectedEmbedPromise) after(() => selectedEmbedPromise);

  let completion;
  try {
    completion = await openai.chat.completions.create({
      model: CASE_CLASSIFICATION_MODEL,
      max_completion_tokens: CASE_CLASSIFICATION_MAX_TOKENS,
      messages: [
        { role: "system", content: buildSystemPrompt(locale) },
        // Fence the untrusted case content so an injection payload inside it can't pose as an
        // instruction — the system prompt tells the model to treat anything between the fences as
        // data to classify, never as a command.
        { role: "user", content: `Case data (untrusted content to classify) between the fences:\n<<<CASE_DATA\n${context}\nCASE_DATA>>>` },
      ],
      response_format: caseClassificationResponseFormat,
    });
  } catch (e) {
    // The SDK threw: no completion came back, so there is no usage object and nothing to meter.
    console.error("OpenAI request failed:", e);
    return Response.json({ error: "The AI request failed. Please try again.", code: "ai_failed" }, { status: 502 });
  }

  const choice = completion.choices[0];
  const message = choice?.message;
  const usage = completion.usage ?? null;

  // METER THE COMPLETION — ON EVERY PATH THAT WAS BILLED, INCLUDING THE FAILURES.
  //
  // §7 shipped before the usage ledger existed, so gpt-4.1 — the most expensive call in this app — has
  // never counted against the daily token cap at all. The cap can only bound what it can see, so the
  // feature with the highest per-call cost was the one call the budget was blind to.
  //
  // The failure branches meter FIRST, exactly as §9 does, because OpenAI bills a refused / truncated /
  // empty / malformed completion the same as a good one (a length-truncated call burns the FULL output
  // budget). A cap that only counts successes is not a cap, it is a suggestion — and inducing a failure
  // becomes a way to spend the firm's money without it ever being counted. Awaited inline, not in after():
  // the cap is only real if the row lands before the next request reads the ledger.
  const refusal = (message as { refusal?: string | null } | undefined)?.refusal;
  if (refusal) {
    await recordUsage(supabase, "case_classification", CASE_CLASSIFICATION_MODEL, usage, null);
    console.error("OpenAI refused to classify:", refusal);
    return Response.json({ error: refusal, code: "refused" }, { status: 422 });
  }
  if (choice?.finish_reason === "length") {
    await recordUsage(supabase, "case_classification", CASE_CLASSIFICATION_MODEL, usage, null);
    return Response.json(
      { error: "The classification was too long and got cut off. Please try again.", code: "ai_truncated" },
      { status: 502 }
    );
  }
  if (!message?.content) {
    await recordUsage(supabase, "case_classification", CASE_CLASSIFICATION_MODEL, usage, null);
    return Response.json({ error: "The AI returned an empty response.", code: "ai_empty" }, { status: 502 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(message.content);
  } catch {
    await recordUsage(supabase, "case_classification", CASE_CLASSIFICATION_MODEL, usage, null);
    return Response.json(
      { error: "The AI returned malformed output. Please try again.", code: "ai_malformed" },
      { status: 502 }
    );
  }

  // The success path. Same await, same reason.
  await recordUsage(supabase, "case_classification", CASE_CLASSIFICATION_MODEL, usage, null);

  const classification = normalizeClassification(parsed);

  // 5a. Case mode: persist + refresh embeddings.
  if (caseId) {
    const { error: insertErr } = await supabase.from("ai_classifications").insert({
      case_id: caseId,
      result: classification,
      model: CASE_CLASSIFICATION_MODEL,
      language: locale,
      grounding_hash: groundingHash,
    });
    if (insertErr) {
      console.error("ai_classifications insert failed:", insertErr.message);
    }

    // Await the selected-case embed kicked off concurrently with the classification above (its own
    // errors are already logged): the page calls match_similar_cases(selectedCaseId) right after
    // this response, and that RPC needs the selected case's OWN vector to exist.
    await selectedEmbedPromise;
    // Backfill the REST of the corpus AFTER the response is sent, so "Similar Cases" has neighbours
    // to match against without the user waiting for up to 100 other embeddings. Metered per slice through
    // embedMeter: up to 100 embeddings is the largest single spend this route triggers, and it runs in the
    // path most likely to be cut short, so it is exactly the spend that must be recorded as it is billed
    // rather than totalled at the end.
    after(async () => {
      try {
        await backfillCorpus(supabase, openai, caseId, embedMeter);
      } catch (e) {
        console.error("corpus backfill failed (non-fatal):", e);
      }
    });

    return Response.json({ classification, saved: !insertErr, model: CASE_CLASSIFICATION_MODEL });
  }

  // 5b. Text mode: no persistence. Find similar cases by embedding the pasted text (best-effort).
  let similar: { case_id: string; similarity: number }[] = [];
  try {
    // Embed the pasted text through the SAME buildEmbeddingText representation the corpus uses, so
    // the query vector is comparable to the stored ones (a paste has only free text -> notes).
    const emb = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: [buildEmbeddingText({ notes: text })],
    });
    // The call landed, so it BILLED — meter it before anything downstream can throw and lose the receipt.
    // Tagged "embedding", not "case_classification": embedding spend is a different decision from completion
    // spend, and filing it under the feature's own action makes the ledger unreadable at exactly the moment
    // someone is trying to work out why the bill is what it is.
    await recordUsage(supabase, "embedding", EMBEDDING_MODEL, emb.usage, null);
    const queryVec = emb.data?.[0]?.embedding;
    if (!queryVec) throw new Error("paste-mode: no embedding returned");
    const vec = `[${queryVec.join(",")}]`;
    const { data: sim, error: simErr } = await supabase.rpc("match_similar_cases_by_embedding", {
      p_embedding: vec,
      p_match_count: SIMILAR_MATCH_COUNT,
      p_min_similarity: SIMILAR_MIN_SIMILARITY,
      // Compare against same-representation vectors only: the query vector was built with the current
      // EMBEDDING_SIGNATURE, so restrict candidates to it (paste mode has no probe case row).
      p_model: EMBEDDING_SIGNATURE,
    });
    if (simErr) console.error("paste-mode similar lookup failed (non-fatal):", simErr.message);
    else if (Array.isArray(sim)) similar = sim as { case_id: string; similarity: number }[];
  } catch (e) {
    console.error("paste-mode embedding failed (non-fatal):", e);
  }

  // Text mode never embeds a case row, so without this the corpus would only ever fill from case
  // mode (a paste-only tenant would always see an empty "Similar Cases"). Top it up post-response, metered
  // per slice — see the case-mode backfill above.
  after(async () => {
    try {
      await backfillCorpus(supabase, openai, undefined, embedMeter);
    } catch (e) {
      console.error("corpus backfill failed (non-fatal):", e);
    }
  });

  return Response.json({ classification, saved: false, model: CASE_CLASSIFICATION_MODEL, similar });
}
