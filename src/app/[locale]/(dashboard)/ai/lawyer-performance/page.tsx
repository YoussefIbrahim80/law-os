"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Users,
  Award,
  TrendingUp,
  Clock,
  Star,
  DollarSign,
  BarChart3,
  Target,
  ChevronDown,
  Sparkles,
  CheckCircle,
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Trophy,
  Zap,
  Brain,
} from "lucide-react";

interface Lawyer {
  id: string;
  name: string;
  role: string;
  avatar: string;
}

interface LawyerMetrics {
  overallScore: number;
  winRate: number;
  avgResolutionDays: number;
  clientSatisfaction: number;
  billableUtilization: number;
  revenueGenerated: number;
  strengths: string[];
  improvements: string[];
  monthlyScores: { month: string; score: number }[];
}

interface TeamMetrics {
  overallScore: number;
  winRate: number;
  avgResolutionDays: number;
  clientSatisfaction: number;
  billableUtilization: number;
  revenueGenerated: number;
}

const lawyers: Lawyer[] = [
  { id: "1", name: "Advocate Rashid Al Mansoori", role: "Senior Partner — Litigation", avatar: "RM" },
  { id: "2", name: "Advocate Fatima Al Zaabi", role: "Partner — Commercial Law", avatar: "FZ" },
  { id: "3", name: "Advocate Omar Hassan", role: "Associate — Real Estate", avatar: "OH" },
  { id: "4", name: "Advocate Layla Khalid", role: "Associate — Labour Law", avatar: "LK" },
  { id: "5", name: "Advocate Saeed bin Ahmed", role: "Junior Associate — Corporate", avatar: "SA" },
];

const teamAverage: TeamMetrics = {
  overallScore: 74,
  winRate: 68,
  avgResolutionDays: 142,
  clientSatisfaction: 4.1,
  billableUtilization: 72,
  revenueGenerated: 285000,
};

