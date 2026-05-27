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
  Calculator,
  DollarSign,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Download,
  BarChart3,
  Briefcase,
  Clock,
  Percent,
  Bell,
  CheckCircle,
} from "lucide-react";

interface BudgetPhase {
  name: string;
  estimatedHours: number;
  hourlyRate: number;
  disbursements: number;
  spentHours: number;
  spentDisbursements: number;
}

interface CaseComparison {
  caseName: string;
  caseNumber: string;
  totalBudget: number;
  actualSpend: number;
  outcome: string;
  duration: string;
}

interface CaseBudget {
  id: string;
  name: string;
  caseNumber: string;
  client: string;
  type: string;
  phases: BudgetPhase[];
  monthlyBurn: number[];
  monthLabels: string[];
  alertThreshold: number;
}

const cases: CaseBudget[] = [
  {
    id: "case-1",
    name: "Al Mazroui v. Gulf Properties LLC",
    caseNumber: "DC-COM-2026-04521",
    client: "Abdullah Al Mazroui",
    type: "Commercial — Real Estate Dispute",
    phases: [
      { name: "Pre-trial", estimatedHours: 120, hourlyRate: 1500, disbursements: 25000, spentHours: 95, spentDisbursements: 18500 },
      { name: "Trial", estimatedHours: 80, hourlyRate: 2000, disbursements: 35000, spentHours: 30, spentDisbursements: 12000 },
      { name: "Post-trial", estimatedHours: 30, hourlyRate: 1500, disbursements: 5000, spentHours: 0, spentDisbursements: 0 },
      { name: "Appeals", estimatedHours: 60, hourlyRate: 2000, disbursements: 15000, spentHours: 0, spentDisbursements: 0 },
    ],
    monthlyBurn: [45000, 62000, 78000, 85000, 52000, 34000, 68000, 42000],
    monthLabels: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May"],
    alertThreshold: 80,
  },
  {
    id: "case-2",
    name: "Emirates Steel Industries v. Tawazun Ltd",
    caseNumber: "DC-COM-2026-03187",
    client: "Emirates Steel Industries",
    type: "Commercial — Contract Breach",
    phases: [
      { name: "Pre-trial", estimatedHours: 200, hourlyRate: 1800, disbursements: 40000, spentHours: 200, spentDisbursements: 38500 },
      { name: "Trial", estimatedHours: 150, hourlyRate: 2200, disbursements: 60000, spentHours: 120, spentDisbursements: 45000 },
      { name: "Post-trial", estimatedHours: 40, hourlyRate: 1800, disbursements: 8000, spentHours: 0, spentDisbursements: 0 },
      { name: "Appeals", estimatedHours: 80, hourlyRate: 2200, disbursements: 20000, spentHours: 0, spentDisbursements: 0 },
    ],
    monthlyBurn: [85000, 110000, 95000, 130000, 145000, 120000, 98000, 75000],
    monthLabels: ["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May"],
    alertThreshold: 75,
  },
  {
    id: "case-3",
    name: "Fatima Al Hashimi — Employment Claim",
    caseNumber: "DC-LAB-2026-01952",
    client: "Fatima Al Hashimi",
    type: "Labour — Wrongful Termination",
    phases: [
      { name: "Pre-trial", estimatedHours: 60, hourlyRate: 1200, disbursements: 8000, spentHours: 50, spentDisbursements: 6000 },
      { name: "Trial", estimatedHours: 40, hourlyRate: 1500, disbursements: 12000, spentHours: 10, spentDisbursements: 3000 },
      { name: "Post-trial", estimatedHours: 15, hourlyRate: 1200, disbursements: 3000, spentHours: 0, spentDisbursements: 0 },
      { name: "Appeals", estimatedHours: 30, hourlyRate: 1500, disbursements: 8000, spentHours: 0, spentDisbursements: 0 },
    ],
    monthlyBurn: [22000, 28000, 35000, 18000, 15000, 12000],
    monthLabels: ["Dec", "Jan", "Feb", "Mar", "Apr", "May"],
    alertThreshold: 85,
  },
];

const pastComparisons: CaseComparison[] = [
  {
    caseName: "Khalid Trading v. Global Imports FZE",
    caseNumber: "DC-COM-2024-07821",
    totalBudget: 520000,
    actualSpend: 487000,
    outcome: "Settlement — Favorable",
    duration: "14 months",
  },
  {
    caseName: "Noor Investments v. Al Dhabi Holdings",
    caseNumber: "DC-COM-2025-01456",
    totalBudget: 680000,
    actualSpend: 725000,
    outcome: "Judgment — Won",
    duration: "18 months",
  },
  {
    caseName: "Saeed Al Mansoori — Labour Dispute",
    caseNumber: "DC-LAB-2025-04290",
    totalBudget: 145000,
    actualSpend: 132000,
    outcome: "Settlement — Favorable",
    duration: "6 months",
  },
];

