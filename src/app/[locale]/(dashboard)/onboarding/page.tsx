"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Circle, AlertCircle, ArrowLeft, Clock, Users } from "lucide-react";

const onboardings = [
  { id: "1", client: "عبدالله الكعبي", clientEn: "Abdullah Al Kaabi", lawyer: "Sarah Khalil", started: "2026-05-18", progress: 75, steps: [
    { label: "Conflict check completed", done: true, assignee: "Huda Saif", due: "May 18" },
    { label: "Engagement letter sent", done: true, assignee: "Sarah Khalil", due: "May 18" },
    { label: "Engagement letter signed", done: true, assignee: "Client", due: "May 19" },
    { label: "Client ID verified (Emirates ID)", done: true, assignee: "Tariq Al Zaabi", due: "May 19" },
    { label: "Company documents collected", done: false, assignee: "Tariq Al Zaabi", due: "May 20" },
    { label: "Retainer payment received", done: true, assignee: "Accounts", due: "May 20" },
    { label: "Case file created", done: true, assignee: "Huda Saif", due: "May 20" },
    { label: "Team members assigned", done: true, assignee: "Sarah Khalil", due: "May 21" },
    { label: "Client portal access sent", done: true, assignee: "System", due: "May 21" },
    { label: "Welcome package sent", done: false, assignee: "Admin", due: "May 22" },
    { label: "Initial consultation scheduled", done: false, assignee: "Sarah Khalil", due: "May 23" },
    { label: "Opening memo drafted", done: false, assignee: "Khalid Bin Saeed", due: "May 25" },
  ]},
  { id: "2", client: "شركة النخيل", clientEn: "Al Nakheel Corp", lawyer: "Omar Rashid", started: "2026-05-20", progress: 42, steps: [
    { label: "Conflict check completed", done: true, assignee: "System", due: "May 20" },
    { label: "Engagement letter sent", done: true, assignee: "Omar Rashid", due: "May 20" },
    { label: "Engagement letter signed", done: true, assignee: "Client", due: "May 21" },
    { label: "Client ID verified", done: true, assignee: "Noura Hamdan", due: "May 21" },
    { label: "Company documents collected", done: true, assignee: "Noura Hamdan", due: "May 22" },
    { label: "Retainer payment received", done: false, assignee: "Accounts", due: "May 22" },
    { label: "Case file created", done: false, assignee: "Noura Hamdan", due: "May 23" },
    { label: "Team members assigned", done: false, assignee: "Omar Rashid", due: "May 23" },
    { label: "Client portal access sent", done: false, assignee: "System", due: "May 24" },
    { label: "Welcome package sent", done: false, assignee: "Admin", due: "May 24" },
    { label: "Initial consultation scheduled", done: false, assignee: "Omar Rashid", due: "May 25" },
    { label: "Opening memo drafted", done: false, assignee: "Nadia Sultan", due: "May 27" },
  ]},
  { id: "3", client: "مؤسسة الوحدة", clientEn: "Al Wahda Foundation", lawyer: "Fatima Al Hashimi", started: "2026-05-15", progress: 92, steps: [
    { label: "Conflict check completed", done: true, assignee: "System", due: "May 15" },
    { label: "Engagement letter sent", done: true, assignee: "Fatima Al Hashimi", due: "May 15" },
    { label: "Engagement letter signed", done: true, assignee: "Client", due: "May 16" },
    { label: "Client ID verified", done: true, assignee: "Huda Saif", due: "May 16" },
    { label: "Company documents collected", done: true, assignee: "Huda Saif", due: "May 17" },
    { label: "Retainer payment received", done: true, assignee: "Accounts", due: "May 17" },
    { label: "Case file created", done: true, assignee: "Huda Saif", due: "May 18" },
    { label: "Team members assigned", done: true, assignee: "Fatima Al Hashimi", due: "May 18" },
    { label: "Client portal access sent", done: true, assignee: "System", due: "May 19" },
    { label: "Welcome package sent", done: true, assignee: "Admin", due: "May 19" },
    { label: "Initial consultation scheduled", done: true, assignee: "Fatima Al Hashimi", due: "May 20" },
    { label: "Opening memo drafted", done: false, assignee: "Maryam Jaber", due: "May 22" },
  ]},
  { id: "4", client: "حمد الشحي", clientEn: "Hamad Al Shehhi", lawyer: "Ahmed Al Mansouri", started: "2026-05-22", progress: 17, steps: [
    { label: "Conflict check completed", done: true, assignee: "System", due: "May 22" },
    { label: "Engagement letter sent", done: true, assignee: "Ahmed Al Mansouri", due: "May 22" },
    { label: "Engagement letter signed", done: false, assignee: "Client", due: "May 23" },
    { label: "Client ID verified", done: false, assignee: "Tariq Al Zaabi", due: "May 23" },
    { label: "Retainer payment received", done: false, assignee: "Accounts", due: "May 24" },
    { label: "Case file created", done: false, assignee: "Tariq Al Zaabi", due: "May 24" },
    { label: "Team members assigned", done: false, assignee: "Ahmed Al Mansouri", due: "May 25" },
    { label: "Client portal access sent", done: false, assignee: "System", due: "May 25" },
    { label: "Welcome package sent", done: false, assignee: "Admin", due: "May 26" },
    { label: "Initial consultation scheduled", done: false, assignee: "Ahmed Al Mansouri", due: "May 27" },
    { label: "Opening memo drafted", done: false, assignee: "Khalid Bin Saeed", due: "May 29" },
  ]},
];