const lawyerData: Record<string, LawyerMetrics> = {
  "1": {
    overallScore: 92,
    winRate: 84,
    avgResolutionDays: 98,
    clientSatisfaction: 4.8,
    billableUtilization: 91,
    revenueGenerated: 485000,
    strengths: [
      "Exceptional court presence — consistently persuasive in oral arguments before Abu Dhabi and Dubai courts",
      "Strong client relationship management — 96% client retention rate over 3 years",
      "Deep expertise in UAE Civil Code (Articles 282–298) for construction and contract disputes",
      "Efficient case preparation — averages 30% fewer billable hours than peers for similar complexity cases",
    ],
    improvements: [
      "Delegation skills — tends to handle junior tasks personally instead of mentoring associates",
      "Written submissions could benefit from more structured legal reasoning frameworks",
      "Consider increasing involvement in firm-wide knowledge sharing and training sessions",
    ],
    monthlyScores: [
      { month: "Dec", score: 88 },
      { month: "Jan", score: 90 },
      { month: "Feb", score: 89 },
      { month: "Mar", score: 91 },
      { month: "Apr", score: 93 },
      { month: "May", score: 92 },
    ],
  },
  "2": {
    overallScore: 86,
    winRate: 76,
    avgResolutionDays: 118,
    clientSatisfaction: 4.5,
    billableUtilization: 84,
    revenueGenerated: 392000,
    strengths: [
      "Expert negotiator — 62% of commercial cases settled favorably before trial",
      "Bilingual Arabic/English drafting — exceptional quality in both languages for DIFC and onshore matters",
      "Strong network within UAE Commercial Agencies Committee for regulatory matters",
    ],
    improvements: [
      "Time management — occasionally misses internal deadlines on lower-priority matters",
      "Could improve delegation to paralegal team for document review tasks",
      "Consider developing expertise in ADGM arbitration as a growth area",
    ],
    monthlyScores: [
      { month: "Dec", score: 82 },
      { month: "Jan", score: 84 },
      { month: "Feb", score: 85 },
      { month: "Mar", score: 83 },
      { month: "Apr", score: 87 },
      { month: "May", score: 86 },
    ],
  },
  "3": {
    overallScore: 71,
    winRate: 65,
    avgResolutionDays: 156,
    clientSatisfaction: 4.0,
    billableUtilization: 68,
    revenueGenerated: 245000,
    strengths: [
      "Strong technical knowledge of RERA regulations and Dubai Land Department procedures",
      "Good research skills — thorough case law analysis for property disputes",
      "Proactive client communication — regular status updates appreciated by clients",
    ],
    improvements: [
      "Court advocacy skills need development — consider attending litigation workshop",
      "Case resolution times are above team average — review case management approach",
      "Billable utilization below target — reduce time spent on non-billable administrative tasks",
      "Needs to improve efficiency in drafting legal memorandums",
    ],
    monthlyScores: [
      { month: "Dec", score: 68 },
      { month: "Jan", score: 70 },
      { month: "Feb", score: 69 },
      { month: "Mar", score: 72 },
      { month: "Apr", score: 73 },
      { month: "May", score: 71 },
    ],
  },
  "4": {
    overallScore: 79,
    winRate: 72,
    avgResolutionDays: 82,
    clientSatisfaction: 4.3,
    billableUtilization: 78,
    revenueGenerated: 312000,
    strengths: [
      "Fastest case resolution time in the firm — particularly efficient in MoHRE complaint procedures",
      "Strong understanding of UAE Federal Decree-Law No. 33 of 2021 (Labour Law) and its amendments",
      "Excellent client empathy — high satisfaction scores from individual employee clients",
    ],
    improvements: [
      "Needs to handle more complex multi-party employment disputes to build experience",
      "Written legal opinions could be more concise — average memo length is 40% above firm standard",
      "Consider cross-training in commercial litigation to broaden practice area coverage",
    ],
    monthlyScores: [
      { month: "Dec", score: 75 },
      { month: "Jan", score: 77 },
      { month: "Feb", score: 76 },
      { month: "Mar", score: 78 },
      { month: "Apr", score: 80 },
      { month: "May", score: 79 },
    ],
  },
  "5": {
    overallScore: 63,
    winRate: 58,
    avgResolutionDays: 178,
    clientSatisfaction: 3.7,
    billableUtilization: 62,
    revenueGenerated: 148000,
    strengths: [
      "Strong academic foundation — Dubai Judicial Institute top graduate, well-versed in corporate governance",
      "Enthusiastic learner — proactively seeks feedback and participates in firm training programs",
      "Good attention to detail in document review and due diligence tasks",
    ],
    improvements: [
      "Needs significant mentoring on courtroom procedures and judicial etiquette",
      "Client-facing communication skills need improvement — consider presentation skills training",
      "Should increase billable hours — currently well below the 75% utilization target",
      "Time management training recommended to improve case milestone tracking",
    ],
    monthlyScores: [
      { month: "Dec", score: 58 },
      { month: "Jan", score: 60 },
      { month: "Feb", score: 61 },
      { month: "Mar", score: 62 },
      { month: "Apr", score: 64 },
      { month: "May", score: 63 },
    ],
  },
};

function CircularGauge({
  value,
  size = 160,
  strokeWidth = 14,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  const color =
    value >= 80 ? "stroke-emerald-500" : value >= 65 ? "stroke-amber-500" : "stroke-red-500";

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f3f4f6"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          className={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 1s ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold">{value}</span>
        <span className="text-xs text-gray-500 uppercase tracking-wider mt-0.5">/100</span>
      </div>
    </div>
  );
}

