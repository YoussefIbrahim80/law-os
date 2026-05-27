"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  CalendarClock,
  AlertTriangle,
  CheckCircle,
  Clock,
  TrendingUp,
  BarChart3,
  Sparkles,
  ChevronRight,
  Scale,
  Gavel,
  Users,
  Activity,
  AlertCircle,
} from "lucide-react";

interface CaseOption {
  id: string;
  fileNumber: string;
  subject: string;
  client: string;
  court: string;
  type: string;
  lastHearing: string;
}

interface HearingEvent {
  date: string;
  label: string;
  isPast: boolean;
}

interface ActiveCaseRow {
  caseNumber: string;
  subject: string;
  lastHearing: string;
  predictedNext: string;
  daysSinceLast: number;
  risk: "stalling" | "on-track" | "ahead";
}

const dummyCases: CaseOption[] = [
  {
    id: "1",
    fileNumber: "COM-2026-03421",
    subject: "Breach of Supply Agreement — Dubai Silicon Oasis",
    client: "Gulf Logistics FZCO",
    court: "Dubai Court of First Instance",
    type: "Commercial",
    lastHearing: "April 28, 2026",
  },
  {
    id: "2",
    fileNumber: "CIV-2026-01892",
    subject: "Construction Defects — Marina Tower Unit 1504",
    client: "Fatima Al Zaabi",
    court: "Abu Dhabi Court of First Instance",
    type: "Civil",
    lastHearing: "May 5, 2026",
  },
  {
    id: "3",
    fileNumber: "LAB-2025-08734",
    subject: "Unpaid End-of-Service Benefits — DIFC Employee",
    client: "James Richardson",
    court: "DIFC Courts",
    type: "Labour",
    lastHearing: "March 14, 2026",
  },
  {
    id: "4",
    fileNumber: "COM-2025-11290",
    subject: "Partnership Dissolution — JLT Free Zone Entity",
    client: "Al Mazroui Trading LLC",
    court: "Dubai Court of First Instance",
    type: "Commercial",
    lastHearing: "February 20, 2026",
  },
  {
    id: "5",
    fileNumber: "RE-2026-00456",
    subject: "Off-Plan Property Cancellation — Yas Island Villa",
    client: "Mohammed bin Rashid Al Ketbi",
    court: "Abu Dhabi Real Estate Court",
    type: "Real Estate",
    lastHearing: "May 12, 2026",
  },
];

const timelineData: Record<string, HearingEvent[]> = {
  "1": [
    { date: "Jan 15, 2026", label: "Filing & Registration", isPast: true },
    { date: "Feb 10, 2026", label: "First Hearing", isPast: true },
    { date: "Mar 18, 2026", label: "Evidence Submission", isPast: true },
    { date: "Apr 28, 2026", label: "Expert Report Review", isPast: true },
    { date: "May 28, 2026", label: "Counter-Evidence (Predicted)", isPast: false },
    { date: "Jun 22, 2026", label: "Final Arguments (Predicted)", isPast: false },
    { date: "Jul 15, 2026", label: "Judgment (Predicted)", isPast: false },
  ],
  "2": [
    { date: "Dec 8, 2025", label: "Filing & Registration", isPast: true },
    { date: "Jan 20, 2026", label: "First Hearing", isPast: true },
    { date: "Mar 3, 2026", label: "Site Inspection Report", isPast: true },
    { date: "May 5, 2026", label: "Expert Testimony", isPast: true },
    { date: "Jun 9, 2026", label: "Rebuttal (Predicted)", isPast: false },
    { date: "Jul 14, 2026", label: "Final Hearing (Predicted)", isPast: false },
  ],
  "3": [
    { date: "Oct 5, 2025", label: "Filing & Registration", isPast: true },
    { date: "Nov 18, 2025", label: "First Hearing", isPast: true },
    { date: "Jan 9, 2026", label: "Document Disclosure", isPast: true },
    { date: "Mar 14, 2026", label: "Witness Statements", isPast: true },
    { date: "Jun 2, 2026", label: "Cross-Examination (Predicted)", isPast: false },
    { date: "Jul 20, 2026", label: "Closing Arguments (Predicted)", isPast: false },
    { date: "Sep 1, 2026", label: "Judgment (Predicted)", isPast: false },
  ],
  "4": [
    { date: "Aug 12, 2025", label: "Filing & Registration", isPast: true },
    { date: "Sep 30, 2025", label: "First Hearing", isPast: true },
    { date: "Nov 25, 2025", label: "Mediation Attempt", isPast: true },
    { date: "Feb 20, 2026", label: "Valuation Report", isPast: true },
    { date: "Jun 15, 2026", label: "Asset Division Hearing (Predicted)", isPast: false },
    { date: "Aug 10, 2026", label: "Final Order (Predicted)", isPast: false },
  ],
  "5": [
    { date: "Feb 1, 2026", label: "Filing & Registration", isPast: true },
    { date: "Mar 10, 2026", label: "First Hearing", isPast: true },
    { date: "Apr 22, 2026", label: "Developer Response", isPast: true },
    { date: "May 12, 2026", label: "RERA Report Review", isPast: true },
    { date: "Jun 5, 2026", label: "Settlement Conference (Predicted)", isPast: false },
    { date: "Jun 30, 2026", label: "Final Hearing (Predicted)", isPast: false },
  ],
};

