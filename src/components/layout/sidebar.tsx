"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import {
  LayoutDashboard,
  Briefcase,
  Calendar,
  Users,
  UserX,
  GraduationCap,
  CheckSquare,
  FileText,
  DollarSign,
  Building2,
  BarChart3,
  Settings,
  Scale,
  PanelLeft,
  User,
  ChevronsUpDown,
  LogOut,
  Bot,
  ScanSearch,
  FileCheck,
  BookOpen,
  TrendingUp,
  FileStack,
  Gavel,
  Search,
  Mail,
  Timer,
  FilePlus2,
  Table2,
  Sparkles,
  Shield,
  Tags,
  MessageCircle,
  Clock,
  Mic,
  UserCheck,
  Calculator,
  LineChart,
  Award,
  AlertOctagon,
  MailPlus,
  CalendarCheck,
  GitBranch,
  ShieldAlert,
  Library,
  NotebookPen,
  ClipboardCheck,
  PiggyBank,
  UserSearch,
  Swords,
  Stamp,
  Wrench,
  ChevronDown,
  UserPlus,
  PenTool,
  Columns3,
  Zap,
  Globe,
  Activity,
  BookMarked,
  MessagesSquare,
  Receipt,
  Bell,
  Landmark,
  AlertTriangle,
  FileUp,
  PieChart,
  GitCompare,
  CalendarRange,
  ThumbsUp,
  Handshake,
  CalendarDays,
  BookUser,
  FolderOpen,
  CircleDollarSign,
  MessageSquare,
  Cog,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

interface NavItem {
  key: string;
  href: string;
  icon: any;
  beta?: boolean;
}

interface NavGroup {
  id: string;
  labelEn: string;
  labelAr: string;
  icon: any;
  items: NavItem[];
}

const pinnedNav: NavItem[] = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
];

const coreGroups: NavGroup[] = [
  {
    id: "caseWork",
    labelEn: "Case Work",
    labelAr: "القضايا",
    icon: Briefcase,
    items: [
      { key: "cases", href: "/cases", icon: Briefcase },
      { key: "pipeline", href: "/pipeline", icon: Columns3 },
      { key: "hearings", href: "/hearings", icon: Calendar },
      { key: "legalCalendar", href: "/calendar", icon: CalendarRange },
      { key: "conflictCheck", href: "/conflict-check", icon: AlertTriangle },
      { key: "filings", href: "/filings", icon: FileUp },
      { key: "tasks", href: "/tasks", icon: CheckSquare },
      { key: "courtRules", href: "/court-rules", icon: Gavel },
      { key: "limitations", href: "/limitations", icon: Clock },
    ],
  },
  {
    id: "people",
    labelEn: "People",
    labelAr: "الأشخاص",
    icon: Users,
    items: [
      { key: "clients", href: "/clients", icon: Users },
      { key: "intake", href: "/intake", icon: UserPlus },
      { key: "onboarding", href: "/onboarding", icon: CheckSquare },
      { key: "contacts", href: "/contacts", icon: BookUser },
      { key: "opponents", href: "/opponents", icon: UserX },
      { key: "experts", href: "/experts", icon: GraduationCap },
      { key: "directory", href: "/directory", icon: Users },
      { key: "referrals", href: "/referrals", icon: Award },
    ],
  },
  {
    id: "documents",
    labelEn: "Documents",
    labelAr: "المستندات",
    icon: FileText,
    items: [
      { key: "documents", href: "/documents", icon: FileText },
      { key: "eSignatures", href: "/e-signatures", icon: PenTool },
      { key: "templates", href: "/templates", icon: FilePlus2 },
      { key: "docCompare", href: "/doc-compare", icon: GitCompare },
      { key: "mailMerge", href: "/mail-merge", icon: Mail },
    ],
  },
  {
    id: "finance",
    labelEn: "Finance",
    labelAr: "المالية",
    icon: CircleDollarSign,
    items: [
      { key: "financials", href: "/financials", icon: DollarSign },
      { key: "trustAccounting", href: "/trust-accounting", icon: Landmark },
      { key: "payments", href: "/payments", icon: DollarSign },
      { key: "expenses", href: "/expenses", icon: Receipt },
      { key: "timeTracking", href: "/time-tracking", icon: Timer },
      { key: "retainers", href: "/retainers", icon: Handshake },
      { key: "rateCards", href: "/rate-cards", icon: DollarSign },
      { key: "preBills", href: "/pre-bills", icon: FileText },
      { key: "ledes", href: "/ledes", icon: FileText },
      { key: "matterBudget", href: "/matter-budget", icon: PieChart },
      { key: "analytics", href: "/analytics", icon: PieChart },
    ],
  },
  {
    id: "communication",
    labelEn: "Communication",
    labelAr: "التواصل",
    icon: MessageSquare,
    items: [
      { key: "email", href: "/email", icon: Mail },
      { key: "chat", href: "/chat", icon: MessagesSquare },
      { key: "portal", href: "/client-portal", icon: Globe },
      { key: "feedback", href: "/feedback", icon: ThumbsUp },
      { key: "notifications", href: "/notifications", icon: Bell },
    ],
  },
  {
    id: "firmAdmin",
    labelEn: "Firm Admin",
    labelAr: "إدارة المكتب",
    icon: Cog,
    items: [
      { key: "leave", href: "/leave", icon: CalendarDays },
      { key: "knowledge", href: "/knowledge", icon: BookMarked },
      { key: "automations", href: "/automations", icon: Zap },
      { key: "activity", href: "/activity", icon: Activity },
      { key: "buildings", href: "/buildings", icon: Building2 },
      { key: "reports", href: "/reports", icon: BarChart3 },
      { key: "customFields", href: "/custom-fields", icon: Settings },
      { key: "security", href: "/security", icon: Shield },
    ],
  },
];

