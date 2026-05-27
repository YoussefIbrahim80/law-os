"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  BrainCircuit,
  TrendingUp,
  TrendingDown,
  Minus,
  BarChart3,
  Target,
  Clock,
  Scale,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  ChevronRight,
  Sparkles,
  Gavel,
  Users,
  MapPin,
  FileText,
  CalendarClock,
  CheckCircle,
  XCircle,
  ArrowRight,
  Lightbulb,
} from "lucide-react";

interface DummyCase {
  id: string;
  fileNumber: string;
  subject: string;
  client: string;
  court: string;
  type: string;
  filingDate: string;
}

interface PredictionFactor {
  label: string;
  impact: number;
  icon: React.ReactNode;
  detail: string;
}

interface SimilarCase {
  caseNumber: string;
  title: string;
  court: string;
  outcome: "won" | "lost" | "settled";
  similarity: number;
  date: string;
  award?: string;
}

const dummyCases: DummyCase[] = [
  {
    id: "1",
    fileNumber: "CIV-2026-04218",
    subject: "Breach of Construction Contract — Al Reem Island Development",
    client: "Emirates Construction Group LLC",
    court: "Abu Dhabi Court of First Instance",
    type: "Civil — Contract Dispute",
    filingDate: "March 12, 2026",
  },
  {
    id: "2",
    fileNumber: "LAB-2026-01893",
    subject: "Wrongful Termination & End-of-Service Gratuity Claim",
    client: "Ahmed bin Khalid Al Mansoori",
    court: "Dubai Labour Court",
    type: "Labour — Employment Dispute",
    filingDate: "January 28, 2026",
  },
  {
    id: "3",
    fileNumber: "COM-2025-09741",
    subject: "Commercial Agency Termination — Exclusive Distribution Rights",
    client: "Gulf Trading & Distribution FZCO",
    court: "Dubai Court of First Instance",
    type: "Commercial — Agency Dispute",
    filingDate: "November 5, 2025",
  },
  {
    id: "4",
    fileNumber: "DIFC-2026-00347",
    subject: "Arbitral Award Enforcement — Supply Chain Agreement",
    client: "DIFC Investments Ltd",
    court: "DIFC Courts",
    type: "Arbitration — Enforcement",
    filingDate: "February 18, 2026",
  },
  {
    id: "5",
    fileNumber: "CIV-2026-05612",
    subject: "Property Handover Delay — Jumeirah Village Circle Unit 1204",
    client: "Sara Mohammed Al Hashimi",
    court: "Dubai Real Estate Court (Land Department)",
    type: "Real Estate — Developer Dispute",
    filingDate: "April 3, 2026",
  },
];

const predictionData: Record<
  string,
  {
    probability: number;
    confidence: number;
    factors: PredictionFactor[];
    similarCases: SimilarCase[];
    strategies: string[];
    timelineMonths: number;
    timelineRange: string;
  }
