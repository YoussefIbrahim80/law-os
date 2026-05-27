"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Upload,
  FileText,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Shield,
  Users,
  DollarSign,
  Clock,
  Scale,
  Sparkles,
  Download,
  Eye,
  Pen,
  ListChecks,
  ChevronRight,
  Zap,
} from "lucide-react";

type ClauseStatus = "approved" | "needs-revision" | "critical";

interface Clause {
  id: number;
  section: string;
  title: string;
  status: ClauseStatus;
  originalText: string;
  annotation: string;
  suggestedEdit?: string;
  riskNote?: string;
  icon: React.ReactNode;
}

const mockClauses: Clause[] = [
  {
    id: 1,
    section: "Section 1",
    title: "Parties & Definitions",
    status: "approved",
    icon: <Users className="w-4 h-4" />,
    originalText: `This Service Agreement ("Agreement") is entered into as of January 15, 2026, by and between:\n\n(a) Gulf Digital Solutions LLC, a company duly incorporated under the laws of the UAE, with commercial license no. 847291, having its principal office at Dubai Internet City, Building 12, Office 401 ("Service Provider");\n\n(b) Emirates National Industries PJSC, a public joint stock company incorporated under the laws of the UAE, with commercial license no. 103842, having its principal office at Abu Dhabi Global Market Square, Tower 3 ("Client").\n\nEach individually referred to as a "Party" and collectively as the "Parties."`,
    annotation:
      "All party identifications are complete and accurate. Legal entity types, license numbers, and registered addresses are properly specified. The definitions section follows UAE commercial standards.",
  },
  {
    id: 2,
    section: "Section 2",
    title: "Scope of Services & Terms",
    status: "needs-revision",
    icon: <FileText className="w-4 h-4" />,
    originalText: `The Service Provider shall deliver the following services to the Client:\n\n2.1 Enterprise software development and system integration services.\n2.2 Ongoing technical support and maintenance.\n2.3 Data migration and cloud infrastructure management.\n2.4 Staff training and knowledge transfer.\n\nThe term of this Agreement shall be for a period of three (3) years commencing on the Effective Date, with automatic renewal for successive one-year periods unless either Party provides written notice of non-renewal at least sixty (60) days prior to the expiration of the then-current term.`,
    annotation:
      "The scope of services is broadly defined. Recommend adding specific deliverables, milestones, and acceptance criteria for each service category to prevent scope disputes. The auto-renewal clause should reference a cap on the number of renewals.",
    suggestedEdit:
      'Add: "The specific deliverables, milestones, and acceptance criteria for each service category shall be set forth in a Statement of Work ("SOW") to be mutually agreed upon within 30 days of the Effective Date. Automatic renewal shall not exceed two (2) consecutive renewal periods without a formal contract renegotiation."',
  },
  {
    id: 3,
    section: "Section 3",
    title: "Payment Terms",
    status: "critical",
    icon: <DollarSign className="w-4 h-4" />,
    originalText: `3.1 The Client shall pay the Service Provider a total fee of AED 4,800,000 for the initial term, payable in quarterly installments of AED 400,000.\n\n3.2 Invoices shall be issued on the first business day of each quarter and are due within fifteen (15) calendar days.\n\n3.3 Late payments shall accrue interest at a rate of 18% per annum, compounded monthly, calculated from the due date until the date of actual payment.\n\n3.4 The Service Provider reserves the right to suspend all services immediately upon non-payment without prior notice.`,
    annotation:
      "CRITICAL: The 18% compounded monthly interest rate is excessive and may be deemed unenforceable under UAE Civil Code Article 714 (prohibition of compound interest). The immediate suspension clause without notice period violates good faith obligations under UAE law.",
    suggestedEdit:
      'Replace Clause 3.3 with: "Late payments shall accrue simple interest at a rate of 9% per annum (in accordance with UAE Central Bank guidelines), calculated from the due date until the date of actual payment."\n\nReplace Clause 3.4 with: "The Service Provider may suspend services upon providing thirty (30) days\' written notice of non-payment, provided the Client has failed to cure the payment default within such notice period."',
    riskNote:
      "Compound interest is prohibited under UAE law. This clause could invalidate the entire payment penalty provision.",
  },
  {
    id: 4,
    section: "Section 4",
    title: "Termination",
    status: "needs-revision",
    icon: <XCircle className="w-4 h-4" />,
    originalText: `4.1 Either Party may terminate this Agreement for cause by providing thirty (30) days' written notice if the other Party materially breaches any provision and fails to cure such breach within the notice period.\n\n4.2 The Client may terminate this Agreement for convenience at any time by providing ninety (90) days' written notice.\n\n4.3 Upon termination, the Client shall pay all outstanding invoices and a termination fee equal to the remaining value of the contract term.\n\n4.4 The Service Provider may terminate immediately if the Client enters insolvency proceedings.`,
    annotation:
      "Clause 4.3 imposes a disproportionate termination fee (remaining contract value) even for convenience termination by the Client. This may be challenged as a penalty clause under UAE Civil Code Article 390. Clause 4.4 should include a mutual insolvency termination right.",
    suggestedEdit:
      'Replace Clause 4.3 with: "Upon termination for convenience, the Client shall pay all outstanding invoices plus a termination fee equal to three (3) months\' service fees or the remaining value of the current quarter, whichever is less."\n\nAmend Clause 4.4: "Either Party may terminate immediately if the other Party enters insolvency, bankruptcy, or liquidation proceedings."',
  },
  {
    id: 5,
    section: "Section 5",
    title: "Limitation of Liability",
    status: "critical",
    icon: <Shield className="w-4 h-4" />,
    originalText: `5.1 The Service Provider's total aggregate liability under this Agreement shall not exceed the fees paid by the Client in the twelve (12) months preceding the claim.\n\n5.2 In no event shall the Service Provider be liable for any indirect, incidental, consequential, special, or punitive damages.\n\n5.3 The Client agrees to indemnify and hold harmless the Service Provider from any and all claims, damages, losses, and expenses arising from the Client's use of the deliverables, including claims by third parties.\n\n5.4 The limitations in this section shall apply regardless of the form of action, whether in contract, tort, strict liability, or otherwise.`,
    annotation:
      "CRITICAL: The liability cap (Clause 5.1) combined with the broad exclusion of consequential damages (Clause 5.2) and the one-sided indemnification (Clause 5.3) creates a severely imbalanced risk allocation. The indemnification clause should be mutual. The liability cap should not apply to breaches of confidentiality or IP infringement.",
    suggestedEdit:
      'Add to Clause 5.1: "This limitation shall not apply to: (a) breaches of confidentiality obligations, (b) intellectual property infringement, (c) willful misconduct or gross negligence, or (d) indemnification obligations."\n\nReplace Clause 5.3 with mutual indemnification: "Each Party shall indemnify the other against claims arising from its own negligence, willful misconduct, or breach of this Agreement."',
    riskNote:
      "One-sided indemnification with unlimited scope exposes the Client to uncapped liability while the Service Provider's liability is capped.",
  },
  {
    id: 6,
    section: "Section 6",
    title: "Confidentiality",
    status: "approved",
    icon: <Eye className="w-4 h-4" />,
    originalText: `6.1 Each Party agrees to hold in strict confidence all Confidential Information received from the other Party.\n\n6.2 "Confidential Information" means all non-public information disclosed by either Party, whether orally, in writing, or electronically, that is designated as confidential or that reasonably should be understood to be confidential.\n\n6.3 Confidential Information shall not include information that: (a) is or becomes publicly available through no fault of the receiving Party; (b) was known to the receiving Party prior to disclosure; (c) is independently developed without use of Confidential Information; (d) is rightfully received from a third party without restriction.\n\n6.4 Confidentiality obligations shall survive termination for a period of five (5) years.`,
    annotation:
      "Well-drafted mutual confidentiality clause with standard exceptions. The 5-year survival period is appropriate for a commercial services agreement. No revisions needed.",
  },
  {
    id: 7,
    section: "Section 7",
    title: "Force Majeure",
    status: "needs-revision",
    icon: <Zap className="w-4 h-4" />,
    originalText: `7.1 Neither Party shall be liable for failure to perform its obligations under this Agreement if such failure results from circumstances beyond its reasonable control, including but not limited to acts of God, war, terrorism, pandemics, government regulations, fire, flood, or earthquake.\n\n7.2 The affected Party shall notify the other Party within five (5) business days of the occurrence of the force majeure event.\n\n7.3 If a force majeure event continues for more than one hundred and eighty (180) days, either Party may terminate this Agreement without liability.`,
    annotation:
      "The force majeure definition is adequate but should explicitly include cyberattacks and supply chain disruptions, which are increasingly relevant for IT service agreements. The 5-day notification period is reasonable. Consider adding an obligation to mitigate the effects of the force majeure event.",
    suggestedEdit:
      'Amend Clause 7.1 to add: "...cyberattacks, supply chain disruptions, sanctions, or embargoes."\n\nAdd Clause 7.4: "The affected Party shall use commercially reasonable efforts to mitigate the impact of the force majeure event and resume performance as soon as practicable."',
  },
  {
    id: 8,
    section: "Section 8",
    title: "Dispute Resolution",
    status: "approved",
    icon: <Scale className="w-4 h-4" />,
    originalText: `8.1 Any dispute arising out of or in connection with this Agreement shall first be referred to the senior management of each Party for resolution through good faith negotiation within thirty (30) days.\n\n8.2 If the dispute is not resolved through negotiation, it shall be submitted to mediation administered by the Dubai International Arbitration Centre (DIAC).\n\n8.3 If mediation fails, the dispute shall be finally resolved by arbitration under the DIAC Arbitration Rules, by a sole arbitrator appointed in accordance with said Rules. The seat of arbitration shall be Dubai, UAE. The language of arbitration shall be English.\n\n8.4 This Agreement shall be governed by and construed in accordance with the laws of the United Arab Emirates.`,
    annotation:
      "Excellent multi-tiered dispute resolution mechanism: negotiation → mediation → arbitration. DIAC arbitration is a well-recognized forum. The governing law and seat of arbitration are clearly specified. This clause is well-drafted and follows best practices.",
  },
];

