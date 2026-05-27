"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  FileText,
  Sparkles,
  Bold,
  Italic,
  Heading,
  List,
  Download,
  Lightbulb,
  AlertTriangle,
  CheckCircle,
  PenLine,
  Eye,
  FileCheck,
  ChevronRight,
  FileSignature,
  Scale,
  Handshake,
  Mail,
  Gavel,
  ScrollText,
  Type,
  Hash,
  Clock,
} from "lucide-react";

interface Template {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  estimatedPages: number;
}

interface AiSuggestion {
  id: number;
  type: "improvement" | "missing-clause" | "language-fix";
  title: string;
  description: string;
  applied: boolean;
}

const templates: Template[] = [
  {
    id: "legal-memo",
    name: "Legal Memo",
    description: "Internal legal memorandum with analysis and recommendations",
    icon: <FileText className="w-5 h-5" />,
    estimatedPages: 4,
  },
  {
    id: "contract",
    name: "Contract",
    description: "General commercial contract with standard UAE provisions",
    icon: <FileSignature className="w-5 h-5" />,
    estimatedPages: 12,
  },
  {
    id: "power-of-attorney",
    name: "Power of Attorney",
    description: "General or specific power of attorney under UAE law",
    icon: <Scale className="w-5 h-5" />,
    estimatedPages: 3,
  },
  {
    id: "demand-letter",
    name: "Demand Letter",
    description: "Formal notice and demand for payment or performance",
    icon: <Mail className="w-5 h-5" />,
    estimatedPages: 2,
  },
  {
    id: "court-submission",
    name: "Court Submission",
    description: "Pleading or submission to UAE courts or tribunals",
    icon: <Gavel className="w-5 h-5" />,
    estimatedPages: 8,
  },
  {
    id: "settlement-agreement",
    name: "Settlement Agreement",
    description: "Mutual settlement and release agreement",
    icon: <Handshake className="w-5 h-5" />,
    estimatedPages: 6,
  },
];

const draftContent = `LEGAL MEMORANDUM

TO:          Senior Partner — Al Rostamani Legal Group
FROM:        Associate — Corporate Advisory Division
DATE:        May 22, 2026
RE:          Enforceability of Non-Compete Clauses in Employment Contracts Under UAE Federal Decree-Law No. 33 of 2021

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

I. EXECUTIVE SUMMARY

This memorandum examines the enforceability of non-compete clauses in employment contracts under the UAE's current labor framework. Following the enactment of Federal Decree-Law No. 33 of 2021 and its implementing regulations (Cabinet Resolution No. 1 of 2022), the legal landscape for restrictive covenants has been substantially clarified.

Our analysis concludes that non-compete clauses remain enforceable in the UAE, subject to three mandatory limitations: (1) temporal restriction not exceeding two years, (2) reasonable geographic scope, and (3) direct nexus to the employee's actual work activities. Employers who exceed these parameters risk judicial modification or complete invalidation of the clause.

II. FACTUAL BACKGROUND

Our client, Gulf Technology Solutions LLC ("GTS"), a Dubai-based software development company, seeks to enforce a non-compete clause against a former senior engineer, Mr. Khalid Al-Rashid, who resigned on March 15, 2026 and subsequently joined a competing firm, Horizon Tech FZ-LLC, operating in the same sector within Abu Dhabi.

The non-compete clause in Mr. Al-Rashid's employment contract provides:
"The Employee shall not, for a period of eighteen (18) months following termination, engage in any business or employment that directly competes with the Company's core software development services within the United Arab Emirates."

III. LEGAL ANALYSIS

A. Statutory Framework

Article 10 of Federal Decree-Law No. 33 of 2021 provides the primary statutory basis for non-compete agreements in employment relationships:

"Where the work assigned to the employee allows him to access the employer's clients or business secrets, the employer may require the employee not to compete with him or participate in any project competing with him after the contract expires, provided that such agreement is limited in terms of time, place, and type of work, to the extent necessary to protect the employer's legitimate business interests."

B. Judicial Interpretation

Recent judgments from the Dubai Court of Cassation (Case No. 847/2024) and the Abu Dhabi Court of Appeal (Case No. 312/2025) have established a three-part test for enforceability:

1. Temporal Limitation: The restriction must not exceed two (2) years from the date of termination. Courts have consistently reduced clauses exceeding this period.

2. Geographic Scope: The restriction must be proportionate. A UAE-wide restriction may be acceptable for senior executives with national responsibilities, but courts have narrowed emirate-specific restrictions for mid-level employees.

3. Activity Nexus: The restricted activities must directly relate to the employee's actual role and access to confidential information, not merely the employer's general business operations.

C. Application to Client's Case

The clause in question satisfies the temporal requirement (18 months < 2 years). However, the UAE-wide geographic scope may be challenged given Mr. Al-Rashid's role was primarily Dubai-based. The activity restriction ("core software development services") is reasonably specific and directly related to his expertise.

IV. RECOMMENDATIONS

1. Proceed with enforcement action through the Dubai Labour Court, seeking injunctive relief and damages under Article 10.

2. Be prepared for the Court to potentially narrow the geographic scope to Dubai and Abu Dhabi, excluding other emirates where GTS has no operational presence.

3. Document concrete evidence of competitive harm, including client solicitation and use of proprietary knowledge, to strengthen the damages claim.

4. Consider a parallel application for interim measures to preserve the status quo during litigation.

V. CONCLUSION

The non-compete clause is likely enforceable with potential judicial modification of the geographic scope. We recommend proceeding with the enforcement action while simultaneously exploring a negotiated resolution with the former employee.`;

