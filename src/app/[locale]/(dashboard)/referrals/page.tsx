"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Users, DollarSign, TrendingUp, Award } from "lucide-react";

const partners = [
  { id: "1", name: "محمد الشرقي", nameEn: "Mohammed Al Sharqi", firm: "Al Sharqi Consultancy", referred: 8, revenue: 680000, feePct: 5, feeOwed: 34000, status: "Active", last: "2026-05-15" },
  { id: "2", name: "ليلى المزروعي", nameEn: "Layla Al Mazrouei", firm: "Mazrouei Legal", referred: 6, revenue: 520000, feePct: 7, feeOwed: 22400, status: "Active", last: "2026-05-10" },
  { id: "3", name: "سعيد الحمادي", nameEn: "Saeed Al Hammadi", firm: "Hammadi & Partners", referred: 5, revenue: 450000, feePct: 5, feeOwed: 18000, status: "Active", last: "2026-04-28" },
  { id: "4", name: "هند الكعبي", nameEn: "Hind Al Kaabi", firm: "Emirates Bar Council", referred: 7, revenue: 380000, feePct: 3, feeOwed: 11400, status: "Active", last: "2026-04-20" },
  { id: "5", name: "عبدالرحمن النعيمي", nameEn: "Abdul Rahman Al Nuaimi", firm: "DIFC Business Forum", referred: 4, revenue: 290000, feePct: 5, feeOwed: 14500, status: "Active", last: "2026-04-15" },
  { id: "6", name: "أمينة السويدي", nameEn: "Amina Al Suwaidi", firm: "Abu Dhabi Chamber", referred: 3, revenue: 245000, feePct: 4, feeOwed: 9800, status: "Active", last: "2026-03-30" },
  { id: "7", name: "خالد الظاهري", nameEn: "Khalid Al Dhaheri", firm: "Al Dhaheri Accounting", referred: 4, revenue: 210000, feePct: 5, feeOwed: 10500, status: "Active", last: "2026-03-22" },
  { id: "8", name: "فاطمة البلوشي", nameEn: "Fatima Al Balushi", firm: "Gulf Banking Group", referred: 3, revenue: 180000, feePct: 6, feeOwed: 10800, status: "Active", last: "2026-03-10" },
  { id: "9", name: "عمر المهيري", nameEn: "Omar Al Muhairi", firm: "Real Estate Association", referred: 3, revenue: 125000, feePct: 5, feeOwed: 6250, status: "Active", last: "2026-02-28" },
  { id: "10", name: "نادية الفلاسي", nameEn: "Nadia Al Falasi", firm: "Falasi Insurance", referred: 2, revenue: 95000, feePct: 5, feeOwed: 4750, status: "Inactive", last: "2025-12-15" },
  { id: "11", name: "راشد الكندي", nameEn: "Rashid Al Kindi", firm: "Kindi Construction", referred: 2, revenue: 65000, feePct: 4, feeOwed: 2600, status: "Inactive", last: "2025-11-20" },
  { id: "12", name: "مريم الشامسي", nameEn: "Maryam Al Shamsi", firm: "Shamsi Medical Group", referred: 1, revenue: 42000, feePct: 5, feeOwed: 2100, status: "Active", last: "2026-05-01" },
];

const sources = [
  { source: "Referral Partners", pct: 45, revenue: 2400000 },
  { source: "Website", pct: 25, revenue: 1350000 },
  { source: "Social Media", pct: 15, revenue: 800000 },
  { source: "Walk-ins", pct: 10, revenue: 530000 },
  { source: "Court Introductions", pct: 5, revenue: 270000 },
];

export default function ReferralsPage() {
  const totalReferrals = partners.reduce((s, p) => s + p.referred, 0);
  const totalRevenue = partners.reduce((s, p) => s + p.revenue, 0);
  const totalFees = partners.reduce((s, p) => s + p.feeOwed, 0);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-serif">Referral Tracking</h1>
        <p className="text-gray-500 text-sm mt-1">Track referral partners, fees, and client sources</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><Users className="w-3.5 h-3.5" />Total Referrals</div><p className="text-xl font-semibold">{totalReferrals}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><Award className="w-3.5 h-3.5" />Active Partners</div><p className="text-xl font-semibold">{partners.filter(p => p.status === "Active").length}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><TrendingUp className="w-3.5 h-3.5" />Referral Revenue</div><p className="text-xl font-semibold">AED {(totalRevenue / 1000000).toFixed(1)}M</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><DollarSign className="w-3.5 h-3.5" />Fees Owed</div><p className="text-xl font-semibold text-amber-600">AED {totalFees.toLocaleString()}</p></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Referral Partners</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b text-left text-gray-500 text-xs"><th className="pb-2">Partner</th><th className="pb-2">Firm</th><th className="pb-2">Referred</th><th className="pb-2">Revenue</th><th className="pb-2">Fee %</th><th className="pb-2">Owed</th></tr></thead>
                <tbody>
                  {partners.map((p) => (
                    <tr key={p.id} className="border-b border-gray-50">
                      <td className="py-2"><span className="font-medium">{p.nameEn}</span><br /><span className="text-[11px] text-gray-400">{p.name}</span></td>
                      <td className="py-2 text-gray-500 text-xs">{p.firm}</td>
                      <td className="py-2">{p.referred}</td>
                      <td className="py-2">AED {(p.revenue / 1000).toFixed(0)}K</td>
                      <td className="py-2">{p.feePct}%</td>
                      <td className="py-2 font-medium">AED {p.feeOwed.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Client Sources</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {sources.map((s) => (
              <div key={s.source}>
                <div className="flex justify-between text-sm mb-1">
                  <span>{s.source}</span>
                  <span className="text-gray-500">{s.pct}%</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-black rounded-full" style={{ width: `${s.pct}%` }} />
                </div>
                <p className="text-[10px] text-gray-400 mt-0.5">AED {(s.revenue / 1000000).toFixed(1)}M</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
