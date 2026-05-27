"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  Users,
  Briefcase,
  Filter,
  Gavel,
  Target,
  UserCircle,
} from "lucide-react";

type EventType = "hearing" | "meeting" | "deadline" | "client-meeting";
type ViewMode = "month" | "week" | "day";

interface CalendarEvent {
  id: number;
  title: string;
  date: number;
  time: string;
  type: EventType;
  caseRef: string;
  participants: string[];
}

const eventTypeColors: Record<EventType, { dot: string; bg: string; text: string; label: string }> = {
  hearing: { dot: "bg-red-500", bg: "bg-red-50", text: "text-red-700", label: "Court Hearing" },
  meeting: { dot: "bg-blue-500", bg: "bg-blue-50", text: "text-blue-700", label: "Internal Meeting" },
  deadline: { dot: "bg-emerald-500", bg: "bg-emerald-50", text: "text-emerald-700", label: "Deadline" },
  "client-meeting": { dot: "bg-purple-500", bg: "bg-purple-50", text: "text-purple-700", label: "Client Meeting" },
};

const mayEvents: CalendarEvent[] = [
  { id: 1, title: "Dubai Court — Al Mazroui v. Gulf Properties", date: 1, time: "09:00", type: "hearing", caseRef: "DC-COM-2026-04521", participants: ["Ahmed Al Mansouri", "Fatima Al Hashimi"] },
  { id: 2, title: "Team standup — weekly sync", date: 1, time: "14:00", type: "meeting", caseRef: "—", participants: ["All Lawyers"] },
  { id: 3, title: "File submission deadline — Employment Claim", date: 2, time: "17:00", type: "deadline", caseRef: "DC-LAB-2026-01952", participants: ["Omar Al Suwaidi"] },
  { id: 4, title: "Client review — Emirates Steel", date: 4, time: "10:30", type: "client-meeting", caseRef: "DC-COM-2026-03187", participants: ["Khalid Al Zaabi", "Client Rep"] },
  { id: 5, title: "Abu Dhabi Court — Insurance Claim", date: 5, time: "09:30", type: "hearing", caseRef: "AD-INS-2026-00891", participants: ["Layla Al Kaabi"] },
  { id: 6, title: "Expert report submission", date: 5, time: "16:00", type: "deadline", caseRef: "DC-COM-2026-04521", participants: ["Ahmed Al Mansouri"] },
  { id: 7, title: "Client meeting — Noor Investments", date: 7, time: "11:00", type: "client-meeting", caseRef: "DC-COM-2025-01456", participants: ["Fatima Al Hashimi", "Noor CFO"] },
  { id: 8, title: "DIFC Court — Lease dispute hearing", date: 8, time: "10:00", type: "hearing", caseRef: "DIFC-2026-00234", participants: ["Ahmed Al Mansouri", "Omar Al Suwaidi"] },
  { id: 9, title: "Contract review deadline", date: 8, time: "17:00", type: "deadline", caseRef: "DC-COM-2026-03187", participants: ["Khalid Al Zaabi"] },
  { id: 10, title: "Partner meeting — Q2 review", date: 11, time: "09:00", type: "meeting", caseRef: "—", participants: ["All Partners"] },
  { id: 11, title: "Dubai Court — Fraud case continued", date: 12, time: "10:00", type: "hearing", caseRef: "DC-CRIM-2026-00567", participants: ["Omar Al Suwaidi"] },
  { id: 12, title: "Client onboarding — Deyaar Development", date: 13, time: "14:00", type: "client-meeting", caseRef: "DC-RE-2026-00789", participants: ["Fatima Al Hashimi", "Deyaar Legal"] },
  { id: 13, title: "Memo due — Partnership dissolution", date: 14, time: "17:00", type: "deadline", caseRef: "DC-COM-2026-01234", participants: ["Layla Al Kaabi"] },
  { id: 14, title: "Abu Dhabi Court — Family case", date: 15, time: "09:00", type: "hearing", caseRef: "AD-FAM-2026-00321", participants: ["Layla Al Kaabi"] },
  { id: 15, title: "Lunch meeting — Bar Association", date: 15, time: "12:30", type: "meeting", caseRef: "—", participants: ["Ahmed Al Mansouri"] },
  { id: 16, title: "Client call — Al Rashid Holdings", date: 18, time: "10:00", type: "client-meeting", caseRef: "DC-COM-2026-04521", participants: ["Ahmed Al Mansouri", "Mohammed Al Rashid"] },
  { id: 17, title: "Filing deadline — Appeal brief", date: 19, time: "17:00", type: "deadline", caseRef: "DC-COM-2025-01456", participants: ["Fatima Al Hashimi"] },
  { id: 18, title: "Dubai Court — Employment tribunal", date: 20, time: "09:00", type: "hearing", caseRef: "DC-LAB-2026-01952", participants: ["Omar Al Suwaidi", "Fatima Al Hashimi"] },
  { id: 19, title: "Internal training — New MOJ portal", date: 21, time: "14:00", type: "meeting", caseRef: "—", participants: ["All Staff"] },
  { id: 20, title: "Witness statement deadline", date: 22, time: "17:00", type: "deadline", caseRef: "DC-CRIM-2026-00567", participants: ["Omar Al Suwaidi"] },
  { id: 21, title: "DIFC Court — Arbitration hearing", date: 25, time: "10:00", type: "hearing", caseRef: "DIFC-2026-00234", participants: ["Ahmed Al Mansouri"] },
  { id: 22, title: "Client update — Emirates Steel", date: 26, time: "11:00", type: "client-meeting", caseRef: "DC-COM-2026-03187", participants: ["Khalid Al Zaabi", "Client Legal"] },
  { id: 23, title: "Case strategy meeting", date: 27, time: "09:00", type: "meeting", caseRef: "DC-COM-2026-04521", participants: ["Ahmed Al Mansouri", "Fatima Al Hashimi", "Omar Al Suwaidi"] },
  { id: 24, title: "Settlement offer response deadline", date: 28, time: "17:00", type: "deadline", caseRef: "DC-COM-2025-01456", participants: ["Fatima Al Hashimi"] },
  { id: 25, title: "Dubai Court — Real estate appeal", date: 29, time: "09:30", type: "hearing", caseRef: "DC-RE-2026-00789", participants: ["Ahmed Al Mansouri", "Layla Al Kaabi"] },
];

