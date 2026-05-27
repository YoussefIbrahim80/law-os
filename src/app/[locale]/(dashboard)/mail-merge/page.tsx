"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { FileText, CheckSquare, Square, Send, Download, ArrowRight } from "lucide-react";

const templates = [
  { id: "1", name: "Demand Letter", nameAr: "خطاب مطالبة", vars: ["client_name", "amount", "due_date", "case_number"] },
  { id: "2", name: "Notice of Hearing", nameAr: "إشعار جلسة", vars: ["client_name", "hearing_date", "court", "case_number"] },
  { id: "3", name: "Payment Reminder", nameAr: "تذكير بالدفع", vars: ["client_name", "invoice_number", "amount", "due_date"] },
  { id: "4", name: "Engagement Confirmation", nameAr: "تأكيد التوكيل", vars: ["client_name", "lawyer_name", "case_type", "date"] },
  { id: "5", name: "Case Status Update", nameAr: "تحديث حالة القضية", vars: ["client_name", "case_number", "status", "next_action"] },
  { id: "6", name: "Court Filing Notice", nameAr: "إشعار تقديم للمحكمة", vars: ["client_name", "filing_type", "court", "filing_date"] },
  { id: "7", name: "Consultation Invitation", nameAr: "دعوة استشارة", vars: ["client_name", "date", "time", "location"] },
  { id: "8", name: "Settlement Offer", nameAr: "عرض تسوية", vars: ["client_name", "amount", "deadline", "case_number"] },
  { id: "9", name: "Document Request", nameAr: "طلب مستندات", vars: ["client_name", "documents_needed", "deadline"] },
  { id: "10", name: "Final Invoice", nameAr: "فاتورة نهائية", vars: ["client_name", "invoice_number", "total", "case_number"] },
];

const recipients = [
  { id: "1", name: "أحمد المنصوري", nameEn: "Ahmed Al Mansouri", email: "ahmed@client.ae", case: "C-2026-0847" },
  { id: "2", name: "فاطمة الهاشمي", nameEn: "Fatima Al Hashimi", email: "fatima@client.ae", case: "C-2026-0843" },
  { id: "3", name: "محمد القاسمي", nameEn: "Mohammed Al Qasimi", email: "mq@client.ae", case: "C-2026-0839" },
  { id: "4", name: "سارة خليل", nameEn: "Sarah Khalil", email: "sarah.k@client.ae", case: "C-2026-0835" },
  { id: "5", name: "عمر الشامسي", nameEn: "Omar Al Shamsi", email: "omar.s@client.ae", case: "C-2026-0831" },
  { id: "6", name: "ليلى المزروعي", nameEn: "Layla Al Mazrouei", email: "layla.m@client.ae", case: "C-2026-0828" },
  { id: "7", name: "خالد بن سعيد", nameEn: "Khalid Bin Saeed", email: "khalid.b@client.ae", case: "C-2026-0824" },
  { id: "8", name: "نور الدين", nameEn: "Noor Al Din", email: "noor@client.ae", case: "C-2026-0820" },
  { id: "9", name: "هند الكعبي", nameEn: "Hind Al Kaabi", email: "hind@client.ae", case: "C-2026-0815" },
  { id: "10", name: "سعيد الحمادي", nameEn: "Saeed Al Hammadi", email: "saeed@client.ae", case: "C-2026-0810" },
  { id: "11", name: "ريم الشحي", nameEn: "Reem Al Shehhi", email: "reem@client.ae", case: "C-2026-0805" },
  { id: "12", name: "عبدالله النعيمي", nameEn: "Abdullah Al Nuaimi", email: "abdullah@client.ae", case: "C-2026-0800" },
];

