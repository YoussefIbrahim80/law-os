"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import {
  ShieldAlert,
  Search,
  AlertTriangle,
  AlertCircle,
  Info,
  CheckCircle,
  Clock,
  Sparkles,
  ArrowUpRight,
  Users,
  FileText,
  Building,
  CalendarDays,
  Shield,
  XCircle,
  ChevronRight,
} from "lucide-react";

type RiskLevel = "high" | "medium" | "low";

interface ConflictResult {
  id: number;
  type: string;
  relatedCase: string;
  riskLevel: RiskLevel;
  description: string;
  recommendation: string;
}

interface RecentScan {
  id: number;
  clientName: string;
  opposingParty: string;
  date: string;
  conflictsFound: number;
  status: "clear" | "conflicts" | "escalated";
}

const riskConfig: Record<
  RiskLevel,
  { label: string; color: string; bgColor: string; borderColor: string; icon: typeof AlertTriangle }
> = {
  high: {
    label: "High Risk",
    color: "text-red-700",
    bgColor: "bg-red-50",
    borderColor: "border-red-200",
    icon: XCircle,
  },
  medium: {
    label: "Medium Risk",
    color: "text-amber-700",
    bgColor: "bg-amber-50",
    borderColor: "border-amber-200",
    icon: AlertTriangle,
  },
  low: {
    label: "Low Risk",
    color: "text-yellow-700",
    bgColor: "bg-yellow-50",
    borderColor: "border-yellow-200",
    icon: Info,
  },
};

const dummyConflicts: ConflictResult[] = [
  {
    id: 1,
    type: "Opposing Party Match",
    relatedCase: "Case #2024/003 — Commercial Fraud Claim",
    riskLevel: "high",
    description:
      "The opposing party \"Dubai Trade Co.\" appears as the defendant in an active commercial fraud case (File No. 2024/003) currently handled by your firm. Representing a client against the same party in concurrent proceedings creates a direct conflict of interest under UAE Federal Law No. 23 of 1991 (Advocates Law), Article 42.",
    recommendation:
      "Immediately escalate to the Managing Partner. Do not proceed with client intake until the conflict is formally reviewed. Consider obtaining informed written consent from both clients or declining representation per SRA Code of Conduct Rule 6.2.",
  },
  {
    id: 2,
    type: "Prior Representation Conflict",
    relatedCase: "Case #2022/017 — Employment Dispute (Closed)",
    riskLevel: "medium",
    description:
      "Records indicate that the prospective client was previously represented by Advocate Rashid Al Mansoori in Case #2022/017, who now serves as opposing counsel in this matter. Confidential information from the prior engagement may create an imputed conflict across the firm under the duty of loyalty.",
    recommendation:
      "Conduct an internal review to determine whether Advocate Al Mansoori had access to confidential information relevant to the current dispute. If so, implement an ethical wall or seek a conflict waiver. Document the assessment in the compliance register.",
  },
  {
    id: 3,
    type: "Shared Address Detection",
    relatedCase: "Client Database — Address Records",
    riskLevel: "low",
    description:
      "Both the prospective client and the opposing party share a registered business address at Dubai Internet City, Building 14, Floor 3. While not a direct conflict, this may indicate a corporate affiliation, shared office arrangement, or prior business relationship that warrants further investigation.",
    recommendation:
      "Request clarification from the prospective client regarding any business relationship with the opposing party. Verify corporate registries (DED, DIFC, ADGM) for shared directorships or ownership. Note the finding in the file but this does not require escalation unless a link is confirmed.",
  },
];