export default function BudgetPlannerPage() {
  const [selectedCaseId, setSelectedCaseId] = useState(cases[0].id);
  const [alertThreshold, setAlertThreshold] = useState(cases[0].alertThreshold.toString());
  const [exported, setExported] = useState(false);

  const selectedCase = cases.find((c) => c.id === selectedCaseId) ?? cases[0];

  const handleCaseChange = (val: string | null) => {
    setSelectedCaseId(val ?? "");
    const c = cases.find((cs) => cs.id === val);
    if (c) setAlertThreshold(c.alertThreshold.toString());
  };

  const totalBudget = selectedCase.phases.reduce(
    (sum, p) => sum + p.estimatedHours * p.hourlyRate + p.disbursements,
    0
  );

  const totalSpent = selectedCase.phases.reduce(
    (sum, p) => sum + p.spentHours * p.hourlyRate + p.spentDisbursements,
    0
  );

  const remaining = totalBudget - totalSpent;
  const percentUsed = Math.round((totalSpent / totalBudget) * 100);
  const maxBurn = Math.max(...selectedCase.monthlyBurn);
  const thresholdNum = parseInt(alertThreshold) || 80;
  const isOverThreshold = percentUsed >= thresholdNum;

  const handleExport = () => {
    setExported(true);
    setTimeout(() => setExported(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded flex items-center justify-center">
            <Calculator className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Litigation Budget Planner</h1>
            <p className="text-sm text-gray-500">
              Plan, track, and compare litigation budgets per case
            </p>
          </div>
        </div>
        <Button
          onClick={handleExport}
          className="gap-2 bg-black hover:bg-gray-800 text-white"
        >
          {exported ? (
            <CheckCircle className="w-4 h-4" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          {exported ? "Exported!" : "Export Budget Report"}
        </Button>
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700 mb-1.5 block">
          Select Case
        </label>
        <Select value={selectedCaseId} onValueChange={handleCaseChange}>
          <SelectTrigger className="w-full h-10">
            <Briefcase className="w-4 h-4 text-gray-400" />
            <SelectValue placeholder="Select a case..." />
          </SelectTrigger>
          <SelectContent>
            {cases.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name} — {c.caseNumber}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-gray-400 mt-1">
          Client: {selectedCase.client} · Type: {selectedCase.type}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card className="border-black">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Total Budget</p>
            </div>
            <p className="text-2xl font-bold">
              AED {totalBudget.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingDown className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Spent to Date</p>
            </div>
            <p className="text-2xl font-bold">
              AED {totalSpent.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Remaining</p>
            </div>
            <p className="text-2xl font-bold text-emerald-600">
              AED {remaining.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card className={isOverThreshold ? "border-red-300" : ""}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Percent className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">% Used</p>
            </div>
            <p
              className={`text-2xl font-bold ${isOverThreshold ? "text-red-600" : ""}`}
            >
              {percentUsed}%
            </p>
            <div className="mt-2 h-2 bg-gray-100 rounded overflow-hidden">
              <div
                className={`h-full rounded transition-all ${
                  percentUsed >= 90
                    ? "bg-red-500"
                    : percentUsed >= 70
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                }`}
                style={{ width: `${Math.min(percentUsed, 100)}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-gray-500" />
                Budget Breakdown by Phase
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Phase
                      </th>
                      <th className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Est. Hours
                      </th>
                      <th className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Rate (AED/hr)
                      </th>
                      <th className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Disbursements
                      </th>
                      <th className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Phase Total
                      </th>
                      <th className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Spent
                      </th>
                      <th className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Progress
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedCase.phases.map((phase) => {
                      const phaseTotal =
                        phase.estimatedHours * phase.hourlyRate + phase.disbursements;
                      const phaseSpent =
                        phase.spentHours * phase.hourlyRate + phase.spentDisbursements;
                      const phasePercent =
                        phaseTotal > 0
                          ? Math.round((phaseSpent / phaseTotal) * 100)
                          : 0;
                      return (
                        <tr key={phase.name} className="border-b last:border-b-0">
                          <td className="py-3 px-3 font-medium">{phase.name}</td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            {phase.estimatedHours}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            {phase.hourlyRate.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            {phase.disbursements.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums font-medium">
                            {phaseTotal.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            {phaseSpent.toLocaleString()}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2 justify-end">
                              <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    phasePercent >= 90
                                      ? "bg-red-500"
                                      : phasePercent >= 70
                                        ? "bg-amber-500"
                                        : "bg-emerald-500"
                                  }`}
                                  style={{
                                    width: `${Math.min(phasePercent, 100)}%`,
                                  }}
                                />
                              </div>
                              <span className="text-xs text-gray-500 w-8 text-right tabular-nums">
                                {phasePercent}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 font-semibold">
                      <td className="py-3 px-3">Total</td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        {selectedCase.phases.reduce(
                          (s, p) => s + p.estimatedHours,
                          0
                        )}
                      </td>
                      <td className="py-3 px-3 text-right text-gray-400">—</td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        {selectedCase.phases
                          .reduce((s, p) => s + p.disbursements, 0)
                          .toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        {totalBudget.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        {totalSpent.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-xs">
                        {percentUsed}%
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-gray-500" />
                Monthly Burn Rate
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-2 h-40">
                {selectedCase.monthlyBurn.map((burn, idx) => {
                  const height = maxBurn > 0 ? (burn / maxBurn) * 100 : 0;
                  return (
                    <div
                      key={idx}
                      className="flex-1 flex flex-col items-center gap-1"
                    >
                      <span className="text-[10px] text-gray-400 tabular-nums">
                        {(burn / 1000).toFixed(0)}k
                      </span>
                      <div className="w-full flex items-end justify-center" style={{ height: "120px" }}>
                        <div
                          className="w-full max-w-10 bg-black rounded-t transition-all"
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-gray-500">
                        {selectedCase.monthLabels[idx]}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-gray-400 mt-3 text-center">
                Avg. monthly burn: AED{" "}
                {Math.round(
                  selectedCase.monthlyBurn.reduce((s, b) => s + b, 0) /
                    selectedCase.monthlyBurn.length
                ).toLocaleString()}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-gray-500" />
                Comparison with Similar Cases
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {pastComparisons.map((comp) => {
                  const variance = Math.round(
                    ((comp.actualSpend - comp.totalBudget) / comp.totalBudget) *
                      100
                  );
                  const overBudget = comp.actualSpend > comp.totalBudget;
                  return (
                    <div
                      key={comp.caseNumber}
                      className="p-3 rounded border flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-medium">{comp.caseName}</p>
                        <p className="text-xs text-gray-400">
                          {comp.caseNumber} · {comp.duration}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-3">
                          <div>
                            <p className="text-xs text-gray-400">Budget</p>
                            <p className="text-sm font-medium tabular-nums">
                              AED {comp.totalBudget.toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-400">Actual</p>
                            <p className="text-sm font-medium tabular-nums">
                              AED {comp.actualSpend.toLocaleString()}
                            </p>
                          </div>
                          <Badge
                            className={
                              overBudget
                                ? "bg-red-100 text-red-700"
                                : "bg-emerald-100 text-emerald-700"
                            }
                          >
                            {overBudget ? "+" : ""}
                            {variance}%
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-400 mt-1">
                          {comp.outcome}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-span-4 space-y-6">
          <Card className={isOverThreshold ? "border-red-300" : ""}>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <Bell className="w-4 h-4" />
                Budget Alert
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">
                  Alert when budget usage exceeds (%)
                </label>
                <Input
                  type="number"
                  min={50}
                  max={100}
                  value={alertThreshold}
                  onChange={(e) => setAlertThreshold(e.target.value)}
                  className="h-9"
                />
              </div>
              {isOverThreshold && (
                <div className="p-3 rounded bg-red-50 border border-red-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-red-800">
                      Budget Alert Triggered
                    </p>
                    <p className="text-xs text-red-700 mt-0.5">
                      Current spend ({percentUsed}%) exceeds the {thresholdNum}%
                      alert threshold. Review budget allocation or discuss with
                      the client.
                    </p>
                  </div>
                </div>
              )}
              {!isOverThreshold && (
                <div className="p-3 rounded bg-emerald-50 border border-emerald-200 flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-emerald-800">
                      Within Budget
                    </p>
                    <p className="text-xs text-emerald-700 mt-0.5">
                      Current spend ({percentUsed}%) is below the {thresholdNum}%
                      alert threshold.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Hours Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedCase.phases.map((phase) => (
                <div key={phase.name} className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">{phase.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium tabular-nums">
                      {phase.spentHours}
                    </span>
                    <span className="text-xs text-gray-400">/</span>
                    <span className="text-xs text-gray-400 tabular-nums">
                      {phase.estimatedHours} hrs
                    </span>
                  </div>
                </div>
              ))}
              <div className="border-t pt-3 flex items-center justify-between font-semibold">
                <span className="text-sm">Total</span>
                <span className="text-sm tabular-nums">
                  {selectedCase.phases.reduce((s, p) => s + p.spentHours, 0)} /{" "}
                  {selectedCase.phases.reduce(
                    (s, p) => s + p.estimatedHours,
                    0
                  )}{" "}
                  hrs
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <DollarSign className="w-4 h-4" />
                Disbursements
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedCase.phases.map((phase) => (
                <div key={phase.name} className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">{phase.name}</span>
                  <div className="text-right">
                    <span className="text-sm font-medium tabular-nums">
                      AED {phase.spentDisbursements.toLocaleString()}
                    </span>
                    <span className="text-xs text-gray-400 ml-1">
                      / {phase.disbursements.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
              <div className="border-t pt-3 flex items-center justify-between font-semibold">
                <span className="text-sm">Total</span>
                <span className="text-sm tabular-nums">
                  AED{" "}
                  {selectedCase.phases
                    .reduce((s, p) => s + p.spentDisbursements, 0)
                    .toLocaleString()}{" "}
                  /{" "}
                  {selectedCase.phases
                    .reduce((s, p) => s + p.disbursements, 0)
                    .toLocaleString()}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
