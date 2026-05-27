"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  CalendarDays,
  Sparkles,
  AlertTriangle,
  CheckCircle,
  ArrowRight,
  Clock,
  BarChart3,
  Zap,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface CalendarDay {
  day: number;
  hearings: number;
  hasConflict: boolean;
}

interface Suggestion {
  id: string;
  text: string;
  applied: boolean;
  dismissed: boolean;
}

const juneCalendar: CalendarDay[] = Array.from({ length: 30 }, (_, i) => {
  const day = i + 1;
  const hearingMap: Record<number, { hearings: number; conflict: boolean }> = {
    2: { hearings: 2, conflict: false },
    3: { hearings: 1, conflict: false },
    5: { hearings: 3, conflict: false },
    8: { hearings: 1, conflict: false },
    10: { hearings: 4, conflict: true },
    11: { hearings: 2, conflict: false },
    12: { hearings: 1, conflict: false },
    15: { hearings: 3, conflict: true },
    16: { hearings: 1, conflict: false },
    18: { hearings: 2, conflict: false },
    19: { hearings: 1, conflict: false },
    22: { hearings: 3, conflict: true },
    23: { hearings: 2, conflict: false },
    25: { hearings: 1, conflict: false },
    26: { hearings: 2, conflict: false },
    29: { hearings: 1, conflict: false },
    30: { hearings: 2, conflict: false },
  };
  const info = hearingMap[day];
  return {
    day,
    hearings: info?.hearings ?? 0,
    hasConflict: info?.conflict ?? false,
  };
});

const optimizedCalendar: CalendarDay[] = Array.from({ length: 30 }, (_, i) => {
  const day = i + 1;
  const hearingMap: Record<number, number> = {
    2: 2,
    3: 1,
    4: 1,
    5: 2,
    8: 1,
    9: 1,
    10: 2,
    11: 2,
    12: 2,
    15: 2,
    16: 2,
    17: 1,
    18: 2,
    19: 1,
    22: 2,
    23: 2,
    24: 1,
    25: 1,
    26: 2,
    29: 1,
    30: 2,
  };
  return {
    day,
    hearings: hearingMap[day] ?? 0,
    hasConflict: false,
  };
});