> = {
  "1": {
    probability: 73,
    confidence: 82,
    factors: [
      {
        label: "Strength of Evidence",
        impact: 18,
        icon: <ShieldCheck className="w-4 h-4" />,
        detail:
          "Signed contract, site inspection reports, and documented delays support the claim. Engineer's progress certificates confirm 34% shortfall.",
      },
      {
        label: "Judge History",
        impact: 8,
        icon: <Gavel className="w-4 h-4" />,
        detail:
          "Judge Fatima Al Zaabi has ruled in favor of claimants in 67% of similar construction disputes in the past 3 years.",
      },
      {
        label: "Jurisdiction Precedent",
        impact: 12,
        icon: <MapPin className="w-4 h-4" />,
        detail:
          "Abu Dhabi courts have consistently upheld contractor liability for delays exceeding 90 days per UAE Civil Code Article 386.",
      },
      {
        label: "Opposing Counsel",
        impact: -7,
        icon: <Users className="w-4 h-4" />,
        detail:
          "Baker McKenzie Habib Al Mulla — top-tier firm with 78% success rate in construction litigation. Strong counter-arguments expected.",
      },
      {
        label: "Timeline Position",
        impact: 5,
        icon: <CalendarClock className="w-4 h-4" />,
        detail:
          "Case filed within limitation period. Early-stage filing allows comprehensive evidence gathering and expert testimony.",
      },
    ],
    similarCases: [
      {
        caseNumber: "CIV-2024-03891",
        title: "Al Habtoor Engineering v. National Contracting",
        court: "Abu Dhabi Court of Appeal",
        outcome: "won",
        similarity: 91,
        date: "September 2024",
        award: "AED 12,400,000",
      },
      {
        caseNumber: "CIV-2023-07234",
        title: "Dubai Constructions LLC v. Emaar Properties",
        court: "Dubai Court of Cassation",
        outcome: "settled",
        similarity: 84,
        date: "March 2024",
        award: "AED 8,200,000 (Settlement)",
      },
      {
        caseNumber: "CIV-2024-01562",
        title: "Aldar Projects v. Gulf Contracting Group",
        court: "Abu Dhabi Court of First Instance",
        outcome: "won",
        similarity: 79,
        date: "December 2024",
        award: "AED 5,600,000",
      },
      {
        caseNumber: "CIV-2023-04189",
        title: "Musanada v. Premier Building Solutions",
        court: "Abu Dhabi Court of Appeal",
        outcome: "lost",
        similarity: 72,
        date: "July 2023",
      },
    ],
    strategies: [
      "File a motion for interim measures to preserve key site evidence and prevent demolition or alteration of the disputed construction work",
      "Engage an independent RICS-certified quantity surveyor to prepare a detailed valuation report quantifying the financial loss at AED 14.2M",
      "Leverage the engineer's progress certificates (Certificates #7–#12) as primary evidence of the 34% shortfall in deliverables",
      "Seek mediation through the Abu Dhabi Commercial Conciliation Centre before the first hearing — the court increasingly favors parties who attempt ADR",
      "Prepare for jurisdictional arguments: ensure all correspondence is in Arabic as required by Abu Dhabi Court procedures",
    ],
    timelineMonths: 14,
    timelineRange: "12–18 months",
  },
  "2": {
    probability: 81,
    confidence: 88,
    factors: [
      {
        label: "Strength of Evidence",
        impact: 22,
        icon: <ShieldCheck className="w-4 h-4" />,
        detail:
          "Employment contract, termination letter without stated cause, and payslips all confirm wrongful termination. No performance warnings on file.",
      },
      {
        label: "Judge History",
        impact: 14,
        icon: <Gavel className="w-4 h-4" />,
        detail:
          "Dubai Labour Court judges historically rule in favor of employees in 74% of wrongful termination cases.",
      },
      {
        label: "Jurisdiction Precedent",
        impact: 15,
        icon: <MapPin className="w-4 h-4" />,
        detail:
          "UAE Federal Decree-Law No. 33 of 2021 clearly protects employees from arbitrary dismissal (Articles 42–47).",
      },
      {
        label: "Opposing Counsel",
        impact: -5,
        icon: <Users className="w-4 h-4" />,
        detail:
          "In-house legal team. Moderate litigation experience, less likely to present complex procedural defenses.",
      },
      {
        label: "Timeline Position",
        impact: 3,
        icon: <CalendarClock className="w-4 h-4" />,
        detail:
          "Claim filed within the one-year statutory limitation. All MoHRE complaint procedures followed correctly.",
      },
    ],
    similarCases: [
      {
        caseNumber: "LAB-2025-02341",
        title: "Saeed Al Falasi v. Emirates Airlines Group",
        court: "Dubai Labour Court",
        outcome: "won",
        similarity: 93,
        date: "August 2025",
        award: "AED 487,000",
      },
      {
        caseNumber: "LAB-2024-05672",
        title: "Priya Sharma v. Dubai International Hotels",
        court: "Dubai Labour Court",
        outcome: "won",
        similarity: 87,
        date: "April 2025",
        award: "AED 312,000",
      },
      {
        caseNumber: "LAB-2024-01298",
        title: "Carlos Mendez v. Abu Dhabi National Oil Co.",
        court: "Abu Dhabi Labour Court",
        outcome: "settled",
        similarity: 81,
        date: "November 2024",
        award: "AED 540,000 (Settlement)",
      },
    ],
    strategies: [
      "Emphasize the absence of any written performance warnings as required under Article 44 of the Labour Law before termination",
      "Calculate full end-of-service gratuity per Article 51: 21 days/year for first 5 years, 30 days/year thereafter — total estimated at AED 284,000",
      "Claim compensation for arbitrary dismissal per Article 47: up to 3 months' salary (AED 135,000)",
      "Request unpaid leave encashment of 42 accrued annual leave days at AED 1,500/day",
      "Submit MoHRE complaint records as evidence that the employer refused amicable settlement",
    ],
    timelineMonths: 6,
    timelineRange: "4–8 months",
  },
  "3": {
    probability: 58,
    confidence: 71,
    factors: [
      {
        label: "Strength of Evidence",
        impact: 10,
        icon: <ShieldCheck className="w-4 h-4" />,
        detail:
          "Original agency agreement and exclusivity clause are clear, but the principal's notice of termination cites a contractual breach that requires rebuttal.",
      },
      {
        label: "Judge History",
        impact: -3,
        icon: <Gavel className="w-4 h-4" />,
        detail:
          "Judge Rashid Al Maktoum has favored principals in 55% of commercial agency disputes citing performance-based termination.",
      },
      {
        label: "Jurisdiction Precedent",
        impact: 6,
        icon: <MapPin className="w-4 h-4" />,
        detail:
          "UAE Commercial Agencies Law (Federal Law No. 18 of 1981) provides strong protections but recent amendments have eased principal's ability to terminate.",
      },
      {
        label: "Opposing Counsel",
        impact: -12,
        icon: <Users className="w-4 h-4" />,
        detail:
          "Al Tamimi & Company — most experienced commercial agency litigation team in the UAE, with 85% success rate for principals.",
      },
      {
        label: "Timeline Position",
        impact: -2,
        icon: <CalendarClock className="w-4 h-4" />,
        detail:
          "Case has been pending for 6 months. Delay in filing counter-evidence may weaken the claim.",
      },
    ],
    similarCases: [
      {
        caseNumber: "COM-2024-06712",
        title: "Arabian Distribution v. Samsung Gulf Electronics",
        court: "Dubai Court of Cassation",
        outcome: "lost",
        similarity: 86,
        date: "June 2025",
      },
      {
        caseNumber: "COM-2023-03291",
        title: "Gulf Agencies LLC v. Nestlé Middle East",
        court: "Abu Dhabi Court of Appeal",
        outcome: "won",
        similarity: 78,
        date: "January 2024",
        award: "AED 3,200,000",
      },
      {
        caseNumber: "COM-2024-08456",
        title: "National Trading v. Unilever Arabia",
        court: "Dubai Court of First Instance",
        outcome: "settled",
        similarity: 74,
        date: "March 2025",
        award: "AED 1,800,000 (Settlement)",
      },
      {
        caseNumber: "COM-2023-01187",
        title: "Emirates Commercial Agencies v. LG Electronics",
        court: "Federal Supreme Court",
        outcome: "lost",
        similarity: 69,
        date: "September 2023",
      },
    ],
    strategies: [
      "Gather all sales reports and performance data to rebut the principal's claims of underperformance — show consistent YoY growth of 12%",
      "File an urgent motion to maintain the agency registration with the Ministry of Economy pending trial outcome",
      "Invoke Article 8 of the Commercial Agencies Law: the agent is entitled to compensation even if termination is justified",
      "Prepare a damages calculation covering: loss of exclusivity premium, invested marketing costs (AED 2.1M), and lost future commissions",
      "Explore settlement negotiations — similar cases have settled at 18–24 months of average commission revenue",
    ],
    timelineMonths: 18,
    timelineRange: "14–24 months",
  },
  "4": {
    probability: 89,
    confidence: 93,
    factors: [
      {
        label: "Strength of Evidence",
        impact: 25,
        icon: <ShieldCheck className="w-4 h-4" />,
        detail:
          "Final arbitral award issued under DIAC Rules with clear reasoning. Award is from a recognized international arbitration center.",
      },
      {
        label: "Judge History",
        impact: 12,
        icon: <Gavel className="w-4 h-4" />,
        detail:
          "DIFC judges enforce 94% of arbitral awards. Justice Sir Jeremy Cooke has a strong record of upholding New York Convention principles.",
      },
      {
        label: "Jurisdiction Precedent",
        impact: 18,
        icon: <MapPin className="w-4 h-4" />,
        detail:
          "DIFC Law No. 1 of 2008 and the New York Convention provide a robust framework for enforcement. The Conduit Jurisdiction route is well-established.",
      },
      {
        label: "Opposing Counsel",
        impact: -4,
        icon: <Users className="w-4 h-4" />,
        detail:
          "Clyde & Co — experienced but limited grounds to challenge enforcement under DIFC Arbitration Law Article 44.",
      },
      {
        label: "Timeline Position",
        impact: 8,
        icon: <CalendarClock className="w-4 h-4" />,
        detail:
          "Application filed promptly within 30 days of the award. All procedural requirements met for immediate enforcement.",
      },
    ],
    similarCases: [
      {
        caseNumber: "DIFC-2025-00189",
        title: "Dubai Holdings v. Meydan Group — Award Enforcement",
        court: "DIFC Courts",
        outcome: "won",
        similarity: 94,
        date: "October 2025",
        award: "AED 45,000,000",
      },
      {
        caseNumber: "DIFC-2024-00412",
        title: "Nakheel v. Drake & Scull International",
        court: "DIFC Court of Appeal",
        outcome: "won",
        similarity: 89,
        date: "May 2025",
        award: "AED 22,300,000",
      },
      {
        caseNumber: "DIFC-2024-00098",
        title: "DP World v. Mediterranean Shipping Co.",
        court: "DIFC Courts",
        outcome: "won",
        similarity: 82,
        date: "January 2025",
        award: "USD 8,700,000",
      },
    ],
    strategies: [
      "File the enforcement application directly with the DIFC Courts under the Conduit Jurisdiction (Judicial Authority Law Article 7)",
      "Pre-emptively address potential challenges under Article 44 (public policy exception) by preparing a memorandum on UAE public policy compliance",
      "Request a freezing order on the respondent's DIFC-based assets simultaneously with the enforcement application",
      "Prepare for ratification in onshore Dubai Courts via the JAL gateway if assets are outside DIFC jurisdiction",
      "Ensure all award documents are properly certified and translated into Arabic for dual-jurisdiction enforcement",
    ],
    timelineMonths: 4,
    timelineRange: "3–6 months",
  },
  "5": {
    probability: 77,
    confidence: 85,
    factors: [
      {
        label: "Strength of Evidence",
        impact: 20,
        icon: <ShieldCheck className="w-4 h-4" />,
        detail:
          "SPA contract guarantees handover by Q3 2025. Developer's own marketing materials confirm the promised date. RERA complaint filed with documentation.",
      },
      {
        label: "Judge History",
        impact: 10,
        icon: <Gavel className="w-4 h-4" />,
        detail:
          "Dubai Real Estate Court (Rent Disputes Centre) rules in favor of buyers in 71% of delayed handover cases under Law No. 13 of 2008.",
      },
      {
        label: "Jurisdiction Precedent",
        impact: 14,
        icon: <MapPin className="w-4 h-4" />,
        detail:
          "Dubai Law No. 13 of 2008 (Escrow Law) and RERA regulations clearly establish buyer rights for handover delays. Compensation is well-defined.",
      },
      {
        label: "Opposing Counsel",
        impact: -8,
        icon: <Users className="w-4 h-4" />,
        detail:
          "Developer's in-house legal team augmented by Hadef & Partners. They will likely argue force majeure or regulatory delays.",
      },
      {
        label: "Timeline Position",
        impact: 5,
        icon: <CalendarClock className="w-4 h-4" />,
        detail:
          "Delay now exceeds 9 months past the contractual handover date. RERA complaint and formal notice were served within deadlines.",
      },
    ],
    similarCases: [
      {
        caseNumber: "RE-2025-01456",
        title: "Buyer v. Damac Properties — JVC Handover Delay",
        court: "Dubai Real Estate Court",
        outcome: "won",
        similarity: 92,
        date: "July 2025",
        award: "Full refund + 9% interest",
      },
      {
        caseNumber: "RE-2024-03891",
        title: "Al Fahim v. Select Group — Business Bay Unit",
        court: "Dubai Land Department Tribunal",
        outcome: "won",
        similarity: 85,
        date: "February 2025",
        award: "AED 2,100,000 refund",
      },
      {
        caseNumber: "RE-2024-02167",
        title: "Multiple Buyers v. Azizi Developments — Delay Claims",
        court: "Dubai Real Estate Court",
        outcome: "settled",
        similarity: 79,
        date: "November 2024",
        award: "Partial refund + unit upgrade",
      },
    ],
    strategies: [
      "File a formal RERA complaint requesting contract cancellation with full refund of AED 1,450,000 plus 9% annual interest per SPA terms",
      "Alternatively, negotiate a compensation package: rent reimbursement (AED 85,000/year) for the delay period plus penalty per the SPA",
      "Obtain a DLD certificate confirming the unit's current completion status — estimated at 72%, well below the promised 100%",
      "Prepare evidence of consequential losses: rental costs incurred while awaiting handover, mortgage interest paid during the delay",
      "If the developer offers a unit swap, ensure the replacement unit is of equal or greater value with a new completion guarantee backed by escrow",
    ],
    timelineMonths: 10,
    timelineRange: "8–14 months",
  },
};

