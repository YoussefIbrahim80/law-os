# E-Case — AI-Powered Legal Practice Management Platform

The most complete legal operating system built for UAE law firms. 87 modules, 27 AI features, bilingual Arabic/English with full RTL, and a premium Harvey.ai-inspired design.

---

## Quick Start

```bash
cd ecase
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

**Demo Login:**
- Email: `admin@ecase.ae`
- Password: `demo1234`

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Fonts | Inter (body) + EB Garamond (serif) + IBM Plex Sans Arabic |
| i18n | next-intl (EN/AR with full RTL) |
| State | React useState + localStorage persistence |
| Database | Supabase (PostgreSQL) — schema ready |
| Icons | Lucide React |
| Design | Harvey.ai-inspired — black accent, minimal, white backgrounds |

---

## Total Routes: 87

All available in 2 locales (EN/AR with full RTL support).

---

## Complete Feature List

### Case Work (9 pages)

| # | Feature | Route | Description |
|---|---------|-------|-------------|
| 1 | Cases | `/cases` | Full CRUD with status, notes, client linking, search, CSV export. localStorage persistence. |
| 2 | Pipeline | `/pipeline` | Visual Kanban board: Lead → Active → Discovery → Trial → Closed. Drag-style UX. |
| 3 | Hearings | `/hearings` | Court calendar with scheduling, outcome recording, judge tracking, daily roll. |
| 4 | Shared Calendar | `/calendar` | Firm-wide calendar — court hearings, deadlines, meetings, client appointments. Color-coded. |
| 5 | Conflict Check | `/conflict-check` | Structured conflict of interest workflow. Scan parties, flag matches, waiver process. |
| 6 | Court Filings | `/filings` | Track submissions end-to-end — drafts, deadlines, acceptance/rejection, calendar view. |
| 7 | Tasks | `/tasks` | Task management with subtasks, comments, priority, time logging, team assignment. |
| 8 | Court Rules | `/court-rules` | UAE court procedural rules database (6 courts) with deadline calculator considering holidays. |
| 9 | Statute of Limitations | `/limitations` | Critical deadline tracker with countdown bars, urgency colors, UAE law references. |

### People (8 pages)

| # | Feature | Route | Description |
|---|---------|-------|-------------|
| 10 | Clients | `/clients` | Client directory with CRUD, notes, related cases, search, CSV export. |
| 11 | Client Intake | `/intake` | Lead pipeline from inquiry to engagement with conflict checks and source tracking. |
| 12 | Client Onboarding | `/onboarding` | **Real (§5).** Persisted onboarding checklists per client: tickable steps with assignee/due/notes, progress and status derived from the steps, computed KPIs, and firm-editable bilingual templates at `/onboarding/templates` on top of a built-in standard checklist. |
| 13 | Contacts CRM | `/contacts` | Firm-wide contact database — link to cases, track relationships, merge duplicates. |
| 14 | Opponents | `/opponents` | Opposing party registry with lawyer details, case linking, contact info. |
| 15 | Experts | `/experts` | Expert witness directory with specializations, hourly rates, case assignments. |
| 16 | Firm Directory | `/directory` | Team directory — roles, practice areas, availability, grid/list views, org chart. |
| 17 | Referral Tracking | `/referrals` | Track referral partners, fees owed, client sources, revenue attribution. |

### Documents (5 pages)

| # | Feature | Route | Description |
|---|---------|-------|-------------|
| 18 | Documents (File Explorer) | `/documents` | Full file explorer UI with folders, subfolders, grid/list views, search, file operations. |
| 19 | E-Signatures | `/e-signatures` | Send documents for digital signature — track status, reminders, download signed copies. |
| 20 | Templates | `/templates` | Document template library with variable substitution — contracts, court filings, letters. |
| 21 | Document Comparison | `/doc-compare` | Side-by-side diff — additions (green), deletions (red), modifications (yellow). |
| 22 | Mail Merge | `/mail-merge` | Bulk document generator — same template for multiple recipients. 4-step wizard. |

### Finance (11 pages)

| # | Feature | Route | Description |
|---|---------|-------|-------------|
| 23 | Financials | `/financials` | Invoicing, payment recording, financial reporting in AED. |
| 24 | Trust Accounting | `/trust-accounting` | IOLTA/escrow — deposits, disbursements, three-way reconciliation, compliance. |
| 25 | Client Payments | `/payments` | Stripe-style payment portal — invoices, checkout, payment recording, reminders. |
| 26 | Expenses | `/expenses` | Track case-related expenses by category with reimbursement workflow. |
| 27 | Time Tracking | `/time-tracking` | Built-in timer — start/stop, manual entry, case assignment, CSV export. |
| 28 | Retainers | `/retainers` | Engagement letter lifecycle — generate, send, track, renewal alerts, payment history. |
| 29 | Rate Cards | `/rate-cards` | Hourly rates per lawyer, client fee agreements (hourly/fixed/contingency/capped). |
| 30 | Pre-Bill Review | `/pre-bills` | Draft invoice approval workflow — comments, approve/reject, write-off tracking. |
| 31 | LEDES Export | `/ledes` | Generate LEDES 1998B/2000/XML for corporate clients. UTBMS codes. Validation. |
| 32 | Matter Budget | `/matter-budget` | Actual vs. budgeted costs per case with profitability analysis and phase breakdown. |
| 33 | Firm Analytics | `/analytics` | KPI dashboard — realization, utilization, collection, WIP, receivables aging, leaderboards. |

### Communication (5 pages)

| # | Feature | Route | Description |
|---|---------|-------|-------------|
| 34 | Email | `/email` | Integrated inbox with case-linked correspondence and thread management. |
| 35 | Team Chat | `/chat` | Real-time messaging with case-linked channels, @mentions, file sharing. |
| 36 | Client Portal | `/client-portal` | Self-service portal — case status, documents, messages, payments, requests. |
| 37 | Client Feedback | `/feedback` | Satisfaction surveys — NPS scores, post-case feedback, analytics, follow-up. |
| 38 | Notifications | `/notifications` | Configurable alert rules — deadlines, overdue items, assignments. |

### Firm Admin (8 pages)

| # | Feature | Route | Description |
|---|---------|-------|-------------|
| 39 | Leave & Attendance | `/leave` | Staff leave requests/approvals, balance tracking, team attendance, UAE holidays. |
| 40 | Knowledge Base | `/knowledge` | Internal wiki for firm procedures, court rules, checklists, training materials. |
| 41 | Automations | `/automations` | If-then rule builder — auto-create tasks, send reminders on triggers. |
| 42 | Activity Log | `/activity` | Complete audit trail — who did what, when — exportable for compliance. |
| 43 | Buildings | `/buildings` | Real estate management — buildings, units, tenants, case linking. |
| 44 | Reports | `/reports` | Analytics — case statistics, financial summaries, performance metrics. |
| 45 | Custom Fields | `/custom-fields` | Add custom fields to any entity — dropdowns, dates, currencies, checkboxes. |
| 46 | Security & MFA | `/security` | 2FA setup, session management, password policies, login audit, IP whitelist. |

### AI Features (27 pages) — All with BETA badge

| # | Feature | Route | Category |
|---|---------|-------|----------|
| 47 | AI Assistant | `/ai/assistant` | Research & Analysis |
| 48 | Legal Research | `/ai/legal-research` | Research & Analysis |
| 49 | Judgment Search | `/ai/judgment-search` | Research & Analysis |
| 50 | Case Prediction | `/ai/case-prediction` | Research & Analysis |
| 51 | Case Classification | `/ai/case-classification` | Research & Analysis |
| 52 | Case Summaries | `/ai/case-summaries` | Research & Analysis |
| 53 | Case Timeline | `/ai/case-timeline` | Research & Analysis |
| 54 | Document Analysis | `/ai/document-analysis` | Documents & Drafting |
| 55 | Contract Review | `/ai/contract-review` | Documents & Drafting |
| 56 | Doc Creator | `/ai/doc-creator` | Documents & Drafting |
| 57 | Tabular Review | `/ai/tabular-review` | Documents & Drafting |
| 58 | Clause Library | `/ai/clause-library` | Documents & Drafting |
| 59 | Hearing Prep | `/ai/hearing-prep` | Case Management |
| 60 | Conflict Detection (AI) | `/ai/conflict-detection` | Case Management |
| 61 | Deadline Predictor | `/ai/deadline-predictor` | Case Management |
| 62 | Smart Assignment | `/ai/smart-assignment` | Case Management |
| 63 | Smart Calendar | `/ai/smart-calendar` | Case Management |
| 64 | Email-to-Case | `/ai/email-to-case` | Case Management |
| 65 | Client Chatbot | `/ai/client-chatbot` | Client & Communication |
| 66 | Client Risk Scoring | `/ai/client-risk` | Client & Communication |
| 67 | Meeting Notes | `/ai/meeting-notes` | Client & Communication |
| 68 | Voice Notes | `/ai/voice-notes` | Client & Communication |
| 69 | Billing Estimator | `/ai/billing-estimator` | Finance & Analytics |
| 70 | Revenue Forecast | `/ai/revenue-forecast` | Finance & Analytics |
| 71 | Lawyer Performance | `/ai/lawyer-performance` | Finance & Analytics |
| 72 | Anomaly Detection | `/ai/anomaly-detection` | Finance & Analytics |
| 73 | Compliance | `/ai/compliance` | Finance & Analytics |

### Tools (5 pages)

| # | Feature | Route | Description |
|---|---------|-------|-------------|
| 74 | Court Fee Calculator | `/tools/court-fees` | Calculate UAE filing fees — Dubai, Abu Dhabi, DIFC, Sharjah with real formulas. |
| 75 | Budget Planner | `/tools/budget-planner` | Plan litigation budgets by phase with spend tracking. |
| 76 | Witness Manager | `/tools/witness-manager` | Track witnesses — statements, availability, cross-examination questions. |
| 77 | Opposing Counsel | `/tools/opposing-counsel` | Track opposing lawyers — W/L record, strategies, counter-approaches. |
| 78 | POA Generator | `/tools/poa-generator` | Generate bilingual Powers of Attorney (EN/AR) with UAE legal formatting. |

### Other (9 pages)

| # | Feature | Route | Description |
|---|---------|-------|-------------|
| 79 | Dashboard | `/dashboard` | Aggregated overview — active cases, tasks, hearings, revenue, AI insights. |
| 80 | Settings | `/settings` | Firm config — users, roles, permissions matrix, notification preferences. |
| 81 | Landing Page | `/` | 13-section marketing page with pricing, testimonials, FAQ, comparison table. |
| 82 | Login | `/login` | Authentication with dummy data login. |
| 83 | Register | `/register` | Registration form. |
| 84 | Forgot Password | `/forgot-password` | Password reset flow. |
| 85-87 | Additional routes | Various | Portal, reports overlap, etc. |

---

## Design System

| Element | Value |
|---------|-------|
| Primary Accent | Black `#000000` |
| Background | White `#FFFFFF` |
| Secondary BG | `#F9FAFB` (gray-50) |
| Border Radius | `0.375rem` (6px) global max |
| Body Font (EN) | Inter |
| Body Font (AR) | IBM Plex Sans Arabic |
| Heading Font | EB Garamond (serif) |
| Dark Mode | Supported (toggle in header) |
| RTL | Full support via Tailwind logical properties |
| Sidebar | Collapsible grouped navigation (w-64) |
| Scrollbar | Native overlay style with thin sidebar variant |
| Inspiration | Harvey.ai — minimal, professional, sharp edges |