interface AiGroup {
  labelEn: string;
  labelAr: string;
  icon: any;
  items: NavItem[];
}

const aiGroups: AiGroup[] = [
  {
    labelEn: "Research & Analysis",
    labelAr: "البحث والتحليل",
    icon: BookOpen,
    items: [
      { key: "aiAssistant", href: "/ai/assistant", icon: Bot, beta: true },
      { key: "legalResearch", href: "/ai/legal-research", icon: BookOpen, beta: true },
      { key: "judgmentSearch", href: "/ai/judgment-search", icon: Search, beta: true },
      { key: "casePrediction", href: "/ai/case-prediction", icon: TrendingUp, beta: true },
      { key: "caseClassification", href: "/ai/case-classification", icon: Tags, beta: true },
      { key: "caseSummaries", href: "/ai/case-summaries", icon: FileStack, beta: true },
      { key: "caseTimeline", href: "/ai/case-timeline", icon: GitBranch, beta: true },
    ],
  },
  {
    labelEn: "Documents & Drafting",
    labelAr: "المستندات والصياغة",
    icon: FileText,
    items: [
      { key: "docAnalysis", href: "/ai/document-analysis", icon: ScanSearch, beta: true },
      { key: "contractReview", href: "/ai/contract-review", icon: FileCheck, beta: true },
      { key: "docCreator", href: "/ai/doc-creator", icon: FileText, beta: true },
      { key: "tabularReview", href: "/ai/tabular-review", icon: Table2, beta: true },
      { key: "clauseLibrary", href: "/ai/clause-library", icon: Library, beta: true },
    ],
  },
  {
    labelEn: "Case Management",
    labelAr: "إدارة القضايا",
    icon: Briefcase,
    items: [
      { key: "hearingPrep", href: "/ai/hearing-prep", icon: Gavel, beta: true },
      { key: "conflictDetection", href: "/ai/conflict-detection", icon: Shield, beta: true },
      { key: "deadlinePredictor", href: "/ai/deadline-predictor", icon: Clock, beta: true },
      { key: "smartAssignment", href: "/ai/smart-assignment", icon: UserCheck, beta: true },
      { key: "smartCalendar", href: "/ai/smart-calendar", icon: CalendarCheck, beta: true },
      { key: "emailToCase", href: "/ai/email-to-case", icon: MailPlus, beta: true },
    ],
  },
  {
    labelEn: "Client & Communication",
    labelAr: "العملاء والتواصل",
    icon: Users,
    items: [
      { key: "clientChatbot", href: "/ai/client-chatbot", icon: MessageCircle, beta: true },
      { key: "clientRisk", href: "/ai/client-risk", icon: ShieldAlert, beta: true },
      { key: "meetingNotes", href: "/ai/meeting-notes", icon: NotebookPen, beta: true },
      { key: "voiceNotes", href: "/ai/voice-notes", icon: Mic, beta: true },
    ],
  },
  {
    labelEn: "Finance & Analytics",
    labelAr: "المالية والتحليلات",
    icon: LineChart,
    items: [
      { key: "billingEstimator", href: "/ai/billing-estimator", icon: Calculator, beta: true },
      { key: "revenueForecast", href: "/ai/revenue-forecast", icon: LineChart, beta: true },
      { key: "lawyerPerformance", href: "/ai/lawyer-performance", icon: Award, beta: true },
      { key: "anomalyDetection", href: "/ai/anomaly-detection", icon: AlertOctagon, beta: true },
      { key: "compliance", href: "/ai/compliance", icon: ClipboardCheck, beta: true },
    ],
  },
];

