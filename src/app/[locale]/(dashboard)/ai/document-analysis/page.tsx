"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Upload,
  FileText,
  Search,
  AlertTriangle,
  CheckCircle,
  Clock,
  Users,
  Calendar,
  DollarSign,
  Shield,
  Eye,
  Scale,
  Building,
  Sparkles,
  File,
  X,
} from "lucide-react";

interface Entity {
  type: string;
  value: string;
  confidence: number;
  icon: React.ReactNode;
}

interface RiskItem {
  level: "high" | "medium" | "low";
  title: string;
  description: string;
  clause: string;
}

const mockEntities: Entity[] = [
  { type: "Lessor", value: "Emirates Real Estate Holdings LLC", confidence: 98, icon: <Building className="w-4 h-4" /> },
  { type: "Lessee", value: "Gulf Commercial Trading FZ-LLC", confidence: 97, icon: <Users className="w-4 h-4" /> },
  { type: "Guarantor", value: "Ahmed Bin Rashid Al Maktoum", confidence: 94, icon: <Shield className="w-4 h-4" /> },
  { type: "Effective Date", value: "March 1, 2026", confidence: 99, icon: <Calendar className="w-4 h-4" /> },
  { type: "Expiry Date", value: "February 28, 2031", confidence: 99, icon: <Calendar className="w-4 h-4" /> },
  { type: "Annual Rent", value: "AED 1,200,000", confidence: 96, icon: <DollarSign className="w-4 h-4" /> },
  { type: "Security Deposit", value: "AED 300,000", confidence: 95, icon: <DollarSign className="w-4 h-4" /> },
  { type: "Penalty Rate", value: "12% per annum on late payments", confidence: 91, icon: <AlertTriangle className="w-4 h-4" /> },
  { type: "Governing Law", value: "UAE Federal Law & Dubai RERA Regulations", confidence: 97, icon: <Scale className="w-4 h-4" /> },
  { type: "Property Location", value: "Office 2301, Business Bay Tower, Dubai, UAE", confidence: 93, icon: <Building className="w-4 h-4" /> },
];

const mockRisks: RiskItem[] = [
  {
    level: "high",
    title: "Unlimited Personal Guarantee",
    description: "Clause 14.2 requires the guarantor to provide an unlimited personal guarantee for all obligations under the lease, including consequential damages. This creates uncapped personal liability exposure.",
    clause: "Clause 14.2",
  },
  {
    level: "high",
    title: "Unilateral Rent Escalation",
    description: "Clause 7.3 allows the lessor to increase rent by up to 15% annually at their sole discretion, which exceeds the RERA Index cap. This clause may be unenforceable but creates dispute risk.",
    clause: "Clause 7.3",
  },
  {
    level: "medium",
    title: "Broad Termination Rights",
    description: "Clause 18.1 grants the lessor the right to terminate with only 30 days' notice for 'any breach,' without specifying materiality thresholds or cure periods.",
    clause: "Clause 18.1",
  },
  {
    level: "medium",
    title: "Restrictive Assignment Clause",
    description: "Clause 12.4 prohibits assignment or subletting without lessor consent, which 'shall not be unreasonably withheld' but provides no timeline for response.",
    clause: "Clause 12.4",
  },
  {
    level: "low",
    title: "Maintenance Obligations",
    description: "Clause 9.1 assigns all structural and non-structural maintenance to the lessee, which is broader than standard commercial lease terms in Dubai.",
    clause: "Clause 9.1",
  },
  {
    level: "low",
    title: "Insurance Requirements",
    description: "Clause 11.3 requires comprehensive insurance but does not specify minimum coverage amounts or approved providers.",
    clause: "Clause 11.3",
  },
];

const mockSummary = {
  title: "Commercial Lease Agreement — Business Bay Tower, Dubai",
  type: "Property Lease Agreement",
  pages: 34,
  language: "English (with Arabic governing version)",
  executionStatus: "Unsigned Draft — Version 3",
  summary: `This is a five-year commercial lease agreement for premium office space (Unit 2301) in Business Bay Tower, Dubai. The agreement is between Emirates Real Estate Holdings LLC (Lessor) and Gulf Commercial Trading FZ-LLC (Lessee), with Ahmed Bin Rashid Al Maktoum acting as personal guarantor.

The total lease value over the 5-year term is AED 6,000,000 (AED 1,200,000 per annum), payable in four quarterly installments via post-dated cheques. A security deposit of AED 300,000 (equivalent to 3 months' rent) is required prior to key handover.

The agreement includes standard RERA-compliant terms with several notable deviations that require legal review, particularly regarding rent escalation provisions, personal guarantee scope, and termination rights.`,
  keyTerms: [
    "5-year fixed term with no renewal option specified",
    "Quarterly payment via post-dated cheques",
    "15% annual rent escalation at lessor's discretion",
    "3-month security deposit (AED 300,000)",
    "Unlimited personal guarantee by third party",
    "30-day termination notice for any breach",
    "All maintenance costs borne by lessee",
    "Dubai Courts exclusive jurisdiction",
  ],
};

