// Shared grounding helpers for the AI features.
//
// A feature turns its RLS-scoped case row (+ parties + notes) into a labelled text block the model
// is told to use as its ONLY source. The field formatting, the surrogate-safe truncation, and the
// newest-notes-first character budget are the genuinely reusable parts, hoisted here.
//
// CURRENT CONSUMERS: §7 case-classification (case-classification.ts) imports these. §6
// case-summaries (case-summary.ts) still keeps its OWN copies (truncate/fieldOrUnknown identical;
// its buildCaseContext is the same logic minus the label-override param) — it ships in a separate
// open PR and was deliberately left untouched on this branch to avoid a cross-PR change;
// a small follow-up (bundled with the next AI feature, where touching case-summary.ts is in scope)
// will point it here too. UNTIL THEN: a fix to the budget loop or the surrogate guard must be made
// in BOTH this file and case-summary.ts.
//
// Each feature still owns its OWN system prompt + output schema; only the grounding is shared.

/** The real, RLS-scoped case data a route gathers and passes as grounding. */
export interface GroundingInput {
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
  /** The TRUE total of case_notes even though `notes` carries only the newest MAX_NOTES, so the
   *  grounding can state an accurate "showing X of Y" and the model knows the history is partial.
   *  Falls back to notes.length when absent. */
  totalNotes?: number;
}

export function fieldOrUnknown(v: unknown): string {
  if (v === null || v === undefined) return "(not provided)";
  const s = String(v).trim();
  return s === "" ? "(not provided)" : s;
}

/** Surrogate-safe truncation: never slice between a UTF-16 surrogate pair. If the last kept unit
 *  is a high surrogate, its low surrogate sits at `max`, so slicing there would emit a lone
 *  surrogate (a � replacement char). Drop the half pair instead. */
export function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  let end = max;
  const code = s.charCodeAt(end - 1);
  if (code >= 0xd800 && code <= 0xdbff) end -= 1;
  return s.slice(0, end) + "…";
}

// Bound how much free text we send. The context windows are huge, but an unbounded note history
// only inflates token cost.
const MAX_DESCRIPTION_CHARS = 4000;
/** The route should only fetch this many of the most recent notes (exported so the DB query LIMIT
 *  and the slice bound here can't drift apart). */
export const MAX_NOTES = 30;
const MAX_NOTE_CHARS = 1000;
const MAX_TOTAL_NOTE_CHARS = 12000;

/** Per-feature overrides for the two lines whose wording differs between features: case-summaries
 *  states a neutral "Case type" / "Court"; case-classification warns the stored type may be wrong
 *  and may not be the right forum. Everything else is identical. */
export interface CaseContextLabels {
  caseType?: string;
  court?: string;
}

/** Turn the real case row into a labelled, grounded text block. The model is told to use ONLY
 *  this. Empty fields show as "(not provided)" so the model flags missing info rather than
 *  inventing it. The newest notes fill the character budget first (the latest hearings/orders
 *  drive the current picture, so on a note-heavy case they must never be the ones dropped), then
 *  render chronologically so the model still reads them as a timeline. */
export function buildCaseContext(input: GroundingInput, labels: CaseContextLabels = {}): string {
  const caseTypeLabel = labels.caseType ?? "Case type";
  const courtLabel = labels.court ?? "Court";
  const lines = [
    `File number: ${fieldOrUnknown(input.fileNumber)}`,
    `Case reference: ${fieldOrUnknown(input.caseUid)}`,
    `Subject: ${fieldOrUnknown(input.subject)}`,
    `${caseTypeLabel}: ${fieldOrUnknown(input.caseType)}`,
    `${courtLabel}: ${fieldOrUnknown(input.court)}`,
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
    const texts = recent.map((n) => truncate(n, MAX_NOTE_CHARS));
    let used = 0;
    let firstKept = texts.length; // index of the oldest note that still fits the budget
    for (let i = texts.length - 1; i >= 0; i -= 1) {
      // Always include the newest note (i === last); for older ones, stop once the budget is full.
      if (i < texts.length - 1 && used + texts[i].length > MAX_TOTAL_NOTE_CHARS) break;
      used += texts[i].length;
      firstKept = i;
    }
    const shown = texts.length - firstKept;
    // State the ACCURATE "X of Y": the NEWEST notes are the ones kept, so the model is told it's
    // seeing the most recent slice — never misled into assuming it has the full history.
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