const toolsNav: NavItem[] = [
  { key: "courtFees", href: "/tools/court-fees", icon: Calculator },
  { key: "budgetPlanner", href: "/tools/budget-planner", icon: PiggyBank },
  { key: "witnessManager", href: "/tools/witness-manager", icon: UserSearch },
  { key: "opposingCounsel", href: "/tools/opposing-counsel", icon: Swords },
  { key: "poaGenerator", href: "/tools/poa-generator", icon: Stamp },
];

const labels: Record<string, { en: string; ar: string }> = {
  dashboard: { en: "Dashboard", ar: "لوحة التحكم" },
  cases: { en: "Cases", ar: "القضايا" },
  pipeline: { en: "Pipeline", ar: "خط سير القضايا" },
  hearings: { en: "Hearings", ar: "الجلسات" },
  clients: { en: "Clients", ar: "العملاء" },
  intake: { en: "Client Intake", ar: "استقبال العملاء" },
  contacts: { en: "Contacts", ar: "جهات الاتصال" },
  opponents: { en: "Opponents", ar: "الخصوم" },
  experts: { en: "Experts", ar: "الخبراء" },
  tasks: { en: "Tasks", ar: "المهام" },
  documents: { en: "Documents", ar: "المستندات" },
  eSignatures: { en: "E-Signatures", ar: "التوقيع الإلكتروني" },
  templates: { en: "Templates", ar: "القوالب" },
  docCompare: { en: "Doc Compare", ar: "مقارنة المستندات" },
  financials: { en: "Financials", ar: "المالية" },
  trustAccounting: { en: "Trust Accounting", ar: "حسابات الأمانة" },
  expenses: { en: "Expenses", ar: "المصروفات" },
  timeTracking: { en: "Time Tracking", ar: "تتبع الوقت" },
  retainers: { en: "Retainers", ar: "عقود التوكيل" },
  analytics: { en: "Analytics", ar: "التحليلات" },
  email: { en: "Email", ar: "البريد" },
  chat: { en: "Team Chat", ar: "محادثة الفريق" },
  portal: { en: "Client Portal", ar: "بوابة العملاء" },
  feedback: { en: "Feedback", ar: "ملاحظات العملاء" },
  notifications: { en: "Notifications", ar: "الإشعارات" },
  leave: { en: "Leave & Attendance", ar: "الإجازات والحضور" },
  knowledge: { en: "Knowledge Base", ar: "قاعدة المعرفة" },
  automations: { en: "Automations", ar: "الأتمتة" },
  activity: { en: "Activity Log", ar: "سجل النشاط" },
  buildings: { en: "Buildings", ar: "المباني" },
  reports: { en: "Reports", ar: "التقارير" },
  conflictCheck: { en: "Conflict Check", ar: "فحص التعارض" },
  filings: { en: "Court Filings", ar: "الملفات القضائية" },
  legalCalendar: { en: "Calendar", ar: "التقويم" },
  aiAssistant: { en: "AI Assistant", ar: "المساعد الذكي" },
  docAnalysis: { en: "Doc Analysis", ar: "تحليل المستندات" },
  contractReview: { en: "Contract Review", ar: "مراجعة العقود" },
  legalResearch: { en: "Legal Research", ar: "البحث القانوني" },
  casePrediction: { en: "Case Prediction", ar: "توقع القضايا" },
  caseSummaries: { en: "Case Summaries", ar: "ملخصات القضايا" },
  hearingPrep: { en: "Hearing Prep", ar: "تحضير الجلسات" },
  judgmentSearch: { en: "Judgment Search", ar: "البحث في الأحكام" },
  docCreator: { en: "Doc Creator", ar: "إنشاء المستندات" },
  tabularReview: { en: "Tabular Review", ar: "المراجعة الجدولية" },
  conflictDetection: { en: "Conflict Detection", ar: "كشف التعارض" },
  caseClassification: { en: "Classification", ar: "تصنيف القضايا" },
  clientChatbot: { en: "Client Chatbot", ar: "روبوت العملاء" },
  deadlinePredictor: { en: "Deadline Predictor", ar: "توقع المواعيد" },
  voiceNotes: { en: "Voice Notes", ar: "الملاحظات الصوتية" },
  smartAssignment: { en: "Smart Assignment", ar: "التعيين الذكي" },
  billingEstimator: { en: "Billing Estimator", ar: "تقدير الفواتير" },
  revenueForecast: { en: "Revenue Forecast", ar: "توقع الإيرادات" },
  lawyerPerformance: { en: "Performance", ar: "أداء المحامين" },
  anomalyDetection: { en: "Anomaly Detection", ar: "كشف الشذوذ" },
  emailToCase: { en: "Email-to-Case", ar: "البريد للقضية" },
  smartCalendar: { en: "Smart Calendar", ar: "التقويم الذكي" },
  caseTimeline: { en: "Case Timeline", ar: "الجدول الزمني" },
  clientRisk: { en: "Client Risk", ar: "مخاطر العملاء" },
  clauseLibrary: { en: "Clause Library", ar: "مكتبة البنود" },
  meetingNotes: { en: "Meeting Notes", ar: "محاضر الاجتماعات" },
  compliance: { en: "Compliance", ar: "الامتثال" },
  courtFees: { en: "Court Fees", ar: "رسوم المحكمة" },
  budgetPlanner: { en: "Budget Planner", ar: "مخطط الميزانية" },
  witnessManager: { en: "Witnesses", ar: "الشهود" },
  opposingCounsel: { en: "Opposing Counsel", ar: "محامي الخصم" },
  poaGenerator: { en: "POA Generator", ar: "مولد التوكيل" },
  settings: { en: "Settings", ar: "الإعدادات" },
  courtRules: { en: "Court Rules", ar: "قواعد المحكمة" },
  limitations: { en: "Limitations", ar: "التقادم" },
  onboarding: { en: "Onboarding", ar: "تأهيل العملاء" },
  directory: { en: "Firm Directory", ar: "دليل المكتب" },
  referrals: { en: "Referrals", ar: "الإحالات" },
  mailMerge: { en: "Mail Merge", ar: "الدمج البريدي" },
  payments: { en: "Payments", ar: "المدفوعات" },
  rateCards: { en: "Rate Cards", ar: "بطاقات الأسعار" },
  preBills: { en: "Pre-Bill Review", ar: "مراجعة الفواتير" },
  ledes: { en: "LEDES Export", ar: "تصدير LEDES" },
  matterBudget: { en: "Matter Budget", ar: "ميزانية القضية" },
  customFields: { en: "Custom Fields", ar: "حقول مخصصة" },
  security: { en: "Security & MFA", ar: "الأمان" },
};

