"use client";

import { useTranslations } from "next-intl";
import {
  Briefcase,
  Calendar,
  AlertTriangle,
  CheckSquare,
  Plus,
  TrendingUp,
  ArrowRight,
  Clock,
  Bot,
  FileText,
  Users,
  DollarSign,
  Timer,
  Sparkles,
  BarChart3,
  Mail,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function DashboardPage() {
  const t = useTranslations("dashboard");
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const stats = [
    { label: t("openCases"), value: "47", icon: Briefcase, color: "text-gray-900", bg: "bg-gray-100", href: `/${locale}/cases`, change: "+3" },
    { label: t("todayHearings"), value: "8", icon: Calendar, color: "text-gray-900", bg: "bg-gray-100", href: `/${locale}/hearings`, change: "2 urgent" },
    { label: t("overdueTasks"), value: "3", icon: AlertTriangle, color: "text-red-600", bg: "bg-red-50", href: `/${locale}/tasks`, change: "-2" },
    { label: "Revenue (MTD)", value: "AED 847K", icon: DollarSign, color: "text-gray-900", bg: "bg-gray-100", href: `/${locale}/financials`, change: "+12%" },
    { label: "Billable Hours", value: "156h", icon: Timer, color: "text-gray-900", bg: "bg-gray-100", href: `/${locale}/time-tracking`, change: "This week" },
    { label: "Unread Emails", value: "12", icon: Mail, color: "text-gray-900", bg: "bg-gray-100", href: `/${locale}/email`, change: "4 new" },
  ];

  const todayHearings = [
    { id: 1, caseNo: "2024/001", subject: "Property Dispute - Al Barsha", hall: "Hall 3", time: "10:00 AM", lawyer: "Fatima Al Hashimi" },
    { id: 2, caseNo: "2024/002", subject: "Employment Termination", hall: "Hall 7", time: "10:30 AM", lawyer: "Omar Al Suwaidi" },
    { id: 3, caseNo: "2024/003", subject: "Commercial Fraud Claim", hall: "Hall 1", time: "11:00 AM", lawyer: "Fatima Al Hashimi" },
    { id: 4, caseNo: "2024/005", subject: "Lease Dispute - DIFC", hall: "Hall 4", time: "02:00 PM", lawyer: "Ahmed Al Mansouri" },
  ];

  const recentActivity = [
    { text: "AI generated summary for case #2024/005", time: "15m ago", type: "ai" },
    { text: "New case #2024/005 created by Fatima", time: "1h ago", type: "create" },
    { text: "Hearing decision recorded for #2024/001", time: "2h ago", type: "update" },
    { text: "Document uploaded to case #2024/003", time: "3h ago", type: "upload" },
    { text: "AI contract review completed for NDA", time: "3h ago", type: "ai" },
    { text: "Task completed: Follow up on expert report", time: "4h ago", type: "complete" },
    { text: "Invoice INV-2024-004 paid - AED 100,000", time: "5h ago", type: "payment" },
  ];

  const aiInsights = [
    { title: "Case #2024/001 Risk Alert", desc: "Predicted success rate dropped to 58%. Recommend reviewing evidence strategy.", badge: "High Priority" },
    { title: "Upcoming Deadline", desc: "Document submission for #2024/003 due in 2 days. 3 documents still pending review.", badge: "Deadline" },
    { title: "Client Engagement", desc: "Al Rashid Holdings hasn't been contacted in 14 days. Schedule follow-up.", badge: "Suggestion" },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-serif">Good afternoon, Ahmed</h1>
          <p className="text-sm text-gray-500 mt-0.5">Here&apos;s what needs your attention today.</p>
        </div>
        <Link href={`/${locale}/ai/assistant`}>
          <Button className="bg-black hover:bg-gray-900 text-white gap-2">
            <Bot className="w-4 h-4" />
            Ask AI Assistant
            <Badge className="bg-white/20 text-white text-[9px] ml-1">BETA</Badge>
          </Button>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="hover:shadow-sm transition-shadow cursor-pointer h-full">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className={`${stat.bg} p-1.5 rounded-md`}>
                    <stat.icon className={`w-3.5 h-3.5 ${stat.color}`} />
                  </div>
                  <span className="text-[10px] text-gray-400">{stat.change}</span>
                </div>
                <p className="text-2xl font-semibold">{stat.value}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">{stat.label}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* AI Insights */}
      <Card className="border-black/5 bg-gray-50/50">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <CardTitle className="text-sm font-semibold">AI Insights</CardTitle>
            <Badge className="bg-black text-white text-[9px]">BETA</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {aiInsights.map((insight, i) => (
              <div key={i} className="bg-white rounded-lg border p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <Badge variant="outline" className="text-[10px]">{insight.badge}</Badge>
                </div>
                <p className="text-sm font-medium">{insight.title}</p>
                <p className="text-xs text-gray-500 mt-1">{insight.desc}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" className="bg-black hover:bg-gray-900 text-white">
              <Link href={`/${locale}/cases/new`}><Plus className="w-3 h-3 me-1.5" />{t("newCase")}</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/${locale}/hearings`}><Plus className="w-3 h-3 me-1.5" />{t("newHearing")}</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/${locale}/tasks`}><Plus className="w-3 h-3 me-1.5" />{t("newTask")}</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/${locale}/documents`}><FileText className="w-3 h-3 me-1.5" />Upload Doc</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/${locale}/ai/doc-creator`}><Bot className="w-3 h-3 me-1.5" />AI Draft</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/${locale}/time-tracking`}><Timer className="w-3 h-3 me-1.5" />Log Time</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Today's Hearings & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-semibold">{t("todayHearings")}</CardTitle>
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link href={`/${locale}/hearings`}>View All <ArrowRight className="w-3 h-3 ms-1" /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {todayHearings.map((hearing) => (
                <Link key={hearing.id} href={`/${locale}/hearings`} className="block">
                  <div className="flex items-center justify-between p-2.5 rounded-lg hover:bg-gray-50 transition-colors border border-transparent hover:border-gray-100">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{hearing.caseNo} - {hearing.subject}</p>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-xs text-gray-500">{hearing.hall}</span>
                        <span className="text-xs text-gray-400">{hearing.lawyer}</span>
                      </div>
                    </div>
                    <Badge variant="outline" className="shrink-0 text-xs">
                      <Clock className="w-3 h-3 me-1" />{hearing.time}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">{t("recentActivity")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {recentActivity.map((activity, i) => (
                <div key={i} className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-gray-50">
                  <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                    activity.type === "ai" ? "bg-black" :
                    activity.type === "create" ? "bg-blue-500" :
                    activity.type === "update" ? "bg-orange-500" :
                    activity.type === "upload" ? "bg-purple-500" :
                    activity.type === "complete" ? "bg-green-500" :
                    "bg-emerald-500"
                  }`} />
                  <div className="flex-1">
                    <p className="text-sm">{activity.text}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">{activity.time}</p>
                  </div>
                  {activity.type === "ai" && <Badge className="bg-black text-white text-[9px]">AI</Badge>}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Features Quick Access */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <CardTitle className="text-sm font-semibold">AI Features</CardTitle>
              <Badge className="bg-black text-white text-[9px]">BETA</Badge>
            </div>
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link href={`/${locale}/ai/assistant`}>Open AI Assistant <ArrowRight className="w-3 h-3 ms-1" /></Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            {[
              { label: "Document Analysis", href: "/ai/document-analysis", icon: "📄" },
              { label: "Contract Review", href: "/ai/contract-review", icon: "📋" },
              { label: "Legal Research", href: "/ai/legal-research", icon: "📚" },
              { label: "Case Prediction", href: "/ai/case-prediction", icon: "📊" },
              { label: "Hearing Prep", href: "/ai/hearing-prep", icon: "⚖️" },
            ].map((item) => (
              <Link
                key={item.label}
                href={`/${locale}${item.href}`}
                className="flex items-center gap-2 p-2.5 rounded-lg border border-gray-100 hover:border-black/10 hover:bg-gray-50 transition-all"
              >
                <span className="text-base">{item.icon}</span>
                <span className="text-xs font-medium">{item.label}</span>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
