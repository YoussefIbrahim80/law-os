"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Scale,
  ArrowRight,
  Briefcase,
  Calendar,
  FileText,
  Shield,
  Users,
  Zap,
  Globe,
  CheckCircle,
  Menu,
  X,
  MessageSquare,
  ScanText,
  FileSearch,
  TrendingUp,
  BookOpen,
  Gavel,
  Clock,
  DollarSign,
  Mail,
  FileType,
  ChevronDown,
  Check,
  Minus,
  Lock,
  Server,
  Eye,
  Smartphone,
  Star,
  ExternalLink,
} from "lucide-react";

export function LandingPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { label: "Platform", href: "#platform" },
    { label: "AI Features", href: "#ai-features" },
    { label: "Security", href: "#security" },
    { label: "Pricing", href: "#pricing" },
  ];

  const aiFeatures = [
    {
      icon: MessageSquare,
      title: "AI Assistant",
      desc: "Conversational legal AI that understands context, drafts documents, and answers complex legal questions in Arabic and English.",
    },
    {
      icon: ScanText,
      title: "Document Analysis",
      desc: "Advanced OCR with entity extraction. Upload any legal document and instantly extract parties, dates, obligations, and key clauses.",
    },
    {
      icon: FileSearch,
      title: "Contract Review",
      desc: "Clause-by-clause analysis with risk scoring. Identify unfavorable terms, missing provisions, and compliance issues automatically.",
    },
    {
      icon: TrendingUp,
      title: "Case Prediction",
      desc: "Outcome forecasting powered by historical UAE court data. Understand probability of success before committing resources.",
    },
    {
      icon: BookOpen,
      title: "Legal Research",
      desc: "Semantic search across UAE judgments using vector embeddings. Find relevant precedents in seconds, not hours.",
    },
    {
      icon: Gavel,
      title: "Hearing Prep",
      desc: "Automated preparation packages with relevant case law, document summaries, timeline of events, and suggested arguments.",
    },
    {
      icon: Clock,
      title: "Voice-to-Text Notes",
      desc: "Record meetings and hearings, transcribe in Arabic or English, and automatically assign notes to the relevant case file.",
    },
    {
      icon: DollarSign,
      title: "Revenue Forecasting",
      desc: "AI-powered financial projections based on your pipeline, billing patterns, and historical collection rates.",
    },
    {
      icon: Shield,
      title: "Conflict Detection",
      desc: "Automatic scanning of your entire client and case database to identify potential conflicts of interest before engagement.",
    },
  ];

  const platformFeatures = [
    { icon: Briefcase, title: "Case Management", desc: "Full lifecycle tracking with Kanban pipeline, court rules database, statute of limitations tracker, and deadline management." },
    { icon: Calendar, title: "Hearings & Calendar", desc: "Court calendar with daily rolls, shared firm calendar, court rules deadlines, and hearing preparation tools." },
    { icon: Users, title: "People & CRM", desc: "Client intake, onboarding checklists, firm directory, contacts CRM, referral tracking, and relationship mapping." },
    { icon: FileText, title: "Documents & E-Sign", desc: "File explorer with folders, e-signatures, document comparison, mail merge, and template library." },
    { icon: DollarSign, title: "Finance & Billing", desc: "Trust accounting, payments portal, LEDES export, rate cards, pre-bill review, matter budgets, and expense tracking." },
    { icon: Clock, title: "Time & Attendance", desc: "Built-in timers, billable hours, leave management, and team attendance tracking." },
    { icon: Mail, title: "Communication", desc: "Email, team chat, client portal, feedback surveys, and notification center — all case-linked." },
    { icon: Shield, title: "Compliance & Security", desc: "Conflict checks, MFA/2FA, session management, audit logs, court filings tracker, and password policies." },
    { icon: Zap, title: "Automations", desc: "If-then rule builder: auto-create tasks, send reminders, update statuses, and generate documents on triggers." },
    { icon: Globe, title: "Client Experience", desc: "Self-service portal, payment links, feedback surveys, onboarding flows, and engagement letter workflows." },
    { icon: FileType, title: "Firm Operations", desc: "Custom field builder, knowledge base, org chart, referral analytics, and configurable workflows." },
    { icon: TrendingUp, title: "Analytics & Reports", desc: "Firm KPIs, matter profitability, lawyer leaderboards, collection rates, and receivables aging." },
  ];

  const comparisonRows = [
    { feature: "27 AI Features", ecase: true, traditional: false, generic: false },
    { feature: "Arabic + English (RTL)", ecase: true, traditional: false, generic: false },
    { feature: "UAE Court Rules Database", ecase: true, traditional: false, generic: false },
    { feature: "LEDES Electronic Billing", ecase: true, traditional: true, generic: false },
    { feature: "Trust Accounting (IOLTA)", ecase: true, traditional: true, generic: false },
    { feature: "Pre-Bill Review Workflow", ecase: true, traditional: true, generic: false },
    { feature: "Matter Budgeting & Profitability", ecase: true, traditional: false, generic: true },
    { feature: "Statute of Limitations Tracker", ecase: true, traditional: true, generic: false },
    { feature: "Client Payment Portal (Stripe)", ecase: true, traditional: false, generic: true },
    { feature: "Custom Field Builder", ecase: true, traditional: false, generic: true },
    { feature: "File Explorer (Folders)", ecase: true, traditional: true, generic: true },
    { feature: "Mail Merge / Bulk Docs", ecase: true, traditional: true, generic: false },
    { feature: "Referral Tracking & Fees", ecase: true, traditional: false, generic: false },
    { feature: "MFA & Session Security", ecase: true, traditional: false, generic: true },
  ];

  const testimonials = [
    {
      name: "Ahmed Al Mansouri",
      firm: "Al Mansouri & Partners",
      role: "Managing Partner",
      quote: "E-Case transformed how we manage our 200+ active cases. The AI features alone save our associates 15 hours per week on research and document review.",
      initials: "AM",
    },
    {
      name: "Sarah Khalil",
      firm: "Khalil Legal Consultancy",
      role: "Senior Partner",
      quote: "The hearing preparation AI is extraordinary. It surfaces relevant precedents we would have missed and structures arguments in a way that wins cases.",
      initials: "SK",
    },
    {
      name: "Omar Rashid",
      firm: "Rashid & Associates",
      role: "Founding Partner",
      quote: "We evaluated every legal tech solution on the market. E-Case is the only platform that truly understands UAE law and Arabic documentation.",
      initials: "OR",
    },
  ];

  const pricingTiers = [
    {
      name: "Starter",
      price: "Free",
      period: "",
      desc: "For solo practitioners getting started",
      popular: false,
      features: [
        "Up to 25 active cases",
        "Case pipeline & file explorer",
        "Shared calendar & hearings",
        "Document storage (5GB)",
        "Time tracking & expenses",
        "Conflict checks & court rules",
        "Contact CRM & directory",
        "1 user",
        "Email support",
      ],
    },
    {
      name: "Professional",
      price: "AED 299",
      period: "/user/mo",
      desc: "For growing firms that need everything",
      popular: true,
      features: [
        "Unlimited active cases",
        "All 27 AI features",
        "Trust accounting & payments portal",
        "LEDES billing & pre-bill review",
        "Rate cards & matter budgeting",
        "Court rules & limitations tracker",
        "E-Signatures & mail merge",
        "Client onboarding & referrals",
        "Custom field builder",
        "MFA & security controls",
        "Team chat & client portal",
        "50GB storage — Up to 25 users",
        "Priority support",
      ],
    },
    {
      name: "Enterprise",
      price: "Custom",
      period: "",
      desc: "For large firms with custom needs",
      popular: false,
      features: [
        "Everything in Professional",
        "Unlimited AI queries",
        "Advanced trust reconciliation",
        "Court fee calculator (all UAE)",
        "Custom workflow automations",
        "Firm-wide analytics & KPIs",
        "Org chart & advanced permissions",
        "Unlimited storage",
        "Dedicated account manager",
        "SSO & advanced security",
        "API access & integrations",
        "On-premise deployment option",
      ],
    },
  ];

  const faqs = [
    {
      q: "How does E-Case handle Arabic legal documents?",
      a: "E-Case is built from the ground up for bilingual (Arabic + English) legal practice. Our OCR engine handles Arabic text with 99%+ accuracy, and our AI models are fine-tuned on UAE legal terminology, court procedures, and local law. All interfaces support RTL layouts.",
    },
    {
      q: "Is my data secure and compliant?",
      a: "Absolutely. We use 256-bit AES encryption at rest and in transit, multi-tenant row-level security (RLS) through Supabase, and SOC 2 compliant infrastructure. Your data is stored in UAE-region servers and never shared across tenants.",
    },
    {
      q: "Can I migrate from my existing system?",
      a: "Yes. We provide free migration assistance for Professional and Enterprise plans. Our team will help you import cases, clients, documents, and historical data from any existing system including spreadsheets, legacy software, or other legal platforms.",
    },
    {
      q: "How accurate is the AI case prediction?",
      a: "Our case prediction model is trained on thousands of UAE court decisions and achieves 78% accuracy on outcome forecasting. It's designed as a decision-support tool to help lawyers assess risk, not replace legal judgment.",
    },
    {
      q: "Do you offer training and onboarding?",
      a: "Professional plans include 2 hours of onboarding training. Enterprise clients receive unlimited training sessions, a dedicated account manager, and custom workflow configuration. We also offer extensive documentation and video tutorials.",
    },
    {
      q: "Can I try before I buy?",
      a: "Yes! Our Starter plan is completely free with no credit card required. You can also request a personalized demo of Professional and Enterprise features by contacting our sales team.",
    },
    {
      q: "What integrations do you support?",
      a: "E-Case integrates with Microsoft 365, Google Workspace, major UAE court filing systems, accounting software, and offers a full REST API for custom integrations. Enterprise plans include webhook support and custom integration development.",
    },
    {
      q: "Is there a mobile app?",
      a: "E-Case is fully responsive and works beautifully on all devices. A dedicated native mobile app for iOS and Android is currently in development and will be available in Q3 2026 for Professional and Enterprise users.",
    },
  ];

  return (
    <div className="bg-white min-h-screen scroll-smooth">
      {/* ========== NAVIGATION ========== */}
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-sm"
            : "bg-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href={`/${locale}`} className="flex items-center gap-2.5">
            <Scale className="w-6 h-6 text-[#000000]" />
            <span className="text-2xl font-light font-serif tracking-tight">E-Case</span>
          </Link>

          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm text-gray-500 hover:text-[#000000] transition-colors duration-200"
              >
                {link.label}
              </a>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-3">
            <Link
              href={`/${locale}/login`}
              className="text-sm text-gray-600 hover:text-[#000000] px-4 py-2 transition-colors"
            >
              Log in
            </Link>
            <Link
              href={`/${locale}/register`}
              className="bg-[#000000] text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-[#1a1a1a] transition-colors"
            >
              Get Started
            </Link>
          </div>

          <button
            className="md:hidden p-2"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-gray-100 px-6 py-6 space-y-1 shadow-lg">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="block text-sm text-gray-700 py-3 hover:text-[#000000] transition-colors"
                onClick={() => setMobileMenuOpen(false)}
              >
                {link.label}
              </a>
            ))}
            <div className="pt-4 border-t border-gray-100 space-y-3 mt-4">
              <Link
                href={`/${locale}/login`}
                className="block text-sm text-gray-700 py-2"
              >
                Log in
              </Link>
              <Link
                href={`/${locale}/register`}
                className="block bg-[#000000] text-white px-4 py-3 rounded-lg text-sm font-medium text-center"
              >
                Get Started
              </Link>
            </div>
          </div>
        )}
      </nav>

      {/* ========== HERO ========== */}
      <section className="pt-36 md:pt-48 pb-20 md:pb-32 px-6">
        <div className="max-w-5xl mx-auto text-center">
          <div className="animate-fade-in-up" style={{ animationDelay: "0.1s", opacity: 0 }}>
            <p className="text-sm font-medium text-[#000000] mb-6 tracking-widest uppercase">
              AI-Powered Legal Platform
            </p>
          </div>

          <h1
            className="animate-fade-in-up text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-serif font-normal leading-[1.08] mb-8"
            style={{ animationDelay: "0.2s", opacity: 0 }}
          >
            The future of legal<br />
            practice management
          </h1>

          <p
            className="animate-fade-in-up text-lg md:text-xl text-gray-500 mb-12 max-w-2xl mx-auto leading-relaxed"
            style={{ animationDelay: "0.3s", opacity: 0 }}
          >
            87 modules. 27 AI features. One platform. E-Case transforms how law firms manage cases, automate billing, track trust funds, file court documents, and win outcomes. The most complete legal operating system built for the UAE.
          </p>

          <div
            className="animate-fade-in-up flex flex-col sm:flex-row items-center justify-center gap-4 mb-20"
            style={{ animationDelay: "0.4s", opacity: 0 }}
          >
            <Link
              href={`/${locale}/register`}
              className="w-full sm:w-auto bg-[#000000] text-white px-8 py-4 rounded-lg text-sm font-medium hover:bg-[#1a1a1a] transition-colors flex items-center justify-center gap-2"
            >
              Start Free Trial
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#platform"
              className="w-full sm:w-auto border border-gray-200 text-gray-700 px-8 py-4 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors flex items-center justify-center"
            >
              See the Platform
            </a>
          </div>

          {/* Mock Dashboard */}
          <div
            className="animate-fade-in-up max-w-4xl mx-auto"
            style={{ animationDelay: "0.6s", opacity: 0 }}
          >
            <div className="bg-gray-50 border border-gray-200 rounded-lg overflow-hidden shadow-2xl shadow-black/5">
              {/* Browser Chrome */}
              <div className="bg-gray-100 border-b border-gray-200 px-4 py-3 flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-gray-300" />
                  <div className="w-3 h-3 rounded-full bg-gray-300" />
                  <div className="w-3 h-3 rounded-full bg-gray-300" />
                </div>
                <div className="flex-1 ml-4">
                  <div className="bg-white rounded-md px-3 py-1.5 text-xs text-gray-400 max-w-md mx-auto text-center">
                    app.ecase.ai/dashboard
                  </div>
                </div>
              </div>
              {/* Dashboard Content */}
              <div className="p-6 md:p-8">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <div className="h-4 w-32 bg-gray-200 rounded mb-2" />
                    <div className="h-3 w-48 bg-gray-100 rounded" />
                  </div>
                  <div className="h-9 w-28 bg-[#000000] rounded-lg" />
                </div>
                {/* Stats Row */}
                <div className="grid grid-cols-4 gap-4 mb-6">
                  {[
                    { label: "Active Cases", value: "142" },
                    { label: "Hearings Today", value: "8" },
                    { label: "Pending Tasks", value: "37" },
                    { label: "This Month", value: "AED 48K" },
                  ].map((stat) => (
                    <div key={stat.label} className="bg-white border border-gray-100 rounded-md p-4">
                      <p className="text-xs text-gray-400 mb-1">{stat.label}</p>
                      <p className="text-lg font-semibold text-gray-900">{stat.value}</p>
                    </div>
                  ))}
                </div>
                {/* Table Preview */}
                <div className="bg-white border border-gray-100 rounded-md overflow-hidden">
                  <div className="grid grid-cols-5 gap-4 px-4 py-3 border-b border-gray-50 text-xs text-gray-400 font-medium">
                    <span>Case No.</span>
                    <span>Client</span>
                    <span>Type</span>
                    <span>Status</span>
                    <span>Next Hearing</span>
                  </div>
                  {[
                    { no: "C-2026-0847", client: "Al Rashid Group", type: "Commercial", status: "Active", date: "May 28" },
                    { no: "C-2026-0843", client: "Emirates Trading", type: "Labour", status: "Discovery", date: "Jun 2" },
                    { no: "C-2026-0839", client: "Noor Holdings", type: "Real Estate", status: "Active", date: "Jun 5" },
                  ].map((row) => (
                    <div key={row.no} className="grid grid-cols-5 gap-4 px-4 py-3 border-b border-gray-50 text-xs text-gray-600">
                      <span className="font-medium text-gray-900">{row.no}</span>
                      <span>{row.client}</span>
                      <span>{row.type}</span>
                      <span>
                        <span className="px-2 py-0.5 bg-green-50 text-green-700 rounded-full text-[10px] font-medium">
                          {row.status}
                        </span>
                      </span>
                      <span>{row.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========== LOGOS / TRUST ========== */}
      <section className="py-16 px-6 border-y border-gray-100">
        <div className="max-w-6xl mx-auto">
          <p className="text-center text-xs font-medium text-gray-400 uppercase tracking-[0.2em] mb-10">
            Trusted by leading firms across the UAE
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-6 opacity-40">
            {[
              "AL MANSOURI & PARTNERS",
              "KHALIL LEGAL",
              "RASHID & ASSOCIATES",
              "EMIRATI LAW GROUP",
              "GULF ADVOCATES",
              "NEXUS LEGAL",
              "AL FAHIM COUNSEL",
              "HORIZON LAW",
            ].map((name) => (
              <span
                key={name}
                className="text-sm font-semibold text-gray-700 tracking-wider whitespace-nowrap"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ========== AI FEATURES ========== */}
      <section id="ai-features" className="py-28 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-20">
            <p className="text-sm font-medium text-[#000000] mb-4 tracking-widest uppercase">
              Artificial Intelligence
            </p>
            <h2 className="text-3xl md:text-5xl font-serif font-normal mb-5 leading-tight">
              AI that works like your<br className="hidden md:block" /> best associate
            </h2>
            <p className="text-gray-500 max-w-xl mx-auto text-lg">
              27 AI modules trained on UAE legal data — from research to drafting to prediction — accelerating every part of your practice.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {aiFeatures.map((feature) => (
              <div
                key={feature.title}
                className="group relative bg-white border border-gray-100 hover:border-gray-200 rounded-lg p-8 transition-all duration-300 hover:shadow-lg hover:shadow-black/5"
              >
                <div className="absolute top-6 right-6">
                  <span className="px-2 py-1 bg-[#000000] text-white text-[10px] font-bold tracking-wider rounded-md uppercase">
                    Beta
                  </span>
                </div>
                <div className="w-12 h-12 rounded-md bg-gray-50 border border-gray-100 flex items-center justify-center mb-5 group-hover:bg-[#000000] group-hover:border-[#000000] transition-all duration-300">
                  <feature.icon className="w-6 h-6 text-gray-600 group-hover:text-white transition-colors duration-300" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">{feature.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== PLATFORM FEATURES ========== */}
      <section id="platform" className="py-28 px-6 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-20">
            <p className="text-sm font-medium text-[#000000] mb-4 tracking-widest uppercase">
              Complete Platform
            </p>
            <h2 className="text-3xl md:text-5xl font-serif font-normal mb-5 leading-tight">
              Everything your firm needs
            </h2>
            <p className="text-gray-500 max-w-xl mx-auto text-lg">
              From case filing to financial reporting — manage your entire practice in one elegant platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {platformFeatures.map((feature) => (
              <div
                key={feature.title}
                className="group bg-white border border-gray-100 rounded-lg p-7 hover:border-gray-200 transition-all duration-300 hover:shadow-md hover:shadow-black/5"
              >
                <div className="w-10 h-10 rounded-lg bg-gray-50 flex items-center justify-center mb-4 group-hover:bg-[#000000]/5 transition-colors duration-300">
                  <feature.icon className="w-5 h-5 text-gray-500 group-hover:text-[#000000] transition-colors duration-300" />
                </div>
                <h3 className="text-base font-semibold text-gray-900 mb-2">{feature.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== HOW IT WORKS ========== */}
      <section className="py-28 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-20">
            <p className="text-sm font-medium text-[#000000] mb-4 tracking-widest uppercase">
              Simple Process
            </p>
            <h2 className="text-3xl md:text-5xl font-serif font-normal mb-5">
              How it works
            </h2>
            <p className="text-gray-500 max-w-xl mx-auto text-lg">
              Get up and running in minutes, not months.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {/* Connecting Line */}
            <div className="hidden md:block absolute top-12 left-[calc(16.67%+24px)] right-[calc(16.67%+24px)] h-px bg-gray-200" />

            {[
              {
                step: "1",
                title: "Upload your cases",
                desc: "Import existing cases from spreadsheets or other systems. Add clients, documents, and hearing dates in bulk or one by one.",
              },
              {
                step: "2",
                title: "AI analyzes everything",
                desc: "Our AI processes your documents, extracts entities, identifies patterns, and builds a comprehensive knowledge graph of your practice.",
              },
              {
                step: "3",
                title: "Get actionable insights",
                desc: "Receive predictions, recommendations, and automated prep packages. Make better decisions faster with AI-powered intelligence.",
              },
            ].map((item) => (
              <div key={item.step} className="text-center relative">
                <div className="w-14 h-14 rounded-full bg-[#000000] text-white flex items-center justify-center mx-auto mb-6 text-lg font-serif relative z-10">
                  {item.step}
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">{item.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed max-w-xs mx-auto">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== BY THE NUMBERS ========== */}
      <section className="py-20 px-6 bg-[#000000] text-white">
        <div className="max-w-6xl mx-auto">
          <p className="text-center text-sm font-medium text-gray-400 mb-12 tracking-widest uppercase">
            The complete legal operating system
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12">
            {[
              { value: "87", label: "Total Modules" },
              { value: "27", label: "AI Features" },
              { value: "18", label: "Productivity Tools" },
              { value: "2", label: "Languages (EN/AR)" },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <p className="text-4xl md:text-5xl font-serif font-normal mb-2">{stat.value}</p>
                <p className="text-sm text-gray-400">{stat.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            <div className="border border-white/10 rounded-md p-6">
              <h4 className="font-semibold mb-2 text-white">Intake to Closing</h4>
              <p className="text-gray-400">Client intake, conflict checks, trust accounting, case pipeline, court filings, e-signatures, retainers, feedback — the full lifecycle.</p>
            </div>
            <div className="border border-white/10 rounded-md p-6">
              <h4 className="font-semibold mb-2 text-white">Automate Everything</h4>
              <p className="text-gray-400">Workflow automations, smart notifications, deadline predictions, AI-powered task assignment, and real-time team chat.</p>
            </div>
            <div className="border border-white/10 rounded-md p-6">
              <h4 className="font-semibold mb-2 text-white">UAE-First Design</h4>
              <p className="text-gray-400">Court fee calculator, POA generator, Arabic voice transcription, bilingual clause library, and UAE compliance checker.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ========== COMPARISON TABLE ========== */}
      <section className="py-28 px-6 bg-gray-50">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-sm font-medium text-[#000000] mb-4 tracking-widest uppercase">
              Comparison
            </p>
            <h2 className="text-3xl md:text-5xl font-serif font-normal mb-5">
              Why E-Case
            </h2>
            <p className="text-gray-500 max-w-xl mx-auto text-lg">
              See how E-Case compares to alternatives.
            </p>
          </div>

          <div className="bg-white border border-gray-100 rounded-lg overflow-hidden shadow-sm">
            {/* Header */}
            <div className="grid grid-cols-4 gap-4 px-6 py-5 border-b border-gray-100 bg-gray-50">
              <div className="text-sm font-medium text-gray-500">Feature</div>
              <div className="text-sm font-semibold text-[#000000] text-center">E-Case</div>
              <div className="text-sm font-medium text-gray-500 text-center">Traditional Systems</div>
              <div className="text-sm font-medium text-gray-500 text-center">Generic Tools</div>
            </div>
            {/* Rows */}
            {comparisonRows.map((row, i) => (
              <div
                key={row.feature}
                className={`grid grid-cols-4 gap-4 px-6 py-4 ${
                  i < comparisonRows.length - 1 ? "border-b border-gray-50" : ""
                }`}
              >
                <div className="text-sm text-gray-700 font-medium">{row.feature}</div>
                <div className="flex justify-center">
                  {row.ecase ? (
                    <Check className="w-5 h-5 text-[#000000]" />
                  ) : (
                    <Minus className="w-5 h-5 text-gray-300" />
                  )}
                </div>
                <div className="flex justify-center">
                  {row.traditional ? (
                    <Check className="w-5 h-5 text-gray-400" />
                  ) : (
                    <Minus className="w-5 h-5 text-gray-300" />
                  )}
                </div>
                <div className="flex justify-center">
                  {row.generic ? (
                    <Check className="w-5 h-5 text-gray-400" />
                  ) : (
                    <Minus className="w-5 h-5 text-gray-300" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== SECURITY ========== */}
      <section id="security" className="py-28 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-sm font-medium text-[#000000] mb-4 tracking-widest uppercase">
              Trust & Compliance
            </p>
            <h2 className="text-3xl md:text-5xl font-serif font-normal mb-5">
              Enterprise-grade security
            </h2>
            <p className="text-gray-500 max-w-xl mx-auto text-lg">
              Your data is protected with the highest standards of security and compliance.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            {/* Stats */}
            <div className="grid grid-cols-2 gap-6">
              {[
                { icon: Server, value: "99.9%", label: "Uptime SLA", desc: "Guaranteed availability" },
                { icon: Lock, value: "256-bit", label: "AES Encryption", desc: "At rest and in transit" },
                { icon: Shield, value: "SOC 2", label: "Certified", desc: "Type II compliance" },
                { icon: Eye, value: "RLS", label: "Multi-Tenant", desc: "Row-level security" },
              ].map((stat) => (
                <div key={stat.label} className="bg-gray-50 border border-gray-100 rounded-lg p-6 text-center">
                  <stat.icon className="w-6 h-6 text-[#000000] mx-auto mb-3" />
                  <p className="text-2xl font-serif text-[#000000] mb-1">{stat.value}</p>
                  <p className="text-sm font-medium text-gray-700">{stat.label}</p>
                  <p className="text-xs text-gray-400 mt-1">{stat.desc}</p>
                </div>
              ))}
            </div>

            {/* Feature List */}
            <div>
              <h3 className="text-xl font-semibold text-gray-900 mb-6">
                Built for legal-grade data protection
              </h3>
              <ul className="space-y-4">
                {[
                  "Multi-tenant data isolation with row-level security (RLS)",
                  "50+ granular permission controls and role-based access",
                  "Complete audit trail of all user actions and data changes",
                  "SOC 2 Type II compliant infrastructure and processes",
                  "End-to-end encryption for all data at rest and in transit",
                  "UAE-region data residency with geo-redundant backups",
                  "Two-factor authentication and SSO support",
                  "Regular penetration testing and security audits",
                  "GDPR and UAE data protection law compliance",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-gray-600">
                    <CheckCircle className="w-4 h-4 text-[#000000] shrink-0 mt-0.5" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ========== TESTIMONIALS ========== */}
      <section className="py-28 px-6 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-sm font-medium text-[#000000] mb-4 tracking-widest uppercase">
              Testimonials
            </p>
            <h2 className="text-3xl md:text-5xl font-serif font-normal mb-5">
              Trusted by top firms
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {testimonials.map((t) => (
              <div
                key={t.name}
                className="bg-white border border-gray-100 rounded-lg p-8 flex flex-col"
              >
                <div className="flex items-center gap-1 mb-5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-[#000000] text-[#000000]" />
                  ))}
                </div>
                <p className="text-sm text-gray-600 leading-relaxed mb-8 flex-1">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div className="flex items-center gap-3 pt-5 border-t border-gray-100">
                  <div className="w-10 h-10 rounded-full bg-[#000000] flex items-center justify-center text-white text-xs font-semibold">
                    {t.initials}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{t.name}</p>
                    <p className="text-xs text-gray-500">{t.role}, {t.firm}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== PRICING ========== */}
      <section id="pricing" className="py-28 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-sm font-medium text-[#000000] mb-4 tracking-widest uppercase">
              Pricing
            </p>
            <h2 className="text-3xl md:text-5xl font-serif font-normal mb-5">
              Simple, transparent pricing
            </h2>
            <p className="text-gray-500 max-w-xl mx-auto text-lg">
              Start free. Scale as you grow. No hidden fees.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
            {pricingTiers.map((tier) => (
              <div
                key={tier.name}
                className={`relative bg-white border rounded-lg p-8 ${
                  tier.popular
                    ? "border-[#000000] shadow-xl shadow-black/10 scale-[1.02]"
                    : "border-gray-100"
                }`}
              >
                {tier.popular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="px-4 py-1.5 bg-[#000000] text-white text-xs font-semibold rounded-full">
                      Most Popular
                    </span>
                  </div>
                )}
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">{tier.name}</h3>
                  <p className="text-sm text-gray-500 mb-4">{tier.desc}</p>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-serif text-[#000000]">{tier.price}</span>
                    {tier.period && (
                      <span className="text-sm text-gray-400">{tier.period}</span>
                    )}
                  </div>
                </div>
                <Link
                  href={`/${locale}/register`}
                  className={`block w-full text-center py-3 rounded-lg text-sm font-medium transition-colors mb-8 ${
                    tier.popular
                      ? "bg-[#000000] text-white hover:bg-[#1a1a1a]"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {tier.name === "Enterprise" ? "Contact Sales" : "Get Started"}
                </Link>
                <ul className="space-y-3">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-gray-600">
                      <Check className="w-4 h-4 text-[#000000] shrink-0 mt-0.5" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== FAQ ========== */}
      <section className="py-28 px-6 bg-gray-50">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-sm font-medium text-[#000000] mb-4 tracking-widest uppercase">
              FAQ
            </p>
            <h2 className="text-3xl md:text-5xl font-serif font-normal mb-5">
              Frequently asked questions
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <div
                key={i}
                className="bg-white border border-gray-100 rounded-md overflow-hidden"
              >
                <button
                  className="w-full flex items-center justify-between px-6 py-5 text-left"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  <span className="text-sm font-medium text-gray-900 pr-4">{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200 ${
                      openFaq === i ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openFaq === i && (
                  <div className="px-6 pb-5">
                    <p className="text-sm text-gray-500 leading-relaxed">{faq.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== FINAL CTA ========== */}
      <section className="py-28 px-6 bg-[#000000]">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl md:text-5xl font-serif font-normal text-white mb-5 leading-tight">
            Ready to transform<br />your practice?
          </h2>
          <p className="text-lg text-gray-400 mb-10 max-w-lg mx-auto">
            Join leading law firms using E-Case to streamline operations, win more cases, and deliver exceptional client service.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto">
            <input
              type="email"
              placeholder="Enter your work email"
              className="w-full sm:flex-1 bg-white/10 border border-white/20 text-white placeholder-gray-500 px-5 py-3.5 rounded-lg text-sm focus:outline-none focus:border-white/40 transition-colors"
            />
            <Link
              href={`/${locale}/register`}
              className="w-full sm:w-auto bg-white text-[#000000] px-6 py-3.5 rounded-lg text-sm font-medium hover:bg-gray-100 transition-colors whitespace-nowrap flex items-center justify-center gap-2"
            >
              Get Started
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <p className="text-xs text-gray-600 mt-4">
            Free to start. No credit card required.
          </p>
        </div>
      </section>

      {/* ========== FOOTER ========== */}
      <footer className="py-16 px-6 border-t border-gray-100">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-12">
            {/* Logo Column */}
            <div className="col-span-2 md:col-span-1">
              <Link href={`/${locale}`} className="flex items-center gap-2 mb-4">
                <Scale className="w-5 h-5 text-[#000000]" />
                <span className="text-xl font-light font-serif">E-Case</span>
              </Link>
              <p className="text-xs text-gray-500 leading-relaxed">
                AI-powered legal practice management for the modern law firm.
              </p>
            </div>

            {/* Product */}
            <div>
              <h4 className="text-xs font-semibold text-gray-900 uppercase tracking-wider mb-4">
                Product
              </h4>
              <ul className="space-y-3">
                {["Platform", "AI Features", "Security", "Pricing", "Integrations"].map((item) => (
                  <li key={item}>
                    <a href="#" className="text-sm text-gray-500 hover:text-[#000000] transition-colors">
                      {item}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Company */}
            <div>
              <h4 className="text-xs font-semibold text-gray-900 uppercase tracking-wider mb-4">
                Company
              </h4>
              <ul className="space-y-3">
                {["About", "Blog", "Careers", "Press", "Contact"].map((item) => (
                  <li key={item}>
                    <a href="#" className="text-sm text-gray-500 hover:text-[#000000] transition-colors">
                      {item}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Legal */}
            <div>
              <h4 className="text-xs font-semibold text-gray-900 uppercase tracking-wider mb-4">
                Legal
              </h4>
              <ul className="space-y-3">
                {["Privacy Policy", "Terms of Service", "Cookie Policy", "DPA", "SLA"].map((item) => (
                  <li key={item}>
                    <a href="#" className="text-sm text-gray-500 hover:text-[#000000] transition-colors">
                      {item}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Support */}
            <div>
              <h4 className="text-xs font-semibold text-gray-900 uppercase tracking-wider mb-4">
                Support
              </h4>
              <ul className="space-y-3">
                {["Help Center", "Documentation", "API Reference", "Status", "Community"].map((item) => (
                  <li key={item}>
                    <a href="#" className="text-sm text-gray-500 hover:text-[#000000] transition-colors">
                      {item}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-8 border-t border-gray-100 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-xs text-gray-400">
              &copy; {new Date().getFullYear()} E-Case. All rights reserved.
            </p>

            <div className="flex items-center gap-4">
              <Link
                href={pathname.replace(`/${locale}`, `/${locale === "ar" ? "en" : "ar"}`)}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#000000] transition-colors"
              >
                <Globe className="w-3.5 h-3.5" />
                {locale === "ar" ? "English" : "العربية"}
              </Link>
              <div className="flex items-center gap-3 ml-4">
                <a href="#" className="text-gray-400 hover:text-[#000000] transition-colors" aria-label="Twitter">
                  <ExternalLink className="w-4 h-4" />
                </a>
                <a href="#" className="text-gray-400 hover:text-[#000000] transition-colors" aria-label="LinkedIn">
                  <ExternalLink className="w-4 h-4" />
                </a>
                <a href="#" className="text-gray-400 hover:text-[#000000] transition-colors" aria-label="Website">
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
