"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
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
  UserCheck,
  Users,
  Sparkles,
  BrainCircuit,
  Clock,
  BarChart3,
  CheckCircle,
  XCircle,
  ArrowRight,
  Zap,
  Briefcase,
  Target,
  RefreshCw,
  ChevronRight,
} from "lucide-react";

interface Lawyer {
  id: string;
  name: string;
  initials: string;
  color: string;
  currentTasks: number;
  hoursThisWeek: number;
  capacity: number;
  specializations: string[];
  caseFamiliarity: number;
  expertiseMatch: number;
}

interface PendingTask {
  id: string;
  title: string;
  caseRef: string;
  expertise: string;
  assignedTo?: string;
  status: "pending" | "assigned";
}

interface AssignmentHistory {
  id: string;
  task: string;
  assignedTo: string;
  date: string;
  outcome: "accepted" | "reassigned";
  reason?: string;
}

const lawyers: Lawyer[] = [
  {
    id: "1",
    name: "Ahmed Al Mansoori",
    initials: "AM",
    color: "bg-blue-600",
    currentTasks: 7,
    hoursThisWeek: 34,
    capacity: 75,
    specializations: ["Commercial Law", "Contract Disputes", "Arbitration"],
    caseFamiliarity: 85,
    expertiseMatch: 92,
  },
  {
    id: "2",
    name: "Sara Al Hashimi",
    initials: "SH",
    color: "bg-purple-600",
    currentTasks: 5,
    hoursThisWeek: 28,
    capacity: 55,
    specializations: ["Real Estate", "Property Law", "RERA Disputes"],
    caseFamiliarity: 72,
    expertiseMatch: 88,
  },
  {
    id: "3",
    name: "Khalid bin Rashid",
    initials: "KR",
    color: "bg-emerald-600",
    currentTasks: 9,
    hoursThisWeek: 41,
    capacity: 90,
    specializations: ["Labour Law", "Employment", "DIFC Courts"],
    caseFamiliarity: 45,
    expertiseMatch: 76,
  },
  {
    id: "4",
    name: "Fatima Al Zaabi",
    initials: "FZ",
    color: "bg-amber-600",
    currentTasks: 4,
    hoursThisWeek: 22,
    capacity: 45,
    specializations: ["Civil Litigation", "Construction", "Insurance"],
    caseFamiliarity: 90,
    expertiseMatch: 95,
  },
  {
    id: "5",
    name: "Omar Mahmoud",
    initials: "OM",
    color: "bg-rose-600",
    currentTasks: 6,
    hoursThisWeek: 31,
    capacity: 65,
    specializations: ["Criminal Law", "Commercial Agencies", "Corporate"],
    caseFamiliarity: 30,
    expertiseMatch: 68,
  },
];

const initialPendingTasks: PendingTask[] = [
  { id: "1", title: "Draft expert report rebuttal", caseRef: "COM-2026-03421", expertise: "Commercial Law", status: "pending" },
  { id: "2", title: "Prepare RERA complaint filing", caseRef: "RE-2026-00456", expertise: "Real Estate", status: "pending" },
  { id: "3", title: "Review employment contract terms", caseRef: "LAB-2025-08734", expertise: "Labour Law", status: "pending" },
  { id: "4", title: "File interim measures motion", caseRef: "CIV-2026-01892", expertise: "Civil Litigation", status: "pending" },
];

const assignmentHistory: AssignmentHistory[] = [
  { id: "1", task: "Prepare witness statement summary", assignedTo: "Ahmed Al Mansoori", date: "May 20, 2026", outcome: "accepted" },
  { id: "2", task: "File appeal brief — Labour Court", assignedTo: "Khalid bin Rashid", date: "May 18, 2026", outcome: "accepted" },
  { id: "3", task: "Review settlement proposal", assignedTo: "Sara Al Hashimi", date: "May 15, 2026", outcome: "reassigned", reason: "Workload conflict — reassigned to Fatima Al Zaabi" },
  { id: "4", task: "Draft arbitration response", assignedTo: "Ahmed Al Mansoori", date: "May 12, 2026", outcome: "accepted" },
  { id: "5", task: "Compile evidence bundle", assignedTo: "Omar Mahmoud", date: "May 10, 2026", outcome: "reassigned", reason: "Expertise mismatch — reassigned to Khalid bin Rashid" },
];

