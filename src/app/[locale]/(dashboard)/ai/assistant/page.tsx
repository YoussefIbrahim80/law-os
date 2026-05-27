"use client";

import { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Send,
  Paperclip,
  Bot,
  User,
  Sparkles,
  Scale,
  FileText,
  BookOpen,
  ClipboardList,
  RotateCcw,
} from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

const suggestedPrompts = [
  {
    icon: ClipboardList,
    label: "Summarize my active cases",
    prompt: "Summarize my active cases and highlight any upcoming deadlines.",
  },
  {
    icon: FileText,
    label: "Draft a legal memo",
    prompt: "Draft a legal memo regarding the breach of contract in case 2024/001.",
  },
  {
    icon: Scale,
    label: "Research UAE labor law",
    prompt: "Research UAE Federal Decree-Law No. 33 of 2021 regarding end-of-service gratuity calculations.",
  },
  {
    icon: BookOpen,
    label: "Prepare hearing notes",
    prompt: "Prepare hearing notes for case 2024/003 scheduled for next week.",
  },
];

const dummyResponses: Record<string, string> = {
  "Summarize my active cases and highlight any upcoming deadlines.": `Here's a summary of your **47 active cases**:

**High Priority (3 cases):**
• **Case 2024/001** — Property Dispute (Al Barsha) — Hearing on May 28, 2026 in Hall 3. Expert valuation report due May 25.
• **Case 2024/003** — Commercial Fraud Claim — Defendant's response deadline May 24. AED 2.4M at stake.
• **Case 2024/007** — Insurance Dispute — Appeal deadline May 30.

**Upcoming Deadlines This Week:**
1. May 23 — File witness statements for Case 2024/012
2. May 24 — Defendant response deadline for Case 2024/003
3. May 25 — Expert valuation report due for Case 2024/001
4. May 26 — Mediation session for Case 2024/015

**Financial Overview:**
• Total outstanding invoices: AED 1,245,000
• Cases with payment disputes: 4
• Average case duration: 6.2 months

Would you like me to drill into any specific case or prepare documents for the upcoming deadlines?`,

  "Draft a legal memo regarding the breach of contract in case 2024/001.": `**LEGAL MEMORANDUM**

**To:** Case File 2024/001
**From:** AI Legal Assistant
**Date:** May 22, 2026
**Re:** Breach of Contract — Al Barsha Property Dispute

---

**I. ISSUE**

Whether the respondent's failure to deliver vacant possession of the property by the contractually stipulated date of January 15, 2026, constitutes a material breach under UAE Federal Law No. 5 of 1985 (Civil Transactions Law).

**II. BRIEF ANSWER**

Yes. The respondent's delay of over four months constitutes a material breach under Articles 272 and 386 of the Civil Transactions Law, entitling our client to both specific performance and contractual damages of AED 850,000.

**III. FACTS**

On September 3, 2025, our client entered into a Sale and Purchase Agreement ("SPA") with the respondent for a residential property located in Al Barsha, Dubai, for a purchase price of AED 3,200,000. The SPA expressly required the respondent to deliver vacant possession by January 15, 2026. As of today, the respondent has failed to deliver the property.

**IV. ANALYSIS**

Under Article 272 of the Civil Transactions Law, a contract is the law of the contracting parties and cannot be revoked or amended except by mutual consent or by order of the court. Article 386 provides that where performance of a specific obligation is possible, the court may order the debtor to perform.

The Dubai Court of Cassation in Case No. 234/2023 held that a delay exceeding 90 days in delivering property constitutes a material breach warranting termination and full compensation.

**V. RECOMMENDATION**

File an urgent application for specific performance with a claim for contractual damages and delay penalties at a rate of AED 5,000 per day from January 16, 2026.

---

Shall I refine any section or prepare the court submission based on this memo?`,

  "Research UAE Federal Decree-Law No. 33 of 2021 regarding end-of-service gratuity calculations.": `**Research Summary: UAE Federal Decree-Law No. 33 of 2021**
*End-of-Service Gratuity — Key Provisions*

---

**1. Eligibility (Article 51)**

All employees who have completed one year or more of continuous service are entitled to end-of-service gratuity upon termination, regardless of whether termination is initiated by the employer or employee.

**2. Calculation Method (Article 51(1)-(2))**

| Service Period | Gratuity Rate |
|---|---|
| First 5 years | 21 calendar days' basic salary per year |
| Beyond 5 years | 30 calendar days' basic salary per year |

**Maximum cap:** Total gratuity shall not exceed the equivalent of **two years' total remuneration**.

**3. Key Changes from Previous Law:**
- Now applies to all employment patterns (full-time, part-time, temporary, flexible)
- Part-time employees receive pro-rata gratuity
- No distinction between limited and unlimited contracts
- Calculated on **basic salary only** (excludes allowances)

**4. Payment Timeline (Article 53)**
- Employer must pay all entitlements within **14 days** from termination

**5. Practical Application for Case 2024/002:**
If the employee worked 7 years 3 months with basic salary AED 15,000/month:
- First 5 years: 21 × 5 × (15,000/30) = AED 52,500
- Remaining 2.25 years: 30 × 2.25 × (15,000/30) = AED 33,750
- **Total gratuity: AED 86,250**

Need me to draft a gratuity calculation sheet or a demand letter?`,

  "Prepare hearing notes for case 2024/003 scheduled for next week.": `**HEARING PREPARATION NOTES**

**Case:** 2024/003 — Commercial Fraud Claim
**Court:** Dubai Court of First Instance
**Hall:** Hall 1
**Date:** May 28, 2026 — 11:00 AM
**Judge:** Hon. Judge Khalid Al Mansouri
**Our Client:** Gulf Trading LLC (Claimant)
**Opponent:** Falcon Enterprises LLC (Defendant)

---

**I. CASE STATUS**
- Claim amount: AED 2,400,000
- Stage: Evidence hearing (3rd session)
- Previous session: Court admitted documentary evidence, ordered expert appointment

**II. OBJECTIVES FOR THIS HEARING**
1. Submit the forensic accounting expert report (received May 15)
2. Request examination of defendant's bank statements
3. Respond to defendant's counterclaim filed on May 10

**III. KEY ARGUMENTS**
- The forged invoices (Exhibits C-7 through C-12) total AED 1,800,000
- Bank transfer records show funds diverted to personal accounts
- Defendant's former employee (witness: Samir Khalil) has provided a signed statement

**IV. ANTICIPATED OPPONENT ARGUMENTS**
- Invoices were for legitimate subcontractor services
- Payments were authorized under the management agreement
- Statute of limitations defense (unlikely to succeed)

**V. DOCUMENTS TO BRING**
☐ Expert report (3 certified copies)
☐ Bank statement subpoena request
☐ Witness statement — Samir Khalil (notarized)
☐ Response to counterclaim (filed copy + 2 extras)
☐ Original contract and amendments

**VI. LEGAL REFERENCES**
- Article 399, Federal Penal Code (fraud)
- Article 104, Commercial Transactions Law (fiduciary duty)
- Dubai Cassation No. 456/2023 (burden of proof in fraud claims)

---

Shall I draft the response to the counterclaim or prepare witness examination questions?`,
};

