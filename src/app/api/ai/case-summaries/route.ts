// POST /api/ai/case-summaries
//
// Server-only route handler for the §6 Case-Summaries feature. It runs on the
// Node runtime (required by the OpenAI SDK) and is the ONLY place the OpenAI key
// is touched — the browser never sees it.
//
// Flow: authenticate -> load the case + its lookups/parties/notes via the SERVER
// Supabase client (so RLS scopes everything to the caller's tenant; you cannot
// summarise another firm's case) -> build a grounded prompt -> call gpt-4.1 with
// Structured Outputs -> normalise -> persist to ai_summaries -> return the analysis.

import OpenAI from "openai";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { localizedName } from "@/lib/supabase/queries";
import {
  CASE_SUMMARY_MODEL,
  CASE_SUMMARY_MAX_TOKENS,
  caseAnalysisResponseFormat,
  buildCaseContext,
  buildSystemPrompt,
  normalizeAnalysis,
  type CaseGroundingInput,
} from "@/lib/ai/case-summary";

export const runtime = "nodejs";

// An FK embed (case_type:case_type_id(...)) can come back as an object OR a
// single-element array depending on the relationship — normalise to one object.
type LookupEmbed = { name_en: string | null; name_ar: string | null } | null;
function one(embed: LookupEmbed | LookupEmbed[]): LookupEmbed {
  return Array.isArray(embed) ? (embed[0] ?? null) : embed;
}