export default function MailMergePage() {
  const [step, setStep] = useState(1);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [generated, setGenerated] = useState(false);

  const template = templates.find(t => t.id === selectedTemplate);

  const toggleRecipient = (id: string) => {
    setSelectedRecipients(prev => prev.includes(id) ? prev.filter(r => r !== id) : [...prev, id]);
  };

  const selectAll = () => {
    if (selectedRecipients.length === recipients.length) setSelectedRecipients([]);
    else setSelectedRecipients(recipients.map(r => r.id));
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-serif">Bulk Document Generator</h1>
        <p className="text-gray-500 text-sm mt-1">Generate the same document for multiple recipients (Mail Merge)</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Generated This Month</p><p className="text-xl font-semibold">47</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Templates</p><p className="text-xl font-semibold">{templates.length}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Avg Recipients</p><p className="text-xl font-semibold">8</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Most Used</p><p className="text-xl font-semibold text-xs">Payment Reminder</p></CardContent></Card>
      </div>

      {/* Steps indicator */}
      <div className="flex items-center gap-2">
        {[1, 2, 3, 4].map((s) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium ${step >= s ? "bg-black text-white" : "bg-gray-100 text-gray-400"}`}>{s}</div>
            {s < 4 && <div className={`w-8 h-px ${step > s ? "bg-black" : "bg-gray-200"}`} />}
          </div>
        ))}
        <span className="text-xs text-gray-400 ms-2">
          {step === 1 && "Select Template"}
          {step === 2 && "Select Recipients"}
          {step === 3 && "Preview"}
          {step === 4 && "Complete"}
        </span>
      </div>

      {step === 1 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Select Template</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedTemplate(t.id)}
                  className={`flex items-center gap-3 p-3 rounded-md border text-start transition-colors ${selectedTemplate === t.id ? "border-black bg-gray-50" : "border-gray-100 hover:border-gray-200"}`}
                >
                  <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-[10px] text-gray-400">{t.nameAr} · {t.vars.length} variables</p>
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Button disabled={!selectedTemplate} onClick={() => setStep(2)}>Next <ArrowRight className="w-3.5 h-3.5 ms-1" /></Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Select Recipients ({selectedRecipients.length})</CardTitle>
              <Button size="sm" variant="outline" onClick={selectAll} className="text-xs h-7">
                {selectedRecipients.length === recipients.length ? "Deselect All" : "Select All"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-1 max-h-80 overflow-y-auto">
              {recipients.map((r) => (
                <button key={r.id} onClick={() => toggleRecipient(r.id)} className="flex items-center gap-3 w-full p-2 rounded-md hover:bg-gray-50 text-start">
                  {selectedRecipients.includes(r.id) ? <CheckSquare className="w-4 h-4 text-black" /> : <Square className="w-4 h-4 text-gray-300" />}
                  <div className="flex-1">
                    <span className="text-sm font-medium">{r.nameEn}</span>
                    <span className="text-gray-400 mx-2">·</span>
                    <span className="text-xs text-gray-500">{r.name}</span>
                  </div>
                  <span className="text-[10px] text-gray-400">{r.case}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button disabled={selectedRecipients.length === 0} onClick={() => setStep(3)}>Next <ArrowRight className="w-3.5 h-3.5 ms-1" /></Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Preview — {template?.name}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-500">{selectedRecipients.length} documents will be generated</p>
            {selectedRecipients.slice(0, 3).map((rid) => {
              const r = recipients.find(x => x.id === rid)!;
              return (
                <div key={rid} className="border border-gray-100 rounded-md p-4 bg-gray-50">
                  <p className="text-xs text-gray-400 mb-2">Document for: {r.nameEn}</p>
                  <div className="bg-white border border-gray-200 rounded-md p-3 text-sm space-y-2">
                    <p>Dear <strong>{r.nameEn}</strong>,</p>
                    <p>Re: Case <strong>{r.case}</strong></p>
                    <p className="text-gray-500">This is to inform you regarding the above-referenced matter. [Template content with variables substituted]...</p>
                    <p className="text-gray-500">Please do not hesitate to contact us should you require any further information.</p>
                    <p>Best regards,<br />E-Case Law Firm</p>
                  </div>
                </div>
              );
            })}
            {selectedRecipients.length > 3 && <p className="text-xs text-gray-400">+ {selectedRecipients.length - 3} more documents...</p>}
            <div className="mt-4 flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
              <Button onClick={() => { setGenerated(true); setStep(4); }}>Generate {selectedRecipients.length} Documents</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 4 && (
        <Card>
          <CardContent className="pt-8 pb-8 text-center">
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckSquare className="w-6 h-6 text-green-600" />
            </div>
            <h2 className="text-xl font-semibold mb-2">{selectedRecipients.length} Documents Generated</h2>
            <p className="text-sm text-gray-500 mb-6">All documents have been generated using the "{template?.name}" template</p>
            <div className="flex justify-center gap-3">
              <Button><Send className="w-3.5 h-3.5 me-1" />Send All via Email</Button>
              <Button variant="outline"><Download className="w-3.5 h-3.5 me-1" />Download as ZIP</Button>
            </div>
            <Button variant="ghost" className="mt-4 text-xs" onClick={() => { setStep(1); setSelectedTemplate(null); setSelectedRecipients([]); setGenerated(false); }}>Start New Merge</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
