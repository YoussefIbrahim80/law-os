"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import {
  Tags,
  Sparkles,
  CheckCircle,
  Clock,
  Target,
  MapPin,
  AlertTriangle,
  Users,
  FileText,
  Scale,
  ArrowRight,
  Layers,
  Zap,
  TrendingUp,
  FolderOpen,
  Gavel,
} from "lucide-react";

type UrgencyLevel = "low" | "medium" | "high" | "critical";

interface ClassificationResult {
  primaryCategory: string;
  primaryConfidence: number;
  subCategory: string;
  subConfidence: number;
  jurisdiction: string;
  jurisdictionDetail: string;
  urgency: UrgencyLevel;
  urgencyReasoning: string;
  suggestedTeam: string;
  teamLead: string;
  teamExpertise: string;
  similarCases: {
    fileNumber: string;
    subject: string;
    outcome: string;
    similarity: number;
  }[];
}

interface PreClassifiedCase {
  id: number;
  description: string;
  category: string;
  subCategory: string;
  jurisdiction: string;
  urgency: UrgencyLevel;
}

const urgencyConfig: Record<
  UrgencyLevel,
  { label: string; color: string; bgColor: string; borderColor: string }
> = {
  low: { label: "Low", color: "text-green-700", bgColor: "bg-green-50", borderColor: "border-green-200" },
  medium: { label: "Medium", color: "text-amber-700", bgColor: "bg-amber-50", borderColor: "border-amber-200" },
  high: { label: "High", color: "text-orange-700", bgColor: "bg-orange-50", borderColor: "border-orange-200" },
  critical: { label: "Critical", color: "text-red-700", bgColor: "bg-red-50", borderColor: "border-red-200" },
};

const dummyResult: ClassificationResult = {
  primaryCategory: "Real Estate Dispute",
  primaryConfidence: 94,
  subCategory: "Lease Termination",
  subConfidence: 87,
  jurisdiction: "Dubai Courts — Civil Division",
  jurisdictionDetail:
    "Based on the property location in Business Bay and the nature of the dispute (commercial lease), this falls under the jurisdiction of the Dubai Rent Disputes Settlement Centre (RDSC) per Law No. 26 of 2007. If the claim exceeds AED 500,000, the case may be elevated to the Court of First Instance.",
  urgency: "high",
  urgencyReasoning:
    "The lease expiry is within 30 days and the tenant has not vacated. Under RERA regulations, notarized eviction notices must be served 12 months in advance for non-renewal. The compressed timeline requires immediate legal action to preserve the landlord's rights before the renewal cycle triggers automatically.",
  suggestedTeam: "Real Estate & Property Litigation",
  teamLead: "Advocate Fatima Al Hashimi",
  teamExpertise:
    "Specialized in RERA disputes, Rent Disputes Centre cases, and off-plan property claims. 92% success rate in landlord-tenant disputes over the past 3 years.",
  similarCases: [
    {
      fileNumber: "RE-2025/089",
      subject: "Commercial Lease Eviction — JLT Office Space",
      outcome: "Ruled in favor of landlord — Tenant ordered to vacate within 30 days",
      similarity: 91,
    },
    {
      fileNumber: "RE-2024/312",
      subject: "Lease Non-Renewal Dispute — Downtown Dubai Retail Unit",
      outcome: "Settled — Tenant agreed to vacate with 3-month grace period",
      similarity: 84,
    },
    {
      fileNumber: "RE-2024/156",
      subject: "Illegal Subletting & Lease Termination — Deira Commercial",
      outcome: "Eviction granted with AED 120,000 damages awarded to landlord",
      similarity: 76,
    },
  ],
};

const preClassifiedCases: PreClassifiedCase[] = [
  {
    id: 1,
    description: "Employee terminated without notice after 8 years of service, claiming end-of-service gratuity",
    category: "Labour Dispute",
    subCategory: "Wrongful Termination",
    jurisdiction: "Dubai Labour Court",
    urgency: "medium",
  },
  {
    id: 2,
    description: "Shareholder dispute over profit distribution in a DIFC-registered company",
    category: "Commercial Dispute",
    subCategory: "Corporate Governance",
    jurisdiction: "DIFC Courts",
    urgency: "high",
  },
  {
    id: 3,
    description: "Insurance company refusing to pay a marine cargo damage claim of AED 2.3M",
    category: "Insurance Dispute",
    subCategory: "Marine Cargo Claim",
    jurisdiction: "Abu Dhabi Commercial Court",
    urgency: "critical",
  },
  {
    id: 4,
    description: "Divorce proceedings with custody dispute involving children under UAE Personal Status Law",
    category: "Family Law",
    subCategory: "Custody Dispute",
    jurisdiction: "Sharjah Family Court",
    urgency: "high",
  },
];