const featureInfo: Record<string, string> = {
  dashboard: "Overview of your firm — active cases, tasks, hearings, revenue at a glance.",
  cases: "Full case lifecycle — create, track, update status, add notes, link clients.",
  pipeline: "Visual Kanban board: Lead → Active → Discovery → Trial → Closed.",
  hearings: "Court calendar with scheduling, outcome recording, and judge tracking.",
  legalCalendar: "Shared firm calendar — hearings, deadlines, meetings, appointments.",
  conflictCheck: "Check parties against existing clients/cases before accepting matters.",
  filings: "Track court submissions — drafts, deadlines, acceptance/rejection.",
  tasks: "Task management with subtasks, comments, priority, and team assignment.",
  clients: "Client directory with profiles, communication history, and billing.",
  intake: "Lead pipeline from inquiry to engagement with conflict checks.",
  contacts: "Firm-wide CRM — link contacts to cases, track relationships.",
  opponents: "Opposing party registry with lawyer details and case linking.",
  experts: "Expert witness directory with specializations and case assignments.",
  documents: "Version-controlled vault — upload, tag, search, link to cases.",
  eSignatures: "Send documents for digital signature — track and download.",
  templates: "Document template library with variable substitution.",
  docCompare: "Side-by-side comparison — additions, deletions, modifications.",
  financials: "Invoicing, payments, and financial reporting in AED.",
  trustAccounting: "IOLTA/escrow — deposits, disbursements, three-way reconciliation.",
  expenses: "Track case-related expenses by category with reimbursement.",
  timeTracking: "Built-in timer for billable hours — start/stop, manual entry.",
  retainers: "Generate and track engagement letters with renewal alerts.",
  analytics: "Firm KPIs — realization, utilization, collection, receivables aging.",
  email: "Integrated inbox with case-linked correspondence.",
  chat: "Real-time team messaging with @mentions and file sharing.",
  portal: "Client-facing portal — case status, documents, messages, payments.",
  feedback: "Client satisfaction surveys — NPS scores and follow-up workflows.",
  notifications: "Configurable alerts — deadlines, overdue items, assignments.",
  leave: "Staff leave management — request, approve, track balances.",
  knowledge: "Internal wiki for firm procedures, court rules, checklists.",
  automations: "If-then rules — auto-create tasks, send reminders on triggers.",
  activity: "Audit trail — who did what, when — exportable for compliance.",
  buildings: "Real estate management — buildings, units, tenants, case linking.",
  reports: "Analytics — case statistics, financial summaries, performance.",
  settings: "User management, roles, permissions, and preferences.",
  aiAssistant: "Chat with AI — structured legal analysis and recommendations.",
  docAnalysis: "OCR + AI entity extraction — parties, dates, risk flags.",
  contractReview: "Clause-by-clause analysis with risk scoring.",
  legalResearch: "Semantic search across UAE laws using vector embeddings.",
  casePrediction: "AI outcome forecasting based on historical court data.",
  caseSummaries: "Auto-generate summaries — facts, parties, timeline, next steps.",
  hearingPrep: "AI preparation packages with case law and evidence checklists.",
  judgmentSearch: "Search judgments by context and meaning, not keywords.",
  docCreator: "Generate legal documents with AI-assisted drafting.",
  tabularReview: "Review data tables with AI validation.",
  conflictDetection: "AI scan for potential conflicts of interest.",
  caseClassification: "Auto-categorize by practice area, complexity, urgency.",
  clientChatbot: "White-label chatbot for client portal queries.",
  deadlinePredictor: "Predict deadlines based on case type and court.",
  voiceNotes: "Record → transcribe (AR/EN) → assign to case.",
  smartAssignment: "Recommend optimal lawyer by expertise and workload.",
  billingEstimator: "Estimate case costs broken down by phase.",
  revenueForecast: "Forecast revenue 3-6 months ahead.",
  lawyerPerformance: "Track win rate, billing efficiency per lawyer.",
  anomalyDetection: "Detect billing spikes, missed deadlines, slow cases.",
  emailToCase: "Parse emails and auto-link to cases.",
  smartCalendar: "AI-optimized scheduling avoiding conflicts.",
  caseTimeline: "Visual timeline with color-coded events.",
  clientRisk: "Score clients by payment reliability and complexity.",
  clauseLibrary: "Reusable legal clauses (EN/AR) with variations.",
  meetingNotes: "AI-summarize meetings, extract action items.",
  compliance: "Check firm compliance — license, insurance, CPD, AML.",
  courtFees: "Calculate UAE court filing fees (all emirates).",
  budgetPlanner: "Plan litigation budgets by phase with tracking.",
  witnessManager: "Track witnesses — statements, availability, questions.",
  opposingCounsel: "Track opposing lawyers — W/L record, strategies.",
  poaGenerator: "Generate bilingual Powers of Attorney (EN/AR).",
  courtRules: "UAE court procedural rules database with deadline calculator by emirate.",
  limitations: "Statute of limitations tracker with countdown, urgency alerts, and UAE law references.",
  onboarding: "Step-by-step client onboarding checklists with progress tracking.",
  directory: "Team directory — roles, practice areas, availability, and org chart.",
  referrals: "Track referral partners, fees owed, client sources, and revenue attribution.",
  mailMerge: "Bulk document generator — same template for multiple recipients with variable substitution.",
  payments: "Client payment portal — invoices, Stripe checkout, payment recording, reminders.",
  rateCards: "Hourly rates per lawyer, client fee agreements, and discount management.",
  preBills: "Pre-bill review workflow — approval chain before invoices are sent to clients.",
  ledes: "Generate LEDES-format electronic billing for corporate/insurance clients.",
  matterBudget: "Track actual vs. budgeted costs per case with profitability analysis.",
  customFields: "Add custom fields to any entity — dropdowns, dates, currencies, checkboxes.",
  security: "Two-factor authentication, session management, password policies, audit log.",
};

