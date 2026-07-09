// Client-side redline/findings PDF export for a contract review, built with @react-pdf/renderer.
//
// DYNAMICALLY imported by the page (only on "Export Suggestions") so the heavy PDF library never
// bloats the initial load. Arabic is the hard part (see the §6 case-summary PDF): @react-pdf ships
// only Latin fonts and does NOT propagate the page's RTL base direction down to <Text>, so we register
// IBM Plex Sans Arabic and set direction:"rtl" explicitly on every Arabic text block, put list markers
// in their own <Text> with a row-reverse row, and render always-Latin runs (clause numbers) LTR.

import { Document, Page, Text, View, StyleSheet, Font, pdf } from "@react-pdf/renderer";
import { displayOverviewValue, type ContractReview, type ClauseStatus } from "@/lib/ai/contract-review";

Font.register({
  family: "IBMPlexSansArabic",
  fonts: [
    { src: "/fonts/IBMPlexSansArabic-Regular.ttf", fontWeight: "normal" },
    { src: "/fonts/IBMPlexSansArabic-Bold.ttf", fontWeight: "bold" },
  ],
});
Font.registerHyphenationCallback((word) => [word]);

export interface ContractPdfLabels {
  pdfTitle: string;
  overview: string;
  overviewFields: {
    contractType: string;
    parties: string;
    term: string;
    totalValue: string;
    governingLaw: string;
    disputeResolution: string;
  };
  riskScore: string;
  redlineChanges: string;
  del: string;
  add: string;
  clauseReview: string;
  aiAnalysis: string;
  suggestedRevision: string;
  riskWarning: string;
  keyActions: string;
  clauseWord: string;
  disclaimer: string;
  notStated: string;
  truncatedNotice: string;
  statusLabels: Record<ClauseStatus, string>;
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
  title: { fontSize: 18, fontWeight: "bold", lineHeight: 1.2, color: "#000" },
  docName: { fontSize: 9, color: "#9ca3af", marginTop: 4, marginBottom: 12 },
  ltrInline: { direction: "ltr" as const },
  rtlText: { direction: "rtl" as const },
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
  truncated: {
    fontSize: 8.5,
    fontWeight: "bold",
    color: "#b91c1c",
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 4,
    padding: 6,
    marginBottom: 12,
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
  redlineBlock: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 4,
    padding: 8,
    marginBottom: 8,
  },
  redlineHeader: { fontSize: 9, fontWeight: "bold", color: "#111827", marginBottom: 4 },
  tagRow: { flexDirection: "row", alignItems: "flex-start", gap: 5, marginBottom: 3 },
  tagDel: { fontSize: 8, fontWeight: "bold", color: "#dc2626" },
  tagAdd: { fontSize: 8, fontWeight: "bold", color: "#059669" },
  redlineOriginal: { fontSize: 9, color: "#b91c1c", flex: 1 },
  redlineRevised: { fontSize: 9, color: "#047857", flex: 1 },
  redlineReason: { fontSize: 8.5, color: "#6b7280", marginTop: 3 },
  clauseBlock: { marginBottom: 8 },
  clauseHead: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 2 },
  clauseDot: { width: 6, height: 6, borderRadius: 3 },
  clauseTitle: { fontSize: 10, fontWeight: "bold", color: "#111827", flex: 1 },
  clauseStatus: { fontSize: 8, fontWeight: "bold" },
  clauseText: { fontSize: 9, color: "#4b5563", marginBottom: 2 },
  suggestBox: { fontSize: 9, color: "#047857", marginTop: 2 },
  riskWarnBox: { fontSize: 9, color: "#b91c1c", marginTop: 2 },
  listRow: { flexDirection: "row", alignItems: "flex-start", gap: 5, marginBottom: 3 },
  listMarker: { fontSize: 9.5 },
  listText: { fontSize: 9.5, color: "#374151", flex: 1 },
  dot: { width: 5, height: 5, borderRadius: 2.5, marginTop: 3.5 },
  // Label/value as SEPARATE blocks (never a bold <Text> nested inline inside Arabic text — that breaks
  // @react-pdf's Arabic shaping: it misplaces the bold run and drops joining letters, e.g. شركة -> كة).
  overviewItem: { marginBottom: 5 },
  overviewLabel: { fontSize: 8.5, fontWeight: "bold", color: "#6b7280", marginBottom: 1 },
  overviewValue: { fontSize: 10, color: "#111827" },
  suggestLabel: { fontSize: 9, fontWeight: "bold", color: "#047857", marginTop: 3, marginBottom: 1 },
  riskWarnLabel: { fontSize: 9, fontWeight: "bold", color: "#b91c1c", marginTop: 3, marginBottom: 1 },
});

