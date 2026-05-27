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
  Sparkles,
  Calendar,
  Clock,
  MapPin,
  Scale,
  ChevronRight,
  Gavel,
  FileText,
  Shield,
  Users,
  MessageSquare,
  BookOpen,
  CheckCircle,
  Target,
  AlertTriangle,
  Lightbulb,
  ListChecks,
  HelpCircle,
  Briefcase,
  UserCircle,
  ArrowRight,
  CheckSquare,
  Square,
} from "lucide-react";

interface UpcomingHearing {
  id: string;
  caseNumber: string;
  subject: string;
  client: string;
  court: string;
  hall: string;
  date: string;
  time: string;
  hearingType: string;
  judge: string;
}

interface KeyArgument {
  point: string;
  supportingEvidence: string[];
}

interface OpposingArgument {
  argument: string;
  rebuttal: string;
}

interface Precedent {
  caseNumber: string;
  title: string;
  court: string;
  date: string;
  relevance: string;
  outcome: string;
}

interface JudgeProfile {
  name: string;
  court: string;
  yearsOnBench: number;
  specialization: string;
  rulingTendencies: string[];
  preferences: string[];
  relevantRulings: { caseRef: string; summary: string; outcome: string }[];
}

interface DocumentItem {
  name: string;
  copies: number;
  checked: boolean;
}

interface HearingPrepData {
  background: string;
  keyArguments: KeyArgument[];
  opposingArguments: OpposingArgument[];
  precedents: Precedent[];
  judgeProfile: JudgeProfile;
  documents: DocumentItem[];
  talkingPoints: string[];
  potentialQuestions: { question: string; suggestedAnswer: string }[];
}

const upcomingHearings: UpcomingHearing[] = [
  {
    id: "1",
    caseNumber: "CIV-2026-04218",
    subject: "Breach of Construction Contract — Al Reem Island Development",
    client: "Emirates Construction Group LLC",
    court: "Abu Dhabi Court of First Instance",
    hall: "Hall 7, Commercial Division",
    date: "June 22, 2026",
    time: "10:00 AM",
    hearingType: "First Substantive Hearing",
    judge: "Judge Fatima Al Zaabi",
  },
  {
    id: "2",
    caseNumber: "LAB-2026-01893",
    subject: "Wrongful Termination & End-of-Service Gratuity Claim",
    client: "Ahmed bin Khalid Al Mansoori",
    court: "Dubai Labour Court",
    hall: "Hall 3, Labour Division",
    date: "June 15, 2026",
    time: "9:30 AM",
    hearingType: "Second Hearing — Evidence Review",
    judge: "Judge Hamad Al Shamsi",
  },
  {
    id: "3",
    caseNumber: "DIFC-2026-00347",
    subject: "Arbitral Award Enforcement — Supply Chain Agreement",
    client: "DIFC Investments Ltd",
    court: "DIFC Courts",
    hall: "Courtroom 2, Ground Floor",
    date: "June 8, 2026",
    time: "11:00 AM",
    hearingType: "Enforcement Hearing",
    judge: "Justice Sir Jeremy Cooke",
  },
  {
    id: "4",
    caseNumber: "CIV-2026-05612",
    subject: "Property Handover Delay — Jumeirah Village Circle Unit 1204",
    client: "Sara Mohammed Al Hashimi",
    court: "Dubai Real Estate Court",
    hall: "Rent Disputes Centre, Hall 5",
    date: "July 1, 2026",
    time: "10:30 AM",
    hearingType: "First Hearing — Case Registration",
    judge: "Judge Khalid bin Rashid",
  },
];

