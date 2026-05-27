"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  FileText,
  Sparkles,
  Plus,
  Send,
  Clock,
  CheckCircle,
  Users,
  Calendar,
  Link2,
  ChevronRight,
  Loader2,
  Mic,
  ListChecks,
  MessageSquare,
} from "lucide-react";

interface ActionItem {
  task: string;
  assignee: string;
  deadline: string;
}

interface Meeting {
  id: string;
  client: string;
  caseRef: string;
  date: string;
  attendees: string;
  notes: string;
  summarized: boolean;
  summary?: {
    keyPoints: string[];
    actionItems: ActionItem[];
    clientDecisions: string[];
    followUp: string;
  };
}

const initialMeetings: Meeting[] = [
  {
    id: "1",
    client: "Emirates Construction Group LLC",
    caseRef: "CIV-2026-04218",
    date: "May 18, 2026",
    attendees: "Mr. Khalid Al Mazroui (Client CEO), Adv. Fatima Al Shamsi, Adv. Omar Hassan",
    notes:
      "Discussed the progress of the construction contract dispute against Horizon Developments. Client expressed urgency in resolving the matter before Q3 due to cash flow requirements. Reviewed the expert engineer's preliminary findings which support ECG's position on completion percentage. Client authorized proceeding with an interim payment application for the undisputed AED 8.6M portion. Discussed strategy for responding to the counterclaim — client confirmed no construction defects at the disputed locations and will provide additional photographic evidence from site inspections. Client raised concerns about legal costs and requested a revised fee estimate for the remainder of the litigation.",
    summarized: true,
    summary: {
      keyPoints: [
        "Expert engineer's preliminary report supports ECG's 78% completion claim",
        "Client prioritizes resolution before Q3 2026 due to cash flow constraints",
        "Interim payment application strategy approved for undisputed AED 8.6M",
        "Additional photographic evidence from site inspections to be provided within 7 days",
        "Client requested updated fee estimate for remaining litigation phases",
      ],
      actionItems: [
        { task: "File interim payment application under FIDIC Clause 14.8", assignee: "Adv. Fatima Al Shamsi", deadline: "May 25, 2026" },
        { task: "Prepare response to counterclaim with photographic evidence", assignee: "Adv. Omar Hassan", deadline: "June 5, 2026" },
        { task: "Send revised fee estimate to client", assignee: "Adv. Fatima Al Shamsi", deadline: "May 22, 2026" },
        { task: "Coordinate with expert engineer for final report submission", assignee: "Adv. Omar Hassan", deadline: "May 28, 2026" },
      ],
      clientDecisions: [
        "Authorized filing of interim payment application for AED 8.6M",
        "Approved strategy of contesting all counterclaim allegations",
        "Decided against settlement discussions at this stage",
      ],
      followUp: "Schedule follow-up meeting after interim payment application is filed, estimated for the week of May 26–30, 2026.",
    },
  },
  {
    id: "2",
    client: "Ahmed bin Khalid Al Mansoori",
    caseRef: "LAB-2026-01893",
    date: "May 14, 2026",
    attendees: "Mr. Ahmed Al Mansoori (Client), Adv. Layla Abdulrahman",
    notes:
      "Reviewed the employer's defense claiming restructuring. Client confirmed he was the only person terminated in his department. Discussed the board-approved bonus claim and client provided email confirmation from HR director acknowledging the AED 180,000 bonus. Explained the court timeline and potential outcomes. Client instructed to proceed with the full claim and reject any settlement below AED 750,000.",
    summarized: true,
    summary: {
      keyPoints: [
        "Client was the sole employee terminated in his department — undermines restructuring defense",
        "HR director email confirms board approval of AED 180,000 bonus before termination",
        "Non-compete clause analysis suggests it may be unenforceable due to excessive geographic scope",
        "Court timeline estimated at 3–4 more months until judgment",
        "Client's minimum acceptable settlement is AED 750,000",
      ],
      actionItems: [
        { task: "Submit HR director email as additional evidence", assignee: "Adv. Layla Abdulrahman", deadline: "May 20, 2026" },
        { task: "Prepare motion requesting employer's full restructuring plan", assignee: "Adv. Layla Abdulrahman", deadline: "May 25, 2026" },
        { task: "Draft settlement authority letter with AED 750,000 minimum", assignee: "Adv. Layla Abdulrahman", deadline: "May 18, 2026" },
      ],
      clientDecisions: [
        "Instructed to proceed with full claim of AED 891,500",
        "Set minimum settlement threshold at AED 750,000",
        "Authorized challenging the non-compete clause",
      ],
      followUp: "Next meeting after the June 1 evidence submission deadline to review the employer's response.",
    },
  },
  {
    id: "3",
    client: "DIFC Investments Ltd",
    caseRef: "DIFC-2026-00347",
    date: "May 10, 2026",
    attendees: "Ms. Sarah Williams (GC), Mr. Ravi Mehta (CFO), Adv. Mohammed Al Khatib, Adv. James Cooper",
    notes:
      "Enforcement hearing preparation meeting. Reviewed forensic accountant's preliminary asset tracing results. Identified additional assets in JAFZA and RAK FTZ. Discussed parallel ratification strategy for Dubai onshore courts. GC approved filing the ratification application immediately. CFO confirmed the recovery threshold for cost-benefit analysis. Discussed post-judgment interest calculation methodology.",
    summarized: true,
    summary: {
      keyPoints: [
        "Forensic accountant identified additional assets: JAFZA warehouse (AED 12M) and RAK FTZ office (AED 3.5M)",
        "Respondent's total identifiable assets now estimated at AED 28.7M, exceeding the AED 23.7M award",
        "Parallel ratification in Dubai Courts will target JAFZA assets specifically",
        "Post-judgment interest at DIFC statutory rate of 9% p.a. adds approximately AED 1.07M per year",
        "CFO set minimum recovery threshold at 85% of award value for continued enforcement",
      ],
      actionItems: [
        { task: "File parallel ratification application with Dubai Courts", assignee: "Adv. Mohammed Al Khatib", deadline: "May 15, 2026" },
        { task: "Prepare enforcement hearing bundle with updated asset report", assignee: "Adv. James Cooper", deadline: "June 1, 2026" },
        { task: "Calculate post-judgment interest to date for the enforcement hearing", assignee: "Adv. James Cooper", deadline: "June 5, 2026" },
      ],
      clientDecisions: [
        "Approved immediate filing of parallel ratification in Dubai Courts",
        "Set minimum recovery threshold at 85% of total award value",
        "Authorized engaging a second forensic accountant for RAK FTZ assets",
      ],
      followUp: "Pre-hearing strategy meeting scheduled for June 5, 2026, three days before the enforcement hearing.",
    },
  },
  {
    id: "4",
    client: "Sara Mohammed Al Hashimi",
    caseRef: "CIV-2026-05612",
    date: "May 8, 2026",
    attendees: "Ms. Sara Al Hashimi (Client), Adv. Noura Al Falasi",
    notes:
      "Initial case strategy meeting for the property handover delay claim. Client paid AED 2.1M of AED 2.8M total SPA price. Handover was promised for March 2025 but has not occurred. Developer offered a 6-month extension at RERA mediation which client rejected. Discussed options: cancellation with full refund vs. specific performance. Client prefers cancellation and reinvestment elsewhere. Reviewed similar RERA precedents showing 90% refund success rate for delays exceeding 12 months.",
    summarized: true,
    summary: {
      keyPoints: [
        "Client paid AED 2.1M of AED 2.8M SPA price — 75% paid",
        "Handover delay exceeds 14 months (promised March 2025, still not delivered)",
        "RERA mediation failed — developer's 6-month extension offer was rejected",
        "Similar RERA cases show 90% success rate for full refund on delays exceeding 12 months",
        "Client prefers cancellation and refund over specific performance",
      ],
      actionItems: [
        { task: "File formal claim with Dubai Real Estate Court seeking cancellation", assignee: "Adv. Noura Al Falasi", deadline: "May 12, 2026" },
        { task: "Prepare SPA payment proof bundle and correspondence history", assignee: "Adv. Noura Al Falasi", deadline: "May 10, 2026" },
        { task: "Research 3 most recent RERA precedents for delays >12 months", assignee: "Adv. Noura Al Falasi", deadline: "May 15, 2026" },
      ],
      clientDecisions: [
        "Chose cancellation and full refund as the primary remedy sought",
        "Rejected developer's 6-month extension offer",
        "Authorized adding a claim for compensation for alternative rental costs",
      ],
      followUp: "Meeting after court filing to review the developer's response, expected within 15 days of service.",
    },
  },
  {
    id: "5",
    client: "Gulf Trading & Distribution FZCO",
    caseRef: "COM-2025-09741",
    date: "May 2, 2026",
    attendees: "Mr. Hassan Al Mazroui (Managing Director), Adv. Fatima Al Shamsi",
    notes:
      "Reviewed expert report valuing agency losses at AED 8.5M. Client satisfied with the expert's methodology but concerned about timeline. Discussed the possibility of settlement given the strong expert report. Client willing to consider settlement at AED 7M or above. Need to prepare response to the expert report and file closing submissions.",
    summarized: true,
    summary: {
      keyPoints: [
        "Expert report values agency termination losses at AED 8.5M over remaining contract term",
        "Expert used discounted cash flow methodology with 12% discount rate",
        "Client finds the valuation methodology sound and defensible",
        "Case is approaching final arguments stage — estimated 2–3 months to judgment",
        "Settlement may be strategic given strong expert report leverage",
      ],
      actionItems: [
        { task: "Prepare written comments supporting the expert report", assignee: "Adv. Fatima Al Shamsi", deadline: "May 10, 2026" },
        { task: "Draft settlement offer letter at AED 7.5M as opening position", assignee: "Adv. Fatima Al Shamsi", deadline: "May 8, 2026" },
        { task: "Begin preparing closing submissions for June 20 hearing", assignee: "Adv. Fatima Al Shamsi", deadline: "June 10, 2026" },
      ],
      clientDecisions: [
        "Authorized settlement discussions with minimum threshold of AED 7M",
        "Approved opening settlement position at AED 7.5M",
        "Agreed to proceed with final hearing if settlement fails",
      ],
      followUp: "Follow-up call after settlement offer response, expected within 10 business days.",
    },
  },
];