const reviewContent: { original: string; revised: string; reason: string }[] = [
  {
    original: "Our analysis concludes that non-compete clauses remain enforceable in the UAE",
    revised: "Our analysis concludes that non-compete clauses remain enforceable in the UAE, subject to the conditions prescribed by Article 10 of Federal Decree-Law No. 33 of 2021 and subsequent judicial interpretation",
    reason: "Add statutory reference for precision",
  },
  {
    original: 'engage in any business or employment that directly competes with the Company\'s core software development services within the United Arab Emirates',
    revised: 'engage in any business or employment that directly competes with the Company\'s core software development services within the Emirate of Dubai and the Emirate of Abu Dhabi',
    reason: "Narrow geographic scope to strengthen enforceability per recent case law",
  },
  {
    original: "Recent judgments from the Dubai Court of Cassation (Case No. 847/2024) and the Abu Dhabi Court of Appeal (Case No. 312/2025) have established a three-part test",
    revised: "Recent judgments from the Dubai Court of Cassation (Case No. 847/2024, dated October 14, 2024) and the Abu Dhabi Court of Appeal (Case No. 312/2025, dated January 22, 2025) have established a three-part test",
    reason: "Add judgment dates for complete citation",
  },
  {
    original: "Proceed with enforcement action through the Dubai Labour Court",
    revised: "Proceed with enforcement action through the Dubai Labour Court within the 1-year limitation period prescribed by Article 54 of the Labour Law",
    reason: "Add limitation period warning — critical procedural requirement",
  },
];

const mockSuggestions: AiSuggestion[] = [
  {
    id: 1,
    type: "missing-clause",
    title: "Add Limitation Period Warning",
    description: "Article 54 of Federal Decree-Law No. 33 of 2021 prescribes a one-year limitation period for labor claims. The memo should flag this deadline explicitly to avoid procedural dismissal.",
    applied: false,
  },
  {
    id: 2,
    type: "improvement",
    title: "Strengthen Geographic Scope Analysis",
    description: "Consider citing the Abu Dhabi Court of Appeal's recent precedent in Case No. 156/2025 where a UAE-wide non-compete was narrowed to the employee's primary emirate of employment.",
    applied: false,
  },
  {
    id: 3,
    type: "language-fix",
    title: "Inconsistent Party References",
    description: "The memo switches between 'GTS,' 'the Company,' and 'our client.' Standardize to 'GTS' after the first full reference for clarity.",
    applied: false,
  },
  {
    id: 4,
    type: "missing-clause",
    title: "Add MOHRE Complaint Requirement",
    description: "Before filing at the Labour Court, Article 54 requires filing a complaint with the Ministry of Human Resources (MOHRE). The recommendations section should include this prerequisite step.",
    applied: false,
  },
  {
    id: 5,
    type: "improvement",
    title: "Include Damages Quantification Framework",
    description: "Add a section on potential damages calculation methodology, referencing Article 389 of the Civil Code on compensatory damages and the standard of proof for lost profits.",
    applied: false,
  },
  {
    id: 6,
    type: "language-fix",
    title: "Formal Citation Format",
    description: 'Case citations should follow the format "Cassation No. 847/2024 (Commercial)" rather than "Case No. 847/2024" for consistency with UAE legal citation standards.',
    applied: false,
  },
];

