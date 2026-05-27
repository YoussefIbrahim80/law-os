"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Calendar,
  ClipboardCheck,
  Loader2,
  BookOpen,
  Shield,
  CreditCard,
  GraduationCap,
  Landmark,
  Lock,
  ArrowRight,
  Sparkles,
} from "lucide-react";

type ComplianceStatus = "green" | "amber" | "red";

interface ComplianceCategory {
  id: string;
  name: string;
  status: ComplianceStatus;
  statusLabel: string;
  icon: typeof ShieldCheck;
  score: number;
  details: string;
  requirements: string[];
  nextAction: string;
  nextActionDate: string;
}

interface CalendarDeadline {
  date: string;
  item: string;
  category: string;
  urgency: ComplianceStatus;
}

const complianceCategories: ComplianceCategory[] = [
  {
    id: "license",
    name: "License Renewal",
    status: "green",
    statusLabel: "Valid until December 2026",
    icon: BookOpen,
    score: 100,
    details:
      "Law firm license issued by the Dubai Legal Affairs Department is current and valid. License No. LAW-DXB-2024-00847 was renewed on January 5, 2026 for a two-year term. The firm is licensed to practice Civil, Commercial, Labour, Real Estate, and Criminal law across all UAE courts including DIFC.",
    requirements: [
      "Valid trade license from Dubai DED (renewed annually)",
      "Law firm license from Dubai Legal Affairs Department (renewed biennially)",
      "Professional indemnity insurance certificate on file",
      "All practicing lawyers must hold valid UAE Bar Association membership",
      "Office premises must meet minimum space requirements per lawyer",
    ],
    nextAction: "Renew DED trade license",
    nextActionDate: "December 15, 2026",
  },
  {
    id: "insurance",
    name: "Professional Insurance",
    status: "amber",
    statusLabel: "Renewal in 30 days",
    icon: Shield,
    score: 70,
    details:
      "Professional indemnity insurance policy (Policy No. PI-2024-DXB-12847) with Al Wathba Insurance provides AED 5 million coverage per claim and AED 15 million aggregate. The policy expires on June 22, 2026 — renewal must be completed at least 7 days before expiry to avoid coverage gaps. The insurer has sent a renewal quote of AED 42,000 (8% increase from prior year due to expanded practice areas).",
    requirements: [
      "Minimum AED 3 million professional indemnity cover per claim",
      "Policy must cover all practicing lawyers at the firm",
      "Continuous coverage with no gaps — retroactive date must be maintained",
      "Insurer must be licensed by the UAE Insurance Authority",
      "Certificate of insurance must be filed with the Legal Affairs Department within 14 days of renewal",
    ],
    nextAction: "Renew PI insurance policy before expiry",
    nextActionDate: "June 15, 2026",
  },
  {
    id: "cpd",
    name: "CPD Hours",
    status: "red",
    statusLabel: "5 hours short of requirement",
    icon: GraduationCap,
    score: 75,
    details:
      "UAE Bar Association requires 20 hours of Continuing Professional Development per year for each practicing lawyer. Current status: Adv. Fatima Al Shamsi — 20/20 hours (compliant); Adv. Omar Hassan — 18/20 hours (2 short); Adv. Layla Abdulrahman — 17/20 hours (3 short). The firm is collectively 5 hours short across all practitioners. The compliance deadline is December 31, 2026, and approved CPD providers include DIAC, DIFC Academy, and the Emirates Law Society.",
    requirements: [
      "20 CPD hours per year per practicing lawyer",
      "Minimum 5 hours must be in professional ethics",
      "CPD activities must be from approved providers recognized by the UAE Bar Association",
      "Records of attendance and certificates must be maintained for 3 years",
      "Annual CPD compliance declaration filed with Bar Association by January 31 each year",
    ],
    nextAction: "Register Adv. Omar Hassan and Adv. Layla for upcoming CPD sessions",
    nextActionDate: "June 30, 2026",
  },
  {
    id: "client-money",
    name: "Client Money Handling",
    status: "green",
    statusLabel: "Compliant",
    icon: CreditCard,
    score: 100,
    details:
      "The firm maintains a separate client trust account (Account No. AE45-XXXX-XXXX-1247) at Emirates NBD, segregated from the firm's operating accounts. Monthly reconciliations are performed by the accounts department with partner review. Last reconciliation: May 1, 2026 — no discrepancies found. Trust account balance: AED 1,247,500 held for 4 active matters. All disbursements require dual authorization (partner + accounts manager).",
    requirements: [
      "Client funds must be held in a designated trust account separate from firm funds",
      "Monthly reconciliation of the trust account with detailed ledger",
      "Written client authorization required for all disbursements from trust",
      "Interest earned on client funds must be accounted for as per engagement terms",
      "Annual audit of client trust account by an independent auditor",
      "Trust account records must be retained for a minimum of 5 years",
    ],
    nextAction: "Annual trust account audit by external auditor",
    nextActionDate: "September 30, 2026",
  },
  {
    id: "aml",
    name: "Anti-Money Laundering",
    status: "amber",
    statusLabel: "1 client review pending",
    icon: Landmark,
    score: 85,
    details:
      "The firm's AML compliance framework is governed by UAE Federal Decree-Law No. 20 of 2018 and Cabinet Decision No. 10 of 2019. The firm has appointed Adv. Fatima Al Shamsi as the designated AML Compliance Officer. 47 of 48 active client files have completed KYC/CDD documentation. One client file (Gulf Trading & Distribution FZCO) requires updated UBO declaration following a recent shareholding change. The firm's AML manual was last updated on March 15, 2026. Suspicious Transaction Reports (STRs): 0 filed in 2026.",
    requirements: [
      "Designated AML Compliance Officer (AMLCO) must be appointed",
      "KYC/CDD documentation for all clients — identity verification, UBO identification",
      "Enhanced Due Diligence (EDD) for high-risk clients and PEPs",
      "Ongoing transaction monitoring for unusual or suspicious activity",
      "Staff AML training — minimum 2 hours annually for all employees",
      "Annual AML risk assessment and compliance manual review",
      "STR filing obligations with the UAE Financial Intelligence Unit (FIU)",
    ],
    nextAction: "Complete updated UBO declaration for Gulf Trading & Distribution FZCO",
    nextActionDate: "May 30, 2026",
  },
  {
    id: "data-protection",
    name: "Data Protection",
    status: "green",
    statusLabel: "Compliant",
    icon: Lock,
    score: 95,
    details:
      "The firm complies with UAE Federal Decree-Law No. 45 of 2021 (PDPL) and DIFC Data Protection Law No. 5 of 2020 for DIFC-related matters. A Data Protection Officer (DPO) has been appointed. Privacy notices are in place for all client engagements. Data processing records are maintained. The firm uses encrypted storage for all client data (AES-256), and access controls are enforced through role-based permissions. Last security audit: April 2026 — no critical findings. Penetration test scheduled for Q3 2026.",
    requirements: [
      "Appointment of a Data Protection Officer (DPO) — registered with relevant authority",
      "Privacy notice provided to all data subjects (clients, employees, third parties)",
      "Records of processing activities maintained and updated",
      "Data breach notification procedures in place — 72-hour notification requirement",
      "Data processing agreements with all third-party processors",
      "Annual data protection impact assessment for high-risk processing activities",
      "Employee data protection training — minimum annually",
    ],
    nextAction: "Conduct Q3 penetration test and security audit",
    nextActionDate: "August 15, 2026",
  },
];

