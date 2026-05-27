"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  ShieldAlert,
  AlertTriangle,
  AlertCircle,
  AlertOctagon,
  Search,
  Filter,
  Eye,
  XCircle,
  CheckCircle,
  Clock,
  FileText,
  Users,
  DollarSign,
  Calendar,
  ChevronDown,
  Sparkles,
  Activity,
  Zap,
  TrendingUp,
} from "lucide-react";

type Severity = "critical" | "high" | "medium" | "low";
type AnomalyStatus = "pending" | "investigating" | "resolved" | "dismissed";
type AnomalyType = "inactivity" | "duplicate" | "billing" | "pattern" | "scheduling" | "document" | "financial" | "conflict";

interface Anomaly {
  id: number;
  title: string;
  description: string;
  severity: Severity;
  type: AnomalyType;
  affectedEntity: string;
  detectedDate: string;
  status: AnomalyStatus;
}

const severityConfig: Record<Severity, {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: typeof AlertTriangle;
}> = {
  critical: {
    label: "Critical",
    color: "text-red-800",
    bgColor: "bg-red-100",
    borderColor: "border-red-300",
    icon: AlertOctagon,
  },
  high: {
    label: "High",
    color: "text-red-700",
    bgColor: "bg-red-50",
    borderColor: "border-red-200",
    icon: XCircle,
  },
  medium: {
    label: "Medium",
    color: "text-amber-700",
    bgColor: "bg-amber-50",
    borderColor: "border-amber-200",
    icon: AlertTriangle,
  },
  low: {
    label: "Low",
    color: "text-yellow-700",
    bgColor: "bg-yellow-50",
    borderColor: "border-yellow-200",
    icon: AlertCircle,
  },
};

const typeLabels: Record<AnomalyType, string> = {
  inactivity: "Case Inactivity",
  duplicate: "Duplicate Detection",
  billing: "Billing Irregularity",
  pattern: "Pattern Analysis",
  scheduling: "Scheduling Issue",
  document: "Document Mismatch",
  financial: "Financial Compliance",
  conflict: "Ethical Conflict",
};

const initialAnomalies: Anomaly[] = [
  {
    id: 1,
    title: "Case #2024/002 — No activity for 45 days",
    description: "Civil dispute case assigned to Advocate Omar Hassan has had zero billable hours, document uploads, or status changes for 45 consecutive days. Last activity was a client meeting logged on April 7, 2026. Court deadline for filing supplementary evidence is approaching in 12 days.",
    severity: "medium",
    type: "inactivity",
    affectedEntity: "Case #2024/002 · Advocate Omar Hassan",
    detectedDate: "May 22, 2026",
    status: "pending",
  },
  {
    id: 2,
    title: "Duplicate filing detected — Case #2024/006 matches #2023/089",
    description: "AI analysis indicates a 94% content similarity between the Statement of Claim filed in Case #2024/006 and the previously filed document in Case #2023/089. Both involve the same defendant (Al Futtaim Group) and similar commercial fraud allegations. This may indicate an unintentional duplicate or a related case that should be consolidated.",
    severity: "high",
    type: "duplicate",
    affectedEntity: "Case #2024/006 · Case #2023/089",
    detectedDate: "May 21, 2026",
    status: "pending",
  },
  {
    id: 3,
    title: "Unusual billing: 18 hours logged on a single day by Omar",
    description: "Advocate Omar Hassan logged 18 billable hours on May 19, 2026, across three different cases. This exceeds the firm's maximum daily threshold of 12 hours and triggers the billing compliance policy. The hours were split across: Case #2024/002 (7 hrs), Case #2024/008 (6 hrs), and Case #2024/011 (5 hrs).",
    severity: "high",
    type: "billing",
    affectedEntity: "Advocate Omar Hassan · 3 Cases",
    detectedDate: "May 20, 2026",
    status: "pending",
  },
  {
    id: 4,
    title: "Client Al Rashid — 3 cases with same opposing party, possible consolidation",
    description: "Client Mohammed Al Rashid has three active cases (#2024/004, #2024/007, #2024/012) all naming Emirates Real Estate Development as the opposing party. The cases involve related property transactions in Dubai Marina. Consolidation could reduce legal costs by an estimated AED 85,000 and improve case strategy coherence.",
    severity: "low",
    type: "pattern",
    affectedEntity: "Mohammed Al Rashid · Emirates Real Estate Development",
    detectedDate: "May 19, 2026",
    status: "pending",
  },
  {
    id: 5,
    title: "Hearing for #2024/003 rescheduled 4 times",
    description: "The primary hearing for Case #2024/003 (Labour Dispute — Khalid vs. Emaar Hospitality) has been rescheduled 4 consecutive times. Original hearing date was March 15, 2026. Current scheduled date is June 10, 2026. Two postponements were requested by opposing counsel, one by the court, and one by our firm. Judge Al Falasi has noted the delays in the case record.",
    severity: "medium",
    type: "scheduling",
    affectedEntity: "Case #2024/003 · Dubai Labour Court",
    detectedDate: "May 18, 2026",
    status: "pending",
  },
  {
    id: 6,
    title: "Document version mismatch between case file and court submission",
    description: "The legal memorandum uploaded to Case #2024/005's file system (v3.2, dated May 8) does not match the version submitted to the Abu Dhabi Court of First Instance (v2.7, dated April 22). The newer version contains critical amendments to the damages calculation (AED 2.3M vs AED 1.8M) that the court has not received.",
    severity: "high",
    type: "document",
    affectedEntity: "Case #2024/005 · Abu Dhabi Court of First Instance",
    detectedDate: "May 17, 2026",
    status: "pending",
  },
  {
    id: 7,
    title: "Invoice INV-2024-007 amount exceeds retainer agreement by 40%",
    description: "Invoice INV-2024-007 for Gulf Maritime Services totals AED 126,000, which is 40% above the monthly retainer cap of AED 90,000 agreed in the engagement letter dated January 2024. The excess of AED 36,000 has not been pre-approved by the client. Previous invoices have consistently stayed within the retainer cap.",
    severity: "medium",
    type: "financial",
    affectedEntity: "Gulf Maritime Services · Invoice INV-2024-007",
    detectedDate: "May 16, 2026",
    status: "pending",
  },
  {
    id: 8,
    title: "Expert witness Dr. Khalid assigned to both opposing sides",
    description: "Dr. Khalid Al Marzouqi (forensic accounting expert) is currently retained as an expert witness in both Case #2024/009 (representing Al Noor Holdings) and Case #2024/010 (representing Dubai Investment Park). These cases involve opposing parties in a financial dispute. This creates a significant conflict of interest and potential ethical violation under UAE Expert Witness regulations.",
    severity: "critical",
    type: "conflict",
    affectedEntity: "Dr. Khalid Al Marzouqi · Case #2024/009 · Case #2024/010",
    detectedDate: "May 15, 2026",
    status: "pending",
  },
];