function getAIResponse(userMessage: string): string {
  for (const [key, value] of Object.entries(dummyResponses)) {
    if (userMessage.toLowerCase().includes(key.toLowerCase().slice(0, 30))) {
      return value;
    }
  }

  return `I've analyzed your request regarding: "${userMessage}"

Based on the current case files and UAE legal framework, here are my findings:

**Applicable Legal Framework:**
- UAE Federal Decree-Law No. 33 of 2021 (Labour Relations)
- UAE Federal Law No. 5 of 1985 (Civil Transactions)
- DIFC Law No. 6 of 2004 (as applicable)

**Key Considerations:**
1. The matter falls within the jurisdiction of the Dubai Courts based on the domicile of the parties
2. Limitation period under the applicable law is 3 years from the date of knowledge
3. Alternative dispute resolution should be considered per the contractual arbitration clause

**Recommended Next Steps:**
- Review all relevant contractual documentation
- Prepare a chronological timeline of events
- Identify and secure witness testimony
- Calculate potential damages and exposure

Would you like me to elaborate on any of these points or draft specific documentation?`;
}

export default function AIAssistantPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [model, setModel] = useState("gpt-4");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (text?: string) => {
    const content = text ?? inputValue.trim();
    if (!content) return;

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setIsTyping(true);

    setTimeout(() => {
      const aiMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: getAIResponse(content),
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, aiMsg]);
      setIsTyping(false);
    }, 1500);
  };

  const handleNewChat = () => {
    setMessages([]);
  };

  const hasMessages = messages.length > 0;

  return (
    <div className="flex flex-col h-[calc(100dvh-4rem)] -m-4 md:-m-6">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-2.5 border-b border-gray-100 bg-white shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-black rounded flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold">AI Legal Assistant</h1>
            <Badge className="bg-black text-white text-[9px] px-1.5 py-0 rounded font-medium">
              BETA
            </Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasMessages && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleNewChat}
              className="text-xs text-gray-500 gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              New
            </Button>
          )}
          <Select value={model} onValueChange={(v) => setModel(v ?? model)}>
            <SelectTrigger className="w-[130px] h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="gpt-4">GPT-4o</SelectItem>
              <SelectItem value="claude-3.5">Claude 3.5 Sonnet</SelectItem>
              <SelectItem value="gemini-pro">Gemini Pro</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto">
        {!hasMessages ? (
          <div className="flex flex-col items-center justify-center h-full px-4">
            <div className="max-w-xl w-full text-center space-y-8">
              <div className="space-y-2">
                <h2 className="text-3xl font-serif text-gray-900">
                  Hi, Ahmed
                </h2>
                <p className="text-gray-500">
                  How can I assist you with your legal work today?
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-md mx-auto">
                {suggestedPrompts.map((sp) => (
                  <button
                    key={sp.label}
                    onClick={() => handleSend(sp.prompt)}
                    className="flex items-center gap-2.5 p-3 border border-gray-200 bg-white hover:border-gray-400 transition-colors text-left group"
                  >
                    <div className="w-7 h-7 bg-gray-100 group-hover:bg-black group-hover:text-white flex items-center justify-center flex-shrink-0 transition-colors">
                      <sp.icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-medium text-gray-600 group-hover:text-black">
                      {sp.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto px-4 py-6 space-y-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`flex gap-2.5 max-w-[88%] ${msg.role === "user" ? "flex-row-reverse" : ""}`}
                >
                  <div
                    className={`w-6 h-6 rounded flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      msg.role === "user"
                        ? "bg-black text-white"
                        : "bg-gray-200 text-gray-700"
                    }`}
                  >
                    {msg.role === "user" ? (
                      <User className="w-3 h-3" />
                    ) : (
                      <Bot className="w-3 h-3" />
                    )}
                  </div>
                  <div
                    className={`px-3.5 py-2.5 text-[13px] leading-relaxed ${
                      msg.role === "user"
                        ? "bg-black text-white rounded rounded-tr-none"
                        : "bg-gray-50 text-gray-900 border border-gray-100 rounded rounded-tl-none"
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                    <div className="text-[10px] mt-2 opacity-50">
                      {msg.timestamp.toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex justify-start">
                <div className="flex gap-2.5">
                  <div className="w-6 h-6 rounded bg-gray-200 text-gray-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Bot className="w-3 h-3" />
                  </div>
                  <div className="bg-gray-50 border border-gray-100 rounded px-3.5 py-2.5">
                    <div className="flex gap-1">
                      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" />
                      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0.15s]" />
                      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0.3s]" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-gray-100 bg-white px-4 py-3 shrink-0">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-2 border border-gray-200 bg-gray-50 px-3 py-1.5 focus-within:border-gray-400 focus-within:bg-white transition-colors">
            <Button
              variant="ghost"
              size="icon"
              className="text-gray-400 hover:text-black flex-shrink-0 h-7 w-7"
            >
              <Paperclip className="w-4 h-4" />
            </Button>
            <input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask a legal question, draft a document, or research a law..."
              className="flex-1 bg-transparent border-0 outline-none text-sm placeholder:text-gray-400"
            />
            <Button
              onClick={() => handleSend()}
              disabled={!inputValue.trim() || isTyping}
              size="icon"
              className="bg-black hover:bg-gray-800 text-white h-7 w-7 flex-shrink-0 disabled:opacity-30"
            >
              <Send className="w-3.5 h-3.5" />
            </Button>
          </div>
          <p className="text-[10px] text-gray-400 text-center mt-1.5">
            AI responses are for reference only. Always verify with a qualified legal professional.
          </p>
        </div>
      </div>
    </div>
  );
}