const calendarDeadlines: CalendarDeadline[] = [
  { date: "May 30, 2026", item: "Complete Gulf Trading UBO declaration", category: "AML", urgency: "amber" },
  { date: "June 15, 2026", item: "Renew professional indemnity insurance", category: "Insurance", urgency: "amber" },
  { date: "June 22, 2026", item: "Insurance policy expiry date", category: "Insurance", urgency: "red" },
  { date: "June 30, 2026", item: "Register lawyers for CPD sessions", category: "CPD", urgency: "red" },
  { date: "August 15, 2026", item: "Q3 penetration test and security audit", category: "Data Protection", urgency: "green" },
  { date: "September 30, 2026", item: "Annual client trust account audit", category: "Client Money", urgency: "green" },
  { date: "December 15, 2026", item: "Renew DED trade license", category: "License", urgency: "green" },
  { date: "December 31, 2026", item: "CPD compliance deadline", category: "CPD", urgency: "amber" },
];

const statusConfig: Record<ComplianceStatus, { bg: string; text: string; icon: typeof CheckCircle; label: string }> = {
  green: { bg: "bg-emerald-100", text: "text-emerald-700", icon: CheckCircle, label: "Compliant" },
  amber: { bg: "bg-amber-100", text: "text-amber-700", icon: AlertTriangle, label: "Attention" },
  red: { bg: "bg-red-100", text: "text-red-700", icon: XCircle, label: "Non-Compliant" },
};

