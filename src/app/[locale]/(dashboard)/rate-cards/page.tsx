"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Edit2, Check } from "lucide-react";

const standardRates = [
  { role: "Managing Partner", rate: 3000 },
  { role: "Partner", rate: 2500 },
  { role: "Senior Associate", rate: 1500 },
  { role: "Associate", rate: 800 },
  { role: "Paralegal", rate: 400 },
  { role: "Trainee", rate: 250 },
];

const lawyerRates = [
  { name: "Ahmed Al Mansouri", nameAr: "أحمد المنصوري", role: "Managing Partner", standard: 3000, discount: 2800, specialty: "Corporate M&A" },
  { name: "Sarah Khalil", nameAr: "سارة خليل", role: "Partner", standard: 2500, discount: 2300, specialty: "Litigation" },
  { name: "Omar Rashid", nameAr: "عمر راشد", role: "Partner", standard: 2500, discount: 2200, specialty: "Real Estate" },
  { name: "Fatima Al Hashimi", nameAr: "فاطمة الهاشمي", role: "Partner", standard: 2500, discount: 2400, specialty: "Family Law" },
  { name: "Khalid Bin Saeed", nameAr: "خالد بن سعيد", role: "Senior Associate", standard: 1500, discount: 1400, specialty: "Corporate" },
  { name: "Layla Abbas", nameAr: "ليلى عباس", role: "Senior Associate", standard: 1500, discount: 1350, specialty: "Litigation" },
  { name: "Youssef Waheed", nameAr: "يوسف وحيد", role: "Associate", standard: 800, discount: 750, specialty: "Corporate" },
  { name: "Nadia Sultan", nameAr: "نادية سلطان", role: "Associate", standard: 800, discount: 700, specialty: "Real Estate" },
  { name: "Rashid Al Ketbi", nameAr: "راشد الكتبي", role: "Associate", standard: 800, discount: 800, specialty: "Litigation" },
  { name: "Maryam Jaber", nameAr: "مريم جابر", role: "Associate", standard: 800, discount: 750, specialty: "Family" },
];

const clientAgreements = [
  { client: "مجموعة الرشيد", clientEn: "Al Rashid Group", type: "Capped Fee", rate: "AED 250,000 cap", discount: 10, start: "2026-01-01", end: "2026-12-31", status: "Active" },
  { client: "الإمارات للتجارة", clientEn: "Emirates Trading", type: "Hourly", rate: "Standard rates", discount: 5, start: "2026-03-01", end: "2027-02-28", status: "Active" },
  { client: "نور القابضة", clientEn: "Noor Holdings", type: "Monthly Retainer", rate: "AED 45,000/month", discount: 0, start: "2025-06-01", end: "2026-05-31", status: "Active" },
  { client: "الخليج البحرية", clientEn: "Gulf Marine", type: "Contingency", rate: "15% of recovery", discount: 0, start: "2026-02-15", end: "-", status: "Active" },
  { client: "الفهيم", clientEn: "Al Fahim IP", type: "Hourly", rate: "Standard rates", discount: 15, start: "2026-01-01", end: "2026-12-31", status: "Active" },
  { client: "هورايزن للتطوير", clientEn: "Horizon Dev", type: "Blended Rate", rate: "AED 1,800/hr blended", discount: 0, start: "2025-09-01", end: "2026-08-31", status: "Active" },
  { client: "خالد العقارية", clientEn: "Khalid Properties", type: "Fixed Fee", rate: "AED 30,000 per matter", discount: 0, start: "2026-04-01", end: "2027-03-31", status: "Active" },
  { client: "سارة للاستشارات", clientEn: "Sarah Consulting", type: "Hourly", rate: "Standard rates", discount: 8, start: "2025-01-01", end: "2025-12-31", status: "Expired" },
];

const typeColors: Record<string, string> = {
  Hourly: "bg-blue-50 text-blue-600",
  "Fixed Fee": "bg-green-50 text-green-600",
  "Capped Fee": "bg-purple-50 text-purple-600",
  "Monthly Retainer": "bg-amber-50 text-amber-600",
  Contingency: "bg-red-50 text-red-600",
  "Blended Rate": "bg-gray-100 text-gray-600",
};

export default function RateCardsPage() {
  const [editing, setEditing] = useState(false);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-serif">Rate Cards & Fee Agreements</h1>
        <p className="text-gray-500 text-sm mt-1">Manage hourly rates and client fee structures</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Avg Effective Rate</p><p className="text-xl font-semibold">AED 1,450/hr</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Active Agreements</p><p className="text-xl font-semibold">{clientAgreements.filter(a => a.status === "Active").length}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Discount Volume</p><p className="text-xl font-semibold">AED 82K</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Most Common</p><p className="text-xl font-semibold">Hourly</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Standard Firm Rates</CardTitle>
            <Button size="sm" variant="outline" onClick={() => setEditing(!editing)} className="h-7 text-xs">
              {editing ? <><Check className="w-3 h-3 me-1" />Save</> : <><Edit2 className="w-3 h-3 me-1" />Edit</>}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-gray-500 text-xs"><th className="pb-2">Role</th><th className="pb-2 text-end">Rate (AED/hr)</th></tr></thead>
            <tbody>
              {standardRates.map((r) => (
                <tr key={r.role} className="border-b border-gray-50">
                  <td className="py-2.5">{r.role}</td>
                  <td className="py-2.5 text-end font-medium">AED {r.rate.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[10px] text-gray-400 mt-2">Effective from January 1, 2026 · Last updated May 1, 2026</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Lawyer Rate Cards</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-gray-500 text-xs"><th className="pb-2">Lawyer</th><th className="pb-2">Role</th><th className="pb-2">Specialty</th><th className="pb-2 text-end">Standard</th><th className="pb-2 text-end">Discounted</th></tr></thead>
            <tbody>
              {lawyerRates.map((l) => (
                <tr key={l.name} className="border-b border-gray-50">
                  <td className="py-2"><span className="font-medium">{l.name}</span><br /><span className="text-[10px] text-gray-400">{l.nameAr}</span></td>
                  <td className="py-2 text-gray-500 text-xs">{l.role}</td>
                  <td className="py-2 text-gray-500 text-xs">{l.specialty}</td>
                  <td className="py-2 text-end">AED {l.standard}</td>
                  <td className="py-2 text-end">{l.discount < l.standard ? <span className="text-green-600">AED {l.discount}</span> : <span className="text-gray-400">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Client Fee Agreements</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-gray-500 text-xs"><th className="pb-2">Client</th><th className="pb-2">Type</th><th className="pb-2">Rate/Terms</th><th className="pb-2">Discount</th><th className="pb-2">Period</th><th className="pb-2">Status</th></tr></thead>
            <tbody>
              {clientAgreements.map((a, i) => (
                <tr key={i} className="border-b border-gray-50">
                  <td className="py-2"><span className="font-medium">{a.clientEn}</span><br /><span className="text-[10px] text-gray-400">{a.client}</span></td>
                  <td className="py-2"><Badge className={`${typeColors[a.type] || "bg-gray-100 text-gray-600"} text-[10px]`}>{a.type}</Badge></td>
                  <td className="py-2 text-xs text-gray-600">{a.rate}</td>
                  <td className="py-2">{a.discount > 0 ? <span className="text-green-600">{a.discount}%</span> : "—"}</td>
                  <td className="py-2 text-xs text-gray-500">{a.start} → {a.end}</td>
                  <td className="py-2"><Badge className={`text-[10px] ${a.status === "Active" ? "bg-green-50 text-green-600" : "bg-gray-100 text-gray-500"}`}>{a.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