export default function OnboardingPage() {
  const [selected, setSelected] = useState<string | null>(null);

  const selectedOnboarding = onboardings.find(o => o.id === selected);

  if (selectedOnboarding) {
    const done = selectedOnboarding.steps.filter(s => s.done).length;
    const total = selectedOnboarding.steps.length;
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <button onClick={() => setSelected(null)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-black">
          <ArrowLeft className="w-4 h-4" /> Back to Onboardings
        </button>
        <div>
          <h1 className="text-2xl font-serif">{selectedOnboarding.clientEn}</h1>
          <p className="text-gray-500">{selectedOnboarding.client} · Assigned to {selectedOnboarding.lawyer}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-black rounded-full transition-all" style={{ width: `${(done / total) * 100}%` }} />
          </div>
          <span className="text-sm font-medium">{done}/{total}</span>
        </div>
        <Card>
          <CardContent className="pt-4 space-y-1">
            {selectedOnboarding.steps.map((step, i) => (
              <div key={i} className={`flex items-center gap-3 p-2.5 rounded-md ${step.done ? "bg-green-50/50" : "hover:bg-gray-50"}`}>
                {step.done ? (
                  <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-gray-300 flex-shrink-0" />
                )}
                <span className={`text-sm flex-1 ${step.done ? "text-gray-500 line-through" : "text-gray-900"}`}>{step.label}</span>
                <span className="text-[11px] text-gray-400">{step.assignee}</span>
                <span className="text-[11px] text-gray-400">{step.due}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-serif">Client Onboarding</h1>
        <p className="text-gray-500 text-sm mt-1">Step-by-step onboarding checklists for new clients</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">In Progress</p><p className="text-xl font-semibold">4</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Avg. Time</p><p className="text-xl font-semibold">4.2 days</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Completion Rate</p><p className="text-xl font-semibold text-green-600">96%</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500">Completed (Total)</p><p className="text-xl font-semibold">47</p></CardContent></Card>
      </div>

      <div className="space-y-3">
        {onboardings.map((o) => (
          <Card key={o.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setSelected(o.id)}>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="font-medium">{o.clientEn} <span className="text-gray-400 font-normal">({o.client})</span></p>
                  <p className="text-xs text-gray-500">Assigned to {o.lawyer} · Started {o.started}</p>
                </div>
                <Badge className={`text-[10px] ${o.progress >= 90 ? "bg-green-50 text-green-600" : o.progress >= 50 ? "bg-amber-50 text-amber-600" : "bg-gray-100 text-gray-600"}`}>
                  {o.progress}%
                </Badge>
              </div>
              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-black rounded-full" style={{ width: `${o.progress}%` }} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