const statusConfig = {
  approved: {
    label: "Approved",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    badgeColor: "bg-emerald-600 text-white",
    dotColor: "bg-emerald-500",
    icon: CheckCircle,
  },
  "needs-revision": {
    label: "Needs Revision",
    color: "bg-amber-50 text-amber-700 border-amber-200",
    badgeColor: "bg-amber-500 text-white",
    dotColor: "bg-amber-500",
    icon: AlertTriangle,
  },
  critical: {
    label: "Critical Risk",
    color: "bg-red-50 text-red-700 border-red-200",
    badgeColor: "bg-red-600 text-white",
    dotColor: "bg-red-500",
    icon: XCircle,
  },
};

const redlineChanges = [
  {
    clause: "3.3",
    original: "Late payments shall accrue interest at a rate of 18% per annum, compounded monthly",
    revised: "Late payments shall accrue simple interest at a rate of 9% per annum",
    reason: "Compound interest prohibited under UAE Civil Code Article 714",
  },
  {
    clause: "3.4",
    original: "The Service Provider reserves the right to suspend all services immediately upon non-payment without prior notice",
    revised: "The Service Provider may suspend services upon providing thirty (30) days' written notice of non-payment, provided the Client has failed to cure the payment default within such notice period",
    reason: "Good faith obligations under UAE Commercial Code",
  },
  {
    clause: "4.3",
    original: "a termination fee equal to the remaining value of the contract term",
    revised: "a termination fee equal to three (3) months' service fees or the remaining value of the current quarter, whichever is less",
    reason: "Disproportionate penalty under UAE Civil Code Article 390",
  },
  {
    clause: "5.3",
    original: "The Client agrees to indemnify and hold harmless the Service Provider from any and all claims",
    revised: "Each Party shall indemnify the other against claims arising from its own negligence, willful misconduct, or breach of this Agreement",
    reason: "Indemnification should be mutual for balanced risk allocation",
  },
  {
    clause: "7.1",
    original: "fire, flood, or earthquake",
    revised: "fire, flood, earthquake, cyberattacks, supply chain disruptions, sanctions, or embargoes",
    reason: "Modern IT services require broader force majeure coverage",
  },
];

