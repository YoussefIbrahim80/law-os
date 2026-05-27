"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import {
  FileText,
  DollarSign,
  Clock,
  AlertTriangle,
  PenLine,
  Send,
  Eye,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  XCircle,
  RefreshCw,
  Users,
  Download,
} from "lucide-react";

type RetainerStatus = "Active" | "Expired" | "Pending Signature" | "Terminated";
type RetainerType = "Fixed" | "Hourly" | "Contingency" | "Hybrid";

interface PaymentEntry {
  date: string;
  amount: number;
  status: "Paid" | "Pending" | "Overdue";
  invoice: string;
}

interface Retainer {
  id: string;
  client: string;
  clientAr: string;
  caseMatter: string;
  type: RetainerType;
  monthlyAmount: number;
  startDate: string;
  endDate: string;
  status: RetainerStatus;
  terms: string;
  payments: PaymentEntry[];
  renewalStatus: string;
}

const retainers: Retainer[] = [
  {
    id: "r1", client: "Mohammed Al Rashid", clientAr: "محمد الراشد", caseMatter: "General Corporate Advisory", type: "Fixed", monthlyAmount: 25000, startDate: "2026-01-01", endDate: "2026-12-31", status: "Active",
    terms: "Monthly retainer for general corporate advisory services including contract review, regulatory compliance, and board advisory. Includes up to 20 hours of legal counsel per month. Excess hours billed at AED 1,500/hr.",
    payments: [
      { date: "2026-05-01", amount: 25000, status: "Paid", invoice: "INV-2026-0501" },
      { date: "2026-04-01", amount: 25000, status: "Paid", invoice: "INV-2026-0401" },
      { date: "2026-03-01", amount: 25000, status: "Paid", invoice: "INV-2026-0301" },
      { date: "2026-02-01", amount: 25000, status: "Paid", invoice: "INV-2026-0201" },
      { date: "2026-01-01", amount: 25000, status: "Paid", invoice: "INV-2026-0101" },
    ],
    renewalStatus: "Auto-renew",
  },
  {
    id: "r2", client: "Sarah Holdings LLC", clientAr: "سارة القابضة", caseMatter: "Corporate Restructuring", type: "Hourly", monthlyAmount: 0, startDate: "2025-06-01", endDate: "2026-06-30", status: "Active",
    terms: "Hourly rate engagement at AED 1,800/hr for senior associates and AED 2,200/hr for partners. Monthly cap of AED 80,000. Disbursements billed separately.",
    payments: [
      { date: "2026-05-01", amount: 52000, status: "Paid", invoice: "INV-2026-0502" },
      { date: "2026-04-01", amount: 68000, status: "Paid", invoice: "INV-2026-0402" },
      { date: "2026-03-01", amount: 45000, status: "Paid", invoice: "INV-2026-0302" },
      { date: "2026-02-01", amount: 71000, status: "Paid", invoice: "INV-2026-0202" },
      { date: "2026-01-01", amount: 58000, status: "Paid", invoice: "INV-2026-0102" },
    ],
    renewalStatus: "Expiring — 30 days",
  },
  {
    id: "r3", client: "Emirates Steel Industries", clientAr: "الإمارات للصلب", caseMatter: "Contract Breach Litigation", type: "Contingency", monthlyAmount: 0, startDate: "2025-09-01", endDate: "2027-03-31", status: "Active",
    terms: "Contingency fee arrangement: 20% of recovered amount upon successful judgment or settlement. Firm bears litigation costs up to AED 200,000. Client responsible for court fees and expert witness costs.",
    payments: [
      { date: "2026-04-15", amount: 50000, status: "Paid", invoice: "INV-2026-0415" },
      { date: "2026-01-10", amount: 50000, status: "Paid", invoice: "INV-2026-0110" },
      { date: "2025-10-01", amount: 50000, status: "Paid", invoice: "INV-2025-1001" },
      { date: "2025-09-01", amount: 30000, status: "Paid", invoice: "INV-2025-0901" },
      { date: "2026-05-15", amount: 50000, status: "Pending", invoice: "INV-2026-0515" },
    ],
    renewalStatus: "N/A — until resolution",
  },
  {
    id: "r4", client: "Deyaar Development", clientAr: "ديار للتطوير", caseMatter: "Real Estate Portfolio Legal", type: "Hybrid", monthlyAmount: 35000, startDate: "2025-11-01", endDate: "2026-10-31", status: "Active",
    terms: "Hybrid retainer: AED 35,000/month base for general real estate advisory. Litigation matters billed hourly at AED 2,000/hr. Monthly report of hours included.",
    payments: [
      { date: "2026-05-01", amount: 35000, status: "Paid", invoice: "INV-2026-0503" },
      { date: "2026-04-01", amount: 42000, status: "Paid", invoice: "INV-2026-0403" },
      { date: "2026-03-01", amount: 35000, status: "Paid", invoice: "INV-2026-0303" },
      { date: "2026-02-01", amount: 38000, status: "Paid", invoice: "INV-2026-0203" },
      { date: "2026-01-01", amount: 35000, status: "Paid", invoice: "INV-2026-0103" },
    ],
    renewalStatus: "Under discussion",
  },
  {
    id: "r5", client: "Noor Investments", clientAr: "نور للاستثمارات", caseMatter: "Investment Fund Setup", type: "Fixed", monthlyAmount: 40000, startDate: "2026-02-01", endDate: "2026-08-31", status: "Active",
    terms: "Fixed fee of AED 40,000/month for fund structuring, regulatory filings, and investor documentation. Scope limited to DIFC-regulated fund.",
    payments: [
      { date: "2026-05-01", amount: 40000, status: "Paid", invoice: "INV-2026-0504" },
      { date: "2026-04-01", amount: 40000, status: "Paid", invoice: "INV-2026-0404" },
      { date: "2026-03-01", amount: 40000, status: "Paid", invoice: "INV-2026-0304" },
      { date: "2026-02-01", amount: 40000, status: "Paid", invoice: "INV-2026-0204" },
      { date: "2026-05-15", amount: 40000, status: "Pending", invoice: "INV-2026-0514" },
    ],
    renewalStatus: "Auto-renew",
  },
  {
    id: "r6", client: "Gulf Properties LLC", clientAr: "الخليج للعقارات", caseMatter: "Property Dispute Advisory", type: "Fixed", monthlyAmount: 15000, startDate: "2025-04-01", endDate: "2026-03-31", status: "Expired",
    terms: "Monthly advisory retainer of AED 15,000. Covered property transaction reviews and tenancy dispute guidance.",
    payments: [
      { date: "2026-03-01", amount: 15000, status: "Paid", invoice: "INV-2026-0305" },
      { date: "2026-02-01", amount: 15000, status: "Paid", invoice: "INV-2026-0205" },
      { date: "2026-01-01", amount: 15000, status: "Paid", invoice: "INV-2026-0105" },
      { date: "2025-12-01", amount: 15000, status: "Paid", invoice: "INV-2025-1201" },
      { date: "2025-11-01", amount: 15000, status: "Paid", invoice: "INV-2025-1101" },
    ],
    renewalStatus: "Renewal pending",
  },
  {
    id: "r7", client: "Al Noor Insurance", clientAr: "النور للتأمين", caseMatter: "Insurance Claims Advisory", type: "Hourly", monthlyAmount: 0, startDate: "2026-03-01", endDate: "2027-02-28", status: "Pending Signature",
    terms: "Hourly engagement at AED 1,600/hr for insurance claims advisory. Estimated monthly spend: AED 20,000-30,000. Pending client signature.",
    payments: [],
    renewalStatus: "N/A — pending execution",
  },
  {
    id: "r8", client: "Khalid Trading Co.", clientAr: "خالد للتجارة", caseMatter: "Trade Compliance", type: "Fixed", monthlyAmount: 18000, startDate: "2025-01-01", endDate: "2025-12-31", status: "Expired",
    terms: "Fixed monthly retainer for trade compliance monitoring, customs advisory, and regulatory filings.",
    payments: [
      { date: "2025-12-01", amount: 18000, status: "Paid", invoice: "INV-2025-1202" },
      { date: "2025-11-01", amount: 18000, status: "Paid", invoice: "INV-2025-1102" },
      { date: "2025-10-01", amount: 18000, status: "Paid", invoice: "INV-2025-1002" },
      { date: "2025-09-01", amount: 18000, status: "Paid", invoice: "INV-2025-0902" },
      { date: "2025-08-01", amount: 18000, status: "Paid", invoice: "INV-2025-0802" },
    ],
    renewalStatus: "Not renewed",
  },
  {
    id: "r9", client: "Dubai Trade Co.", clientAr: "دبي للتجارة", caseMatter: "Commercial Litigation Support", type: "Contingency", monthlyAmount: 0, startDate: "2025-08-01", endDate: "2026-02-28", status: "Terminated",
    terms: "Contingency fee of 15% upon successful recovery. Terminated due to settlement outside of firm engagement.",
    payments: [
      { date: "2025-12-01", amount: 25000, status: "Paid", invoice: "INV-2025-1203" },
      { date: "2025-10-01", amount: 25000, status: "Paid", invoice: "INV-2025-1003" },
      { date: "2025-08-01", amount: 15000, status: "Paid", invoice: "INV-2025-0803" },
    ],
    renewalStatus: "N/A",
  },
  {
    id: "r10", client: "Al Mansoori Group", clientAr: "مجموعة المنصوري", caseMatter: "Employment Law Retainer", type: "Hybrid", monthlyAmount: 20000, startDate: "2026-04-01", endDate: "2027-03-31", status: "Pending Signature",
    terms: "Hybrid retainer: AED 20,000/month for HR policy review and employment advisory. Litigation and tribunal representation billed at AED 1,800/hr.",
    payments: [],
    renewalStatus: "N/A — pending execution",
  },
];

