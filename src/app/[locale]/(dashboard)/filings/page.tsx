"use client";

import { useState } from "react";
import {
  Plus,
  Search,
  Filter,
  FileText,
  Send,
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  ArrowLeft,
  TrendingUp,
  BarChart3,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type FilingStatus = "Draft" | "Submitted" | "Accepted" | "Rejected" | "Pending Review";
type FilingType = "Initial Claim" | "Response" | "Motion" | "Appeal" | "Evidence" | "Expert Request";

interface Filing {
  id: string;
  name: string;
  caseRef: string;
  court: string;
  filingType: FilingType;
  submittedDate: string;
  status: FilingStatus;
  deadline: string;
  documents: string[];
  notes: string;
  timeline: { date: string; event: string; status: string }[];
}

const statusColors: Record<FilingStatus, string> = {
  Draft: "bg-blue-100 text-blue-800",
  Submitted: "bg-amber-100 text-amber-800",
  Accepted: "bg-green-100 text-green-800",
  Rejected: "bg-red-100 text-red-800",
  "Pending Review": "bg-amber-100 text-amber-800",
};

const courts = ["محاكم دبي", "محاكم أبوظبي", "محاكم الشارقة", "محاكم DIFC", "المحكمة الاتحادية العليا"];
const filingTypes: FilingType[] = ["Initial Claim", "Response", "Motion", "Appeal", "Evidence", "Expert Request"];

const initialFilings: Filing[] = [
  { id: "1", name: "صحيفة دعوى تجارية — الفلاسي ضد الشامسي", caseRef: "2026/001", court: "محاكم دبي", filingType: "Initial Claim", submittedDate: "2026-05-20", status: "Accepted", deadline: "2026-05-22", documents: ["claim.pdf", "evidence_1.pdf"], notes: "تم القبول", timeline: [{ date: "2026-05-15", event: "Created", status: "Draft" }, { date: "2026-05-18", event: "Submitted to Court", status: "Submitted" }, { date: "2026-05-19", event: "Under Review", status: "Pending Review" }, { date: "2026-05-20", event: "Accepted by Court", status: "Accepted" }] },
  { id: "2", name: "مذكرة جوابية — قضية الحمادي", caseRef: "2026/003", court: "محاكم أبوظبي", filingType: "Response", submittedDate: "2026-05-19", status: "Pending Review", deadline: "2026-05-25", documents: ["response.pdf"], notes: "بانتظار المراجعة", timeline: [{ date: "2026-05-16", event: "Created", status: "Draft" }, { date: "2026-05-19", event: "Submitted to Court", status: "Submitted" }, { date: "2026-05-19", event: "Under Review", status: "Pending Review" }] },
  { id: "3", name: "طلب ندب خبير عقاري", caseRef: "2026/005", court: "محاكم دبي", filingType: "Expert Request", submittedDate: "2026-05-18", status: "Accepted", deadline: "2026-05-20", documents: ["expert_request.pdf"], notes: "تم قبول طلب الخبرة", timeline: [{ date: "2026-05-14", event: "Created", status: "Draft" }, { date: "2026-05-16", event: "Submitted", status: "Submitted" }, { date: "2026-05-18", event: "Accepted", status: "Accepted" }] },
  { id: "4", name: "صحيفة استئناف — حكم عمالي", caseRef: "2026/007", court: "محاكم دبي", filingType: "Appeal", submittedDate: "2026-05-17", status: "Submitted", deadline: "2026-05-24", documents: ["appeal.pdf", "judgment.pdf"], notes: "استئناف حكم ابتدائي", timeline: [{ date: "2026-05-15", event: "Created", status: "Draft" }, { date: "2026-05-17", event: "Submitted", status: "Submitted" }] },
  { id: "5", name: "حافظة مستندات — الكتبي العقارية", caseRef: "2026/009", court: "محاكم الشارقة", filingType: "Evidence", submittedDate: "2026-05-16", status: "Accepted", deadline: "2026-05-18", documents: ["evidence_bundle.pdf"], notes: "", timeline: [{ date: "2026-05-12", event: "Created", status: "Draft" }, { date: "2026-05-14", event: "Submitted", status: "Submitted" }, { date: "2026-05-16", event: "Accepted", status: "Accepted" }] },
  { id: "6", name: "طلب رد قاضي", caseRef: "2026/011", court: "محاكم دبي", filingType: "Motion", submittedDate: "2026-05-15", status: "Rejected", deadline: "2026-05-17", documents: ["motion.pdf"], notes: "مرفوض — عدم توفر الأسباب", timeline: [{ date: "2026-05-12", event: "Created", status: "Draft" }, { date: "2026-05-14", event: "Submitted", status: "Submitted" }, { date: "2026-05-15", event: "Rejected", status: "Rejected" }] },
  { id: "7", name: "مذكرة ختامية — البلوشي", caseRef: "2026/013", court: "محاكم أبوظبي", filingType: "Response", submittedDate: "2026-05-14", status: "Accepted", deadline: "2026-05-16", documents: ["closing_memo.pdf"], notes: "", timeline: [{ date: "2026-05-10", event: "Created", status: "Draft" }, { date: "2026-05-13", event: "Submitted", status: "Submitted" }, { date: "2026-05-14", event: "Accepted", status: "Accepted" }] },
  { id: "8", name: "صحيفة دعوى عمالية — الظاهري", caseRef: "2026/015", court: "محاكم دبي", filingType: "Initial Claim", submittedDate: "2026-05-13", status: "Accepted", deadline: "2026-05-15", documents: ["labor_claim.pdf"], notes: "", timeline: [{ date: "2026-05-08", event: "Created", status: "Draft" }, { date: "2026-05-11", event: "Submitted", status: "Submitted" }, { date: "2026-05-13", event: "Accepted", status: "Accepted" }] },
  { id: "9", name: "طلب تأجيل جلسة", caseRef: "2026/001", court: "محاكم دبي", filingType: "Motion", submittedDate: "2026-05-12", status: "Accepted", deadline: "2026-05-14", documents: ["postponement.pdf"], notes: "تم القبول — جلسة جديدة 2026-06-05", timeline: [{ date: "2026-05-10", event: "Created", status: "Draft" }, { date: "2026-05-11", event: "Submitted", status: "Submitted" }, { date: "2026-05-12", event: "Accepted", status: "Accepted" }] },
  { id: "10", name: "مسودة صحيفة دعوى — عقارات المريعي", caseRef: "2026/021", court: "محاكم DIFC", filingType: "Initial Claim", submittedDate: "", status: "Draft", deadline: "2026-05-28", documents: [], notes: "مسودة — بحاجة لمراجعة", timeline: [{ date: "2026-05-20", event: "Created", status: "Draft" }] },
  { id: "11", name: "مسودة طلب إدخال خصم", caseRef: "2026/003", court: "محاكم أبوظبي", filingType: "Motion", submittedDate: "", status: "Draft", deadline: "2026-05-26", documents: [], notes: "مسودة أولية", timeline: [{ date: "2026-05-19", event: "Created", status: "Draft" }] },
  { id: "12", name: "حافظة مستندات إضافية", caseRef: "2026/005", court: "محاكم دبي", filingType: "Evidence", submittedDate: "2026-05-21", status: "Submitted", deadline: "2026-05-23", documents: ["additional_evidence.pdf"], notes: "", timeline: [{ date: "2026-05-18", event: "Created", status: "Draft" }, { date: "2026-05-21", event: "Submitted", status: "Submitted" }] },
  { id: "13", name: "طلب تنفيذ حكم نهائي", caseRef: "2026/017", court: "محاكم أبوظبي", filingType: "Motion", submittedDate: "2026-05-10", status: "Accepted", deadline: "2026-05-12", documents: ["execution.pdf", "final_judgment.pdf"], notes: "تم قبول طلب التنفيذ", timeline: [{ date: "2026-05-06", event: "Created", status: "Draft" }, { date: "2026-05-08", event: "Submitted", status: "Submitted" }, { date: "2026-05-10", event: "Accepted", status: "Accepted" }] },
  { id: "14", name: "صحيفة دعوى إيجارية", caseRef: "2026/023", court: "محاكم الشارقة", filingType: "Initial Claim", submittedDate: "", status: "Draft", deadline: "2026-05-24", documents: [], notes: "بانتظار توقيع الموكل", timeline: [{ date: "2026-05-21", event: "Created", status: "Draft" }] },
  { id: "15", name: "طلب استعجالي — وقف تنفيذ", caseRef: "2026/019", court: "المحكمة الاتحادية العليا", filingType: "Motion", submittedDate: "2026-05-22", status: "Pending Review", deadline: "2026-05-22", documents: ["urgent_motion.pdf"], notes: "عاجل — بانتظار قرار المحكمة", timeline: [{ date: "2026-05-21", event: "Created", status: "Draft" }, { date: "2026-05-22", event: "Submitted", status: "Submitted" }, { date: "2026-05-22", event: "Under Review", status: "Pending Review" }] },
];

export default function FilingsPage() {
  const [filings, setFilings] = useState<Filing[]>(initialFilings);
  const [selectedFiling, setSelectedFiling] = useState<Filing | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterCourt, setFilterCourt] = useState("all");
  const [filterCase, setFilterCase] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [newFiling, setNewFiling] = useState({
    name: "", caseRef: "", court: "", filingType: "" as FilingType | "", deadline: "", documents: "", notes: "",
  });

  const today = "2026-05-22";
  const totalThisQuarter = filings.length;
  const accepted = filings.filter((f) => f.status === "Accepted").length;
  const acceptanceRate = totalThisQuarter > 0 ? Math.round((accepted / totalThisQuarter) * 100) : 0;
  const avgProcessingDays = 2.4;
  const overdue = filings.filter((f) => f.deadline < today && f.status !== "Accepted" && f.status !== "Rejected").length;

  const filtered = filings.filter((f) => {
    if (filterStatus !== "all" && f.status !== filterStatus) return false;
    if (filterCourt !== "all" && f.court !== filterCourt) return false;
    if (filterCase && !f.caseRef.includes(filterCase)) return false;
    if (searchQuery && !f.name.includes(searchQuery)) return false;
    return true;
  });

  const isOverdue = (f: Filing) => f.deadline < today && f.status !== "Accepted" && f.status !== "Rejected";

  const handleAdd = () => {
    const filing: Filing = {
      id: Date.now().toString(),
      name: newFiling.name,
      caseRef: newFiling.caseRef,
      court: newFiling.court,
      filingType: (newFiling.filingType || "Motion") as FilingType,
      submittedDate: "",
      status: "Draft",
      deadline: newFiling.deadline,
      documents: newFiling.documents ? newFiling.documents.split(",").map((d) => d.trim()) : [],
      notes: newFiling.notes,
      timeline: [{ date: today, event: "Created", status: "Draft" }],
    };
    setFilings((prev) => [filing, ...prev]);
    setNewFiling({ name: "", caseRef: "", court: "", filingType: "", deadline: "", documents: "", notes: "" });
    setAddOpen(false);
  };

  const handleSubmit = (id: string) => {
    setFilings((prev) =>
      prev.map((f) =>
        f.id === id
          ? {
              ...f,
              status: "Submitted" as FilingStatus,
              submittedDate: today,
              timeline: [...f.timeline, { date: today, event: "Submitted to Court", status: "Submitted" }],
            }
          : f
      )
    );
  };

  const calendarDays = Array.from({ length: 31 }, (_, i) => i + 1);
  const month = "2026-05";
  const filingsByDay = filings.reduce<Record<number, Filing[]>>((acc, f) => {
    if (f.deadline.startsWith(month)) {
      const day = parseInt(f.deadline.split("-")[2]);
      if (!acc[day]) acc[day] = [];
      acc[day].push(f);
    }
    return acc;
  }, {});

  const firstDayOfWeek = new Date(2026, 4, 1).getDay();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Court Filings Tracker</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowCalendar(!showCalendar)}>
            <Calendar className="w-4 h-4 me-2" /> {showCalendar ? "Table View" : "Calendar View"}
          </Button>
          <Button className="bg-[#000000] hover:bg-[#111111]" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4 me-2" /> New Filing
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><FileText className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Total This Quarter</p>
                <p className="text-2xl font-bold">{totalThisQuarter}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><TrendingUp className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Acceptance Rate</p>
                <p className="text-2xl font-bold">{acceptanceRate}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><Clock className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Avg Processing Time</p>
                <p className="text-2xl font-bold">{avgProcessingDays} days</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><AlertTriangle className="w-5 h-5 text-red-600" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Overdue</p>
                <p className="text-2xl font-bold text-red-600">{overdue}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {selectedFiling ? (
        <div className="space-y-4">
          <Button variant="ghost" size="sm" onClick={() => setSelectedFiling(null)}>
            <ArrowLeft className="w-4 h-4 me-1" /> Back
          </Button>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{selectedFiling.name}</CardTitle>
                <Badge className={statusColors[selectedFiling.status]}>{selectedFiling.status}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div><span className="text-muted-foreground">Case:</span> {selectedFiling.caseRef}</div>
                <div><span className="text-muted-foreground">Court:</span> {selectedFiling.court}</div>
                <div><span className="text-muted-foreground">Type:</span> {selectedFiling.filingType}</div>
                <div><span className="text-muted-foreground">Deadline:</span> {selectedFiling.deadline}</div>
              </div>
              {selectedFiling.notes && <p className="text-sm text-muted-foreground border-t pt-3">{selectedFiling.notes}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">Filing Timeline</CardTitle></CardHeader>
            <CardContent>
              <div className="relative space-y-4 pl-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-border">
                {selectedFiling.timeline.map((t, i) => (
                  <div key={i} className="relative flex items-start gap-3">
                    <div className={`absolute left-[-18px] w-3 h-3 rounded-full border-2 ${
                      t.status === "Accepted" ? "bg-green-500 border-green-500" :
                      t.status === "Rejected" ? "bg-red-500 border-red-500" :
                      t.status === "Submitted" || t.status === "Pending Review" ? "bg-amber-500 border-amber-500" :
                      "bg-blue-500 border-blue-500"
                    }`} />
                    <div>
                      <p className="text-sm font-medium">{t.event}</p>
                      <p className="text-xs text-muted-foreground">{t.date}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : showCalendar ? (
        <Card>
          <CardHeader><CardTitle className="text-sm">May 2026 — Filing Deadlines</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="p-2 font-medium text-muted-foreground">{d}</div>
              ))}
              {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                <div key={`empty-${i}`} className="p-2" />
              ))}
              {calendarDays.map((day) => {
                const dayFilings = filingsByDay[day] || [];
                const hasOverdue = dayFilings.some((f) => isOverdue(f));
                const dayStr = `${month}-${String(day).padStart(2, "0")}`;
                const isToday = dayStr === today;
                return (
                  <div
                    key={day}
                    className={`p-2 min-h-[60px] rounded-md border text-left ${
                      isToday ? "border-black bg-black/5" : hasOverdue ? "border-red-300 bg-red-50" : "border-transparent"
                    }`}
                  >
                    <span className={`text-xs font-medium ${isToday ? "text-black" : ""}`}>{day}</span>
                    {dayFilings.slice(0, 2).map((f) => (
                      <div key={f.id} className={`mt-1 text-[10px] truncate rounded px-1 py-0.5 ${
                        isOverdue(f) ? "bg-red-200 text-red-800" : "bg-black/10"
                      }`}>
                        {f.caseRef}
                      </div>
                    ))}
                    {dayFilings.length > 2 && (
                      <div className="mt-1 text-[10px] text-muted-foreground">+{dayFilings.length - 2} more</div>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search filings..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
            </div>
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v ?? "all")}>
              <SelectTrigger className="w-40"><SelectValue placeholder="All Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="Draft">Draft</SelectItem>
                <SelectItem value="Submitted">Submitted</SelectItem>
                <SelectItem value="Accepted">Accepted</SelectItem>
                <SelectItem value="Rejected">Rejected</SelectItem>
                <SelectItem value="Pending Review">Pending Review</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterCourt} onValueChange={(v) => setFilterCourt(v ?? "all")}>
              <SelectTrigger className="w-44"><SelectValue placeholder="All Courts" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Courts</SelectItem>
                {courts.map((c) => (<SelectItem key={c} value={c}>{c}</SelectItem>))}
              </SelectContent>
            </Select>
            <Input className="w-32" placeholder="Case ref..." value={filterCase} onChange={(e) => setFilterCase(e.target.value)} />
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-3 font-medium">Filing Name</th>
                      <th className="p-3 font-medium">Case</th>
                      <th className="p-3 font-medium">Court</th>
                      <th className="p-3 font-medium">Type</th>
                      <th className="p-3 font-medium">Submitted</th>
                      <th className="p-3 font-medium">Status</th>
                      <th className="p-3 font-medium">Deadline</th>
                      <th className="p-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((f) => (
                      <tr
                        key={f.id}
                        className={`border-b hover:bg-muted/50 transition-colors cursor-pointer ${isOverdue(f) ? "bg-red-50" : ""}`}
                        onClick={() => setSelectedFiling(f)}
                      >
                        <td className="p-3 font-medium max-w-[220px] truncate">{f.name}</td>
                        <td className="p-3 text-muted-foreground">{f.caseRef}</td>
                        <td className="p-3 text-xs">{f.court}</td>
                        <td className="p-3"><Badge variant="outline" className="text-xs">{f.filingType}</Badge></td>
                        <td className="p-3 text-xs">{f.submittedDate || "—"}</td>
                        <td className="p-3"><Badge className={statusColors[f.status] + " text-xs"}>{f.status}</Badge></td>
                        <td className="p-3 text-xs">
                          <span className={isOverdue(f) ? "text-red-600 font-medium" : ""}>{f.deadline}</span>
                          {isOverdue(f) && <AlertTriangle className="inline w-3 h-3 ms-1 text-red-600" />}
                        </td>
                        <td className="p-3" onClick={(e) => e.stopPropagation()}>
                          {f.status === "Draft" && (
                            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => handleSubmit(f.id)}>
                              <Send className="w-3 h-3 me-1" /> Submit
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>New Filing</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Filing Name</Label>
              <Input value={newFiling.name} onChange={(e) => setNewFiling({ ...newFiling, name: e.target.value })} placeholder="اسم الملف / Filing name" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Case Reference</Label>
                <Input value={newFiling.caseRef} onChange={(e) => setNewFiling({ ...newFiling, caseRef: e.target.value })} placeholder="2026/..." />
              </div>
              <div className="space-y-2">
                <Label>Deadline</Label>
                <Input type="date" value={newFiling.deadline} onChange={(e) => setNewFiling({ ...newFiling, deadline: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Court</Label>
              <Select value={newFiling.court} onValueChange={(v) => setNewFiling({ ...newFiling, court: v ?? "" })}>
                <SelectTrigger><SelectValue placeholder="Select court" /></SelectTrigger>
                <SelectContent>
                  {courts.map((c) => (<SelectItem key={c} value={c}>{c}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Filing Type</Label>
              <Select value={newFiling.filingType} onValueChange={(v) => setNewFiling({ ...newFiling, filingType: (v ?? "") as FilingType | "" })}>
                <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>
                  {filingTypes.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Attached Documents (comma-separated)</Label>
              <Input value={newFiling.documents} onChange={(e) => setNewFiling({ ...newFiling, documents: e.target.value })} placeholder="file1.pdf, file2.pdf" />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Input value={newFiling.notes} onChange={(e) => setNewFiling({ ...newFiling, notes: e.target.value })} placeholder="Additional notes" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button className="bg-[#000000] hover:bg-[#111111]" onClick={handleAdd}>Create Filing</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
