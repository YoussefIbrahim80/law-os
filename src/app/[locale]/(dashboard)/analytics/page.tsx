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
  DollarSign,
  TrendingUp,
  Percent,
  Clock,
  Download,
  BarChart3,
  Users,
  Briefcase,
  Target,
  CreditCard,
  Filter,
} from "lucide-react";

const revenueData = [
  { month: "Dec", value: 980000 },
  { month: "Jan", value: 1100000 },
  { month: "Feb", value: 1050000 },
  { month: "Mar", value: 1200000 },
  { month: "Apr", value: 1150000 },
  { month: "May", value: 1250000 },
];

const leaderboard = [
  { name: "أحمد المنصوري", nameEn: "Ahmed Al Mansouri", hours: 168, target: 180 },
  { name: "فاطمة الهاشمي", nameEn: "Fatima Al Hashimi", hours: 155, target: 180 },
  { name: "عمر السويدي", nameEn: "Omar Al Suwaidi", hours: 142, target: 180 },
  { name: "ليلى الكعبي", nameEn: "Layla Al Kaabi", hours: 131, target: 180 },
  { name: "خالد الزعابي", nameEn: "Khalid Al Zaabi", hours: 118, target: 180 },
];

const practiceAreas = [
  { name: "Corporate", percent: 35, color: "bg-black" },
  { name: "Litigation", percent: 28, color: "bg-gray-600" },
  { name: "Real Estate", percent: 22, color: "bg-gray-400" },
  { name: "Family", percent: 15, color: "bg-gray-300" },
];

const monthlyTrends = [
  { month: "Dec", realization: 84, collection: 90 },
  { month: "Jan", realization: 86, collection: 91 },
  { month: "Feb", realization: 85, collection: 89 },
  { month: "Mar", realization: 88, collection: 94 },
  { month: "Apr", realization: 86, collection: 92 },
  { month: "May", realization: 87, collection: 93 },
];

const caseFlow = [
  { month: "Dec", opened: 12, closed: 9 },
  { month: "Jan", opened: 15, closed: 11 },
  { month: "Feb", opened: 10, closed: 13 },
  { month: "Mar", opened: 18, closed: 14 },
  { month: "Apr", opened: 14, closed: 16 },
  { month: "May", opened: 16, closed: 12 },
];

const receivablesAging = [
  { range: "0–30 days", amount: 320000, color: "bg-emerald-500" },
  { range: "31–60 days", amount: 250000, color: "bg-amber-500" },
  { range: "61–90 days", amount: 130000, color: "bg-orange-500" },
  { range: "90+ days", amount: 80000, color: "bg-red-500" },
];

