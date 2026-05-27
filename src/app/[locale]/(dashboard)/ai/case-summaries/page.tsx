"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import {
  FileText,
  Sparkles,
  Download,
  ChevronDown,
  ChevronUp,
  Clock,
  CheckCircle,
  AlertTriangle,
  Scale,
  BookOpen,
  ListOrdered,
  Shield,
  CalendarClock,
  ArrowRight,
  Zap,
  Hash,
  Target,
  FileDown,
  Loader2,
} from "lucide-react";

interface CaseSummary {
  id: string;
  fileNumber: string;
  subject: string;
  client: string;
  court: string;
  type: string;
  status: string;
  filingDate: string;
  generated: boolean;
  executiveSummary: string;
  keyFacts: string[];
  legalIssues: string[];
  relevantLaws: { law: string; article: string; relevance: string }[];
  currentStatus: string;
  nextSteps: string[];
  riskAssessment: {
    level: "high" | "medium" | "low";
    score: number;
    summary: string;
    risks: { risk: string; severity: "high" | "medium" | "low" }[];
  };
  timeline: { date: string; event: string; type: "filing" | "hearing" | "order" | "milestone" }[];
}

const caseSummaries: CaseSummary[] = [
  {
    id: "1",
    fileNumber: "CIV-2026-04218",
    subject: "Breach of Construction Contract — Al Reem Island Development",
    client: "Emirates Construction Group LLC",
    court: "Abu Dhabi Court of First Instance",
    type: "Civil — Contract Dispute",
    status: "Active",
    filingDate: "March 12, 2026",
    generated: true,
    executiveSummary:
      "Emirates Construction Group LLC ('ECG') has filed a civil claim against Horizon Developments PJSC for breach of a construction contract valued at AED 48 million for the Al Reem Island mixed-use development project. ECG alleges that Horizon failed to make progress payments for phases 3 and 4 of the project despite ECG completing 78% of the contracted scope. The total outstanding amount, including retention money, penalty interest, and variation orders, is claimed at AED 14.2 million. The defendant has counterclaimed AED 3.8 million for alleged construction defects and delays. Based on the engineering reports and contractual documentation, ECG holds a strong position with an estimated 73% probability of success. The case is currently at the evidence exchange stage, with the first substantive hearing scheduled for June 2026.",
    keyFacts: [
      "Construction contract executed on April 15, 2024, for AED 48 million covering design and build of a 22-story mixed-use tower on Al Reem Island, Abu Dhabi",
      "ECG completed 78% of contracted works per independent engineer's assessment (Certificate No. 12, dated January 2026)",
      "Horizon Developments ceased payment after Invoice #8 (October 2025), leaving AED 11.4 million in unpaid progress payments",
      "Variation orders #VO-003 through #VO-007, valued at AED 2.8 million, were approved by Horizon's project manager but remain unpaid",
      "Horizon issued a termination notice on February 1, 2026, citing alleged delays — however, the project was ahead of the contractual milestone schedule",
      "Independent structural engineer report confirms no construction defects at the claimed locations",
      "ECG served a formal payment demand notice per Clause 14.7 of the contract on December 15, 2025, giving 28 days to cure the breach",
      "Total claim: AED 11.4M (unpaid invoices) + AED 2.8M (variation orders) = AED 14.2M plus 9% contractual interest",
    ],
    legalIssues: [
      "Whether Horizon's failure to make progress payments constitutes a material breach under Clause 14.6 of the contract",
      "Validity of Horizon's termination notice under UAE Civil Code Article 267 — was there a legitimate ground?",
      "Enforceability of the variation orders absent formal written approval from the client's authorized representative",
      "Quantum of damages: whether contractual interest at 9% per annum or statutory rate applies",
      "Horizon's counterclaim for construction defects: admissibility of the defendant's expert report vs. independent assessment",
      "Application of the 'pay-when-paid' clause in the subcontractor chain and its effect on direct claims",
    ],
    relevantLaws: [
      {
        law: "UAE Civil Code (Federal Law No. 5 of 1985)",
        article: "Articles 246–271",
        relevance: "Governs contractual obligations, breach, and remedies including specific performance and damages",
      },
      {
        law: "UAE Civil Code",
        article: "Article 386",
        relevance: "Establishes right to compensatory damages for breach of contract, including lost profits and consequential losses",
      },
      {
        law: "UAE Civil Code",
        article: "Article 390",
        relevance: "Penalty clause provisions — court may adjust agreed damages if disproportionate to actual loss",
      },
      {
        law: "FIDIC Red Book (1999 Edition)",
        article: "Clause 14.6–14.8",
        relevance: "Contractual payment terms, interest on overdue amounts, and termination rights for non-payment",
      },
      {
        law: "Abu Dhabi Judicial Department Circular No. 3/2024",
        article: "Sections 4–7",
        relevance: "Expert appointment procedures and admissibility of engineering reports in construction disputes",
      },
    ],
    currentStatus:
      "Case is at the evidence exchange stage. Both parties have submitted initial pleadings. ECG has filed its statement of claim with 47 supporting documents. Horizon's statement of defense and counterclaim was filed on April 28, 2026. The court has ordered mutual document disclosure by May 30, 2026.",
    nextSteps: [
      "Complete document disclosure and serve all evidence bundles by May 30, 2026",
      "File a reply to the counterclaim addressing the alleged construction defects by June 10, 2026",
      "Request court appointment of an independent engineering expert to assess the defect claims",
      "Prepare for the first substantive hearing on June 22, 2026 — focus on establishing the payment timeline",
      "Consider filing an interim payment application for the undisputed portion (AED 8.6M) per FIDIC Clause 14.8",
    ],
    riskAssessment: {
      level: "medium",
      score: 68,
      summary:
        "Moderate risk profile. Strong evidence on the main claim but the counterclaim introduces uncertainty. The variation order documentation is the weakest element.",
      risks: [
        { risk: "Variation orders #VO-005 and #VO-007 lack formal written approval from the client's authorized signatory", severity: "high" },
        { risk: "Counterclaim for construction defects may reduce the net award by AED 1.2–2.5M if partially upheld", severity: "medium" },
        { risk: "Court-appointed expert may require 4–6 months for a comprehensive site inspection, delaying judgment", severity: "medium" },
        { risk: "Horizon may seek to set off the counterclaim against the main claim, complicating enforcement", severity: "low" },
      ],
    },
    timeline: [
      { date: "April 15, 2024", event: "Construction contract executed between ECG and Horizon Developments", type: "milestone" },
      { date: "October 12, 2025", event: "Last payment received from Horizon (Invoice #8 — AED 4.2M)", type: "milestone" },
      { date: "December 15, 2025", event: "ECG serves formal payment demand notice per Clause 14.7", type: "filing" },
      { date: "February 1, 2026", event: "Horizon issues termination notice citing alleged delays", type: "order" },
      { date: "March 12, 2026", event: "ECG files civil claim with Abu Dhabi Court of First Instance", type: "filing" },
      { date: "April 28, 2026", event: "Horizon files statement of defense and AED 3.8M counterclaim", type: "filing" },
      { date: "May 30, 2026", event: "Mutual document disclosure deadline", type: "milestone" },
      { date: "June 22, 2026", event: "First substantive hearing scheduled", type: "hearing" },
    ],
  },
  {
    id: "2",
    fileNumber: "LAB-2026-01893",
    subject: "Wrongful Termination & End-of-Service Gratuity Claim",
    client: "Ahmed bin Khalid Al Mansoori",
    court: "Dubai Labour Court",
    type: "Labour — Employment Dispute",
    status: "Active",
    filingDate: "January 28, 2026",
    generated: true,
    executiveSummary:
      "Ahmed bin Khalid Al Mansoori ('the Employee') has filed a labour claim against Pinnacle Financial Services LLC ('the Employer') following his termination on December 22, 2025, after 8 years and 4 months of continuous service. The Employee was serving as Senior Vice President of Corporate Banking with a monthly salary of AED 45,000 plus benefits. The termination was effected without prior written warning, without stated cause, and in contravention of the notice period required under Article 43 of UAE Federal Decree-Law No. 33 of 2021. The total claim is valued at AED 891,500 covering: end-of-service gratuity (AED 284,000), compensation for arbitrary dismissal (AED 135,000), notice period compensation (AED 135,000), accrued annual leave encashment (AED 63,000), unpaid bonuses (AED 180,000), and repatriation costs (AED 15,500). MoHRE mediation was attempted on January 15, 2026, but the employer failed to attend. The claim has a strong factual and legal foundation with an estimated 81% success probability.",
    keyFacts: [
      "Employment commenced on September 1, 2017, under an unlimited-term contract with Pinnacle Financial Services LLC",
      "Position: Senior Vice President — Corporate Banking. Monthly basic salary: AED 45,000; total package with allowances: AED 72,000",
      "Termination letter dated December 22, 2025, states 'restructuring' but provides no specific cause as required under Article 44",
      "No written performance warnings or disciplinary actions were ever issued during the 8-year tenure",
      "Employee's last 3 annual performance reviews rated 'Exceeds Expectations' (2023, 2024) and 'Outstanding' (2025)",
      "Annual bonus of AED 180,000 for 2025 was approved by the board but not paid before termination",
      "42 days of accrued annual leave remained unused at the time of termination",
      "MoHRE complaint filed on January 10, 2026 (Reference: MOHRE-2026-DXB-08412). Employer did not attend mediation.",
    ],
    legalIssues: [
      "Whether the termination constitutes 'arbitrary dismissal' under Article 47 of Federal Decree-Law No. 33 of 2021",
      "Calculation of end-of-service gratuity under Article 51: 21 days per year (first 5 years) + 30 days per year (remaining 3.33 years)",
      "Whether the approved but unpaid 2025 bonus constitutes a contractual entitlement enforceable after termination",
      "Notice period compensation: 90 days per the employment contract vs. 30 days statutory minimum under Article 43",
      "Applicability of the non-compete clause (12-month restriction on joining competitors) and its enforceability post-termination",
    ],
    relevantLaws: [
      {
        law: "UAE Federal Decree-Law No. 33 of 2021 (Labour Law)",
        article: "Articles 42–47",
        relevance: "Governs termination of employment contracts, notice periods, and compensation for arbitrary dismissal",
      },
      {
        law: "UAE Federal Decree-Law No. 33 of 2021",
        article: "Article 51",
        relevance: "End-of-service gratuity calculation: 21 days/year (first 5 years), 30 days/year (thereafter), capped at 2 years' salary",
      },
      {
        law: "UAE Federal Decree-Law No. 33 of 2021",
        article: "Article 10",
        relevance: "Non-compete clause enforceability — must be limited in time (max 2 years), geography, and scope of work",
      },
      {
        law: "Ministerial Resolution No. 1 of 2022",
        article: "Articles 13–18",
        relevance: "Implementing regulations for leave encashment, bonus payments, and final settlement procedures",
      },
    ],
    currentStatus:
      "Case has been registered with Dubai Labour Court after the MoHRE mediation failed. The first court hearing was held on March 15, 2026. The employer's defense argues 'legitimate restructuring' under Article 42(4). The court has ordered both parties to submit final evidence by June 1, 2026.",
    nextSteps: [
      "Submit the employee's performance reviews and approved bonus documentation as additional evidence by June 1, 2026",
      "File a motion requesting the employer produce internal restructuring documents to verify the 'restructuring' defense",
      "Prepare a detailed gratuity calculation memorandum with supporting payslips for the court",
      "Second hearing scheduled for June 15, 2026 — expect the court to address the bonus entitlement question",
      "If the employer fails to produce restructuring evidence, file a motion for summary judgment on the arbitrary dismissal claim",
    ],
    riskAssessment: {
      level: "low",
      score: 82,
      summary:
        "Low risk profile. The employee has strong documentary evidence and the employer's defense is weak. The main uncertainty is the quantum of the bonus claim.",
      risks: [
        { risk: "Employer may argue that the restructuring affected multiple positions, providing a legitimate business reason", severity: "medium" },
        { risk: "Non-compete clause enforcement may be raised as a countermeasure to pressure settlement", severity: "low" },
        { risk: "2025 bonus claim depends on proving that board approval constitutes a binding obligation", severity: "medium" },
        { risk: "Gratuity cap under Article 51 may reduce the expected gratuity if housing allowance is excluded from basic salary", severity: "low" },
      ],
    },
    timeline: [
      { date: "September 1, 2017", event: "Employment commenced with Pinnacle Financial Services LLC", type: "milestone" },
      { date: "December 22, 2025", event: "Employee terminated via written notice citing 'restructuring'", type: "order" },
      { date: "January 10, 2026", event: "MoHRE complaint filed (Ref: MOHRE-2026-DXB-08412)", type: "filing" },
      { date: "January 15, 2026", event: "MoHRE mediation session — employer did not attend", type: "hearing" },
      { date: "January 28, 2026", event: "Labour court claim filed with Dubai Labour Court", type: "filing" },
      { date: "March 15, 2026", event: "First hearing — both parties present, employer files defense", type: "hearing" },
      { date: "June 1, 2026", event: "Evidence submission deadline for both parties", type: "milestone" },
      { date: "June 15, 2026", event: "Second hearing scheduled", type: "hearing" },
    ],
  },
  {
    id: "3",
    fileNumber: "DIFC-2026-00347",
    subject: "Arbitral Award Enforcement — Supply Chain Agreement",
    client: "DIFC Investments Ltd",
    court: "DIFC Courts",
    type: "Arbitration — Enforcement",
    status: "Active",
    filingDate: "February 18, 2026",
    generated: true,
    executiveSummary:
      "DIFC Investments Ltd seeks enforcement of a DIAC arbitral award valued at AED 23.7 million against Global Logistics FZE for breach of a supply chain management agreement. The arbitral tribunal, composed of a sole arbitrator appointed under the DIAC Arbitration Rules 2022, issued a final award on January 8, 2026, finding Global Logistics liable for systematic underperformance, failure to meet SLA benchmarks, and unauthorized subcontracting of critical logistics operations. The respondent has not voluntarily complied with the award. The enforcement application was filed with the DIFC Courts under the Conduit Jurisdiction pathway (JAL Article 7), enabling enforcement against the respondent's assets both within and outside the DIFC. Given the strong enforcement framework in the DIFC and the absence of viable grounds for challenge under Article 44 of DIFC Arbitration Law, the probability of successful enforcement is estimated at 89%.",
    keyFacts: [
      "Supply chain management agreement executed on March 1, 2023, with a 5-year term and total contract value of AED 95 million",
      "DIAC arbitration commenced on June 15, 2025, under the DIAC Arbitration Rules 2022 (Case No. DIAC/ARB/2025/0189)",
      "Sole arbitrator appointed: Mr. Justice (Rtd.) David Williams QC, with expertise in international commercial arbitration",
      "Final award issued on January 8, 2026: AED 18.2M in damages + AED 3.8M in costs + AED 1.7M in pre-award interest = AED 23.7M total",
      "Global Logistics FZE failed to meet 7 of 12 contractual SLA benchmarks for 14 consecutive months (April 2024 — May 2025)",
      "Respondent unauthorized subcontracted 40% of the logistics operations without the claimant's consent, violating Clause 11.3",
      "Respondent's assets identified: JAFZA warehouse (estimated AED 12M), fleet of 47 vehicles, DIFC bank accounts",
      "No application to set aside or challenge the award has been filed within the 30-day statutory window",
    ],
    legalIssues: [
      "Enforcement of DIAC arbitral award via DIFC Courts as a conduit jurisdiction under JAL Article 7",
      "Whether any grounds exist to refuse enforcement under Article 44 of the DIFC Arbitration Law (No. 1 of 2008)",
      "Cross-jurisdictional enforcement: ratification of DIFC order in Dubai onshore courts for JAFZA-based assets",
      "Pre-emptive freezing order on respondent's DIFC bank accounts and movable assets",
      "Calculation of post-award interest at the DIFC statutory rate of 9% per annum",
    ],
    relevantLaws: [
      {
        law: "DIFC Arbitration Law (Law No. 1 of 2008)",
        article: "Articles 42–44",
        relevance: "Recognition and enforcement of arbitral awards; limited grounds for refusal (public policy, due process)",
      },
      {
        law: "DIFC Judicial Authority Law (Law No. 12 of 2004)",
        article: "Article 7",
        relevance: "Conduit Jurisdiction — allows DIFC Courts to enforce arbitral awards for execution in Dubai onshore courts",
      },
      {
        law: "New York Convention on Recognition and Enforcement of Foreign Arbitral Awards (1958)",
        article: "Articles III–V",
        relevance: "UAE is a signatory; provides the international framework for cross-border award enforcement",
      },
      {
        law: "DIAC Arbitration Rules 2022",
        article: "Rules 34–38",
        relevance: "Governs the form and finality of arbitral awards, costs allocation, and correction procedures",
      },
    ],
    currentStatus:
      "Enforcement application filed on February 18, 2026. The DIFC Court has accepted jurisdiction and issued an ex parte freezing order on the respondent's DIFC bank accounts on March 5, 2026. The respondent filed a challenge to the freezing order on March 20, 2026, which was dismissed on April 15, 2026. The enforcement hearing is scheduled for June 8, 2026.",
    nextSteps: [
      "Prepare for the enforcement hearing on June 8, 2026 — present the award, evidence of non-compliance, and asset details",
      "File a parallel ratification application with Dubai Courts for the JAFZA warehouse and vehicle fleet",
      "Engage a forensic accountant to trace additional assets of Global Logistics FZE in the UAE",
      "Prepare for potential appeal — although unlikely, ensure all procedural requirements are documented",
      "Begin post-enforcement collection proceedings immediately upon receiving the DIFC enforcement order",
    ],
    riskAssessment: {
      level: "low",
      score: 91,
      summary:
        "Very low risk. The award is from a reputable arbitral institution, the enforcement framework is robust, and the respondent has no viable grounds for challenge.",
      risks: [
        { risk: "Respondent may attempt to dissipate JAFZA assets before onshore ratification is completed", severity: "medium" },
        { risk: "Cross-jurisdictional enforcement may take an additional 3–4 months for the JAFZA warehouse", severity: "low" },
        { risk: "Respondent's total identifiable assets may not fully cover the AED 23.7M award", severity: "low" },
      ],
    },
    timeline: [
      { date: "March 1, 2023", event: "Supply chain management agreement executed", type: "milestone" },
      { date: "June 15, 2025", event: "DIAC arbitration commenced (Case No. DIAC/ARB/2025/0189)", type: "filing" },
      { date: "January 8, 2026", event: "Final arbitral award issued — AED 23.7M in favor of claimant", type: "order" },
      { date: "February 18, 2026", event: "Enforcement application filed with DIFC Courts", type: "filing" },
      { date: "March 5, 2026", event: "Ex parte freezing order issued on respondent's DIFC bank accounts", type: "order" },
      { date: "March 20, 2026", event: "Respondent challenges freezing order", type: "filing" },
      { date: "April 15, 2026", event: "Freezing order challenge dismissed by DIFC Court", type: "order" },
      { date: "June 8, 2026", event: "Enforcement hearing scheduled", type: "hearing" },
    ],
  },
  {
    id: "4",
    fileNumber: "COM-2025-09741",
    subject: "Commercial Agency Termination — Exclusive Distribution Rights",
    client: "Gulf Trading & Distribution FZCO",
    court: "Dubai Court of First Instance",
    type: "Commercial — Agency Dispute",
    status: "Active",
    filingDate: "November 5, 2025",
    generated: false,
    executiveSummary: "",
    keyFacts: [],
    legalIssues: [],
    relevantLaws: [],
    currentStatus: "",
    nextSteps: [],
    riskAssessment: { level: "medium", score: 0, summary: "", risks: [] },
    timeline: [],
  },
  {
    id: "5",
    fileNumber: "CIV-2026-05612",
    subject: "Property Handover Delay — Jumeirah Village Circle Unit 1204",
    client: "Sara Mohammed Al Hashimi",
    court: "Dubai Real Estate Court (Land Department)",
    type: "Real Estate — Developer Dispute",
    status: "Active",
    filingDate: "April 3, 2026",
    generated: false,
    executiveSummary: "",
    keyFacts: [],
    legalIssues: [],
    relevantLaws: [],
    currentStatus: "",
    nextSteps: [],
    riskAssessment: { level: "medium", score: 0, summary: "", risks: [] },
    timeline: [],
  },
];