export default function ContractReviewPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [uploaded, setUploaded] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [selectedClause, setSelectedClause] = useState<number>(0);
  const [activeTab, setActiveTab] = useState("clause-review");
  const [dragOver, setDragOver] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);

  const libraryDocuments = [
    { id: "1", name: "Employment Contract - Ahmad Khalil.pdf", case: "Al Mazroui vs Emirates Steel", date: "2026-03-15" },
    { id: "2", name: "Joint Venture Agreement.pdf", case: "Tech Startup Acquisition", date: "2026-04-20" },
    { id: "3", name: "Settlement Agreement Draft.docx", case: "Al Hashimi Family Trust", date: "2026-04-01" },
    { id: "4", name: "Service Level Agreement.pdf", case: "Cloud Services Dispute", date: "2026-01-10" },
    { id: "5", name: "Lease Agreement - Business Bay.pdf", case: "Dubai Properties Dispute", date: "2026-03-10" },
    { id: "6", name: "NDA - Confidentiality Agreement.pdf", case: "Tech Startup Acquisition", date: "2026-05-05" },
  ];

  const handleUpload = () => {
    setShowLibrary(false);
    setAnalyzing(true);
    setTimeout(() => {
      setAnalyzing(false);
      setUploaded(true);
    }, 2200);
  };

  const approved = mockClauses.filter((c) => c.status === "approved").length;
  const revisions = mockClauses.filter((c) => c.status === "needs-revision").length;
  const critical = mockClauses.filter((c) => c.status === "critical").length;
  const riskScore = 72;

  const selected = mockClauses[selectedClause];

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
              <h1 className="text-2xl font-bold">AI Contract Review</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Clause-by-clause analysis with AI-powered risk detection
            </p>
          </div>
        </div>
        {uploaded && (
          <div className="flex items-center gap-2">
            <Button variant="outline" className="gap-2" onClick={() => { setUploaded(false); setAnalyzing(false); }}>
              <Upload className="w-4 h-4" />
              New Review
            </Button>
            <Button className="gap-2 bg-black hover:bg-gray-800 text-white">
              <Download className="w-4 h-4" />
              Export Suggestions
            </Button>
          </div>
        )}
      </div>

      {/* Upload State */}
      {!uploaded && !analyzing && (
        <div className="space-y-4">
          <Card className="border-2 border-dashed border-gray-300 hover:border-black transition-colors">
            <CardContent className="p-0">
              <label
                className={`flex flex-col items-center justify-center py-16 px-6 cursor-pointer transition-colors ${dragOver ? "bg-gray-50" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); handleUpload(); }}
              >
                <input type="file" className="hidden" accept=".pdf,.doc,.docx" onChange={handleUpload} />
                <div className="w-14 h-14 bg-gray-100 rounded-md flex items-center justify-center mb-3">
                  <Upload className="w-7 h-7 text-gray-400" />
                </div>
                <h3 className="text-base font-semibold text-gray-900 mb-1">
                  Upload a contract for AI review
                </h3>
                <p className="text-sm text-gray-500 mb-3">
                  Drag and drop or click to browse — PDF, DOC, DOCX supported
                </p>
                <div className="flex gap-2">
                  {["PDF", "DOC", "DOCX"].map((fmt) => (
                    <span key={fmt} className="px-2.5 py-1 bg-gray-100 text-gray-600 rounded-md text-xs font-medium">
                      {fmt}
                    </span>
                  ))}
                </div>
              </label>
            </CardContent>
          </Card>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400 font-medium uppercase">or select from library</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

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
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {libraryDocuments.map((doc) => (
                    <button
                      key={doc.id}
                      onClick={handleUpload}
                      className="w-full flex items-center gap-3 p-2.5 hover:bg-gray-50 rounded-md transition-colors text-left"
                    >
                      <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />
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
                <p className="text-xs text-gray-500">Click Browse to select a contract from your existing documents.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Analyzing State */}
      {analyzing && (
        <Card>
          <CardContent className="py-20 flex flex-col items-center justify-center">
            <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Reviewing Contract...</h3>
            <p className="text-sm text-gray-500 mb-6">Service_Agreement_GDS_ENI_2026.pdf</p>
            <div className="w-64">
              <Progress value={58} className="h-2" />
            </div>
            <div className="mt-4 space-y-1 text-sm text-gray-500">
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Contract text extracted
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> 8 clauses identified
              </p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500 animate-spin" /> Running clause-by-clause analysis...
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Review Interface */}
      {uploaded && (
        <>
          {/* Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">{mockClauses.length}</div>
                <div className="text-xs text-gray-500 mt-1">Total Clauses</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-emerald-600">{approved}</div>
                <div className="text-xs text-gray-500 mt-1">Approved</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-amber-600">{revisions}</div>
                <div className="text-xs text-gray-500 mt-1">Needs Revision</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-red-600">{critical}</div>
                <div className="text-xs text-gray-500 mt-1">Critical Risk</div>
              </CardContent>
            </Card>
            <Card className="border-black">
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">{riskScore}<span className="text-sm font-normal text-gray-400">/100</span></div>
                <div className="text-xs text-gray-500 mt-1">Risk Score</div>
                <Progress value={riskScore} className="h-1.5 mt-2" />
              </CardContent>
            </Card>
          </div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="clause-review">
                <ListChecks className="w-4 h-4 me-1.5" />
                Clause Review
              </TabsTrigger>
              <TabsTrigger value="redline">
                <Pen className="w-4 h-4 me-1.5" />
                Redline View
              </TabsTrigger>
              <TabsTrigger value="summary">
                <Eye className="w-4 h-4 me-1.5" />
                Summary
              </TabsTrigger>
            </TabsList>

            {/* Clause Review Tab */}
            <TabsContent value="clause-review" className="mt-6">
              <div className="grid grid-cols-12 gap-6">
                {/* Left: Clause Navigation + Text */}
                <div className="col-span-5 space-y-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider">Contract Clauses</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                      <ScrollArea className="h-[600px]">
                        <div className="px-4 pb-4 space-y-1">
                          {mockClauses.map((clause, i) => {
                            const cfg = statusConfig[clause.status];
                            return (
                              <button
                                key={clause.id}
                                onClick={() => setSelectedClause(i)}
                                className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-all ${
                                  selectedClause === i
                                    ? "bg-black text-white"
                                    : "hover:bg-gray-50"
                                }`}
                              >
                                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${selectedClause === i ? "bg-white" : cfg.dotColor}`} />
                                <div className="flex-1 min-w-0">
                                  <div className={`text-[10px] font-medium uppercase tracking-wider ${selectedClause === i ? "text-gray-300" : "text-gray-400"}`}>
                                    {clause.section}
                                  </div>
                                  <div className={`text-sm font-medium truncate ${selectedClause === i ? "text-white" : "text-gray-900"}`}>
                                    {clause.title}
                                  </div>
                                </div>
                                <ChevronRight className={`w-4 h-4 flex-shrink-0 ${selectedClause === i ? "text-gray-300" : "text-gray-300"}`} />
                              </button>
                            );
                          })}
                        </div>
                      </ScrollArea>
                    </CardContent>
                  </Card>
                </div>

                {/* Right: Annotation Panel */}
                <div className="col-span-7 space-y-4">
                  {/* Clause Header */}
                  <Card>
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center text-gray-600">
                            {selected.icon}
                          </div>
                          <div>
                            <div className="text-xs font-medium text-gray-400 uppercase tracking-wider">{selected.section}</div>
                            <h3 className="text-lg font-semibold">{selected.title}</h3>
                          </div>
                        </div>
                        <Badge className={statusConfig[selected.status].badgeColor}>
                          {statusConfig[selected.status].label}
                        </Badge>
                      </div>

                      <Separator className="my-4" />

                      {/* Contract Text */}
                      <div className="mb-5">
                        <h4 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Contract Text</h4>
                        <div className={`p-4 rounded-lg border text-sm leading-relaxed whitespace-pre-line ${statusConfig[selected.status].color}`}>
                          {selected.originalText}
                        </div>
                      </div>

                      {/* AI Annotation */}
                      <div className="mb-5">
                        <h4 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">AI Analysis</h4>
                        <div className="p-4 rounded-lg bg-gray-50 border text-sm leading-relaxed flex gap-3">
                          <Sparkles className="w-4 h-4 text-black flex-shrink-0 mt-0.5" />
                          <span className="text-gray-700">{selected.annotation}</span>
                        </div>
                      </div>

                      {/* Suggested Edit */}
                      {selected.suggestedEdit && (
                        <div className="mb-5">
                          <h4 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Suggested Revision</h4>
                          <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm leading-relaxed">
                            <div className="flex items-start gap-3">
                              <Pen className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                              <span className="text-emerald-800 whitespace-pre-line">{selected.suggestedEdit}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Risk Note */}
                      {selected.riskNote && (
                        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm leading-relaxed">
                          <div className="flex items-start gap-3">
                            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                            <div>
                              <span className="font-semibold text-red-700">Risk Warning: </span>
                              <span className="text-red-700">{selected.riskNote}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>

            {/* Redline View Tab */}
            <TabsContent value="redline" className="mt-6 space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">Proposed Redline Changes</CardTitle>
                    <Badge variant="outline" className="text-xs font-mono">{redlineChanges.length} changes</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  {redlineChanges.map((change, i) => (
                    <div key={i} className="p-4 rounded-lg border bg-white">
                      <div className="flex items-center justify-between mb-3">
                        <Badge variant="outline" className="text-xs font-mono">Clause {change.clause}</Badge>
                        <span className="text-xs text-gray-400">{change.reason}</span>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-start gap-2">
                          <span className="text-xs font-medium text-red-600 bg-red-50 px-1.5 py-0.5 rounded flex-shrink-0 mt-0.5">DEL</span>
                          <span className="text-sm text-red-700 line-through leading-relaxed">{change.original}</span>
                        </div>
                        <div className="flex items-start gap-2">
                          <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded flex-shrink-0 mt-0.5">ADD</span>
                          <span className="text-sm text-emerald-700 leading-relaxed">{change.revised}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Summary Tab */}
            <TabsContent value="summary" className="mt-6 space-y-6">
              <div className="grid grid-cols-12 gap-6">
                <div className="col-span-8 space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Contract Overview</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 text-sm">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-3 rounded-lg bg-gray-50">
                          <div className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1">Contract Type</div>
                          <div className="font-medium">IT Service Agreement</div>
                        </div>
                        <div className="p-3 rounded-lg bg-gray-50">
                          <div className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1">Parties</div>
                          <div className="font-medium">Gulf Digital Solutions ↔ Emirates National Industries</div>
                        </div>
                        <div className="p-3 rounded-lg bg-gray-50">
                          <div className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1">Term</div>
                          <div className="font-medium">3 Years (Auto-Renewing)</div>
                        </div>
                        <div className="p-3 rounded-lg bg-gray-50">
                          <div className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1">Total Value</div>
                          <div className="font-medium">AED 4,800,000</div>
                        </div>
                        <div className="p-3 rounded-lg bg-gray-50">
                          <div className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1">Governing Law</div>
                          <div className="font-medium">UAE Federal Law</div>
                        </div>
                        <div className="p-3 rounded-lg bg-gray-50">
                          <div className="text-xs text-gray-400 font-medium uppercase tracking-wider mb-1">Dispute Resolution</div>
                          <div className="font-medium">DIAC Arbitration (Dubai)</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Clause-by-Clause Summary</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {mockClauses.map((clause) => {
                          const cfg = statusConfig[clause.status];
                          const StatusIcon = cfg.icon;
                          return (
                            <div key={clause.id} className="flex items-center justify-between p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                              <div className="flex items-center gap-3">
                                <StatusIcon className={`w-4 h-4 ${
                                  clause.status === "approved" ? "text-emerald-600" :
                                  clause.status === "needs-revision" ? "text-amber-500" : "text-red-600"
                                }`} />
                                <div>
                                  <div className="text-sm font-medium">{clause.title}</div>
                                  <div className="text-xs text-gray-400">{clause.section}</div>
                                </div>
                              </div>
                              <Badge className={cfg.badgeColor + " text-xs"}>{cfg.label}</Badge>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="col-span-4 space-y-6">
                  <Card className="border-black">
                    <CardHeader>
                      <CardTitle className="text-base">Overall Risk Score</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-col items-center">
                        <div className="w-28 h-28 rounded-full border-4 border-amber-500 flex items-center justify-center mb-4">
                          <div className="text-center">
                            <div className="text-3xl font-bold">{riskScore}</div>
                            <div className="text-[10px] text-gray-500 uppercase">/100</div>
                          </div>
                        </div>
                        <p className="text-xs text-gray-500 text-center">Moderate risk — review suggested changes before execution</p>
                      </div>
                      <Separator className="my-4" />
                      <div className="space-y-3">
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-gray-600">Payment Terms</span>
                            <span className="font-medium text-red-600">High</span>
                          </div>
                          <Progress value={85} className="h-2" />
                        </div>
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-gray-600">Liability Balance</span>
                            <span className="font-medium text-red-600">High</span>
                          </div>
                          <Progress value={80} className="h-2" />
                        </div>
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-gray-600">Termination Risk</span>
                            <span className="font-medium text-amber-600">Medium</span>
                          </div>
                          <Progress value={55} className="h-2" />
                        </div>
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-gray-600">Enforceability</span>
                            <span className="font-medium text-emerald-600">Good</span>
                          </div>
                          <Progress value={30} className="h-2" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Key Actions</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="flex items-start gap-2 p-2 rounded-lg text-sm">
                        <XCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-700">Replace compound interest clause (Clause 3.3)</span>
                      </div>
                      <div className="flex items-start gap-2 p-2 rounded-lg text-sm">
                        <XCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-700">Make indemnification mutual (Clause 5.3)</span>
                      </div>
                      <div className="flex items-start gap-2 p-2 rounded-lg text-sm">
                        <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-700">Add SOW requirement for scope (Clause 2)</span>
                      </div>
                      <div className="flex items-start gap-2 p-2 rounded-lg text-sm">
                        <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-700">Cap termination fee (Clause 4.3)</span>
                      </div>
                      <div className="flex items-start gap-2 p-2 rounded-lg text-sm">
                        <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-700">Expand force majeure definition (Clause 7.1)</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
