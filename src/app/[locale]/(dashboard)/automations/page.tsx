"use client";

import { useState } from "react";
import {
  Plus,
  Zap,
  Play,
  Pause,
  Mail,
  Bell,
  FileText,
  CheckSquare,
  Calendar,
  Upload,
  CreditCard,
  AlertCircle,
  Settings,
  ListChecks,
  Timer,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Automation {
  id: string;
  name: string;
  trigger: string;
  action: string;
  status: "active" | "paused";
  lastTriggered: string;
  timesTriggered: number;
  icon: string;
}

const triggerIcons: Record<string, React.ReactNode> = {
  "Case status change": <Settings className="w-4 h-4" />,
  "New document uploaded": <Upload className="w-4 h-4" />,
  "Payment received": <CreditCard className="w-4 h-4" />,
  "Deadline approaching": <AlertCircle className="w-4 h-4" />,
  "New hearing scheduled": <Calendar className="w-4 h-4" />,
  "Task completed": <CheckSquare className="w-4 h-4" />,
};

const initialAutomations: Automation[] = [
  {
    id: "1",
    name: "تعيين مهام القضية الجديدة",
    trigger: "New Case Filed",
    action: "Create default tasks for team",
    status: "active",
    lastTriggered: "2026-05-21",
    timesTriggered: 34,
    icon: "case",
  },
  {
    id: "2",
    name: "تذكير جلسة الاستماع",
    trigger: "Hearing in 3 days",
    action: "Send reminder to lawyer + client",
    status: "active",
    lastTriggered: "2026-05-20",
    timesTriggered: 128,
    icon: "hearing",
  },
  {
    id: "3",
    name: "متابعة الفاتورة المتأخرة",
    trigger: "Invoice overdue 7 days",
    action: "Send payment reminder email",
    status: "active",
    lastTriggered: "2026-05-19",
    timesTriggered: 45,
    icon: "invoice",
  },
  {
    id: "4",
    name: "إغلاق القضية وأرشفة المستندات",
    trigger: "Case status → Closed",
    action: "Generate final report + archive docs",
    status: "active",
    lastTriggered: "2026-05-18",
    timesTriggered: 12,
    icon: "close",
  },
  {
    id: "5",
    name: "إشعار المحامي بمستند جديد",
    trigger: "New document uploaded",
    action: "Notify assigned lawyer",
    status: "active",
    lastTriggered: "2026-05-22",
    timesTriggered: 89,
    icon: "doc",
  },
  {
    id: "6",
    name: "تحديث الفاتورة عند الدفع",
    trigger: "Client payment received",
    action: "Update invoice status + send receipt",
    status: "paused",
    lastTriggered: "2026-05-15",
    timesTriggered: 56,
    icon: "payment",
  },
  {
    id: "7",
    name: "تنبيه تقرير الخبير",
    trigger: "Expert report due in 5 days",
    action: "Alert case manager",
    status: "active",
    lastTriggered: "2026-05-17",
    timesTriggered: 23,
    icon: "expert",
  },
  {
    id: "8",
    name: "مهمة متابعة بعد الجلسة",
    trigger: "Hearing completed",
    action: "Create follow-up task",
    status: "active",
    lastTriggered: "2026-05-20",
    timesTriggered: 67,
    icon: "followup",
  },
];

const emptyForm = {
  name: "",
  trigger: "",
  condition: "",
  conditionValue: "",
  action: "",
  assignee: "",
};

export default function AutomationsPage() {
  const [automations, setAutomations] =
    useState<Automation[]>(initialAutomations);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState(emptyForm);

  const activeCount = automations.filter((a) => a.status === "active").length;
  const totalTasks = automations.reduce((s, a) => s + a.timesTriggered, 0);
  const emailsSent = automations
    .filter((a) => a.action.toLowerCase().includes("email") || a.action.toLowerCase().includes("reminder") || a.action.toLowerCase().includes("send"))
    .reduce((s, a) => s + a.timesTriggered, 0);

  const handleToggle = (id: string) => {
    setAutomations((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: a.status === "active" ? "paused" : "active",
            }
          : a
      )
    );
  };

  const handleAdd = () => {
    const newAuto: Automation = {
      id: Date.now().toString(),
      name: formData.name,
      trigger: formData.trigger,
      action: formData.action,
      status: "active",
      lastTriggered: "—",
      timesTriggered: 0,
      icon: "custom",
    };
    setAutomations((prev) => [...prev, newAuto]);
    setFormData(emptyForm);
    setDialogOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Workflow Automations</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#000000] hover:bg-[#111111]">
              <Plus className="w-4 h-4 me-2" /> Create New Automation
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create Automation</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Automation Name</Label>
                <Input
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="e.g. Send hearing reminder"
                />
              </div>
              <div className="space-y-2">
                <Label>Trigger</Label>
                <Select
                  value={formData.trigger}
                  onValueChange={(v) =>
                    setFormData({ ...formData, trigger: v ?? "" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select trigger" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Case status change">
                      Case status change
                    </SelectItem>
                    <SelectItem value="New document uploaded">
                      New document uploaded
                    </SelectItem>
                    <SelectItem value="Payment received">
                      Payment received
                    </SelectItem>
                    <SelectItem value="Deadline approaching">
                      Deadline approaching
                    </SelectItem>
                    <SelectItem value="New hearing scheduled">
                      New hearing scheduled
                    </SelectItem>
                    <SelectItem value="Task completed">
                      Task completed
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Condition Field</Label>
                  <Select
                    value={formData.condition}
                    onValueChange={(v) =>
                      setFormData({ ...formData, condition: v ?? "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Field" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="equals">Equals</SelectItem>
                      <SelectItem value="contains">Contains</SelectItem>
                      <SelectItem value="greater_than">
                        Greater than
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Value</Label>
                  <Input
                    value={formData.conditionValue}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        conditionValue: e.target.value,
                      })
                    }
                    placeholder="e.g. Active"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Action</Label>
                <Select
                  value={formData.action}
                  onValueChange={(v) =>
                    setFormData({ ...formData, action: v ?? "" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select action" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Create task">Create task</SelectItem>
                    <SelectItem value="Send email">Send email</SelectItem>
                    <SelectItem value="Send notification">
                      Send notification
                    </SelectItem>
                    <SelectItem value="Update status">
                      Update status
                    </SelectItem>
                    <SelectItem value="Generate document">
                      Generate document
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Assignee</Label>
                <Select
                  value={formData.assignee}
                  onValueChange={(v) =>
                    setFormData({ ...formData, assignee: v ?? "" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select assignee" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Fatima Al Hashimi">
                      Fatima Al Hashimi
                    </SelectItem>
                    <SelectItem value="Omar Al Suwaidi">
                      Omar Al Suwaidi
                    </SelectItem>
                    <SelectItem value="All team">All team</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                className="w-full bg-[#000000] hover:bg-[#111111]"
                onClick={handleAdd}
              >
                Create Automation
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-md">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">{activeCount}</p>
                <p className="text-xs text-gray-500">Active Automations</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-md">
                <ListChecks className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalTasks}</p>
                <p className="text-xs text-gray-500">
                  Tasks Auto-Created
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-md">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">{emailsSent}</p>
                <p className="text-xs text-gray-500">Emails Auto-Sent</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-md">
                <Timer className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">~142h</p>
                <p className="text-xs text-gray-500">Hours Saved</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        {automations.map((auto) => (
          <Card key={auto.id}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div
                    className={`p-2 rounded-md ${
                      auto.status === "active"
                        ? "bg-black text-white"
                        : "bg-gray-100 text-gray-400"
                    }`}
                  >
                    <Zap className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm" dir="rtl">
                        {auto.name}
                      </p>
                      <Badge
                        variant="outline"
                        className={
                          auto.status === "active"
                            ? "bg-green-50 text-green-700 border-green-200 text-[10px]"
                            : "bg-gray-50 text-gray-500 border-gray-200 text-[10px]"
                        }
                      >
                        {auto.status === "active" ? (
                          <span className="flex items-center gap-1">
                            <Play className="w-2.5 h-2.5" /> Active
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <Pause className="w-2.5 h-2.5" /> Paused
                          </span>
                        )}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 mt-1 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <span className="font-medium">Trigger:</span>{" "}
                        {auto.trigger}
                      </span>
                      <span>→</span>
                      <span className="flex items-center gap-1">
                        <span className="font-medium">Action:</span>{" "}
                        {auto.action}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 mt-1 text-[11px] text-gray-400">
                      <span>Last: {auto.lastTriggered}</span>
                      <span>Triggered: {auto.timesTriggered} times</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Switch
                    checked={auto.status === "active"}
                    onCheckedChange={() => handleToggle(auto.id)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