const recentScans: RecentScan[] = [
  {
    id: 1,
    clientName: "Al Noor Real Estate LLC",
    opposingParty: "Emirates Properties PJSC",
    date: "May 21, 2026",
    conflictsFound: 0,
    status: "clear",
  },
  {
    id: 2,
    clientName: "Sara Ahmed Al Hashimi",
    opposingParty: "Damac Properties LLC",
    date: "May 20, 2026",
    conflictsFound: 1,
    status: "conflicts",
  },
  {
    id: 3,
    clientName: "Gulf Maritime Services",
    opposingParty: "Abu Dhabi Ports Co.",
    date: "May 18, 2026",
    conflictsFound: 0,
    status: "clear",
  },
  {
    id: 4,
    clientName: "Khalid Mohammed Trading",
    opposingParty: "Dubai Chamber LLC",
    date: "May 15, 2026",
    conflictsFound: 2,
    status: "escalated",
  },
  {
    id: 5,
    clientName: "Deyaar Development PJSC",
    opposingParty: "Nakheel Properties",
    date: "May 12, 2026",
    conflictsFound: 1,
    status: "conflicts",
  },
];

const statusColors: Record<string, string> = {
  clear: "bg-emerald-100 text-emerald-700",
  conflicts: "bg-amber-100 text-amber-700",
  escalated: "bg-red-100 text-red-700",
};

const statusLabels: Record<string, string> = {
  clear: "Clear",
  conflicts: "Conflicts Found",
  escalated: "Escalated",
};

