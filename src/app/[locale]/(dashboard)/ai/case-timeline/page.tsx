"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import {
  Clock,
  FileText,
  Gavel,
  Calendar,
  DollarSign,
  Users,
  AlertCircle,
  CheckCircle,
  Circle,
  Download,
  Sparkles,
  Scale,
  FileDown,
  UserCheck,
  Loader2,
} from "lucide-react";

interface TimelineEvent {
  date: string;
  type: "filed" | "document" | "hearing" | "expert" | "deadline" | "payment";
  title: string;
  description: string;
  status: "completed" | "current" | "upcoming" | "overdue";
  outcome?: string;
}

interface CaseData {
  id: string;
  fileNumber: string;
  subject: string;
  client: string;
  court: string;
  events: TimelineEvent[];
}

const typeIcons: Record<string, typeof FileText> = {
  filed: Scale,
  document: FileText,
  hearing: Gavel,
  expert: UserCheck,
  deadline: Calendar,
  payment: DollarSign,
};

const statusStyles: Record<string, { dot: string; border: string; bg: string; text: string }> = {
  completed: { dot: "bg-emerald-500", border: "border-emerald-200", bg: "bg-emerald-50", text: "text-emerald-700" },
  current: { dot: "bg-blue-500", border: "border-blue-200", bg: "bg-blue-50", text: "text-blue-700" },
  upcoming: { dot: "bg-gray-300", border: "border-gray-200", bg: "bg-gray-50", text: "text-gray-500" },
  overdue: { dot: "bg-red-500", border: "border-red-200", bg: "bg-red-50", text: "text-red-700" },
};

