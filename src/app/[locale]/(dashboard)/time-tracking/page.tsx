"use client";

import { useState, useEffect, useRef } from "react";
import {
  Play,
  Pause,
  Square,
  Clock,
  DollarSign,
  TrendingUp,
  BarChart3,
  Plus,
  Download,
  Filter,
  X,
} from "lucide-react";
import { loadFromStorage, saveToStorage, exportToCSV } from "@/lib/local-storage";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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

interface TimeEntry {
  id: string;
  date: string;
  caseRef: string;
  caseName: string;
  description: string;
  duration: number;
  rate: number;
  billable: boolean;
  lawyer: string;
}

const initialEntries: TimeEntry[] = [
  { id: "1", date: "2024-06-18", caseRef: "2024/001", caseName: "Al Rashid v. Emirates Trading", description: "Drafted defense memorandum", duration: 3.5, rate: 500, billable: true, lawyer: "Ahmed Al Mansouri" },
  { id: "2", date: "2024-06-18", caseRef: "2024/003", caseName: "Dubai Trade Co. Dispute", description: "Court hearing attendance", duration: 4.0, rate: 750, billable: true, lawyer: "Ahmed Al Mansouri" },
  { id: "3", date: "2024-06-17", caseRef: "2024/002", caseName: "Sarah Holdings v. Tenant", description: "Client consultation call", duration: 1.5, rate: 500, billable: true, lawyer: "Fatima Al Hashimi" },
  { id: "4", date: "2024-06-17", caseRef: "2024/005", caseName: "Employment Wrongful Termination", description: "Legal research - precedent analysis", duration: 2.0, rate: 400, billable: true, lawyer: "Fatima Al Hashimi" },
  { id: "5", date: "2024-06-17", caseRef: "2024/001", caseName: "Al Rashid v. Emirates Trading", description: "Evidence review and organization", duration: 2.5, rate: 500, billable: true, lawyer: "Ahmed Al Mansouri" },
  { id: "6", date: "2024-06-16", caseRef: "2024/004", caseName: "Deyaar Construction Defects", description: "Expert witness meeting preparation", duration: 1.0, rate: 500, billable: true, lawyer: "Omar Al Suwaidi" },
  { id: "7", date: "2024-06-16", caseRef: "2024/003", caseName: "Dubai Trade Co. Dispute", description: "Settlement negotiation prep", duration: 3.0, rate: 750, billable: true, lawyer: "Ahmed Al Mansouri" },
  { id: "8", date: "2024-06-15", caseRef: "2024/002", caseName: "Sarah Holdings v. Tenant", description: "Document filing and administrative work", duration: 1.0, rate: 400, billable: false, lawyer: "Fatima Al Hashimi" },
  { id: "9", date: "2024-06-15", caseRef: "2024/001", caseName: "Al Rashid v. Emirates Trading", description: "Internal case strategy meeting", duration: 1.5, rate: 500, billable: false, lawyer: "Ahmed Al Mansouri" },
  { id: "10", date: "2024-06-14", caseRef: "2024/005", caseName: "Employment Wrongful Termination", description: "Witness statement drafting", duration: 2.0, rate: 400, billable: true, lawyer: "Omar Al Suwaidi" },
  { id: "11", date: "2024-06-14", caseRef: "2024/004", caseName: "Deyaar Construction Defects", description: "Site inspection with expert", duration: 3.5, rate: 500, billable: true, lawyer: "Omar Al Suwaidi" },
  { id: "12", date: "2024-06-13", caseRef: "2024/003", caseName: "Dubai Trade Co. Dispute", description: "Contract analysis and review", duration: 2.5, rate: 750, billable: true, lawyer: "Fatima Al Hashimi" },
  { id: "13", date: "2024-06-13", caseRef: "2024/001", caseName: "Al Rashid v. Emirates Trading", description: "Court submission preparation", duration: 4.0, rate: 500, billable: true, lawyer: "Ahmed Al Mansouri" },
  { id: "14", date: "2024-06-12", caseRef: "2024/002", caseName: "Sarah Holdings v. Tenant", description: "Lease agreement analysis", duration: 2.0, rate: 500, billable: true, lawyer: "Fatima Al Hashimi" },
];

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weeklyChartData = [6.5, 7.0, 5.5, 8.0, 4.0, 2.0, 0];

