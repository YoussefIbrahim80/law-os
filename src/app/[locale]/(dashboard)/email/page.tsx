"use client";

import { useState } from "react";
import {
  Mail,
  Send,
  FileEdit,
  Briefcase,
  Search,
  Star,
  Reply,
  Forward,
  Plus,
  Paperclip,
  X,
  Inbox,
  ChevronLeft,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Email {
  id: string;
  from: string;
  fromEmail: string;
  to: string;
  subject: string;
  preview: string;
  body: string;
  date: string;
  time: string;
  caseRef: string;
  read: boolean;
  starred: boolean;
  folder: "inbox" | "sent" | "drafts" | "case";
  hasAttachment: boolean;
}

const initialEmails: Email[] = [
  {
    id: "1",
    from: "Mohammed Al Rashid",
    fromEmail: "m.alrashid@client.ae",
    to: "lawyer@ecase.ae",
    subject: "Urgent: Contract Dispute Update",
    preview: "Dear Counsel, I have received the latest offer from the opposing party and would like to discuss...",
    body: "Dear Counsel,\n\nI have received the latest offer from the opposing party and would like to discuss the terms before we proceed with the next hearing.\n\nThe proposed settlement amount of AED 500,000 is significantly lower than what we discussed. I believe we should counter with at least AED 750,000 given the evidence we have.\n\nPlease advise on the best course of action.\n\nBest regards,\nMohammed Al Rashid",
    date: "2024-06-18",
    time: "09:15",
    caseRef: "2024/001",
    read: false,
    starred: true,
    folder: "inbox",
    hasAttachment: false,
  },
  {
    id: "2",
    from: "Abu Dhabi Court",
    fromEmail: "notifications@adjd.gov.ae",
    to: "lawyer@ecase.ae",
    subject: "Hearing Scheduled - Case No. 2024/003",
    preview: "You are hereby notified that a hearing has been scheduled for Case No. 2024/003 on July 5, 2024...",
    body: "Dear Legal Representative,\n\nYou are hereby notified that a hearing has been scheduled for Case No. 2024/003 on July 5, 2024 at 10:00 AM at the Abu Dhabi Commercial Court, Courtroom 7.\n\nPlease ensure all required documents are filed at least 48 hours before the hearing date.\n\nRegards,\nAbu Dhabi Judicial Department",
    date: "2024-06-17",
    time: "14:30",
    caseRef: "2024/003",
    read: false,
    starred: false,
    folder: "inbox",
    hasAttachment: true,
  },
  {
    id: "3",
    from: "Fatima Al Hashimi",
    fromEmail: "f.alhashimi@ecase.ae",
    to: "lawyer@ecase.ae",
    subject: "Research Complete: Employment Law Precedents",
    preview: "Hi, I've finished the research on employment law precedents for the Al Suwaidi case...",
    body: "Hi,\n\nI've finished the research on employment law precedents for the Al Suwaidi case. I found 3 relevant precedents from the Federal Supreme Court that strongly support our position.\n\nKey findings:\n1. Federal Supreme Court Decision No. 445/2022 - similar wrongful termination\n2. Abu Dhabi Court of Cassation No. 112/2023 - compensation calculation\n3. Dubai Court of Appeal No. 287/2023 - notice period requirements\n\nI'll prepare the memo by Thursday.\n\nBest,\nFatima",
    date: "2024-06-17",
    time: "11:45",
    caseRef: "2024/005",
    read: true,
    starred: false,
    folder: "inbox",
    hasAttachment: true,
  },
  {
    id: "4",
    from: "Hassan & Partners",
    fromEmail: "info@hassanpartners.ae",
    to: "lawyer@ecase.ae",
    subject: "RE: Settlement Proposal - Dubai Trade Co.",
    preview: "Without prejudice. Our client has reviewed your proposal and wishes to make a counter-offer...",
    body: "Without prejudice.\n\nDear Counsel,\n\nOur client has reviewed your proposal and wishes to make a counter-offer. Dubai Trade Co. is willing to settle for AED 1,200,000 subject to the following conditions:\n\n1. Full release of all claims\n2. Non-disclosure agreement\n3. Payment in 3 installments over 6 months\n\nWe await your response within 14 days.\n\nYours faithfully,\nHassan & Partners\nAttorneys at Law",
    date: "2024-06-16",
    time: "16:20",
    caseRef: "2024/003",
    read: true,
    starred: true,
    folder: "inbox",
    hasAttachment: false,
  },
  {
    id: "5",
    from: "Sarah Holdings LLC",
    fromEmail: "legal@sarahholdings.ae",
    to: "lawyer@ecase.ae",
    subject: "Document Request: Lease Agreements",
    preview: "Dear Sir/Madam, As discussed, please find attached the lease agreements for the properties...",
    body: "Dear Sir/Madam,\n\nAs discussed in our meeting last week, please find attached the lease agreements for the properties in question. These cover the period from 2020 to 2024.\n\nWe have also included the maintenance records and correspondence with the property management company.\n\nPlease let us know if you need any additional documentation.\n\nKind regards,\nSarah Holdings LLC\nLegal Department",
    date: "2024-06-15",
    time: "10:00",
    caseRef: "2024/002",
    read: true,
    starred: false,
    folder: "inbox",
    hasAttachment: true,
  },
  {
    id: "6",
    from: "Omar Al Suwaidi",
    fromEmail: "o.alsuwaidi@ecase.ae",
    to: "lawyer@ecase.ae",
    subject: "Expert Witness Availability",
    preview: "Just checked with Dr. Ahmad - he's available for the July 5th hearing...",
    body: "Hi,\n\nJust checked with Dr. Ahmad Al Mansoori (property valuation expert) - he's available for the July 5th hearing and confirmed he can prepare his report by June 28th.\n\nHis fee will be AED 15,000 for the report and testimony. Should I go ahead and confirm?\n\nAlso, the client wants to schedule a prep meeting before the hearing.\n\nThanks,\nOmar",
    date: "2024-06-15",
    time: "08:30",
    caseRef: "2024/003",
    read: false,
    starred: false,
    folder: "inbox",
    hasAttachment: false,
  },
  {
    id: "7",
    from: "Deyaar Development",
    fromEmail: "disputes@deyaar.ae",
    to: "lawyer@ecase.ae",
    subject: "Construction Defects - Additional Evidence",
    preview: "We have obtained the independent structural engineer's report confirming the defects...",
    body: "Dear Counsel,\n\nWe have obtained the independent structural engineer's report confirming the defects in Building C, Tower 3. The report identifies 14 major structural issues and 23 cosmetic defects.\n\nThe estimated remediation cost is AED 2.3 million, which is higher than initially projected.\n\nWe would like to schedule a meeting to discuss next steps and potential escalation.\n\nBest regards,\nDeyaar Development\nLegal Affairs",
    date: "2024-06-14",
    time: "13:15",
    caseRef: "2024/004",
    read: true,
    starred: false,
    folder: "inbox",
    hasAttachment: true,
  },
  {
    id: "8",
    from: "lawyer@ecase.ae",
    fromEmail: "lawyer@ecase.ae",
    to: "m.alrashid@client.ae",
    subject: "RE: Contract Dispute - Strategy Update",
    preview: "Dear Mr. Al Rashid, Following our review of the case materials, I recommend the following...",
    body: "Dear Mr. Al Rashid,\n\nFollowing our review of the case materials, I recommend the following strategy:\n\n1. File a counter-claim for breach of contract\n2. Request interim measures to preserve assets\n3. Engage a forensic accountant to assess damages\n\nI will prepare the necessary documents this week.\n\nBest regards,\nAhmed Al Mansouri\nSenior Associate",
    date: "2024-06-14",
    time: "10:00",
    caseRef: "2024/001",
    read: true,
    starred: false,
    folder: "sent",
    hasAttachment: false,
  },
  {
    id: "9",
    from: "lawyer@ecase.ae",
    fromEmail: "lawyer@ecase.ae",
    to: "notifications@adjd.gov.ae",
    subject: "Document Submission - Case 2024/003",
    preview: "Please find attached the defense memorandum and supporting evidence for Case No. 2024/003...",
    body: "Dear Court Administration,\n\nPlease find attached the defense memorandum and supporting evidence for Case No. 2024/003.\n\nEnclosed documents:\n1. Defense memorandum (32 pages)\n2. Exhibit A - Contract copies\n3. Exhibit B - Correspondence records\n4. Exhibit C - Expert report\n\nKindly acknowledge receipt.\n\nRespectfully,\nAhmed Al Mansouri",
    date: "2024-06-13",
    time: "15:45",
    caseRef: "2024/003",
    read: true,
    starred: false,
    folder: "sent",
    hasAttachment: true,
  },
  {
    id: "10",
    from: "lawyer@ecase.ae",
    fromEmail: "lawyer@ecase.ae",
    to: "legal@sarahholdings.ae",
    subject: "Draft: Response to Counterclaim",
    preview: "Draft response to the counterclaim filed by the tenant. Need to review section 4...",
    body: "DRAFT - NOT SENT\n\nDear Opposing Counsel,\n\nIn response to the counterclaim filed on June 1, 2024, our client categorically denies the allegations contained therein.\n\n[TODO: Complete sections 4-6]\n[TODO: Attach supporting evidence]\n[TODO: Review with senior partner]\n\nThis document is a work in progress.",
    date: "2024-06-12",
    time: "17:30",
    caseRef: "2024/002",
    read: true,
    starred: false,
    folder: "drafts",
    hasAttachment: false,
  },
];

export default function EmailPage() {
  const [emails, setEmails] = useState<Email[]>(initialEmails);
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [activeTab, setActiveTab] = useState("inbox");
  const [searchQuery, setSearchQuery] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [composeCase, setComposeCase] = useState("");

  const filteredEmails = emails.filter((email) => {
    const matchesTab =
      activeTab === "case"
        ? email.folder === "inbox" || email.folder === "sent"
        : email.folder === activeTab;
    const matchesSearch =
      !searchQuery ||
      email.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.from.toLowerCase().includes(searchQuery.toLowerCase()) ||
      email.caseRef.includes(searchQuery);
    return matchesTab && matchesSearch;
  });

  const unreadCount = emails.filter((e) => !e.read && e.folder === "inbox").length;
  const caseEmailCount = emails.filter(
    (e) => e.caseRef && (e.folder === "inbox" || e.folder === "sent")
  ).length;

  const toggleStar = (id: string) => {
    setEmails((prev) =>
      prev.map((e) => (e.id === id ? { ...e, starred: !e.starred } : e))
    );
  };

  const markAsRead = (email: Email) => {
    if (!email.read) {
      setEmails((prev) =>
        prev.map((e) => (e.id === email.id ? { ...e, read: true } : e))
      );
    }
    setSelectedEmail({ ...email, read: true });
  };

  const handleCompose = () => {
    if (!composeTo || !composeSubject) return;
    const newEmail: Email = {
      id: Date.now().toString(),
      from: "lawyer@ecase.ae",
      fromEmail: "lawyer@ecase.ae",
      to: composeTo,
      subject: composeSubject,
      preview: composeBody.slice(0, 100),
      body: composeBody,
      date: new Date().toISOString().split("T")[0],
      time: new Date().toTimeString().slice(0, 5),
      caseRef: composeCase || "—",
      read: true,
      starred: false,
      folder: "sent",
      hasAttachment: false,
    };
    setEmails((prev) => [newEmail, ...prev]);
    setComposeTo("");
    setComposeSubject("");
    setComposeBody("");
    setComposeCase("");
    setComposeOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Email</h1>
        <Button
          className="bg-[#000000] hover:bg-[#111111]"
          onClick={() => setComposeOpen(true)}
        >
          <Plus className="w-4 h-4 me-2" /> Compose
        </Button>
      </div>

      <div className="flex gap-4 h-[calc(100vh-12rem)]">
        {/* Left Panel */}
        <div className="w-[420px] flex flex-col border rounded-lg bg-white dark:bg-neutral-950">
          <div className="p-3 border-b">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search emails..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <Tabs defaultValue="inbox" onValueChange={(v) => { setActiveTab(v); setSelectedEmail(null); }}>
            <TabsList className="w-full rounded-none border-b">
              <TabsTrigger value="inbox" className="flex-1 gap-1.5 text-xs">
                <Inbox className="w-3.5 h-3.5" />
                Inbox
                {unreadCount > 0 && (
                  <span className="ml-1 bg-black text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="sent" className="flex-1 gap-1.5 text-xs">
                <Send className="w-3.5 h-3.5" />
                Sent
              </TabsTrigger>
              <TabsTrigger value="drafts" className="flex-1 gap-1.5 text-xs">
                <FileEdit className="w-3.5 h-3.5" />
                Drafts
              </TabsTrigger>
              <TabsTrigger value="case" className="flex-1 gap-1.5 text-xs">
                <Briefcase className="w-3.5 h-3.5" />
                Case
                <span className="ml-1 text-[10px] text-gray-400">{caseEmailCount}</span>
              </TabsTrigger>
            </TabsList>

            {["inbox", "sent", "drafts", "case"].map((tab) => (
              <TabsContent key={tab} value={tab} className="mt-0 flex-1 overflow-auto">
                <div className="divide-y">
                  {filteredEmails.map((email) => (
                    <button
                      key={email.id}
                      onClick={() => markAsRead(email)}
                      className={`w-full text-left p-3 hover:bg-gray-50 dark:hover:bg-neutral-900 transition-colors ${
                        selectedEmail?.id === email.id
                          ? "bg-gray-100 dark:bg-neutral-800"
                          : ""
                      } ${!email.read ? "bg-blue-50/50 dark:bg-blue-950/20" : ""}`}
                    >
                      <div className="flex items-start gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleStar(email.id);
                          }}
                          className="mt-0.5 shrink-0"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              email.starred
                                ? "fill-yellow-400 text-yellow-400"
                                : "text-gray-300"
                            }`}
                          />
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-sm truncate ${
                                !email.read ? "font-semibold" : "font-medium"
                              }`}
                            >
                              {email.folder === "sent" || email.folder === "drafts"
                                ? `To: ${email.to}`
                                : email.from}
                            </span>
                            <span className="text-[11px] text-gray-400 whitespace-nowrap">
                              {email.date}
                            </span>
                          </div>
                          <p
                            className={`text-sm truncate ${
                              !email.read ? "font-medium text-black dark:text-white" : "text-gray-700 dark:text-gray-300"
                            }`}
                          >
                            {email.subject}
                          </p>
                          <p className="text-xs text-gray-400 truncate mt-0.5">
                            {email.preview}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5">
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 h-4 font-normal"
                            >
                              {email.caseRef}
                            </Badge>
                            {email.hasAttachment && (
                              <Paperclip className="w-3 h-3 text-gray-400" />
                            )}
                            {!email.read && (
                              <span className="w-2 h-2 rounded-full bg-black" />
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                  {filteredEmails.length === 0 && (
                    <div className="text-center py-12 text-gray-400 text-sm">
                      No emails found
                    </div>
                  )}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </div>

        {/* Right Panel */}
        <div className="flex-1 border rounded-lg bg-white dark:bg-neutral-950 flex flex-col">
          {selectedEmail ? (
            <>
              <div className="p-4 border-b">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setSelectedEmail(null)}
                    className="md:hidden p-1 hover:bg-gray-100 rounded"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setReplyText(replyText ? "" : `\n\n---\nOn ${selectedEmail.date}, ${selectedEmail.from} wrote:\n${selectedEmail.body}`)
                      }
                    >
                      <Reply className="w-4 h-4 me-1" /> Reply
                    </Button>
                    <Button variant="outline" size="sm">
                      <Forward className="w-4 h-4 me-1" /> Forward
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => toggleStar(selectedEmail.id)}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          emails.find((e) => e.id === selectedEmail.id)?.starred
                            ? "fill-yellow-400 text-yellow-400"
                            : "text-gray-300"
                        }`}
                      />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-auto p-6">
                <h2 className="text-xl font-semibold mb-4">
                  {selectedEmail.subject}
                </h2>
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <p className="font-medium text-sm">{selectedEmail.from}</p>
                    <p className="text-xs text-gray-400">
                      {selectedEmail.fromEmail}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      To: {selectedEmail.to}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400">
                      {selectedEmail.date} at {selectedEmail.time}
                    </p>
                    <Badge
                      variant="outline"
                      className="mt-1 text-[10px] font-normal"
                    >
                      Case {selectedEmail.caseRef}
                    </Badge>
                  </div>
                </div>
                {selectedEmail.hasAttachment && (
                  <div className="flex items-center gap-2 mb-4 p-2 bg-gray-50 dark:bg-neutral-900 rounded-md">
                    <Paperclip className="w-4 h-4 text-gray-400" />
                    <span className="text-xs text-gray-500">
                      attachment.pdf (245 KB)
                    </span>
                    <Button variant="ghost" size="sm" className="text-xs h-6 ml-auto">
                      Download
                    </Button>
                  </div>
                )}
                <div className="text-sm leading-relaxed whitespace-pre-wrap text-gray-700 dark:text-gray-300">
                  {selectedEmail.body}
                </div>
              </div>

              {replyText !== "" && (
                <div className="border-t p-4">
                  <Textarea
                    placeholder="Write your reply..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    rows={4}
                    className="mb-3"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      className="bg-[#000000] hover:bg-[#111111]"
                      onClick={() => setReplyText("")}
                    >
                      <Send className="w-4 h-4 me-2" /> Send Reply
                    </Button>
                    <Button variant="outline" onClick={() => setReplyText("")}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-400">
              <div className="text-center">
                <Mail className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p className="text-sm">Select an email to read</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compose Dialog */}
      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Email</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>To</Label>
              <Input
                placeholder="recipient@example.com"
                value={composeTo}
                onChange={(e) => setComposeTo(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Subject</Label>
              <Input
                placeholder="Email subject"
                value={composeSubject}
                onChange={(e) => setComposeSubject(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Case Reference</Label>
              <Input
                placeholder="e.g. 2024/001"
                value={composeCase}
                onChange={(e) => setComposeCase(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Message</Label>
              <Textarea
                placeholder="Write your message..."
                value={composeBody}
                onChange={(e) => setComposeBody(e.target.value)}
                rows={8}
              />
            </div>
            <div className="flex gap-3">
              <Button
                className="flex-1 bg-[#000000] hover:bg-[#111111]"
                onClick={handleCompose}
              >
                <Send className="w-4 h-4 me-2" /> Send
              </Button>
              <Button variant="outline" onClick={() => setComposeOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