const mockRawText = `COMMERCIAL LEASE AGREEMENT

This Commercial Lease Agreement ("Agreement") is entered into on this 1st day of March 2026, by and between:

LESSOR: Emirates Real Estate Holdings LLC, a limited liability company incorporated under the laws of the United Arab Emirates, with commercial license number 123456, having its registered office at Dubai Marina, Tower B, Floor 42 (hereinafter referred to as the "Lessor");

AND

LESSEE: Gulf Commercial Trading FZ-LLC, a free zone limited liability company incorporated under the rules and regulations of the Dubai Multi Commodities Centre, with DMCC license number 789012, having its registered office at JLT, Cluster Y (hereinafter referred to as the "Lessee");

GUARANTOR: Ahmed Bin Rashid Al Maktoum, UAE National, holder of Emirates ID No. 784-XXXX-XXXXXXX-X (hereinafter referred to as the "Guarantor").

WHEREAS the Lessor is the registered owner of the commercial property described herein; and WHEREAS the Lessee desires to lease the said property for commercial office use;

NOW THEREFORE, in consideration of the mutual covenants and agreements contained herein, the parties agree as follows:

1. DEFINITIONS AND INTERPRETATION

1.1 "Property" means Office Unit No. 2301, located at Business Bay Tower, Business Bay, Dubai, United Arab Emirates, comprising a total area of approximately 3,200 square feet.

1.2 "Term" means the period of five (5) years commencing on March 1, 2026 and expiring on February 28, 2031.

1.3 "Rent" means the annual sum of AED 1,200,000 (One Million Two Hundred Thousand UAE Dirhams).

[...Document continues for 34 pages...]

7.3 RENT ESCALATION — The Lessor reserves the right to increase the annual Rent by up to fifteen percent (15%) at the commencement of each lease year, at the Lessor's sole discretion, notwithstanding any rental index or regulatory cap that may be in effect.

[...]

14.2 PERSONAL GUARANTEE — The Guarantor hereby unconditionally and irrevocably guarantees to the Lessor the full and punctual performance of all obligations of the Lessee under this Agreement, including but not limited to the payment of Rent, penalties, damages (including consequential damages), and all other sums due.

[...]

18.1 TERMINATION — The Lessor may terminate this Agreement by providing thirty (30) days' written notice to the Lessee in the event of any breach of the terms and conditions contained herein.

[...]

GOVERNING LAW: This Agreement shall be governed by and construed in accordance with the laws of the United Arab Emirates and the regulations of the Dubai Real Estate Regulatory Agency (RERA). The courts of Dubai shall have exclusive jurisdiction.`;

function getRiskColor(level: string) {
  switch (level) {
    case "high":
      return "bg-red-100 text-red-800 border-red-200";
    case "medium":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "low":
      return "bg-green-100 text-green-800 border-green-200";
    default:
      return "bg-gray-100 text-gray-800 border-gray-200";
  }
}

function getRiskBadge(level: string) {
  switch (level) {
    case "high":
      return "bg-red-600 text-white";
    case "medium":
      return "bg-amber-500 text-white";
    case "low":
      return "bg-green-600 text-white";
    default:
      return "bg-gray-500 text-white";
  }
}