---

## Sidebar Structure

The sidebar organizes 87 features into collapsible groups:

```
📌 Dashboard (always visible)
📁 Case Work (9) — Cases, Pipeline, Hearings, Calendar, Conflict Check, Filings, Tasks, Court Rules, Limitations
📁 People (8) — Clients, Intake, Onboarding, Contacts, Opponents, Experts, Directory, Referrals
📁 Documents (5) — File Explorer, E-Signatures, Templates, Doc Compare, Mail Merge
📁 Finance (11) — Financials, Trust, Payments, Expenses, Time, Retainers, Rates, Pre-Bills, LEDES, Budget, Analytics
📁 Communication (5) — Email, Chat, Portal, Feedback, Notifications
📁 Firm Admin (8) — Leave, Knowledge, Automations, Activity, Buildings, Reports, Custom Fields, Security
📁 AI Features (27) — 5 sub-groups: Research, Documents, Case Mgmt, Client, Finance
📁 Tools (5) — Court Fees, Budget Planner, Witnesses, Opposing Counsel, POA
⚙️ Settings (always visible)
```

---

## Key Capabilities

### Currently Working (No Backend Required)
- All navigation and page rendering (87 pages)
- CRUD operations on Cases, Clients, Hearings, Tasks, Documents, Financials, Expenses
- localStorage persistence (survives page refresh)
- CSV export (Cases, Clients, Financials, Time Tracking)
- Court Fee Calculator (real UAE formulas)
- Statute of Limitations calculator with weekend/holiday logic
- File explorer with folders and subfolders
- Custom field builder
- Pre-bill review workflow
- Referral tracking with source analytics
- Mail merge wizard
- MFA/security settings UI
- Full Arabic/English switching with RTL
- Mobile responsive
- Dark mode toggle
- Landing page (13 sections)

