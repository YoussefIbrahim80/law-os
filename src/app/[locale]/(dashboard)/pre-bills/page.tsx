"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileText, CheckCircle, XCircle, Clock, ArrowLeft, MessageSquare } from "lucide-react";

const preBills = [
  { id: "PB-081", client: "مجموعة الرشيد", clientEn: "Al Rashid Group", amount: 85000, preparer: "Khalid Bin Saeed", reviewers: ["Sarah Khalil"], status: "Under Review", submitted: "May 20", days: 2, items: [{ desc: "Legal analysis — 6 hrs @ AED 1,500", amount: 9000 }, { desc: "Court preparation — 4 hrs @ AED 2,500", amount: 10000 }, { desc: "Hearing attendance — 3 hrs @ AED 2,500", amount: 7500 }, { desc: "Document drafting — 8 hrs @ AED 800", amount: 6400 }] },
  { id: "PB-080", client: "الإمارات للتجارة", clientEn: "Emirates Trading", amount: 42000, preparer: "Rashid Al Ketbi", reviewers: ["Sarah Khalil", "Ahmed Al Mansouri"], status: "Under Review", submitted: "May 19", days: 3, items: [{ desc: "Discovery review — 12 hrs @ AED 800", amount: 9600 }, { desc: "Strategy meeting — 2 hrs @ AED 1,500", amount: 3000 }] },
  { id: "PB-079", client: "نور القابضة", clientEn: "Noor Holdings", amount: 125000, preparer: "Nadia Sultan", reviewers: ["Omar Rashid"], status: "Approved", submitted: "May 17", days: 5, items: [{ desc: "Contract negotiation — 10 hrs @ AED 2,500", amount: 25000 }, { desc: "Due diligence — 20 hrs @ AED 1,500", amount: 30000 }] },
  { id: "PB-078", client: "الخليج البحرية", clientEn: "Gulf Marine", amount: 67000, preparer: "Layla Abbas", reviewers: ["Sarah Khalil"], status: "Draft", submitted: "-", days: 0, items: [{ desc: "Maritime research — 8 hrs @ AED 1,500", amount: 12000 }, { desc: "Expert consultation — 3 hrs @ AED 2,500", amount: 7500 }] },
  { id: "PB-077", client: "الفهيم", clientEn: "Al Fahim IP", amount: 93000, preparer: "Ali Mohammed", reviewers: ["Ahmed Al Mansouri"], status: "Rejected", submitted: "May 15", days: 7, items: [{ desc: "IP analysis — 15 hrs @ AED 1,500", amount: 22500 }, { desc: "Filing preparation — 6 hrs @ AED 800", amount: 4800 }] },
  { id: "PB-076", client: "هورايزن للتطوير", clientEn: "Horizon Dev", amount: 156000, preparer: "Nadia Sultan", reviewers: ["Omar Rashid", "Ahmed Al Mansouri"], status: "Approved", submitted: "May 14", days: 8, items: [{ desc: "Construction dispute — 25 hrs @ AED 2,500", amount: 62500 }] },
  { id: "PB-075", client: "خالد العقارية", clientEn: "Khalid Properties", amount: 35000, preparer: "Maryam Jaber", reviewers: ["Fatima Al Hashimi"], status: "Draft", submitted: "-", days: 0, items: [{ desc: "Tenancy review — 5 hrs @ AED 800", amount: 4000 }] },
  { id: "PB-074", client: "سارة للاستشارات", clientEn: "Sarah Consulting", amount: 48000, preparer: "Youssef Waheed", reviewers: ["Khalid Bin Saeed"], status: "Under Review", submitted: "May 21", days: 1, items: [{ desc: "Contract review — 10 hrs @ AED 1,500", amount: 15000 }, { desc: "Drafting amendments — 6 hrs @ AED 800", amount: 4800 }] },
];

const statusColors: Record<string, string> = {
  Draft: "bg-gray-100 text-gray-600",
  "Under Review": "bg-amber-50 text-amber-600",
  Approved: "bg-green-50 text-green-600",
  Rejected: "bg-red-50 text-red-600",
  Sent: "bg-blue-50 text-blue-600",
};