const casesData: CaseData[] = [
  {
    id: "1",
    fileNumber: "CIV-2026-04218",
    subject: "Breach of Construction Contract — Al Reem Island",
    client: "Emirates Construction Group LLC",
    court: "Abu Dhabi Court of First Instance",
    events: [
      { date: "March 12, 2026", type: "filed", title: "Case Filed", description: "Civil claim filed against Horizon Developments PJSC for breach of construction contract valued at AED 48M.", status: "completed" },
      { date: "March 20, 2026", type: "document", title: "Statement of Claim Submitted", description: "47 supporting documents filed including engineering reports, invoices, and variation orders.", status: "completed" },
      { date: "April 5, 2026", type: "payment", title: "Court Filing Fee Paid", description: "Filing fee of AED 40,000 paid (7.5% of AED 14.2M claim, capped at max).", status: "completed" },
      { date: "April 15, 2026", type: "hearing", title: "Preliminary Hearing", description: "Judge reviewed initial pleadings and set case management timeline.", status: "completed", outcome: "Adjourned — both parties to exchange evidence" },
      { date: "April 28, 2026", type: "document", title: "Defense & Counterclaim Filed", description: "Horizon filed statement of defense and AED 3.8M counterclaim for alleged construction defects.", status: "completed" },
      { date: "May 15, 2026", type: "expert", title: "Expert Engineer Appointed", description: "Court appointed independent structural engineer to assess construction defect claims.", status: "current" },
      { date: "May 30, 2026", type: "deadline", title: "Document Disclosure Deadline", description: "Both parties must complete mutual document disclosure by this date.", status: "upcoming" },
      { date: "June 10, 2026", type: "deadline", title: "Reply to Counterclaim Due", description: "ECG must file reply addressing alleged construction defects.", status: "overdue" },
      { date: "June 22, 2026", type: "hearing", title: "First Substantive Hearing", description: "Focus on establishing the payment timeline and reviewing engineering evidence.", status: "upcoming" },
      { date: "July 15, 2026", type: "payment", title: "Expert Fee Payment Due", description: "Estimated expert engineering assessment fee of AED 25,000.", status: "upcoming" },
    ],
  },
  {
    id: "2",
    fileNumber: "LAB-2026-01893",
    subject: "Wrongful Termination — Al Mansoori v. Pinnacle Financial",
    client: "Ahmed bin Khalid Al Mansoori",
    court: "Dubai Labour Court",
    events: [
      { date: "January 10, 2026", type: "filed", title: "MoHRE Complaint Filed", description: "Formal complaint filed with Ministry of Human Resources (Ref: MOHRE-2026-DXB-08412).", status: "completed" },
      { date: "January 15, 2026", type: "hearing", title: "MoHRE Mediation Session", description: "Mediation attempted but employer failed to attend the session.", status: "completed", outcome: "Failed — employer no-show" },
      { date: "January 28, 2026", type: "filed", title: "Labour Court Claim Filed", description: "Total claim of AED 891,500 covering gratuity, arbitrary dismissal, notice period, and bonuses.", status: "completed" },
      { date: "February 15, 2026", type: "document", title: "Evidence Bundle Submitted", description: "Employment contract, payslips, performance reviews, and termination letter filed.", status: "completed" },
      { date: "March 15, 2026", type: "hearing", title: "First Court Hearing", description: "Both parties present. Employer argues legitimate restructuring under Article 42(4).", status: "completed", outcome: "Adjourned for evidence exchange" },
      { date: "April 20, 2026", type: "document", title: "Employer Defense Filed", description: "Pinnacle submitted restructuring documents and board minutes.", status: "completed" },
      { date: "May 10, 2026", type: "deadline", title: "Discovery Response Due", description: "Employer must produce internal restructuring documents.", status: "current" },
      { date: "June 1, 2026", type: "deadline", title: "Final Evidence Deadline", description: "Both parties must submit all remaining evidence.", status: "upcoming" },
      { date: "June 15, 2026", type: "hearing", title: "Second Hearing Scheduled", description: "Court to address the bonus entitlement question and review evidence.", status: "upcoming" },
    ],
  },
  {
    id: "3",
    fileNumber: "DIFC-2026-00347",
    subject: "Arbitral Award Enforcement — Supply Chain Agreement",
    client: "DIFC Investments Ltd",
    court: "DIFC Courts",
    events: [
      { date: "January 8, 2026", type: "filed", title: "Final Arbitral Award Issued", description: "DIAC arbitral tribunal awarded AED 23.7M (AED 18.2M damages + AED 3.8M costs + AED 1.7M interest).", status: "completed" },
      { date: "February 18, 2026", type: "filed", title: "Enforcement Application Filed", description: "Filed with DIFC Courts under Conduit Jurisdiction pathway (JAL Article 7).", status: "completed" },
      { date: "February 25, 2026", type: "payment", title: "DIFC Court Fee Paid", description: "Court filing fee of AED 15,000 plus 1% enforcement fee paid.", status: "completed" },
      { date: "March 5, 2026", type: "hearing", title: "Ex Parte Freezing Order", description: "Court issued freezing order on respondent's DIFC bank accounts.", status: "completed", outcome: "Granted — accounts frozen" },
      { date: "March 20, 2026", type: "document", title: "Challenge to Freezing Order", description: "Global Logistics FZE filed challenge to the ex parte freezing order.", status: "completed" },
      { date: "April 15, 2026", type: "hearing", title: "Freezing Order Challenge Hearing", description: "Court heard respondent's challenge to the freezing order.", status: "completed", outcome: "Dismissed — freezing order upheld" },
      { date: "May 1, 2026", type: "expert", title: "Forensic Accountant Engaged", description: "Appointed to trace additional assets of Global Logistics FZE in the UAE.", status: "current" },
      { date: "May 20, 2026", type: "document", title: "Asset Report Filed", description: "Forensic accountant report on respondent's UAE-wide assets.", status: "upcoming" },
      { date: "June 8, 2026", type: "hearing", title: "Enforcement Hearing", description: "Main enforcement hearing to present award, evidence of non-compliance, and asset details.", status: "upcoming" },
      { date: "June 30, 2026", type: "deadline", title: "Parallel Ratification Deadline", description: "File ratification with Dubai Courts for JAFZA warehouse and vehicle fleet.", status: "upcoming" },
    ],
  },
  {
    id: "4",
    fileNumber: "COM-2025-09741",
    subject: "Commercial Agency Termination — Distribution Rights",
    client: "Gulf Trading & Distribution FZCO",
    court: "Dubai Court of First Instance",
    events: [
      { date: "November 5, 2025", type: "filed", title: "Case Filed", description: "Claim filed for wrongful termination of exclusive distribution agreement valued at AED 12M annually.", status: "completed" },
      { date: "November 20, 2025", type: "document", title: "Agency Agreement Submitted", description: "Original agency agreement, MOE registration, and correspondence filed as evidence.", status: "completed" },
      { date: "December 10, 2025", type: "hearing", title: "First Hearing", description: "Case management conference held. Both parties ordered to submit evidence.", status: "completed", outcome: "Adjourned for evidence exchange" },
      { date: "January 15, 2026", type: "payment", title: "Expert Fee Deposit", description: "AED 15,000 deposited for court-appointed commercial expert.", status: "completed" },
      { date: "February 8, 2026", type: "expert", title: "Commercial Expert Appointed", description: "Expert to assess damages from premature termination of agency.", status: "completed" },
      { date: "March 25, 2026", type: "document", title: "Expert Report Filed", description: "Commercial expert estimated losses at AED 8.5M over remaining contract term.", status: "completed" },
      { date: "April 10, 2026", type: "deadline", title: "Response to Expert Report", description: "Both parties must submit comments on the expert report.", status: "overdue" },
      { date: "May 5, 2026", type: "hearing", title: "Second Hearing", description: "Review of expert report and party submissions.", status: "current", outcome: "Pending" },
      { date: "June 20, 2026", type: "hearing", title: "Final Arguments Hearing", description: "Both parties to present closing arguments.", status: "upcoming" },
    ],
  },
  {
    id: "5",
    fileNumber: "CIV-2026-05612",
    subject: "Property Handover Delay — JVC Unit 1204",
    client: "Sara Mohammed Al Hashimi",
    court: "Dubai Real Estate Court",
    events: [
      { date: "April 3, 2026", type: "filed", title: "Case Filed with RERA", description: "Complaint filed for delayed handover of off-plan property in Jumeirah Village Circle.", status: "completed" },
      { date: "April 10, 2026", type: "document", title: "SPA & Payment Proof Filed", description: "Sale and Purchase Agreement, payment receipts (AED 2.1M paid), and promised delivery date evidence.", status: "completed" },
      { date: "April 18, 2026", type: "payment", title: "RERA Filing Fee Paid", description: "Filing fee of AED 500 paid to Dubai Land Department.", status: "completed" },
      { date: "April 25, 2026", type: "hearing", title: "RERA Mediation", description: "Initial mediation attempt at RERA dispute resolution center.", status: "completed", outcome: "No settlement — developer offered only 6-month extension" },
      { date: "May 5, 2026", type: "filed", title: "Real Estate Court Claim Filed", description: "Formal claim filed seeking contract cancellation and full refund plus compensation.", status: "completed" },
      { date: "May 12, 2026", type: "hearing", title: "Preliminary Hearing", description: "Court reviewed the case and ordered developer to respond within 15 days.", status: "current", outcome: "Developer ordered to file defense" },
      { date: "May 27, 2026", type: "deadline", title: "Developer Response Due", description: "Developer must file defense and any counterclaim.", status: "upcoming" },
      { date: "June 5, 2026", type: "expert", title: "Property Valuation Expert", description: "Court may appoint valuer to assess current market value vs. SPA price.", status: "upcoming" },
      { date: "June 20, 2026", type: "hearing", title: "Second Hearing", description: "Review of developer's defense and potential settlement discussion.", status: "upcoming" },
      { date: "July 10, 2026", type: "deadline", title: "Final Submission Deadline", description: "All evidence and legal memoranda must be submitted.", status: "upcoming" },
    ],
  },
];