export default function AnalyticsPage() {
  const [dateRange, setDateRange] = useState("this-month");
  const [practiceFilter, setPracticeFilter] = useState("all");
  const [lawyerFilter, setLawyerFilter] = useState("all");
  const [exported, setExported] = useState(false);

  const maxRevenue = Math.max(...revenueData.map((d) => d.value));
  const maxReceivable = Math.max(...receivablesAging.map((d) => d.amount));

  const handleExport = () => {
    setExported(true);
    setTimeout(() => setExported(false), 2000);
  };

  const stats = [
    { label: "Revenue (MTD)", value: "AED 1,250,000", icon: DollarSign, change: "+8.7%" },
    { label: "Realization Rate", value: "87%", icon: Target, change: "+1.2%" },
    { label: "Utilization Rate", value: "72%", icon: Clock, change: "+3.5%" },
    { label: "Collection Rate", value: "93%", icon: CreditCard, change: "+1.1%" },
    { label: "WIP", value: "AED 450,000", icon: Briefcase, change: "-12%" },
    { label: "Outstanding AR", value: "AED 780,000", icon: TrendingUp, change: "-5.2%" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-md flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Firm Analytics</h1>
            <p className="text-sm text-gray-500">KPI dashboards for firm leadership</p>
          </div>
        </div>
        <Button onClick={handleExport} className="gap-2 bg-black hover:bg-gray-800 text-white">
          <Download className="w-4 h-4" />
          {exported ? "Exported!" : "Export to PDF"}
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3 flex-wrap">
            <Filter className="w-4 h-4 text-gray-400" />
            <Select value={dateRange} onValueChange={(v) => setDateRange(v ?? "this-month")}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Date range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="this-month">This Month</SelectItem>
                <SelectItem value="last-month">Last Month</SelectItem>
                <SelectItem value="this-quarter">This Quarter</SelectItem>
                <SelectItem value="ytd">Year to Date</SelectItem>
                <SelectItem value="last-6">Last 6 Months</SelectItem>
              </SelectContent>
            </Select>
            <Select value={practiceFilter} onValueChange={(v) => setPracticeFilter(v ?? "all")}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Practice area" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Practice Areas</SelectItem>
                <SelectItem value="corporate">Corporate</SelectItem>
                <SelectItem value="litigation">Litigation</SelectItem>
                <SelectItem value="real-estate">Real Estate</SelectItem>
                <SelectItem value="family">Family</SelectItem>
              </SelectContent>
            </Select>
            <Select value={lawyerFilter} onValueChange={(v) => setLawyerFilter(v ?? "all")}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Lawyer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Lawyers</SelectItem>
                <SelectItem value="ahmed">Ahmed Al Mansouri</SelectItem>
                <SelectItem value="fatima">Fatima Al Hashimi</SelectItem>
                <SelectItem value="omar">Omar Al Suwaidi</SelectItem>
                <SelectItem value="layla">Layla Al Kaabi</SelectItem>
                <SelectItem value="khalid">Khalid Al Zaabi</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="bg-gray-100 p-1.5 rounded-md">
                  <stat.icon className="w-3.5 h-3.5 text-gray-900" />
                </div>
                <span className={`text-[10px] ${stat.change.startsWith("+") ? "text-emerald-600" : "text-red-500"}`}>
                  {stat.change}
                </span>
              </div>
              <p className="text-lg font-semibold tabular-nums">{stat.value}</p>
              <p className="text-[11px] text-gray-500 mt-0.5">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Revenue Chart */}
        <div className="col-span-12 lg:col-span-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-gray-500" />
                Revenue — Last 6 Months
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-3 h-48">
                {revenueData.map((d) => {
                  const height = maxRevenue > 0 ? (d.value / maxRevenue) * 100 : 0;
                  return (
                    <div key={d.month} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-[10px] text-gray-400 tabular-nums">
                        {d.value >= 1000000
                          ? `${(d.value / 1000000).toFixed(1)}M`
                          : `${(d.value / 1000).toFixed(0)}k`}
                      </span>
                      <div className="w-full flex items-end justify-center" style={{ height: "160px" }}>
                        <div
                          className="w-full max-w-12 bg-black rounded-t transition-all"
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span className="text-xs text-gray-500">{d.month}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Practice Area Breakdown */}
        <div className="col-span-12 lg:col-span-4">
          <Card className="h-full">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-gray-500" />
                Practice Area Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {practiceAreas.map((area) => (
                <div key={area.name}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-medium">{area.name}</span>
                    <span className="text-sm tabular-nums text-gray-600">{area.percent}%</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-md overflow-hidden">
                    <div
                      className={`h-full ${area.color} rounded-md transition-all`}
                      style={{ width: `${area.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Leaderboard */}
        <div className="col-span-12 lg:col-span-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Users className="w-4 h-4 text-gray-500" />
                Top 5 Lawyers — Billed Hours (May)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {leaderboard.map((lawyer, i) => {
                  const pct = Math.round((lawyer.hours / lawyer.target) * 100);
                  return (
                    <div key={lawyer.nameEn} className="flex items-center gap-3">
                      <span className="w-5 text-sm font-bold text-gray-400 tabular-nums">{i + 1}</span>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <div>
                            <span className="text-sm font-medium">{lawyer.nameEn}</span>
                            <span className="text-xs text-gray-400 ml-2">{lawyer.name}</span>
                          </div>
                          <span className="text-sm tabular-nums font-medium">{lawyer.hours}h <span className="text-gray-400 font-normal">/ {lawyer.target}h</span></span>
                        </div>
                        <div className="h-2 bg-gray-100 rounded-md overflow-hidden">
                          <div
                            className="h-full bg-black rounded-md transition-all"
                            style={{ width: `${Math.min(pct, 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Aging of Receivables */}
        <div className="col-span-12 lg:col-span-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-gray-500" />
                Aging of Receivables
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {receivablesAging.map((item) => {
                  const pct = maxReceivable > 0 ? (item.amount / maxReceivable) * 100 : 0;
                  return (
                    <div key={item.range}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm">{item.range}</span>
                        <span className="text-sm font-medium tabular-nums">AED {(item.amount / 1000).toFixed(0)}K</span>
                      </div>
                      <div className="h-3 bg-gray-100 rounded-md overflow-hidden">
                        <div
                          className={`h-full ${item.color} rounded-md transition-all`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="pt-2 border-t flex items-center justify-between">
                  <span className="text-sm font-semibold">Total Outstanding</span>
                  <span className="text-sm font-bold tabular-nums">AED 780,000</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Monthly Trends Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Percent className="w-4 h-4 text-gray-500" />
            Monthly Trends — Realization vs Collection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Metric</th>
                  {monthlyTrends.map((m) => (
                    <th key={m.month} className="text-center py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{m.month}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="py-3 px-3 font-medium">Realization Rate</td>
                  {monthlyTrends.map((m) => (
                    <td key={m.month} className="py-3 px-3 text-center tabular-nums">{m.realization}%</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-medium">Collection Rate</td>
                  {monthlyTrends.map((m) => (
                    <td key={m.month} className="py-3 px-3 text-center tabular-nums">{m.collection}%</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* New vs Closed Cases */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-gray-500" />
            New vs Closed Cases — Last 6 Months
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Month</th>
                  {caseFlow.map((m) => (
                    <th key={m.month} className="text-center py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{m.month}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="py-3 px-3 font-medium">New Cases</td>
                  {caseFlow.map((m) => (
                    <td key={m.month} className="py-3 px-3 text-center tabular-nums">
                      <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">{m.opened}</Badge>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-3 font-medium">Closed Cases</td>
                  {caseFlow.map((m) => (
                    <td key={m.month} className="py-3 px-3 text-center tabular-nums">
                      <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">{m.closed}</Badge>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
