"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Receipt,
  Clock,
  DollarSign,
  BarChart3,
  FileText,
  Scale,
  Gavel,
  Users,
  TrendingUp,
  Calculator,
  ChevronDown,
  Sparkles,
} from "lucide-react";

type Complexity = "simple" | "moderate" | "complex";

interface PhaseBreakdown {
  phase: string;
  minHours: number;
  maxHours: number;
  icon: React.ReactNode;
}

interface RecentEstimate {
  caseNumber: string;
  caseType: string;
  estimatedHours: number;
  actualHours: number;
  accuracy: number;
  status: "completed" | "in-progress";
}

interface HistoricalAccuracy {
  month: string;
  predicted: number;
  actual: number;
}

const caseTypes = [
  "Civil — Contract Dispute",
  "Labour — Employment Dispute",
  "Commercial — Agency Dispute",
  "Real Estate — Developer Dispute",
  "Criminal — Financial Fraud",
  "Family — Inheritance Dispute",
  "Arbitration — Enforcement",
];

const jurisdictions = [
  "Dubai Court of First Instance",
  "Abu Dhabi Court of First Instance",
  "DIFC Courts",
  "Dubai Labour Court",
  "Dubai Real Estate Court",
  "Federal Supreme Court",
  "Sharjah Court of First Instance",
];

const recentEstimates: RecentEstimate[] = [
  { caseNumber: "CIV-2025-08291", caseType: "Civil — Contract Dispute", estimatedHours: 142, actualHours: 138, accuracy: 97, status: "completed" },
  { caseNumber: "LAB-2025-04517", caseType: "Labour — Employment Dispute", estimatedHours: 68, actualHours: 74, accuracy: 92, status: "completed" },
  { caseNumber: "COM-2025-06834", caseType: "Commercial — Agency Dispute", estimatedHours: 210, actualHours: 198, accuracy: 94, status: "completed" },
  { caseNumber: "RE-2026-01245", caseType: "Real Estate — Developer Dispute", estimatedHours: 95, actualHours: 102, accuracy: 93, status: "completed" },
  { caseNumber: "DIFC-2026-00198", caseType: "Arbitration — Enforcement", estimatedHours: 56, actualHours: 52, accuracy: 93, status: "completed" },
  { caseNumber: "CIV-2026-03472", caseType: "Civil — Contract Dispute", estimatedHours: 175, actualHours: 0, accuracy: 0, status: "in-progress" },
];

const historicalAccuracy: HistoricalAccuracy[] = [
  { month: "Dec", predicted: 85, actual: 82 },
  { month: "Jan", predicted: 92, actual: 88 },
  { month: "Feb", predicted: 78, actual: 81 },
  { month: "Mar", predicted: 95, actual: 91 },
  { month: "Apr", predicted: 88, actual: 86 },
  { month: "May", predicted: 102, actual: 97 },
];

const estimationResults: Record<Complexity, {
  minTotal: number;
  maxTotal: number;
  phases: PhaseBreakdown[];
  rate: number;
  similarCaseAvg: number;
}> = {
  simple: {
    minTotal: 40,
    maxTotal: 65,
    phases: [
      { phase: "Filing & Pleadings", minHours: 8, maxHours: 12, icon: <FileText className="w-4 h-4" /> },
      { phase: "Discovery & Evidence", minHours: 12, maxHours: 20, icon: <Scale className="w-4 h-4" /> },
      { phase: "Hearings & Motions", minHours: 10, maxHours: 18, icon: <Gavel className="w-4 h-4" /> },
      { phase: "Settlement / Trial", minHours: 10, maxHours: 15, icon: <Users className="w-4 h-4" /> },
    ],
    rate: 1500,
    similarCaseAvg: 52,
  },
  moderate: {
    minTotal: 80,
    maxTotal: 140,
    phases: [
      { phase: "Filing & Pleadings", minHours: 15, maxHours: 25, icon: <FileText className="w-4 h-4" /> },
      { phase: "Discovery & Evidence", minHours: 25, maxHours: 45, icon: <Scale className="w-4 h-4" /> },
      { phase: "Hearings & Motions", minHours: 20, maxHours: 40, icon: <Gavel className="w-4 h-4" /> },
      { phase: "Settlement / Trial", minHours: 20, maxHours: 30, icon: <Users className="w-4 h-4" /> },
    ],
    rate: 1500,
    similarCaseAvg: 108,
  },
  complex: {
    minTotal: 160,
    maxTotal: 280,
    phases: [
      { phase: "Filing & Pleadings", minHours: 30, maxHours: 50, icon: <FileText className="w-4 h-4" /> },
      { phase: "Discovery & Evidence", minHours: 50, maxHours: 90, icon: <Scale className="w-4 h-4" /> },
      { phase: "Hearings & Motions", minHours: 40, maxHours: 75, icon: <Gavel className="w-4 h-4" /> },
      { phase: "Settlement / Trial", minHours: 40, maxHours: 65, icon: <Users className="w-4 h-4" /> },
    ],
    rate: 1500,
    similarCaseAvg: 215,
  },
};

