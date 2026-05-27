"use client";

import { useState } from "react";
import {
  Plus,
  FileSignature,
  Send,
  Eye,
  Download,
  RotateCcw,
  XCircle,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Ban,
  TrendingUp,
  Timer,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type SigStatus = "pending" | "signed" | "expired" | "declined";

interface SignatureRequest {
  id: string;
  documentName: string;
  recipientName: string;
  recipientEmail: string;
  documentType: string;
  status: SigStatus;
  sentDate: string;
  signedDate: string | null;
  expiresIn: string;
  message: string;
  timeline: { event: string; date: string; time: string }[];
}

const initialRequests: SignatureRequest[] = [
  {
    id: "1",
    documentName: "عقد توكيل — خالد المهيري",
    recipientName: "خالد المهيري",
    recipientEmail: "k.almuhairi@email.com",
    documentType: "POA",
    status: "signed",
    sentDate: "2026-05-10",
    signedDate: "2026-05-11",
    expiresIn: "—",
    message: "Please review and sign the Power of Attorney.",
    timeline: [
      { event: "Sent", date: "2026-05-10", time: "09:00" },
      { event: "Viewed", date: "2026-05-10", time: "14:22" },
      { event: "Signed", date: "2026-05-11", time: "10:15" },
    ],
  },
  {
    id: "2",
    documentName: "اتفاقية تسوية — شركة الماسة",
    recipientName: "أحمد الراشدي",
    recipientEmail: "a.rashedi@almasa.ae",
    documentType: "Settlement",
    status: "pending",
    sentDate: "2026-05-19",
    signedDate: null,
    expiresIn: "5 days",
    message: "Settlement agreement for case 2026/042.",
    timeline: [
      { event: "Sent", date: "2026-05-19", time: "11:30" },
      { event: "Viewed", date: "2026-05-19", time: "16:45" },
    ],
  },
  {
    id: "3",
    documentName: "خطاب التوكيل — مريم السويدي",
    recipientName: "مريم السويدي",
    recipientEmail: "m.suwaidi@gmail.com",
    documentType: "Engagement Letter",
    status: "signed",
    sentDate: "2026-05-08",
    signedDate: "2026-05-09",
    expiresIn: "—",
    message: "Engagement letter for real estate litigation.",
    timeline: [
      { event: "Sent", date: "2026-05-08", time: "10:00" },
      { event: "Viewed", date: "2026-05-08", time: "11:20" },
      { event: "Signed", date: "2026-05-09", time: "09:05" },
    ],
  },
  {
    id: "4",
    documentName: "عقد تجاري — مجموعة النخيل",
    recipientName: "سلطان الفلاحي",
    recipientEmail: "s.falahi@nakheel.ae",
    documentType: "Contract",
    status: "pending",
    sentDate: "2026-05-20",
    signedDate: null,
    expiresIn: "8 days",
    message: "Commercial contract for Q3 partnership agreement.",
    timeline: [
      { event: "Sent", date: "2026-05-20", time: "08:15" },
    ],
  },
  {
    id: "5",
    documentName: "مذكرة محكمة — القضية 2026/015",
    recipientName: "ياسر العامري",
    recipientEmail: "y.aameri@lawfirm.ae",
    documentType: "Court Filing",
    status: "expired",
    sentDate: "2026-04-20",
    signedDate: null,
    expiresIn: "Expired",
    message: "Court filing memo for case 2026/015.",
    timeline: [
      { event: "Sent", date: "2026-04-20", time: "09:00" },
      { event: "Expired", date: "2026-05-05", time: "23:59" },
    ],
  },
  {
    id: "6",
    documentName: "توكيل عام — حسن الظاهري",
    recipientName: "حسن الظاهري",
    recipientEmail: "h.dhaheri@email.ae",
    documentType: "POA",
    status: "declined",
    sentDate: "2026-05-12",
    signedDate: null,
    expiresIn: "—",
    message: "General Power of Attorney for business operations.",
    timeline: [
      { event: "Sent", date: "2026-05-12", time: "14:00" },
      { event: "Viewed", date: "2026-05-13", time: "10:30" },
      { event: "Declined", date: "2026-05-13", time: "10:35" },
    ],
  },
  {
    id: "7",
    documentName: "اتفاقية سرية — شركة الاتحاد",
    recipientName: "ليلى المرر",
    recipientEmail: "l.murar@ittihad.ae",
    documentType: "Contract",
    status: "signed",
    sentDate: "2026-05-14",
    signedDate: "2026-05-15",
    expiresIn: "—",
    message: "NDA for confidential merger discussions.",
    timeline: [
      { event: "Sent", date: "2026-05-14", time: "09:30" },
      { event: "Viewed", date: "2026-05-14", time: "12:00" },
      { event: "Signed", date: "2026-05-15", time: "08:45" },
    ],
  },
  {
    id: "8",
    documentName: "خطاب تسوية عمالية — عمر الحمادي",
    recipientName: "عمر الحمادي",
    recipientEmail: "o.hamadi@corp.ae",
    documentType: "Settlement",
    status: "pending",
    sentDate: "2026-05-21",
    signedDate: null,
    expiresIn: "12 days",
    message: "Labor settlement for end-of-service dispute.",
    timeline: [
      { event: "Sent", date: "2026-05-21", time: "10:00" },
    ],
  },
];

const statusConfig: Record<
  SigStatus,
  { color: string; icon: React.ReactNode; label: string }
> = {
  signed: {
    color: "bg-green-50 text-green-700 border-green-200",
    icon: <CheckCircle2 className="w-3 h-3" />,
    label: "Signed",
  },
  pending: {
    color: "bg-amber-50 text-amber-700 border-amber-200",
    icon: <Clock className="w-3 h-3" />,
    label: "Pending",
  },
  expired: {
    color: "bg-red-50 text-red-700 border-red-200",
    icon: <AlertTriangle className="w-3 h-3" />,
    label: "Expired",
  },
  declined: {
    color: "bg-gray-50 text-gray-600 border-gray-200",
    icon: <Ban className="w-3 h-3" />,
    label: "Declined",
  },
};

const emptyForm = {
  documentName: "",
  recipientName: "",
  recipientEmail: "",
  documentType: "",
  message: "",
  deadline: "",
};

export default function ESignaturesPage() {
  const [requests, setRequests] =
    useState<SignatureRequest[]>(initialRequests);
  const [selectedReq, setSelectedReq] = useState<SignatureRequest | null>(
    null
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const [reminderSent, setReminderSent] = useState<Record<string, boolean>>(
    {}
  );

  const totalSent = requests.length;
  const signedThisMonth = requests.filter(
    (r) => r.status === "signed" && r.signedDate && r.signedDate >= "2026-05-01"
  ).length;
  const pendingCount = requests.filter((r) => r.status === "pending").length;

  const handleAdd = () => {
    const newReq: SignatureRequest = {
      id: Date.now().toString(),
      documentName: formData.documentName,
      recipientName: formData.recipientName,
      recipientEmail: formData.recipientEmail,
      documentType: formData.documentType,
      status: "pending",
      sentDate: new Date().toISOString().split("T")[0],
      signedDate: null,
      expiresIn: formData.deadline
        ? `${Math.ceil((new Date(formData.deadline).getTime() - Date.now()) / 86400000)} days`
        : "14 days",
      message: formData.message,
      timeline: [
        {
          event: "Sent",
          date: new Date().toISOString().split("T")[0],
          time: new Date().toTimeString().slice(0, 5),
        },
      ],
    };
    setRequests((prev) => [...prev, newReq]);
    setFormData(emptyForm);
    setDialogOpen(false);
  };

  const handleResend = (id: string) => {
    setReminderSent((prev) => ({ ...prev, [id]: true }));
  };

  const handleVoid = (id: string) => {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: "declined" as SigStatus,
              timeline: [
                ...r.timeline,
                {
                  event: "Voided",
                  date: new Date().toISOString().split("T")[0],
                  time: new Date().toTimeString().slice(0, 5),
                },
              ],
            }
          : r
      )
    );
    setSelectedReq(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">E-Signatures</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#000000] hover:bg-[#111111]">
              <Plus className="w-4 h-4 me-2" /> New Signature Request
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>New Signature Request</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Document Name</Label>
                <Input
                  value={formData.documentName}
                  onChange={(e) =>
                    setFormData({ ...formData, documentName: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Recipient Name</Label>
                  <Input
                    value={formData.recipientName}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        recipientName: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Recipient Email</Label>
                  <Input
                    type="email"
                    value={formData.recipientEmail}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        recipientEmail: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Document Type</Label>
                  <Select
                    value={formData.documentType}
                    onValueChange={(v) =>
                      setFormData({ ...formData, documentType: v ?? "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Engagement Letter">
                        Engagement Letter
                      </SelectItem>
                      <SelectItem value="POA">
                        Power of Attorney
                      </SelectItem>
                      <SelectItem value="Settlement">Settlement</SelectItem>
                      <SelectItem value="Contract">Contract</SelectItem>
                      <SelectItem value="Court Filing">
                        Court Filing
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Deadline</Label>
                  <Input
                    type="date"
                    value={formData.deadline}
                    onChange={(e) =>
                      setFormData({ ...formData, deadline: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Message</Label>
                <Textarea
                  rows={2}
                  value={formData.message}
                  onChange={(e) =>
                    setFormData({ ...formData, message: e.target.value })
                  }
                  placeholder="Optional message to recipient..."
                />
              </div>
              <Button
                className="w-full bg-[#000000] hover:bg-[#111111]"
                onClick={handleAdd}
              >
                Send for Signature
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-md">
                <FileSignature className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalSent}</p>
                <p className="text-xs text-gray-500">Total Sent</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-50 rounded-md">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{signedThisMonth}</p>
                <p className="text-xs text-gray-500">Signed This Month</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-50 rounded-md">
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{pendingCount}</p>
                <p className="text-xs text-gray-500">Pending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-md">
                <Timer className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">1.2d</p>
                <p className="text-xs text-gray-500">Avg Time to Sign</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="px-4 py-3 font-medium text-gray-500">
                    Document
                  </th>
                  <th className="px-4 py-3 font-medium text-gray-500">
                    Recipient
                  </th>
                  <th className="px-4 py-3 font-medium text-gray-500">
                    Type
                  </th>
                  <th className="px-4 py-3 font-medium text-gray-500">
                    Status
                  </th>
                  <th className="px-4 py-3 font-medium text-gray-500">
                    Sent
                  </th>
                  <th className="px-4 py-3 font-medium text-gray-500">
                    Signed
                  </th>
                  <th className="px-4 py-3 font-medium text-gray-500">
                    Expires
                  </th>
                  <th className="px-4 py-3 font-medium text-gray-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {requests.map((req) => {
                  const cfg = statusConfig[req.status];
                  return (
                    <tr
                      key={req.id}
                      className="border-b hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setSelectedReq(req)}
                          className="text-left font-medium hover:underline"
                          dir="rtl"
                        >
                          {req.documentName}
                        </button>
                      </td>
                      <td className="px-4 py-3" dir="rtl">
                        {req.recipientName}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="text-xs">
                          {req.documentType}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="outline"
                          className={`text-xs ${cfg.color}`}
                        >
                          <span className="flex items-center gap-1">
                            {cfg.icon}
                            {cfg.label}
                          </span>
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {req.sentDate}
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {req.signedDate || "—"}
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {req.expiresIn}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => setSelectedReq(req)}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                          {req.status === "pending" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => handleResend(req.id)}
                              disabled={reminderSent[req.id]}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={!!selectedReq}
        onOpenChange={(open) => {
          if (!open) setSelectedReq(null);
        }}
      >
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Signature Request Details</DialogTitle>
          </DialogHeader>
          {selectedReq && (
            <div className="space-y-4">
              <div>
                <p className="font-semibold" dir="rtl">
                  {selectedReq.documentName}
                </p>
                <Badge
                  variant="outline"
                  className={`mt-1 text-xs ${statusConfig[selectedReq.status].color}`}
                >
                  <span className="flex items-center gap-1">
                    {statusConfig[selectedReq.status].icon}
                    {statusConfig[selectedReq.status].label}
                  </span>
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-gray-500">Recipient</p>
                  <p className="font-medium" dir="rtl">
                    {selectedReq.recipientName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Email</p>
                  <p className="font-medium">{selectedReq.recipientEmail}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Document Type</p>
                  <p className="font-medium">{selectedReq.documentType}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Sent Date</p>
                  <p className="font-medium">{selectedReq.sentDate}</p>
                </div>
              </div>
              {selectedReq.message && (
                <div className="bg-gray-50 rounded-md p-3">
                  <p className="text-xs text-gray-500 mb-1">Message</p>
                  <p className="text-sm">{selectedReq.message}</p>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-gray-700 mb-2">
                  Signing Timeline
                </p>
                <div className="space-y-2">
                  {selectedReq.timeline.map((evt, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-3 text-sm"
                    >
                      <div className="w-2 h-2 rounded-full bg-black shrink-0" />
                      <span className="font-medium w-16">{evt.event}</span>
                      <span className="text-gray-500">
                        {evt.date} at {evt.time}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-gray-100 rounded-md p-6 text-center text-gray-400 text-sm">
                Document Preview Placeholder
              </div>

              <div className="flex items-center gap-2">
                {selectedReq.status === "signed" && (
                  <Button variant="outline" size="sm">
                    <Download className="w-3.5 h-3.5 me-1" /> Download Signed
                    Copy
                  </Button>
                )}
                {selectedReq.status === "pending" && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleResend(selectedReq.id)}
                      disabled={reminderSent[selectedReq.id]}
                    >
                      <Send className="w-3.5 h-3.5 me-1" />
                      {reminderSent[selectedReq.id]
                        ? "Reminder Sent"
                        : "Resend Reminder"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-red-600 hover:text-red-700"
                      onClick={() => handleVoid(selectedReq.id)}
                    >
                      <XCircle className="w-3.5 h-3.5 me-1" /> Void
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