export default function SmartAssignmentPage() {
  const pathname = usePathname();
  const [taskTitle, setTaskTitle] = useState("");
  const [caseRef, setCaseRef] = useState("");
  const [expertise, setExpertise] = useState("");
  const [deadline, setDeadline] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [pendingTasks, setPendingTasks] = useState<PendingTask[]>(initialPendingTasks);
  const [autoAssigning, setAutoAssigning] = useState(false);
  const [assignedDialog, setAssignedDialog] = useState<{ open: boolean; lawyer: string }>({ open: false, lawyer: "" });

  const handleGetSuggestion = () => {
    if (!taskTitle) return;
    setAnalyzing(true);
    setShowSuggestions(false);
    setTimeout(() => {
      setAnalyzing(false);
      setShowSuggestions(true);
    }, 1500);
  };

  const handleAssign = (lawyerName: string) => {
    setAssignedDialog({ open: true, lawyer: lawyerName });
    setTimeout(() => {
      setAssignedDialog({ open: false, lawyer: "" });
    }, 2500);
  };

  const handleAutoAssign = () => {
    setAutoAssigning(true);
    const assignments = ["Fatima Al Zaabi", "Sara Al Hashimi", "Khalid bin Rashid", "Ahmed Al Mansoori"];
    let i = 0;
    const interval = setInterval(() => {
      setPendingTasks((prev) =>
        prev.map((t, idx) =>
          idx === i ? { ...t, status: "assigned" as const, assignedTo: assignments[idx] } : t
        )
      );
      i++;
      if (i >= 4) {
        clearInterval(interval);
        setAutoAssigning(false);
      }
    }, 600);
  };

  const topRecommendations = [...lawyers]
    .sort((a, b) => b.expertiseMatch - a.expertiseMatch)
    .slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <BrainCircuit className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Smart Task Assignment</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              AI suggests the best lawyer for each task based on workload and expertise
            </p>
          </div>
        </div>
      </div>

      {/* New Task Input */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Target className="w-5 h-5 text-gray-500" />
            New Task
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Task Title</label>
              <Input
                placeholder="e.g., Draft appeal memorandum"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Case Reference</label>
              <Input
                placeholder="e.g., COM-2026-03421"
                value={caseRef}
                onChange={(e) => setCaseRef(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Required Expertise</label>
              <Input
                placeholder="e.g., Commercial Law, Arbitration"
                value={expertise}
                onChange={(e) => setExpertise(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Deadline</label>
              <Input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
          </div>
          <div className="mt-4">
            <Button
              onClick={handleGetSuggestion}
              className="gap-2 bg-black hover:bg-gray-800 text-white"
              disabled={!taskTitle || analyzing}
            >
              <Sparkles className="w-4 h-4" />
              Get AI Suggestion
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Analyzing */}
      {analyzing && (
        <Card>
          <CardContent className="py-12 flex flex-col items-center justify-center">
            <div className="w-14 h-14 bg-black rounded-lg flex items-center justify-center mb-4 animate-pulse">
              <Sparkles className="w-7 h-7 text-white" />
            </div>
            <p className="text-sm font-medium text-gray-700">Analyzing team workload and expertise...</p>
          </CardContent>
        </Card>
      )}

      {/* AI Suggestions */}
      {showSuggestions && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-gray-500" />
              Top 3 Recommended Lawyers
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {topRecommendations.map((lawyer, idx) => (
              <div
                key={lawyer.id}
                className={`flex items-center gap-4 p-4 rounded-lg border transition-colors ${
                  idx === 0 ? "border-black bg-gray-50" : "hover:bg-gray-50"
                }`}
              >
                {/* Rank */}
                <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-600 flex-shrink-0">
                  {idx + 1}
                </div>

                {/* Avatar */}
                <div className={`w-11 h-11 rounded-full ${lawyer.color} flex items-center justify-center text-white font-bold text-sm flex-shrink-0`}>
                  {lawyer.initials}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-gray-900">{lawyer.name}</span>
                    {idx === 0 && (
                      <Badge className="bg-black text-white text-[10px] px-1.5 py-0">Best Match</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-4 mt-1.5">
                    {/* Workload Bar */}
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-gray-400">Workload</span>
                      <div className="w-20 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            lawyer.capacity > 80 ? "bg-red-500" : lawyer.capacity > 60 ? "bg-amber-500" : "bg-emerald-500"
                          }`}
                          style={{ width: `${lawyer.capacity}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-gray-500">{lawyer.capacity}%</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-gray-400">Expertise:</span>
                      <span className="text-[11px] font-semibold text-gray-700">{lawyer.expertiseMatch}%</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-gray-400">Case Familiarity:</span>
                      <span className="text-[11px] font-semibold text-gray-700">{lawyer.caseFamiliarity}%</span>
                    </div>
                  </div>
                </div>

                {/* Assign Button */}
                <Button
                  size="sm"
                  onClick={() => handleAssign(lawyer.name)}
                  className={`gap-1.5 ${idx === 0 ? "bg-black hover:bg-gray-800 text-white" : "bg-white border hover:bg-gray-50 text-gray-700"}`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Assign
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Team Workload Overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="w-5 h-5 text-gray-500" />
              Team Workload Overview
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={handleAutoAssign}
              disabled={autoAssigning || pendingTasks.every((t) => t.status === "assigned")}
              className="gap-2 text-xs"
            >
              <Zap className="w-3.5 h-3.5" />
              Auto-Assign All Pending
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {lawyers.map((lawyer) => (
              <div key={lawyer.id} className="flex items-center gap-4 p-3 rounded-lg border">
                <div className={`w-10 h-10 rounded-full ${lawyer.color} flex items-center justify-center text-white font-bold text-sm flex-shrink-0`}>
                  {lawyer.initials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-medium text-gray-900">{lawyer.name}</span>
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <span>{lawyer.currentTasks} tasks</span>
                      <span>{lawyer.hoursThisWeek}h this week</span>
                    </div>
                  </div>
                  {/* Capacity Bar */}
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          lawyer.capacity > 80 ? "bg-red-500" : lawyer.capacity > 60 ? "bg-amber-500" : "bg-emerald-500"
                        }`}
                        style={{ width: `${lawyer.capacity}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-gray-500 w-8">{lawyer.capacity}%</span>
                  </div>
                  {/* Specializations */}
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    {lawyer.specializations.map((spec) => (
                      <Badge key={spec} variant="outline" className="text-[10px] py-0">
                        {spec}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Pending Tasks Auto-Assignment */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-gray-500" />
            Pending Tasks
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {pendingTasks.map((task) => (
            <div
              key={task.id}
              className={`flex items-center gap-4 p-3 rounded-lg border transition-all ${
                task.status === "assigned" ? "bg-emerald-50 border-emerald-200" : ""
              }`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                task.status === "assigned" ? "bg-emerald-100" : "bg-gray-100"
              }`}>
                {task.status === "assigned" ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Clock className="w-4 h-4 text-gray-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900">{task.title}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-gray-400 font-mono">{task.caseRef}</span>
                  <span className="text-gray-300">·</span>
                  <span className="text-xs text-gray-500">{task.expertise}</span>
                </div>
              </div>
              {task.status === "assigned" ? (
                <div className="flex items-center gap-2">
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-xs font-medium text-emerald-700">{task.assignedTo}</span>
                </div>
              ) : (
                <Badge variant="outline" className="text-[10px] text-gray-400">
                  Pending
                </Badge>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Assignment History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-gray-500" />
            Past AI Assignments
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {assignmentHistory.map((entry) => (
            <div key={entry.id} className="flex items-center gap-4 p-3 rounded-lg border">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                entry.outcome === "accepted" ? "bg-emerald-100" : "bg-amber-100"
              }`}>
                {entry.outcome === "accepted" ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                ) : (
                  <RefreshCw className="w-4 h-4 text-amber-600" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900">{entry.task}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-gray-500">{entry.assignedTo}</span>
                  <span className="text-gray-300">·</span>
                  <span className="text-xs text-gray-400">{entry.date}</span>
                </div>
                {entry.reason && (
                  <p className="text-[11px] text-amber-600 mt-0.5">{entry.reason}</p>
                )}
              </div>
              <Badge
                className={`text-[10px] ${
                  entry.outcome === "accepted"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {entry.outcome === "accepted" ? "Accepted" : "Reassigned"}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Assignment Confirmation Dialog */}
      <Dialog open={assignedDialog.open} onOpenChange={(open) => setAssignedDialog({ open, lawyer: assignedDialog.lawyer })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Task Assigned</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center py-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center mb-3">
              <CheckCircle className="w-7 h-7 text-emerald-600" />
            </div>
            <p className="text-sm text-gray-700 text-center">
              Task successfully assigned to <span className="font-semibold">{assignedDialog.lawyer}</span>
            </p>
          </div>
          <DialogFooter>
            <Button
              onClick={() => setAssignedDialog({ open: false, lawyer: "" })}
              className="bg-black hover:bg-gray-800 text-white"
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
