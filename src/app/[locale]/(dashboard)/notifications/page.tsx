"use client";

import { useState } from "react";
import {
  Bell,
  Clock,
  Calendar,
  DollarSign,
  FileText,
  CheckSquare,
  Briefcase,
  AlertTriangle,
  Settings,
  Check,
  Trash2,
  ChevronDown,
  Plus,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

type NotificationType =
  | "deadline"
  | "hearing"
  | "payment"
  | "document"
  | "task"
  | "case"
  | "system";

type Priority = "high" | "medium" | "low";

interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  description: string;
  timestamp: string;
  entity: string;
  entityType: string;
  priority: Priority;
  read: boolean;
  expanded: boolean;
}

interface AlertRule {
  id: string;
  name: string;
  description: string;
  trigger: string;
  channel: string;
  active: boolean;
}

const typeIcons: Record<NotificationType, typeof Clock> = {
  deadline: Clock,
  hearing: Calendar,
  payment: DollarSign,
  document: FileText,
  task: CheckSquare,
  case: Briefcase,
  system: AlertTriangle,
};

const priorityStyles: Record<Priority, string> = {
  high: "bg-red-100 text-red-800",
  medium: "bg-yellow-100 text-yellow-800",
  low: "bg-gray-100 text-gray-800",
};