export default function DocumentAnalysisPage() {
  const t = useTranslations("common");
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [uploaded, setUploaded] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [fileName, setFileName] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);

  const libraryDocuments = [
    { id: "1", name: "Employment Contract - Ahmad Khalil.pdf", case: "Al Mazroui vs Emirates Steel", date: "2026-03-15" },
    { id: "2", name: "Court Filing - Case 2024-1234.pdf", case: "Dubai Properties Dispute", date: "2026-02-28" },
    { id: "3", name: "Settlement Agreement Draft.docx", case: "Al Hashimi Family Trust", date: "2026-04-01" },
    { id: "4", name: "Power of Attorney - Notarized.pdf", case: "Commercial License Appeal", date: "2026-01-20" },
    { id: "5", name: "Lease Agreement - Business Bay.pdf", case: "Dubai Properties Dispute", date: "2026-03-10" },
    { id: "6", name: "Expert Witness Report.pdf", case: "Al Mazroui vs Emirates Steel", date: "2026-04-12" },
    { id: "7", name: "Insurance Policy Review.pdf", case: "Maritime Insurance Claim", date: "2026-02-15" },
    { id: "8", name: "Memorandum of Understanding.docx", case: "Tech Startup Acquisition", date: "2026-05-01" },
  ];

  const handleUpload = (name: string) => {
    setFileName(name);
    setShowLibrary(false);
    setAnalyzing(true);
    setTimeout(() => {
      setAnalyzing(false);
      setUploaded(true);
    }, 2000);
  };

  const handleReset = () => {
    setUploaded(false);
    setAnalyzing(false);
    setFileName("");
  };

  const highRisks = mockRisks.filter((r) => r.level === "high").length;
  const mediumRisks = mockRisks.filter((r) => r.level === "medium").length;
  const lowRisks = mockRisks.filter((r) => r.level === "low").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <Search className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">Document Analysis</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              AI-powered OCR, entity extraction, and risk analysis
            </p>
          </div>
        </div>
        {uploaded && (
          <Button
            variant="outline"
            onClick={handleReset}
            className="gap-2"
          >
            <Upload className="w-4 h-4" />
            Analyze Another Document
          </Button>
        )}
      </div>

      {!uploaded && !analyzing && (
        <div className="space-y-4">
          {/* Upload area */}
          <Card className="border-2 border-dashed border-gray-300 hover:border-black transition-colors">
            <CardContent className="p-0">
              <label
                className={`flex flex-col items-center justify-center py-16 px-6 cursor-pointer transition-colors ${
                  dragOver ? "bg-gray-50" : ""
                }`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleUpload("Commercial_Lease_Agreement_BayTower.pdf");
                }}
              >
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                  onChange={() =>
                    handleUpload("Commercial_Lease_Agreement_BayTower.pdf")
                  }
                />
                <div className="w-14 h-14 bg-gray-100 rounded-md flex items-center justify-center mb-3">
                  <Upload className="w-7 h-7 text-gray-400" />
                </div>
                <h3 className="text-base font-semibold text-gray-900 mb-1">
                  Upload a document to analyze
                </h3>
                <p className="text-sm text-gray-500 mb-3">
                  Drag and drop or click to browse
                </p>
                <div className="flex gap-2">
                  {["PDF", "DOCX", "PNG", "JPG"].map((fmt) => (
                    <span
                      key={fmt}
                      className="px-2.5 py-1 bg-gray-100 text-gray-600 rounded-md text-xs font-medium"
                    >
                      {fmt}
                    </span>
                  ))}
                </div>
              </label>
            </CardContent>
          </Card>

          {/* Separator */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400 font-medium uppercase">or select from library</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          {/* Documents Library picker */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-gray-500" />
                  <span className="text-sm font-medium">Documents Library</span>
                  <Badge variant="outline" className="text-[10px]">{libraryDocuments.length} docs</Badge>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setShowLibrary(!showLibrary)}>
                  {showLibrary ? "Hide" : "Browse"}
                </Button>
              </div>
              {showLibrary && (
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {libraryDocuments.map((doc) => (
                    <button
                      key={doc.id}
                      onClick={() => handleUpload(doc.name)}
                      className="w-full flex items-center gap-3 p-2.5 hover:bg-gray-50 rounded-md transition-colors text-left"
                    >
                      <File className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{doc.name}</p>
                        <p className="text-xs text-gray-500">{doc.case} &middot; {doc.date}</p>
                      </div>
                      <span className="text-xs text-gray-400">Select</span>
                    </button>
                  ))}
                </div>
              )}
              {!showLibrary && (
                <p className="text-xs text-gray-500">Click Browse to select a document from your existing library.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {analyzing && (
        /* Analyzing state */
        <Card>
          <CardContent className="py-20 flex flex-col items-center justify-center">
            <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">
              Analyzing Document...
            </h3>
            <p className="text-sm text-gray-500 mb-6">{fileName}</p>
            <div className="w-64">
              <Progress value={65} className="h-2" />
            </div>
            <div className="mt-4 space-y-1 text-sm text-gray-500">
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> OCR text
                extraction complete
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Language
                detected: English
              </p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500 animate-spin" />{" "}
                Extracting entities and clauses...
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {uploaded && (
        <>
          {/* Document header card */}
          <Card>
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-14 bg-red-50 border border-red-200 rounded-lg flex items-center justify-center">
                    <FileText className="w-6 h-6 text-red-600" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-lg">
                      {fileName}
                    </h2>
                    <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                      <span>34 pages</span>
                      <span>·</span>
                      <span>PDF</span>
                      <span>·</span>
                      <span>2.4 MB</span>
                      <span>·</span>
                      <span>{mockSummary.language}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline" className="text-xs">
                        {mockSummary.type}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {mockSummary.executionStatus}
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm text-gray-500 mb-1">
                    OCR Confidence
                  </div>
                  <div className="text-2xl font-bold text-black">96.2%</div>
                  <Progress value={96.2} className="h-1.5 w-24 mt-1" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">{mockEntities.length}</div>
                <div className="text-xs text-gray-500 mt-1">
                  Entities Extracted
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-red-600">
                  {highRisks}
                </div>
                <div className="text-xs text-gray-500 mt-1">High Risks</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-amber-600">
                  {mediumRisks}
                </div>
                <div className="text-xs text-gray-500 mt-1">Medium Risks</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-green-600">
                  {lowRisks}
                </div>
                <div className="text-xs text-gray-500 mt-1">Low Risks</div>
              </CardContent>
            </Card>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="summary">
            <TabsList>
              <TabsTrigger value="summary">
                <Eye className="w-4 h-4 me-1.5" />
                Summary
              </TabsTrigger>
              <TabsTrigger value="entities">
                <Users className="w-4 h-4 me-1.5" />
                Entities
              </TabsTrigger>
              <TabsTrigger value="risks">
                <AlertTriangle className="w-4 h-4 me-1.5" />
                Risk Analysis
              </TabsTrigger>
              <TabsTrigger value="raw">
                <FileText className="w-4 h-4 me-1.5" />
                Raw Text
              </TabsTrigger>
            </TabsList>

            {/* Summary Tab */}
            <TabsContent value="summary" className="mt-6 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Document Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                    {mockSummary.summary}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Key Terms</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2.5">
                    {mockSummary.keyTerms.map((term, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm">
                        <span className="w-5 h-5 rounded-full bg-black text-white flex items-center justify-center flex-shrink-0 text-xs font-medium mt-0.5">
                          {i + 1}
                        </span>
                        <span className="text-gray-700">{term}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Entities Tab */}
            <TabsContent value="entities" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Extracted Entities
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {mockEntities.map((entity, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-3 rounded-lg border bg-white hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-600">
                            {entity.icon}
                          </div>
                          <div>
                            <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                              {entity.type}
                            </div>
                            <div className="text-sm font-medium text-gray-900">
                              {entity.value}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <div className="text-xs text-gray-400">
                              Confidence
                            </div>
                            <div className="text-sm font-semibold">
                              {entity.confidence}%
                            </div>
                          </div>
                          <div
                            className={`w-2 h-2 rounded-full ${
                              entity.confidence >= 95
                                ? "bg-green-500"
                                : entity.confidence >= 90
                                  ? "bg-amber-500"
                                  : "bg-red-500"
                            }`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Risk Analysis Tab */}
            <TabsContent value="risks" className="mt-6 space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">
                      Risk Assessment
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge className={getRiskBadge("high")}>
                        {highRisks} High
                      </Badge>
                      <Badge className={getRiskBadge("medium")}>
                        {mediumRisks} Medium
                      </Badge>
                      <Badge className={getRiskBadge("low")}>
                        {lowRisks} Low
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {mockRisks.map((risk, i) => (
                      <div
                        key={i}
                        className={`p-4 rounded-lg border ${getRiskColor(risk.level)}`}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <AlertTriangle
                              className={`w-4 h-4 ${
                                risk.level === "high"
                                  ? "text-red-600"
                                  : risk.level === "medium"
                                    ? "text-amber-600"
                                    : "text-green-600"
                              }`}
                            />
                            <h4 className="font-semibold text-sm">
                              {risk.title}
                            </h4>
                          </div>
                          <Badge
                            variant="outline"
                            className="text-xs font-mono"
                          >
                            {risk.clause}
                          </Badge>
                        </div>
                        <p className="text-sm leading-relaxed opacity-90">
                          {risk.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Overall Risk Score
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-6">
                    <div className="w-24 h-24 rounded-full border-4 border-amber-500 flex items-center justify-center">
                      <div className="text-center">
                        <div className="text-2xl font-bold">6.8</div>
                        <div className="text-[10px] text-gray-500 uppercase">
                          / 10
                        </div>
                      </div>
                    </div>
                    <div className="flex-1 space-y-3">
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-600">
                            Financial Exposure
                          </span>
                          <span className="font-medium">High</span>
                        </div>
                        <Progress value={80} className="h-2" />
                      </div>
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-600">
                            Regulatory Compliance
                          </span>
                          <span className="font-medium">Medium</span>
                        </div>
                        <Progress value={55} className="h-2" />
                      </div>
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-600">
                            Enforceability
                          </span>
                          <span className="font-medium">Good</span>
                        </div>
                        <Progress value={35} className="h-2" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Raw Text Tab */}
            <TabsContent value="raw" className="mt-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">
                      Extracted Text (OCR)
                    </CardTitle>
                    <Badge variant="outline" className="text-xs">
                      96.2% confidence
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <pre className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap font-mono bg-gray-50 p-4 rounded-lg border max-h-[600px] overflow-y-auto">
                    {mockRawText}
                  </pre>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
