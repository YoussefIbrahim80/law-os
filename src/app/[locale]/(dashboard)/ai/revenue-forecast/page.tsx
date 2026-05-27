"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  TrendingUp,
  DollarSign,
  BarChart3,
  Calendar,
  AlertTriangle,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  Target,
  Sparkles,
  RefreshCw,
  Briefcase,
  Clock,
  Receipt,
} from "lucide-react";

interface MonthlyRevenue {
  month: string;
  actual: number | null;
  predicted: number;
}

interface RevenueSource {
  source: string;
  current: number;
  predicted: number;
  trend: "up" | "down" | "stable";
  icon: React.ReactNode;
}

interface TopCase {
  caseNumber: string;
  client: string;
  expectedRevenue: number;
  probability: number;
  type: string;
}

interface RiskFactor {
  id: number;
  description: string;
  impact: number;
  category: "invoice" | "settlement" | "delay" | "client";
}

const monthlyRevenue: MonthlyRevenue[] = [
  { month: "Dec 2025", actual: 1240000, predicted: 1200000 },
  { month: "Jan 2026", actual: 1380000, predicted: 1350000 },
  { month: "Feb 2026", actual: 1150000, predicted: 1220000 },
  { month: "Mar 2026", actual: 1520000, predicted: 1480000 },
  { month: "Apr 2026", actual: 1410000, predicted: 1390000 },
  { month: "May 2026", actual: null, predicted: 1550000 },
];

const revenueSources: RevenueSource[] = [
  { source: "Litigation Fees", current: 820000, predicted: 910000, trend: "up", icon: <Briefcase className="w-4 h-4" /> },
  { source: "Consultation", current: 285000, predicted: 310000, trend: "up", icon: <Clock className="w-4 h-4" /> },
  { source: "Retainers", current: 195000, predicted: 195000, trend: "stable", icon: <FileText className="w-4 h-4" /> },
  { source: "Document Preparation", current: 110000, predicted: 135000, trend: "up", icon: <Receipt className="w-4 h-4" /> },
];

const topCases: TopCase[] = [
  { caseNumber: "CIV-2026-04218", client: "Emirates Construction Group LLC", expectedRevenue: 420000, probability: 92, type: "Civil — Contract Dispute" },
  { caseNumber: "COM-2025-09741", client: "Gulf Trading & Distribution FZCO", expectedRevenue: 315000, probability: 78, type: "Commercial — Agency Dispute" },
  { caseNumber: "DIFC-2026-00347", client: "DIFC Investments Ltd", expectedRevenue: 280000, probability: 95, type: "Arbitration — Enforcement" },
  { caseNumber: "RE-2026-05612", client: "Sara Mohammed Al Hashimi", expectedRevenue: 142000, probability: 85, type: "Real Estate — Developer Dispute" },
  { caseNumber: "LAB-2026-01893", client: "Ahmed bin Khalid Al Mansoori", expectedRevenue: 98000, probability: 88, type: "Labour — Employment Dispute" },
];

const riskFactors: RiskFactor[] = [
  { id: 1, description: "Outstanding invoice INV-2024-012 from Al Rashid Group — overdue 60 days (AED 185,000)", impact: -185000, category: "invoice" },
  { id: 2, description: "Case #CIV-2026-04218 likely to settle early — reduced billing by ~AED 120,000", impact: -120000, category: "settlement" },
  { id: 3, description: "Two hearings postponed in May — potential AED 45,000 delay in billing", impact: -45000, category: "delay" },
  { id: 4, description: "Client Gulf Maritime Services considering retainer downgrade — AED 30,000/month risk", impact: -30000, category: "client" },
  { id: 5, description: "Unpaid consultation fees from Q1 — AED 72,000 across 4 clients", impact: -72000, category: "invoice" },
];

