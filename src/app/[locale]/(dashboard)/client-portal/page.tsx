"use client";

import { useState } from "react";
import {
  FileText,
  MessageSquare,
  Calendar,
  Download,
  CreditCard,
  Clock,
  HelpCircle,
  CalendarPlus,
  Upload,
  CheckCircle2,
  AlertCircle,
  Eye,
  Gavel,
  Scale,
  Info,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

interface ClientCase {
  id: string;
  title: string;
  status: string;
  statusColor: string;
  nextHearing: string;
  lastUpdate: string;
}

interface ClientDocument {
  id: string;
  name: string;
  date: string;
  type: string;
}

interface ClientMessage {
  id: string;
  from: string;
  date: string;
  preview: string;
  read: boolean;
}

interface ClientInvoice {
  id: string;
  number: string;
  amount: number;
  status: "paid" | "unpaid";
  dueDate: string;
}

interface TimelineEvent {
  id: string;
  event: string;
  date: string;
  icon: string;
}

const clientCases: ClientCase[] = [
  {
    id: "1",
    title: "نزاع عقاري — شقة مارينا دبي",
    status: "Active",
    statusColor: "bg-green-50 text-green-700 border-green-200",
    nextHearing: "2026-06-05",
    lastUpdate: "Documents submitted to court",
  },
  {
    id: "2",
    title: "قضية تجارية — عقد توريد",
    status: "Pending",
    statusColor: "bg-amber-50 text-amber-700 border-amber-200",
    nextHearing: "2026-06-12",
    lastUpdate: "Awaiting expert report",
  },
  {
    id: "3",
    title: "دعوى مدنية — تعويض إيجار",
    status: "Closed",
    statusColor: "bg-gray-50 text-gray-600 border-gray-200",
    nextHearing: "—",
    lastUpdate: "Settlement reached on 2026-04-28",
  },
];

const clientDocuments: ClientDocument[] = [
  {
    id: "1",
    name: "عقد التوكيل الرسمي",
    date: "2026-05-10",
    type: "PDF",
  },
  {
    id: "2",
    name: "مذكرة الدعوى الأولى",
    date: "2026-05-08",
    type: "PDF",
  },
  {
    id: "3",
    name: "تقرير الخبير العقاري",
    date: "2026-05-15",
    type: "PDF",
  },
  {
    id: "4",
    name: "صورة عقد الإيجار",
    date: "2026-04-20",
    type: "PDF",
  },
  {
    id: "5",
    name: "خلاصة القيد العقاري",
    date: "2026-04-15",
    type: "PDF",
  },
];

const clientMessages: ClientMessage[] = [
  {
    id: "1",
    from: "المحامية فاطمة الهاشمي",
    date: "2026-05-21",
    preview:
      "السلام عليكم، تم تقديم المستندات المطلوبة إلى المحكمة اليوم. سنوافيكم بتحديث بعد الجلسة القادمة.",
    read: false,
  },
  {
    id: "2",
    from: "المحامي عمر السويدي",
    date: "2026-05-18",
    preview:
      "مرفق نسخة من تقرير الخبير العقاري. يرجى مراجعته وإبداء ملاحظاتكم.",
    read: true,
  },
  {
    id: "3",
    from: "المحامية فاطمة الهاشمي",
    date: "2026-05-14",
    preview:
      "تم تحديد موعد الجلسة القادمة بتاريخ 5 يونيو 2026 في محكمة دبي الابتدائية.",
    read: true,
  },
];

const clientInvoices: ClientInvoice[] = [
  {
    id: "1",
    number: "INV-2026-042",
    amount: 15000,
    status: "unpaid",
    dueDate: "2026-06-01",
  },
  {
    id: "2",
    number: "INV-2026-031",
    amount: 8500,
    status: "paid",
    dueDate: "2026-05-01",
  },
];

const timelineEvents: TimelineEvent[] = [
  {
    id: "1",
    event: "Documents submitted to Dubai Court",
    date: "2026-05-21",
    icon: "doc",
  },
  {
    id: "2",
    event: "Expert report received",
    date: "2026-05-15",
    icon: "report",
  },
  {
    id: "3",
    event: "Second hearing attended",
    date: "2026-05-10",
    icon: "hearing",
  },
  {
    id: "4",
    event: "Invoice INV-2026-031 paid",
    date: "2026-05-01",
    icon: "payment",
  },
  {
    id: "5",
    event: "Settlement reached — Case 3 closed",
    date: "2026-04-28",
    icon: "close",
  },
];

export default function ClientPortalPage() {
  const [requestSent, setRequestSent] = useState<Record<string, boolean>>({});

  const handleRequest = (type: string) => {
    setRequestSent((prev) => ({ ...prev, [type]: true }));
    setTimeout(() => {
      setRequestSent((prev) => ({ ...prev, [type]: false }));
    }, 3000);
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-gray-50 to-white border rounded-md p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500">Client Portal</p>
            <h1 className="text-2xl font-bold mt-1">
              مرحباً، مريم الهاشمي
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Welcome back. Here is your case overview.
            </p>
          </div>
          <div className="w-12 h-12 rounded-full bg-black text-white flex items-center justify-center text-lg font-semibold">
            مه
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <Scale className="w-5 h-5" /> My Cases
        </h2>
        <div className="grid grid-cols-3 gap-4">
          {clientCases.map((c) => (
            <Card key={c.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <p className="font-medium text-sm" dir="rtl">
                    {c.title}
                  </p>
                  <Badge
                    variant="outline"
                    className={`text-[10px] shrink-0 ms-2 ${c.statusColor}`}
                  >
                    {c.status}
                  </Badge>
                </div>
                <div className="mt-3 space-y-1.5 text-xs text-gray-500">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3 h-3" />
                    <span>
                      Next Hearing:{" "}
                      <span className="font-medium text-gray-700">
                        {c.nextHearing}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3 h-3" />
                    <span>Last Update: {c.lastUpdate}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <FileText className="w-5 h-5" /> My Documents
          </h2>
          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {clientDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-1.5 bg-gray-100 rounded-md shrink-0">
                        <FileText className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p
                          className="text-sm font-medium truncate"
                          dir="rtl"
                        >
                          {doc.name}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {doc.date} · {doc.type}
                        </p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7">
                      <Download className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <MessageSquare className="w-5 h-5" /> Messages
          </h2>
          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {clientMessages.map((msg) => (
                  <div key={msg.id} className="px-4 py-3">
                    <div className="flex items-center justify-between">
                      <p
                        className={`text-sm ${!msg.read ? "font-semibold" : "font-medium text-gray-700"}`}
                        dir="rtl"
                      >
                        {msg.from}
                      </p>
                      <div className="flex items-center gap-2">
                        {!msg.read && (
                          <div className="w-2 h-2 rounded-full bg-black" />
                        )}
                        <span className="text-[11px] text-gray-400">
                          {msg.date}
                        </span>
                      </div>
                    </div>
                    <p
                      className="text-xs text-gray-500 mt-1 line-clamp-2"
                      dir="rtl"
                    >
                      {msg.preview}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-semibold mb-3">Requests</h2>
        <div className="grid grid-cols-3 gap-4">
          <Button
            variant="outline"
            className="h-auto py-4 flex flex-col items-center gap-2"
            onClick={() => handleRequest("document")}
            disabled={requestSent["document"]}
          >
            <Upload className="w-5 h-5" />
            <span className="text-sm">
              {requestSent["document"]
                ? "Request Sent!"
                : "Request Document"}
            </span>
          </Button>
          <Button
            variant="outline"
            className="h-auto py-4 flex flex-col items-center gap-2"
            onClick={() => handleRequest("appointment")}
            disabled={requestSent["appointment"]}
          >
            <CalendarPlus className="w-5 h-5" />
            <span className="text-sm">
              {requestSent["appointment"]
                ? "Request Sent!"
                : "Request Appointment"}
            </span>
          </Button>
          <Button
            variant="outline"
            className="h-auto py-4 flex flex-col items-center gap-2"
            onClick={() => handleRequest("question")}
            disabled={requestSent["question"]}
          >
            <HelpCircle className="w-5 h-5" />
            <span className="text-sm">
              {requestSent["question"]
                ? "Request Sent!"
                : "Ask a Question"}
            </span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <CreditCard className="w-5 h-5" /> Billing
          </h2>
          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {clientInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium">{inv.number}</p>
                      <p className="text-xs text-gray-500">
                        Due: {inv.dueDate}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-sm font-semibold">
                          AED {inv.amount.toLocaleString()}
                        </p>
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${
                            inv.status === "paid"
                              ? "bg-green-50 text-green-700 border-green-200"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {inv.status === "paid" ? (
                            <span className="flex items-center gap-1">
                              <CheckCircle2 className="w-2.5 h-2.5" /> Paid
                            </span>
                          ) : (
                            "Unpaid"
                          )}
                        </Badge>
                      </div>
                      {inv.status === "unpaid" && (
                        <Button
                          size="sm"
                          className="bg-[#000000] hover:bg-[#111111] text-xs h-7"
                        >
                          Pay Now
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Clock className="w-5 h-5" /> Timeline
          </h2>
          <Card>
            <CardContent className="p-4">
              <div className="space-y-4">
                {timelineEvents.map((evt, idx) => (
                  <div key={evt.id} className="flex items-start gap-3">
                    <div className="flex flex-col items-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-black shrink-0 mt-1" />
                      {idx < timelineEvents.length - 1 && (
                        <div className="w-px h-6 bg-gray-200 mt-1" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">{evt.event}</p>
                      <p className="text-[11px] text-gray-400">
                        {evt.date}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="bg-gray-50 border border-dashed border-gray-300 rounded-md p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
        <p className="text-xs text-gray-500">
          This is a preview of what your clients see. Configure portal
          settings in Settings.
        </p>
      </div>
    </div>
  );
}
