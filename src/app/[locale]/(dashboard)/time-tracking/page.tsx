"use client";

import { useState, useEffect, useRef, useCallback } from "react";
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
  Loader2,
} from "lucide-react";
import { exportToCSV } from "@/lib/local-storage";
import { createClient } from "@/lib/supabase/client";
import { getProfiles, type ProfileOption } from "@/lib/supabase/queries";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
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
  entry_date: string | null;
  case_id: string | null;
  caseFile: string;
  caseName: string;
  description: string;
  duration: number;
  rate: number;
  billable: boolean;
  lawyer: string;
}

interface CaseOption {
  id: string;
  file_number: string;
  subject: string;
}

const weekDayKeys = ["dayMon", "dayTue", "dayWed", "dayThu", "dayFri", "daySat", "daySun"] as const;

export default function TimeTrackingPage() {
  const t = useTranslations("timeTracking");
  const tCommon = useTranslations("common");
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  const weekDays = weekDayKeys.map((k) => t(k));
  const supabase = createClient();

  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [cases, setCases] = useState<CaseOption[]>([]);
  const [currentLawyer, setCurrentLawyer] = useState("");
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [filterLawyer, setFilterLawyer] = useState("all");
  const [filterCase, setFilterCase] = useState("all");

  // Timer state
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerPaused, setTimerPaused] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerCase, setTimerCase] = useState("");
  const [timerDesc, setTimerDesc] = useState("");
  const [timerRate, setTimerRate] = useState("500");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Parse a user-entered rate string: empty -> default 500, otherwise parseFloat
  // so a deliberate 0 and fractional rates are kept; fall back to 500 only on NaN.
  const parseRate = (v: string) => {
    if (v.trim() === "") return 500;
    const n = parseFloat(v);
    return Number.isNaN(n) ? 500 : n;
  };

  const [newEntry, setNewEntry] = useState({
    date: new Date().toISOString().split("T")[0],
    case_id: "",
    description: "",
    duration: "",
    rate: "500",
    billable: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [{ data: entryData, error: eErr }, { data: caseData, error: cErr }] = await Promise.all([
        supabase
          .from("time_entries")
          .select("id, entry_date, case_id, description, duration, rate, billable, lawyer, cases:case_id(file_number, subject)")
          .order("entry_date", { ascending: false }),
        supabase.from("cases").select("id, file_number, subject").order("file_number", { ascending: false }),
      ]);
      if (eErr) throw eErr;
      if (cErr) throw cErr;

      setCases(caseData ?? []);
      setEntries(
        (entryData ?? []).map((e) => {
          const c = Array.isArray(e.cases) ? e.cases[0] : e.cases;
          return {
            id: e.id,
            entry_date: e.entry_date,
            case_id: e.case_id,
            caseFile: c?.file_number ?? "",
            caseName: c?.subject ?? "",
            description: e.description ?? "",
            duration: Number(e.duration),
            rate: Number(e.rate),
            billable: e.billable ?? true,
            lawyer: e.lawyer ?? "",
          };
        })
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load time entries");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    load();
    getProfiles(supabase).then(setProfiles).catch(() => {});
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: prof } = await supabase.from("profiles").select("full_name_en, full_name_ar").eq("id", user.id).single();
        // Always store the canonical English name so the same person isn't split
        // across languages (the lawyer column is free text shared by both locales).
        if (prof) setCurrentLawyer(prof.full_name_en);
      }
    })();
  }, [load, supabase, locale]);

  useEffect(() => {
    if (timerRunning && !timerPaused) {
      intervalRef.current = setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [timerRunning, timerPaused]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const startTimer = () => { setTimerRunning(true); setTimerPaused(false); };
  const pauseTimer = () => { setTimerPaused(!timerPaused); if (intervalRef.current) clearInterval(intervalRef.current); };

  const stopTimer = async () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (timerSeconds > 0) {
      const hours = Math.round((timerSeconds / 3600) * 100) / 100;
      setSaving(true);
      const { error: insErr } = await supabase.from("time_entries").insert({
        entry_date: new Date().toISOString().split("T")[0],
        case_id: timerCase || null,
        description: timerDesc || "Timer session",
        duration: hours,
        rate: parseRate(timerRate),
        billable: true,
        lawyer: currentLawyer || null,
      });
      setSaving(false);
      if (insErr) setError(insErr.message);
      else await load();
    }
    setTimerRunning(false);
    setTimerPaused(false);
    setTimerSeconds(0);
    setTimerDesc("");
  };

  const handleAddEntry = async () => {
    setSaving(true);
    const { error: insErr } = await supabase.from("time_entries").insert({
      entry_date: newEntry.date || null,
      case_id: newEntry.case_id || null,
      description: newEntry.description,
      duration: parseFloat(newEntry.duration) || 0,
      rate: parseRate(newEntry.rate),
      billable: newEntry.billable,
      lawyer: currentLawyer || null,
    });
    setSaving(false);
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setNewEntry({ date: new Date().toISOString().split("T")[0], case_id: "", description: "", duration: "", rate: "500", billable: true });
    setAddOpen(false);
    await load();
  };

  // The lawyer column is free text. A name saved in Arabic on /ar and English on
  // /en would otherwise split the same person. Canonicalize any stored Arabic name
  // back to the profile's English name, then localize only for display.
  const arToEn = new Map(profiles.filter((p) => p.full_name_ar).map((p) => [p.full_name_ar as string, p.full_name_en]));
  const enToLocalized = new Map(profiles.map((p) => [p.full_name_en, locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en]));
  const canonicalLawyer = (v: string) => arToEn.get(v) ?? v;
  const lawyerLabel = (v: string) => {
    const en = canonicalLawyer(v);
    return enToLocalized.get(en) ?? en;
  };

  const lawyerOptions = Array.from(new Set(entries.map((e) => canonicalLawyer(e.lawyer)).filter(Boolean)));

  const filteredEntries = entries.filter((e) => {
    if (filterLawyer !== "all" && canonicalLawyer(e.lawyer) !== filterLawyer) return false;
    if (filterCase !== "all" && e.case_id !== filterCase) return false;
    return true;
  });

  const totalHours = filteredEntries.reduce((sum, e) => sum + e.duration, 0);
  const billableHours = filteredEntries.filter((e) => e.billable).reduce((sum, e) => sum + e.duration, 0);
  const totalRevenue = filteredEntries.filter((e) => e.billable).reduce((sum, e) => sum + e.duration * e.rate, 0);
  const utilizationRate = totalHours > 0 ? Math.round((billableHours / totalHours) * 100) : 0;

  // Weekly chart derived from real entries: hours summed by weekday (Mon..Sun).
  const weeklyChartData = (() => {
    const buckets = [0, 0, 0, 0, 0, 0, 0];
    filteredEntries.forEach((e) => {
      if (!e.entry_date) return;
      const day = new Date(e.entry_date + "T00:00:00").getDay(); // 0=Sun..6=Sat (parse as local)
      const idx = day === 0 ? 6 : day - 1; // Mon=0..Sun=6
      buckets[idx] += e.duration;
    });
    return buckets;
  })();
  const maxChartVal = Math.max(...weeklyChartData, 0);

  // Base UI <SelectValue> needs an items map (value -> label).
  const caseTimerItems = Object.fromEntries(cases.map((c) => [c.id, c.file_number]));
  const caseAddItems = Object.fromEntries(cases.map((c) => [c.id, `${c.file_number} - ${c.subject}`]));
  const caseFilterItems = { all: t("allCases"), ...Object.fromEntries(cases.map((c) => [c.id, `${c.file_number} - ${c.subject.split(" ").slice(0, 2).join(" ")}`])) };
  const lawyerFilterItems = { all: t("allLawyers"), ...Object.fromEntries(lawyerOptions.map((l) => [l, lawyerLabel(l)])) };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={entries.length === 0} onClick={() => exportToCSV(entries.map((e) => ({ date: e.entry_date ?? "", case: e.caseFile, description: e.description, lawyer: e.lawyer, duration: e.duration, rate: e.rate, billable: e.billable ? "Yes" : "No" })), "time_entries")}>
            <Download className="w-4 h-4 me-2" /> {t("exportCsv")}
          </Button>
          <Button className="bg-[#000000] hover:bg-[#111111]" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4 me-2" /> {t("logTime")}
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
                  <Button size="icon" className="h-9 w-9 rounded-full bg-[#000000] hover:bg-[#111111]" onClick={startTimer}><Play className="w-4 h-4" /></Button>
                ) : (
                  <>
                    <Button size="icon" variant="outline" className="h-9 w-9 rounded-full" onClick={pauseTimer}><Pause className="w-4 h-4" /></Button>
                    <Button size="icon" variant="outline" className="h-9 w-9 rounded-full border-red-200 text-red-600 hover:bg-red-50" onClick={stopTimer} disabled={saving}><Square className="w-4 h-4" /></Button>
                  </>
                )}
              </div>
            </div>
            <div className="h-8 w-px bg-gray-200" />
            <div className="flex-1 flex items-center gap-3">
              <Input placeholder={t("workingOn")} value={timerDesc} onChange={(e) => setTimerDesc(e.target.value)} className="max-w-sm" />
              <Select items={caseTimerItems} value={timerCase} onValueChange={(v) => setTimerCase(v ?? "")}>
                <SelectTrigger className="w-44"><SelectValue placeholder={t("casePlaceholder")} /></SelectTrigger>
                <SelectContent>{cases.map((c) => <SelectItem key={c.id} value={c.id}>{c.file_number}</SelectItem>)}</SelectContent>
              </Select>
              <Input type="number" aria-label={t("hourlyRate")} placeholder={t("hourlyRate")} value={timerRate} onChange={(e) => setTimerRate(e.target.value)} className="w-28" />
            </div>
            {timerRunning && (
              <Badge className="bg-green-100 text-green-700 border-0">
                <span className="w-2 h-2 rounded-full bg-green-500 mr-1.5 animate-pulse" />
                {timerPaused ? t("paused") : t("recording")}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-gray-400"><Loader2 className="w-5 h-5 animate-spin me-2" /> {tCommon("loading")}</div>
      ) : error ? (
        <div className="text-center py-24"><p className="text-red-600 text-sm mb-3">{error}</p><Button variant="outline" size="sm" onClick={load}>{tCommon("retry")}</Button></div>
      ) : (
      <>
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><div className="flex items-center justify-between">
          <div><p className="text-xs text-gray-500 uppercase tracking-wide">{t("totalHours")}</p><p className="text-2xl font-bold mt-1">{totalHours.toFixed(1)}</p></div>
          <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center"><Clock className="w-5 h-5 text-gray-600" /></div>
        </div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center justify-between">
          <div><p className="text-xs text-gray-500 uppercase tracking-wide">{t("billableHours")}</p><p className="text-2xl font-bold mt-1">{billableHours.toFixed(1)}</p></div>
          <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center"><TrendingUp className="w-5 h-5 text-green-600" /></div>
        </div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center justify-between">
          <div><p className="text-xs text-gray-500 uppercase tracking-wide">{t("revenue")}</p><p className="text-2xl font-bold mt-1">AED {totalRevenue.toLocaleString()}</p></div>
          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center"><DollarSign className="w-5 h-5 text-blue-600" /></div>
        </div></CardContent></Card>
        <Card><CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div><p className="text-xs text-gray-500 uppercase tracking-wide">{t("utilization")}</p><p className="text-2xl font-bold mt-1">{utilizationRate}%</p></div>
            <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center"><BarChart3 className="w-5 h-5 text-purple-600" /></div>
          </div>
          <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-black rounded-full transition-all" style={{ width: `${utilizationRate}%` }} /></div>
        </CardContent></Card>
      </div>

      {/* Weekly Chart */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">{t("hoursByWeekday")}</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-end gap-3 h-40">
            {weeklyChartData.map((val, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-xs text-gray-500 font-medium">{val.toFixed(1)}h</span>
                <div className="w-full bg-gray-100 rounded-t-md relative" style={{ height: "100%" }}>
                  <div className="absolute bottom-0 w-full bg-black rounded-t-md transition-all" style={{ height: `${maxChartVal > 0 ? (val / maxChartVal) * 100 : 0}%` }} />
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
        <Select items={lawyerFilterItems} value={filterLawyer} onValueChange={(v) => setFilterLawyer(v ?? "all")}>
          <SelectTrigger className="w-48"><SelectValue placeholder={t("allLawyers")} /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("allLawyers")}</SelectItem>
            {lawyerOptions.map((l) => <SelectItem key={l} value={l}>{lawyerLabel(l)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select items={caseFilterItems} value={filterCase} onValueChange={(v) => setFilterCase(v ?? "all")}>
          <SelectTrigger className="w-48"><SelectValue placeholder={t("allCases")} /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("allCases")}</SelectItem>
            {cases.map((c) => <SelectItem key={c.id} value={c.id}>{c.file_number} - {c.subject.split(" ").slice(0, 2).join(" ")}</SelectItem>)}
          </SelectContent>
        </Select>
        {(filterLawyer !== "all" || filterCase !== "all") && (
          <Button variant="ghost" size="sm" onClick={() => { setFilterLawyer("all"); setFilterCase("all"); }}>
            <X className="w-3 h-3 me-1" /> {t("clear")}
          </Button>
        )}
      </div>

      {/* Time Entries Table */}
      <Card><CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50/50 dark:bg-neutral-900/50">
                <th className="text-start p-3 font-medium text-gray-500">{t("date")}</th>
                <th className="text-start p-3 font-medium text-gray-500">{t("case")}</th>
                <th className="text-start p-3 font-medium text-gray-500">{t("description")}</th>
                <th className="text-start p-3 font-medium text-gray-500">{t("lawyer")}</th>
                <th className="text-end p-3 font-medium text-gray-500">{t("duration")}</th>
                <th className="text-end p-3 font-medium text-gray-500">{t("rate")}</th>
                <th className="text-end p-3 font-medium text-gray-500">{t("amount")}</th>
                <th className="text-center p-3 font-medium text-gray-500">{t("billable")}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredEntries.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-gray-400">{t("noEntries")}</td></tr>
              ) : filteredEntries.map((entry) => (
                <tr key={entry.id} className="hover:bg-gray-50 dark:hover:bg-neutral-900/50">
                  <td className="p-3 text-gray-600">{entry.entry_date || "—"}</td>
                  <td className="p-3">
                    <div>
                      <Badge variant="outline" className="text-[10px] font-normal mb-0.5">{entry.caseFile || "—"}</Badge>
                      <p className="text-xs text-gray-400 truncate max-w-[180px]">{entry.caseName}</p>
                    </div>
                  </td>
                  <td className="p-3 max-w-[250px] truncate">{entry.description}</td>
                  <td className="p-3 text-gray-600">{entry.lawyer ? lawyerLabel(entry.lawyer) : "—"}</td>
                  <td className="p-3 text-end font-medium">{entry.duration.toFixed(1)}h</td>
                  <td className="p-3 text-end text-gray-600">{entry.rate}</td>
                  <td className="p-3 text-end font-medium">{entry.billable ? (entry.duration * entry.rate).toLocaleString() : "—"}</td>
                  <td className="p-3 text-center">
                    {entry.billable ? <Badge className="bg-green-100 text-green-700 border-0 text-[10px]">{t("billable")}</Badge> : <Badge variant="outline" className="text-[10px] text-gray-400">{t("nonBillable")}</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent></Card>
      </>
      )}

      {/* Add Entry Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t("logTimeEntry")}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>{t("date")}</Label><Input type="date" value={newEntry.date} onChange={(e) => setNewEntry({ ...newEntry, date: e.target.value })} /></div>
              <div className="space-y-2"><Label>{t("hours")}</Label><Input type="number" step="0.5" placeholder="0.0" value={newEntry.duration} onChange={(e) => setNewEntry({ ...newEntry, duration: e.target.value })} /></div>
            </div>
            <div className="space-y-2">
              <Label>{t("case")}</Label>
              <Select items={caseAddItems} value={newEntry.case_id} onValueChange={(v) => setNewEntry({ ...newEntry, case_id: v ?? "" })}>
                <SelectTrigger><SelectValue placeholder={t("selectCase")} /></SelectTrigger>
                <SelectContent>{cases.map((c) => <SelectItem key={c.id} value={c.id}>{c.file_number} - {c.subject}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("taskDescription")}</Label>
              <Textarea placeholder={t("taskDescription")} value={newEntry.description} onChange={(e) => setNewEntry({ ...newEntry, description: e.target.value })} rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>{t("hourlyRate")}</Label><Input type="number" value={newEntry.rate} onChange={(e) => setNewEntry({ ...newEntry, rate: e.target.value })} /></div>
              <div className="space-y-2">
                <Label>{t("billable")}</Label>
                <div className="flex items-center gap-2 h-9">
                  <Switch checked={newEntry.billable} onCheckedChange={(checked) => setNewEntry({ ...newEntry, billable: !!checked })} />
                  <span className="text-sm text-gray-600">{newEntry.billable ? t("yes") : t("no")}</span>
                </div>
              </div>
            </div>
            <Button className="w-full bg-[#000000] hover:bg-[#111111]" disabled={saving} onClick={handleAddEntry}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : t("logEntry")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