const hearingPrepData: Record<string, HearingPrepData> = {
  "1": {
    background:
      "This is the first substantive hearing in a construction contract dispute where our client, Emirates Construction Group LLC (ECG), claims AED 14.2 million against Horizon Developments PJSC for unpaid progress payments and variation orders. The claim arises from a AED 48 million design-and-build contract for a 22-story mixed-use tower on Al Reem Island, Abu Dhabi. ECG completed 78% of the contracted works per the independent engineer's assessment but Horizon ceased payments after Invoice #8 in October 2025. Horizon issued a termination notice in February 2026 citing alleged delays, despite the project being ahead of the contractual milestone schedule. Horizon has filed a counterclaim of AED 3.8 million for alleged construction defects. The purpose of this hearing is to establish the procedural framework, address preliminary matters, and potentially discuss expert appointment.",
    keyArguments: [
      {
        point: "Horizon's failure to pay progress invoices #9 through #12 constitutes a material breach under Clause 14.6 of the FIDIC-based contract",
        supportingEvidence: [
          "Certified invoices #9–#12 with project manager's approval stamps",
          "Independent engineer's progress certificate No. 12 confirming 78% completion",
          "Bank records showing no payments received after October 2025",
          "Formal payment demand notice served on December 15, 2025 per Clause 14.7",
        ],
      },
      {
        point: "Horizon's termination notice is invalid — the project was ahead of the contractual milestone schedule at the time of termination",
        supportingEvidence: [
          "Project milestone schedule (Annex B to the contract) vs. actual progress reports",
          "Monthly progress reports showing the project was 3 weeks ahead of schedule as of January 2026",
          "Independent engineer's letter dated January 20, 2026 confirming no material delays",
        ],
      },
      {
        point: "Variation orders #VO-003 through #VO-007 totaling AED 2.8 million were authorized by Horizon's project manager in accordance with Clause 13.3",
        supportingEvidence: [
          "Signed variation order requests with project manager's written approval",
          "Email correspondence from Horizon's project manager confirming the scope changes",
          "Site instruction records documenting each variation",
        ],
      },
      {
        point: "Horizon's counterclaim for construction defects is unsubstantiated — the independent structural engineer report confirms no defects at the claimed locations",
        supportingEvidence: [
          "Independent structural engineer's report dated March 1, 2026 (Dr. Hassan Al Mutawa, RICS-certified)",
          "Site photographs and inspection records from the alleged defect locations",
          "Previous quality assurance certificates issued without objection by Horizon's own QA team",
        ],
      },
    ],
    opposingArguments: [
      {
        argument: "ECG caused delays in phases 3 and 4 of the project, justifying termination under Clause 15.2",
        rebuttal:
          "The independent engineer's monthly reports and milestone tracker demonstrate that the project was ahead of schedule. Any minor delays were caused by Horizon's own failure to provide timely design approvals (documented in 7 delay notices served by ECG under Clause 8.3).",
      },
      {
        argument: "Variation orders #VO-005 and #VO-007 were not formally approved by Horizon's authorized signatory (the CEO), as required under the variation approval threshold in Clause 13.3(b)",
        rebuttal:
          "The project manager had apparent authority to approve variations under AED 500,000 per Clause 13.3(a). Both VO-005 (AED 380,000) and VO-007 (AED 420,000) fall within this threshold. Furthermore, Horizon benefited from the variation works and is estopped from denying approval.",
      },
      {
        argument: "The independent engineer's certificate is not binding and constitutes only a preliminary assessment under the contract",
        rebuttal:
          "Clause 3.5 of the contract states that the engineer's determinations are binding unless challenged within 28 days via the dispute resolution mechanism. Horizon never challenged Certificate No. 12 within the contractual time limit.",
      },
      {
        argument: "Construction defects in the foundation and waterproofing of Level B2 parking garage justify the AED 3.8 million counterclaim",
        rebuttal:
          "Our RICS-certified structural engineer inspected the B2 level and found no defects. Horizon's report was prepared by a non-certified surveyor whose methodology did not comply with Abu Dhabi QCC standards.",
      },
    ],
    precedents: [
      {
        caseNumber: "CIV-2024-03891",
        title: "Al Habtoor Engineering v. National Contracting",
        court: "Abu Dhabi Court of Appeal",
        date: "September 2024",
        relevance: "Court held that non-payment of certified invoices for more than 60 days constitutes a material breach under FIDIC Red Book conditions",
        outcome: "Contractor awarded AED 12.4M in unpaid invoices + 9% interest",
      },
      {
        caseNumber: "CIV-2023-07891",
        title: "Arabtec v. Aldar Properties — Saadiyat Island Project",
        court: "Abu Dhabi Court of Cassation",
        date: "February 2024",
        relevance: "Established that project manager's written approval of variation orders creates binding obligations on the employer",
        outcome: "Variation claims upheld — employer ordered to pay AED 8.7M",
      },
      {
        caseNumber: "COM-2024-01234",
        title: "Dubai Contracting Co. v. Emaar Properties — Creek Harbour",
        court: "Dubai Court of Cassation",
        date: "May 2024",
        relevance: "Court rejected employer's termination for delay when the contractor demonstrated that the project was not behind the contractual schedule",
        outcome: "Termination declared wrongful — employer liable for AED 6.2M in damages",
      },
      {
        caseNumber: "CIV-2023-09456",
        title: "Consolidated Contractors v. ADNOC",
        court: "Federal Supreme Court",
        date: "November 2023",
        relevance: "Non-certified expert reports held inadmissible in construction disputes per Abu Dhabi QCC standards",
        outcome: "Defendant's defect claim dismissed for reliance on non-certified expert",
      },
    ],
    judgeProfile: {
      name: "Judge Fatima Al Zaabi",
      court: "Abu Dhabi Court of First Instance, Commercial Division",
      yearsOnBench: 14,
      specialization: "Construction & Infrastructure Disputes, Commercial Litigation",
      rulingTendencies: [
        "Favors claimants in 67% of construction disputes when payment defaults are clearly documented",
        "Strongly relies on independent engineer certifications as primary evidence — has cited them in 23 of her last 30 construction rulings",
        "Known for strict adherence to contractual time bars — rarely excuses late notices or challenges",
        "Frequently appoints court experts in complex construction cases, even when parties have submitted their own reports",
        "Generally awards contractual interest rates when clearly specified, rather than defaulting to the statutory rate",
      ],
      preferences: [
        "Expects concise submissions — limit oral arguments to 15 minutes per party",
        "Prefers chronological presentation of events with a clear timeline exhibit",
        "Requests bilingual evidence bundles (Arabic with English translation) organized by tab",
        "Values mediation efforts — looks favorably on parties who attempted ADR before litigation",
        "Insists on Arabic-language oral submissions per Abu Dhabi Court procedures",
      ],
      relevantRulings: [
        {
          caseRef: "CIV-2025-02341",
          summary: "Ruled that engineer's certificates are presumptively binding unless formally disputed under the contract's DRB mechanism",
          outcome: "Contractor awarded full certified amount + interest",
        },
        {
          caseRef: "CIV-2024-08712",
          summary: "Rejected employer's counterclaim for defects where the expert report was submitted by a non-RICS certified engineer",
          outcome: "Counterclaim dismissed; main claim upheld at 85% of the requested amount",
        },
        {
          caseRef: "CIV-2024-05189",
          summary: "Appointed a court-expert to resolve conflicting quantum assessments and largely adopted the court expert's findings",
          outcome: "Award based on court expert's valuation — 92% of claimant's requested amount",
        },
      ],
    },
    documents: [
      { name: "Statement of Claim (Arabic + English)", copies: 4, checked: false },
      { name: "Construction Contract & Annexes", copies: 4, checked: false },
      { name: "Independent Engineer's Certificate No. 12", copies: 4, checked: false },
      { name: "Invoices #9–#12 with Approval Stamps", copies: 4, checked: false },
      { name: "Variation Orders #VO-003 to #VO-007", copies: 4, checked: false },
      { name: "Payment Demand Notice (Dec 15, 2025)", copies: 4, checked: false },
      { name: "Structural Engineer's Report (Dr. Al Mutawa)", copies: 4, checked: false },
      { name: "Project Milestone Schedule & Progress Reports", copies: 4, checked: false },
      { name: "Email Correspondence (Evidence Bundle)", copies: 4, checked: false },
      { name: "Power of Attorney (Notarized, Arabic)", copies: 2, checked: false },
      { name: "Commercial License of ECG", copies: 2, checked: false },
      { name: "Timeline Exhibit (A3 format)", copies: 4, checked: false },
    ],
    talkingPoints: [
      "Your Honour, this case concerns a clear and documented breach of payment obligations under a FIDIC-based construction contract. Our client, Emirates Construction Group, has completed 78% of the contracted works, yet the defendant has withheld AED 14.2 million in certified payments since October 2025.",
      "The independent engineer — appointed under Clause 3.1 of the contract — has issued Certificate No. 12 confirming the completion status and the amounts due. This certificate was never challenged by the defendant within the 28-day contractual window.",
      "The defendant's purported termination for delay is contradicted by their own project reports, which show the project was 3 weeks ahead of the milestone schedule at the time of termination.",
      "We respectfully submit that the defendant's counterclaim for construction defects should be given no weight. Their expert report was prepared by a non-RICS certified surveyor and does not comply with the Abu Dhabi QCC standards that this Court has consistently required.",
      "We request the Court's leave to appoint a court expert to determine the quantum, and we ask for an interim payment order for the undisputed portion of AED 8.6 million, which the defendant has never contested owing.",
    ],
    potentialQuestions: [
      {
        question: "Why were variation orders #VO-005 and #VO-007 not approved by the defendant's CEO, given the contract requires executive approval for variations above a certain threshold?",
        suggestedAnswer:
          "Your Honour, the contract establishes two approval tiers under Clause 13.3. Variations under AED 500,000 require only the project manager's approval — Clause 13.3(a). Both VO-005 (AED 380,000) and VO-007 (AED 420,000) fall within this threshold. The project manager's signed approval is in the evidence bundle at Tab 5.",
      },
      {
        question: "Has your client attempted any form of alternative dispute resolution before filing this claim?",
        suggestedAnswer:
          "Yes, Your Honour. ECG sent a formal mediation request to Horizon on January 5, 2026, proposing mediation through the Abu Dhabi Commercial Conciliation Centre. Horizon declined via their solicitors' letter dated January 18, 2026, which is included at Tab 9 of the evidence bundle.",
      },
      {
        question: "What is the basis for claiming contractual interest at 9% rather than the statutory rate?",
        suggestedAnswer:
          "Clause 14.8 of the contract expressly stipulates an interest rate of 9% per annum on overdue payments, calculated from 28 days after the invoice date. This contractual rate is within the limits permitted under UAE law and has been consistently upheld by this Court in similar FIDIC-based disputes.",
      },
      {
        question: "Can you explain the discrepancy between the engineer's completion assessment at 78% and the defendant's claim that only 65% was completed?",
        suggestedAnswer:
          "Your Honour, the defendant's 65% figure comes from their own internal assessment that was never shared with the engineer or the contractor during the project. The independent engineer's assessment is based on detailed site inspections conducted between December 2025 and January 2026, following FIDIC measurement protocols. We submit that the engineer's certificate should prevail.",
      },
      {
        question: "What specific damages are you seeking in relation to the wrongful termination?",
        suggestedAnswer:
          "In addition to the AED 14.2 million in unpaid invoices and variation orders, we are claiming loss of profit on the remaining 22% of the works (estimated at AED 3.1 million based on the contractual profit margin), demobilization costs of AED 890,000, and return of the performance bond of AED 4.8 million — for a total claim of approximately AED 23 million.",
      },
    ],
  },
  "2": {
    background:
      "This is the second hearing in a wrongful termination case. Our client, Ahmed bin Khalid Al Mansoori, was terminated from Pinnacle Financial Services LLC after 8 years and 4 months of service as Senior Vice President of Corporate Banking. The termination letter cited 'restructuring' but no evidence of any restructuring has been produced. The employee's last three performance reviews rated him as 'Exceeds Expectations' or 'Outstanding.' The total claim is AED 891,500 covering gratuity, arbitrary dismissal compensation, notice period, accrued leave, unpaid bonus, and repatriation costs. At the first hearing on March 15, 2026, the employer filed a defense arguing 'legitimate restructuring.' The court has ordered both parties to submit final evidence by June 1, 2026. This hearing will focus on evidence review and potentially addressing the bonus entitlement.",
    keyArguments: [
      {
        point: "The termination constitutes arbitrary dismissal under Article 47 of Federal Decree-Law No. 33 of 2021 — there was no legitimate business reason and no prior warnings",
        supportingEvidence: [
          "Termination letter dated December 22, 2025, citing 'restructuring' without specifics",
          "HR records confirming zero performance warnings or disciplinary actions in 8 years",
          "Performance reviews for 2023–2025 showing consistently excellent ratings",
          "LinkedIn job posting for a 'SVP Corporate Banking' role at Pinnacle posted 2 weeks after termination",
        ],
      },
      {
        point: "End-of-service gratuity of AED 284,000 is due under Article 51 — calculation: 21 days × 5 years + 30 days × 3.33 years, based on AED 45,000 monthly basic salary",
        supportingEvidence: [
          "Employment contract showing basic salary of AED 45,000",
          "Payslips for the last 24 months confirming consistent salary payments",
          "WPS (Wage Protection System) records from the employer",
        ],
      },
      {
        point: "The 2025 annual bonus of AED 180,000 was approved by the board and constitutes a binding contractual obligation",
        supportingEvidence: [
          "Board resolution dated November 10, 2025, approving bonuses for the banking division",
          "Email from the CFO to all SVPs confirming individual bonus amounts",
          "Employment contract Clause 7.2 stating bonus payment upon board approval",
        ],
      },
    ],
    opposingArguments: [
      {
        argument: "The termination was part of a legitimate company-wide restructuring program affecting multiple positions",
        rebuttal:
          "The employer has produced no evidence of any restructuring plan, board resolution authorizing restructuring, or other affected employees. Moreover, the same position was re-advertised on LinkedIn within 14 days, demonstrating that the role was not eliminated.",
      },
      {
        argument: "The bonus payment is discretionary and the board's approval is not binding until the payment is actually processed",
        rebuttal:
          "Clause 7.2 of the employment contract states: 'Annual bonuses shall be payable upon approval by the Board of Directors.' The board approved the bonus on November 10, 2025, creating an enforceable obligation. UAE courts have consistently held that approved but unpaid bonuses are claimable.",
      },
      {
        argument: "The employee's non-compete clause prevents him from claiming arbitrary dismissal compensation while joining a competitor",
        rebuttal:
          "The non-compete clause is unrelated to the arbitrary dismissal claim. Article 47 compensation is statutory and cannot be conditioned on post-termination restrictions. Furthermore, the non-compete clause exceeds the 2-year maximum under Article 10 and is likely unenforceable.",
      },
    ],
    precedents: [
      {
        caseNumber: "LAB-2025-02341",
        title: "Saeed Al Falasi v. Emirates Airlines Group",
        court: "Dubai Labour Court",
        date: "August 2025",
        relevance: "Held that employer must produce restructuring evidence to justify termination — failure to do so establishes arbitrary dismissal",
        outcome: "Employee awarded full gratuity + 3 months' arbitrary dismissal compensation",
      },
      {
        caseNumber: "LAB-2024-05672",
        title: "Priya Sharma v. Dubai International Hotels",
        court: "Dubai Labour Court",
        date: "April 2025",
        relevance: "Confirmed that board-approved bonuses are enforceable employment entitlements even if not yet disbursed",
        outcome: "Bonus of AED 120,000 awarded in addition to gratuity and notice compensation",
      },
      {
        caseNumber: "LAB-2024-07891",
        title: "Mohamed Hassan v. First Abu Dhabi Bank",
        court: "Abu Dhabi Labour Court",
        date: "September 2024",
        relevance: "Court ruled that re-advertising the same position within 30 days of termination negates a restructuring defense",
        outcome: "Employer's defense rejected; employee awarded AED 612,000",
      },
    ],
    judgeProfile: {
      name: "Judge Hamad Al Shamsi",
      court: "Dubai Labour Court, Labour Division",
      yearsOnBench: 11,
      specialization: "Employment Disputes, Labour Law",
      rulingTendencies: [
        "Rules in favor of employees in 74% of wrongful termination cases",
        "Strictly requires employers to substantiate restructuring claims with documentary evidence",
        "Known for awarding the maximum 3 months' compensation for arbitrary dismissal when the employer's defense is weak",
        "Prefers to decide cases on documentary evidence rather than oral testimony",
        "Generally concludes straightforward labour cases within 2–3 hearings",
      ],
      preferences: [
        "Expects precise gratuity calculations with supporting payslip evidence",
        "Values a clear summary table of all claimed amounts with legal basis for each",
        "Prefers submissions organized by claim category (gratuity, notice, leave, bonus, etc.)",
        "Appreciates references to MoHRE complaint records and mediation attempts",
        "Expects strict compliance with Arabic-language requirements for oral submissions",
      ],
      relevantRulings: [
        {
          caseRef: "LAB-2025-04123",
          summary: "Rejected employer's restructuring defense when no board resolution or affected employee list was produced",
          outcome: "Full claim awarded — AED 445,000",
        },
        {
          caseRef: "LAB-2025-01890",
          summary: "Awarded maximum arbitrary dismissal compensation (3 months' salary) to a senior employee with excellent performance records",
          outcome: "Total award of AED 780,000 including gratuity and compensation",
        },
      ],
    },
    documents: [
      { name: "Statement of Claim (Arabic + English)", copies: 3, checked: false },
      { name: "Employment Contract (Original + Copy)", copies: 3, checked: false },
      { name: "Termination Letter (December 22, 2025)", copies: 3, checked: false },
      { name: "Performance Reviews (2023, 2024, 2025)", copies: 3, checked: false },
      { name: "Board Resolution — Bonus Approval (Nov 10, 2025)", copies: 3, checked: false },
      { name: "CFO Email Confirming Individual Bonus Amount", copies: 3, checked: false },
      { name: "Payslips (Last 24 months)", copies: 3, checked: false },
      { name: "MoHRE Complaint Record (Ref: MOHRE-2026-DXB-08412)", copies: 3, checked: false },
      { name: "LinkedIn Job Posting Screenshot (SVP Role)", copies: 3, checked: false },
      { name: "Gratuity Calculation Memorandum", copies: 3, checked: false },
      { name: "Power of Attorney (Notarized, Arabic)", copies: 2, checked: false },
    ],
    talkingPoints: [
      "Your Honour, this is a straightforward case of arbitrary dismissal. Our client served Pinnacle Financial Services with distinction for over 8 years, consistently receiving excellent performance reviews, and was terminated without cause, without warning, and without a genuine restructuring rationale.",
      "The employer claims 'restructuring' but has produced no board resolution, no restructuring plan, and no evidence of any other affected positions. Meanwhile, the same SVP Corporate Banking role was re-posted on LinkedIn within two weeks of our client's termination.",
      "Our client's 2025 annual bonus of AED 180,000 was approved by the board on November 10, 2025 — six weeks before the termination. Under Clause 7.2 of the employment contract, board approval triggers the payment obligation. The employer cannot unilaterally withhold an approved bonus by terminating the employee.",
      "We have prepared a detailed calculation memorandum showing the total claim of AED 891,500, broken down by category with the legal basis for each component. This is at Tab 10 of the evidence bundle for Your Honour's reference.",
    ],
    potentialQuestions: [
      {
        question: "Does the employee's claim include housing and transportation allowances in the basic salary for gratuity calculation purposes?",
        suggestedAnswer:
          "No, Your Honour. We have calculated the gratuity strictly on the basic salary of AED 45,000 per month, excluding all allowances. This is consistent with Article 51 and the Ministerial Resolution No. 1 of 2022, which defines basic salary as the base remuneration excluding housing, transport, and other allowances.",
      },
      {
        question: "Has the employee found new employment since the termination?",
        suggestedAnswer:
          "Our client is currently seeking employment, Your Honour. However, the non-compete clause in his contract — which we believe is unenforceable given its 3-year duration exceeding the statutory maximum — has created uncertainty that has hindered his job search.",
      },
      {
        question: "What is the basis for claiming the full 90-day notice period rather than the 30-day statutory minimum?",
        suggestedAnswer:
          "Clause 4.1 of the employment contract specifies a 90-day notice period for termination of senior employees (Director level and above). The employer provided no notice period whatsoever. Article 43 of the Labour Law permits contractual notice periods longer than the 30-day minimum.",
      },
    ],
  },
  "3": {
    background:
      "This is the enforcement hearing for a DIAC arbitral award of AED 23.7 million in favor of DIFC Investments Ltd against Global Logistics FZE. The award was issued on January 8, 2026, by sole arbitrator Justice (Rtd.) David Williams QC, finding Global Logistics liable for breach of a supply chain management agreement through systematic underperformance, failure to meet SLA benchmarks, and unauthorized subcontracting. The respondent has not voluntarily complied. The DIFC Court has already issued an ex parte freezing order on the respondent's DIFC bank accounts (March 5, 2026), and the respondent's challenge to the freezing order was dismissed on April 15, 2026. The hearing will determine whether to grant the enforcement order.",
    keyArguments: [
      {
        point: "The arbitral award is final and binding under Rule 36 of the DIAC Arbitration Rules 2022 and meets all requirements for enforcement under DIFC Arbitration Law Article 42",
        supportingEvidence: [
          "Certified copy of the final arbitral award dated January 8, 2026",
          "DIAC confirmation letter certifying the award is final and no correction application was filed",
          "Arbitration agreement (Clause 18 of the supply chain management agreement)",
          "No set-aside application filed within the 30-day statutory window",
        ],
      },
      {
        point: "No grounds exist to refuse enforcement under Article 44 of the DIFC Arbitration Law — all due process requirements were met during the arbitration",
        supportingEvidence: [
          "Complete procedural record showing proper notice of all hearings and submissions",
          "Respondent's active participation throughout the arbitration (5 written submissions, 3 hearing days)",
          "Tribunal's procedural order confirming equal treatment of parties",
        ],
      },
      {
        point: "The respondent has identifiable assets within the DIFC and JAFZA that can satisfy the award, justifying the Conduit Jurisdiction pathway",
        supportingEvidence: [
          "DIFC bank account statements showing balances of AED 4.2 million (frozen per court order)",
          "JAFZA warehouse ownership records (estimated value AED 12 million)",
          "Vehicle fleet registration records (47 vehicles, estimated value AED 6.5 million)",
        ],
      },
    ],
    opposingArguments: [
      {
        argument: "The award violates UAE public policy because the damages calculation includes lost future profits that are speculative",
        rebuttal:
          "The DIFC Arbitration Law adopts a narrow interpretation of public policy limited to fundamental principles of UAE law. Lost profit awards are routinely upheld by both DIFC and onshore courts. The tribunal's damages calculation was based on detailed expert evidence from a Big Four accounting firm.",
      },
      {
        argument: "The arbitrator exceeded his jurisdiction by awarding costs at 100% rather than apportioning them between the parties",
        rebuttal:
          "Rule 38 of the DIAC Rules gives the tribunal full discretion on costs allocation. The 100% costs award was specifically reasoned in paragraphs 312–318 of the award based on the respondent's unreasonable conduct during the proceedings.",
      },
    ],
    precedents: [
      {
        caseNumber: "DIFC-2025-00189",
        title: "Dubai Holdings v. Meydan Group — Award Enforcement",
        court: "DIFC Courts",
        date: "October 2025",
        relevance: "DIFC Court enforced a DIAC award of AED 45M, rejecting the respondent's public policy objection on identical grounds",
        outcome: "Full enforcement granted within 3 months of application",
      },
      {
        caseNumber: "DIFC-2024-00412",
        title: "Nakheel v. Drake & Scull International",
        court: "DIFC Court of Appeal",
        date: "May 2025",
        relevance: "Court of Appeal confirmed that the Conduit Jurisdiction route allows enforcement of DIFC orders in onshore Dubai Courts",
        outcome: "Enforcement upheld on appeal; ratification order issued for onshore assets",
      },
      {
        caseNumber: "ARB-2024-01567",
        title: "DP World v. Mediterranean Shipping Co.",
        court: "DIFC Courts",
        date: "January 2025",
        relevance: "Established that failure to file a set-aside application within 30 days precludes all grounds for resisting enforcement except narrow public policy",
        outcome: "Enforcement granted; public policy challenge rejected",
      },
    ],
    judgeProfile: {
      name: "Justice Sir Jeremy Cooke",
      court: "DIFC Courts",
      yearsOnBench: 8,
      specialization: "International Commercial Arbitration, Shipping & Trade, Complex Commercial Disputes",
      rulingTendencies: [
        "Enforces 94% of arbitral awards presented to the DIFC Courts",
        "Takes a strict pro-enforcement stance consistent with the New York Convention's objectives",
        "Applies the 'narrow' public policy exception — limited to violations of fundamental UAE constitutional principles",
        "Known for efficient hearings — typically decides enforcement applications within one hearing session",
        "Values well-organized submissions with clear legal authorities and paginated evidence bundles",
      ],
      preferences: [
        "Expects a concise skeleton argument filed at least 5 days before the hearing",
        "Prefers English-language submissions (DIFC Courts operate in English)",
        "Appreciates a chronological narrative with cross-references to the award paragraphs",
        "Values a clear summary of the enforcement legal framework (DIFC Arbitration Law + NY Convention)",
        "Expects counsel to address potential grounds for refusal proactively, even if not raised by the respondent",
      ],
      relevantRulings: [
        {
          caseRef: "DIFC-2025-00341",
          summary: "Rejected a public policy challenge to a DIAC award on the grounds that lost profit damages are not contrary to UAE public policy",
          outcome: "Full enforcement — AED 18.5M",
        },
        {
          caseRef: "DIFC-2024-00567",
          summary: "Granted a freezing order concurrent with an enforcement application to prevent asset dissipation",
          outcome: "Freezing order sustained; enforcement granted at the next hearing",
        },
      ],
    },
    documents: [
      { name: "Enforcement Application (DIFC Form E)", copies: 3, checked: false },
      { name: "Certified Copy of Arbitral Award", copies: 3, checked: false },
      { name: "Arbitration Agreement (Clause 18 of SCA)", copies: 3, checked: false },
      { name: "DIAC Certification Letter", copies: 3, checked: false },
      { name: "Skeleton Argument for Enforcement", copies: 3, checked: false },
      { name: "Respondent's Asset Schedule", copies: 3, checked: false },
      { name: "Freezing Order (March 5, 2026)", copies: 3, checked: false },
      { name: "Freezing Order Challenge Dismissal (April 15, 2026)", copies: 3, checked: false },
      { name: "Authorities Bundle (DIFC Cases + NY Convention)", copies: 3, checked: false },
      { name: "Witness Statement on Non-Compliance", copies: 3, checked: false },
    ],
    talkingPoints: [
      "My Lord, DIFC Investments seeks enforcement of a DIAC arbitral award in the amount of AED 23.7 million. The award is final, was rendered by a tribunal of impeccable credentials, and the respondent has taken no steps to challenge it within the statutory time limits.",
      "The enforcement framework is clear: Article 42 of the DIFC Arbitration Law requires recognition and enforcement of arbitral awards subject only to the limited exceptions in Article 44. None of those exceptions apply here.",
      "The respondent participated fully in the arbitration proceedings — filing 5 written submissions and attending 3 days of hearings. There can be no suggestion of any due process violation.",
      "This Court has already examined the merits of the freezing order application and dismissed the respondent's challenge on April 15th. We respectfully submit that no new issues arise that would warrant a different outcome on enforcement.",
      "We have identified assets totaling approximately AED 22.7 million within the DIFC and JAFZA jurisdictions. We request that the enforcement order be accompanied by a ratification direction for onshore execution against the JAFZA assets.",
    ],
    potentialQuestions: [
      {
        question: "Has the respondent filed any set-aside application in the seat courts?",
        suggestedAnswer:
          "No, My Lord. The 30-day window for filing a set-aside application under Article 41 of the DIFC Arbitration Law expired on February 7, 2026, without any application being filed. The respondent has waived all grounds for challenge except the narrow public policy exception.",
      },
      {
        question: "What is the current status of the frozen DIFC bank accounts?",
        suggestedAnswer:
          "The freezing order issued on March 5, 2026, captured AED 4.2 million across two accounts at Emirates NBD (DIFC branch). The order remains in force following the dismissal of the respondent's challenge. The bank has confirmed compliance with the order.",
      },
      {
        question: "How do you propose to enforce the order against the JAFZA warehouse and vehicle fleet?",
        suggestedAnswer:
          "We propose a two-step approach, My Lord. First, we request the enforcement order from this Court. Second, we will file a ratification application with the Dubai Courts under the Judicial Authority Law Article 7 — the Conduit Jurisdiction route — to execute against the JAFZA-based assets. We estimate this process will take 8–12 weeks.",
      },
    ],
  },
  "4": {
    background:
      "This is the first hearing for a property handover delay case. Our client, Sara Mohammed Al Hashimi, purchased off-plan Unit 1204 in Jumeirah Village Circle (JVC) for AED 1,450,000 with a contractual handover date of Q3 2025. The developer has failed to complete the project, with current completion estimated at 72%. The client seeks either a full refund with 9% interest or completion with compensation for the delay period. RERA complaint was filed and the developer has offered a delayed handover date of Q4 2026 with no compensation. This hearing will register the case and establish the procedural framework.",
    keyArguments: [
      {
        point: "The developer has materially breached the SPA by failing to deliver the unit by the contractual handover date of September 30, 2025 — a delay now exceeding 9 months",
        supportingEvidence: [
          "Sale and Purchase Agreement (SPA) with completion date in Clause 5.1",
          "RERA project status report showing 72% completion as of April 2026",
          "Formal delay notice sent to developer on October 15, 2025",
          "Developer's acknowledgment letter confirming the delay (November 3, 2025)",
        ],
      },
      {
        point: "Under Dubai Law No. 13 of 2008 (Escrow Law) and the SPA terms, the buyer is entitled to a full refund with 9% annual interest from the date of each payment installment",
        supportingEvidence: [
          "Payment receipts totaling AED 1,450,000 paid into the project escrow account",
          "SPA Clause 12.3 specifying the buyer's right to refund upon material delay exceeding 6 months",
          "RERA registration certificate confirming the project's escrow account details",
        ],
      },
      {
        point: "The buyer has suffered consequential losses including rental costs of AED 7,083/month for alternative accommodation and mortgage interest paid during the delay",
        supportingEvidence: [
          "Tenancy contract for current rental accommodation (AED 85,000/year)",
          "Mortgage pre-approval and interest payments during the delay period",
          "Bank statements showing total interest paid since Q3 2025: AED 32,400",
        ],
      },
    ],
    opposingArguments: [
      {
        argument: "The delay was caused by force majeure events including supply chain disruptions and regulatory approvals from Dubai Municipality",
        rebuttal:
          "Supply chain disruptions that were foreseeable at the time of the SPA execution (signed in 2023, post-pandemic) cannot constitute force majeure under Article 273 of the UAE Civil Code. The developer has not produced evidence of any specific regulatory delay from Dubai Municipality.",
      },
      {
        argument: "The SPA allows the developer a grace period of 12 months beyond the stated completion date",
        rebuttal:
          "RERA has clarified in its 2024 Circular that developers cannot rely on grace periods when the project's actual completion rate is below 80% at the handover date. The project is at 72%, well below this threshold.",
      },
    ],
    precedents: [
      {
        caseNumber: "RE-2025-01456",
        title: "Buyer v. Damac Properties — JVC Handover Delay",
        court: "Dubai Real Estate Court",
        date: "July 2025",
        relevance: "Buyer granted full refund + 9% interest when developer failed to deliver a JVC unit within 6 months of the contractual date",
        outcome: "Full refund of AED 1,800,000 + 9% interest from payment dates",
      },
      {
        caseNumber: "RE-2024-03891",
        title: "Al Fahim v. Select Group — Business Bay Unit",
        court: "Dubai Land Department Tribunal",
        date: "February 2025",
        relevance: "Tribunal rejected developer's force majeure defense for post-2020 supply chain issues",
        outcome: "Full refund ordered — AED 2,100,000",
      },
      {
        caseNumber: "RE-2025-02678",
        title: "Multiple Buyers v. Sobha Realty — Hartland Villas",
        court: "Dubai Real Estate Court",
        date: "November 2025",
        relevance: "Court awarded rental compensation for the delay period in addition to the refund option",
        outcome: "Buyers given choice: refund + interest OR completion + rental compensation",
      },
    ],
    judgeProfile: {
      name: "Judge Khalid bin Rashid",
      court: "Dubai Real Estate Court, Rent Disputes Centre",
      yearsOnBench: 9,
      specialization: "Real Estate Disputes, Off-Plan Sales, Developer-Buyer Litigation",
      rulingTendencies: [
        "Rules in favor of buyers in 71% of handover delay cases, especially when the delay exceeds 6 months",
        "Consistently rejects post-pandemic supply chain arguments as force majeure for contracts signed after 2020",
        "Prefers to offer buyers the choice between refund and completion with compensation",
        "Known for strict scrutiny of developer escrow account compliance",
        "Generally awards the contractual interest rate (typically 9%) rather than a lower statutory rate",
      ],
      preferences: [
        "Expects a clear SPA analysis highlighting the specific breach and remedy provisions",
        "Values RERA project status reports as primary evidence of completion percentage",
        "Prefers a concise summary of payments made with dates and escrow account references",
        "Appreciates evidence of the buyer's mitigation efforts (alternative accommodation costs, communication attempts)",
        "Expects Arabic-language submissions with English translations for key documents",
      ],
      relevantRulings: [
        {
          caseRef: "RE-2025-03412",
          summary: "Ordered full refund when developer's project was at 68% completion at the handover date, rejecting the 12-month grace period",
          outcome: "Refund of AED 2,350,000 + 9% interest from each payment date",
        },
        {
          caseRef: "RE-2025-01890",
          summary: "Awarded rental compensation in addition to delayed handover damages when buyer demonstrated alternative accommodation costs",
          outcome: "Delayed handover + AED 127,000 in rental compensation",
        },
      ],
    },
    documents: [
      { name: "Statement of Claim (Arabic + English)", copies: 3, checked: false },
      { name: "Sale and Purchase Agreement (SPA)", copies: 3, checked: false },
      { name: "Payment Receipts / Escrow Deposits", copies: 3, checked: false },
      { name: "RERA Project Status Report (April 2026)", copies: 3, checked: false },
      { name: "Delay Notice to Developer (Oct 15, 2025)", copies: 3, checked: false },
      { name: "Developer's Acknowledgment Letter (Nov 3, 2025)", copies: 3, checked: false },
      { name: "Tenancy Contract for Alternative Accommodation", copies: 3, checked: false },
      { name: "Mortgage Statements & Interest Payments", copies: 3, checked: false },
      { name: "RERA Complaint Record", copies: 3, checked: false },
      { name: "Power of Attorney (Notarized, Arabic)", copies: 2, checked: false },
    ],
    talkingPoints: [
      "Your Honour, our client purchased Unit 1204 in Jumeirah Village Circle for AED 1,450,000 with a guaranteed handover date of September 30, 2025. It has now been over 9 months since that date, and the project remains at only 72% completion.",
      "The developer has acknowledged the delay in writing and has offered a revised handover date of Q4 2026 — a full year beyond the original date — with no compensation whatsoever. This is unacceptable and contrary to the buyer's rights under the SPA and Dubai Law No. 13 of 2008.",
      "Our client has been forced to incur rental costs of AED 85,000 per year for alternative accommodation, while continuing to service a mortgage on a property she cannot occupy. The total consequential losses now exceed AED 117,000.",
      "We respectfully request that the Court grant our client the option of a full refund of AED 1,450,000 with 9% annual interest from each payment date, or alternatively, order the developer to complete the project with compensation for the delay period.",
    ],
    potentialQuestions: [
      {
        question: "Has the buyer attempted to negotiate directly with the developer before filing this claim?",
        suggestedAnswer:
          "Yes, Your Honour. Our client sent a formal delay notice on October 15, 2025, and followed up with two additional letters in November and December. The developer's only response was the acknowledgment letter offering a delayed handover with no compensation. A RERA complaint was also filed, and the developer failed to reach a satisfactory resolution through that channel.",
      },
      {
        question: "Is the buyer still making mortgage payments on the property?",
        suggestedAnswer:
          "Yes, Your Honour. The mortgage was disbursed in June 2025 in anticipation of the Q3 2025 handover. Our client has paid AED 32,400 in interest charges during the delay period. We submit that these costs are recoverable as consequential losses directly caused by the developer's breach.",
      },
      {
        question: "Does the SPA contain a force majeure clause, and if so, what are its terms?",
        suggestedAnswer:
          "The SPA contains a standard force majeure clause at Section 15, which allows for a delay extension only for events that were 'unforeseeable and beyond the developer's control.' The SPA was signed in March 2023, well after the pandemic. Supply chain disruptions were foreseeable at that time and cannot qualify as force majeure under UAE Civil Code Article 273.",
      },
    ],
  },
};

