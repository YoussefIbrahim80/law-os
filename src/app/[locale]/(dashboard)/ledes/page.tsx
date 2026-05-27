"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileText, Download, CheckCircle, AlertCircle, Clock } from "lucide-react";

const invoices = [
  { id: "INV-2026-081", client: "مجموعة الرشيد", matter: "C-2026-0847", amount: 85000, date: "2026-05-01", status: "Generated" },
  { id: "INV-2026-079", client: "الإمارات للتجارة", matter: "C-2026-0843", amount: 42000, date: "2026-04-28", status: "Submitted" },
  { id: "INV-2026-077", client: "نور القابضة", matter: "C-2026-0839", amount: 125000, date: "2026-04-25", status: "Accepted" },
  { id: "INV-2026-075", client: "الخليج البحرية", matter: "C-2026-0835", amount: 67000, date: "2026-04-20", status: "Not Generated" },
  { id: "INV-2026-073", client: "الفهيم للملكية", matter: "C-2026-0831", amount: 93000, date: "2026-04-15", status: "Rejected" },
  { id: "INV-2026-071", client: "هورايزن للتطوير", matter: "C-2026-0828", amount: 156000, date: "2026-04-10", status: "Accepted" },
  { id: "INV-2026-069", client: "خالد العقارية", matter: "C-2026-0824", amount: 35000, date: "2026-04-05", status: "Not Generated" },
  { id: "INV-2026-067", client: "سارة للاستشارات", matter: "C-2026-0820", amount: 48000, date: "2026-04-01", status: "Generated" },
];

const utbmsCodes = [
  { code: "L110", desc: "Fact Investigation/Development" },
  { code: "L120", desc: "Analysis/Strategy" },
  { code: "L130", desc: "Experts/Consultants" },
  { code: "L140", desc: "Document/File Management" },
  { code: "L150", desc: "Pleadings" },
  { code: "L160", desc: "Discovery" },
  { code: "L190", desc: "Depositions" },
  { code: "L210", desc: "Written Discovery" },
  { code: "L310", desc: "Court Appearances" },
  { code: "L510", desc: "Settlement/Non-Binding ADR" },
];

const statusColors: Record<string, string> = {
  "Not Generated": "bg-gray-100 text-gray-600",
  Generated: "bg-blue-50 text-blue-600",
  Submitted: "bg-amber-50 text-amber-600",
  Accepted: "bg-green-50 text-green-600",
  Rejected: "bg-red-50 text-red-600",
};

export default function LedesPage() {
  const [format, setFormat] = useState("1998B");
  const [preview, setPreview] = useState<string | null>(null);
  const [showCodes, setShowCodes] = useState(false);

  const generateLedes = (inv: typeof invoices[0]) => {
    return `INVOICE_DATE|INVOICE_NUMBER|CLIENT_ID|CLIENT_MATTER_ID|INVOICE_TOTAL|BILLING_START_DATE|BILLING_END_DATE|INVOICE_DESCRIPTION
${inv.date}|${inv.id}|${inv.matter}|${inv.matter}-001|${inv.amount}.00|2026-04-01|2026-04-30|Legal services rendered
LINE_ITEM_NUMBER|EXP/FEE/INV_ADJ_TYPE|LINE_ITEM_NUMBER_OF_UNITS|LINE_ITEM_UNIT_COST|LINE_ITEM_TOTAL|LINE_ITEM_DATE|LINE_ITEM_TASK_CODE|LINE_ITEM_EXPENSE_CODE|TIMEKEEPER_ID|LINE_ITEM_DESCRIPTION
1|F|4.50|2500.00|11250.00|2026-04-05|L120||TK001|Legal analysis and strategy development
2|F|6.00|1500.00|9000.00|2026-04-08|L150||TK002|Drafting statement of claim
3|F|3.00|2500.00|7500.00|2026-04-12|L310||TK001|Court appearance - first hearing
4|E|1.00|2500.00|2500.00|2026-04-10|L140||TK003|Court filing fees
5|F|8.00|800.00|6400.00|2026-04-15|L160||TK004|Document review and discovery`;
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-serif">LEDES Billing Export</h1>
        <p className="text-gray-500 text-sm mt-1">Generate standardized electronic billing for corporate clients</p>
      </div>

      <Card className="bg-gray-50 border-gray-200">
        <CardContent className="pt-4">
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-gray-400 mt-0.5" />
            <div>
              <p className="text-sm font-medium">What is LEDES?</p>
              <p className="text-xs text-gray-500 mt-1">Legal Electronic Data Exchange Standard — required by corporate and insurance clients for standardized invoice submission. Ensures uniform billing practices across law firms.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Generated</p><p className="text-xl font-semibold">42</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Acceptance Rate</p><p className="text-xl font-semibold text-green-600">94%</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Avg Approval</p><p className="text-xl font-semibold">3.2 days</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Format</p><p className="text-xl font-semibold">LEDES {format}</p></CardContent></Card>
      </div>

      <div className="flex gap-2">
        {["1998B", "2000", "XML"].map((f) => (
          <Button key={f} variant={format === f ? "default" : "outline"} size="sm" onClick={() => setFormat(f)}>
            LEDES {f}
          </Button>
        ))}
      </div>

      <Card>
        <CardContent className="pt-4">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-gray-500"><th className="pb-2 font-medium">Invoice</th><th className="pb-2 font-medium">Client</th><th className="pb-2 font-medium">Matter</th><th className="pb-2 font-medium">Amount</th><th className="pb-2 font-medium">Status</th><th className="pb-2 font-medium">Action</th></tr></thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-b border-gray-50">
                  <td className="py-2.5 font-medium">{inv.id}</td>
                  <td className="py-2.5">{inv.client}</td>
                  <td className="py-2.5 text-gray-500">{inv.matter}</td>
                  <td className="py-2.5">AED {inv.amount.toLocaleString()}</td>
                  <td className="py-2.5"><Badge className={`${statusColors[inv.status]} text-[10px]`}>{inv.status}</Badge></td>
                  <td className="py-2.5">
                    {inv.status === "Not Generated" ? (
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPreview(inv.id)}>Generate</Button>
                    ) : (
                      <Button size="sm" variant="ghost" className="h-7 text-xs"><Download className="w-3 h-3 me-1" />Export</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {preview && (
        <Card>
          <CardHeader><CardTitle className="text-base">LEDES {format} Preview — {preview}</CardTitle></CardHeader>
          <CardContent>
            <pre className="bg-gray-900 text-green-400 text-[11px] p-4 rounded-md overflow-x-auto font-mono leading-relaxed">
              {generateLedes(invoices.find(i => i.id === preview) || invoices[0])}
            </pre>
            <div className="flex gap-2 mt-4">
              <Button size="sm"><Download className="w-3.5 h-3.5 me-1" />Download LEDES File</Button>
              <Button size="sm" variant="outline" onClick={() => setPreview(null)}>Close</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">UTBMS Task Codes Reference</CardTitle>
            <Button size="sm" variant="ghost" onClick={() => setShowCodes(!showCodes)}>{showCodes ? "Hide" : "Show"}</Button>
          </div>
        </CardHeader>
        {showCodes && (
          <CardContent>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {utbmsCodes.map((c) => (
                <div key={c.code} className="flex gap-2 py-1">
                  <span className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded">{c.code}</span>
                  <span className="text-gray-600">{c.desc}</span>
                </div>
              ))}
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
