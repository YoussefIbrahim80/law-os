// Client-side PDF export for a generated case summary, built with @react-pdf/renderer.
//
// This module is DYNAMICALLY imported by the page (only when the user clicks
// "Export PDF") so the heavy PDF library never bloats the initial page load.
//
// Arabic note: @react-pdf ships only Latin fonts, so Arabic would render as empty
// boxes. We register IBM Plex Sans Arabic (which also covers Latin) and flip the
// page direction to RTL for Arabic. Glyph shaping in PDFs is worth eyeballing.

import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
  pdf,
} from "@react-pdf/renderer";
import type { CaseAnalysis } from "@/lib/ai/case-summary";

// Register once at module load (this module is only loaded on demand).
Font.register({
  family: "IBMPlexSansArabic",
  fonts: [
    { src: "/fonts/IBMPlexSansArabic-Regular.ttf", fontWeight: "normal" },
    { src: "/fonts/IBMPlexSansArabic-Bold.ttf", fontWeight: "bold" },
  ],
});
// Disable word hyphenation (it mangles Arabic and is undesirable for legal text).
Font.registerHyphenationCallback((word) => [word]);

export interface PdfMeta {
  fileNumber: string;
  subject: string;
  client: string;
  court: string;
  caseType: string;
  status: string;
  filingDate: string;
}

export interface PdfLabels {
  pdfTitle: string;
  executiveSummary: string;
  keyFacts: string;
  legalIssues: string;
  relevantLaws: string;
  statusNextSteps: string;
  riskAssessment: string;
  timeline: string;
  riskLevel: string; // already-localised "High Risk" / "Medium Risk" / "Low Risk"
  scoreLabel: string; // e.g. "Strength score"
  disclaimer: string;
  riskEstimate: string;
}

const styles = StyleSheet.create({
  page: {
    paddingVertical: 36,
    paddingHorizontal: 40,
    fontFamily: "IBMPlexSansArabic",
    fontSize: 10,
    color: "#1f2937",
    lineHeight: 1.5,
  },
  // Explicit lineHeight (the page sets 1.5, which over-tall a heading and let the
  // big title's box crowd the file number underneath it) + real clearance below.
  title: { fontSize: 18, fontWeight: "bold", lineHeight: 1.2, color: "#000" },
  fileNo: { fontSize: 9, color: "#9ca3af", marginTop: 4, marginBottom: 12 },
  metaBox: {
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 4,
    padding: 8,
    marginBottom: 8,
  },
  metaLine: { fontSize: 9, color: "#374151", marginBottom: 2 },
  metaLabel: { fontWeight: "bold" },
  // Forces left-to-right for an inline date/number inside an RTL line so bidi does not
  // reorder it (e.g. "2024-02-20" -> "20-02-2024"). direction:ltr is a real bidi base,
  // not an injected control char, so nothing renders as a stray glyph.
  ltrInline: { direction: "ltr" as const },
  disclaimer: {
    fontSize: 8,
    color: "#92400e",
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 4,
    padding: 6,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#000",
    marginTop: 12,
    marginBottom: 5,
    textTransform: "uppercase",
  },
  paragraph: { fontSize: 10, color: "#374151", marginBottom: 4 },
  // List rows put the marker (number/bullet/arrow) in a SEPARATE element from the
  // text. Inlining "1. {text}" inside one Text mixed an LTR marker into RTL Arabic and
  // the bidi algorithm scrambled the order + punctuation. The row's flexDirection is
  // flipped for RTL so the marker sits on the right (the start of the line).
  listRow: { flexDirection: "row", alignItems: "flex-start", gap: 5, marginBottom: 3 },
  listMarker: { fontSize: 9.5, color: "#374151" },
  listText: { fontSize: 9.5, color: "#374151", flex: 1 },
  // A flex row does not propagate the page's RTL base direction to its child Text, so
  // Arabic text in a row falls back to LTR and its trailing full stop jumps to the wrong
  // (start) side. Set the base direction explicitly on the row's text for RTL.
  rtlText: { direction: "rtl" as const },
  lawRow: { marginBottom: 5 },
  lawTitle: { fontSize: 9.5, fontWeight: "bold", color: "#111827" },
  lawArticle: { fontSize: 9, color: "#6b7280" },
  lawRelevance: { fontSize: 9, color: "#4b5563" },
  riskHeader: { fontSize: 10, fontWeight: "bold", marginBottom: 3 },
  riskRow: { flexDirection: "row", alignItems: "flex-start", gap: 4, marginBottom: 3 },
  timelineItem: { flexDirection: "row", alignItems: "flex-start", gap: 4, marginBottom: 3 },
  timelineBody: { flex: 1 },
  timelineDate: { fontSize: 8.5, color: "#9ca3af" },
  timelineEvent: { fontSize: 9.5, color: "#374151" },
  dot: { width: 5, height: 5, borderRadius: 2.5, marginTop: 3.5 },
});

