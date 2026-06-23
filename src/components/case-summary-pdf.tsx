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
  title: { fontSize: 18, fontWeight: "bold", marginBottom: 2, color: "#000" },
  fileNo: { fontSize: 9, color: "#9ca3af", marginBottom: 10 },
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
  listItem: { fontSize: 9.5, color: "#374151", marginBottom: 3 },
  lawRow: { marginBottom: 5 },
  lawTitle: { fontSize: 9.5, fontWeight: "bold", color: "#111827" },
  lawArticle: { fontSize: 9, color: "#6b7280" },
  lawRelevance: { fontSize: 9, color: "#4b5563" },
  riskHeader: { fontSize: 10, fontWeight: "bold", marginBottom: 3 },
  riskRow: { flexDirection: "row", alignItems: "flex-start", gap: 4, marginBottom: 3 },
  timelineItem: { flexDirection: "row", alignItems: "flex-start", gap: 4, marginBottom: 3 },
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

function CaseSummaryDocument({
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

  return (
    <Document title={`${labels.pdfTitle} — ${meta.fileNumber}`}>
      <Page size="A4" style={pageStyle}>
        <Text style={styles.title}>{labels.pdfTitle}</Text>
        <Text style={styles.fileNo}>{meta.fileNumber}</Text>

        <View style={styles.metaBox}>
          <Text style={styles.metaLine}>{meta.subject}</Text>
          <Text style={styles.metaLine}>
            {[meta.client, meta.court, meta.caseType, meta.status, meta.filingDate]
              .filter(Boolean)
              .join("  ·  ")}
          </Text>
        </View>

        <Text style={styles.disclaimer}>
          {labels.disclaimer} {labels.riskEstimate}
        </Text>

        {!!analysis.executiveSummary && (
          <Section title={labels.executiveSummary}>
            <Text style={styles.paragraph}>{analysis.executiveSummary}</Text>
          </Section>
        )}

        {analysis.keyFacts.length > 0 && (
          <Section title={labels.keyFacts}>
            {analysis.keyFacts.map((f, i) => (
              <Text key={i} style={styles.listItem}>
                {i + 1}. {f}
              </Text>
            ))}
          </Section>
        )}

        {analysis.legalIssues.length > 0 && (
          <Section title={labels.legalIssues}>
            {analysis.legalIssues.map((s, i) => (
              <Text key={i} style={styles.listItem}>
                • {s}
              </Text>
            ))}
          </Section>
        )}

        {analysis.relevantLaws.length > 0 && (
          <Section title={labels.relevantLaws}>
            {analysis.relevantLaws.map((l, i) => (
              <View key={i} style={styles.lawRow}>
                <Text style={styles.lawTitle}>{l.law}</Text>
                {!!l.article && <Text style={styles.lawArticle}>{l.article}</Text>}
                {!!l.relevance && <Text style={styles.lawRelevance}>{l.relevance}</Text>}
              </View>
            ))}
          </Section>
        )}

        {(!!analysis.currentStatus || analysis.nextSteps.length > 0) && (
          <Section title={labels.statusNextSteps}>
            {!!analysis.currentStatus && <Text style={styles.paragraph}>{analysis.currentStatus}</Text>}
            {analysis.nextSteps.map((s, i) => (
              <Text key={i} style={styles.listItem}>
                {stepArrow} {s}
              </Text>
            ))}
          </Section>
        )}

        <Section title={labels.riskAssessment}>
          <Text style={styles.riskHeader}>
            {labels.riskLevel} · {labels.scoreLabel}: {analysis.riskAssessment.score}/100
          </Text>
          {!!analysis.riskAssessment.summary && (
            <Text style={styles.paragraph}>{analysis.riskAssessment.summary}</Text>
          )}
          {analysis.riskAssessment.risks.map((r, i) => (
            <View key={i} style={styles.riskRow}>
              <View style={[styles.dot, { backgroundColor: severityColor(r.severity) }]} />
              <Text style={styles.listItem}>{r.risk}</Text>
            </View>
          ))}
        </Section>

        {analysis.timeline.length > 0 && (
          <Section title={labels.timeline}>
            {analysis.timeline.map((e, i) => (
              <View key={i} style={styles.timelineItem}>
                <View style={[styles.dot, { backgroundColor: timelineColor(e.type) }]} />
                <View>
                  <Text style={styles.timelineDate}>{e.date}</Text>
                  <Text style={styles.timelineEvent}>{e.event}</Text>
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