export default function CompliancePage() {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [auditComplete, setAuditComplete] = useState(false);

  const overallScore = Math.round(
    complianceCategories.reduce((sum, c) => sum + c.score, 0) / complianceCategories.length
  );

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const handleRunAudit = () => {
    setAuditing(true);
    setAuditComplete(false);
    setTimeout(() => {
      setAuditing(false);
      setAuditComplete(true);
    }, 3000);
  };

  const greenCount = complianceCategories.filter((c) => c.status === "green").length;
  const amberCount = complianceCategories.filter((c) => c.status === "amber").length;
  const redCount = complianceCategories.filter((c) => c.status === "red").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">Compliance Checker</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Monitor compliance with UAE legal profession regulations
            </p>
          </div>
        </div>
        <Button
          onClick={handleRunAudit}
          disabled={auditing}
          className="gap-2 bg-black hover:bg-gray-800 text-white"
        >
          {auditing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ClipboardCheck className="w-4 h-4" />
          )}
          {auditing ? "Running Audit..." : "Run Full Audit"}
        </Button>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card className="border-black">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded border-2 border-black flex items-center justify-center">
                <div className="text-center">
                  <div className="text-2xl font-bold">{overallScore}</div>
                  <div className="text-[8px] text-gray-400 uppercase">/100</div>
                </div>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">Overall Score</p>
                <p className="text-xs text-gray-500">Compliance rating</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-emerald-500" />
            <div>
              <p className="text-2xl font-bold">{greenCount}</p>
              <p className="text-xs text-gray-500">Compliant</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-amber-500" />
            <div>
              <p className="text-2xl font-bold">{amberCount}</p>
              <p className="text-xs text-gray-500">Attention Needed</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            <div>
              <p className="text-2xl font-bold">{redCount}</p>
              <p className="text-xs text-gray-500">Non-Compliant</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {auditComplete && (
        <Card className="bg-gray-50 border-black">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-black rounded flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900 mb-1">Audit Complete</p>
                <p className="text-sm text-gray-600 leading-relaxed">
                  Full compliance audit completed on {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}. Overall compliance score: <span className="font-semibold">{overallScore}/100</span>. {greenCount} categories fully compliant, {amberCount} require attention, and {redCount} require immediate action. Priority items: (1) Register lawyers for CPD sessions to meet the 20-hour requirement before the December deadline, (2) Renew professional indemnity insurance before the June 22 expiry, and (3) Complete the pending AML client review for Gulf Trading & Distribution FZCO by May 30.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8 space-y-3">
          {complianceCategories.map((category) => {
            const config = statusConfig[category.status];
            const StatusIcon = config.icon;
            const CategoryIcon = category.icon;
            const isExpanded = expandedId === category.id;

            return (
              <Card
                key={category.id}
                className={`cursor-pointer transition-all ${
                  isExpanded
                    ? category.status === "red"
                      ? "border-red-300"
                      : category.status === "amber"
                      ? "border-amber-300"
                      : "border-emerald-300"
                    : ""
                }`}
              >
                <div
                  className="flex items-center justify-between p-4"
                  onClick={() => toggleExpand(category.id)}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded flex items-center justify-center ${config.bg}`}
                    >
                      <CategoryIcon className={`w-5 h-5 ${config.text}`} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-gray-900">
                          {category.name}
                        </span>
                        <Badge className={`text-[10px] ${config.bg} ${config.text}`}>
                          {config.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{category.statusLabel}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 w-32">
                      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            category.status === "green"
                              ? "bg-emerald-500"
                              : category.status === "amber"
                              ? "bg-amber-500"
                              : "bg-red-500"
                          }`}
                          style={{ width: `${category.score}%` }}
                        />
                      </div>
                      <span className="text-xs font-medium text-gray-500 tabular-nums w-8 text-right">
                        {category.score}%
                      </span>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <CardContent className="pt-0 pb-4 px-4 space-y-4">
                    <div className="border-t pt-4">
                      <p className="text-sm text-gray-700 leading-relaxed">{category.details}</p>
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                        Requirements
                      </h4>
                      <div className="space-y-1.5">
                        {category.requirements.map((req, i) => (
                          <div key={i} className="flex items-start gap-2 text-sm">
                            <CheckCircle className="w-4 h-4 text-gray-300 flex-shrink-0 mt-0.5" />
                            <span className="text-gray-600">{req}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div
                      className={`p-3 rounded border flex items-start gap-3 ${
                        category.status === "green"
                          ? "bg-emerald-50 border-emerald-200"
                          : category.status === "amber"
                          ? "bg-amber-50 border-amber-200"
                          : "bg-red-50 border-red-200"
                      }`}
                    >
                      <ArrowRight
                        className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                          category.status === "green"
                            ? "text-emerald-600"
                            : category.status === "amber"
                            ? "text-amber-600"
                            : "text-red-600"
                        }`}
                      />
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            category.status === "green"
                              ? "text-emerald-800"
                              : category.status === "amber"
                              ? "text-amber-800"
                              : "text-red-800"
                          }`}
                        >
                          Next Action: {category.nextAction}
                        </p>
                        <p
                          className={`text-xs mt-0.5 ${
                            category.status === "green"
                              ? "text-emerald-700"
                              : category.status === "amber"
                              ? "text-amber-700"
                              : "text-red-700"
                          }`}
                        >
                          Due: {category.nextActionDate}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>

        <div className="col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Upcoming Deadlines
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-0">
              {calendarDeadlines.map((deadline, i) => {
                const urgencyConfig = statusConfig[deadline.urgency];
                return (
                  <div key={i} className="flex items-start gap-3 relative py-3 first:pt-0">
                    {i < calendarDeadlines.length - 1 && (
                      <div className="absolute left-[7px] top-8 bottom-0 w-px bg-gray-200" />
                    )}
                    <div
                      className={`w-4 h-4 rounded-full flex-shrink-0 mt-0.5 ${
                        deadline.urgency === "green"
                          ? "bg-emerald-500"
                          : deadline.urgency === "amber"
                          ? "bg-amber-500"
                          : "bg-red-500"
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-gray-400">{deadline.date}</p>
                      <p className="text-sm text-gray-700 mt-0.5">{deadline.item}</p>
                      <Badge variant="outline" className="text-[9px] mt-1">
                        {deadline.category}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