const weeklyHeatmap = [
  { day: "Sun", hours: [0, 0, 0, 0, 0, 0, 0, 0, 1, 3, 4, 4, 3, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0] },
  { day: "Mon", hours: [0, 0, 0, 0, 0, 0, 0, 0, 2, 4, 5, 5, 4, 3, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0] },
  { day: "Tue", hours: [0, 0, 0, 0, 0, 0, 0, 0, 3, 5, 5, 4, 3, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0] },
  { day: "Wed", hours: [0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 4, 5, 4, 3, 2, 2, 1, 0, 0, 0, 0, 0, 0, 0] },
  { day: "Thu", hours: [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 3, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0] },
  { day: "Fri", hours: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { day: "Sat", hours: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
];

const initialSuggestions: Suggestion[] = [
  {
    id: "1",
    text: "Move hearing for #2024/003 from June 10 to June 12 (same judge, less congestion)",
    applied: false,
    dismissed: false,
  },
  {
    id: "2",
    text: "Combine hearings for #2024/001 and #2024/005 (same court, same day)",
    applied: false,
    dismissed: false,
  },
  {
    id: "3",
    text: "Request afternoon slot for #2024/002 (morning slots at 95% capacity)",
    applied: false,
    dismissed: false,
  },
  {
    id: "4",
    text: "Reschedule expert testimony to align with document submission deadline",
    applied: false,
    dismissed: false,
  },
  {
    id: "5",
    text: "Pre-book priority slot for #2024/004 (urgent motion)",
    applied: false,
    dismissed: false,
  },
];

function getHeatColor(value: number): string {
  if (value === 0) return "bg-gray-100";
  if (value === 1) return "bg-gray-300";
  if (value === 2) return "bg-gray-400";
  if (value === 3) return "bg-gray-600";
  if (value === 4) return "bg-gray-800";
  return "bg-black";
}

function CalendarGrid({
  data,
  label,
  showConflicts,
}: {
  data: CalendarDay[];
  label: string;
  showConflicts: boolean;
}) {
  const firstDayOffset = 0; // June 2026 starts on Monday

  return (
    <div>
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">{label}</p>
      <div className="grid grid-cols-7 gap-1">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="text-center text-[10px] text-gray-400 font-medium py-1">
            {d}
          </div>
        ))}
        {Array.from({ length: firstDayOffset }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {data.map((d) => (
          <div
            key={d.day}
            className={`relative h-10 rounded-md flex flex-col items-center justify-center text-xs transition-colors ${
              showConflicts && d.hasConflict
                ? "bg-red-50 border border-red-300"
                : d.hearings > 0
                ? "bg-gray-50 border border-gray-200"
                : "border border-transparent"
            }`}
          >
            <span
              className={`text-[11px] font-medium ${
                showConflicts && d.hasConflict ? "text-red-700" : "text-gray-700"
              }`}
            >
              {d.day}
            </span>
            {d.hearings > 0 && (
              <div className="flex gap-0.5 mt-0.5">
                {Array.from({ length: Math.min(d.hearings, 4) }).map((_, i) => (
                  <div
                    key={i}
                    className={`w-1 h-1 rounded-full ${
                      showConflicts && d.hasConflict ? "bg-red-500" : "bg-black"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SmartCalendarPage() {
  const pathname = usePathname();
  const [optimizing, setOptimizing] = useState(false);
  const [optimized, setOptimized] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>(initialSuggestions);

  const handleOptimize = () => {
    setOptimizing(true);
    setOptimized(false);
    setTimeout(() => {
      setOptimizing(false);
      setOptimized(true);
    }, 2200);
  };

  const handleApply = (id: string) => {
    setSuggestions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, applied: true, dismissed: false } : s))
    );
  };

  const handleDismiss = (id: string) => {
    setSuggestions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, dismissed: true, applied: false } : s))
    );
  };

  const conflictCount = juneCalendar.filter((d) => d.hasConflict).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <CalendarDays className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Smart Calendar</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              AI optimizes hearing schedules to minimize conflicts across UAE courts
            </p>
          </div>
        </div>
        <Button
          onClick={handleOptimize}
          disabled={optimizing}
          className="gap-2 bg-black hover:bg-gray-800 text-white"
        >
          {optimizing ? (
            <>
              <Sparkles className="w-4 h-4 animate-spin" />
              Optimizing...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Optimize Schedule
            </>
          )}
        </Button>
      </div>

      {/* Calendar View */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-gray-500" />
              June 2026
            </CardTitle>
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-black" />
                Hearing
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                Conflict
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!optimized ? (
            <CalendarGrid data={juneCalendar} label="Current Schedule" showConflicts />
          ) : (
            <div className="grid grid-cols-2 gap-8">
              <CalendarGrid data={juneCalendar} label="Before Optimization" showConflicts />
              <CalendarGrid data={optimizedCalendar} label="After Optimization" showConflicts={false} />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Before / After Comparison */}
      {optimized && (
        <div className="grid grid-cols-2 gap-4">
          <Card className="border-red-200 bg-red-50/30">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <p className="text-xs text-red-600 font-medium">Before</p>
                  <p className="text-lg font-bold text-red-800">{conflictCount} Conflicts</p>
                  <p className="text-xs text-red-600">Uneven distribution across days</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-emerald-200 bg-emerald-50/30">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-emerald-600 font-medium">After</p>
                  <p className="text-lg font-bold text-emerald-800">0 Conflicts</p>
                  <p className="text-xs text-emerald-600">Balanced distribution across days</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Optimization Suggestions */}
      {optimized && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Zap className="w-5 h-5 text-gray-500" />
              Optimization Suggestions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {suggestions.map((s, i) => (
              <div
                key={s.id}
                className={`flex items-center justify-between p-4 rounded-lg border transition-all ${
                  s.applied
                    ? "bg-emerald-50 border-emerald-200"
                    : s.dismissed
                    ? "bg-gray-50 border-gray-200 opacity-50"
                    : "bg-white hover:bg-gray-50"
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-semibold text-gray-600 flex-shrink-0">
                    {i + 1}
                  </span>
                  <span
                    className={`text-sm ${
                      s.dismissed ? "text-gray-400 line-through" : "text-gray-700"
                    }`}
                  >
                    {s.text}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                  {s.applied ? (
                    <Badge className="bg-emerald-100 text-emerald-700 text-[10px]">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Applied
                    </Badge>
                  ) : s.dismissed ? (
                    <Badge className="bg-gray-100 text-gray-500 text-[10px]">Dismissed</Badge>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        className="h-7 text-xs bg-black hover:bg-gray-800 text-white"
                        onClick={() => handleApply(s.id)}
                      >
                        Apply
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => handleDismiss(s.id)}
                      >
                        Dismiss
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Weekly Hours Heatmap */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-gray-500" />
            Weekly Hours Heatmap
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex items-center gap-1 ml-10">
              {Array.from({ length: 24 }, (_, i) => (
                <div key={i} className="flex-1 text-center">
                  {i % 3 === 0 && (
                    <span className="text-[9px] text-gray-400">
                      {i === 0 ? "12a" : i < 12 ? `${i}a` : i === 12 ? "12p" : `${i - 12}p`}
                    </span>
                  )}
                </div>
              ))}
            </div>
            {weeklyHeatmap.map((row) => (
              <div key={row.day} className="flex items-center gap-1">
                <span className="w-8 text-xs text-gray-500 font-medium text-right">{row.day}</span>
                <div className="flex-1 flex gap-0.5">
                  {row.hours.map((val, i) => (
                    <div
                      key={i}
                      className={`flex-1 h-5 rounded-sm ${getHeatColor(val)} transition-colors`}
                      title={`${row.day} ${i}:00 — Activity level: ${val}`}
                    />
                  ))}
                </div>
              </div>
            ))}
            <div className="flex items-center justify-end gap-1 mt-2">
              <span className="text-[10px] text-gray-400 mr-1">Less</span>
              {[0, 1, 2, 3, 4, 5].map((v) => (
                <div key={v} className={`w-3 h-3 rounded-sm ${getHeatColor(v)}`} />
              ))}
              <span className="text-[10px] text-gray-400 ml-1">More</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