export default function CaseTimelinePage() {
  const [selectedCaseId, setSelectedCaseId] = useState<string>("");
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);

  const selectedCase = casesData.find((c) => c.id === selectedCaseId);

  const handleGenerate = () => {
    if (!selectedCaseId) return;
    setGenerating(true);
    setGenerated(false);
    setTimeout(() => {
      setGenerating(false);
      setGenerated(true);
    }, 2000);
  };

  const handleCaseChange = (val: string | null) => {
    setSelectedCaseId(val ?? "");
    setGenerated(false);
    setGenerating(false);
  };

  const statusCounts = selectedCase
    ? {
        completed: selectedCase.events.filter((e) => e.status === "completed").length,
        current: selectedCase.events.filter((e) => e.status === "current").length,
        upcoming: selectedCase.events.filter((e) => e.status === "upcoming").length,
        overdue: selectedCase.events.filter((e) => e.status === "overdue").length,
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded flex items-center justify-center">
            <Clock className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Case Timeline Generator</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Generate a visual timeline of all events for any case
            </p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider">
            Select Case
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <Select value={selectedCaseId} onValueChange={handleCaseChange}>
                <SelectTrigger className="w-full h-10">
                  <SelectValue placeholder="Choose a case to generate timeline..." />
                </SelectTrigger>
                <SelectContent>
                  {casesData.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.fileNumber} — {c.subject}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleGenerate}
              disabled={!selectedCaseId || generating}
              className="gap-2 bg-black hover:bg-gray-800 text-white"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {generating ? "Generating..." : "Generate Timeline"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {generating && (
        <Card>
          <CardContent className="py-16 flex flex-col items-center justify-center">
            <div className="w-16 h-16 bg-black rounded flex items-center justify-center mb-6 animate-pulse">
              <Clock className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Generating Timeline...</h3>
            <p className="text-sm text-gray-500">
              {selectedCase?.fileNumber} — {selectedCase?.subject}
            </p>
          </CardContent>
        </Card>
      )}

      {generated && selectedCase && statusCounts && (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">{selectedCase.subject}</h2>
              <p className="text-sm text-gray-500">
                {selectedCase.fileNumber} · {selectedCase.client} · {selectedCase.court}
              </p>
            </div>
            <Button variant="outline" className="gap-2">
              <FileDown className="w-4 h-4" />
              Export Timeline as PDF
            </Button>
          </div>

          <div className="grid grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
                <div>
                  <p className="text-2xl font-bold">{statusCounts.completed}</p>
                  <p className="text-xs text-gray-500">Completed</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-blue-500" />
                <div>
                  <p className="text-2xl font-bold">{statusCounts.current}</p>
                  <p className="text-xs text-gray-500">Current</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-gray-300" />
                <div>
                  <p className="text-2xl font-bold">{statusCounts.upcoming}</p>
                  <p className="text-xs text-gray-500">Upcoming</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <div>
                  <p className="text-2xl font-bold">{statusCounts.overdue}</p>
                  <p className="text-xs text-gray-500">Overdue</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-5 h-5 text-gray-500" />
                Case Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative">
                {selectedCase.events.map((event, i) => {
                  const Icon = typeIcons[event.type];
                  const style = statusStyles[event.status];
                  return (
                    <div key={i} className="relative flex gap-6 pb-8 last:pb-0">
                      {i < selectedCase.events.length - 1 && (
                        <div className="absolute left-5 top-12 bottom-0 w-px bg-gray-200" />
                      )}
                      <div className="flex flex-col items-center flex-shrink-0">
                        <div
                          className={`w-10 h-10 rounded flex items-center justify-center border-2 ${style.border} ${style.bg}`}
                        >
                          <Icon className={`w-5 h-5 ${style.text}`} />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0 pt-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-gray-900">
                            {event.title}
                          </span>
                          <Badge
                            className={`text-[10px] px-1.5 py-0 ${
                              event.status === "completed"
                                ? "bg-emerald-100 text-emerald-700"
                                : event.status === "current"
                                ? "bg-blue-100 text-blue-700"
                                : event.status === "overdue"
                                ? "bg-red-100 text-red-700"
                                : "bg-gray-100 text-gray-500"
                            }`}
                          >
                            {event.status === "completed"
                              ? "Completed"
                              : event.status === "current"
                              ? "In Progress"
                              : event.status === "overdue"
                              ? "Overdue"
                              : "Upcoming"}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {event.type}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-400 font-mono mt-1">{event.date}</p>
                        <p className="text-sm text-gray-600 mt-1 leading-relaxed">
                          {event.description}
                        </p>
                        {event.outcome && (
                          <div className="mt-2 flex items-center gap-2 text-xs">
                            <span className="font-medium text-gray-500">Outcome:</span>
                            <span className="text-gray-700">{event.outcome}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
