import { contentDir, contentLang } from "@/lib/ai/bidi";

/**
 * Text laid out by ITS OWN script rather than by the page's.
 *
 * The rule this exists for (the §8 lesson): "AI output follows the page locale" is too coarse a model, and
 * so is "the page is RTL, therefore everything on it is". Content and commentary are different things.
 * A rule's text, a matter's subject, a party's name and a statutory citation belong to whichever language
 * they were written in, and that is frequently NOT the language of the interface reading them — a firm
 * working in Arabic still cites `Federal Decree-Law No. 42 of 2022` in Latin script, and a colleague on /en
 * still has to read a rule a teammate wrote in Arabic.
 *
 * Rendered bare, such a string inherits the page direction: trailing punctuation and bracketed article
 * numbers jump to the wrong end of the line, and a screen reader keeps its page-locale speech engine on text
 * it cannot pronounce (WCAG 3.1.2 Language of Parts). `contentDir`/`contentLang` decide from the letters in
 * the string itself.
 *
 * SHARED because it was not. This lived privately inside the court-rules page, so the case Deadlines tab —
 * rendering the very same two strings, `case_deadlines.title` and its citation — rendered them raw, and one
 * deadline read correctly on one screen and wrongly on the other. A rendering rule with one implementation
 * and two call sites only holds at the call site that has it.
 */
export function BidiText({
  text,
  className,
  as: As = "p",
  title,
}: {
  text: string;
  className?: string;
  as?: "p" | "span";
  title?: string;
}) {
  if (!text) return null;
  return (
    <As className={className} dir={contentDir(text)} lang={contentLang(text)} title={title}>
      {text}
    </As>
  );
}