export default function AnomalyDetectionPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [anomalies, setAnomalies] = useState<Anomaly[]>(initialAnomalies);
  const [severityFilter, setSeverityFilter] = useState<Severity | "all">("all");
  const [typeFilter, setTypeFilter] = useState<AnomalyType | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const handleInvestigate = (id: number) => {
    setAnomalies((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: "investigating" as AnomalyStatus } : a))
    );
  };

  const handleDismiss = (id: number) => {
    setAnomalies((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: "dismissed" as AnomalyStatus } : a))
    );
  };

  const filteredAnomalies = anomalies.filter((a) => {
    if (severityFilter !== "all" && a.severity !== severityFilter) return false;
    if (typeFilter !== "all" && a.type !== typeFilter) return false;
    if (searchQuery && !a.title.toLowerCase().includes(searchQuery.toLowerCase()) && !a.description.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const totalAnomalies = anomalies.length;
  const pendingCount = anomalies.filter((a) => a.status === "pending").length;
  const investigatingCount = anomalies.filter((a) => a.status === "investigating").length;
  const resolvedCount = anomalies.filter((a) => a.status === "resolved" || a.status === "dismissed").length;

  const criticalCount = anomalies.filter((a) => a.severity === "critical" && a.status === "pending").length;
  const highCount = anomalies.filter((a) => a.severity === "high" && a.status === "pending").length;

  const statusColors: Record<AnomalyStatus, string> = {
    pending: "bg-amber-100 text-amber-700",
    investigating: "bg-blue-100 text-blue-700",
    resolved: "bg-emerald-100 text-emerald-700",
    dismissed: "bg-gray-100 text-gray-500",
  };

  const statusLabels: Record<AnomalyStatus, string> = {
    pending: "Pending Review",
    investigating: "Investigating",
    resolved: "Resolved",
    dismissed: "Dismissed",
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
              <h1 className="text-2xl font-bold">AI Anomaly Detection</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              AI-powered detection of unusual patterns and compliance risks across the firm
            </p>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <Activity className="w-4 h-4 text-gray-400" />
            </div>
            <div className="text-2xl font-bold">{totalAnomalies}</div>
            <div className="text-xs text-gray-500 mt-1">Total Detected</div>
          </CardContent>
        </Card>
        <Card className={pendingCount > 0 ? "border-amber-200" : ""}>
          <CardContent className="p-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold text-amber-600">{pendingCount}</div>
            <div className="text-xs text-gray-500 mt-1">Pending Review</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <Eye className="w-4 h-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold text-blue-600">{investigatingCount}</div>
            <div className="text-xs text-gray-500 mt-1">Investigating</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold text-emerald-600">{resolvedCount}</div>
            <div className="text-xs text-gray-500 mt-1">Resolved / Dismissed</div>
          </CardContent>
        </Card>
      </div>

      {/* Urgent Alert */}
      {(criticalCount > 0 || highCount > 0) && (
        <Card className="border-red-300 bg-red-50/50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center flex-shrink-0">
                <AlertOctagon className="w-5 h-5 text-red-700" />
              </div>
              <div>
                <p className="text-sm font-semibold text-red-800">
                  {criticalCount > 0 && `${criticalCount} critical`}
                  {criticalCount > 0 && highCount > 0 && " and "}
                  {highCount > 0 && `${highCount} high-severity`}
                  {" "}anomal{(criticalCount + highCount) === 1 ? "y" : "ies"} require immediate attention
                </p>
                <p className="text-xs text-red-600 mt-0.5">
                  Review and resolve critical items to maintain compliance
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2 flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search anomalies..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-400" />
              <div className="relative">
                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as Severity | "all")}
                  className="h-8 rounded-md border border-input bg-transparent px-3 text-xs shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring appearance-none pr-8"
                >
                  <option value="all">All Severities</option>
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              <div className="relative">
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as AnomalyType | "all")}
                  className="h-8 rounded-md border border-input bg-transparent px-3 text-xs shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring appearance-none pr-8"
                >
                  <option value="all">All Types</option>
                  {Object.entries(typeLabels).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
            <div className="text-xs text-gray-400 ml-auto">
              Showing {filteredAnomalies.length} of {totalAnomalies} anomalies
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Anomaly List */}
      <div className="space-y-4">
        {filteredAnomalies.map((anomaly) => {
          const sev = severityConfig[anomaly.severity];
          const SevIcon = sev.icon;

          return (
            <Card
              key={anomaly.id}
              className={`transition-all ${sev.borderColor} border-l-4 ${
                anomaly.status === "dismissed" ? "opacity-60" : ""
              }`}
            >
              <CardContent className="p-5">
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${sev.bgColor}`}>
                    <SevIcon className={`w-5 h-5 ${sev.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-sm font-semibold text-gray-900">{anomaly.title}</span>
                      <Badge className={`text-[10px] ${sev.bgColor} ${sev.color}`}>
                        {sev.label}
                      </Badge>
                      <Badge className={`text-[10px] ${statusColors[anomaly.status]}`}>
                        {statusLabels[anomaly.status]}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed mt-1">{anomaly.description}</p>
                    <div className="flex items-center gap-4 mt-3 flex-wrap">
                      <div className="flex items-center gap-1.5 text-xs text-gray-500">
                        <Users className="w-3.5 h-3.5" />
                        <span>{anomaly.affectedEntity}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-gray-500">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{anomaly.detectedDate}</span>
                      </div>
                      <Badge variant="outline" className="text-[10px] capitalize">
                        {typeLabels[anomaly.type]}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {anomaly.status === "pending" && (
                      <>
                        <Button
                          size="sm"
                          className="gap-1.5 bg-black hover:bg-gray-800 text-white text-xs h-8"
                          onClick={() => handleInvestigate(anomaly.id)}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Investigate
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5 text-xs h-8"
                          onClick={() => handleDismiss(anomaly.id)}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Dismiss
                        </Button>
                      </>
                    )}
                    {anomaly.status === "investigating" && (
                      <Badge className="bg-blue-100 text-blue-700 text-xs px-3 py-1">
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Under Review
                      </Badge>
                    )}
                    {anomaly.status === "dismissed" && (
                      <Badge className="bg-gray-100 text-gray-500 text-xs px-3 py-1">
                        Dismissed
                      </Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {filteredAnomalies.length === 0 && (
        <Card>
          <CardContent className="py-16 flex flex-col items-center justify-center">
            <CheckCircle className="w-12 h-12 text-gray-300 mb-4" />
            <h3 className="text-lg font-semibold text-gray-500 mb-1">No Anomalies Match Filters</h3>
            <p className="text-sm text-gray-400">Try adjusting your severity or type filters</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
