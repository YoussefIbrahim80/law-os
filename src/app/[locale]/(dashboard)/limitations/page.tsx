"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, AlertTriangle, CheckCircle, Calendar } from "lucide-react";

const limitations = [
  { id: "1", case: "C-2026-0847", client: "مجموعة الرشيد", type: "Appeal Deadline", caseType: "Commercial", start: "2026-04-15", period: 30, status: "Active" },
  { id: "2", case: "C-2026-0843", client: "الإمارات للتجارة", type: "Filing Deadline", caseType: "Labour", start: "2026-03-01", period: 365, status: "Active" },
  { id: "3", case: "C-2026-0839", client: "نور القابضة", type: "Claim Filing", caseType: "Real Estate", start: "2025-08-10", period: 1095, status: "Active" },
  { id: "4", case: "C-2026-0835", client: "الخليج البحرية", type: "Response Deadline", caseType: "Maritime", start: "2026-05-10", period: 15, status: "Active" },
  { id: "5", case: "C-2026-0831", client: "الفهيم", type: "Insurance Claim", caseType: "Insurance", start: "2024-06-01", period: 1095, status: "Active" },
  { id: "6", case: "C-2026-0828", client: "هورايزن", type: "Bounced Cheque", caseType: "Criminal", start: "2026-02-15", period: 180, status: "Active" },
  { id: "7", case: "C-2026-0824", client: "خالد العقارية", type: "Tort Claim", caseType: "Civil", start: "2024-09-01", period: 1095, status: "Active" },
  { id: "8", case: "C-2026-0820", client: "سارة للاستشارات", type: "Contract Claim", caseType: "Commercial", start: "2017-01-15", period: 3650, status: "Active" },
  { id: "9", case: "C-2025-0790", client: "أحمد المنصوري", type: "Appeal Deadline", caseType: "Family", start: "2026-05-18", period: 30, status: "Active" },
  { id: "10", case: "C-2025-0785", client: "فاطمة الهاشمي", type: "Filing Deadline", caseType: "Labour", start: "2025-02-01", period: 365, status: "Expired" },
  { id: "11", case: "C-2025-0780", client: "محمد القاسمي", type: "Claim Filing", caseType: "Commercial", start: "2023-05-01", period: 1095, status: "Filed" },
  { id: "12", case: "C-2025-0775", client: "ريم الشامسي", type: "Response", caseType: "Civil", start: "2026-04-01", period: 30, status: "Filed" },
];

const lawReferences = [
  { type: "Commercial Claims", period: "10 years", law: "Civil Code Art. 473" },
  { type: "Labour Claims", period: "1 year from end of contract", law: "Labour Law Art. 6" },
  { type: "Insurance Claims", period: "3 years", law: "Commercial Code Art. 1034" },
  { type: "Tort Claims", period: "3 years from knowledge", law: "Civil Code Art. 298" },
  { type: "Bounced Cheque (Criminal)", period: "6 months", law: "Penal Code Art. 401" },
  { type: "Appeal (First Instance)", period: "30 days from judgment", law: "Civil Procedure Art. 159" },
  { type: "Cassation Appeal", period: "60 days from notification", law: "Civil Procedure Art. 176" },
  { type: "Maritime Claims", period: "2 years", law: "Maritime Law Art. 344" },
  { type: "Construction Defects", period: "10 years", law: "Civil Code Art. 880" },
  { type: "Lease Disputes (RERA)", period: "30 days from notice", law: "RERA Regulation 2008" },
];

export default function LimitationsPage() {
  const today = new Date("2026-05-22");

  const getDaysRemaining = (start: string, period: number) => {
    const expiry = new Date(start);
    expiry.setDate(expiry.getDate() + period);
    const diff = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const getElapsedPct = (start: string, period: number) => {
    const startDate = new Date(start);
    const elapsed = (today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    return Math.min(100, Math.max(0, (elapsed / period) * 100));
  };

  const sorted = [...limitations].sort((a, b) => {
    if (a.status !== "Active") return 1;
    if (b.status !== "Active") return -1;
    return getDaysRemaining(a.start, a.period) - getDaysRemaining(b.start, b.period);
  });

  const active = sorted.filter(l => l.status === "Active");
  const expiringSoon = active.filter(l => getDaysRemaining(l.start, l.period) < 90);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-serif">Statute of Limitations Tracker</h1>
        <p className="text-gray-500 text-sm mt-1">Critical case deadlines with countdown timers</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><Clock className="w-3.5 h-3.5" />Active Trackers</div><p className="text-xl font-semibold">{active.length}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><AlertTriangle className="w-3.5 h-3.5" />Expiring &lt;90 days</div><p className="text-xl font-semibold text-amber-600">{expiringSoon.length}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><CheckCircle className="w-3.5 h-3.5" />Filed in Time</div><p className="text-xl font-semibold text-green-600">98%</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><Calendar className="w-3.5 h-3.5" />Expired</div><p className="text-xl font-semibold text-red-600">{limitations.filter(l => l.status === "Expired").length}</p></CardContent></Card>
      </div>

      {expiringSoon.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-md p-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600" />
          <span className="text-sm text-amber-800">{expiringSoon.length} matters reaching limitation within 90 days — immediate attention required</span>
        </div>
      )}

      <Card>
        <CardContent className="pt-4 space-y-3">
          {sorted.map((l) => {
            const days = getDaysRemaining(l.start, l.period);
            const pct = getElapsedPct(l.start, l.period);
            const urgency = l.status !== "Active" ? "gray" : days < 30 ? "red" : days < 90 ? "amber" : "green";
            const colors = { red: "bg-red-500", amber: "bg-amber-500", green: "bg-green-500", gray: "bg-gray-300" };
            return (
              <div key={l.id} className="border border-gray-100 rounded-md p-3">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="text-sm font-medium">{l.case}</span>
                    <span className="text-gray-400 mx-2">·</span>
                    <span className="text-sm text-gray-500">{l.client}</span>
                  </div>
                  <Badge className={`text-[10px] ${l.status === "Active" ? (urgency === "red" ? "bg-red-50 text-red-600" : urgency === "amber" ? "bg-amber-50 text-amber-600" : "bg-green-50 text-green-600") : l.status === "Filed" ? "bg-blue-50 text-blue-600" : "bg-gray-100 text-gray-500"}`}>
                    {l.status === "Active" ? `${days} days` : l.status}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs text-gray-500 mb-1.5">
                  <span>{l.type} — {l.caseType}</span>
                  <span>{l.period} day period</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className={`h-full ${colors[urgency]} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">UAE Limitation Periods Reference</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {lawReferences.map((ref) => (
              <div key={ref.type} className="flex items-center justify-between border border-gray-50 rounded-md p-2.5">
                <div>
                  <p className="text-sm font-medium">{ref.type}</p>
                  <p className="text-xs text-gray-400">{ref.law}</p>
                </div>
                <Badge className="bg-gray-100 text-gray-600 text-[10px]">{ref.period}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