export default function CaseClassificationPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [description, setDescription] = useState("");
  const [classifying, setClassifying] = useState(false);
  const [classified, setClassified] = useState(false);
  const [applied, setApplied] = useState(false);

  const handleClassify = () => {
    if (!description.trim()) return;
    setClassifying(true);
    setClassified(false);
    setApplied(false);
    setTimeout(() => {
      setClassifying(false);
      setClassified(true);
    }, 2200);
  };

  const handleReset = () => {
    setDescription("");
    setClassifying(false);
    setClassified(false);
    setApplied(false);
  };

  const handleApply = () => {
    setApplied(true);
  };

  const urgency = urgencyConfig[dummyResult.urgency];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <Tags className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Case Classification</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Auto-categorize incoming cases using natural language processing
            </p>
          </div>
        </div>
        {classified && (
          <Button variant="outline" className="gap-2" onClick={handleReset}>
            <Tags className="w-4 h-4" />
            New Classification
          </Button>
        )}
      </div>

      {/* Input Section */}
      {!classified && !classifying && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="w-5 h-5 text-gray-500" />
              Case Description
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="Paste or type the case description here. Include details such as the nature of the dispute, parties involved, property/asset details, relevant dates, and any legal provisions cited.

Example: A commercial landlord in Business Bay, Dubai seeks to terminate a 3-year lease agreement with a tenant who has defaulted on rent payments for 4 consecutive months. The lease expires in 30 days and the tenant has not vacated despite receiving a notarized eviction notice..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={8}
              className="resize-none"
            />
            <div className="flex items-center justify-between">
              <p className="text-xs text-gray-400">
                Minimum 50 characters for accurate classification. More detail yields better results.
              </p>
              <Button
                className="gap-2 bg-[#000000] hover:bg-[#111111]"
                onClick={handleClassify}
                disabled={description.trim().length < 50}
              >
                <Sparkles className="w-4 h-4" />
                Classify Case
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Classifying Animation */}
      {classifying && (
        <Card>
          <CardContent className="py-20 flex flex-col items-center justify-center">
            <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Classifying Case...</h3>
            <p className="text-sm text-gray-500 mb-6">Analyzing description with NLP engine</p>
            <div className="w-64">
              <Progress value={55} className="h-2" />
            </div>
            <div className="mt-4 space-y-1 text-sm text-gray-500">
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Text extracted and tokenized
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Legal entities identified
              </p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500 animate-spin" /> Matching against case taxonomy...
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Classification Results */}
      {classified && (
        <>
          {/* Primary Classification Cards */}
          <div className="grid grid-cols-12 gap-6">
            {/* Category & Sub-category */}
            <div className="col-span-4">
              <Card className="h-full">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                    <Layers className="w-4 h-4" />
                    Primary Category
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xl font-bold">{dummyResult.primaryCategory}</span>
                    </div>
                    <div className="flex items-center gap-2 mb-1">
                      <Progress value={dummyResult.primaryConfidence} className="h-2 flex-1" />
                      <span className="text-sm font-semibold text-gray-700">{dummyResult.primaryConfidence}%</span>
                    </div>
                    <p className="text-xs text-gray-400">Confidence score</p>
                  </div>
                  <Separator />
                  <div>
                    <div className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Sub-category</div>
                    <div className="flex items-center justify-between">
                      <span className="text-base font-semibold">{dummyResult.subCategory}</span>
                      <Badge variant="outline" className="text-xs font-mono">{dummyResult.subConfidence}%</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Jurisdiction */}
            <div className="col-span-4">
              <Card className="h-full">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    Jurisdiction
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-md bg-gray-100 flex items-center justify-center">
                      <Gavel className="w-6 h-6 text-gray-600" />
                    </div>
                    <div>
                      <div className="text-base font-bold">{dummyResult.jurisdiction}</div>
                      <div className="text-xs text-gray-400">Recommended forum</div>
                    </div>
                  </div>
                  <Separator />
                  <p className="text-sm text-gray-600 leading-relaxed">{dummyResult.jurisdictionDetail}</p>
                </CardContent>
              </Card>
            </div>

            {/* Urgency */}
            <div className="col-span-4">
              <Card className={`h-full ${urgency.borderColor} border-2`}>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                    <Zap className="w-4 h-4" />
                    Urgency Level
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-md ${urgency.bgColor} flex items-center justify-center`}>
                      <AlertTriangle className={`w-6 h-6 ${urgency.color}`} />
                    </div>
                    <div>
                      <Badge className={`text-sm px-3 py-1 ${urgency.bgColor} ${urgency.color}`}>
                        {urgency.label}
                      </Badge>
                    </div>
                  </div>
                  <Separator />
                  <div>
                    <div className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Reasoning</div>
                    <p className="text-sm text-gray-600 leading-relaxed">{dummyResult.urgencyReasoning}</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Team Assignment & Similar Cases */}
          <div className="grid grid-cols-12 gap-6">
            {/* Suggested Team */}
            <div className="col-span-5">
              <Card className="h-full border-black">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="w-5 h-5 text-gray-500" />
                    Suggested Team Assignment
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="p-4 rounded-lg bg-gray-50 border">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center text-sm font-bold">
                        FA
                      </div>
                      <div>
                        <div className="text-sm font-semibold">{dummyResult.teamLead}</div>
                        <div className="text-xs text-gray-500">Team Lead</div>
                      </div>
                    </div>
                    <Badge className="bg-black text-white text-xs mb-3">{dummyResult.suggestedTeam}</Badge>
                    <p className="text-sm text-gray-600 leading-relaxed">{dummyResult.teamExpertise}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 rounded-lg bg-gray-50 text-center">
                      <div className="text-lg font-bold">47</div>
                      <div className="text-[10px] text-gray-500 uppercase">Cases Handled</div>
                    </div>
                    <div className="p-3 rounded-lg bg-gray-50 text-center">
                      <div className="text-lg font-bold">92%</div>
                      <div className="text-[10px] text-gray-500 uppercase">Win Rate</div>
                    </div>
                    <div className="p-3 rounded-lg bg-gray-50 text-center">
                      <div className="text-lg font-bold">4.8</div>
                      <div className="text-[10px] text-gray-500 uppercase">Rating</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Similar Past Cases */}
            <div className="col-span-7">
              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Scale className="w-5 h-5 text-gray-500" />
                    Similar Past Cases
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {dummyResult.similarCases.map((sc, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-4 p-4 rounded-lg border hover:bg-gray-50 transition-colors"
                    >
                      <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                        <FolderOpen className="w-4 h-4 text-gray-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs font-mono text-gray-400">{sc.fileNumber}</span>
                          <span className="text-xs text-gray-400">{sc.similarity}% similar</span>
                        </div>
                        <div className="text-sm font-medium text-gray-900">{sc.subject}</div>
                        <div className="flex items-start gap-2 mt-2">
                          <TrendingUp className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0 mt-0.5" />
                          <p className="text-xs text-gray-600">{sc.outcome}</p>
                        </div>
                      </div>
                      <div className="flex-shrink-0">
                        <div className="w-10 h-10 rounded-full border-2 border-gray-200 flex items-center justify-center">
                          <span className="text-xs font-bold">{sc.similarity}%</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Apply Classification */}
          <Card className={applied ? "border-emerald-300 bg-emerald-50/30" : "border-black"}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {applied ? (
                    <CheckCircle className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <Target className="w-5 h-5 text-gray-500" />
                  )}
                  <div>
                    <h3 className="text-sm font-semibold">
                      {applied ? "Classification Applied" : "Apply Classification"}
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {applied
                        ? "Category, jurisdiction, urgency, and team assignment have been saved to the case record."
                        : "Apply the AI-generated classification to the case record."}
                    </p>
                  </div>
                </div>
                {!applied && (
                  <Button className="gap-2 bg-[#000000] hover:bg-[#111111]" onClick={handleApply}>
                    <ArrowRight className="w-4 h-4" />
                    Apply Classification
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Pre-Classified Examples */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Layers className="w-5 h-5 text-gray-500" />
              Pre-Classified Examples
            </CardTitle>
            <Badge variant="outline" className="text-xs font-mono">{preClassifiedCases.length} cases</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50/50">
                  <th className="text-left px-6 py-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Description</th>
                  <th className="text-left px-6 py-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Category</th>
                  <th className="text-left px-6 py-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Sub-category</th>
                  <th className="text-left px-6 py-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Jurisdiction</th>
                  <th className="text-left px-6 py-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Urgency</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {preClassifiedCases.map((c) => {
                  const u = urgencyConfig[c.urgency];
                  return (
                    <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 max-w-xs">
                        <p className="text-sm text-gray-700 line-clamp-2">{c.description}</p>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant="outline" className="text-xs">{c.category}</Badge>
                      </td>
                      <td className="px-6 py-4 text-gray-600">{c.subCategory}</td>
                      <td className="px-6 py-4 text-gray-600 text-xs">{c.jurisdiction}</td>
                      <td className="px-6 py-4">
                        <Badge className={`text-[10px] ${u.bgColor} ${u.color}`}>{u.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