function MetricComparison({
  label,
  value,
  teamAvg,
  unit,
  inverse,
}: {
  label: string;
  value: number;
  teamAvg: number;
  unit: string;
  inverse?: boolean;
}) {
  const diff = inverse ? teamAvg - value : value - teamAvg;
  const isGood = diff > 0;

  return (
    <div className="flex items-center justify-between py-2">
      <span className="text-sm text-gray-600">{label}</span>
      <div className="flex items-center gap-3">
        <span className="text-sm font-bold">
          {unit === "stars" ? value.toFixed(1) : value.toLocaleString()}{unit !== "stars" && unit !== "%" ? "" : ""}{unit === "%" ? "%" : unit === "days" ? " days" : unit === "AED" ? ` AED` : unit === "stars" ? " ★" : ""}
        </span>
        <div className={`flex items-center gap-1 text-xs ${isGood ? "text-emerald-600" : "text-red-500"}`}>
          {isGood ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          <span>vs team {unit === "stars" ? teamAvg.toFixed(1) : teamAvg.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}

export default function LawyerPerformancePage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [selectedLawyerId, setSelectedLawyerId] = useState("1");

  const selectedLawyer = lawyers.find((l) => l.id === selectedLawyerId)!;
  const metrics = lawyerData[selectedLawyerId];

  const leaderboard = lawyers
    .map((l) => ({ ...l, score: lawyerData[l.id].overallScore }))
    .sort((a, b) => b.score - a.score);

  const maxMonthlyScore = 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Lawyer Performance</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              AI-powered performance scorecards and insights for each lawyer
            </p>
          </div>
        </div>
      </div>

      {/* Lawyer Selector */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <label className="text-sm font-medium text-gray-600 flex-shrink-0">Select Lawyer:</label>
            <div className="relative flex-1 max-w-md">
              <select
                value={selectedLawyerId}
                onChange={(e) => setSelectedLawyerId(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring appearance-none"
              >
                {lawyers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} — {l.role}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Performance Dashboard */}
      <div className="grid grid-cols-12 gap-6">
        {/* Circular Gauge */}
        <div className="col-span-3">
          <Card className="h-full">
            <CardContent className="p-6 flex flex-col items-center justify-center h-full">
              <CircularGauge value={metrics.overallScore} />
              <div className="mt-3 text-center">
                <p className="text-sm font-semibold">{selectedLawyer.name}</p>
                <p className="text-xs text-gray-500">{selectedLawyer.role}</p>
                <Badge
                  className={`mt-2 text-xs ${
                    metrics.overallScore >= 80
                      ? "bg-emerald-100 text-emerald-700"
                      : metrics.overallScore >= 65
                      ? "bg-amber-100 text-amber-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {metrics.overallScore >= 80
                    ? "Top Performer"
                    : metrics.overallScore >= 65
                    ? "On Track"
                    : "Needs Support"}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Key Metrics */}
        <div className="col-span-5">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-gray-500" />
                Key Metrics
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {/* Win Rate */}
              <div className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-600">Win Rate</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-32 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-black rounded-full"
                      style={{ width: `${metrics.winRate}%`, transition: "width 0.8s ease-out" }}
                    />
                  </div>
                  <span className="text-sm font-bold w-10 text-right">{metrics.winRate}%</span>
                  <div className={`flex items-center gap-0.5 text-xs ${metrics.winRate > teamAverage.winRate ? "text-emerald-600" : "text-red-500"}`}>
                    {metrics.winRate > teamAverage.winRate ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  </div>
                </div>
              </div>

              {/* Avg Resolution Time */}
              <div className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-600">Avg Resolution Time</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold">{metrics.avgResolutionDays} days</span>
                  <div className={`flex items-center gap-0.5 text-xs ${metrics.avgResolutionDays < teamAverage.avgResolutionDays ? "text-emerald-600" : "text-red-500"}`}>
                    {metrics.avgResolutionDays < teamAverage.avgResolutionDays ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                    <span>vs {teamAverage.avgResolutionDays}</span>
                  </div>
                </div>
              </div>

              {/* Client Satisfaction */}
              <div className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-600">Client Satisfaction</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-4 h-4 ${
                          s <= Math.floor(metrics.clientSatisfaction)
                            ? "fill-amber-400 text-amber-400"
                            : s - 0.5 <= metrics.clientSatisfaction
                            ? "fill-amber-200 text-amber-400"
                            : "text-gray-200"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm font-bold">{metrics.clientSatisfaction.toFixed(1)}</span>
                </div>
              </div>

              {/* Billable Utilization */}
              <div className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-600">Billable Utilization</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-32 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${metrics.billableUtilization >= 75 ? "bg-emerald-500" : metrics.billableUtilization >= 65 ? "bg-amber-500" : "bg-red-500"}`}
                      style={{ width: `${metrics.billableUtilization}%`, transition: "width 0.8s ease-out" }}
                    />
                  </div>
                  <span className="text-sm font-bold w-10 text-right">{metrics.billableUtilization}%</span>
                </div>
              </div>

              {/* Revenue Generated */}
              <div className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-600">Revenue This Month</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold">AED {metrics.revenueGenerated.toLocaleString()}</span>
                  <div className={`flex items-center gap-0.5 text-xs ${metrics.revenueGenerated > teamAverage.revenueGenerated ? "text-emerald-600" : "text-red-500"}`}>
                    {metrics.revenueGenerated > teamAverage.revenueGenerated ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Monthly Trend */}
        <div className="col-span-4">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-gray-500" />
                Monthly Trend
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-3 h-40">
                {metrics.monthlyScores.map((item, i) => (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px] font-bold text-gray-500">{item.score}</span>
                    <div className="w-full flex flex-col justify-end" style={{ height: "110px" }}>
                      <div
                        className={`w-full rounded-t-sm ${
                          item.score >= 80
                            ? "bg-emerald-500"
                            : item.score >= 65
                            ? "bg-amber-500"
                            : "bg-red-400"
                        }`}
                        style={{
                          height: `${(item.score / maxMonthlyScore) * 110}px`,
                          transition: "height 0.6s ease-out",
                        }}
                      />
                    </div>
                    <span className="text-xs text-gray-500">{item.month}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 pt-3 border-t">
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>6-month trend</span>
                  {metrics.monthlyScores[5].score > metrics.monthlyScores[0].score ? (
                    <span className="text-emerald-600 flex items-center gap-1">
                      <ArrowUpRight className="w-3 h-3" />
                      +{metrics.monthlyScores[5].score - metrics.monthlyScores[0].score} pts
                    </span>
                  ) : (
                    <span className="text-red-500 flex items-center gap-1">
                      <ArrowDownRight className="w-3 h-3" />
                      {metrics.monthlyScores[5].score - metrics.monthlyScores[0].score} pts
                    </span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Strengths & Improvements */}
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-6">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-emerald-500" />
                Strengths (AI-Identified)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {metrics.strengths.map((s, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-emerald-50/50 border border-emerald-100">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0 text-xs font-bold">
                    {i + 1}
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed">{s}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
        <div className="col-span-6">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-amber-500" />
                Areas for Improvement (AI-Identified)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {metrics.improvements.map((s, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-amber-50/50 border border-amber-100">
                  <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0 text-xs font-bold">
                    {i + 1}
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed">{s}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Team Leaderboard */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Trophy className="w-5 h-5 text-gray-500" />
            Team Leaderboard
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50/50">
                  <th className="text-left font-medium text-gray-500 px-4 py-3 w-12">Rank</th>
                  <th className="text-left font-medium text-gray-500 px-4 py-3">Lawyer</th>
                  <th className="text-center font-medium text-gray-500 px-4 py-3">Score</th>
                  <th className="text-center font-medium text-gray-500 px-4 py-3">Win Rate</th>
                  <th className="text-center font-medium text-gray-500 px-4 py-3">Utilization</th>
                  <th className="text-right font-medium text-gray-500 px-4 py-3">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {leaderboard.map((l, i) => {
                  const data = lawyerData[l.id];
                  const isSelected = l.id === selectedLawyerId;
                  return (
                    <tr
                      key={l.id}
                      className={`transition-colors cursor-pointer ${
                        isSelected ? "bg-black/5" : "hover:bg-gray-50"
                      }`}
                      onClick={() => setSelectedLawyerId(l.id)}
                    >
                      <td className="px-4 py-3">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                          i === 0
                            ? "bg-amber-100 text-amber-700"
                            : i === 1
                            ? "bg-gray-200 text-gray-600"
                            : i === 2
                            ? "bg-orange-100 text-orange-700"
                            : "bg-gray-100 text-gray-500"
                        }`}>
                          {i + 1}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center text-xs font-bold">
                            {l.avatar}
                          </div>
                          <div>
                            <div className="font-medium text-gray-900">{l.name}</div>
                            <div className="text-xs text-gray-500">{l.role}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge
                          className={`text-xs ${
                            l.score >= 80
                              ? "bg-emerald-100 text-emerald-700"
                              : l.score >= 65
                              ? "bg-amber-100 text-amber-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {l.score}/100
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-center font-medium">{data.winRate}%</td>
                      <td className="px-4 py-3 text-center font-medium">{data.billableUtilization}%</td>
                      <td className="px-4 py-3 text-right font-medium">AED {data.revenueGenerated.toLocaleString()}</td>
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