const predictionDetails: Record<
  string,
  { nextHearing: string; confidence: number; resolutionRange: string; avgDays: number; judgeSchedule: string; backlog: string }
> = {
  "1": { nextHearing: "May 28, 2026", confidence: 84, resolutionRange: "Jul 10 – Aug 5, 2026", avgDays: 28, judgeSchedule: "Hearings every 3–4 weeks", backlog: "142 pending cases in this circuit" },
  "2": { nextHearing: "Jun 9, 2026", confidence: 78, resolutionRange: "Jul 5 – Aug 20, 2026", avgDays: 35, judgeSchedule: "Hearings every 4–5 weeks", backlog: "198 pending cases in this circuit" },
  "3": { nextHearing: "Jun 2, 2026", confidence: 71, resolutionRange: "Aug 15 – Sep 30, 2026", avgDays: 42, judgeSchedule: "Hearings every 5–6 weeks", backlog: "87 pending cases in this circuit" },
  "4": { nextHearing: "Jun 15, 2026", confidence: 65, resolutionRange: "Jul 28 – Sep 15, 2026", avgDays: 52, judgeSchedule: "Hearings every 6–8 weeks", backlog: "163 pending cases in this circuit" },
  "5": { nextHearing: "Jun 5, 2026", confidence: 89, resolutionRange: "Jun 25 – Jul 20, 2026", avgDays: 22, judgeSchedule: "Hearings every 2–3 weeks", backlog: "74 pending cases in this circuit" },
};

const activeCases: ActiveCaseRow[] = [
  { caseNumber: "COM-2026-03421", subject: "Breach of Supply Agreement", lastHearing: "Apr 28, 2026", predictedNext: "May 28, 2026", daysSinceLast: 24, risk: "on-track" },
  { caseNumber: "CIV-2026-01892", subject: "Construction Defects — Marina Tower", lastHearing: "May 5, 2026", predictedNext: "Jun 9, 2026", daysSinceLast: 17, risk: "on-track" },
  { caseNumber: "LAB-2025-08734", subject: "Unpaid End-of-Service Benefits", lastHearing: "Mar 14, 2026", predictedNext: "Jun 2, 2026", daysSinceLast: 69, risk: "stalling" },
  { caseNumber: "COM-2025-11290", subject: "Partnership Dissolution — JLT", lastHearing: "Feb 20, 2026", predictedNext: "Jun 15, 2026", daysSinceLast: 91, risk: "stalling" },
  { caseNumber: "RE-2026-00456", subject: "Off-Plan Property Cancellation", lastHearing: "May 12, 2026", predictedNext: "Jun 5, 2026", daysSinceLast: 10, risk: "ahead" },
];

