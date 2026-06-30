// Shared contract for the §6 Case-Summaries AI feature.
//
// This module is imported by BOTH sides of the feature:
//   - the browser page (type-only: `import type { CaseAnalysis }`) so the UI and
//     the server agree on the exact shape, field names, and enum values;
//   - the server route handler, which also uses the JSON schema + prompt builders.
//
// Keeping the type, the OpenAI json_schema, and the prompt in one file is the
// guardrail against the "model returned `risks`, page reads `risk` -> blank panel"
// class of bug: the page state and the route response are typed from `CaseAnalysis`,
// and the model is forced to emit that exact schema via Structured Outputs.

/** The analysis the AI produces for a case. The case METADATA (file number,
 *  client, court, status, ...) is NOT here — it comes from the DB row. */
export interface CaseAnalysis {
  executiveSummary: string;
  keyFacts: string[];
  legalIssues: string[];
  relevantLaws: { law: string; article: string; relevance: string }[];
  currentStatus: string;
  nextSteps: string[];
  riskAssessment: {
    level: "high" | "medium" | "low";
    /** 0-100 estimate of the strength of the client's position (100 = strongest /
     *  lowest risk). A rough AI estimate, not legal advice. */
    score: number;
    summary: string;
    risks: { risk: string; severity: "high" | "medium" | "low" }[];
  };
  timeline: { date: string; event: string; type: "filing" | "hearing" | "order" | "milestone" }[];
}

/** Model tier per Youssef (16 Jun): gpt-4.1 for "thinking" tasks (summaries). */
export const CASE_SUMMARY_MODEL = "gpt-4.1";

/** A generous output cap so a fully-structured summary is never truncated mid-JSON
 *  (truncated JSON = unparseable). The prompt also caps list lengths; this headroom
 *  covers token-dense Arabic output. gpt-4.1's hard max output is 32,768; this is a
 *  cap, not a target — billing is for tokens actually produced. */
export const CASE_SUMMARY_MAX_TOKENS = 16000;

// The risk-score semantics intentionally match the existing UI's mock data, where a
// HIGH score went with LOW risk (e.g. score 91 -> "low"). So score = case strength.
const RISK_LEVELS = ["high", "medium", "low"] as const;
const SEVERITIES = ["high", "medium", "low"] as const;
const TIMELINE_TYPES = ["filing", "hearing", "order", "milestone"] as const;

/** The OpenAI Structured-Outputs json_schema. Strict mode rules (enforced by the
 *  API): every object lists ALL its keys in `required`, and every object sets
 *  `additionalProperties: false`. `minimum`/`maximum` are NOT allowed, so the
 *  0-100 score bound is enforced in the prompt + clamped in `normalizeAnalysis`. */
export const caseAnalysisJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "executiveSummary",
    "keyFacts",
    "legalIssues",
    "relevantLaws",
    "currentStatus",
    "nextSteps",
    "riskAssessment",
    "timeline",
  ],
  properties: {
    executiveSummary: { type: "string" },
    keyFacts: { type: "array", items: { type: "string" } },
    legalIssues: { type: "array", items: { type: "string" } },
    relevantLaws: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["law", "article", "relevance"],
        properties: {
          law: { type: "string" },
          article: { type: "string" },
          relevance: { type: "string" },
        },
      },
    },
    currentStatus: { type: "string" },
    nextSteps: { type: "array", items: { type: "string" } },
    riskAssessment: {
      type: "object",
      additionalProperties: false,
      required: ["level", "score", "summary", "risks"],
      properties: {
        level: { type: "string", enum: [...RISK_LEVELS] },
        score: { type: "number" },
        summary: { type: "string" },
        risks: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["risk", "severity"],
            properties: {
              risk: { type: "string" },
              severity: { type: "string", enum: [...SEVERITIES] },
            },
          },
        },
      },
    },
    timeline: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["date", "event", "type"],
        properties: {
          date: { type: "string" },
          event: { type: "string" },
          type: { type: "string", enum: [...TIMELINE_TYPES] },
        },
      },
    },
  },
} as const;

/** Ready-to-pass `response_format` for chat.completions.create. */
export const caseAnalysisResponseFormat = {
  type: "json_schema" as const,
  json_schema: {
    name: "case_analysis",
    strict: true,
    schema: caseAnalysisJsonSchema,
  },
};

/** The real, RLS-scoped case data the route gathers and passes as grounding. */
export interface CaseGroundingInput {
  fileNumber: string;
  caseUid?: string | null;
  subject: string;
  caseType?: string | null;
  court?: string | null;
  status?: string | null;
  filingDate?: string | null;
  financialClaim?: number | string | null;
  contractNo?: string | null;
  clients: string[];
  opponents: string[];
  caseNotesField?: string | null; // cases.notes free text
  notes: string[]; // case_notes rows (already capped to the newest MAX_NOTES by the route)
  /** The TRUE total number of case_notes for this case, even though `notes` only carries
   *  the newest MAX_NOTES. Lets the grounding state an accurate "showing X of Y" so the
   *  model knows the history is partial. Falls back to notes.length when absent. */
  totalNotes?: number;
}