const initialNotifications: Notification[] = [
  { id: "1", type: "deadline", title: "موعد تقديم مذكرة الدفاع غداً", description: "القضية 2024/012 - المزروعي ضد حديد الإمارات. يجب تقديم المذكرة قبل الساعة 2:00 ظهراً", timestamp: "منذ 5 دقائق", entity: "Case #2024/012", entityType: "case", priority: "high", read: false, expanded: false },
  { id: "2", type: "hearing", title: "جلسة استماع غداً الساعة 10:00", description: "محكمة دبي الابتدائية - القاعة 3. القضية: دبي العقارية. يرجى تحضير ملف الجلسة", timestamp: "منذ 15 دقيقة", entity: "Case #2024/008", entityType: "case", priority: "high", read: false, expanded: false },
  { id: "3", type: "payment", title: "فاتورة متأخرة 14 يوماً", description: "فاتورة بقيمة 45,000 درهم للعميل مؤسسة الرميثي. الفاتورة رقم INV-2024-078", timestamp: "منذ 30 دقيقة", entity: "مؤسسة الرميثي", entityType: "client", priority: "high", read: false, expanded: false },
  { id: "4", type: "document", title: "تم توقيع عقد التسوية", description: "وقّع العميل خالد المهيري على عقد التسوية النهائي إلكترونياً", timestamp: "منذ ساعة", entity: "عقد تسوية", entityType: "document", priority: "medium", read: false, expanded: false },
  { id: "5", type: "task", title: "مهمة جديدة مسندة إليك", description: "تحضير تقرير الخبرة للقضية 2024/004 - ديار للعيوب الإنشائية. الموعد النهائي: 25 يونيو", timestamp: "منذ ساعتين", entity: "Case #2024/004", entityType: "case", priority: "medium", read: false, expanded: false },
  { id: "6", type: "case", title: "تحديث حالة القضية", description: "تم تغيير حالة قضية 2024/010 من 'نشطة' إلى 'قيد المراجعة' بواسطة أحمد المنصوري", timestamp: "منذ 3 ساعات", entity: "Case #2024/010", entityType: "case", priority: "low", read: false, expanded: false },
  { id: "7", type: "deadline", title: "موعد تقديم الاستئناف خلال 5 أيام", description: "القضية 2024/001 - الراشد ضد إمارات للتجارة. آخر موعد للاستئناف: 27 يونيو 2024", timestamp: "منذ 4 ساعات", entity: "Case #2024/001", entityType: "case", priority: "high", read: false, expanded: false },
  { id: "8", type: "system", title: "تحديث النظام المقرر", description: "سيتم تحديث نظام eCASE يوم السبت من 2:00 إلى 4:00 فجراً. قد يتأثر الوصول للنظام", timestamp: "منذ 5 ساعات", entity: "System", entityType: "system", priority: "low", read: false, expanded: false },

  { id: "9", type: "hearing", title: "تم إتمام جلسة محكمة أبوظبي", description: "تم حضور الجلسة بنجاح. القاضي طلب مذكرة تكميلية خلال 15 يوم", timestamp: "أمس 2:00 PM", entity: "Case #2024/007", entityType: "case", priority: "medium", read: true, expanded: false },
  { id: "10", type: "payment", title: "تم استلام دفعة 75,000 درهم", description: "دفعة من العميل Al Mazroui Holdings تم تسجيلها بنجاح", timestamp: "أمس 11:00 AM", entity: "Al Mazroui Holdings", entityType: "client", priority: "low", read: true, expanded: false },
  { id: "11", type: "document", title: "تم رفع تقرير الخبير", description: "رفع عمر السويدي تقرير الخبير الهندسي للقضية 2024/004", timestamp: "أمس 9:30 AM", entity: "تقرير خبرة", entityType: "document", priority: "low", read: true, expanded: false },
  { id: "12", type: "task", title: "تم إكمال مهمة مراجعة المستندات", description: "أكمل أحمد المنصوري مراجعة جميع مستندات القضية 2024/005", timestamp: "أمس 8:00 AM", entity: "Case #2024/005", entityType: "case", priority: "low", read: true, expanded: false },
  { id: "13", type: "case", title: "تم إغلاق القضية بتسوية", description: "القضية 2024/002 تم إغلاقها بتسوية ودية بقيمة 250,000 درهم", timestamp: "18 يونيو", entity: "Case #2024/002", entityType: "case", priority: "medium", read: true, expanded: false },
  { id: "14", type: "deadline", title: "تذكير: تجديد رخصة المكتب", description: "رخصة مزاولة المهنة تنتهي بتاريخ 30 يونيو. يرجى التجديد قبل الموعد", timestamp: "17 يونيو", entity: "System", entityType: "system", priority: "medium", read: true, expanded: false },
  { id: "15", type: "payment", title: "فاتورة جديدة صادرة", description: "تم إصدار فاتورة بقيمة 35,000 درهم لشركة دبي التجارية", timestamp: "17 يونيو", entity: "INV-2024-082", entityType: "invoice", priority: "low", read: true, expanded: false },
  { id: "16", type: "document", title: "مستند يحتاج توقيعك", description: "اتفاقية أتعاب جديدة مع عميل شركة الخليج للتطوير بانتظار توقيعك", timestamp: "16 يونيو", entity: "اتفاقية أتعاب", entityType: "document", priority: "medium", read: true, expanded: false },
  { id: "17", type: "task", title: "تذكير: بحث قانوني معلق", description: "البحث عن سوابق قضائية للقضية 2024/009 لم يكتمل بعد", timestamp: "16 يونيو", entity: "Case #2024/009", entityType: "case", priority: "medium", read: true, expanded: false },
  { id: "18", type: "system", title: "نسخة احتياطية تمت بنجاح", description: "تم إنشاء نسخة احتياطية كاملة لجميع بيانات النظام", timestamp: "15 يونيو", entity: "System", entityType: "system", priority: "low", read: true, expanded: false },
  { id: "19", type: "case", title: "قضية جديدة مسندة إليك", description: "تم إسناد القضية 2024/011 - نزاع إيجاري جديد - إليك بواسطة فاطمة الهاشمي", timestamp: "15 يونيو", entity: "Case #2024/011", entityType: "case", priority: "medium", read: true, expanded: false },
  { id: "20", type: "hearing", title: "تم تحديد موعد جلسة خبرة", description: "جلسة خبرة في محكمة الشارقة يوم 28 يونيو الساعة 11:00 للقضية 2024/006", timestamp: "14 يونيو", entity: "Case #2024/006", entityType: "case", priority: "medium", read: true, expanded: false },
];