export default function DeadlinePredictorPage() {
  const pathname = usePathname();
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzed, setAnalyzed] = useState(false);

  const handleSelectCase = (caseId: string) => {
    setSelectedCaseId(caseId);
    setAnalyzing(true);
    setAnalyzed(false);
    setTimeout(() => {
      setAnalyzing(false);
      setAnalyzed(true);
    }, 1800);
  };

  const selectedCase = dummyCases.find((c) => c.id === selectedCaseId);
  const timeline = selectedCaseId ? timelineData[selectedCaseId] : null;
  const prediction = selectedCaseId ? predictionDetails[selectedCaseId] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <CalendarClock className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Smart Deadline Predictor</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Analyzes hearing data to predict adjournment dates and case resolution timelines
            </p>
          </div>
        </div>
      </div>

      {/* Case Selector */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider">
            Select a Case to Analyze
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="px-4 pb-4 space-y-1">
            {dummyCases.map((c) => (
              <button
                key={c.id}
                onClick={() => handleSelectCase(c.id)}
                className={`w-full flex items-center gap-4 p-3.5 rounded-lg text-left transition-all ${
                  selectedCaseId === c.id
                    ? "bg-black text-white"
                    : "hover:bg-gray-50 border border-transparent hover:border-gray-200"
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    selectedCaseId === c.id ? "bg-white/20" : "bg-gray-100"
                  }`}
                >
                  <Scale
                    className={`w-4 h-4 ${selectedCaseId === c.id ? "text-white" : "text-gray-500"}`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-mono ${
                        selectedCaseId === c.id ? "text-gray-300" : "text-gray-400"
                      }`}
                    >
                      {c.fileNumber}
                    </span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        selectedCaseId === c.id ? "border-white/30 text-gray-300" : ""
                      }`}
                    >
                      {c.type}
                    </Badge>
                  </div>
                  <div
                    className={`text-sm font-medium truncate mt-0.5 ${
                      selectedCaseId === c.id ? "text-white" : "text-gray-900"
                    }`}
                  >
                    {c.subject}
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      selectedCaseId === c.id ? "text-gray-400" : "text-gray-500"
                    }`}
                  >
                    {c.client} · {c.court} · Last hearing: {c.lastHearing}
                  </div>
                </div>
                <ChevronRight
                  className={`w-4 h-4 flex-shrink-0 ${
                    selectedCaseId === c.id ? "text-gray-400" : "text-gray-300"
                  }`}
                />
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Analyzing State */}
      {analyzing && (
        <Card>
          <CardContent className="py-16 flex flex-col items-center justify-center">
            <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Analyzing Hearing Patterns...</h3>
            <p className="text-sm text-gray-500">
              {selectedCase?.fileNumber} — {selectedCase?.subject}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Prediction Results */}
      {analyzed && prediction && timeline && selectedCase && (
        <>
          {/* Stats Row */}
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-gray-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Avg. Adjournment Days</p>
                    <p className="text-xl font-bold">{prediction.avgDays} days</p>
                    <p className="text-[11px] text-gray-400">For {selectedCase.type} cases</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                    <Gavel className="w-5 h-5 text-gray-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Judge&apos;s Schedule</p>
                    <p className="text-sm font-semibold mt-0.5">{prediction.judgeSchedule}</p>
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
                    <p className="text-xs text-gray-500">Court Backlog</p>
                    <p className="text-sm font-semibold mt-0.5">{prediction.backlog}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Timeline + Next Hearing */}
          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-8">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Activity className="w-5 h-5 text-gray-500" />
                    Predicted Timeline
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="relative pl-6">
                    {timeline.map((event, i) => (
                      <div key={i} className="relative pb-6 last:pb-0">
                        {i < timeline.length - 1 && (
                          <div
                            className={`absolute left-[-17px] top-3 w-px h-full ${
                              event.isPast && timeline[i + 1]?.isPast
                                ? "bg-black"
                                : "border-l border-dashed border-gray-300"
                            }`}
                          />
                        )}
                        <div className="flex items-start gap-4">
                          <div
                            className={`absolute left-[-21px] top-1.5 w-2.5 h-2.5 rounded-full border-2 ${
                              event.isPast
                                ? "bg-black border-black"
                                : "bg-white border-gray-400"
                            }`}
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-3">
                              <span className={`text-sm font-medium ${event.isPast ? "text-gray-900" : "text-gray-500"}`}>
                                {event.label}
                              </span>
                              {!event.isPast && (
                                <Badge variant="outline" className="text-[10px] border-dashed">
                                  Predicted
                                </Badge>
                              )}
                            </div>
                            <span className={`text-xs ${event.isPast ? "text-gray-500" : "text-gray-400"}`}>
                              {event.date}
                            </span>
                          </div>
                          {event.isPast && (
                            <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="col-span-4 space-y-4">
              <Card className="border-black">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-gray-500">Next Hearing Prediction</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">{prediction.nextHearing}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-black rounded-full transition-all"
                        style={{ width: `${prediction.confidence}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-gray-600">{prediction.confidence}%</span>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1">Confidence level</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-gray-500">Estimated Resolution</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-lg font-bold">{prediction.resolutionRange}</p>
                  <p className="text-xs text-gray-400 mt-1">Based on current trajectory</p>
                </CardContent>
              </Card>

              {activeCases.find((c) => c.caseNumber === selectedCase.fileNumber)?.risk === "stalling" && (
                <Card className="border-amber-300 bg-amber-50/50">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-amber-800">Stalling Warning</p>
                        <p className="text-xs text-amber-700 mt-1">
                          This case shows no meaningful progress in over 60 days. Consider filing a motion to expedite.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>

          {/* Active Cases Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-5 h-5 text-gray-500" />
                Active Cases Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Case</th>
                      <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Last Hearing</th>
                      <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Predicted Next</th>
                      <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Days Since Activity</th>
                      <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">Risk Flag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeCases.map((row, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="py-3">
                          <div className="font-medium text-gray-900">{row.subject}</div>
                          <div className="text-xs text-gray-400 font-mono">{row.caseNumber}</div>
                        </td>
                        <td className="py-3 text-gray-600">{row.lastHearing}</td>
                        <td className="py-3 text-gray-600">{row.predictedNext}</td>
                        <td className="py-3">
                          <span className={`font-medium ${row.daysSinceLast > 60 ? "text-red-600" : "text-gray-700"}`}>
                            {row.daysSinceLast} days
                          </span>
                        </td>
                        <td className="py-3">
                          <Badge
                            className={`text-[10px] ${
                              row.risk === "stalling"
                                ? "bg-red-100 text-red-700"
                                : row.risk === "ahead"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-blue-100 text-blue-700"
                            }`}
                          >
                            {row.risk === "stalling" ? "Stalling" : row.risk === "ahead" ? "Ahead" : "On Track"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* AI Explanation */}
          <Card className="bg-gray-50">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900 mb-1">AI Analysis</p>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Based on 47 similar {selectedCase.type.toLowerCase()} cases in {selectedCase.court}, the average time between hearings is {prediction.avgDays} days. The assigned judge typically schedules {prediction.judgeSchedule.toLowerCase()}. Considering the current court backlog of {prediction.backlog.toLowerCase()}, I predict the next hearing will be on <span className="font-semibold">{prediction.nextHearing}</span> with {prediction.confidence}% confidence. The estimated case resolution window is <span className="font-semibold">{prediction.resolutionRange}</span>.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