export default function MeetingNotesPage() {
  const [meetings, setMeetings] = useState<Meeting[]>(initialMeetings);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [newDialogOpen, setNewDialogOpen] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [sendConfirm, setSendConfirm] = useState(false);

  const [newMeeting, setNewMeeting] = useState({
    client: "",
    caseRef: "",
    date: "",
    attendees: "",
  });

  const handleCreateMeeting = () => {
    if (!newMeeting.client || !newMeeting.date) return;
    const meeting: Meeting = {
      id: String(meetings.length + 1),
      client: newMeeting.client,
      caseRef: newMeeting.caseRef,
      date: newMeeting.date,
      attendees: newMeeting.attendees,
      notes: "",
      summarized: false,
    };
    setMeetings([meeting, ...meetings]);
    setSelectedMeeting(meeting);
    setNewDialogOpen(false);
    setNewMeeting({ client: "", caseRef: "", date: "", attendees: "" });
  };

  const handleNotesChange = (notes: string) => {
    if (!selectedMeeting) return;
    const updated = { ...selectedMeeting, notes };
    setSelectedMeeting(updated);
    setMeetings((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleSummarize = () => {
    if (!selectedMeeting) return;
    setSummarizing(true);
    setTimeout(() => {
      const updated: Meeting = {
        ...selectedMeeting,
        summarized: true,
        summary: {
          keyPoints: [
            "Reviewed current case status and recent court developments",
            "Discussed evidence strategy and upcoming filing deadlines",
            "Assessed settlement prospects based on available evidence",
            "Identified key risks and mitigation strategies",
            "Agreed on next steps and resource allocation",
          ],
          actionItems: [
            { task: "Prepare and file updated evidence bundle with court", assignee: "Lead Counsel", deadline: "Within 7 days" },
            { task: "Draft correspondence to opposing counsel regarding settlement", assignee: "Associate", deadline: "Within 5 days" },
            { task: "Schedule follow-up client meeting to review progress", assignee: "Paralegal", deadline: "Within 14 days" },
            { task: "Update case risk assessment based on new developments", assignee: "Lead Counsel", deadline: "Within 3 days" },
          ],
          clientDecisions: [
            "Approved the proposed litigation strategy going forward",
            "Authorized settlement discussions within the agreed range",
            "Confirmed availability for upcoming court hearing",
          ],
          followUp:
            "Schedule a follow-up meeting within two weeks to review progress on action items and any new case developments.",
        },
      };
      setSelectedMeeting(updated);
      setMeetings((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setSummarizing(false);
    }, 2500);
  };

  const handleSendSummary = () => {
    setSendConfirm(true);
    setTimeout(() => setSendConfirm(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded flex items-center justify-center">
            <Mic className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Meeting Notes</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Record client meetings and generate AI-powered summaries with action items
            </p>
          </div>
        </div>
        <Button
          onClick={() => setNewDialogOpen(true)}
          className="gap-2 bg-black hover:bg-gray-800 text-white"
        >
          <Plus className="w-4 h-4" />
          New Meeting
        </Button>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider">
                Past Meetings
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="px-4 pb-4 space-y-1">
                {meetings.map((meeting) => (
                  <button
                    key={meeting.id}
                    onClick={() => {
                      setSelectedMeeting(meeting);
                      setSendConfirm(false);
                    }}
                    className={`w-full flex items-center gap-3 p-3 rounded text-left transition-all ${
                      selectedMeeting?.id === meeting.id
                        ? "bg-black text-white"
                        : "hover:bg-gray-50 border border-transparent hover:border-gray-200"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded flex items-center justify-center flex-shrink-0 ${
                        selectedMeeting?.id === meeting.id ? "bg-white/20" : "bg-gray-100"
                      }`}
                    >
                      <MessageSquare
                        className={`w-4 h-4 ${
                          selectedMeeting?.id === meeting.id ? "text-white" : "text-gray-500"
                        }`}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          selectedMeeting?.id === meeting.id ? "text-white" : "text-gray-900"
                        }`}
                      >
                        {meeting.client}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span
                          className={`text-xs font-mono ${
                            selectedMeeting?.id === meeting.id ? "text-gray-300" : "text-gray-400"
                          }`}
                        >
                          {meeting.caseRef || "No case"}
                        </span>
                        {meeting.summarized && (
                          <CheckCircle
                            className={`w-3 h-3 ${
                              selectedMeeting?.id === meeting.id
                                ? "text-emerald-300"
                                : "text-emerald-500"
                            }`}
                          />
                        )}
                      </div>
                      <p
                        className={`text-xs mt-0.5 ${
                          selectedMeeting?.id === meeting.id ? "text-gray-400" : "text-gray-500"
                        }`}
                      >
                        {meeting.date}
                      </p>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 flex-shrink-0 ${
                        selectedMeeting?.id === meeting.id ? "text-gray-400" : "text-gray-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-span-8 space-y-4">
          {selectedMeeting ? (
            <>
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-base">{selectedMeeting.client}</CardTitle>
                      <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {selectedMeeting.date}
                        </span>
                        {selectedMeeting.caseRef && (
                          <span className="flex items-center gap-1">
                            <Link2 className="w-3 h-3" />
                            {selectedMeeting.caseRef}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {selectedMeeting.attendees.split(",").length} attendees
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedMeeting.summarized && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5"
                          onClick={handleSendSummary}
                          disabled={sendConfirm}
                        >
                          {sendConfirm ? (
                            <CheckCircle className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                          {sendConfirm ? "Sent!" : "Send Summary to Client"}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="mb-2 text-xs text-gray-400">
                    Attendees: {selectedMeeting.attendees}
                  </div>
                  <textarea
                    value={selectedMeeting.notes}
                    onChange={(e) => handleNotesChange(e.target.value)}
                    placeholder="Type or paste meeting notes here..."
                    className="w-full min-h-[180px] p-3 rounded border bg-gray-50 text-sm text-gray-700 leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-black/20 focus:border-black"
                  />
                  <div className="flex justify-end mt-3">
                    <Button
                      onClick={handleSummarize}
                      disabled={!selectedMeeting.notes || summarizing}
                      className="gap-2 bg-black hover:bg-gray-800 text-white"
                    >
                      {summarizing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      {summarizing ? "Summarizing..." : "Summarize with AI"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {selectedMeeting.summarized && selectedMeeting.summary && (
                <Card className="border-black">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-black" />
                      AI Summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-black" />
                        Key Discussion Points
                      </h3>
                      <div className="space-y-1.5">
                        {selectedMeeting.summary.keyPoints.map((point, i) => (
                          <div key={i} className="flex items-start gap-2 p-2 rounded bg-gray-50 border">
                            <div className="w-5 h-5 rounded-full bg-black text-white flex items-center justify-center flex-shrink-0 text-[10px] font-bold">
                              {i + 1}
                            </div>
                            <p className="text-sm text-gray-700">{point}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-black" />
                        Action Items
                      </h3>
                      <div className="rounded border overflow-hidden">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-gray-50 border-b">
                              <th className="text-left text-xs font-medium text-gray-500 uppercase px-3 py-2">
                                Task
                              </th>
                              <th className="text-left text-xs font-medium text-gray-500 uppercase px-3 py-2">
                                Assignee
                              </th>
                              <th className="text-left text-xs font-medium text-gray-500 uppercase px-3 py-2">
                                Deadline
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedMeeting.summary.actionItems.map((item, i) => (
                              <tr key={i} className="border-b last:border-0">
                                <td className="px-3 py-2 text-gray-700">{item.task}</td>
                                <td className="px-3 py-2 text-gray-600">{item.assignee}</td>
                                <td className="px-3 py-2 text-gray-600 font-mono text-xs">
                                  {item.deadline}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-black" />
                        Client Decisions Made
                      </h3>
                      <div className="space-y-1.5">
                        {selectedMeeting.summary.clientDecisions.map((decision, i) => (
                          <div key={i} className="flex items-start gap-2 p-2 rounded border">
                            <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-gray-700">{decision}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-3 rounded bg-blue-50 border border-blue-200">
                      <div className="flex items-start gap-2">
                        <Clock className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-medium text-blue-800">Follow-up Required</p>
                          <p className="text-xs text-blue-700 mt-0.5">
                            {selectedMeeting.summary.followUp}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <Card>
              <CardContent className="py-16 flex flex-col items-center justify-center">
                <div className="w-16 h-16 bg-gray-100 rounded flex items-center justify-center mb-4">
                  <FileText className="w-8 h-8 text-gray-300" />
                </div>
                <p className="text-sm text-gray-500">Select a meeting or create a new one</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={newDialogOpen} onOpenChange={setNewDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>New Meeting</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                Client Name
              </label>
              <Input
                placeholder="e.g. Emirates Construction Group LLC"
                value={newMeeting.client}
                onChange={(e) => setNewMeeting({ ...newMeeting, client: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                Case Reference
              </label>
              <Input
                placeholder="e.g. CIV-2026-04218"
                value={newMeeting.caseRef}
                onChange={(e) => setNewMeeting({ ...newMeeting, caseRef: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">Date</label>
              <Input
                type="date"
                value={newMeeting.date}
                onChange={(e) => setNewMeeting({ ...newMeeting, date: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">Attendees</label>
              <Input
                placeholder="e.g. Mr. Khalid, Adv. Fatima"
                value={newMeeting.attendees}
                onChange={(e) => setNewMeeting({ ...newMeeting, attendees: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateMeeting}
              disabled={!newMeeting.client || !newMeeting.date}
              className="gap-2 bg-black hover:bg-gray-800 text-white"
            >
              <Plus className="w-4 h-4" />
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