export default function BillingEstimatorPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [caseType, setCaseType] = useState("");
  const [complexity, setComplexity] = useState<Complexity>("moderate");
  const [jurisdiction, setJurisdiction] = useState("");
  const [duration, setDuration] = useState("6");
  const [estimated, setEstimated] = useState(false);
  const [estimating, setEstimating] = useState(false);

  const handleEstimate = () => {
    setEstimating(true);
    setEstimated(false);
    setTimeout(() => {
      setEstimating(false);
      setEstimated(true);
    }, 1800);
  };

  const result = estimationResults[complexity];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <Receipt className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Billing Estimator</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Predict billable hours and revenue for cases using AI analysis
            </p>
          </div>
        </div>
      </div>

      {/* Input Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Calculator className="w-5 h-5 text-gray-500" />
            Estimation Parameters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Case Type</label>
              <div className="relative">
                <select
                  value={caseType}
                  onChange={(e) => setCaseType(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring appearance-none"
                >
                  <option value="">Select case type...</option>
                  {caseTypes.map((ct) => (
                    <option key={ct} value={ct}>{ct}</option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Complexity</label>
              <div className="flex gap-2">
                {(["simple", "moderate", "complex"] as Complexity[]).map((c) => (
                  <button
                    key={c}
                    onClick={() => setComplexity(c)}
                    className={`flex-1 h-9 rounded-md text-sm font-medium capitalize transition-colors ${
                      complexity === c
                        ? "bg-black text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Jurisdiction</label>
              <div className="relative">
                <select
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring appearance-none"
                >
                  <option value="">Select jurisdiction...</option>
                  {jurisdictions.map((j) => (
                    <option key={j} value={j}>{j}</option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Estimated Duration (months)</label>
              <Input
                type="number"
                placeholder="e.g., 6"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                min="1"
                max="36"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-gray-400">
              Estimates based on 12,400+ UAE cases analyzed across all courts
            </p>
            <Button
              className="gap-2 bg-black hover:bg-gray-800 text-white"
              onClick={handleEstimate}
            >
              <Sparkles className="w-4 h-4" />
              Estimate Billing
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Estimating State */}
      {estimating && (
        <Card>
          <CardContent className="py-16 flex flex-col items-center justify-center">
            <div className="w-14 h-14 bg-black rounded-lg flex items-center justify-center mb-5 animate-pulse">
              <Sparkles className="w-7 h-7 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Analyzing Billing Data...</h3>
            <p className="text-sm text-gray-500">
              Comparing against similar {complexity} cases in UAE courts
            </p>
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {estimated && result && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-gray-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Total Estimated Hours</p>
                    <p className="text-xl font-bold">{result.minTotal}–{result.maxTotal} hrs</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                    <DollarSign className="w-5 h-5 text-gray-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Estimated Revenue (AED)</p>
                    <p className="text-xl font-bold">
                      {(result.minTotal * result.rate).toLocaleString()}–{(result.maxTotal * result.rate).toLocaleString()}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                    <BarChart3 className="w-5 h-5 text-gray-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Similar Case Average</p>
                    <p className="text-xl font-bold">{result.similarCaseAvg} hrs</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-gray-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Hourly Rate (AED)</p>
                    <p className="text-xl font-bold">{result.rate.toLocaleString()}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Phase Breakdown + Historical Accuracy */}
          <div className="grid grid-cols-12 gap-6">
            {/* Phase Breakdown */}
            <div className="col-span-7">
              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-gray-500" />
                    Breakdown by Phase
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {result.phases.map((phase, i) => {
                    const midpoint = (phase.minHours + phase.maxHours) / 2;
                    const maxBar = result.phases.reduce((max, p) => Math.max(max, p.maxHours), 0);
                    return (
                      <div key={i} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-500">
                              {phase.icon}
                            </div>
                            <span className="text-sm font-medium">{phase.phase}</span>
                          </div>
                          <span className="text-sm font-bold">{phase.minHours}–{phase.maxHours} hrs</span>
                        </div>
                        <div className="h-4 bg-gray-100 rounded-full overflow-hidden relative">
                          <div
                            className="h-full bg-gray-300 rounded-full absolute left-0 top-0"
                            style={{ width: `${(phase.maxHours / maxBar) * 100}%`, transition: "width 0.8s ease-out" }}
                          />
                          <div
                            className="h-full bg-black rounded-full absolute left-0 top-0"
                            style={{ width: `${(phase.minHours / maxBar) * 100}%`, transition: "width 0.8s ease-out" }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs text-gray-400">
                          <span>Min: {phase.minHours} hrs</span>
                          <span>Revenue: AED {(midpoint * result.rate).toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </div>

            {/* Historical Accuracy Chart */}
            <div className="col-span-5">
              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-gray-500" />
                    Prediction Accuracy (Past 6 Months)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end gap-3 h-48">
                    {historicalAccuracy.map((item, i) => {
                      const maxVal = 120;
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1">
                          <div className="flex gap-1 items-end w-full" style={{ height: "160px" }}>
                            <div className="flex-1 flex flex-col justify-end">
                              <div
                                className="bg-black rounded-t-sm w-full"
                                style={{ height: `${(item.predicted / maxVal) * 160}px`, transition: "height 0.6s ease-out" }}
                              />
                            </div>
                            <div className="flex-1 flex flex-col justify-end">
                              <div
                                className="bg-gray-300 rounded-t-sm w-full"
                                style={{ height: `${(item.actual / maxVal) * 160}px`, transition: "height 0.6s ease-out" }}
                              />
                            </div>
                          </div>
                          <span className="text-xs text-gray-500">{item.month}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-center gap-6 mt-4 text-xs text-gray-500">
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-2 bg-black rounded-sm" />
                      Predicted
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-2 bg-gray-300 rounded-sm" />
                      Actual
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Recent Cases Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-5 h-5 text-gray-500" />
                Recent Billing Estimates vs Actuals
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-gray-50/50">
                      <th className="text-left font-medium text-gray-500 px-4 py-3">Case Number</th>
                      <th className="text-left font-medium text-gray-500 px-4 py-3">Case Type</th>
                      <th className="text-right font-medium text-gray-500 px-4 py-3">Estimated Hrs</th>
                      <th className="text-right font-medium text-gray-500 px-4 py-3">Actual Hrs</th>
                      <th className="text-right font-medium text-gray-500 px-4 py-3">Accuracy</th>
                      <th className="text-right font-medium text-gray-500 px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {recentEstimates.map((est, i) => (
                      <tr key={i} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs">{est.caseNumber}</td>
                        <td className="px-4 py-3 text-gray-600">{est.caseType}</td>
                        <td className="px-4 py-3 text-right font-medium">{est.estimatedHours}</td>
                        <td className="px-4 py-3 text-right font-medium">
                          {est.status === "in-progress" ? "—" : est.actualHours}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {est.status === "in-progress" ? (
                            <Badge className="bg-gray-100 text-gray-500 text-[10px]">Pending</Badge>
                          ) : (
                            <Badge
                              className={`text-[10px] ${
                                est.accuracy >= 95
                                  ? "bg-emerald-100 text-emerald-700"
                                  : est.accuracy >= 90
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-red-100 text-red-700"
                              }`}
                            >
                              {est.accuracy}%
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Badge
                            className={`text-[10px] ${
                              est.status === "completed"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-blue-100 text-blue-700"
                            }`}
                          >
                            {est.status === "completed" ? "Completed" : "In Progress"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