const finalizeContent = `LEGAL MEMORANDUM

TO:          Senior Partner — Al Rostamani Legal Group
FROM:        Associate — Corporate Advisory Division
DATE:        May 22, 2026
RE:          Enforceability of Non-Compete Clauses in Employment Contracts Under UAE Federal Decree-Law No. 33 of 2021

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

I. EXECUTIVE SUMMARY

This memorandum examines the enforceability of non-compete clauses in employment contracts under the UAE's current labor framework. Following the enactment of Federal Decree-Law No. 33 of 2021 and its implementing regulations (Cabinet Resolution No. 1 of 2022), the legal landscape for restrictive covenants has been substantially clarified.

Our analysis concludes that non-compete clauses remain enforceable in the UAE, subject to the conditions prescribed by Article 10 of Federal Decree-Law No. 33 of 2021 and subsequent judicial interpretation: (1) temporal restriction not exceeding two years, (2) reasonable geographic scope, and (3) direct nexus to the employee's actual work activities.

II. FACTUAL BACKGROUND

Our client, Gulf Technology Solutions LLC ("GTS"), seeks to enforce a non-compete clause against a former senior engineer, Mr. Khalid Al-Rashid, who resigned on March 15, 2026 and subsequently joined Horizon Tech FZ-LLC in Abu Dhabi.

III. LEGAL ANALYSIS

Article 10 of Federal Decree-Law No. 33 of 2021 permits non-compete agreements limited in time, place, and type of work. Recent judgments from Cassation No. 847/2024 (Commercial, October 14, 2024) and the Abu Dhabi Court of Appeal No. 312/2025 (January 22, 2025) have established a three-part enforceability test.

The clause satisfies the temporal requirement (18 months). The geographic scope may require narrowing. The activity restriction is sufficiently specific.

IV. RECOMMENDATIONS

1. File complaint with MOHRE as a prerequisite to court action.
2. Proceed with enforcement within the 1-year limitation period under Article 54.
3. Prepare evidence of competitive harm and client solicitation.
4. Consider interim measures application.

V. CONCLUSION

The non-compete clause is likely enforceable with potential judicial modification of the geographic scope.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CONFIDENTIAL — ATTORNEY-CLIENT PRIVILEGED`;