export async function POST(request: NextRequest) {
  // 1. Parse + validate the request body.
  const body = (await request.json().catch(() => null)) as
    | { caseId?: unknown; locale?: unknown }
    | null;
  const caseId = typeof body?.caseId === "string" ? body.caseId : "";
  const locale = body?.locale === "ar" ? "ar" : "en";
  if (!caseId) {
    return Response.json({ error: "Missing caseId." }, { status: 400 });
  }

  if (!process.env.OPENAI_API_KEY) {
    return Response.json({ error: "AI is not configured on the server." }, { status: 500 });
  }

  const supabase = await createClient();

  // 2. Require an authenticated user (prevents anonymous calls from spending tokens;
  //    RLS would also block the data, but we fail fast and cheap here).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Not authenticated." }, { status: 401 });
  }

  // 2b. Rate limit (denial-of-wallet guard). The counter is atomic + persistent in
  //     Postgres so it holds across stateless serverless instances. Fail OPEN on an
  //     infra/RPC error: the action arg is server-set so an attacker cannot induce
  //     the error path, and this also lets the route work before 00005 is applied.
  const { data: rlData, error: rlErr } = await supabase.rpc("check_ai_rate_limit", {
    p_action: "case_summary",
  });
  const rl = rlData as { allowed?: boolean; retry_after?: number } | null;
  if (rlErr) {
    console.error("rate limit check failed (allowing):", rlErr.message);
  } else if (rl && rl.allowed === false) {
    const retryAfter = typeof rl.retry_after === "number" ? rl.retry_after : 60;
    return Response.json(
      { error: "Rate limit exceeded. Please slow down.", retryAfter },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  // 3. Load the case (RLS-scoped). A case from another tenant simply isn't returned.
  const { data: caseRow, error: caseErr } = await supabase
    .from("cases")
    .select(
      "id, file_number, case_uid, subject, status, filing_date, financial_claim, contract_no, notes, case_type:case_type_id(name_en,name_ar), court:court_id(name_en,name_ar)"
    )
    .eq("id", caseId)
    .maybeSingle();

  if (caseErr) {
    console.error("case load failed:", caseErr.message);
    return Response.json({ error: "Failed to load the case." }, { status: 400 });
  }
  if (!caseRow) {
    return Response.json({ error: "Case not found." }, { status: 404 });
  }

  // 4. Load parties (clients + opponents) and notes in parallel.
  const { data: parties, error: partiesErr } = await supabase
    .from("case_parties")
    .select("party_type, party_id")
    .eq("case_id", caseId)
    .order("created_at", { ascending: true });
  if (partiesErr) {
    console.error("case_parties load failed:", partiesErr.message);
    return Response.json({ error: "Failed to load case data." }, { status: 502 });
  }

  const clientIds = (parties ?? []).filter((p) => p.party_type === "client").map((p) => p.party_id);
  const opponentIds = (parties ?? []).filter((p) => p.party_type === "opponent").map((p) => p.party_id);

  const [clientsRes, opponentsRes, notesRes] = await Promise.all([
    clientIds.length
      ? supabase.from("clients").select("id, name_en, name_ar").in("id", clientIds)
      : Promise.resolve({ data: [] as { id: string; name_en: string; name_ar: string | null }[], error: null }),
    opponentIds.length
      ? supabase.from("opponents").select("id, name_en, name_ar").in("id", opponentIds)
      : Promise.resolve({ data: [] as { id: string; name_en: string; name_ar: string | null }[], error: null }),
    supabase.from("case_notes").select("text, created_at").eq("case_id", caseId).order("created_at", { ascending: true }),
  ]);

  // Distinguish a genuine read failure from a legitimately-empty result: only a
  // real error means we'd be grounding the model on an INCOMPLETE picture (silently
  // dropping the opponents or the whole notes history), so fail rather than fake it.
  const groundingErr = clientsRes.error || opponentsRes.error || notesRes.error;
  if (groundingErr) {
    console.error("grounding load failed:", groundingErr.message);
    return Response.json({ error: "Failed to load case data." }, { status: 502 });
  }

  // 5. Assemble the grounding input (localised labels so an Arabic summary gets
  //    Arabic court/type names; the free-text fields stay as the user entered them).
  const grounding: CaseGroundingInput = {
    fileNumber: caseRow.file_number,
    caseUid: caseRow.case_uid,
    subject: caseRow.subject,
    caseType: localizedName(one(caseRow.case_type), locale) || null,
    court: localizedName(one(caseRow.court), locale) || null,
    status: caseRow.status,
    filingDate: caseRow.filing_date,
    financialClaim: caseRow.financial_claim,
    contractNo: caseRow.contract_no,
    // Fall back to the other-language name so a party that only has name_ar (or
    // only name_en) is never silently dropped from the grounding.
    clients: (clientsRes.data ?? []).map((c) => localizedName(c, locale) || c.name_en || c.name_ar || "").filter(Boolean),
    opponents: (opponentsRes.data ?? []).map((o) => localizedName(o, locale) || o.name_en || o.name_ar || "").filter(Boolean),
    caseNotesField: caseRow.notes,
    notes: (notesRes.data ?? []).map((n) => n.text).filter(Boolean),
  };

  // 6. Call OpenAI with Structured Outputs (strict json_schema).
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  let completion;
  try {
    completion = await openai.chat.completions.create({
      model: CASE_SUMMARY_MODEL,
      max_completion_tokens: CASE_SUMMARY_MAX_TOKENS,
      messages: [
        { role: "system", content: buildSystemPrompt(locale) },
        { role: "user", content: `Case data:\n\n${buildCaseContext(grounding)}` },
      ],
      response_format: caseAnalysisResponseFormat,
    });
  } catch (e) {
    console.error("OpenAI request failed:", e);
    return Response.json({ error: "The AI request failed. Please try again." }, { status: 502 });
  }

  const choice = completion.choices[0];
  const message = choice?.message;

  // 7. Structured Outputs can return a safety `refusal` instead of JSON content.
  const refusal = (message as { refusal?: string | null } | undefined)?.refusal;
  if (refusal) {
    return Response.json({ error: refusal }, { status: 422 });
  }
  // A "length" finish means the JSON was cut off and won't parse.
  if (choice?.finish_reason === "length") {
    return Response.json({ error: "The summary was too long and got cut off. Please try again." }, { status: 502 });
  }
  if (!message?.content) {
    return Response.json({ error: "The AI returned an empty response." }, { status: 502 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(message.content);
  } catch {
    return Response.json({ error: "The AI returned malformed output. Please try again." }, { status: 502 });
  }

  const analysis = normalizeAnalysis(parsed);

  // 8. Persist (tenant_id + created_by are stamped by DB triggers/defaults). We do
  //    NOT throw away a good generation if the save fails — we return it with
  //    saved=false so the page can show it AND honestly warn it won't survive reload.
  const { error: insertErr } = await supabase.from("ai_summaries").insert({
    case_id: caseId,
    result: analysis,
    model: CASE_SUMMARY_MODEL,
    // Tag the language so the page can show the summary matching the page locale.
    // English and Arabic summaries for a case coexist as separate rows.
    language: locale,
  });
  if (insertErr) {
    console.error("ai_summaries insert failed:", insertErr.message);
  }

  return Response.json({ analysis, saved: !insertErr, model: CASE_SUMMARY_MODEL });
}