// Mirror the on-screen colour coding so the exported PDF keeps the per-risk
// severity and per-event type signal (otherwise the deliverable loses it).
const SEVERITY_COLOR: Record<string, string> = { high: "#ef4444", medium: "#f59e0b", low: "#10b981" };
const TIMELINE_COLOR: Record<string, string> = { filing: "#3b82f6", hearing: "#a855f7", order: "#f59e0b", milestone: "#9ca3af" };
const severityColor = (s: string) => SEVERITY_COLOR[s] ?? "#9ca3af";
const timelineColor = (ty: string) => TIMELINE_COLOR[ty] ?? "#9ca3af";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  // No wrap={false}: an unbounded list/table taller than a page would be clipped
  // (and silently lose content). Let long sections paginate naturally instead.
  return (
    <View>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

// A list row with the marker in its own Text. flexDirection is flipped for RTL so the
// marker lands on the right; the text Text keeps its own bidi context so Arabic
// punctuation stays at the correct (left) end instead of being dragged by the marker.
function ListItem({ marker, text, isRtl }: { marker: string; text: string; isRtl: boolean }) {
  return (
    <View style={[styles.listRow, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
      <Text style={styles.listMarker}>{marker}</Text>
      <Text style={[styles.listText, ...(isRtl ? [styles.rtlText] : [])]}>{text}</Text>
    </View>
  );
}

export function CaseSummaryDocument({
  analysis,
  meta,
  labels,
  locale,
}: {
  analysis: CaseAnalysis;
  meta: PdfMeta;
  labels: PdfLabels;
  locale: string;
}) {
  const isRtl = locale === "ar";
  const align = isRtl ? "right" : "left";
  // Arrow glyphs are not auto-mirrored by the bidi algorithm, so flip by locale.
  const stepArrow = isRtl ? "←" : "→";
  const pageStyle = { ...styles.page, direction: (isRtl ? "rtl" : "ltr") as "rtl" | "ltr", textAlign: align as "right" | "left" };
  // @react-pdf does NOT propagate the page's RTL base direction down to Text elements,
  // so a Text's trailing full stop ends up at the start (right). Spread `...rtl` into
  // every Arabic text block to set the base direction explicitly. (Empty in LTR.)
  const rtl = isRtl ? [styles.rtlText] : [];

  return (
    <Document title={`${labels.pdfTitle} — ${meta.fileNumber}`}>
      <Page size="A4" style={pageStyle}>
        <Text style={styles.title}>{labels.pdfTitle}</Text>
        <Text style={styles.fileNo}>{meta.fileNumber}</Text>

        <View style={styles.metaBox}>
          <Text style={[styles.metaLine, ...rtl]}>{meta.subject}</Text>
          <Text style={[styles.metaLine, ...rtl]}>
            {[meta.client, meta.court, meta.caseType, meta.status].filter(Boolean).join("  ·  ")}
          </Text>
          {/* The date is its OWN standalone Text marked LTR, so bidi keeps it as
              "2024-02-20" instead of reordering it to "20-02-2024" inside the RTL line. */}
          {meta.filingDate ? <Text style={[styles.metaLine, styles.ltrInline]}>{meta.filingDate}</Text> : null}
        </View>

        <Text style={[styles.disclaimer, ...rtl]}>
          {labels.disclaimer} {labels.riskEstimate}
        </Text>

        {!!analysis.executiveSummary && (
          <Section title={labels.executiveSummary}>
            <Text style={[styles.paragraph, ...rtl]}>{analysis.executiveSummary}</Text>
          </Section>
        )}

        {analysis.keyFacts.length > 0 && (
          <Section title={labels.keyFacts}>
            {analysis.keyFacts.map((f, i) => (
              <ListItem key={i} marker={`${i + 1}.`} text={f} isRtl={isRtl} />
            ))}
          </Section>
        )}

        {analysis.legalIssues.length > 0 && (
          <Section title={labels.legalIssues}>
            {analysis.legalIssues.map((s, i) => (
              <ListItem key={i} marker="•" text={s} isRtl={isRtl} />
            ))}
          </Section>
        )}

        {analysis.relevantLaws.length > 0 && (
          <Section title={labels.relevantLaws}>
            {analysis.relevantLaws.map((l, i) => (
              <View key={i} style={styles.lawRow}>
                <Text style={[styles.lawTitle, ...rtl]}>{l.law}</Text>
                {!!l.article && <Text style={[styles.lawArticle, ...rtl]}>{l.article}</Text>}
                {!!l.relevance && <Text style={[styles.lawRelevance, ...rtl]}>{l.relevance}</Text>}
              </View>
            ))}
          </Section>
        )}

        {(!!analysis.currentStatus || analysis.nextSteps.length > 0) && (
          <Section title={labels.statusNextSteps}>
            {!!analysis.currentStatus && <Text style={[styles.paragraph, ...rtl]}>{analysis.currentStatus}</Text>}
            {analysis.nextSteps.map((s, i) => (
              <ListItem key={i} marker={stepArrow} text={s} isRtl={isRtl} />
            ))}
          </Section>
        )}

        <Section title={labels.riskAssessment}>
          <Text style={[styles.riskHeader, ...rtl]}>
            {labels.riskLevel} · {labels.scoreLabel}: {analysis.riskAssessment.score}/100
          </Text>
          {!!analysis.riskAssessment.summary && (
            <Text style={[styles.paragraph, ...rtl]}>{analysis.riskAssessment.summary}</Text>
          )}
          {analysis.riskAssessment.risks.map((r, i) => (
            <View key={i} style={[styles.riskRow, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
              <View style={[styles.dot, { backgroundColor: severityColor(r.severity) }]} />
              <Text style={[styles.listText, ...(isRtl ? [styles.rtlText] : [])]}>{r.risk}</Text>
            </View>
          ))}
        </Section>

        {analysis.timeline.length > 0 && (
          <Section title={labels.timeline}>
            {analysis.timeline.map((e, i) => (
              <View key={i} style={[styles.timelineItem, { flexDirection: isRtl ? "row-reverse" : "row" }]}>
                <View style={[styles.dot, { backgroundColor: timelineColor(e.type) }]} />
                <View style={styles.timelineBody}>
                  <Text style={styles.timelineDate}>{e.date}</Text>
                  <Text style={[styles.timelineEvent, ...(isRtl ? [styles.rtlText] : [])]}>{e.event}</Text>
                </View>
              </View>
            ))}
          </Section>
        )}
      </Page>
    </Document>
  );
}

/** Build the PDF and trigger a browser download. Called from the page on click. */
export async function downloadCaseSummaryPdf(opts: {
  analysis: CaseAnalysis;
  meta: PdfMeta;
  labels: PdfLabels;
  locale: string;
  fileName: string;
}): Promise<void> {
  const blob = await pdf(
    <CaseSummaryDocument
      analysis={opts.analysis}
      meta={opts.meta}
      labels={opts.labels}
      locale={opts.locale}
    />
  ).toBlob();

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = opts.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Defer the revoke: a.click() hands the download off asynchronously, and revoking
  // the blob URL synchronously can abort it in Firefox/Safari.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