const daysInMay2026 = 31;
const firstDayOfWeek = 5; // May 1, 2026 is a Friday (0=Sun)
const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarPage() {
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [filterType, setFilterType] = useState("all");
  const [filterLawyer, setFilterLawyer] = useState("all");
  const [filterCase, setFilterCase] = useState("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newEvent, setNewEvent] = useState({
    title: "",
    date: "",
    time: "",
    type: "" as string,
    caseLink: "",
    participants: "",
    reminder: "1-day",
    repeat: "none",
  });

  const filteredEvents = mayEvents.filter((e) => {
    if (filterType !== "all" && e.type !== filterType) return false;
    if (filterLawyer !== "all" && !e.participants.some((p) => p.toLowerCase().includes(filterLawyer))) return false;
    if (filterCase !== "all" && e.caseRef !== filterCase) return false;
    return true;
  });

  const eventsForDay = (day: number) => filteredEvents.filter((e) => e.date === day);

  const selectedDayEvents = selectedDay ? eventsForDay(selectedDay) : [];

  const today = 22;

  const upcomingEvents = filteredEvents
    .filter((e) => e.date >= today && e.date <= today + 7)
    .sort((a, b) => a.date - b.date || a.time.localeCompare(b.time))
    .slice(0, 5);

  const calendarCells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMay2026; d++) calendarCells.push(d);
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);

  const uniqueCaseRefs = [...new Set(mayEvents.map((e) => e.caseRef).filter((r) => r !== "—"))];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-md flex items-center justify-center">
            <CalendarIcon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Legal Calendar</h1>
            <p className="text-sm text-gray-500">Shared firm calendar — court dates, deadlines, meetings</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex border rounded-md overflow-hidden">
            {(["month", "week", "day"] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 text-xs font-medium capitalize ${viewMode === mode ? "bg-black text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
              >
                {mode}
              </button>
            ))}
          </div>
          <Button onClick={() => setShowAddForm(!showAddForm)} className="bg-black hover:bg-gray-800 text-white gap-2">
            <Plus className="w-4 h-4" /> Add Event
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3 flex-wrap">
            <Filter className="w-4 h-4 text-gray-400" />
            <Select value={filterType} onValueChange={(v) => setFilterType(v ?? "all")}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Event type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="hearing">Court Hearings</SelectItem>
                <SelectItem value="meeting">Internal Meetings</SelectItem>
                <SelectItem value="deadline">Deadlines</SelectItem>
                <SelectItem value="client-meeting">Client Meetings</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterLawyer} onValueChange={(v) => setFilterLawyer(v ?? "all")}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Lawyer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Lawyers</SelectItem>
                <SelectItem value="ahmed">Ahmed Al Mansouri</SelectItem>
                <SelectItem value="fatima">Fatima Al Hashimi</SelectItem>
                <SelectItem value="omar">Omar Al Suwaidi</SelectItem>
                <SelectItem value="layla">Layla Al Kaabi</SelectItem>
                <SelectItem value="khalid">Khalid Al Zaabi</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterCase} onValueChange={(v) => setFilterCase(v ?? "all")}>
              <SelectTrigger className="w-52">
                <SelectValue placeholder="Case" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Cases</SelectItem>
                {uniqueCaseRefs.map((ref) => (
                  <SelectItem key={ref} value={ref}>{ref}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* Legend */}
            <div className="ml-auto flex items-center gap-3 text-xs text-gray-500">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> Hearing</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" /> Meeting</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Deadline</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500" /> Client</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Add Event Form */}
      {showAddForm && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Add New Event</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="col-span-2 space-y-1.5">
                <label className="text-xs font-medium text-gray-600">Title</label>
                <Input
                  value={newEvent.title}
                  onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                  placeholder="Event title..."
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-600">Date</label>
                <Input
                  type="date"
                  value={newEvent.date}
                  onChange={(e) => setNewEvent({ ...newEvent, date: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-600">Time</label>
                <Input
                  type="time"
                  value={newEvent.time}
                  onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-600">Type</label>
                <Select value={newEvent.type} onValueChange={(v) => setNewEvent({ ...newEvent, type: v ?? "" })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hearing">Hearing</SelectItem>
                    <SelectItem value="deadline">Deadline</SelectItem>
                    <SelectItem value="meeting">Meeting</SelectItem>
                    <SelectItem value="client-meeting">Follow-up</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-600">Case Link</label>
                <Input
                  value={newEvent.caseLink}
                  onChange={(e) => setNewEvent({ ...newEvent, caseLink: e.target.value })}
                  placeholder="Case ref..."
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-600">Reminder</label>
                <Select value={newEvent.reminder} onValueChange={(v) => setNewEvent({ ...newEvent, reminder: v ?? "1-day" })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="30-min">30 minutes before</SelectItem>
                    <SelectItem value="1-hour">1 hour before</SelectItem>
                    <SelectItem value="1-day">1 day before</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-600">Repeat</label>
                <Select value={newEvent.repeat} onValueChange={(v) => setNewEvent({ ...newEvent, repeat: v ?? "none" })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 md:col-span-4 space-y-1.5">
                <label className="text-xs font-medium text-gray-600">Participants</label>
                <Input
                  value={newEvent.participants}
                  onChange={(e) => setNewEvent({ ...newEvent, participants: e.target.value })}
                  placeholder="Comma-separated names..."
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" size="sm" onClick={() => setShowAddForm(false)}>Cancel</Button>
              <Button size="sm" className="bg-black hover:bg-gray-800 text-white" onClick={() => setShowAddForm(false)}>Save Event</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-12 gap-6">
        {/* Calendar Grid */}
        <div className="col-span-12 lg:col-span-8">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Button variant="ghost" size="icon" className="h-8 w-8"><ChevronLeft className="w-4 h-4" /></Button>
                  <CardTitle className="text-base font-semibold">May 2026</CardTitle>
                  <Button variant="ghost" size="icon" className="h-8 w-8"><ChevronRight className="w-4 h-4" /></Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {viewMode === "month" && (
                <div className="grid grid-cols-7">
                  {weekDays.map((day) => (
                    <div key={day} className="py-2 text-center text-xs font-semibold text-gray-500 border-b">
                      {day}
                    </div>
                  ))}
                  {calendarCells.map((day, i) => {
                    const dayEvents = day ? eventsForDay(day) : [];
                    const isToday = day === today;
                    const isSelected = day === selectedDay;
                    return (
                      <div
                        key={i}
                        onClick={() => day && setSelectedDay(day)}
                        className={`min-h-[80px] p-1.5 border-b border-r cursor-pointer transition-colors ${
                          isSelected ? "bg-gray-100" : "hover:bg-gray-50"
                        } ${!day ? "bg-gray-50/50" : ""}`}
                      >
                        {day && (
                          <>
                            <div className={`text-xs font-medium mb-1 w-6 h-6 flex items-center justify-center rounded-full ${
                              isToday ? "bg-black text-white" : "text-gray-700"
                            }`}>
                              {day}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {dayEvents.slice(0, 3).map((e) => (
                                <span key={e.id} className={`w-1.5 h-1.5 rounded-full ${eventTypeColors[e.type].dot}`} />
                              ))}
                              {dayEvents.length > 3 && (
                                <span className="text-[9px] text-gray-400">+{dayEvents.length - 3}</span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {viewMode === "week" && (
                <div className="space-y-2">
                  {(() => {
                    const weekStart = Math.max(1, today - ((today + firstDayOfWeek - 1) % 7));
                    const days = Array.from({ length: 7 }, (_, i) => weekStart + i).filter((d) => d <= 31);
                    return days.map((day) => {
                      const dayEvents = eventsForDay(day);
                      return (
                        <div key={day} className={`flex gap-4 p-3 rounded-md border ${day === today ? "border-black" : ""}`}>
                          <div className="w-16 shrink-0 text-center">
                            <p className="text-xs text-gray-400">{weekDays[(firstDayOfWeek + day - 1) % 7]}</p>
                            <p className={`text-lg font-bold ${day === today ? "text-black" : "text-gray-700"}`}>{day}</p>
                          </div>
                          <div className="flex-1 space-y-1">
                            {dayEvents.length === 0 && <p className="text-xs text-gray-300 py-1">No events</p>}
                            {dayEvents.map((e) => (
                              <div key={e.id} className={`flex items-center gap-2 px-2 py-1 rounded text-xs ${eventTypeColors[e.type].bg} ${eventTypeColors[e.type].text}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${eventTypeColors[e.type].dot}`} />
                                <span className="font-medium tabular-nums">{e.time}</span>
                                <span className="truncate">{e.title}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
              {viewMode === "day" && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-500 mb-3">
                    {weekDays[(firstDayOfWeek + (selectedDay ?? today) - 1) % 7]}, May {selectedDay ?? today}, 2026
                  </p>
                  {eventsForDay(selectedDay ?? today).length === 0 && (
                    <p className="text-sm text-gray-400 py-8 text-center">No events for this day</p>
                  )}
                  {eventsForDay(selectedDay ?? today).map((e) => (
                    <div key={e.id} className="flex gap-4 p-3 rounded-md border">
                      <div className="w-16 shrink-0 text-center">
                        <p className="text-sm font-semibold tabular-nums">{e.time}</p>
                        <span className={`inline-block w-2 h-2 rounded-full mt-1 ${eventTypeColors[e.type].dot}`} />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium">{e.title}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{e.caseRef} · {e.participants.join(", ")}</p>
                      </div>
                      <Badge className={`${eventTypeColors[e.type].bg} ${eventTypeColors[e.type].text} shrink-0`}>
                        {eventTypeColors[e.type].label}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Selected Day Events */}
          {selectedDay && selectedDayEvents.length > 0 && viewMode === "month" && (
            <Card className="mt-6">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">
                  Events — May {selectedDay}, 2026
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {selectedDayEvents.map((e) => (
                    <div key={e.id} className="flex items-start gap-3 p-3 rounded-md border">
                      <div className={`w-8 h-8 rounded-md flex items-center justify-center ${eventTypeColors[e.type].bg}`}>
                        {e.type === "hearing" ? <Gavel className={`w-4 h-4 ${eventTypeColors[e.type].text}`} /> :
                         e.type === "deadline" ? <Target className={`w-4 h-4 ${eventTypeColors[e.type].text}`} /> :
                         e.type === "client-meeting" ? <UserCircle className={`w-4 h-4 ${eventTypeColors[e.type].text}`} /> :
                         <Users className={`w-4 h-4 ${eventTypeColors[e.type].text}`} />}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-0.5">
                          <Badge className={`text-[10px] ${eventTypeColors[e.type].bg} ${eventTypeColors[e.type].text}`}>
                            {eventTypeColors[e.type].label}
                          </Badge>
                          <span className="text-xs text-gray-400 tabular-nums">{e.time}</span>
                        </div>
                        <p className="text-sm font-medium">{e.title}</p>
                        <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                          <span className="flex items-center gap-1"><Briefcase className="w-3 h-3" />{e.caseRef}</span>
                          <span className="flex items-center gap-1"><Users className="w-3 h-3" />{e.participants.join(", ")}</span>
                        </div>
                      </div>
                      <span className="text-xs text-gray-300 tabular-nums">May {e.date}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar — Upcoming */}
        <div className="col-span-12 lg:col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Clock className="w-4 h-4 text-gray-500" />
                Upcoming (Next 7 Days)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {upcomingEvents.map((e) => (
                  <div
                    key={e.id}
                    className="flex items-start gap-3 p-2.5 rounded-md hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => setSelectedDay(e.date)}
                  >
                    <div className="shrink-0 text-center w-10">
                      <p className="text-[10px] text-gray-400 uppercase">{weekDays[(firstDayOfWeek + e.date - 1) % 7]}</p>
                      <p className="text-sm font-bold">{e.date}</p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${eventTypeColors[e.type].dot}`} />
                        <span className="text-xs text-gray-400 tabular-nums">{e.time}</span>
                      </div>
                      <p className="text-sm font-medium truncate">{e.title}</p>
                      <p className="text-[11px] text-gray-400 truncate">{e.caseRef}</p>
                    </div>
                  </div>
                ))}
                {upcomingEvents.length === 0 && (
                  <p className="text-sm text-gray-400 text-center py-4">No upcoming events</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