const STATUS_COLOR: Record<ClauseStatus, string> = {
  approved: "#10b981",
  "needs-revision": "#f59e0b",
  critical: "#ef4444",
};
const STATUS_TEXT_COLOR: Record<ClauseStatus, string> = {
  approved: "#059669",
  "needs-revision": "#d97706",
  critical: "#dc2626",
};
const SEVERITY_COLOR: Record<string, string> = { high: "#ef4444", medium: "#f59e0b", low: "#10b981" };
const severityColor = (s: string) => SEVERITY_COLOR[s] ?? "#9ca3af";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  // No wrap={false}: let long sections paginate instead of being clipped.
  return (
    <View>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function ContractReviewDocument({
  review,
  documentName,
  labels,
  locale,
  truncated,
}: {
  review: ContractReview;
  documentName: string;
  labels: ContractPdfLabels;
  locale: string;
  truncated?: boolean;
}) {
  const isRtl = locale === "ar";
  const align = isRtl ? "right" : "left";
  const pageStyle = {
    ...styles.page,
    direction: (isRtl ? "rtl" : "ltr") as "rtl" | "ltr",
    textAlign: align as "right" | "left",
  };
  const rtl = isRtl ? [styles.rtlText] : [];
  const rowDir = { flexDirection: (isRtl ? "row-reverse" : "row") as "row" | "row-reverse" };

  const ov = review.overview;
  const nv = (v: string) => displayOverviewValue(v, labels.notStated);
  const overviewLines: { label: string; value: string }[] = [
    { label: labels.overviewFields.contractType, value: nv(ov.contractType) },
    { label: labels.overviewFields.parties, value: nv(ov.parties) },
    { label: labels.overviewFields.term, value: nv(ov.term) },
    { label: labels.overviewFields.totalValue, value: nv(ov.totalValue) },
    { label: labels.overviewFields.governingLaw, value: nv(ov.governingLaw) },
    { label: labels.overviewFields.disputeResolution, value: nv(ov.disputeResolution) },
  ];

  return (
    <Document title={`${labels.pdfTitle} — ${documentName}`}>
      <Page size="A4" style={pageStyle}>
        <Text style={styles.title}>{labels.pdfTitle}</Text>
        <Text style={styles.docName}>{documentName}</Text>

        <View style={styles.metaBox}>
          <Text style={[styles.metaLine, ...rtl]}>
            {labels.riskScore}: {review.riskScore}/100
          </Text>
        </View>

        <Text style={[styles.disclaimer, ...rtl]}>{labels.disclaimer}</Text>
        {truncated && <Text style={[styles.truncated, ...rtl]}>{labels.truncatedNotice}</Text>}

        <Section title={labels.overview}>
          {overviewLines.map((l, i) => (
            <View key={i} style={styles.overviewItem}>
              <Text style={[styles.overviewLabel, ...rtl]}>{l.label}</Text>
              <Text style={[styles.overviewValue, ...rtl]}>{l.value}</Text>
            </View>
          ))}
        </Section>

        {review.redlines.length > 0 && (
          <Section title={labels.redlineChanges}>
            {review.redlines.map((r, i) => (
              <View key={i} style={styles.redlineBlock}>
                {/* "Clause N" with a localized label, rendered in the page direction (an Arabic clause
                    reference must NOT be forced LTR). */}
                <Text style={[styles.redlineHeader, ...rtl]}>
                  {labels.clauseWord} {r.clause}
                </Text>
                <View style={[styles.tagRow, rowDir]}>
                  <Text style={styles.tagDel}>{labels.del}</Text>
                  <Text style={[styles.redlineOriginal, ...rtl]}>{r.original}</Text>
                </View>
                <View style={[styles.tagRow, rowDir]}>
                  <Text style={styles.tagAdd}>{labels.add}</Text>
                  <Text style={[styles.redlineRevised, ...rtl]}>{r.revised}</Text>
                </View>
                {!!r.reason && <Text style={[styles.redlineReason, ...rtl]}>{r.reason}</Text>}
              </View>
            ))}
          </Section>
        )}

        {review.clauses.length > 0 && (
          <Section title={labels.clauseReview}>
            {review.clauses.map((c, i) => (
              <View key={i} style={styles.clauseBlock}>
                <View style={[styles.clauseHead, rowDir]}>
                  <View style={[styles.clauseDot, { backgroundColor: STATUS_COLOR[c.status] }]} />
                  <Text style={[styles.clauseTitle, ...rtl]}>{c.title}</Text>
                  <Text style={[styles.clauseStatus, { color: STATUS_TEXT_COLOR[c.status] }]}>
                    {labels.statusLabels[c.status]}
                  </Text>
                </View>
                {!!c.annotation && <Text style={[styles.clauseText, ...rtl]}>{c.annotation}</Text>}
                {!!c.suggestedEdit && (
                  <View>
                    <Text style={[styles.suggestLabel, ...rtl]}>{labels.suggestedRevision}</Text>
                    <Text style={[styles.suggestBox, ...rtl]}>{c.suggestedEdit}</Text>
                  </View>
                )}
                {!!c.riskNote && (
                  <View>
                    <Text style={[styles.riskWarnLabel, ...rtl]}>{labels.riskWarning}</Text>
                    <Text style={[styles.riskWarnBox, ...rtl]}>{c.riskNote}</Text>
                  </View>
                )}
              </View>
            ))}
          </Section>
        )}

        {review.keyActions.length > 0 && (
          <Section title={labels.keyActions}>
            {review.keyActions.map((a, i) => (
              <View key={i} style={[styles.listRow, rowDir]}>
                <View style={[styles.dot, { backgroundColor: severityColor(a.severity) }]} />
                <Text style={[styles.listText, ...rtl]}>{a.action}</Text>
              </View>
            ))}
          </Section>
        )}
      </Page>
    </Document>
  );
}

/** Build the PDF and trigger a browser download. Called from the page on click. */
export async function downloadContractReviewPdf(opts: {
  review: ContractReview;
  documentName: string;
  labels: ContractPdfLabels;
  locale: string;
  fileName: string;
  truncated?: boolean;
}): Promise<void> {
  const blob = await pdf(
    <ContractReviewDocument
      review={opts.review}
      documentName={opts.documentName}
      labels={opts.labels}
      locale={opts.locale}
      truncated={opts.truncated}
    />
  ).toBlob();

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = opts.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Defer the revoke: a.click() hands the download off asynchronously; a synchronous revoke can abort
  // the download in Firefox/Safari.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