const initialRules: AlertRule[] = [
  { id: "r1", name: "Hearing within 48 hours", description: "Notify me when a hearing is within 48 hours", trigger: "hearing_upcoming", channel: "In-app + Email", active: true },
  { id: "r2", name: "Invoice overdue by 7 days", description: "Notify me when an invoice is overdue by 7 days", trigger: "invoice_overdue", channel: "In-app + Email", active: true },
  { id: "r3", name: "New document uploaded", description: "Notify me when a new document is uploaded to my cases", trigger: "document_uploaded", channel: "In-app", active: true },
  { id: "r4", name: "Task assigned to me", description: "Notify me when a task is assigned to me", trigger: "task_assigned", channel: "In-app", active: true },
  { id: "r5", name: "Weekly case summary", description: "Send me a weekly case summary every Sunday", trigger: "weekly_summary", channel: "Email", active: true },
  { id: "r6", name: "Client status notification", description: "Notify client when case status changes", trigger: "case_status_change", channel: "Email + SMS", active: false },
];

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>(initialNotifications);
  const [rules, setRules] = useState<AlertRule[]>(initialRules);
  const [filterType, setFilterType] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [addRuleOpen, setAddRuleOpen] = useState(false);
  const [newRule, setNewRule] = useState({
    name: "",
    trigger: "",
    channel: "",
    description: "",
  });

  const unread = notifications.filter((n) => !n.read);
  const read = notifications.filter((n) => n.read);

  const filterNotifications = (list: Notification[]) =>
    list.filter((n) => {
      if (filterType !== "all" && n.type !== filterType) return false;
      if (filterPriority !== "all" && n.priority !== filterPriority) return false;
      return true;
    });

  const filteredUnread = filterNotifications(unread);
  const filteredRead = filterNotifications(read);

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const clearAll = () => {
    setNotifications((prev) => prev.filter((n) => !n.read));
  };

  const toggleExpand = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, expanded: !n.expanded, read: true } : n))
    );
  };

  const toggleRule = (id: string) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, active: !r.active } : r))
    );
  };

  const handleAddRule = () => {
    if (!newRule.name || !newRule.trigger) return;
    const rule: AlertRule = {
      id: `r_${Date.now()}`,
      name: newRule.name,
      description: newRule.description,
      trigger: newRule.trigger,
      channel: newRule.channel || "In-app",
      active: true,
    };
    setRules((prev) => [...prev, rule]);
    setNewRule({ name: "", trigger: "", channel: "", description: "" });
    setAddRuleOpen(false);
  };

  const renderNotification = (n: Notification) => {
    const Icon = typeIcons[n.type];
    return (
      <div
        key={n.id}
        className={`p-3 rounded-md border transition-colors cursor-pointer ${!n.read ? "bg-black/[0.02] border-black/10" : "border-transparent hover:bg-muted/50"}`}
        onClick={() => toggleExpand(n.id)}
      >
        <div className="flex items-start gap-3">
          <div className={`p-1.5 rounded-md flex-shrink-0 ${!n.read ? "bg-black text-white" : "bg-muted"}`}>
            <Icon className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-sm ${!n.read ? "font-semibold" : "font-medium"}`}>{n.title}</span>
              <Badge className={`text-[10px] px-1.5 py-0 ${priorityStyles[n.priority]}`}>{n.priority}</Badge>
            </div>
            {n.expanded && (
              <p className="text-sm text-muted-foreground mt-1">{n.description}</p>
            )}
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="secondary" className="text-xs">{n.entity}</Badge>
              <span className="text-xs text-muted-foreground">{n.timestamp}</span>
            </div>
          </div>
          <ChevronDown className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform ${n.expanded ? "rotate-180" : ""}`} />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">Notifications</h1>
          {unread.length > 0 && (
            <Badge className="bg-black text-white">{unread.length} unread</Badge>
          )}
        </div>
      </div>

      <Tabs defaultValue="notifications">
        <TabsList>
          <TabsTrigger value="notifications">
            <Bell className="w-4 h-4 me-1.5" /> Notifications
          </TabsTrigger>
          <TabsTrigger value="rules">
            <Settings className="w-4 h-4 me-1.5" /> Rules
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notifications" className="space-y-4 mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Select value={filterType} onValueChange={(v) => setFilterType(v ?? "all")}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="deadline">Deadline</SelectItem>
                  <SelectItem value="hearing">Hearing</SelectItem>
                  <SelectItem value="payment">Payment</SelectItem>
                  <SelectItem value="document">Document</SelectItem>
                  <SelectItem value="task">Task</SelectItem>
                  <SelectItem value="case">Case</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterPriority} onValueChange={(v) => setFilterPriority(v ?? "all")}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="All Priorities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priorities</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={markAllRead} disabled={unread.length === 0}>
                <Check className="w-3.5 h-3.5 me-1.5" /> Mark all read
              </Button>
              <Button variant="outline" size="sm" onClick={clearAll} disabled={read.length === 0}>
                <Trash2 className="w-3.5 h-3.5 me-1.5" /> Clear read
              </Button>
            </div>
          </div>

          {filteredUnread.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-2">Unread ({filteredUnread.length})</h3>
              <div className="space-y-1">
                {filteredUnread.map(renderNotification)}
              </div>
            </div>
          )}

          {filteredRead.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-2">Read ({filteredRead.length})</h3>
              <div className="space-y-1">
                {filteredRead.map(renderNotification)}
              </div>
            </div>
          )}

          {filteredUnread.length === 0 && filteredRead.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                No notifications match your filters.
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="rules" className="space-y-4 mt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Configure when and how you receive notifications</p>
            <Button className="bg-[#000000] hover:bg-[#111111]" onClick={() => setAddRuleOpen(true)}>
              <Plus className="w-4 h-4 me-2" /> Add New Rule
            </Button>
          </div>

          <div className="space-y-2">
            {rules.map((rule) => (
              <Card key={rule.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-medium">{rule.name}</h3>
                        <Badge variant={rule.active ? "default" : "secondary"} className={`text-xs ${rule.active ? "bg-black" : ""}`}>
                          {rule.active ? "Active" : "Paused"}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">{rule.description}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <Badge variant="outline" className="text-xs">{rule.channel}</Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Button variant="ghost" size="sm" className="h-7 text-xs">Edit</Button>
                      <Switch
                        checked={rule.active}
                        onCheckedChange={() => toggleRule(rule.id)}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={addRuleOpen} onOpenChange={setAddRuleOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add New Rule</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Rule Name</Label>
              <Input
                value={newRule.name}
                onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
                placeholder="e.g. Notify me when..."
              />
            </div>
            <div className="space-y-2">
              <Label>Trigger Event</Label>
              <Select value={newRule.trigger} onValueChange={(v) => setNewRule({ ...newRule, trigger: v ?? "" })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select trigger" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hearing_upcoming">Hearing approaching</SelectItem>
                  <SelectItem value="invoice_overdue">Invoice overdue</SelectItem>
                  <SelectItem value="document_uploaded">Document uploaded</SelectItem>
                  <SelectItem value="task_assigned">Task assigned</SelectItem>
                  <SelectItem value="case_status_change">Case status changed</SelectItem>
                  <SelectItem value="deadline_approaching">Deadline approaching</SelectItem>
                  <SelectItem value="payment_received">Payment received</SelectItem>
                  <SelectItem value="weekly_summary">Weekly summary</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={newRule.description}
                onChange={(e) => setNewRule({ ...newRule, description: e.target.value })}
                placeholder="Describe the rule condition"
              />
            </div>
            <div className="space-y-2">
              <Label>Channel</Label>
              <Select value={newRule.channel} onValueChange={(v) => setNewRule({ ...newRule, channel: v ?? "" })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select channel" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="In-app">In-app</SelectItem>
                  <SelectItem value="Email">Email</SelectItem>
                  <SelectItem value="SMS">SMS</SelectItem>
                  <SelectItem value="In-app + Email">In-app + Email</SelectItem>
                  <SelectItem value="Email + SMS">Email + SMS</SelectItem>
                  <SelectItem value="In-app + Email + SMS">All channels</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddRuleOpen(false)}>Cancel</Button>
              <Button className="bg-[#000000] hover:bg-[#111111]" onClick={handleAddRule}>Create Rule</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
