"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DollarSign, TrendingUp, AlertTriangle, ArrowLeft, PieChart } from "lucide-react";

const matters = [
  { id: "1", case: "Al Rashid Group — Commercial Dispute", client: "مجموعة الرشيد", budgeted: 180000, actual: 145000, phases: { research: { b: 30000, a: 28000 }, drafting: { b: 50000, a: 42000 }, court: { b: 70000, a: 55000 }, settlement: { b: 30000, a: 20000 } } },
  { id: "2", case: "Emirates Trading — Labour Case", client: "الإمارات للتجارة", budgeted: 95000, actual: 112000, phases: { research: { b: 15000, a: 22000 }, drafting: { b: 25000, a: 30000 }, court: { b: 40000, a: 45000 }, settlement: { b: 15000, a: 15000 } } },
  { id: "3", case: "Noor Holdings — Real Estate", client: "نور القابضة", budgeted: 250000, actual: 198000, phases: { research: { b: 40000, a: 35000 }, drafting: { b: 80000, a: 60000 }, court: { b: 90000, a: 73000 }, settlement: { b: 40000, a: 30000 } } },
  { id: "4", case: "Gulf Marine — Maritime Claim", client: "الخليج البحرية", budgeted: 320000, actual: 305000, phases: { research: { b: 60000, a: 55000 }, drafting: { b: 80000, a: 78000 }, court: { b: 120000, a: 115000 }, settlement: { b: 60000, a: 57000 } } },
  { id: "5", case: "Al Fahim — IP Infringement", client: "الفهيم", budgeted: 150000, actual: 168000, phases: { research: { b: 30000, a: 40000 }, drafting: { b: 40000, a: 48000 }, court: { b: 50000, a: 52000 }, settlement: { b: 30000, a: 28000 } } },
  { id: "6", case: "Horizon Development — Construction", client: "هورايزن للتطوير", budgeted: 200000, actual: 172000, phases: { research: { b: 35000, a: 30000 }, drafting: { b: 55000, a: 48000 }, court: { b: 75000, a: 64000 }, settlement: { b: 35000, a: 30000 } } },
  { id: "7", case: "Khalid Properties — Tenancy", client: "خالد العقارية", budgeted: 60000, actual: 58000, phases: { research: { b: 10000, a: 9000 }, drafting: { b: 15000, a: 15000 }, court: { b: 25000, a: 24000 }, settlement: { b: 10000, a: 10000 } } },
  { id: "8", case: "Sarah Consulting — Contract", client: "سارة للاستشارات", budgeted: 120000, actual: 135000, phases: { research: { b: 20000, a: 25000 }, drafting: { b: 35000, a: 40000 }, court: { b: 45000, a: 50000 }, settlement: { b: 20000, a: 20000 } } },
  { id: "9", case: "Masdar Legal — Energy", client: "مصدر القانونية", budgeted: 400000, actual: 350000, phases: { research: { b: 80000, a: 70000 }, drafting: { b: 100000, a: 85000 }, court: { b: 150000, a: 130000 }, settlement: { b: 70000, a: 65000 } } },
  { id: "10", case: "Dubai Textile — Import Dispute", client: "دبي للنسيج", budgeted: 85000, actual: 82000, phases: { research: { b: 15000, a: 14000 }, drafting: { b: 20000, a: 20000 }, court: { b: 35000, a: 33000 }, settlement: { b: 15000, a: 15000 } } },
];