function CircularGauge({
  value,
  size = 180,
  strokeWidth = 12,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  const color =
    value >= 70 ? "stroke-emerald-500" : value >= 45 ? "stroke-amber-500" : "stroke-red-500";

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f3f4f6"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          className={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 1s ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold">{value}%</span>
        <span className="text-xs text-gray-500 uppercase tracking-wider mt-1">
          Success Rate
        </span>
      </div>
    </div>
  );
}

function ImpactBar({ impact, label }: { impact: number; label: string }) {
  const isPositive = impact >= 0;
  const absImpact = Math.abs(impact);
  const maxWidth = 60;
  const barWidth = (absImpact / 25) * maxWidth;

  return (
    <div className="flex items-center gap-3 w-full">
      <div className="flex items-center justify-end w-8">
        <span
          className={`text-xs font-bold ${
            isPositive ? "text-emerald-600" : "text-red-600"
          }`}
        >
          {isPositive ? "+" : ""}
          {impact}%
        </span>
      </div>
      <div className="flex-1 flex items-center h-3">
        {!isPositive && (
          <div className="flex-1 flex justify-end">
            <div
              className="h-full bg-red-400 rounded-l-full"
              style={{ width: `${barWidth}%`, minWidth: 4, transition: "width 0.8s ease-out" }}
            />
          </div>
        )}
        <div className="w-px h-5 bg-gray-300 flex-shrink-0" />
        {isPositive && (
          <div className="flex-1">
            <div
              className="h-full bg-emerald-400 rounded-r-full"
              style={{ width: `${barWidth}%`, minWidth: 4, transition: "width 0.8s ease-out" }}
            />
          </div>
        )}
        {!isPositive && <div className="flex-1" />}
        {isPositive && <div className="flex-1" />}
      </div>
    </div>
  );
}