export default function RevenueForecastPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [showForecast, setShowForecast] = useState(true);

  const currentMonthRevenue = 1410000;
  const predictedNextMonth = 1550000;
  const q2Forecast = 4510000;
  const annualProjection = 17200000;

  const maxRevenue = Math.max(
    ...monthlyRevenue.map((m) => Math.max(m.actual ?? 0, m.predicted))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <TrendingUp className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Revenue Forecasting</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Predict monthly revenue and identify growth opportunities
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge className="bg-emerald-100 text-emerald-700 text-xs px-3 py-1 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" />
            Confidence: 87%
          </Badge>
          <Button variant="outline" className="gap-2" onClick={() => setShowForecast(!showForecast)}>
            <RefreshCw className="w-4 h-4" />
            Refresh Forecast
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-gray-500">Current Month Revenue</p>
              <DollarSign className="w-4 h-4 text-gray-400" />
            </div>
            <p className="text-2xl font-bold">AED {(currentMonthRevenue / 1000).toFixed(0)}K</p>
            <div className="flex items-center gap-1 mt-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs text-emerald-600 font-medium">+8.2% vs last month</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-gray-500">Predicted Next Month</p>
              <Sparkles className="w-4 h-4 text-gray-400" />
            </div>
            <p className="text-2xl font-bold">AED {(predictedNextMonth / 1000).toFixed(0)}K</p>
            <div className="flex items-center gap-1 mt-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs text-emerald-600 font-medium">+9.9% projected growth</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-gray-500">Q2 2026 Forecast</p>
              <Calendar className="w-4 h-4 text-gray-400" />
            </div>
            <p className="text-2xl font-bold">AED {(q2Forecast / 1000000).toFixed(1)}M</p>
            <div className="flex items-center gap-1 mt-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs text-emerald-600 font-medium">+12.4% vs Q1</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-gray-500">Annual Projection</p>
              <BarChart3 className="w-4 h-4 text-gray-400" />
            </div>
            <p className="text-2xl font-bold">AED {(annualProjection / 1000000).toFixed(1)}M</p>
            <div className="flex items-center gap-1 mt-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs text-emerald-600 font-medium">On track to exceed target</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-gray-500" />
            Monthly Revenue — Actual vs Predicted
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-4 h-64">
            {monthlyRevenue.map((item, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div className="flex gap-1 items-end w-full" style={{ height: "220px" }}>
                  {item.actual !== null && (
                    <div className="flex-1 flex flex-col justify-end">
                      <div className="text-[9px] text-gray-500 text-center mb-1">
                        {(item.actual / 1000).toFixed(0)}K
                      </div>
                      <div
                        className="bg-black rounded-t-sm w-full"
                        style={{
                          height: `${(item.actual / maxRevenue) * 190}px`,
                          transition: "height 0.6s ease-out",
                        }}
                      />
                    </div>
                  )}
                  <div className="flex-1 flex flex-col justify-end">
                    <div className="text-[9px] text-gray-400 text-center mb-1">
                      {(item.predicted / 1000).toFixed(0)}K
                    </div>
                    <div
                      className={`rounded-t-sm w-full ${
                        item.actual === null
                          ? "bg-gray-300 border-2 border-dashed border-gray-400"
                          : "bg-gray-200"
                      }`}
                      style={{
                        height: `${(item.predicted / maxRevenue) * 190}px`,
                        transition: "height 0.6s ease-out",
                      }}
                    />
                  </div>
                </div>
                <span className={`text-xs ${item.actual === null ? "text-gray-400 font-medium" : "text-gray-500"}`}>
                  {item.month.split(" ")[0]}
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center gap-6 mt-4 text-xs text-gray-500">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-2 bg-black rounded-sm" />
              Actual Revenue
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-2 bg-gray-200 rounded-sm" />
              Predicted Revenue
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-2 bg-gray-300 rounded-sm border border-dashed border-gray-400" />
              Forecast (No Actual Yet)
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-12 gap-6">
        {/* Revenue by Source */}
        <div className="col-span-5">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-gray-500" />
                Revenue by Source
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {revenueSources.map((src, i) => {
                const maxSrc = Math.max(...revenueSources.map((s) => Math.max(s.current, s.predicted)));
                const change = ((src.predicted - src.current) / src.current) * 100;
                return (
                  <div key={i} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded bg-gray-100 flex items-center justify-center text-gray-500">
                          {src.icon}
                        </div>
                        <span className="text-sm font-medium">{src.source}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">AED {(src.predicted / 1000).toFixed(0)}K</span>
                        {change > 0 ? (
                          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
                        ) : change < 0 ? (
                          <ArrowDownRight className="w-3.5 h-3.5 text-red-500" />
                        ) : null}
                      </div>
                    </div>
                    <div className="h-3 bg-gray-100 rounded-full overflow-hidden relative">
                      <div
                        className="h-full bg-gray-300 rounded-full absolute left-0 top-0"
                        style={{ width: `${(src.predicted / maxSrc) * 100}%`, transition: "width 0.8s ease-out" }}
                      />
                      <div
                        className="h-full bg-black rounded-full absolute left-0 top-0"
                        style={{ width: `${(src.current / maxSrc) * 100}%`, transition: "width 0.8s ease-out" }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-400">
                      <span>Current: AED {(src.current / 1000).toFixed(0)}K</span>
                      <span className={change > 0 ? "text-emerald-600" : change < 0 ? "text-red-600" : "text-gray-500"}>
                        {change > 0 ? "+" : ""}{change.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Top Cases by Expected Revenue */}
        <div className="col-span-7">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-gray-500" />
                Top 5 Cases by Expected Revenue
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {topCases.map((tc, i) => (
                  <div key={i} className="flex items-center justify-between px-4 py-3.5 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-sm font-bold text-gray-600">
                        {i + 1}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-900">{tc.client}</div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs font-mono text-gray-400">{tc.caseNumber}</span>
                          <Badge variant="outline" className="text-[10px]">{tc.type}</Badge>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold">AED {tc.expectedRevenue.toLocaleString()}</div>
                      <div className="text-xs text-gray-400">{tc.probability}% probability</div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Risk Factors */}
      <Card className="border-amber-200">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Revenue Risk Factors
            </CardTitle>
            <Badge className="bg-amber-100 text-amber-700 text-xs">
              Total Risk: AED {Math.abs(riskFactors.reduce((sum, r) => sum + r.impact, 0)).toLocaleString()}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {riskFactors.map((risk) => (
            <div
              key={risk.id}
              className="flex items-start gap-3 p-3 rounded-lg border border-amber-100 bg-amber-50/50 hover:bg-amber-50 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              </div>
              <div className="flex-1">
                <p className="text-sm text-gray-700">{risk.description}</p>
                <Badge variant="outline" className="text-[10px] mt-1.5 capitalize">{risk.category}</Badge>
              </div>
              <div className="text-right flex-shrink-0">
                <span className="text-sm font-bold text-red-600">
                  AED {Math.abs(risk.impact).toLocaleString()}
                </span>
                <div className="flex items-center gap-1 justify-end mt-0.5">
                  <ArrowDownRight className="w-3 h-3 text-red-500" />
                  <span className="text-xs text-red-500">at risk</span>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