export default function DocCreatorPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [mode, setMode] = useState<"draft" | "review" | "finalize">("draft");
  const [suggestions, setSuggestions] = useState<AiSuggestion[]>(mockSuggestions);
  const [documentTitle, setDocumentTitle] = useState("Non-Compete Enforcement Memo");

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplate(templateId);
    setGenerating(true);
    setGenerated(false);
    setMode("draft");
    setSuggestions(mockSuggestions);

    setTimeout(() => {
      setGenerating(false);
      setGenerated(true);
    }, 2200);
  };

  const handleApplySuggestion = (id: number) => {
    setSuggestions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, applied: true } : s))
    );
  };

  const handleReset = () => {
    setSelectedTemplate(null);
    setGenerated(false);
    setGenerating(false);
    setMode("draft");
  };

  const wordCount = mode === "finalize" ? 287 : 892;
  const pageEstimate = mode === "finalize" ? 1 : 3;

  const appliedCount = suggestions.filter((s) => s.applied).length;

  const suggestionTypeConfig = {
    improvement: { label: "Improvement", color: "bg-blue-50 text-blue-700 border-blue-200", icon: Lightbulb },
    "missing-clause": { label: "Missing Clause", color: "bg-amber-50 text-amber-700 border-amber-200", icon: AlertTriangle },
    "language-fix": { label: "Language Fix", color: "bg-purple-50 text-purple-700 border-purple-200", icon: Type },
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <PenLine className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Doc Creator</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Create and review legal documents with AI assistance
            </p>
          </div>
        </div>
        {generated && (
          <div className="flex items-center gap-2">
            <Button variant="outline" className="gap-2" onClick={handleReset}>
              <ScrollText className="w-4 h-4" />
              New Document
            </Button>
            <Button className="gap-2 bg-black hover:bg-gray-800 text-white">
              <Download className="w-4 h-4" />
              Export as PDF
            </Button>
            <Button variant="outline" className="gap-2">
              <Download className="w-4 h-4" />
              Export as DOCX
            </Button>
          </div>
        )}
      </div>

      {/* Template Selection */}
      {!selectedTemplate && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Choose a Document Template</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {templates.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => handleSelectTemplate(template.id)}
                    className="flex flex-col items-center p-6 rounded-md border-2 border-gray-200 bg-white hover:border-black hover:shadow-md transition-all text-center group"
                  >
                    <div className="w-12 h-12 rounded-md bg-gray-100 group-hover:bg-black flex items-center justify-center mb-3 transition-colors text-gray-600 group-hover:text-white">
                      {template.icon}
                    </div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-1">{template.name}</h3>
                    <p className="text-xs text-gray-500 mb-2">{template.description}</p>
                    <Badge variant="outline" className="text-[10px]">
                      ~{template.estimatedPages} pages
                    </Badge>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Import from Library */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Import from Documents Library
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500 mb-3">Use an existing document as a base and let AI help you revise or create a new version.</p>
              <div className="space-y-1.5">
                {[
                  { name: "Employment Contract - Ahmad Khalil.pdf", case: "Al Mazroui vs Emirates Steel" },
                  { name: "Settlement Agreement Draft.docx", case: "Al Hashimi Family Trust" },
                  { name: "NDA - Confidentiality Agreement.pdf", case: "Tech Startup Acquisition" },
                  { name: "Service Level Agreement.pdf", case: "Cloud Services Dispute" },
                  { name: "Lease Agreement - Business Bay.pdf", case: "Dubai Properties Dispute" },
                ].map((doc, i) => (
                  <button
                    key={i}
                    onClick={() => handleSelectTemplate("memo")}
                    className="w-full flex items-center gap-3 p-2.5 hover:bg-gray-50 rounded-md transition-colors text-left"
                  >
                    <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{doc.name}</p>
                      <p className="text-xs text-gray-500">{doc.case}</p>
                    </div>
                    <span className="text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-600">Use as Base</span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Generating State */}
      {generating && (
        <Card>
          <CardContent className="py-20 flex flex-col items-center justify-center">
            <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Generating Document...</h3>
            <p className="text-sm text-gray-500 mb-6">
              Creating {templates.find((t) => t.id === selectedTemplate)?.name} with AI assistance
            </p>
            <div className="mt-2 space-y-1 text-sm text-gray-500">
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Template structure loaded
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> UAE legal framework applied
              </p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500 animate-spin" /> Generating content...
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Editor Interface */}
      {generated && (
        <div className="grid grid-cols-12 gap-6">
          {/* Main Editor */}
          <div className="col-span-8 space-y-4">
            {/* Mode Switcher */}
            <Card>
              <CardContent className="p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
                    <button
                      onClick={() => setMode("draft")}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                        mode === "draft" ? "bg-black text-white" : "text-gray-600 hover:text-black"
                      }`}
                    >
                      <PenLine className="w-3.5 h-3.5" />
                      Draft
                    </button>
                    <button
                      onClick={() => setMode("review")}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                        mode === "review" ? "bg-black text-white" : "text-gray-600 hover:text-black"
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Review
                    </button>
                    <button
                      onClick={() => setMode("finalize")}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                        mode === "finalize" ? "bg-black text-white" : "text-gray-600 hover:text-black"
                      }`}
                    >
                      <FileCheck className="w-3.5 h-3.5" />
                      Finalize
                    </button>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <Hash className="w-3 h-3" />
                      {wordCount.toLocaleString()} words
                    </span>
                    <span className="flex items-center gap-1">
                      <FileText className="w-3 h-3" />
                      ~{pageEstimate} {pageEstimate === 1 ? "page" : "pages"}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Toolbar (Draft mode only) */}
            {mode === "draft" && (
              <Card>
                <CardContent className="p-2">
                  <div className="flex items-center gap-1">
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-600 transition-colors">
                      <Bold className="w-4 h-4" />
                    </button>
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-600 transition-colors">
                      <Italic className="w-4 h-4" />
                    </button>
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-600 transition-colors">
                      <Heading className="w-4 h-4" />
                    </button>
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-600 transition-colors">
                      <List className="w-4 h-4" />
                    </button>
                    <Separator orientation="vertical" className="h-6 mx-1" />
                    <div className="flex items-center gap-1.5 ml-2">
                      <Sparkles className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-[11px] text-gray-400">AI-assisted editing enabled</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Document Content */}
            <Card>
              <CardContent className="p-0">
                <ScrollArea className="h-[600px]">
                  <div className="p-8">
                    {/* Title Input */}
                    {mode === "draft" && (
                      <div className="mb-4">
                        <Input
                          value={documentTitle}
                          onChange={(e) => setDocumentTitle(e.target.value)}
                          className="text-lg font-semibold border-0 border-b border-dashed border-gray-300 rounded-none px-0 focus-visible:ring-0 focus-visible:border-black"
                        />
                      </div>
                    )}

                    {mode === "draft" && (
                      <pre className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap font-sans">
                        {draftContent}
                      </pre>
                    )}

                    {mode === "review" && (
                      <div className="space-y-6">
                        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="text-amber-800">
                            Review mode — {reviewContent.length} tracked changes found. Accept or reject each change below.
                          </span>
                        </div>
                        {reviewContent.map((change, i) => (
                          <div key={i} className="p-4 rounded-lg border bg-white">
                            <div className="flex items-center justify-between mb-3">
                              <Badge variant="outline" className="text-xs font-mono">Change {i + 1}</Badge>
                              <span className="text-xs text-gray-400">{change.reason}</span>
                            </div>
                            <div className="space-y-2">
                              <div className="flex items-start gap-2">
                                <span className="text-xs font-medium text-red-600 bg-red-50 px-1.5 py-0.5 rounded shrink-0 mt-0.5">DEL</span>
                                <span className="text-sm text-red-700 line-through leading-relaxed">{change.original}</span>
                              </div>
                              <div className="flex items-start gap-2">
                                <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded shrink-0 mt-0.5">ADD</span>
                                <span className="text-sm text-emerald-700 leading-relaxed">{change.revised}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 mt-3">
                              <Button size="sm" className="h-7 text-xs bg-black hover:bg-gray-800">Accept</Button>
                              <Button size="sm" variant="outline" className="h-7 text-xs">Reject</Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {mode === "finalize" && (
                      <div>
                        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm mb-6">
                          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="text-emerald-800">
                            Clean document ready for export. All tracked changes have been resolved.
                          </span>
                        </div>
                        <pre className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap font-sans">
                          {finalizeContent}
                        </pre>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>

          {/* Right Sidebar — AI Suggestions */}
          <div className="col-span-4 space-y-4">
            <Card className="border-black">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    AI Suggestions
                  </CardTitle>
                  <Badge variant="outline" className="text-xs">
                    {appliedCount}/{suggestions.length} applied
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[500px]">
                  <div className="px-4 pb-4 space-y-3">
                    {suggestions.map((suggestion) => {
                      const cfg = suggestionTypeConfig[suggestion.type];
                      const Icon = cfg.icon;
                      return (
                        <div
                          key={suggestion.id}
                          className={`p-3 rounded-lg border transition-all ${
                            suggestion.applied
                              ? "bg-gray-50 border-gray-200 opacity-60"
                              : "bg-white hover:shadow-sm"
                          }`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <Icon className={`w-3.5 h-3.5 ${
                                suggestion.type === "improvement" ? "text-blue-600" :
                                suggestion.type === "missing-clause" ? "text-amber-600" :
                                "text-purple-600"
                              }`} />
                              <Badge variant="outline" className={`text-[9px] ${cfg.color}`}>
                                {cfg.label}
                              </Badge>
                            </div>
                            {suggestion.applied && (
                              <CheckCircle className="w-4 h-4 text-emerald-500" />
                            )}
                          </div>
                          <h4 className="text-xs font-semibold text-gray-900 mb-1">{suggestion.title}</h4>
                          <p className="text-[11px] text-gray-500 leading-relaxed mb-2">{suggestion.description}</p>
                          {!suggestion.applied && (
                            <Button
                              size="sm"
                              className="h-6 text-[10px] bg-black hover:bg-gray-800"
                              onClick={() => handleApplySuggestion(suggestion.id)}
                            >
                              Apply Suggestion
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Document Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50">
                  <span className="text-xs text-gray-500">Template</span>
                  <span className="text-xs font-medium">Legal Memo</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50">
                  <span className="text-xs text-gray-500">Jurisdiction</span>
                  <span className="text-xs font-medium">UAE Federal</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50">
                  <span className="text-xs text-gray-500">Language</span>
                  <span className="text-xs font-medium">English</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50">
                  <span className="text-xs text-gray-500">Last Saved</span>
                  <span className="text-xs font-medium">Just now</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50">
                  <span className="text-xs text-gray-500">AI Model</span>
                  <span className="text-xs font-medium">GPT-4 Legal</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