function fieldOrUnknown(v: unknown): string {
  if (v === null || v === undefined) return "(not provided)";
  const s = String(v).trim();
  return s === "" ? "(not provided)" : s;
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  // Don't cut between a UTF-16 surrogate pair: if the last kept unit is a high
  // surrogate, its low surrogate sits at `max`, so slicing there would emit a lone
  // surrogate (a � replacement char) into the grounding. Drop the half pair instead.
  let end = max;
  const code = s.charCodeAt(end - 1);
  if (code >= 0xd800 && code <= 0xdbff) end -= 1;
  return s.slice(0, end) + "…";
}

// Bound how much free text we send. gpt-4.1's context window is huge, but there's
// no value in shipping an unbounded note history — it only inflates token cost.
const MAX_DESCRIPTION_CHARS = 4000;
/** The route should only fetch this many of the most recent notes (exported so the
 *  DB query LIMIT and this slice bound can't drift apart). */
export const MAX_NOTES = 30;
const MAX_NOTE_CHARS = 1000;
const MAX_TOTAL_NOTE_CHARS = 12000;

/** Turn the real case row into a labelled, grounded text block. The model is told
 *  to use ONLY this. Empty fields are shown as "(not provided)" so the model can
 *  flag missing information rather than invent it. */
export function buildCaseContext(input: CaseGroundingInput): string {
  const lines = [
    `File number: ${fieldOrUnknown(input.fileNumber)}`,
    `Case reference: ${fieldOrUnknown(input.caseUid)}`,
    `Subject: ${fieldOrUnknown(input.subject)}`,
    `Case type: ${fieldOrUnknown(input.caseType)}`,
    `Court: ${fieldOrUnknown(input.court)}`,
    `Status: ${fieldOrUnknown(input.status)}`,
    `Filing date: ${fieldOrUnknown(input.filingDate)}`,
    `Financial claim (AED): ${fieldOrUnknown(input.financialClaim)}`,
    `Contract number: ${fieldOrUnknown(input.contractNo)}`,
    `Client(s): ${input.clients.length ? input.clients.join(", ") : "(not provided)"}`,
    `Opponent(s): ${input.opponents.length ? input.opponents.join(", ") : "(not provided)"}`,
    `Case description / notes: ${truncate(fieldOrUnknown(input.caseNotesField), MAX_DESCRIPTION_CHARS)}`,
  ];
  if (input.notes.length) {
    lines.push("Case notes (chronological):");
    const recent = input.notes.slice(-MAX_NOTES);
    // Fill the character budget from the NEWEST notes backward. The latest hearings /
    // orders drive currentStatus + nextSteps, so on a note-heavy case they must never be
    // the ones dropped (the old forward fill consumed the budget on the OLDEST notes and
    // silently omitted the newest). We pick which notes fit here, then render them in
    // chronological order below so the model still reads them as a timeline.
    const texts = recent.map((n) => truncate(n, MAX_NOTE_CHARS));
    let used = 0;
    let firstKept = texts.length; // index of the oldest note that still fits the budget
    for (let i = texts.length - 1; i >= 0; i -= 1) {
      // Always include the newest note (i === last); for older ones, stop once full.
      if (i < texts.length - 1 && used + texts[i].length > MAX_TOTAL_NOTE_CHARS) break;
      used += texts[i].length;
      firstKept = i;
    }
    const shown = texts.length - firstKept;
    // State the ACCURATE "X of Y" so the model knows the history is partial. Y is the true
    // total (input.totalNotes), which can exceed what we render for two reasons: the route
    // only fetches the newest MAX_NOTES rows, and the character budget can drop more of the
    // oldest within those. Either way the NEWEST notes are the ones kept, so the model is
    // told it's seeing the most recent slice — never misled into assuming it has everything.
    const total = input.totalNotes ?? input.notes.length;
    if (total > shown) {
      lines.push(`  (showing the ${shown} most recent of ${total} notes; older ones omitted)`);
    }
    for (let i = firstKept; i < texts.length; i += 1) {
      lines.push(`  ${i - firstKept + 1}. ${texts[i]}`);
    }
  } else {
    lines.push("Case notes (chronological): (none)");
  }
  return lines.join("\n");
}