const engagementTemplates = [
  { id: "et1", name: "Standard Retainer", description: "Fixed monthly fee for ongoing legal advisory. Suitable for corporate clients requiring regular counsel." },
  { id: "et2", name: "Contingency Agreement", description: "Fee based on percentage of recovery. Ideal for litigation matters with quantifiable claims." },
  { id: "et3", name: "Hourly Engagement", description: "Time-based billing with agreed hourly rates. Flexible for matters with uncertain scope." },
  { id: "et4", name: "Corporate Package", description: "Comprehensive corporate package combining advisory, compliance, and transaction support." },
];

export default function RetainersPage() {
  const [selectedRetainer, setSelectedRetainer] = useState<Retainer | null>(null);
  const [wizardStep, setWizardStep] = useState(0);
  const [showWizard, setShowWizard] = useState(false);
  const [wizardData, setWizardData] = useState({
    client: "",
    caseMatter: "",
    type: "" as string,
    terms: "",
    amount: "",
  });
  const [sent, setSent] = useState(false);

  const activeCount = retainers.filter((r) => r.status === "Active").length;
  const monthlyRevenue = retainers
    .filter((r) => r.status === "Active" && r.monthlyAmount > 0)
    .reduce((sum, r) => sum + r.monthlyAmount, 0);
  const expiringCount = retainers.filter((r) => r.status === "Active" && r.renewalStatus.includes("Expiring")).length;
  const pendingCount = retainers.filter((r) => r.status === "Pending Signature").length;

  const statusColors: Record<RetainerStatus, string> = {
    Active: "bg-emerald-100 text-emerald-700",
    Expired: "bg-gray-100 text-gray-600",
    "Pending Signature": "bg-amber-100 text-amber-700",
    Terminated: "bg-red-100 text-red-700",
  };

  const typeColors: Record<RetainerType, string> = {
    Fixed: "bg-blue-100 text-blue-700",
    Hourly: "bg-purple-100 text-purple-700",
    Contingency: "bg-orange-100 text-orange-700",
    Hybrid: "bg-cyan-100 text-cyan-700",
  };

  const handleSendForSignature = () => {
    setSent(true);
    setTimeout(() => {
      setSent(false);
      setShowWizard(false);
      setWizardStep(0);
      setWizardData({ client: "", caseMatter: "", type: "", terms: "", amount: "" });
    }, 2000);
  };

  if (selectedRetainer) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setSelectedRetainer(null)} className="gap-1">
            <ChevronLeft className="w-4 h-4" /> Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{selectedRetainer.client}</h1>
            <p className="text-sm text-gray-500">{selectedRetainer.clientAr} — {selectedRetainer.caseMatter}</p>
          </div>
          <Badge className={`ml-auto ${statusColors[selectedRetainer.status]}`}>{selectedRetainer.status}</Badge>
        </div>

        <div className="grid grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-gray-500 mb-1">Type</p>
              <Badge className={typeColors[selectedRetainer.type]}>{selectedRetainer.type}</Badge>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-gray-500 mb-1">Monthly Amount</p>
              <p className="text-lg font-bold tabular-nums">
                {selectedRetainer.monthlyAmount > 0 ? `AED ${selectedRetainer.monthlyAmount.toLocaleString()}` : "Variable"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-gray-500 mb-1">Period</p>
              <p className="text-sm font-medium">{selectedRetainer.startDate} → {selectedRetainer.endDate}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-gray-500 mb-1">Renewal</p>
              <p className="text-sm font-medium">{selectedRetainer.renewalStatus}</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Terms</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-700 leading-relaxed">{selectedRetainer.terms}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-gray-500" />
              Payment History
            </CardTitle>
          </CardHeader>
          <CardContent>
            {selectedRetainer.payments.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">No payments yet</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                    <th className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Amount</th>
                    <th className="text-center py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Invoice</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedRetainer.payments.map((p, i) => (
                    <tr key={i} className="border-b last:border-b-0">
                      <td className="py-3 px-3 tabular-nums">{p.date}</td>
                      <td className="py-3 px-3 text-right tabular-nums font-medium">AED {p.amount.toLocaleString()}</td>
                      <td className="py-3 px-3 text-center">
                        <Badge className={
                          p.status === "Paid" ? "bg-emerald-100 text-emerald-700" :
                          p.status === "Pending" ? "bg-amber-100 text-amber-700" :
                          "bg-red-100 text-red-700"
                        }>
                          {p.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right text-xs text-gray-400">{p.invoice}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        <div className="flex items-center gap-3">
          {selectedRetainer.status === "Active" && (
            <>
              <Button className="bg-black hover:bg-gray-800 text-white gap-2">
                <RefreshCw className="w-4 h-4" /> Renew
              </Button>
              <Button variant="outline" className="text-red-600 border-red-200 hover:bg-red-50 gap-2">
                <XCircle className="w-4 h-4" /> Terminate
              </Button>
            </>
          )}
          {selectedRetainer.status === "Expired" && (
            <Button className="bg-black hover:bg-gray-800 text-white gap-2">
              <RefreshCw className="w-4 h-4" /> Renew
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-md flex items-center justify-center">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Retainer & Engagement Letters</h1>
            <p className="text-sm text-gray-500">Generate, send, and track engagement letters</p>
          </div>
        </div>
        <Button onClick={() => { setShowWizard(true); setWizardStep(1); }} className="bg-black hover:bg-gray-800 text-white gap-2">
          <PenLine className="w-4 h-4" /> New Engagement Letter
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Active Retainers</p>
            </div>
            <p className="text-2xl font-bold">{activeCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Monthly Revenue</p>
            </div>
            <p className="text-2xl font-bold tabular-nums">AED {monthlyRevenue.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Expiring This Month</p>
            </div>
            <p className="text-2xl font-bold text-amber-600">{expiringCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Pending Signatures</p>
            </div>
            <p className="text-2xl font-bold text-blue-600">{pendingCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Expiring Soon Alerts */}
      {retainers.filter((r) => r.status === "Active" && r.renewalStatus.includes("Expiring")).length > 0 && (
        <Card className="border-amber-200">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-amber-800">Retainers Expiring Soon</p>
                <div className="mt-2 space-y-1">
                  {retainers.filter((r) => r.status === "Active" && r.renewalStatus.includes("Expiring")).map((r) => (
                    <p key={r.id} className="text-xs text-amber-700">
                      {r.client} ({r.clientAr}) — {r.caseMatter} · Expires {r.endDate}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Wizard */}
      {showWizard && (
        <Card className="border-black">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold">New Engagement Letter — Step {wizardStep} of 4</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => { setShowWizard(false); setWizardStep(0); }} className="text-xs">
                Cancel
              </Button>
            </div>
            <div className="flex gap-1 mt-2">
              {[1, 2, 3, 4].map((step) => (
                <div key={step} className={`h-1 flex-1 rounded-full ${step <= wizardStep ? "bg-black" : "bg-gray-200"}`} />
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {wizardStep === 1 && (
              <div className="space-y-4">
                <p className="text-sm text-gray-600 mb-3">Select the client and case/matter for this engagement.</p>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-gray-600">Client</label>
                  <Select value={wizardData.client} onValueChange={(v) => setWizardData({ ...wizardData, client: v ?? "" })}>
                    <SelectTrigger>
                      <Users className="w-4 h-4 text-gray-400" />
                      <SelectValue placeholder="Select client..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mohammed">Mohammed Al Rashid — محمد الراشد</SelectItem>
                      <SelectItem value="sarah">Sarah Holdings LLC — سارة القابضة</SelectItem>
                      <SelectItem value="deyaar">Deyaar Development — ديار للتطوير</SelectItem>
                      <SelectItem value="noor">Noor Investments — نور للاستثمارات</SelectItem>
                      <SelectItem value="emirates">Emirates Steel — الإمارات للصلب</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-gray-600">Case / Matter</label>
                  <Input
                    value={wizardData.caseMatter}
                    onChange={(e) => setWizardData({ ...wizardData, caseMatter: e.target.value })}
                    placeholder="e.g. General Corporate Advisory"
                  />
                </div>
                <div className="flex justify-end">
                  <Button onClick={() => setWizardStep(2)} className="bg-black hover:bg-gray-800 text-white gap-2">
                    Next <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
            {wizardStep === 2 && (
              <div className="space-y-4">
                <p className="text-sm text-gray-600 mb-3">Define the retainer type, terms, and financial arrangement.</p>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-gray-600">Retainer Type</label>
                  <Select value={wizardData.type} onValueChange={(v) => setWizardData({ ...wizardData, type: v ?? "" })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fixed">Fixed Fee</SelectItem>
                      <SelectItem value="hourly">Hourly Rate</SelectItem>
                      <SelectItem value="contingency">Contingency</SelectItem>
                      <SelectItem value="hybrid">Hybrid</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-gray-600">Amount (AED)</label>
                  <Input
                    type="number"
                    value={wizardData.amount}
                    onChange={(e) => setWizardData({ ...wizardData, amount: e.target.value })}
                    placeholder="Monthly amount or rate..."
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-gray-600">Terms & Conditions</label>
                  <Input
                    value={wizardData.terms}
                    onChange={(e) => setWizardData({ ...wizardData, terms: e.target.value })}
                    placeholder="Key terms of engagement..."
                  />
                </div>
                <div className="flex justify-between">
                  <Button variant="outline" onClick={() => setWizardStep(1)} className="gap-2">
                    <ChevronLeft className="w-4 h-4" /> Back
                  </Button>
                  <Button onClick={() => setWizardStep(3)} className="bg-black hover:bg-gray-800 text-white gap-2">
                    Next <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
            {wizardStep === 3 && (
              <div className="space-y-4">
                <p className="text-sm text-gray-600 mb-3">Preview the engagement letter before sending.</p>
                <div className="border rounded-md p-6 bg-gray-50 space-y-4 font-serif text-sm leading-relaxed">
                  <div className="text-center space-y-1">
                    <p className="text-lg font-bold">ENGAGEMENT LETTER</p>
                    <p className="text-xs text-gray-400">خطاب تكليف</p>
                  </div>
                  <div className="border-t pt-4">
                    <p><strong>Date:</strong> {new Date().toLocaleDateString("en-AE")}</p>
                    <p><strong>To:</strong> {wizardData.client || "[Client Name]"} <span className="text-gray-400">(العميل)</span></p>
                    <p><strong>Re:</strong> {wizardData.caseMatter || "[Matter Description]"} <span className="text-gray-400">(الموضوع)</span></p>
                  </div>
                  <p>Dear Sir/Madam,</p>
                  <p>
                    We are pleased to confirm our engagement as your legal counsel in connection with the above-referenced matter.
                    This letter sets forth the terms and conditions of our engagement.
                  </p>
                  <p>
                    <strong>Fee Arrangement:</strong> {wizardData.type === "fixed" ? "Fixed Fee" : wizardData.type === "hourly" ? "Hourly Rate" : wizardData.type === "contingency" ? "Contingency Fee" : wizardData.type === "hybrid" ? "Hybrid Arrangement" : "[Type]"}{" "}
                    {wizardData.amount ? `— AED ${parseInt(wizardData.amount).toLocaleString()}` : ""}{" "}
                    <span className="text-gray-400">(ترتيب الأتعاب)</span>
                  </p>
                  <p>{wizardData.terms || "Terms and conditions as agreed between the parties."}</p>
                  <p>
                    This engagement is governed by the laws of the United Arab Emirates and subject to the professional
                    conduct rules of the relevant legal authority.
                  </p>
                  <div className="border-t pt-4 mt-4 grid grid-cols-2 gap-8">
                    <div>
                      <p className="text-xs text-gray-400 mb-2">For the Firm (للمكتب)</p>
                      <div className="h-8 border-b border-dashed border-gray-300" />
                      <p className="text-xs text-gray-400 mt-1">Authorized Signatory</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 mb-2">For the Client (للعميل)</p>
                      <div className="h-8 border-b border-dashed border-gray-300" />
                      <p className="text-xs text-gray-400 mt-1">Client Signature</p>
                    </div>
                  </div>
                </div>
                <div className="flex justify-between">
                  <Button variant="outline" onClick={() => setWizardStep(2)} className="gap-2">
                    <ChevronLeft className="w-4 h-4" /> Back
                  </Button>
                  <Button onClick={() => setWizardStep(4)} className="bg-black hover:bg-gray-800 text-white gap-2">
                    Next <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
            {wizardStep === 4 && (
              <div className="space-y-4">
                <p className="text-sm text-gray-600 mb-3">Send the engagement letter for electronic signature.</p>
                <div className="border rounded-md p-6 text-center space-y-4">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto">
                    <Send className="w-7 h-7 text-gray-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Ready to send for e-signature</p>
                    <p className="text-xs text-gray-400 mt-1">The letter will be sent to the client via secure e-signature platform</p>
                  </div>
                  <div className="text-left bg-gray-50 rounded-md p-3 text-xs space-y-1">
                    <p><strong>Client:</strong> {wizardData.client || "—"}</p>
                    <p><strong>Matter:</strong> {wizardData.caseMatter || "—"}</p>
                    <p><strong>Type:</strong> {wizardData.type || "—"}</p>
                    <p><strong>Amount:</strong> {wizardData.amount ? `AED ${parseInt(wizardData.amount).toLocaleString()}` : "—"}</p>
                  </div>
                </div>
                <div className="flex justify-between">
                  <Button variant="outline" onClick={() => setWizardStep(3)} className="gap-2">
                    <ChevronLeft className="w-4 h-4" /> Back
                  </Button>
                  <Button onClick={handleSendForSignature} className="bg-black hover:bg-gray-800 text-white gap-2">
                    <Send className="w-4 h-4" />
                    {sent ? "Sent!" : "Send for Signature"}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Active Retainers Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">All Retainers</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Client</th>
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Case / Matter</th>
                  <th className="text-center py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Monthly (AED)</th>
                  <th className="text-center py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Period</th>
                  <th className="text-center py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Action</th>
                </tr>
              </thead>
              <tbody>
                {retainers.map((r) => (
                  <tr key={r.id} className="border-b last:border-b-0 hover:bg-gray-50">
                    <td className="py-3 px-3">
                      <p className="font-medium">{r.client}</p>
                      <p className="text-xs text-gray-400">{r.clientAr}</p>
                    </td>
                    <td className="py-3 px-3 text-gray-600">{r.caseMatter}</td>
                    <td className="py-3 px-3 text-center">
                      <Badge className={typeColors[r.type]}>{r.type}</Badge>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      {r.monthlyAmount > 0 ? r.monthlyAmount.toLocaleString() : "Variable"}
                    </td>
                    <td className="py-3 px-3 text-center text-xs text-gray-500 tabular-nums">
                      {r.startDate} → {r.endDate}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <Badge className={statusColors[r.status]}>{r.status}</Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setSelectedRetainer(r)} className="text-xs">
                        <Eye className="w-3.5 h-3.5 mr-1" /> View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Engagement Letter Templates */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Engagement Letter Templates</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {engagementTemplates.map((t) => (
              <div key={t.id} className="border rounded-md p-4 hover:border-black/20 transition-colors">
                <div className="w-8 h-8 bg-gray-100 rounded-md flex items-center justify-center mb-3">
                  <FileText className="w-4 h-4 text-gray-500" />
                </div>
                <h3 className="text-sm font-semibold mb-1">{t.name}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{t.description}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 w-full text-xs"
                  onClick={() => { setShowWizard(true); setWizardStep(1); }}
                >
                  Use Template
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
