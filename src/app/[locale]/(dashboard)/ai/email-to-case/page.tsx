"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Mail,
  MailOpen,
  Sparkles,
  Link2,
  Calendar,
  Paperclip,
  User,
  CheckCircle,
  Clock,
  AlertCircle,
  XCircle,
  Zap,
  ArrowRight,
  FileText,
  BarChart3,
  Target,
} from "lucide-react";

interface ExtractionResult {
  caseRef: string;
  caseConfidence: number;
  deadlines: string[];
  attachments: string[];
  senderType: "client" | "opposing" | "court" | "other";
  senderName: string;
  suggestedActions: string[];
}

interface ProcessedEmail {
  id: string;
  from: string;
  subject: string;
  linkedCase: string;
  extractedItems: number;
  status: "processed" | "pending" | "failed";
  date: string;
}

const recentEmails: ProcessedEmail[] = [
  {
    id: "1",
    from: "clerk@dubaicourtgov.ae",
    subject: "Hearing Rescheduled — Case #2024/003",
    linkedCase: "COM-2026-03421",
    extractedItems: 3,
    status: "processed",
    date: "May 22, 2026",
  },
  {
    id: "2",
    from: "ahmed.khan@almasalaw.ae",
    subject: "RE: Settlement Offer — Marina Tower Dispute",
    linkedCase: "CIV-2026-01892",
    extractedItems: 2,
    status: "processed",
    date: "May 21, 2026",
  },
  {
    id: "3",
    from: "fatima.z@gmail.com",
    subject: "Documents for End-of-Service Case",
    linkedCase: "LAB-2025-08734",
    extractedItems: 4,
    status: "processed",
    date: "May 20, 2026",
  },
  {
    id: "4",
    from: "noreply@difccourts.ae",
    subject: "Expert Report Submission Reminder",
    linkedCase: "—",
    extractedItems: 0,
    status: "pending",
    date: "May 19, 2026",
  },
  {
    id: "5",
    from: "sarah.m@clientco.ae",
    subject: "Invoice Query — Partnership Case",
    linkedCase: "COM-2025-11290",
    extractedItems: 1,
    status: "processed",
    date: "May 18, 2026",
  },
  {
    id: "6",
    from: "unknown@spam.net",
    subject: "Re: [SPAM] Urgent Legal Matter",
    linkedCase: "—",
    extractedItems: 0,
    status: "failed",
    date: "May 17, 2026",
  },
];

const mockExtraction: ExtractionResult = {
  caseRef: "COM-2026-03421 — Breach of Supply Agreement",
  caseConfidence: 94,
  deadlines: ["June 4, 2026 — Supplementary memo deadline", "June 18, 2026 — Next hearing date"],
  attachments: ["Expert_Report_April2026.pdf", "Shipping_Records_Q1.xlsx", "Court_Notice_052026.pdf"],
  senderType: "court",
  senderName: "Dubai Court of First Instance — Clerk Office",
  suggestedActions: [
    "Create task: File supplementary memo by June 4",
    "Link to case: COM-2026-03421",
    "Create deadline: Next hearing June 18, 2026",
  ],
};

const sampleEmail = `From: clerk@dubaicourtgov.ae
To: firm@ecase.ae
Subject: Hearing Rescheduled — Case #2024/003 Breach of Supply Agreement
Date: May 22, 2026

Dear Counsel,

Please be advised that the hearing for Case No. 2024/003 (Breach of Supply Agreement — Gulf Logistics FZCO v. National Freight LLC) has been rescheduled.

New hearing date: June 18, 2026, at 10:30 AM before Judge Khalid Al Suwaidi, Chamber 7, Dubai Court of First Instance.

Please note the following deadlines:
- Supplementary memorandum must be filed by June 4, 2026
- All additional shipping records to be submitted with the memo

Attached:
1. Expert_Report_April2026.pdf
2. Shipping_Records_Q1.xlsx
3. Court_Notice_052026.pdf

Regards,
Court Clerk Office
Dubai Court of First Instance`;