export default function PreBillsPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const selectedBill = preBills.find(b => b.id === selected);

  if (selectedBill) {
    const subtotal = selectedBill.items.reduce((s, i) => s + i.amount, 0);
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <button onClick={() => setSelected(null)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-black">
          <ArrowLeft className="w-4 h-4" /> Back to Pre-Bills
        </button>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-serif">{selectedBill.id}</h1>
            <p className="text-gray-500">{selectedBill.clientEn} ({selectedBill.client})</p>
          </div>
          <Badge className={`${statusColors[selectedBill.status]} text-xs`}>{selectedBill.status}</Badge>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-base">Line Items</CardTitle></CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-gray-500"><th className="pb-2">Description</th><th className="pb-2 text-end">Amount</th></tr></thead>
              <tbody>
                {selectedBill.items.map((item, i) => (
                  <tr key={i} className="border-b border-gray-50"><td className="py-2">{item.desc}</td><td className="py-2 text-end">AED {item.amount.toLocaleString()}</td></tr>
                ))}
                <tr className="border-b border-gray-100"><td className="py-2 font-medium">Subtotal</td><td className="py-2 text-end font-medium">AED {subtotal.toLocaleString()}</td></tr>
                <tr className="border-b border-gray-100"><td className="py-2 text-gray-500">VAT (5%)</td><td className="py-2 text-end text-gray-500">AED {(subtotal * 0.05).toLocaleString()}</td></tr>
                <tr><td className="py-2 font-semibold">Total</td><td className="py-2 text-end font-semibold">AED {(subtotal * 1.05).toLocaleString()}</td></tr>
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><MessageSquare className="w-4 h-4" />Review Comments</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="border border-gray-100 rounded-md p-3"><p className="text-xs text-gray-400 mb-1">Sarah Khalil · May 21</p><p className="text-sm">Please break down the court preparation hours more clearly for the client.</p></div>
            <div className="border border-gray-100 rounded-md p-3"><p className="text-xs text-gray-400 mb-1">Khalid Bin Saeed · May 21</p><p className="text-sm">Updated line items with detailed breakdown. Ready for re-review.</p></div>
          </CardContent>
        </Card>

        <div className="flex gap-2">
          <Button>Approve</Button>
          <Button variant="outline">Request Changes</Button>
          <Button variant="outline" className="text-red-600 border-red-200 hover:bg-red-50">Reject</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-serif">Pre-Bill Review</h1>
        <p className="text-gray-500 text-sm mt-1">Draft invoices awaiting approval before sending to clients</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[{ label: "Drafts", count: 2, color: "" }, { label: "Under Review", count: 3, color: "text-amber-600" }, { label: "Approved", count: 2, color: "text-green-600" }, { label: "Rejected", count: 1, color: "text-red-600" }, { label: "Avg. Days", count: "1.8", color: "" }].map(s => (
          <Card key={s.label}><CardContent className="pt-4"><p className="text-xs text-gray-500">{s.label}</p><p className={`text-xl font-semibold ${s.color}`}>{s.count}</p></CardContent></Card>
        ))}
      </div>

      <Card>
        <CardContent className="pt-4">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-gray-500 text-xs"><th className="pb-2">Invoice</th><th className="pb-2">Client</th><th className="pb-2">Amount</th><th className="pb-2">Preparer</th><th className="pb-2">Status</th><th className="pb-2">Days</th></tr></thead>
            <tbody>
              {preBills.map((b) => (
                <tr key={b.id} className="border-b border-gray-50 hover:bg-gray-50 cursor-pointer" onClick={() => setSelected(b.id)}>
                  <td className="py-2.5 font-medium">{b.id}</td>
                  <td className="py-2.5">{b.clientEn}</td>
                  <td className="py-2.5">AED {b.amount.toLocaleString()}</td>
                  <td className="py-2.5 text-gray-500">{b.preparer}</td>
                  <td className="py-2.5"><Badge className={`${statusColors[b.status]} text-[10px]`}>{b.status}</Badge></td>
                  <td className="py-2.5 text-gray-500">{b.days || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card className="bg-gray-50">
        <CardHeader><CardTitle className="text-sm">Approval Rules</CardTitle></CardHeader>
        <CardContent className="text-xs text-gray-500 space-y-1">
          <p>• All invoices require Senior Associate review</p>
          <p>• Invoices &gt; AED 50,000 require Partner approval</p>
          <p>• Write-offs &gt; 10% require Managing Partner sign-off</p>
        </CardContent>
      </Card>
    </div>
  );
}