export default function MatterBudgetPage() {
  const [selected, setSelected] = useState<string | null>(null);

  const getVariance = (b: number, a: number) => (((a - b) / b) * 100).toFixed(1);
  const getStatus = (b: number, a: number) => {
    const v = ((a - b) / b) * 100;
    if (v > 5) return { label: "Over Budget", color: "text-red-600 bg-red-50" };
    if (v < -5) return { label: "Under Budget", color: "text-green-600 bg-green-50" };
    return { label: "On Budget", color: "text-gray-600 bg-gray-100" };
  };

  const totalRevenue = 1250000;
  const totalCosts = matters.reduce((s, m) => s + m.actual, 0);
  const profitMargin = (((totalRevenue - totalCosts) / totalRevenue) * 100).toFixed(0);

  const selectedMatter = matters.find((m) => m.id === selected);

  if (selectedMatter) {
    const phases = Object.entries(selectedMatter.phases);
    return (
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <button onClick={() => setSelected(null)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-black">
          <ArrowLeft className="w-4 h-4" /> Back to Budget Overview
        </button>
        <h1 className="text-2xl font-serif">{selectedMatter.case}</h1>
        <p className="text-gray-500">{selectedMatter.client}</p>

        <div className="grid grid-cols-3 gap-4">
          <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Budgeted</p><p className="text-xl font-semibold">AED {selectedMatter.budgeted.toLocaleString()}</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Actual</p><p className="text-xl font-semibold">AED {selectedMatter.actual.toLocaleString()}</p></CardContent></Card>
          <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Profitability</p><p className="text-xl font-semibold">{(((selectedMatter.budgeted - selectedMatter.actual) / selectedMatter.budgeted) * 100 + 50).toFixed(0)}%</p></CardContent></Card>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-base">Budget by Phase</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-4">
              {phases.map(([phase, vals]) => (
                <div key={phase}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="capitalize font-medium">{phase}</span>
                    <span className="text-gray-500">AED {vals.a.toLocaleString()} / {vals.b.toLocaleString()}</span>
                  </div>
                  <div className="flex gap-2 h-6">
                    <div className="bg-gray-200 rounded-sm flex-1 relative overflow-hidden">
                      <div className="absolute inset-y-0 left-0 bg-black/80 rounded-sm" style={{ width: `${(vals.a / vals.b) * 100}%` }} />
                    </div>
                    <span className={`text-xs w-14 text-end ${vals.a > vals.b ? "text-red-500" : "text-green-500"}`}>
                      {vals.a > vals.b ? "+" : ""}{(((vals.a - vals.b) / vals.b) * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-serif">Matter Budgeting & Profitability</h1>
        <p className="text-gray-500 text-sm mt-1">Track actual vs. budgeted costs per case</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-gray-500 text-xs mb-1"><DollarSign className="w-3.5 h-3.5" />Total Revenue</div><p className="text-xl font-semibold">AED 1,250,000</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-gray-500 text-xs mb-1"><TrendingUp className="w-3.5 h-3.5" />Total Costs</div><p className="text-xl font-semibold">AED {totalCosts.toLocaleString()}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-gray-500 text-xs mb-1"><PieChart className="w-3.5 h-3.5" />Profit Margin</div><p className="text-xl font-semibold">{profitMargin}%</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-gray-500 text-xs mb-1"><AlertTriangle className="w-3.5 h-3.5" />Over Budget</div><p className="text-xl font-semibold text-red-600">{matters.filter(m => m.actual > m.budgeted * 1.05).length}</p></CardContent></Card>
      </div>

      <Card>
        <CardContent className="pt-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-gray-500"><th className="pb-2 font-medium">Case</th><th className="pb-2 font-medium">Client</th><th className="pb-2 font-medium">Budgeted</th><th className="pb-2 font-medium">Actual</th><th className="pb-2 font-medium">Variance</th><th className="pb-2 font-medium">Status</th></tr></thead>
              <tbody>
                {matters.map((m) => {
                  const s = getStatus(m.budgeted, m.actual);
                  return (
                    <tr key={m.id} className="border-b border-gray-50 hover:bg-gray-50 cursor-pointer" onClick={() => setSelected(m.id)}>
                      <td className="py-2.5 font-medium">{m.case.split(" — ")[0]}</td>
                      <td className="py-2.5 text-gray-500">{m.client}</td>
                      <td className="py-2.5">AED {m.budgeted.toLocaleString()}</td>
                      <td className="py-2.5">AED {m.actual.toLocaleString()}</td>
                      <td className={`py-2.5 ${m.actual > m.budgeted ? "text-red-500" : "text-green-500"}`}>{m.actual > m.budgeted ? "+" : ""}{getVariance(m.budgeted, m.actual)}%</td>
                      <td className="py-2.5"><Badge className={`${s.color} text-[10px]`}>{s.label}</Badge></td>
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
