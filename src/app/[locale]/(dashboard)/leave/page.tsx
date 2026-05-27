"use client";

import { useState } from "react";
import {
  Plus,
  Calendar,
  Users,
  Clock,
  Sun,
  CheckCircle,
  XCircle,
  MapPin,
  Palmtree,
  CalendarDays,
  Briefcase,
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

type LeaveType = "Annual" | "Sick" | "Personal" | "Unpaid";
type LeaveStatus = "Approved" | "Pending" | "Rejected";

interface LeaveRequest {
  id: string;
  employeeName: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  coverPerson: string;
  status: LeaveStatus;
}

interface TeamMember {
  name: string;
  status: "Present" | "On Leave" | "Remote";
  leaveType?: string;
}

interface PublicHoliday {
  name: string;
  nameAr: string;
  date: string;
  days: number;
}

const leaveBalance = {
  annual: { used: 8, total: 30 },
  sick: { used: 5, total: 10 },
  personal: { used: 1, total: 3 },
};

const teamMembers: TeamMember[] = [
  { name: "أحمد المنصوري", status: "Present" },
  { name: "فاطمة الهاشمي", status: "Present" },
  { name: "عمر السويدي", status: "On Leave", leaveType: "Annual" },
  { name: "نورة الكعبي", status: "Present" },
  { name: "خالد الراشدي", status: "Present" },
  { name: "مريم الشامسي", status: "Remote" },
  { name: "يوسف البلوشي", status: "Present" },
  { name: "عائشة المزروعي", status: "Present" },
  { name: "سعيد الظاهري", status: "Present" },
  { name: "هند الكتبي", status: "Present" },
  { name: "محمد النعيمي", status: "On Leave", leaveType: "Sick" },
  { name: "ليلى الحوسني", status: "Present" },
  { name: "راشد المهيري", status: "Present" },
  { name: "سلمان الزعابي", status: "Present" },
  { name: "حمدان السويدي", status: "Present" },
];

const pendingRequests: LeaveRequest[] = [
  { id: "p1", employeeName: "خالد الراشدي", type: "Annual", startDate: "2026-06-01", endDate: "2026-06-05", days: 5, reason: "إجازة عائلية", coverPerson: "أحمد المنصوري", status: "Pending" },
  { id: "p2", employeeName: "هند الكتبي", type: "Personal", startDate: "2026-05-28", endDate: "2026-05-28", days: 1, reason: "موعد شخصي", coverPerson: "نورة الكعبي", status: "Pending" },
];

const leaveHistory: LeaveRequest[] = [
  { id: "h1", employeeName: "أنا", type: "Annual", startDate: "2026-05-05", endDate: "2026-05-09", days: 5, reason: "إجازة سنوية", coverPerson: "فاطمة الهاشمي", status: "Approved" },
  { id: "h2", employeeName: "أنا", type: "Sick", startDate: "2026-04-20", endDate: "2026-04-22", days: 3, reason: "مرض", coverPerson: "عمر السويدي", status: "Approved" },
  { id: "h3", employeeName: "أنا", type: "Annual", startDate: "2026-03-15", endDate: "2026-03-17", days: 3, reason: "سفر", coverPerson: "نورة الكعبي", status: "Approved" },
  { id: "h4", employeeName: "أنا", type: "Sick", startDate: "2026-02-10", endDate: "2026-02-11", days: 2, reason: "مرض", coverPerson: "أحمد المنصوري", status: "Approved" },
  { id: "h5", employeeName: "أنا", type: "Personal", startDate: "2026-01-25", endDate: "2026-01-25", days: 1, reason: "موعد شخصي", coverPerson: "فاطمة الهاشمي", status: "Approved" },
  { id: "h6", employeeName: "أنا", type: "Annual", startDate: "2025-12-28", endDate: "2025-12-31", days: 4, reason: "إجازة نهاية السنة", coverPerson: "عمر السويدي", status: "Rejected" },
  { id: "h7", employeeName: "أنا", type: "Annual", startDate: "2025-11-15", endDate: "2025-11-17", days: 3, reason: "مناسبة عائلية", coverPerson: "خالد الراشدي", status: "Approved" },
  { id: "h8", employeeName: "أنا", type: "Unpaid", startDate: "2025-10-05", endDate: "2025-10-06", days: 2, reason: "ظروف خاصة", coverPerson: "نورة الكعبي", status: "Approved" },
];

const publicHolidays: PublicHoliday[] = [
  { name: "New Year's Day", nameAr: "رأس السنة الميلادية", date: "2026-01-01", days: 1 },
  { name: "Eid Al Fitr", nameAr: "عيد الفطر", date: "2026-03-20", days: 3 },
  { name: "Arafat Day & Eid Al Adha", nameAr: "يوم عرفة وعيد الأضحى", date: "2026-06-06", days: 4 },
  { name: "Hijri New Year", nameAr: "رأس السنة الهجرية", date: "2026-06-27", days: 1 },
  { name: "Prophet's Birthday", nameAr: "المولد النبوي الشريف", date: "2026-09-05", days: 1 },
  { name: "UAE National Day", nameAr: "اليوم الوطني لدولة الإمارات", date: "2026-12-02", days: 2 },
];

const coverPersons = ["أحمد المنصوري", "فاطمة الهاشمي", "عمر السويدي", "نورة الكعبي", "خالد الراشدي"];

const monthlyCalendar: Record<string, { name: string; type: string }[]> = {
  "2026-05-05": [{ name: "أنا", type: "Annual" }],
  "2026-05-06": [{ name: "أنا", type: "Annual" }],
  "2026-05-07": [{ name: "أنا", type: "Annual" }],
  "2026-05-08": [{ name: "أنا", type: "Annual" }],
  "2026-05-09": [{ name: "أنا", type: "Annual" }],
  "2026-05-14": [{ name: "محمد النعيمي", type: "Sick" }],
  "2026-05-15": [{ name: "محمد النعيمي", type: "Sick" }],
  "2026-05-19": [{ name: "عمر السويدي", type: "Annual" }, { name: "يوسف البلوشي", type: "Personal" }],
  "2026-05-20": [{ name: "عمر السويدي", type: "Annual" }],
  "2026-05-21": [{ name: "عمر السويدي", type: "Annual" }],
  "2026-05-22": [{ name: "عمر السويدي", type: "Annual" }, { name: "محمد النعيمي", type: "Sick" }],
  "2026-05-23": [{ name: "عمر السويدي", type: "Annual" }],
  "2026-05-26": [{ name: "مريم الشامسي", type: "Annual" }],
  "2026-05-27": [{ name: "مريم الشامسي", type: "Annual" }],
};

const leaveTypeColors: Record<string, string> = {
  Annual: "bg-blue-200 text-blue-900",
  Sick: "bg-red-200 text-red-900",
  Personal: "bg-purple-200 text-purple-900",
  Unpaid: "bg-gray-200 text-gray-900",
};

export default function LeavePage() {
  const [requests, setRequests] = useState<LeaveRequest[]>(pendingRequests);
  const [history, setHistory] = useState<LeaveRequest[]>(leaveHistory);
  const [requestOpen, setRequestOpen] = useState(false);

  const [form, setForm] = useState({
    type: "" as LeaveType | "",
    startDate: "",
    endDate: "",
    reason: "",
    coverPerson: "",
  });

  const present = teamMembers.filter((m) => m.status === "Present").length;
  const onLeave = teamMembers.filter((m) => m.status === "On Leave").length;
  const remote = teamMembers.filter((m) => m.status === "Remote").length;

  const nextHoliday = publicHolidays.find((h) => h.date >= "2026-05-22") || publicHolidays[0];
  const remainingAnnual = leaveBalance.annual.total - leaveBalance.annual.used;

  const calendarDays = Array.from({ length: 31 }, (_, i) => i + 1);
  const firstDayOfWeek = new Date(2026, 4, 1).getDay();

  const handleRequest = () => {
    const start = new Date(form.startDate);
    const end = new Date(form.endDate);
    const days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
    const request: LeaveRequest = {
      id: Date.now().toString(),
      employeeName: "أنا",
      type: (form.type || "Annual") as LeaveType,
      startDate: form.startDate,
      endDate: form.endDate,
      days,
      reason: form.reason,
      coverPerson: form.coverPerson,
      status: "Pending",
    };
    setRequests((prev) => [request, ...prev]);
    setForm({ type: "", startDate: "", endDate: "", reason: "", coverPerson: "" });
    setRequestOpen(false);
  };

  const handleApprove = (id: string) => {
    setRequests((prev) => prev.map((r) => r.id === id ? { ...r, status: "Approved" as LeaveStatus } : r));
  };

  const handleReject = (id: string) => {
    setRequests((prev) => prev.map((r) => r.id === id ? { ...r, status: "Rejected" as LeaveStatus } : r));
  };

  const statusBadge = (s: LeaveStatus) => {
    if (s === "Approved") return "bg-green-100 text-green-800";
    if (s === "Pending") return "bg-amber-100 text-amber-800";
    return "bg-red-100 text-red-800";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Leave & Attendance</h1>
        <Button className="bg-[#000000] hover:bg-[#111111]" onClick={() => setRequestOpen(true)}>
          <Plus className="w-4 h-4 me-2" /> Request Leave
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><CalendarDays className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Days Remaining (Annual)</p>
                <p className="text-2xl font-bold">{remainingAnnual}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><Palmtree className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Next Holiday</p>
                <p className="text-lg font-bold">{nextHoliday.name}</p>
                <p className="text-xs text-muted-foreground">{nextHoliday.date}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><Users className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Team On Leave Today</p>
                <p className="text-2xl font-bold">{onLeave}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Leave Balance */}
          <Card>
            <CardHeader><CardTitle className="text-sm">My Leave Balance</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Annual</span>
                    <span className="font-medium">{remainingAnnual}/{leaveBalance.annual.total}</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-100">
                    <div className="h-2 rounded-full bg-blue-500" style={{ width: `${(remainingAnnual / leaveBalance.annual.total) * 100}%` }} />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Sick</span>
                    <span className="font-medium">{leaveBalance.sick.total - leaveBalance.sick.used}/{leaveBalance.sick.total}</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-100">
                    <div className="h-2 rounded-full bg-red-500" style={{ width: `${((leaveBalance.sick.total - leaveBalance.sick.used) / leaveBalance.sick.total) * 100}%` }} />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Personal</span>
                    <span className="font-medium">{leaveBalance.personal.total - leaveBalance.personal.used}/{leaveBalance.personal.total}</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-100">
                    <div className="h-2 rounded-full bg-purple-500" style={{ width: `${((leaveBalance.personal.total - leaveBalance.personal.used) / leaveBalance.personal.total) * 100}%` }} />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pending Requests (Admin) */}
          <Card>
            <CardHeader><CardTitle className="text-sm">Pending Requests</CardTitle></CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-3 font-medium">Employee</th>
                    <th className="p-3 font-medium">Type</th>
                    <th className="p-3 font-medium">Dates</th>
                    <th className="p-3 font-medium">Days</th>
                    <th className="p-3 font-medium">Cover</th>
                    <th className="p-3 font-medium">Status</th>
                    <th className="p-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => (
                    <tr key={r.id} className="border-b hover:bg-muted/50 transition-colors">
                      <td className="p-3 font-medium">{r.employeeName}</td>
                      <td className="p-3"><Badge className={leaveTypeColors[r.type] + " text-xs"}>{r.type}</Badge></td>
                      <td className="p-3 text-xs">{r.startDate} → {r.endDate}</td>
                      <td className="p-3">{r.days}</td>
                      <td className="p-3 text-xs">{r.coverPerson}</td>
                      <td className="p-3"><Badge className={statusBadge(r.status) + " text-xs"}>{r.status}</Badge></td>
                      <td className="p-3">
                        {r.status === "Pending" && (
                          <div className="flex gap-1">
                            <Button size="sm" variant="ghost" className="h-7 text-xs text-green-700" onClick={() => handleApprove(r.id)}>
                              <CheckCircle className="w-3 h-3 me-1" /> Approve
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 text-xs text-red-700" onClick={() => handleReject(r.id)}>
                              <XCircle className="w-3 h-3 me-1" /> Reject
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {requests.length === 0 && (
                    <tr><td colSpan={7} className="p-4 text-center text-muted-foreground">No pending requests</td></tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Monthly Calendar View */}
          <Card>
            <CardHeader><CardTitle className="text-sm">May 2026 — Who&apos;s Out</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div key={d} className="p-1 font-medium text-muted-foreground">{d}</div>
                ))}
                {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                  <div key={`e-${i}`} className="p-1" />
                ))}
                {calendarDays.map((day) => {
                  const key = `2026-05-${String(day).padStart(2, "0")}`;
                  const entries = monthlyCalendar[key] || [];
                  const isToday = key === "2026-05-22";
                  return (
                    <div key={day} className={`p-1 min-h-[52px] rounded-md border text-left ${isToday ? "border-black bg-black/5" : "border-transparent"}`}>
                      <span className={`text-[10px] font-medium ${isToday ? "text-black" : ""}`}>{day}</span>
                      {entries.slice(0, 2).map((e, i) => (
                        <div key={i} className={`mt-0.5 text-[9px] truncate rounded px-0.5 py-px ${leaveTypeColors[e.type] || "bg-gray-100"}`}>
                          {e.name.split(" ")[0]}
                        </div>
                      ))}
                      {entries.length > 2 && <div className="text-[9px] text-muted-foreground">+{entries.length - 2}</div>}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Leave History */}
          <Card>
            <CardHeader><CardTitle className="text-sm">My Leave History</CardTitle></CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-3 font-medium">Type</th>
                    <th className="p-3 font-medium">Start</th>
                    <th className="p-3 font-medium">End</th>
                    <th className="p-3 font-medium">Days</th>
                    <th className="p-3 font-medium">Reason</th>
                    <th className="p-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.id} className="border-b hover:bg-muted/50 transition-colors">
                      <td className="p-3"><Badge className={leaveTypeColors[h.type] + " text-xs"}>{h.type}</Badge></td>
                      <td className="p-3 text-xs">{h.startDate}</td>
                      <td className="p-3 text-xs">{h.endDate}</td>
                      <td className="p-3">{h.days}</td>
                      <td className="p-3 text-xs max-w-[150px] truncate">{h.reason}</td>
                      <td className="p-3"><Badge className={statusBadge(h.status) + " text-xs"}>{h.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Team Attendance Today */}
          <Card>
            <CardHeader><CardTitle className="text-sm">Team Attendance Today</CardTitle></CardHeader>
            <CardContent>
              <div className="flex gap-4 mb-4 text-sm">
                <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded-full bg-green-500" /> {present} Present</div>
                <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded-full bg-red-500" /> {onLeave} Leave</div>
                <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded-full bg-blue-500" /> {remote} Remote</div>
              </div>
              <div className="space-y-1.5">
                {teamMembers.map((m) => (
                  <div key={m.name} className="flex items-center justify-between text-sm py-1 border-b last:border-0">
                    <span className="truncate">{m.name}</span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        m.status === "Present" ? "border-green-300 text-green-700" :
                        m.status === "On Leave" ? "border-red-300 text-red-700" :
                        "border-blue-300 text-blue-700"
                      }`}
                    >
                      {m.status === "Present" ? "Present" : m.status === "On Leave" ? `Leave (${m.leaveType})` : "Remote"}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* UAE Public Holidays */}
          <Card>
            <CardHeader><CardTitle className="text-sm">UAE Public Holidays 2026</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-3">
                {publicHolidays.map((h) => (
                  <div key={h.name} className="flex items-start justify-between py-1.5 border-b last:border-0">
                    <div>
                      <p className="text-sm font-medium">{h.name}</p>
                      <p className="text-xs text-muted-foreground">{h.nameAr}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs">{h.date}</p>
                      <p className="text-[10px] text-muted-foreground">{h.days} day{h.days > 1 ? "s" : ""}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={requestOpen} onOpenChange={setRequestOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Request Leave</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Leave Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: (v ?? "") as LeaveType | "" })}>
                <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Annual">Annual</SelectItem>
                  <SelectItem value="Sick">Sick</SelectItem>
                  <SelectItem value="Personal">Personal</SelectItem>
                  <SelectItem value="Unpaid">Unpaid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Reason</Label>
              <Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="سبب الإجازة / Reason" />
            </div>
            <div className="space-y-2">
              <Label>Cover Person</Label>
              <Select value={form.coverPerson} onValueChange={(v) => setForm({ ...form, coverPerson: v ?? "" })}>
                <SelectTrigger><SelectValue placeholder="Select cover" /></SelectTrigger>
                <SelectContent>
                  {coverPersons.map((p) => (<SelectItem key={p} value={p}>{p}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRequestOpen(false)}>Cancel</Button>
              <Button className="bg-[#000000] hover:bg-[#111111]" onClick={handleRequest} disabled={!form.startDate || !form.endDate}>Submit Request</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