export default function EmailToCasePage() {
  const pathname = usePathname();
  const [emailContent, setEmailContent] = useState("");
  const [processing, setProcessing] = useState(false);
  const [processed, setProcessed] = useState(false);
  const [extraction, setExtraction] = useState<ExtractionResult | null>(null);
  const [autoProcessing, setAutoProcessing] = useState(false);

  const handleProcess = () => {
    if (!emailContent.trim()) return;
    setProcessing(true);
    setProcessed(false);
    setExtraction(null);
    setTimeout(() => {
      setProcessing(false);
      setProcessed(true);
      setExtraction(mockExtraction);
    }, 2000);
  };

  const handlePasteSample = () => {
    setEmailContent(sampleEmail);
    setProcessed(false);
    setExtraction(null);
  };

  const senderTypeLabel: Record<string, { label: string; color: string }> = {
    client: { label: "Client", color: "bg-blue-100 text-blue-700" },
    opposing: { label: "Opposing Counsel", color: "bg-amber-100 text-amber-700" },
    court: { label: "Court", color: "bg-purple-100 text-purple-700" },
    other: { label: "Other", color: "bg-gray-100 text-gray-700" },
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <Mail className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Email-to-Case</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Forward emails and AI auto-links them to cases with smart extraction
            </p>
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                <MailOpen className="w-5 h-5 text-gray-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Emails Processed</p>
                <p className="text-2xl font-bold">142</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                <Target className="w-5 h-5 text-gray-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">Accuracy Rate</p>
                <p className="text-2xl font-bold">96%</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-gray-600" />
              </div>
              <div>
                <p className="text-xs text-gray-500">This Week</p>
                <p className="text-2xl font-bold">12</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Email Input */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Mail className="w-5 h-5 text-gray-500" />
              Process Email
            </CardTitle>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">Auto-Processing</span>
                <button
                  onClick={() => setAutoProcessing(!autoProcessing)}
                  className={`relative w-9 h-5 rounded-full transition-colors ${
                    autoProcessing ? "bg-black" : "bg-gray-300"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform ${
                      autoProcessing ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg border border-dashed border-gray-300">
            <ArrowRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
            <p className="text-sm text-gray-600">
              Forward emails to:{" "}
              <span className="font-mono font-semibold text-black">cases@ecase.ae</span>
              {" "}for automatic processing
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-gray-500">Paste Email Content</label>
              <Button variant="outline" size="sm" className="text-xs h-7" onClick={handlePasteSample}>
                Paste Sample
              </Button>
            </div>
            <textarea
              className="w-full min-h-[180px] p-4 border rounded-lg text-sm leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-black/20 font-mono"
              placeholder="Paste the full email content here (headers, body, and attachments)..."
              value={emailContent}
              onChange={(e) => {
                setEmailContent(e.target.value);
                setProcessed(false);
                setExtraction(null);
              }}
            />
          </div>

          <Button
            onClick={handleProcess}
            disabled={!emailContent.trim() || processing}
            className="gap-2 bg-black hover:bg-gray-800 text-white"
          >
            {processing ? (
              <>
                <Sparkles className="w-4 h-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Process Email
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Extraction Results */}
      {processed && extraction && (
        <Card className="border-black">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-black" />
                AI Extraction Results
              </CardTitle>
              <Badge className="bg-emerald-100 text-emerald-700 text-xs">Extraction Complete</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Case Reference */}
            <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg">
              <Link2 className="w-5 h-5 text-gray-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">
                  Detected Case Reference
                </p>
                <p className="text-sm font-semibold text-gray-900">{extraction.caseRef}</p>
                <div className="flex items-center gap-2 mt-2">
                  <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden max-w-[200px]">
                    <div
                      className="h-full bg-black rounded-full"
                      style={{ width: `${extraction.caseConfidence}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-gray-600">
                    {extraction.caseConfidence}% confidence
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Deadlines */}
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-2 mb-3">
                  <Calendar className="w-4 h-4 text-gray-500" />
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Extracted Deadlines
                  </p>
                </div>
                <div className="space-y-2">
                  {extraction.deadlines.map((d, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <div className="w-1.5 h-1.5 bg-black rounded-full flex-shrink-0" />
                      <span className="text-gray-700">{d}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Attachments */}
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-2 mb-3">
                  <Paperclip className="w-4 h-4 text-gray-500" />
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Attachments Detected
                  </p>
                </div>
                <div className="space-y-2">
                  {extraction.attachments.map((a, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <FileText className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                      <span className="text-gray-700 font-mono text-xs">{a}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Sender Identification */}
            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-2 mb-3">
                <User className="w-4 h-4 text-gray-500" />
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Sender Identification
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-gray-900">{extraction.senderName}</span>
                <Badge className={`text-[10px] ${senderTypeLabel[extraction.senderType].color}`}>
                  {senderTypeLabel[extraction.senderType].label}
                </Badge>
              </div>
            </div>

            {/* Suggested Actions */}
            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-2 mb-3">
                <Zap className="w-4 h-4 text-gray-500" />
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Suggested Actions
                </p>
              </div>
              <div className="space-y-2">
                {extraction.suggestedActions.map((action, i) => (
                  <div key={i} className="flex items-center justify-between p-2.5 bg-white rounded-lg border">
                    <span className="text-sm text-gray-700">{action}</span>
                    <Button size="sm" className="h-7 text-xs bg-black hover:bg-gray-800 text-white">
                      Apply
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recently Processed Emails */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="w-5 h-5 text-gray-500" />
            Recently Processed Emails
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">From</th>
                  <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Subject</th>
                  <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Linked Case</th>
                  <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Extracted</th>
                  <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentEmails.map((email) => (
                  <tr key={email.id} className="border-b last:border-0">
                    <td className="py-3">
                      <span className="text-gray-900 text-xs font-mono">{email.from}</span>
                    </td>
                    <td className="py-3">
                      <span className="text-gray-700 text-sm">{email.subject}</span>
                      <div className="text-xs text-gray-400 mt-0.5">{email.date}</div>
                    </td>
                    <td className="py-3">
                      {email.linkedCase !== "—" ? (
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {email.linkedCase}
                        </Badge>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td className="py-3">
                      <span className="text-sm text-gray-600">
                        {email.extractedItems > 0 ? `${email.extractedItems} items` : "—"}
                      </span>
                    </td>
                    <td className="py-3">
                      <Badge
                        className={`text-[10px] ${
                          email.status === "processed"
                            ? "bg-emerald-100 text-emerald-700"
                            : email.status === "pending"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        <span className="flex items-center gap-1">
                          {email.status === "processed" && <CheckCircle className="w-3 h-3" />}
                          {email.status === "pending" && <Clock className="w-3 h-3" />}
                          {email.status === "failed" && <XCircle className="w-3 h-3" />}
                          {email.status.charAt(0).toUpperCase() + email.status.slice(1)}
                        </span>
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
