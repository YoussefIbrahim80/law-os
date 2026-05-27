"use client";

import { useState } from "react";
import {
  Briefcase,
  FileText,
  Calendar,
  CheckSquare,
  DollarSign,
  Users,
  MessageCircle,
  Mail,
  Search,
  Download,
  Filter,
  ChevronDown,
  Activity,
  UserCheck,
  FolderOpen,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ActivityType =
  | "case_created"
  | "case_updated"
  | "case_closed"
  | "doc_uploaded"
  | "doc_signed"
  | "hearing_scheduled"
  | "hearing_completed"
  | "task_created"
  | "task_completed"
  | "payment_received"
  | "client_added"
  | "comment_added"
  | "email_sent";

interface ActivityEntry {
  id: string;
  user: string;
  initials: string;
  type: ActivityType;
  description: string;
  entity: string;
  entityType: "case" | "client" | "document";
  timestamp: string;
  date: string;
}

const typeConfig: Record<ActivityType, { icon: typeof Briefcase; label: string }> = {
  case_created: { icon: Briefcase, label: "Case Created" },
  case_updated: { icon: Briefcase, label: "Case Updated" },
  case_closed: { icon: Briefcase, label: "Case Closed" },
  doc_uploaded: { icon: FileText, label: "Document Uploaded" },
  doc_signed: { icon: FileText, label: "Document Signed" },
  hearing_scheduled: { icon: Calendar, label: "Hearing Scheduled" },
  hearing_completed: { icon: Calendar, label: "Hearing Completed" },
  task_created: { icon: CheckSquare, label: "Task Created" },
  task_completed: { icon: CheckSquare, label: "Task Completed" },
  payment_received: { icon: DollarSign, label: "Payment Received" },
  client_added: { icon: Users, label: "Client Added" },
  comment_added: { icon: MessageCircle, label: "Comment Added" },
  email_sent: { icon: Mail, label: "Email Sent" },
};

const allActivities: ActivityEntry[] = [
  { id: "1", user: "أحمد المنصوري", initials: "أم", type: "case_created", description: "أنشأ قضية جديدة: المزروعي ضد حديد الإمارات", entity: "Case #2024/012", entityType: "case", timestamp: "09:15 AM", date: "today" },
  { id: "2", user: "فاطمة الهاشمي", initials: "فه", type: "doc_uploaded", description: "رفعت عقد التسوية النهائي", entity: "عقد تسوية - دبي العقارية", entityType: "document", timestamp: "09:02 AM", date: "today" },
  { id: "3", user: "عمر السويدي", initials: "عس", type: "hearing_scheduled", description: "حدد جلسة استماع في محكمة دبي", entity: "Case #2024/008", entityType: "case", timestamp: "08:45 AM", date: "today" },
  { id: "4", user: "نورة الكعبي", initials: "نك", type: "payment_received", description: "سجّلت دفعة 75,000 درهم من العميل", entity: "Al Mazroui Holdings", entityType: "client", timestamp: "08:30 AM", date: "today" },
  { id: "5", user: "أحمد المنصوري", initials: "أم", type: "task_completed", description: "أكمل مراجعة المستندات للقضية", entity: "Case #2024/005", entityType: "case", timestamp: "08:12 AM", date: "today" },
  { id: "6", user: "فاطمة الهاشمي", initials: "فه", type: "email_sent", description: "أرسلت إشعار الجلسة للعميل", entity: "سارة القاسمي", entityType: "client", timestamp: "07:55 AM", date: "today" },
  { id: "7", user: "عمر السويدي", initials: "عس", type: "comment_added", description: "أضاف ملاحظة على استراتيجية القضية", entity: "Case #2024/003", entityType: "case", timestamp: "07:40 AM", date: "today" },
  { id: "8", user: "نورة الكعبي", initials: "نك", type: "client_added", description: "أضافت عميل جديد: مجموعة الفطيم", entity: "مجموعة الفطيم", entityType: "client", timestamp: "07:20 AM", date: "today" },

  { id: "9", user: "أحمد المنصوري", initials: "أم", type: "case_updated", description: "حدّث حالة القضية إلى 'قيد المراجعة'", entity: "Case #2024/010", entityType: "case", timestamp: "05:30 PM", date: "yesterday" },
  { id: "10", user: "فاطمة الهاشمي", initials: "فه", type: "doc_signed", description: "وقّعت التوكيل الرسمي إلكترونياً", entity: "توكيل - خالد المهيري", entityType: "document", timestamp: "04:15 PM", date: "yesterday" },
  { id: "11", user: "عمر السويدي", initials: "عس", type: "hearing_completed", description: "أنهى حضور جلسة محكمة أبوظبي", entity: "Case #2024/007", entityType: "case", timestamp: "02:00 PM", date: "yesterday" },
  { id: "12", user: "نورة الكعبي", initials: "نك", type: "task_created", description: "أنشأت مهمة: تحضير مذكرة الدفاع", entity: "Case #2024/012", entityType: "case", timestamp: "01:30 PM", date: "yesterday" },
  { id: "13", user: "أحمد المنصوري", initials: "أم", type: "payment_received", description: "سجّل دفعة 120,000 درهم", entity: "Emirates Steel Corp", entityType: "client", timestamp: "11:00 AM", date: "yesterday" },
  { id: "14", user: "فاطمة الهاشمي", initials: "فه", type: "email_sent", description: "أرسلت نسخة من الحكم للعميل", entity: "مؤسسة الرميثي", entityType: "client", timestamp: "10:20 AM", date: "yesterday" },
  { id: "15", user: "عمر السويدي", initials: "عس", type: "case_closed", description: "أغلق القضية بتسوية ودية", entity: "Case #2024/002", entityType: "case", timestamp: "09:45 AM", date: "yesterday" },

  { id: "16", user: "أحمد المنصوري", initials: "أم", type: "doc_uploaded", description: "رفع تقرير الخبير الهندسي", entity: "تقرير خبرة - ديار", entityType: "document", timestamp: "04:00 PM", date: "this_week" },
  { id: "17", user: "فاطمة الهاشمي", initials: "فه", type: "case_created", description: "أنشأت قضية نزاع إيجاري جديدة", entity: "Case #2024/011", entityType: "case", timestamp: "03:30 PM", date: "this_week" },
  { id: "18", user: "نورة الكعبي", initials: "نك", type: "hearing_scheduled", description: "حددت جلسة خبرة في محكمة الشارقة", entity: "Case #2024/006", entityType: "case", timestamp: "02:15 PM", date: "this_week" },
  { id: "19", user: "عمر السويدي", initials: "عس", type: "task_completed", description: "أكمل البحث القانوني عن السوابق", entity: "Case #2024/009", entityType: "case", timestamp: "01:00 PM", date: "this_week" },
  { id: "20", user: "أحمد المنصوري", initials: "أم", type: "comment_added", description: "علّق على مسودة العقد", entity: "Case #2024/004", entityType: "case", timestamp: "11:30 AM", date: "this_week" },
  { id: "21", user: "فاطمة الهاشمي", initials: "فه", type: "client_added", description: "أضافت عميل: شركة الخليج للتطوير", entity: "شركة الخليج للتطوير", entityType: "client", timestamp: "10:00 AM", date: "this_week" },

  { id: "22", user: "عمر السويدي", initials: "عس", type: "case_updated", description: "حدّث بيانات الأطراف في القضية", entity: "Case #2024/001", entityType: "case", timestamp: "05:00 PM", date: "earlier" },
  { id: "23", user: "نورة الكعبي", initials: "نك", type: "doc_signed", description: "وقّعت اتفاقية أتعاب جديدة", entity: "اتفاقية أتعاب - النعيمي", entityType: "document", timestamp: "03:00 PM", date: "earlier" },
  { id: "24", user: "أحمد المنصوري", initials: "أم", type: "payment_received", description: "سجّل دفعة مقدمة 50,000 درهم", entity: "عائلة المهيري", entityType: "client", timestamp: "01:30 PM", date: "earlier" },
  { id: "25", user: "فاطمة الهاشمي", initials: "فه", type: "email_sent", description: "أرسلت تذكير بموعد تقديم المستندات", entity: "Case #2024/003", entityType: "case", timestamp: "10:00 AM", date: "earlier" },
  { id: "26", user: "عمر السويدي", initials: "عس", type: "hearing_completed", description: "أتم جلسة النطق بالحكم", entity: "Case #2024/001", entityType: "case", timestamp: "09:00 AM", date: "earlier" },
  { id: "27", user: "نورة الكعبي", initials: "نك", type: "task_created", description: "أنشأت مهمة متابعة التنفيذ", entity: "Case #2024/002", entityType: "case", timestamp: "08:00 AM", date: "earlier" },
];

const users = ["أحمد المنصوري", "فاطمة الهاشمي", "عمر السويدي", "نورة الكعبي"];
const activityTypes: ActivityType[] = [
  "case_created", "case_updated", "case_closed",
  "doc_uploaded", "doc_signed",
  "hearing_scheduled", "hearing_completed",
  "task_created", "task_completed",
  "payment_received", "client_added", "comment_added", "email_sent",
];

const PAGE_SIZE = 10;

export default function ActivityFeedPage() {
  const [search, setSearch] = useState("");
  const [filterUser, setFilterUser] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filtered = allActivities.filter((a) => {
    if (filterUser !== "all" && a.user !== filterUser) return false;
    if (filterType !== "all" && a.type !== filterType) return false;
    if (search && !a.description.toLowerCase().includes(search.toLowerCase()) && !a.entity.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const visible = filtered.slice(0, visibleCount);
  const todayActivities = filtered.filter((a) => a.date === "today");
  const uniqueUsers = new Set(filtered.map((a) => a.user));
  const caseCounts = filtered.reduce<Record<string, number>>((acc, a) => {
    if (a.entityType === "case") acc[a.entity] = (acc[a.entity] || 0) + 1;
    return acc;
  }, {});
  const mostActiveCase = Object.entries(caseCounts).sort((a, b) => b[1] - a[1])[0];

  const grouped = {
    today: visible.filter((a) => a.date === "today"),
    yesterday: visible.filter((a) => a.date === "yesterday"),
    this_week: visible.filter((a) => a.date === "this_week"),
    earlier: visible.filter((a) => a.date === "earlier"),
  };

  const dateLabels: Record<string, string> = {
    today: "Today",
    yesterday: "Yesterday",
    this_week: "This Week",
    earlier: "Earlier",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Activity Feed</h1>
        <Button variant="outline" size="sm">
          <Download className="w-4 h-4 me-2" /> Export Log
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Activities Today</p>
                <p className="text-2xl font-bold">{todayActivities.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active Users</p>
                <p className="text-2xl font-bold">{uniqueUsers.size}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md">
                <FolderOpen className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Most Active Case</p>
                <p className="text-2xl font-bold">{mostActiveCase ? mostActiveCase[0] : "—"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search activities..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Filter className="w-4 h-4 text-muted-foreground" />
        <Select value={filterUser} onValueChange={(v) => setFilterUser(v ?? "all")}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Users" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users</SelectItem>
            {users.map((u) => (
              <SelectItem key={u} value={u}>{u}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterType} onValueChange={(v) => setFilterType(v ?? "all")}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {activityTypes.map((t) => (
              <SelectItem key={t} value={t}>{typeConfig[t].label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-6">
        {(Object.keys(grouped) as Array<keyof typeof grouped>).map((group) => {
          const items = grouped[group];
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <h3 className="text-sm font-semibold text-muted-foreground mb-3">{dateLabels[group]}</h3>
              <div className="space-y-1">
                {items.map((activity) => {
                  const config = typeConfig[activity.type];
                  const Icon = config.icon;
                  return (
                    <div
                      key={activity.id}
                      className="flex items-start gap-3 p-3 rounded-md hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex-shrink-0 w-8 h-8 rounded-md bg-black text-white flex items-center justify-center text-xs font-medium">
                        {activity.initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm">{activity.user}</span>
                          <Badge variant="outline" className="text-xs gap-1 px-1.5 py-0">
                            <Icon className="w-3 h-3" />
                            {config.label}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">{activity.description}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="secondary" className="text-xs">{activity.entity}</Badge>
                          <span className="text-xs text-muted-foreground">{activity.timestamp}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {visibleCount < filtered.length && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
          >
            <ChevronDown className="w-4 h-4 me-2" /> Load More ({filtered.length - visibleCount} remaining)
          </Button>
        </div>
      )}
    </div>
  );
}
