/**
 * Bilingual primitives shared by every AI feature.
 *
 * These were written for §8 contract review and lived in contract-review.ts, but nothing about them is
 * contract-specific: any feature whose model output can quote the USER'S OWN content (an email §9, a
 * transcript §10/§11) faces the same two problems.
 *
 *   1. Text direction cannot come from the page locale once a block can hold either language.
 *   2. A "the source does not state this" sentinel must stay language-invariant in storage, or an Arabic
 *      placeholder gets treated as a real value.
 *
 * Hoisted here so an email feature does not have to import a contract module to lay out Arabic.
 */

const RE_LETTER = /\p{L}/u;
const RE_ARABIC = /\p{Script=Arabic}/u;
const RE_LATIN = /\p{Script=Latin}/u;

/** Text direction for a block whose language may differ from the page locale — a review opened on /en can
 *  hold Arabic clause text (kept verbatim, plus an Arabic suggested edit) and vice versa, so such a block
 *  must lay out by its own script or it renders against the grain. Use this ONLY for content whose language
 *  is not pinned to the page (contract wording, an email body, stored rows from other records, verbatim
 *  extracted values); text that always follows the page locale (annotations, summaries, titles, suggested
 *  actions) should just inherit the page direction, since a bare script-majority can flip page-language
 *  commentary that quotes a long foreign passage.
 *
 *  Counts LETTERS ONLY, by Unicode script, in a single pass: Arabic-Indic digits, Arabic punctuation, and a
 *  stray BOM are NOT letters and never tip the count (so a digits/punctuation-only value returns undefined
 *  and inherits the page direction). Returns "rtl" when Arabic letters outnumber Latin, "ltr" when Latin is
 *  at least equal, undefined when there are no letters at all. */
export function contentDir(text: string | null | undefined): "rtl" | "ltr" | undefined {
  if (!text) return undefined;
  let arabic = 0;
  let latin = 0;
  for (const ch of text) {
    if (!RE_LETTER.test(ch)) continue;
    if (RE_ARABIC.test(ch)) arabic++;
    else if (RE_LATIN.test(ch)) latin++;
  }
  if (arabic === 0 && latin === 0) return undefined;
  return arabic > latin ? "rtl" : "ltr";
}

/** BCP-47 language of a block whose language may differ from the page locale — the `lang` companion to
 *  contentDir, for the same "language of parts" reason (WCAG 3.1.2 Language of Parts, AA): a screen reader
 *  must switch its speech engine to Arabic for an Arabic name / matter subject / quoted passage rendered on
 *  /en (and to English for the mirror case), or it reads the load-bearing facts as mispronounced gibberish.
 *  Same script-majority rule and same usage constraint as contentDir — apply ONLY to source content, never to
 *  page-locale commentary. Returns undefined for a letterless value so the attribute is omitted and the block
 *  inherits the page lang. */
export function contentLang(text: string | null | undefined): "ar" | "en" | undefined {
  const dir = contentDir(text);
  return dir === "rtl" ? "ar" : dir === "ltr" ? "en" : undefined;
}

/** Canonical "the source does not state this" sentinel. Stored values are ALWAYS this English literal so
 *  comparison/merge stays language-invariant; the UI localizes it at render via displayNotStated (never
 *  store a localized placeholder — an untranslated equality check would then treat it as a real value). */
export const NOT_STATED = "(not stated)";

/** Values that mean "the source does not state this". The model is asked to return the English literal even
 *  on /ar, but the Arabic language rule can make it translate the placeholder anyway, so we also recognize
 *  common Arabic spellings. Without this an Arabic placeholder is treated as a REAL value. */
const NOT_STATED_VARIANTS = new Set<string>([
  "(not stated)",
  "not stated",
  "غير مذكور",
  "غير محدد",
  "غير متوفر",
  "غير متاح",
  "لم يذكر",
  "لم يُذكر",
]);

/** True if a value is empty or a "not stated" placeholder in either language (surrounding brackets/quotes
 *  and Arabic tatweel are stripped before matching). */
export function isNotStated(v: string): boolean {
  const s = v
    .trim()
    .replace(/^[("'«»“”]+|[)"'«»“”]+$/g, "")
    .replace(/ـ/g, "")
    .trim();
  return s.length === 0 || NOT_STATED_VARIANTS.has(s);
}

/** Localize the not-stated sentinel for DISPLAY. The stored value is always the English literal, so an
 *  Arabic UI must map it to a localized label here rather than leak "(not stated)" into Arabic. */
export function displayNotStated(value: string, notStatedLabel: string): string {
  return value === NOT_STATED ? notStatedLabel : value;
}

/** Sanitize a string for use in a download filename. \w is ASCII-only, so an Arabic name collapses to a
 *  single "_" and every Arabic download collides — match Unicode letters/digits instead. */
export function safeFilename(name: string, fallback: string): string {
  const cleaned = name.replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "");
  return cleaned.length > 0 ? cleaned : fallback;
}