export default function ConflictDetectionPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [clientName, setClientName] = useState("");
  const [opposingParty, setOpposingParty] = useState("");
  const [caseSubject, setCaseSubject] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [expandedConflict, setExpandedConflict] = useState<number | null>(null);

  const handleScan = () => {
    if (!clientName.trim() || !opposingParty.trim()) return;
    setScanning(true);
    setScanned(false);
    setTimeout(() => {
      setScanning(false);
      setScanned(true);
      setExpandedConflict(0);
    }, 2500);
  };

  const handleReset = () => {
    setClientName("");
    setOpposingParty("");
    setCaseSubject("");
    setScanning(false);
    setScanned(false);
    setExpandedConflict(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Conflict Detection</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Detect conflicts of interest before accepting new cases or clients
            </p>
          </div>
        </div>
        {scanned && (
          <Button variant="outline" className="gap-2" onClick={handleReset}>
            <Search className="w-4 h-4" />
            New Scan
          </Button>
        )}
      </div>

      {/* Input Form */}
      {!scanned && !scanning && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Search className="w-5 h-5 text-gray-500" />
              Conflict Check Parameters
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Users className="w-4 h-4 text-gray-400" />
                  Client Name
                </label>
                <Input
                  placeholder="e.g., Mohammed Al Rashid"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Building className="w-4 h-4 text-gray-400" />
                  Opposing Party Name
                </label>
                <Input
                  placeholder="e.g., Dubai Trade Co."
                  value={opposingParty}
                  onChange={(e) => setOpposingParty(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                <FileText className="w-4 h-4 text-gray-400" />
                Case Subject
              </label>
              <Input
                placeholder="e.g., Commercial lease dispute - Business Bay"
                value={caseSubject}
                onChange={(e) => setCaseSubject(e.target.value)}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <p className="text-xs text-gray-400">
                The scan will check against all active cases, closed cases (5-year lookback), and the full client database.
              </p>
              <Button
                className="gap-2 bg-[#000000] hover:bg-[#111111]"
                onClick={handleScan}
                disabled={!clientName.trim() || !opposingParty.trim()}
              >
                <Shield className="w-4 h-4" />
                Scan for Conflicts
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Scanning Animation */}
      {scanning && (
        <Card>
          <CardContent className="py-20 flex flex-col items-center justify-center">
            <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Scanning for Conflicts...</h3>
            <p className="text-sm text-gray-500 mb-6">
              Checking &quot;{clientName}&quot; vs &quot;{opposingParty}&quot;
            </p>
            <div className="w-64">
              <Progress value={60} className="h-2" />
            </div>
            <div className="mt-4 space-y-1 text-sm text-gray-500">
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Active cases scanned (47 cases)
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Client database checked (312 records)
              </p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500 animate-spin" /> Cross-referencing opposing parties...
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {scanned && (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card className="border-red-200">
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-red-600">{dummyConflicts.length}</div>
                <div className="text-xs text-gray-500 mt-1">Conflicts Found</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-red-600">1</div>
                <div className="text-xs text-gray-500 mt-1">High Risk</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-amber-600">1</div>
                <div className="text-xs text-gray-500 mt-1">Medium Risk</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-yellow-600">1</div>
                <div className="text-xs text-gray-500 mt-1">Low Risk</div>
              </CardContent>
            </Card>
          </div>

          {/* Scan Details */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-6 text-sm">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-500">Client:</span>
                  <span className="font-medium">{clientName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Building className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-500">Opposing:</span>
                  <span className="font-medium">{opposingParty}</span>
                </div>
                {caseSubject && (
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-500">Subject:</span>
                    <span className="font-medium">{caseSubject}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 ms-auto">
                  <CalendarDays className="w-4 h-4 text-gray-400" />
                  <span className="text-xs text-gray-400">Scanned just now</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Conflict Cards */}
          <div className="space-y-4">
            {dummyConflicts.map((conflict, i) => {
              const risk = riskConfig[conflict.riskLevel];
              const RiskIcon = risk.icon;
              const isExpanded = expandedConflict === i;

              return (
                <Card
                  key={conflict.id}
                  className={`transition-all ${risk.borderColor} border-l-4`}
                >
                  <CardContent className="p-0">
                    <button
                      className="w-full flex items-center gap-4 p-5 text-left"
                      onClick={() => setExpandedConflict(isExpanded ? null : i)}
                    >
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${risk.bgColor}`}
                      >
                        <RiskIcon className={`w-5 h-5 ${risk.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-sm font-semibold text-gray-900">
                            {conflict.type}
                          </span>
                          <Badge className={`text-[10px] ${risk.bgColor} ${risk.color}`}>
                            {risk.label}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-500 truncate">{conflict.relatedCase}</p>
                      </div>
                      <ChevronRight
                        className={`w-5 h-5 text-gray-400 transition-transform ${
                          isExpanded ? "rotate-90" : ""
                        }`}
                      />
                    </button>

                    {isExpanded && (
                      <div className="px-5 pb-5 space-y-4">
                        <Separator />
                        <div>
                          <h4 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                            Description
                          </h4>
                          <p className="text-sm text-gray-700 leading-relaxed">
                            {conflict.description}
                          </p>
                        </div>
                        <div>
                          <h4 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                            Recommendation
                          </h4>
                          <div className={`p-4 rounded-lg ${risk.bgColor} border ${risk.borderColor}`}>
                            <div className="flex items-start gap-3">
                              <AlertCircle className={`w-4 h-4 ${risk.color} flex-shrink-0 mt-0.5`} />
                              <p className={`text-sm leading-relaxed ${risk.color}`}>
                                {conflict.recommendation}
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">
                            <FileText className="w-3 h-3 me-1" />
                            {conflict.relatedCase}
                          </Badge>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Action Buttons */}
          <Card className="border-black">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Decision Required</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    High-risk conflicts detected. Review all findings before proceeding with client intake.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Button variant="outline" className="gap-2 text-red-600 border-red-200 hover:bg-red-50">
                    <ArrowUpRight className="w-4 h-4" />
                    Escalate for Review
                  </Button>
                  <Button className="gap-2 bg-[#000000] hover:bg-[#111111]" disabled>
                    <CheckCircle className="w-4 h-4" />
                    Clear to Proceed
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Recent Scans */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="w-5 h-5 text-gray-500" />
            Recent Scans
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {recentScans.map((scan) => (
              <div
                key={scan.id}
                className="flex items-center justify-between px-6 py-3.5 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center">
                    <Shield className="w-4 h-4 text-gray-500" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-900">
                      {scan.clientName}{" "}
                      <span className="text-gray-400 font-normal">vs</span>{" "}
                      {scan.opposingParty}
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">{scan.date}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-500">
                    {scan.conflictsFound} conflict{scan.conflictsFound !== 1 ? "s" : ""}
                  </span>
                  <Badge className={`text-[10px] ${statusColors[scan.status]}`}>
                    {statusLabels[scan.status]}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