/** System prompt: grounding + safety + output language + the risk-score semantics. */
export function buildSystemPrompt(locale: string): string {
  const languageRule =
    locale === "ar"
      ? "Write ALL natural-language text in clear, grammatically correct, formal Modern Standard Arabic suitable for a legal document. Use correct spelling and hamza/alef forms (e.g. الأطراف، الإشعار، لا تزال، الأساس، مشروعية), correct gender and number agreement, and precise Arabic legal terminology; produce fluent prose a UAE lawyer would find natural and professional. Keep proper names (people, firms) as provided. This applies to: executiveSummary, keyFacts, legalIssues, every relevantLaws field, currentStatus, nextSteps, riskAssessment.summary, each risk, and every timeline.event and timeline.date."
      : "Write all natural-language text in English.";

  return [
    "You are a legal assistant helping a UAE lawyer. You produce a structured summary of a single litigation case.",
    "",
    "GROUNDING AND SAFETY (critical):",
    "- Use ONLY the information in the provided case data. Do NOT invent facts, parties, dates, amounts, or case events.",
    "- If a section cannot be supported by the provided data, say so plainly (e.g. note the missing information in executiveSummary or currentStatus) and return an empty array for list sections you cannot ground.",
    "- For relevantLaws you may reference well-established UAE statutes that clearly apply to this case TYPE, but never fabricate specific article numbers you are not confident about. When unsure, return an empty relevantLaws array rather than guessing.",
    "- This is a drafting aid, not legal advice.",
    "",
    "RISK FIELDS:",
    "- riskAssessment.score: an integer 0-100 estimating the strength of the client's position (100 = very strong, lowest risk; 0 = very weak, highest risk). It is a rough estimate.",
    "- riskAssessment.level: the overall litigation risk band derived from the score ('low' for a high score, 'high' for a low score, otherwise 'medium').",
    "",
    "CONCISENESS: executiveSummary <= 180 words; <= 8 keyFacts; <= 6 legalIssues; <= 6 nextSteps; <= 8 timeline entries; <= 5 risks.",
    "ENUMS: the fields riskAssessment.level, risks[].severity and timeline[].type must be the exact English keywords from the schema, regardless of the output language.",
    "",
    languageRule,
  ].join("\n");
}

function coerceEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Defensive normalisation of the model output. Structured Outputs already
 *  guarantees the shape, but this is belt-and-suspenders so the UI can NEVER
 *  crash on a bad enum or an out-of-range score (e.g. from an old persisted row). */
export function normalizeAnalysis(raw: unknown): CaseAnalysis {
  const r = (raw ?? {}) as Record<string, unknown>;
  const ra = (r.riskAssessment ?? {}) as Record<string, unknown>;

  // Default a missing score to a NEUTRAL 50 (0 would mean "weakest / highest risk"
  // and contradict the level). Only an actual finite number counts as present: a
  // persisted row with score: null must NOT slip through, because Number(null) === 0
  // is finite and would render an alarming red 0/100 "High Risk". Derive level FROM the
  // clamped score so the ring colour, the badge and the number can never disagree — the
  // prompt asks the model for this, but we enforce it rather than trust it.
  const score =
    typeof ra.score === "number" && Number.isFinite(ra.score)
      ? Math.max(0, Math.min(100, Math.round(ra.score)))
      : 50;
  const level: "high" | "medium" | "low" = score >= 67 ? "low" : score >= 34 ? "medium" : "high";

  const asStringArray = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

  return {
    executiveSummary: typeof r.executiveSummary === "string" ? r.executiveSummary : "",
    keyFacts: asStringArray(r.keyFacts),
    legalIssues: asStringArray(r.legalIssues),
    relevantLaws: Array.isArray(r.relevantLaws)
      ? (r.relevantLaws as Record<string, unknown>[]).map((l) => ({
          law: typeof l?.law === "string" ? l.law : "",
          article: typeof l?.article === "string" ? l.article : "",
          relevance: typeof l?.relevance === "string" ? l.relevance : "",
        }))
      : [],
    currentStatus: typeof r.currentStatus === "string" ? r.currentStatus : "",
    nextSteps: asStringArray(r.nextSteps),
    riskAssessment: {
      level,
      score,
      summary: typeof ra.summary === "string" ? ra.summary : "",
      risks: Array.isArray(ra.risks)
        ? (ra.risks as Record<string, unknown>[]).map((x) => ({
            risk: typeof x?.risk === "string" ? x.risk : "",
            severity: coerceEnum(x?.severity, SEVERITIES, "low"),
          }))
        : [],
    },
    timeline: Array.isArray(r.timeline)
      ? (r.timeline as Record<string, unknown>[]).map((e) => ({
          date: typeof e?.date === "string" ? e.date : "",
          event: typeof e?.event === "string" ? e.event : "",
          type: coerceEnum(e?.type, TIMELINE_TYPES, "milestone"),
        }))
      : [],
  };
}