export default function TimeTrackingPage() {
  const [entries, setEntries] = useState<TimeEntry[]>(() => loadFromStorage("time_entries", initialEntries));
  const [addOpen, setAddOpen] = useState(false);
  const [filterLawyer, setFilterLawyer] = useState("all");
  const [filterCase, setFilterCase] = useState("all");

  // Timer state
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerPaused, setTimerPaused] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerCase, setTimerCase] = useState("2024/001");
  const [timerDesc, setTimerDesc] = useState("");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // New entry form
  const [newEntry, setNewEntry] = useState({
    date: new Date().toISOString().split("T")[0],
    caseRef: "",
    description: "",
    duration: "",
    rate: "500",
    billable: true,
  });

  useEffect(() => { saveToStorage("time_entries", entries); }, [entries]);

  useEffect(() => {
    if (timerRunning && !timerPaused) {
      intervalRef.current = setInterval(() => {
        setTimerSeconds((s) => s + 1);
      }, 1000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [timerRunning, timerPaused]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const startTimer = () => {
    setTimerRunning(true);
    setTimerPaused(false);
  };

  const pauseTimer = () => {
    setTimerPaused(!timerPaused);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  const stopTimer = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (timerSeconds > 0) {
      const hours = Math.round((timerSeconds / 3600) * 100) / 100;
      const entry: TimeEntry = {
        id: Date.now().toString(),
        date: new Date().toISOString().split("T")[0],
        caseRef: timerCase,
        caseName: timerCase === "2024/001" ? "Al Rashid v. Emirates Trading" : "General",
        description: timerDesc || "Timer session",
        duration: hours,
        rate: 500,
        billable: true,
        lawyer: "Ahmed Al Mansouri",
      };
      setEntries((prev) => [entry, ...prev]);
    }
    setTimerRunning(false);
    setTimerPaused(false);
    setTimerSeconds(0);
    setTimerDesc("");
  };

  const handleAddEntry = () => {
    const caseNames: Record<string, string> = {
      "2024/001": "Al Rashid v. Emirates Trading",
      "2024/002": "Sarah Holdings v. Tenant",
      "2024/003": "Dubai Trade Co. Dispute",
      "2024/004": "Deyaar Construction Defects",
      "2024/005": "Employment Wrongful Termination",
    };
    const entry: TimeEntry = {
      id: Date.now().toString(),
      date: newEntry.date,
      caseRef: newEntry.caseRef,
      caseName: caseNames[newEntry.caseRef] || "Other",
      description: newEntry.description,
      duration: parseFloat(newEntry.duration) || 0,
      rate: parseInt(newEntry.rate) || 500,
      billable: newEntry.billable,
      lawyer: "Ahmed Al Mansouri",
    };
    setEntries((prev) => [entry, ...prev]);
    setNewEntry({ date: new Date().toISOString().split("T")[0], caseRef: "", description: "", duration: "", rate: "500", billable: true });
    setAddOpen(false);
  };

  const filteredEntries = entries.filter((e) => {
    if (filterLawyer !== "all" && e.lawyer !== filterLawyer) return false;
    if (filterCase !== "all" && e.caseRef !== filterCase) return false;
    return true;
  });

  const totalHours = filteredEntries.reduce((sum, e) => sum + e.duration, 0);
  const billableHours = filteredEntries.filter((e) => e.billable).reduce((sum, e) => sum + e.duration, 0);
  const totalRevenue = filteredEntries.filter((e) => e.billable).reduce((sum, e) => sum + e.duration * e.rate, 0);
  const utilizationRate = totalHours > 0 ? Math.round((billableHours / totalHours) * 100) : 0;
  const maxChartVal = Math.max(...weeklyChartData);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Time Tracking</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToCSV(entries, "time_entries")}>
            <Download className="w-4 h-4 me-2" /> Export CSV
          </Button>
          <Button
            className="bg-[#000000] hover:bg-[#111111]"
            onClick={() => setAddOpen(true)}
          >
            <Plus className="w-4 h-4 me-2" /> Log Time
          </Button>
        </div>
      </div>

      {/* Active Timer */}
      <Card className="border-2 border-black/10">
        <CardContent className="p-4">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className={`text-3xl font-mono font-bold tabular-nums ${timerRunning && !timerPaused ? "text-black" : "text-gray-400"}`}>
                {formatTime(timerSeconds)}
              </div>
              <div className="flex items-center gap-1">
                {!timerRunning ? (
                  <Button size="icon" className="h-9 w-9 rounded-full bg-[#000000] hover:bg-[#111111]" onClick={startTimer}>
                    <Play className="w-4 h-4" />
                  </Button>
                ) : (
                  <>
                    <Button size="icon" variant="outline" className="h-9 w-9 rounded-full" onClick={pauseTimer}>
                      <Pause className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="outline" className="h-9 w-9 rounded-full border-red-200 text-red-600 hover:bg-red-50" onClick={stopTimer}>
                      <Square className="w-4 h-4" />
                    </Button>
                  </>
                )}
              </div>
            </div>
            <div className="h-8 w-px bg-gray-200" />
            <div className="flex-1 flex items-center gap-3">
              <Input
                placeholder="What are you working on?"
                value={timerDesc}
                onChange={(e) => setTimerDesc(e.target.value)}
                className="max-w-sm"
              />
              <Select value={timerCase} onValueChange={(v) => setTimerCase(v ?? "")}>
                <SelectTrigger className="w-44">
                  <SelectValue placeholder="Case" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2024/001">2024/001</SelectItem>
                  <SelectItem value="2024/002">2024/002</SelectItem>
                  <SelectItem value="2024/003">2024/003</SelectItem>
                  <SelectItem value="2024/004">2024/004</SelectItem>
                  <SelectItem value="2024/005">2024/005</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {timerRunning && (
              <Badge className="bg-green-100 text-green-700 border-0">
                <span className="w-2 h-2 rounded-full bg-green-500 mr-1.5 animate-pulse" />
                {timerPaused ? "Paused" : "Recording"}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Total Hours (Week)</p>
                <p className="text-2xl font-bold mt-1">{totalHours.toFixed(1)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                <Clock className="w-5 h-5 text-gray-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Billable Hours</p>
                <p className="text-2xl font-bold mt-1">{billableHours.toFixed(1)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Revenue</p>
                <p className="text-2xl font-bold mt-1">AED {totalRevenue.toLocaleString()}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Utilization Rate</p>
                <p className="text-2xl font-bold mt-1">{utilizationRate}%</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-purple-600" />
              </div>
            </div>
            <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-black rounded-full transition-all" style={{ width: `${utilizationRate}%` }} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Weekly Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Weekly Hours</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-3 h-40">
            {weeklyChartData.map((val, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-xs text-gray-500 font-medium">{val}h</span>
                <div className="w-full bg-gray-100 rounded-t-md relative" style={{ height: "100%" }}>
                  <div
                    className="absolute bottom-0 w-full bg-black rounded-t-md transition-all"
                    style={{ height: `${maxChartVal > 0 ? (val / maxChartVal) * 100 : 0}%` }}
                  />
                </div>
                <span className="text-xs text-gray-400">{weekDays[i]}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <Filter className="w-4 h-4 text-gray-400" />
        <Select value={filterLawyer} onValueChange={(v) => setFilterLawyer(v ?? "all")}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Lawyers" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Lawyers</SelectItem>
            <SelectItem value="Ahmed Al Mansouri">Ahmed Al Mansouri</SelectItem>
            <SelectItem value="Fatima Al Hashimi">Fatima Al Hashimi</SelectItem>
            <SelectItem value="Omar Al Suwaidi">Omar Al Suwaidi</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterCase} onValueChange={(v) => setFilterCase(v ?? "all")}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Cases" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Cases</SelectItem>
            <SelectItem value="2024/001">2024/001 - Al Rashid</SelectItem>
            <SelectItem value="2024/002">2024/002 - Sarah Holdings</SelectItem>
            <SelectItem value="2024/003">2024/003 - Dubai Trade</SelectItem>
            <SelectItem value="2024/004">2024/004 - Deyaar</SelectItem>
            <SelectItem value="2024/005">2024/005 - Employment</SelectItem>
          </SelectContent>
        </Select>
        {(filterLawyer !== "all" || filterCase !== "all") && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFilterLawyer("all");
              setFilterCase("all");
            }}
          >
            <X className="w-3 h-3 me-1" /> Clear
          </Button>
        )}
      </div>

      {/* Time Entries Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50/50 dark:bg-neutral-900/50">
                  <th className="text-left p-3 font-medium text-gray-500">Date</th>
                  <th className="text-left p-3 font-medium text-gray-500">Case</th>
                  <th className="text-left p-3 font-medium text-gray-500">Description</th>
                  <th className="text-left p-3 font-medium text-gray-500">Lawyer</th>
                  <th className="text-right p-3 font-medium text-gray-500">Duration</th>
                  <th className="text-right p-3 font-medium text-gray-500">Rate (AED)</th>
                  <th className="text-right p-3 font-medium text-gray-500">Amount (AED)</th>
                  <th className="text-center p-3 font-medium text-gray-500">Billable</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-gray-50 dark:hover:bg-neutral-900/50">
                    <td className="p-3 text-gray-600">{entry.date}</td>
                    <td className="p-3">
                      <div>
                        <Badge variant="outline" className="text-[10px] font-normal mb-0.5">
                          {entry.caseRef}
                        </Badge>
                        <p className="text-xs text-gray-400 truncate max-w-[180px]">{entry.caseName}</p>
                      </div>
                    </td>
                    <td className="p-3 max-w-[250px] truncate">{entry.description}</td>
                    <td className="p-3 text-gray-600">{entry.lawyer}</td>
                    <td className="p-3 text-right font-medium">{entry.duration.toFixed(1)}h</td>
                    <td className="p-3 text-right text-gray-600">{entry.rate}</td>
                    <td className="p-3 text-right font-medium">
                      {entry.billable ? (entry.duration * entry.rate).toLocaleString() : "—"}
                    </td>
                    <td className="p-3 text-center">
                      {entry.billable ? (
                        <Badge className="bg-green-100 text-green-700 border-0 text-[10px]">Billable</Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-gray-400">Non-billable</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Add Entry Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Log Time Entry</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={newEntry.date}
                  onChange={(e) => setNewEntry({ ...newEntry, date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Hours</Label>
                <Input
                  type="number"
                  step="0.5"
                  placeholder="0.0"
                  value={newEntry.duration}
                  onChange={(e) => setNewEntry({ ...newEntry, duration: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Case</Label>
              <Select value={newEntry.caseRef} onValueChange={(v) => setNewEntry({ ...newEntry, caseRef: v ?? "" })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select case" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2024/001">2024/001 - Al Rashid v. Emirates Trading</SelectItem>
                  <SelectItem value="2024/002">2024/002 - Sarah Holdings v. Tenant</SelectItem>
                  <SelectItem value="2024/003">2024/003 - Dubai Trade Co. Dispute</SelectItem>
                  <SelectItem value="2024/004">2024/004 - Deyaar Construction Defects</SelectItem>
                  <SelectItem value="2024/005">2024/005 - Employment Wrongful Termination</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Task Description</Label>
              <Textarea
                placeholder="Describe the work performed..."
                value={newEntry.description}
                onChange={(e) => setNewEntry({ ...newEntry, description: e.target.value })}
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Hourly Rate (AED)</Label>
                <Input
                  type="number"
                  value={newEntry.rate}
                  onChange={(e) => setNewEntry({ ...newEntry, rate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Billable</Label>
                <div className="flex items-center gap-2 h-9">
                  <Switch
                    checked={newEntry.billable}
                    onCheckedChange={(checked) => setNewEntry({ ...newEntry, billable: !!checked })}
                  />
                  <span className="text-sm text-gray-600">{newEntry.billable ? "Yes" : "No"}</span>
                </div>
              </div>
            </div>
            <Button className="w-full bg-[#000000] hover:bg-[#111111]" onClick={handleAddEntry}>
              Log Entry
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