export default function HearingPrepPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [selectedHearingId, setSelectedHearingId] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  const handleSelectHearing = (id: string) => {
    setSelectedHearingId(id);
    setPreparing(true);
    setPrepared(false);
    setCheckedDocs({});
    setTimeout(() => {
      setPreparing(false);
      setPrepared(true);
    }, 2200);
  };

  const toggleDocCheck = (docName: string) => {
    setCheckedDocs((prev) => ({ ...prev, [docName]: !prev[docName] }));
  };

  const selectedHearing = upcomingHearings.find((h) => h.id === selectedHearingId);
  const prepData = selectedHearingId ? hearingPrepData[selectedHearingId] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <Gavel className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Hearing Prep</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              AI-powered hearing preparation packages with arguments, precedents, and judge analysis
            </p>
          </div>
        </div>
      </div>

      {/* Upcoming Hearings Selector */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider">
            Select an Upcoming Hearing
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="px-4 pb-4 space-y-1">
            {upcomingHearings.map((h) => (
              <button
                key={h.id}
                onClick={() => handleSelectHearing(h.id)}
                className={`w-full flex items-center gap-4 p-4 rounded-lg text-left transition-all ${
                  selectedHearingId === h.id
                    ? "bg-black text-white"
                    : "hover:bg-gray-50 border border-transparent hover:border-gray-200"
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    selectedHearingId === h.id ? "bg-white/20" : "bg-gray-100"
                  }`}
                >
                  <Gavel
                    className={`w-5 h-5 ${selectedHearingId === h.id ? "text-white" : "text-gray-500"}`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-xs font-mono ${
                        selectedHearingId === h.id ? "text-gray-300" : "text-gray-400"
                      }`}
                    >
                      {h.caseNumber}
                    </span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        selectedHearingId === h.id ? "border-white/30 text-gray-300" : ""
                      }`}
                    >
                      {h.hearingType}
                    </Badge>
                  </div>
                  <div
                    className={`text-sm font-medium truncate mt-0.5 ${
                      selectedHearingId === h.id ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {h.subject}
                  </div>
                  <div
                    className={`flex items-center gap-3 text-xs mt-1 ${
                      selectedHearingId === h.id ? "text-gray-400" : "text-gray-500"
                    }`}
                  >
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {h.date}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {h.time}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {h.hall}
                    </span>
                  </div>
                </div>
                <ChevronRight
                  className={`w-4 h-4 flex-shrink-0 ${
                    selectedHearingId === h.id ? "text-gray-400" : "text-gray-300"
                  }`}
                />
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Preparing State */}
      {preparing && (
        <Card>
          <CardContent className="py-20 flex flex-col items-center justify-center">
            <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Preparing Hearing Package...</h3>
            <p className="text-sm text-gray-500 mb-6">
              {selectedHearing?.caseNumber} — {selectedHearing?.hearingType}
            </p>
            <div className="w-64">
              <Progress value={60} className="h-2" />
            </div>
            <div className="mt-4 space-y-1 text-sm text-gray-500">
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Case files analyzed
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Judge profile loaded
              </p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500 animate-spin" /> Generating prep package...
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Prep Package */}
      {prepared && prepData && selectedHearing && (
        <>
          {/* Hearing Info Bar */}
          <Card className="border-black">
            <CardContent className="p-4">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-6 text-sm">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      <span className="font-semibold">{selectedHearing.date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-gray-400" />
                      <span className="font-medium">{selectedHearing.time}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-600">{selectedHearing.court} — {selectedHearing.hall}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Gavel className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-600">{selectedHearing.judge}</span>
                    </div>
                  </div>
                </div>
                <Badge variant="outline" className="text-xs">
                  {selectedHearing.hearingType}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Case Background */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-gray-500" />
                Case Background Brief
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-4 rounded-lg bg-gray-50 border">
                <p className="text-sm text-gray-700 leading-relaxed">{prepData.background}</p>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-12 gap-6">
            {/* Left Column */}
            <div className="col-span-8 space-y-6">
              {/* Key Arguments */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Target className="w-5 h-5 text-gray-500" />
                    Key Arguments to Present
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {prepData.keyArguments.map((arg, i) => (
                    <div key={i} className="p-4 rounded-lg border hover:bg-gray-50 transition-colors">
                      <div className="flex items-start gap-3 mb-3">
                        <div className="w-7 h-7 rounded-full bg-black text-white flex items-center justify-center flex-shrink-0 text-xs font-bold">
                          {i + 1}
                        </div>
                        <p className="text-sm font-semibold text-gray-900 leading-relaxed">{arg.point}</p>
                      </div>
                      <div className="ml-10 space-y-1.5">
                        <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Supporting Evidence</span>
                        {arg.supportingEvidence.map((ev, j) => (
                          <div key={j} className="flex items-start gap-2">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0 mt-0.5" />
                            <span className="text-xs text-gray-600 leading-relaxed">{ev}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Opposing Arguments & Rebuttals */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Shield className="w-5 h-5 text-gray-500" />
                    Anticipated Opposing Arguments & Rebuttals
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {prepData.opposingArguments.map((oa, i) => (
                    <div key={i} className="rounded-lg border overflow-hidden">
                      <div className="p-4 bg-red-50 border-b border-red-200">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[10px] font-semibold text-red-400 uppercase tracking-wider">Opposing Argument</span>
                            <p className="text-sm text-red-800 leading-relaxed mt-1">{oa.argument}</p>
                          </div>
                        </div>
                      </div>
                      <div className="p-4 bg-emerald-50">
                        <div className="flex items-start gap-2">
                          <Shield className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[10px] font-semibold text-emerald-500 uppercase tracking-wider">Suggested Rebuttal</span>
                            <p className="text-sm text-emerald-800 leading-relaxed mt-1">{oa.rebuttal}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Relevant Precedents Table */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-gray-500" />
                    Relevant Precedents
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg border overflow-hidden">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-gray-50 border-b">
                          <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Case</th>
                          <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Court & Date</th>
                          <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Relevance</th>
                          <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Outcome</th>
                        </tr>
                      </thead>
                      <tbody>
                        {prepData.precedents.map((p, i) => (
                          <tr key={i} className="border-b last:border-b-0 hover:bg-gray-50">
                            <td className="px-4 py-3">
                              <div className="text-sm font-medium text-gray-900">{p.title}</div>
                              <div className="text-xs font-mono text-gray-400 mt-0.5">{p.caseNumber}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-sm text-gray-700">{p.court}</div>
                              <div className="text-xs text-gray-400">{p.date}</div>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600 max-w-xs">{p.relevance}</td>
                            <td className="px-4 py-3">
                              <Badge variant="outline" className="text-[10px] whitespace-nowrap">{p.outcome}</Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              {/* Talking Points / Opening Statement */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-gray-500" />
                    Talking Points & Opening Statement
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {prepData.talkingPoints.map((point, i) => (
                    <div key={i} className="flex items-start gap-3 p-4 rounded-lg bg-gray-50 border">
                      <div className="w-6 h-6 rounded-full bg-black text-white flex items-center justify-center flex-shrink-0 text-xs font-bold mt-0.5">
                        {i + 1}
                      </div>
                      <p className="text-sm text-gray-700 leading-relaxed italic">&ldquo;{point}&rdquo;</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Potential Questions from Judge */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <HelpCircle className="w-5 h-5 text-gray-500" />
                    Potential Questions from the Judge
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {prepData.potentialQuestions.map((q, i) => (
                    <div key={i} className="rounded-lg border overflow-hidden">
                      <div className="p-4 bg-purple-50 border-b border-purple-200">
                        <div className="flex items-start gap-2">
                          <HelpCircle className="w-4 h-4 text-purple-600 flex-shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[10px] font-semibold text-purple-400 uppercase tracking-wider">Likely Question</span>
                            <p className="text-sm text-purple-900 leading-relaxed mt-1 font-medium">{q.question}</p>
                          </div>
                        </div>
                      </div>
                      <div className="p-4">
                        <div className="flex items-start gap-2">
                          <Lightbulb className="w-4 h-4 text-gray-500 flex-shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Suggested Response</span>
                            <p className="text-sm text-gray-700 leading-relaxed mt-1">{q.suggestedAnswer}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Right Column */}
            <div className="col-span-4 space-y-6">
              {/* Judge Profile */}
              <Card className="border-black">
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                    <UserCircle className="w-4 h-4" />
                    Judge Profile
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-full bg-black text-white flex items-center justify-center text-lg font-bold">
                      {prepData.judgeProfile.name.split(" ").pop()?.charAt(0)}
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{prepData.judgeProfile.name}</div>
                      <div className="text-xs text-gray-500">{prepData.judgeProfile.court}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="p-2.5 rounded-lg bg-gray-50 text-center">
                      <div className="text-lg font-bold">{prepData.judgeProfile.yearsOnBench}</div>
                      <div className="text-[10px] text-gray-500">Years on Bench</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-gray-50 text-center">
                      <div className="text-[10px] text-gray-500 mb-1">Specialization</div>
                      <div className="text-xs font-medium">{prepData.judgeProfile.specialization.split(",")[0]}</div>
                    </div>
                  </div>

                  <Separator className="my-4" />

                  <div className="mb-4">
                    <h4 className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Ruling Tendencies</h4>
                    <div className="space-y-2">
                      {prepData.judgeProfile.rulingTendencies.map((tendency, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-black flex-shrink-0 mt-1.5" />
                          <span className="text-xs text-gray-600 leading-relaxed">{tendency}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Separator className="my-4" />

                  <div className="mb-4">
                    <h4 className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Court Preferences</h4>
                    <div className="space-y-2">
                      {prepData.judgeProfile.preferences.map((pref, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <ArrowRight className="w-3 h-3 text-gray-400 flex-shrink-0 mt-0.5" />
                          <span className="text-xs text-gray-600 leading-relaxed">{pref}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Separator className="my-4" />

                  <div>
                    <h4 className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Relevant Past Rulings</h4>
                    <div className="space-y-2">
                      {prepData.judgeProfile.relevantRulings.map((ruling, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-gray-50">
                          <div className="text-[10px] font-mono text-gray-400 mb-1">{ruling.caseRef}</div>
                          <p className="text-xs text-gray-600 leading-relaxed">{ruling.summary}</p>
                          <Badge variant="outline" className="text-[9px] mt-1.5">{ruling.outcome}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Documents Checklist */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                    <ListChecks className="w-4 h-4" />
                    Documents to Bring
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-1">
                    {prepData.documents.map((doc, i) => (
                      <button
                        key={i}
                        onClick={() => toggleDocCheck(doc.name)}
                        className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-50 transition-colors text-left group"
                      >
                        {checkedDocs[doc.name] ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-gray-300 group-hover:text-gray-400 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <span
                            className={`text-xs leading-relaxed ${
                              checkedDocs[doc.name] ? "text-gray-400 line-through" : "text-gray-700"
                            }`}
                          >
                            {doc.name}
                          </span>
                        </div>
                        <span className="text-[10px] text-gray-400 flex-shrink-0">×{doc.copies}</span>
                      </button>
                    ))}
                  </div>
                  <Separator className="my-3" />
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>
                      {Object.values(checkedDocs).filter(Boolean).length} / {prepData.documents.length} checked
                    </span>
                    <Progress
                      value={
                        (Object.values(checkedDocs).filter(Boolean).length / prepData.documents.length) * 100
                      }
                      className="w-20 h-1.5"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