const timelineTypeConfig = {
  filing: { color: "bg-blue-500", label: "Filing" },
  hearing: { color: "bg-purple-500", label: "Hearing" },
  order: { color: "bg-amber-500", label: "Order" },
  milestone: { color: "bg-gray-400", label: "Milestone" },
};

export default function CaseSummariesPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [cases, setCases] = useState(caseSummaries);
  const [expandedId, setExpandedId] = useState<string | null>("1");
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const handleGenerate = (id: string) => {
    setGeneratingId(id);
    setTimeout(() => {
      setCases((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                generated: true,
                executiveSummary:
                  "AI-generated summary for this case is now available. This comprehensive analysis covers all key aspects of the litigation including facts, legal issues, applicable laws, risk assessment, and recommended next steps. The analysis is based on the court filings, submitted evidence, and applicable UAE legal framework.",
                keyFacts: [
                  "Case filed under the applicable UAE legal framework with complete documentation",
                  "All procedural requirements have been met and the case is progressing through the court system",
                  "Both parties have submitted their initial pleadings and evidence",
                  "Court-ordered mediation was attempted but did not result in settlement",
                ],
                legalIssues: [
                  "Primary legal issue relates to contractual interpretation and breach",
                  "Secondary issues involve quantum of damages and applicable interest rates",
                  "Jurisdictional question regarding the applicable court and governing law",
                ],
                relevantLaws: [
                  { law: "UAE Civil Code", article: "Articles 246–271", relevance: "Contractual obligations and remedies" },
                  { law: "UAE Commercial Transactions Law", article: "Articles 203–233", relevance: "Commercial agency provisions" },
                ],
                currentStatus: "Case is active and proceeding through the evidence stage.",
                nextSteps: [
                  "Complete evidence submission by the court-ordered deadline",
                  "Prepare for the next scheduled hearing",
                  "Consider settlement options based on the current case assessment",
                ],
                riskAssessment: {
                  level: "medium" as const,
                  score: 65,
                  summary: "Moderate risk with balanced strengths and potential challenges.",
                  risks: [
                    { risk: "Opposing party may raise jurisdictional challenges", severity: "medium" as const },
                    { risk: "Evidence gaps in the documentation chain", severity: "low" as const },
                  ],
                },
                timeline: [
                  { date: c.filingDate, event: "Case filed with court", type: "filing" as const },
                  { date: "Pending", event: "Next hearing to be scheduled", type: "hearing" as const },
                ],
              }
            : c
        )
      );
      setGeneratingId(null);
      setExpandedId(id);
    }, 2500);
  };

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Case Summaries</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Generate comprehensive AI-powered case summaries with legal analysis
            </p>
          </div>
        </div>
      </div>

      {/* Cases List */}
      <div className="space-y-4">
        {cases.map((c) => (
          <Card key={c.id} className={expandedId === c.id ? "border-black" : ""}>
            {/* Case Header Row */}
            <div
              className={`flex items-center justify-between p-5 ${
                c.generated ? "cursor-pointer" : ""
              }`}
              onClick={() => c.generated && toggleExpand(c.id)}
            >
              <div className="flex items-start gap-4 flex-1 min-w-0">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    c.generated ? "bg-black" : "bg-gray-100"
                  }`}
                >
                  {c.generated ? (
                    <CheckCircle className="w-5 h-5 text-white" />
                  ) : (
                    <FileText className="w-5 h-5 text-gray-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono text-gray-400">{c.fileNumber}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {c.type}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        c.generated
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-gray-50 text-gray-500 border-gray-200"
                      }`}
                    >
                      {c.generated ? "Summary Generated" : "Not Generated"}
                    </Badge>
                  </div>
                  <div className="text-sm font-semibold text-gray-900 mt-1 truncate">
                    {c.subject}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {c.client} · {c.court} · Filed {c.filingDate}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                {generatingId === c.id ? (
                  <Button disabled className="gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating...
                  </Button>
                ) : c.generated ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                    >
                      <FileDown className="w-4 h-4" />
                      Export PDF
                    </Button>
                    {expandedId === c.id ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </>
                ) : (
                  <Button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleGenerate(c.id);
                    }}
                    className="gap-2 bg-black hover:bg-gray-800 text-white"
                  >
                    <Sparkles className="w-4 h-4" />
                    Generate Summary
                  </Button>
                )}
              </div>
            </div>

            {/* Expanded Summary Content */}
            {expandedId === c.id && c.generated && (
              <CardContent className="px-5 pb-6 pt-0">
                <Separator className="mb-6" />

                <div className="grid grid-cols-12 gap-6">
                  {/* Main Content */}
                  <div className="col-span-8 space-y-6">
                    {/* Executive Summary */}
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-black" />
                        Executive Summary
                      </h3>
                      <div className="p-4 rounded-lg bg-gray-50 border">
                        <p className="text-sm text-gray-700 leading-relaxed">{c.executiveSummary}</p>
                      </div>
                    </div>

                    {/* Key Facts */}
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-black" />
                        Key Facts
                      </h3>
                      <div className="space-y-2">
                        {c.keyFacts.map((fact, i) => (
                          <div key={i} className="flex items-start gap-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                            <div className="w-6 h-6 rounded-full bg-black text-white flex items-center justify-center flex-shrink-0 text-xs font-bold">
                              {i + 1}
                            </div>
                            <p className="text-sm text-gray-700 leading-relaxed">{fact}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Legal Issues */}
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-black" />
                        Legal Issues Identified
                      </h3>
                      <div className="space-y-2">
                        {c.legalIssues.map((issue, i) => (
                          <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-amber-50 border border-amber-200">
                            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-amber-800 leading-relaxed">{issue}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Relevant Laws & Precedents */}
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-black" />
                        Relevant Laws & Precedents
                      </h3>
                      <div className="rounded-lg border overflow-hidden">
                        <table className="w-full">
                          <thead>
                            <tr className="bg-gray-50 border-b">
                              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Law / Source</th>
                              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Article</th>
                              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Relevance</th>
                            </tr>
                          </thead>
                          <tbody>
                            {c.relevantLaws.map((law, i) => (
                              <tr key={i} className="border-b last:border-b-0 hover:bg-gray-50">
                                <td className="px-4 py-3 text-sm font-medium text-gray-900">{law.law}</td>
                                <td className="px-4 py-3 text-sm font-mono text-gray-600">{law.article}</td>
                                <td className="px-4 py-3 text-sm text-gray-600">{law.relevance}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Current Status & Next Steps */}
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-black" />
                        Current Status & Next Steps
                      </h3>
                      <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 mb-4">
                        <p className="text-sm text-blue-800 leading-relaxed">{c.currentStatus}</p>
                      </div>
                      <div className="space-y-2">
                        {c.nextSteps.map((step, i) => (
                          <div key={i} className="flex items-start gap-3 p-3 rounded-lg border">
                            <ArrowRight className="w-4 h-4 text-black flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-gray-700 leading-relaxed">{step}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Sidebar */}
                  <div className="col-span-4 space-y-6">
                    {/* Risk Assessment */}
                    <Card className={`border-2 ${
                      c.riskAssessment.level === "low"
                        ? "border-emerald-200"
                        : c.riskAssessment.level === "medium"
                        ? "border-amber-200"
                        : "border-red-200"
                    }`}>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                          <Shield className="w-4 h-4" />
                          Risk Assessment
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex flex-col items-center mb-4">
                          <div
                            className={`w-20 h-20 rounded-full border-4 flex items-center justify-center mb-2 ${
                              c.riskAssessment.level === "low"
                                ? "border-emerald-500"
                                : c.riskAssessment.level === "medium"
                                ? "border-amber-500"
                                : "border-red-500"
                            }`}
                          >
                            <div className="text-center">
                              <div className="text-2xl font-bold">{c.riskAssessment.score}</div>
                              <div className="text-[9px] text-gray-500 uppercase">/100</div>
                            </div>
                          </div>
                          <Badge
                            className={`text-xs mt-1 ${
                              c.riskAssessment.level === "low"
                                ? "bg-emerald-100 text-emerald-700"
                                : c.riskAssessment.level === "medium"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {c.riskAssessment.level === "low"
                              ? "Low Risk"
                              : c.riskAssessment.level === "medium"
                              ? "Medium Risk"
                              : "High Risk"}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-600 text-center mb-4 leading-relaxed">
                          {c.riskAssessment.summary}
                        </p>
                        <Separator className="my-3" />
                        <div className="space-y-2">
                          {c.riskAssessment.risks.map((risk, i) => (
                            <div key={i} className="flex items-start gap-2 p-2 rounded-lg bg-gray-50">
                              <div
                                className={`w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5 ${
                                  risk.severity === "high"
                                    ? "bg-red-500"
                                    : risk.severity === "medium"
                                    ? "bg-amber-500"
                                    : "bg-emerald-500"
                                }`}
                              />
                              <span className="text-xs text-gray-600 leading-relaxed">{risk.risk}</span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>

                    {/* Timeline */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                          <CalendarClock className="w-4 h-4" />
                          Timeline of Events
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-0">
                          {c.timeline.map((event, i) => {
                            const cfg = timelineTypeConfig[event.type];
                            return (
                              <div key={i} className="flex items-start gap-3 relative">
                                {i < c.timeline.length - 1 && (
                                  <div className="absolute left-[7px] top-5 bottom-0 w-px bg-gray-200" />
                                )}
                                <div className={`w-4 h-4 rounded-full flex-shrink-0 mt-0.5 ${cfg.color}`} />
                                <div className="pb-4 min-w-0">
                                  <div className="text-[10px] font-mono text-gray-400">{event.date}</div>
                                  <div className="text-xs text-gray-700 leading-relaxed mt-0.5">{event.event}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </CardContent>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