export default function CasePredictionPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzed, setAnalyzed] = useState(false);

  const handleSelectCase = (caseId: string) => {
    setSelectedCaseId(caseId);
    setAnalyzing(true);
    setAnalyzed(false);
    setTimeout(() => {
      setAnalyzing(false);
      setAnalyzed(true);
    }, 2000);
  };

  const handleRegenerate = () => {
    setAnalyzing(true);
    setAnalyzed(false);
    setTimeout(() => {
      setAnalyzing(false);
      setAnalyzed(true);
    }, 2000);
  };

  const selectedCase = dummyCases.find((c) => c.id === selectedCaseId);
  const prediction = selectedCaseId ? predictionData[selectedCaseId] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <BrainCircuit className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Case Prediction</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Predict case outcomes with AI-powered risk analysis and confidence scoring
            </p>
          </div>
        </div>
        {analyzed && (
          <Button onClick={handleRegenerate} className="gap-2 bg-black hover:bg-gray-800 text-white">
            <RefreshCw className="w-4 h-4" />
            Regenerate Analysis
          </Button>
        )}
      </div>

      {/* Case Selector */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider">
            Select a Case to Analyze
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="px-4 pb-4 space-y-1">
            {dummyCases.map((c) => (
              <button
                key={c.id}
                onClick={() => handleSelectCase(c.id)}
                className={`w-full flex items-center gap-4 p-3.5 rounded-lg text-left transition-all ${
                  selectedCaseId === c.id
                    ? "bg-black text-white"
                    : "hover:bg-gray-50 border border-transparent hover:border-gray-200"
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    selectedCaseId === c.id ? "bg-white/20" : "bg-gray-100"
                  }`}
                >
                  <Scale
                    className={`w-4 h-4 ${selectedCaseId === c.id ? "text-white" : "text-gray-500"}`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-mono ${
                        selectedCaseId === c.id ? "text-gray-300" : "text-gray-400"
                      }`}
                    >
                      {c.fileNumber}
                    </span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        selectedCaseId === c.id
                          ? "border-white/30 text-gray-300"
                          : ""
                      }`}
                    >
                      {c.type}
                    </Badge>
                  </div>
                  <div
                    className={`text-sm font-medium truncate mt-0.5 ${
                      selectedCaseId === c.id ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {c.subject}
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      selectedCaseId === c.id ? "text-gray-400" : "text-gray-500"
                    }`}
                  >
                    {c.client} · {c.court} · Filed {c.filingDate}
                  </div>
                </div>
                <ChevronRight
                  className={`w-4 h-4 flex-shrink-0 ${
                    selectedCaseId === c.id ? "text-gray-400" : "text-gray-300"
                  }`}
                />
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Analyzing State */}
      {analyzing && (
        <Card>
          <CardContent className="py-20 flex flex-col items-center justify-center">
            <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Analyzing Case Outcome...</h3>
            <p className="text-sm text-gray-500 mb-6">{selectedCase?.fileNumber} — {selectedCase?.subject}</p>
            <div className="w-64">
              <Progress value={65} className="h-2" />
            </div>
            <div className="mt-4 space-y-1 text-sm text-gray-500">
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Case data extracted
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Similar precedents found
              </p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500 animate-spin" /> Running predictive model...
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Prediction Results */}
      {analyzed && prediction && selectedCase && (
        <>
          {/* Top Section: Gauge + Confidence + Timeline */}
          <div className="grid grid-cols-12 gap-6">
            {/* Circular Gauge */}
            <div className="col-span-4">
              <Card className="h-full">
                <CardContent className="p-6 flex flex-col items-center justify-center h-full">
                  <CircularGauge value={prediction.probability} />
                  <div className="mt-4 text-center">
                    <Badge
                      className={`text-xs px-3 py-1 ${
                        prediction.probability >= 70
                          ? "bg-emerald-100 text-emerald-700"
                          : prediction.probability >= 45
                          ? "bg-amber-100 text-amber-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {prediction.probability >= 70
                        ? "Favorable"
                        : prediction.probability >= 45
                        ? "Neutral"
                        : "Unfavorable"}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Confidence + Quick Stats */}
            <div className="col-span-4">
              <Card className="h-full">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider">
                    Confidence Level
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-3xl font-bold">{prediction.confidence}%</span>
                      <Target className="w-5 h-5 text-gray-400" />
                    </div>
                    <Progress value={prediction.confidence} className="h-2.5" />
                    <p className="text-xs text-gray-500 mt-2">
                      Based on {prediction.similarCases.length} similar cases and {prediction.factors.length} analyzed factors
                    </p>
                  </div>
                  <Separator />
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Model Version</span>
                      <span className="font-medium font-mono text-xs">E-CASE AI v3.2</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Training Data</span>
                      <span className="font-medium">47,200+ UAE cases</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Last Updated</span>
                      <span className="font-medium">May 2026</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Timeline Forecast */}
            <div className="col-span-4">
              <Card className="h-full">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider">
                    Timeline Forecast
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-md bg-gray-100 flex items-center justify-center">
                      <CalendarClock className="w-7 h-7 text-gray-600" />
                    </div>
                    <div>
                      <div className="text-3xl font-bold">
                        {prediction.timelineMonths}
                        <span className="text-sm font-normal text-gray-400 ml-1">months</span>
                      </div>
                      <p className="text-xs text-gray-500">Estimated duration</p>
                    </div>
                  </div>
                  <Separator />
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Range</span>
                      <span className="font-medium">{prediction.timelineRange}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Filed</span>
                      <span className="font-medium">{selectedCase.filingDate}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Court</span>
                      <span className="font-medium text-xs">{selectedCase.court}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Case Type</span>
                      <Badge variant="outline" className="text-[10px]">{selectedCase.type}</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Factors Section */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-gray-500" />
                  Factors Affecting Prediction
                </CardTitle>
                <div className="flex items-center gap-4 text-xs text-gray-400">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-2 bg-emerald-400 rounded-full" />
                    Favorable
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-2 bg-red-400 rounded-full" />
                    Unfavorable
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {prediction.factors.map((factor, i) => (
                <div
                  key={i}
                  className="flex items-start gap-4 p-4 rounded-lg border hover:bg-gray-50 transition-colors"
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      factor.impact >= 0 ? "bg-emerald-100 text-emerald-600" : "bg-red-100 text-red-600"
                    }`}
                  >
                    {factor.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <span className="text-sm font-semibold text-gray-900">{factor.label}</span>
                      {factor.impact >= 0 ? (
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5 text-red-500" />
                      )}
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed mb-3">{factor.detail}</p>
                    <ImpactBar impact={factor.impact} label={factor.label} />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Bottom Grid: Similar Cases + Strategies */}
          <div className="grid grid-cols-12 gap-6">
            {/* Similar Cases */}
            <div className="col-span-7">
              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Scale className="w-5 h-5 text-gray-500" />
                    Similar Past Cases
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {prediction.similarCases.map((sc, i) => (
                    <div
                      key={i}
                      className="flex items-start justify-between p-4 rounded-lg border hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                            sc.outcome === "won"
                              ? "bg-emerald-100"
                              : sc.outcome === "settled"
                              ? "bg-amber-100"
                              : "bg-red-100"
                          }`}
                        >
                          {sc.outcome === "won" ? (
                            <CheckCircle className="w-4 h-4 text-emerald-600" />
                          ) : sc.outcome === "settled" ? (
                            <Minus className="w-4 h-4 text-amber-600" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-600" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-gray-900">{sc.title}</div>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="text-xs font-mono text-gray-400">{sc.caseNumber}</span>
                            <span className="text-gray-300">·</span>
                            <span className="text-xs text-gray-500">{sc.court}</span>
                            <span className="text-gray-300">·</span>
                            <span className="text-xs text-gray-500">{sc.date}</span>
                          </div>
                          {sc.award && (
                            <div className="text-xs font-medium text-gray-600 mt-1">{sc.award}</div>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0 ml-4">
                        <Badge
                          className={`text-[10px] ${
                            sc.outcome === "won"
                              ? "bg-emerald-100 text-emerald-700"
                              : sc.outcome === "settled"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {sc.outcome === "won"
                            ? "Won"
                            : sc.outcome === "settled"
                            ? "Settled"
                            : "Lost"}
                        </Badge>
                        <span className="text-xs text-gray-400">{sc.similarity}% similar</span>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Recommended Strategy */}
            <div className="col-span-5">
              <Card className="h-full border-black">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Lightbulb className="w-5 h-5 text-gray-500" />
                    Recommended Strategy
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {prediction.strategies.map((strategy, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                        <div className="w-6 h-6 rounded-full bg-black text-white flex items-center justify-center flex-shrink-0 text-xs font-bold">
                          {i + 1}
                        </div>
                        <p className="text-sm text-gray-700 leading-relaxed">{strategy}</p>
                      </div>
                    ))}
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