export function Sidebar({ open, onClose }: SidebarProps) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const locale = pathname.split("/")[1];
  const isAr = locale === "ar";
  const [shouldAnimate, setShouldAnimate] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    caseWork: true,
  });
  const [aiExpanded, setAiExpanded] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [expandedAiGroups, setExpandedAiGroups] = useState<Record<string, boolean>>({});
  const [infoTooltip, setInfoTooltip] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ top: number } | null>(null);
  const [profile, setProfile] = useState<{ full_name_en: string; full_name_ar: string | null; role: string } | null>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  const toggleSection = (id: string) => {
    setExpandedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAiGroup = (label: string) => {
    setExpandedAiGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  useEffect(() => {
    if (!open) setShouldAnimate(true);
  }, [open]);

  useEffect(() => {
    const handleClickOutside = () => setInfoTooltip(null);
    if (infoTooltip) {
      document.addEventListener("click", handleClickOutside);
      return () => document.removeEventListener("click", handleClickOutside);
    }
  }, [infoTooltip]);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: prof } = await supabase
        .from("profiles")
        .select("full_name_en, full_name_ar, role")
        .eq("id", user.id)
        .single();
      if (prof) setProfile(prof);
    })();
  }, []);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = `/${locale}/login`;
  };

  const getLabel = (key: string): string => {
    const entry = labels[key];
    if (entry) return isAr ? entry.ar : entry.en;
    try { return t(key); } catch { return key; }
  };

  const handleInfoClick = (e: React.MouseEvent, key: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (infoTooltip === key) {
      setInfoTooltip(null);
      setTooltipPos(null);
    } else {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const sidebarRect = sidebarRef.current?.getBoundingClientRect();
      const top = rect.top - (sidebarRect?.top ?? 0);
      setTooltipPos({ top });
      setInfoTooltip(key);
    }
  };

  const renderNavItem = (item: NavItem) => {
    const fullHref = `/${locale}${item.href}`;
    const isActive = pathname.startsWith(fullHref);
    const Icon = item.icon;
    const displayLabel = getLabel(item.key);
    const info = featureInfo[item.key];

    return (
      <div key={item.key} className="relative group/item">
        <Link
          href={fullHref}
          onClick={() => { if (typeof window !== "undefined" && window.innerWidth < 768) onClose(); }}
          title={!open ? displayLabel : ""}
          className={cn(
            "w-full h-8 flex items-center gap-2.5 px-2.5 rounded-md transition-colors text-start",
            isActive ? "bg-gray-900 text-white" : "hover:bg-gray-100 text-gray-600",
            !open ? "hidden md:flex justify-center" : "flex"
          )}
        >
          <Icon className={cn("h-3.5 w-3.5 flex-shrink-0", isActive ? "text-white" : "text-gray-400")} />
          {open && (
            <span className={cn("text-[13px] flex-1", isActive ? "font-medium" : "font-normal")}>
              {displayLabel}
            </span>
          )}
          {open && item.beta && (
            <span className={cn("text-[8px] font-bold px-1 py-px rounded flex-shrink-0", isActive ? "bg-white/20 text-white" : "bg-gray-200 text-gray-500")}>
              β
            </span>
          )}
          {open && info && (
            <span
              className={cn(
                "opacity-0 group-hover/item:opacity-100 transition-opacity duration-150 flex-shrink-0",
                isActive ? "text-white/60 hover:text-white" : "text-gray-300 hover:text-gray-500"
              )}
              onClick={(e) => handleInfoClick(e, item.key)}
            >
              <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" />
              </svg>
            </span>
          )}
        </Link>
      </div>
    );
  };

  const renderGroupHeader = (
    label: string,
    icon: any,
    expanded: boolean,
    onToggle: () => void,
    count?: number,
    isSubgroup?: boolean
  ) => {
    if (!open) return null;
    const Icon = icon;
    return (
      <button
        onClick={onToggle}
        className={cn(
          "flex items-center gap-2 w-full transition-colors rounded-md",
          isSubgroup
            ? "px-2.5 py-1 hover:bg-gray-50"
            : "px-2.5 py-1.5 hover:bg-gray-50"
        )}
      >
        <Icon className={cn("flex-shrink-0", isSubgroup ? "w-3 h-3 text-gray-300" : "w-3.5 h-3.5 text-gray-400")} />
        <span className={cn(
          "flex-1 text-start",
          isSubgroup ? "text-[12px] text-gray-500" : "text-[11px] font-semibold uppercase tracking-wide text-gray-400"
        )}>
          {label}
        </span>
        {count !== undefined && <span className="text-[10px] text-gray-300 tabular-nums">{count}</span>}
        <ChevronDown className={cn(
          "text-gray-300 transition-transform duration-200",
          isSubgroup ? "w-2.5 h-2.5" : "w-3 h-3",
          expanded && "rotate-180"
        )} />
      </button>
    );
  };

  const displayName = profile
    ? (isAr ? profile.full_name_ar || profile.full_name_en : profile.full_name_en)
    : "";
  const roleLabel = profile?.role
    ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1)
    : "";

  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/20 z-40 md:hidden" onClick={onClose} />
      )}

      <aside
        ref={sidebarRef}
        className={cn(
          "h-dvh bg-white border-sidebar-border flex flex-col transition-all duration-300 z-50 relative",
          "fixed md:relative",
          open
            ? "w-64 ltr:left-0 rtl:right-0 border-e"
            : "max-md:ltr:-translate-x-full max-md:rtl:translate-x-full w-14 border-e ltr:left-0 rtl:right-0"
        )}
      >
        {/* Logo + Toggle */}
        <div className={cn("flex items-center justify-between px-3 h-14 border-b border-gray-100", !open && "hidden md:flex")}>
          {open && (
            <Link href={`/${locale}/dashboard`} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <Scale className="w-4.5 h-4.5 text-black" />
              <span className={cn("text-lg font-light font-serif tracking-tight", shouldAnimate && "sidebar-fade-in")}>
                E-Case
              </span>
            </Link>
          )}
          <button
            onClick={onClose}
            className="h-7 w-7 flex items-center justify-center hover:bg-gray-100 rounded-md transition-colors"
          >
            <PanelLeft className="h-3.5 w-3.5 text-gray-500" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-2 sidebar-scroll">
          {/* Pinned */}
          <div className="px-2 space-y-0.5 mb-1">
            {pinnedNav.map((item) => renderNavItem(item))}
          </div>

          {/* Core groups */}
          {coreGroups.map((group) => {
            const expanded = expandedSections[group.id] ?? false;
            return (
              <div key={group.id} className="mt-1 px-2">
                {renderGroupHeader(
                  isAr ? group.labelAr : group.labelEn,
                  group.icon,
                  expanded,
                  () => toggleSection(group.id),
                  group.items.length
                )}
                {(expanded || !open) && (
                  <div className={cn("space-y-0.5", open && "mt-0.5")}>
                    {group.items.map((item) => renderNavItem(item))}
                  </div>
                )}
              </div>
            );
          })}

          {/* AI Features */}
          <div className="mt-3 pt-2 border-t border-gray-100 px-2">
            {renderGroupHeader(
              isAr ? "الذكاء الاصطناعي" : "AI Features",
              Sparkles,
              aiExpanded,
              () => setAiExpanded(!aiExpanded),
              27
            )}
            {(aiExpanded || !open) && (
              <div className="mt-1">
                {aiGroups.map((group) => {
                  const groupLabel = isAr ? group.labelAr : group.labelEn;
                  const isGroupExpanded = expandedAiGroups[group.labelEn] ?? false;
                  return (
                    <div key={group.labelEn}>
                      {renderGroupHeader(
                        groupLabel,
                        group.icon,
                        isGroupExpanded,
                        () => toggleAiGroup(group.labelEn),
                        group.items.length,
                        true
                      )}
                      {(isGroupExpanded || !open) && (
                        <div className={cn(open && "ps-3 border-s border-gray-100 ms-4 mb-1")}>
                          {group.items.map((item) => renderNavItem(item))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tools */}
          <div className="mt-2 pt-2 border-t border-gray-100 px-2">
            {renderGroupHeader(
              isAr ? "الأدوات" : "Tools",
              Wrench,
              toolsExpanded,
              () => setToolsExpanded(!toolsExpanded),
              5
            )}
            {(toolsExpanded || !open) && (
              <div className="mt-0.5 space-y-0.5">
                {toolsNav.map((item) => renderNavItem(item))}
              </div>
            )}
          </div>

          {/* Settings */}
          <div className="mt-2 pt-2 border-t border-gray-100 px-2 pb-2">
            {renderNavItem({ key: "settings", href: "/settings", icon: Settings })}
          </div>
        </nav>

        {/* Info tooltip — rendered outside scroll container to avoid clipping */}
        {infoTooltip && tooltipPos && open && featureInfo[infoTooltip] && (
          <div
            className="absolute z-[200] w-56 p-3 bg-gray-900 text-white text-[11px] leading-relaxed rounded-md shadow-xl pointer-events-none"
            style={{
              top: tooltipPos.top,
              [isAr ? "right" : "left"]: "100%",
              marginLeft: isAr ? undefined : "8px",
              marginRight: isAr ? "8px" : undefined,
            }}
          >
            <div className="font-medium mb-1 text-[12px]">{getLabel(infoTooltip)}</div>
            <div className="text-gray-300">{featureInfo[infoTooltip]}</div>
            <div
              className="absolute top-3 w-2 h-2 bg-gray-900 rotate-45"
              style={{ [isAr ? "right" : "left"]: "-4px" }}
            />
          </div>
        )}

        {/* User footer */}
        <div className="relative border-t border-gray-100">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className={cn(
              "flex items-center transition-colors w-full px-3 py-2.5",
              !open ? "hidden md:flex justify-center" : "",
              dropdownOpen ? "bg-gray-50" : "hover:bg-gray-50"
            )}
          >
            <div className="h-7 w-7 flex-shrink-0 rounded-full bg-black flex items-center justify-center text-white text-[11px] font-medium">
              {displayName ? displayName.charAt(0) : ""}
            </div>
            {open && (
              <div className={cn("text-start flex-1 min-w-0 ps-2.5 flex items-center justify-between gap-2", shouldAnimate && "sidebar-fade-in-2")}>
                <div className="flex flex-col min-w-0">
                  <span className="text-[13px] font-medium text-gray-900 leading-tight truncate">
                    {displayName || (isAr ? "جارٍ التحميل…" : "Loading…")}
                  </span>
                  {roleLabel && <span className="text-[11px] text-gray-400 leading-tight">{roleLabel}</span>}
                </div>
                <ChevronsUpDown className="h-3.5 w-3.5 flex-shrink-0 text-gray-300" />
              </div>
            )}
          </button>

          {dropdownOpen && (
            <div className="absolute bottom-full start-2 end-2 mb-1 bg-white rounded-md shadow-lg border border-gray-200 p-1 z-50">
              <Link
                href={`/${locale}/settings`}
                onClick={() => setDropdownOpen(false)}
                className="w-full px-3 py-2 text-start text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2 rounded-md"
              >
                <User className="h-3.5 w-3.5" />
                {isAr ? "إعدادات الحساب" : "Account Settings"}
              </Link>
              <button
                onClick={handleLogout}
                className="w-full px-3 py-2 text-start text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 rounded-md"
              >
                <LogOut className="h-3.5 w-3.5" />
                {isAr ? "تسجيل الخروج" : "Log Out"}
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