### Requires Backend Connection (Supabase + APIs)
- Real authentication (currently dummy)
- Database persistence (currently localStorage)
- File uploads to Supabase Storage
- OpenAI integration for 27 AI features
- Email sending (Resend/SMTP)
- Real-time notifications (Supabase Realtime)
- Stripe payment processing
- Voice transcription (Whisper API)
- Vector embeddings for Legal Research

---

## What's Needed to Go Live

| Priority | Task | Effort |
|----------|------|--------|
| Critical | Run Supabase migrations | 1 day |
| Critical | Replace localStorage with Supabase queries | 3-5 days |
| Critical | Implement Supabase Auth | 1-2 days |
| Critical | Row-Level Security (tenant isolation) | 1 day |
| High | Connect OpenAI to AI features | 3-4 days |
| High | File uploads to Supabase Storage | 1 day |
| High | Deploy to Vercel + custom domain | 0.5 day |
| Medium | Email integration (Resend) | 1-2 days |
| Medium | Stripe payment processing | 2 days |
| Medium | Vector embeddings for Legal Research | 3-5 days |
| Low | Native mobile app | 2-4 weeks |
| Low | WhatsApp Business integration | 2 days |

---

## Environment Variables

See `.env.example` for the full list with notes. Summary:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SECRET_KEY=your_secret_key        # server-only; required for §8 Storage (upload/download) + workers
# SUPABASE_SERVICE_ROLE_KEY=...            # legacy fallback for the above

# OpenAI (all AI features)
OPENAI_API_KEY=your_openai_key
# OPENAI_DPA_ACK=1                          # attest OpenAI DPA + Zero-Data-Retention are in place (surfaced in /api/health)

# Durable embedding workers (schedule /api/ai/embed-contracts + /embed-corpus)
# EMBED_CORPUS_SECRET also gates the detailed GET /api/health body (send as the x-health-secret header)
EMBED_CORPUS_SECRET=your_random_secret

# Optional: per-tenant daily token spend cap (default 2000000; 0 disables)
# AI_TENANT_DAILY_TOKEN_CAP=2000000
# Optional: error-level structured logs POST here (Sentry webhook / log drain) — codes + ids only, no PII
# ERROR_WEBHOOK_URL=https://your-collector/hook
```

Verify config + DB reachability after deploy with `GET /api/health` (pass `x-health-secret` for the detailed
body incl. `migrationsComplete`).

---

## Project Structure

```
ecase/
├── src/
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (auth)/              # Login, Register, Forgot Password
│   │   │   ├── (dashboard)/         # All 87 authenticated pages
│   │   │   │   ├── ai/             # 27 AI feature pages
│   │   │   │   ├── tools/          # 5 productivity tools
│   │   │   │   ├── cases/          # Case management + new/[id]
│   │   │   │   ├── trust-accounting/
│   │   │   │   ├── court-rules/
│   │   │   │   ├── limitations/
│   │   │   │   ├── payments/
│   │   │   │   ├── ledes/
│   │   │   │   ├── pre-bills/
│   │   │   │   ├── rate-cards/
│   │   │   │   ├── matter-budget/
│   │   │   │   ├── custom-fields/
│   │   │   │   ├── security/
│   │   │   │   ├── directory/
│   │   │   │   ├── onboarding/
│   │   │   │   ├── referrals/
│   │   │   │   ├── mail-merge/
│   │   │   │   └── ... (all other modules)
│   │   │   └── (portal)/
│   │   └── globals.css
│   ├── components/
│   │   ├── landing/                  # Landing page (13 sections)
│   │   ├── layout/                   # Sidebar (grouped), Header
│   │   ├── shared/                   # DataTable, etc.
│   │   └── ui/                       # shadcn/ui components
│   ├── i18n/
│   │   └── messages/                 # en.json, ar.json
│   └── lib/
│       ├── local-storage.ts
│       ├── supabase.ts
│       └── utils.ts
├── supabase/
│   ├── migrations/
│   │   └── 00001_initial_schema.sql  # Full DB schema (536 lines)
│   └── seed.sql
├── .env.local
└── package.json
```

---

## Key Libraries

| Package | Purpose |
|---------|---------|
| `next` | React framework with App Router |
| `next-intl` | Internationalization (EN/AR) |
| `@supabase/supabase-js` | Database client |
| `lucide-react` | Icons (120+ used) |
| `tailwindcss` | Utility-first CSS |
| `class-variance-authority` | Component variant system |
| `clsx` + `tailwind-merge` | Conditional class merging |
| `date-fns` | Date formatting |

---

## Competitive Advantage

| Feature | E-Case | Traditional Legal | Generic SaaS |
|---------|--------|-------------------|--------------|
| 27 AI features | ✅ | ❌ | ❌ |
| Arabic + English RTL | ✅ | ❌ | ❌ |
| UAE Court Rules DB | ✅ | ❌ | ❌ |
| Trust Accounting (IOLTA) | ✅ | ✅ | ❌ |
| LEDES Billing | ✅ | ✅ | ❌ |
| Pre-Bill Review Workflow | ✅ | ✅ | ❌ |
| Statute of Limitations | ✅ | ✅ | ❌ |
| Client Payment Portal | ✅ | ❌ | ✅ |
| Custom Field Builder | ✅ | ❌ | ✅ |
| File Explorer (Folders) | ✅ | ✅ | ✅ |
| Mail Merge | ✅ | ✅ | ❌ |
| Referral Tracking | ✅ | ❌ | ❌ |
| MFA & Session Security | ✅ | ❌ | ✅ |
| Matter Budgeting | ✅ | ❌ | ✅ |
