"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import {
  BookOpen,
  Search,
  Copy,
  FileText,
  Sparkles,
  Plus,
  ChevronDown,
  ChevronUp,
  Check,
  Globe,
  Clock,
  Hash,
  Filter,
  ArrowRight,
  RefreshCw,
} from "lucide-react";

type ClauseCategory =
  | "Termination"
  | "Confidentiality"
  | "Force Majeure"
  | "Indemnity"
  | "Limitation of Liability"
  | "IP"
  | "Non-Compete"
  | "Payment"
  | "Dispute Resolution"
  | "Governing Law";

interface Clause {
  id: string;
  title: string;
  category: ClauseCategory;
  language: "EN" | "AR" | "EN/AR";
  lastUsed: string;
  timesUsed: number;
  text: string;
  variations: string[];
}

const allCategories: ClauseCategory[] = [
  "Termination",
  "Confidentiality",
  "Force Majeure",
  "Indemnity",
  "Limitation of Liability",
  "IP",
  "Non-Compete",
  "Payment",
  "Dispute Resolution",
  "Governing Law",
];

const initialClauses: Clause[] = [
  {
    id: "cl-1",
    title: "Termination for Convenience",
    category: "Termination",
    language: "EN",
    lastUsed: "May 18, 2026",
    timesUsed: 34,
    text: "Either Party may terminate this Agreement at any time by providing the other Party with no less than thirty (30) days' prior written notice. Upon such termination, all obligations of the Parties shall cease, except those that by their nature survive termination, including but not limited to confidentiality, indemnification, and governing law provisions.",
    variations: [
      "Either Party may terminate this Agreement without cause upon sixty (60) calendar days' written notice delivered to the other Party's registered address. The terminating Party shall not be liable for any damages arising solely from the exercise of this right.",
      "This Agreement may be terminated by either Party upon fourteen (14) days' written notice to the other Party, provided that all outstanding fees and expenses incurred prior to the effective date of termination are settled in full within thirty (30) days thereof.",
      "A Party wishing to terminate this Agreement for convenience shall deliver written notice specifying the effective termination date, which shall be no earlier than ninety (90) days from the date of such notice. Pending matters shall be concluded or transferred in an orderly manner.",
    ],
  },
  {
    id: "cl-2",
    title: "Mutual Confidentiality",
    category: "Confidentiality",
    language: "EN/AR",
    lastUsed: "May 15, 2026",
    timesUsed: 52,
    text: "Each Party agrees to hold in strict confidence all Confidential Information received from the other Party. 'Confidential Information' means any non-public information, whether written, oral, electronic, or visual, disclosed by either Party, including but not limited to trade secrets, business plans, financial data, client lists, and proprietary technology. This obligation shall survive the termination or expiration of this Agreement for a period of five (5) years.",
    variations: [
      "The Receiving Party undertakes not to disclose, publish, or otherwise disseminate any Confidential Information of the Disclosing Party to any third party without the prior written consent of the Disclosing Party, except to its employees, agents, or advisors who have a need to know and are bound by obligations of confidentiality no less restrictive than those set forth herein.",
      "All Confidential Information disclosed under this Agreement shall remain the exclusive property of the Disclosing Party. The Receiving Party shall use the Confidential Information solely for the purposes contemplated by this Agreement and shall protect it using the same degree of care it uses for its own confidential information, but in no event less than reasonable care.",
      "Upon termination of this Agreement or upon written request of the Disclosing Party, the Receiving Party shall promptly return or destroy all copies of Confidential Information in its possession and certify in writing that it has done so within fifteen (15) business days.",
    ],
  },
  {
    id: "cl-3",
    title: "Force Majeure — UAE Standard",
    category: "Force Majeure",
    language: "EN",
    lastUsed: "May 10, 2026",
    timesUsed: 28,
    text: "Neither Party shall be liable for any delay or failure to perform its obligations under this Agreement if such delay or failure results from circumstances beyond the reasonable control of the affected Party, including but not limited to acts of God, natural disasters, epidemics, war, terrorism, riots, embargoes, acts of civil or military authorities, fire, floods, accidents, strikes, or shortages of transportation, facilities, fuel, energy, labor, or materials. The affected Party shall promptly notify the other Party in writing and use reasonable efforts to mitigate the impact of such event. If the force majeure event continues for more than ninety (90) consecutive days, either Party may terminate this Agreement upon written notice.",
    variations: [
      "In the event of Force Majeure, the affected Party's obligations under this Agreement shall be suspended for the duration of such event, provided that the affected Party gives notice within seven (7) days of becoming aware of the Force Majeure event and takes all reasonable steps to resume performance.",
      "For the purposes of this Agreement, 'Force Majeure' shall include any event or circumstance recognized as such under Article 273 of UAE Federal Law No. 5 of 1985 (Civil Transactions Law), as amended, that prevents, hinders, or delays a Party's performance of its obligations hereunder.",
      "The Parties agree that government-imposed lockdowns, quarantine orders, and restrictions on movement shall constitute Force Majeure events under this Agreement, provided such measures are imposed by the relevant UAE federal or emirate-level authorities and directly affect the performance of obligations hereunder.",
    ],
  },
  {
    id: "cl-4",
    title: "General Indemnification",
    category: "Indemnity",
    language: "EN",
    lastUsed: "May 12, 2026",
    timesUsed: 41,
    text: "Each Party (the 'Indemnifying Party') shall indemnify, defend, and hold harmless the other Party, its officers, directors, employees, agents, and affiliates (collectively, the 'Indemnified Parties') from and against any and all claims, damages, losses, liabilities, costs, and expenses (including reasonable attorneys' fees) arising out of or resulting from: (a) any breach of this Agreement by the Indemnifying Party; (b) the negligence or willful misconduct of the Indemnifying Party; or (c) any violation of applicable laws or regulations by the Indemnifying Party.",
    variations: [
      "The Indemnifying Party's obligation under this clause shall be contingent upon the Indemnified Party providing prompt written notice of any claim, cooperating fully in the defense thereof, and granting the Indemnifying Party sole control over the defense and settlement of such claim, provided that no settlement shall be made without the Indemnified Party's prior written consent if it imposes any obligation on the Indemnified Party.",
      "The Service Provider shall indemnify and hold harmless the Client against all losses, damages, and costs arising from the Service Provider's breach of any representation, warranty, or obligation under this Agreement, provided that the Client's total recovery under this indemnity shall not exceed the aggregate fees paid under this Agreement in the twelve (12) months preceding the claim.",
      "The indemnification obligations set forth in this clause shall survive the termination or expiration of this Agreement and shall continue in full force and effect for a period of three (3) years from the date of termination.",
    ],
  },
  {
    id: "cl-5",
    title: "Limitation of Liability — Aggregate Cap",
    category: "Limitation of Liability",
    language: "EN",
    lastUsed: "May 8, 2026",
    timesUsed: 37,
    text: "To the maximum extent permitted by applicable law, in no event shall either Party's aggregate liability under or in connection with this Agreement exceed the total fees paid or payable by the Client to the Service Provider under this Agreement during the twelve (12) month period immediately preceding the event giving rise to the claim. In no event shall either Party be liable for any indirect, incidental, special, consequential, or punitive damages, including but not limited to loss of profits, revenue, data, or business opportunities, regardless of the theory of liability.",
    variations: [
      "Neither Party shall be liable to the other for any loss of profit, loss of revenue, loss of anticipated savings, or any indirect or consequential loss or damage, howsoever arising, whether in contract, tort (including negligence), breach of statutory duty, or otherwise. This limitation shall not apply to liability arising from fraud, willful misconduct, or gross negligence.",
      "The total cumulative liability of the Service Provider under this Agreement shall not exceed a sum equal to two (2) times the annual fees paid under this Agreement, or AED 500,000, whichever is greater. This cap shall apply regardless of the form of action, whether in contract, tort, strict liability, or otherwise.",
      "Nothing in this Agreement shall limit or exclude either Party's liability for: (a) death or personal injury caused by negligence; (b) fraud or fraudulent misrepresentation; or (c) any liability which cannot be limited or excluded under applicable UAE law.",
    ],
  },
  {
    id: "cl-6",
    title: "Intellectual Property Ownership",
    category: "IP",
    language: "EN",
    lastUsed: "May 5, 2026",
    timesUsed: 19,
    text: "All intellectual property rights in and to any work product, deliverables, reports, analyses, and materials created by the Service Provider in the course of performing services under this Agreement ('Work Product') shall vest in and be the exclusive property of the Client upon creation. The Service Provider hereby assigns and agrees to assign to the Client all right, title, and interest in and to the Work Product, including all copyrights, patents, trade secrets, and other intellectual property rights therein.",
    variations: [
      "The Service Provider retains ownership of all pre-existing intellectual property, tools, methodologies, and know-how used in providing the services ('Service Provider IP'). The Client is hereby granted a non-exclusive, perpetual, royalty-free license to use the Service Provider IP solely to the extent embedded in the Work Product.",
      "Each Party shall retain all rights in its pre-existing intellectual property. Any jointly developed intellectual property shall be jointly owned, and each Party shall have the right to use such jointly owned intellectual property without accounting to the other Party, subject to the confidentiality obligations in this Agreement.",
      "The Service Provider shall not use the Client's trademarks, trade names, logos, or other proprietary designations without the Client's prior written consent. Any such authorized use shall be in accordance with the Client's brand guidelines and shall cease immediately upon termination of this Agreement.",
    ],
  },
  {
    id: "cl-7",
    title: "Non-Compete — UAE Compliant",
    category: "Non-Compete",
    language: "EN/AR",
    lastUsed: "April 28, 2026",
    timesUsed: 15,
    text: "During the term of this Agreement and for a period of twelve (12) months following its termination or expiration, the Receiving Party shall not, directly or indirectly, within the United Arab Emirates, engage in, own, manage, operate, control, or participate in any business that is in direct competition with the Disclosing Party's business, as described herein. This restriction is limited in scope to the specific business activities and geographic areas in which the Disclosing Party operates, in accordance with Article 909 of UAE Federal Law No. 5 of 1985 (Civil Transactions Law).",
    variations: [
      "The Employee agrees that for a period of six (6) months following the termination of employment, the Employee shall not solicit or attempt to solicit any client or customer of the Employer with whom the Employee had material contact during the last twelve (12) months of employment. This clause complies with Article 10 of UAE Federal Decree-Law No. 33 of 2021 (Labour Law).",
      "The non-compete obligation shall be limited to the Emirate of Dubai and the specific line of business conducted by the Company as of the date of termination. The Restricted Party acknowledges that these restrictions are reasonable and necessary for the protection of the Company's legitimate business interests.",
      "In the event that any court of competent jurisdiction determines that the scope, period, or geographic area of this non-compete clause exceeds what is enforceable under UAE law, the court may reduce such scope, period, or area to the maximum extent enforceable, and this clause shall be enforced as so modified.",
    ],
  },
  {
    id: "cl-8",
    title: "Payment Terms — Net 30",
    category: "Payment",
    language: "EN",
    lastUsed: "May 20, 2026",
    timesUsed: 63,
    text: "The Client shall pay all invoices issued by the Service Provider within thirty (30) days of the date of invoice ('Due Date'). All payments shall be made in United Arab Emirates Dirhams (AED) by wire transfer to the bank account designated by the Service Provider. Late payments shall accrue interest at the rate of 9% per annum (or the maximum rate permitted by UAE law, whichever is lower) from the Due Date until payment is received in full. The Service Provider reserves the right to suspend services if any invoice remains unpaid for more than fifteen (15) days beyond the Due Date.",
    variations: [
      "Payment shall be due upon receipt of invoice. The Client shall make payment within fourteen (14) calendar days of receiving the invoice. Invoices shall be issued monthly in arrears and shall detail the services provided, hours worked, and expenses incurred during the billing period.",
      "The Client shall pay a retainer fee of AED [amount] upon execution of this Agreement. The retainer shall be applied against the final invoice(s). Monthly invoices shall be issued on the first business day of each month for services rendered in the preceding month, payable within forty-five (45) days.",
      "All fees quoted are exclusive of Value Added Tax (VAT). VAT shall be charged at the applicable rate (currently 5%) in accordance with UAE Federal Decree-Law No. 8 of 2017 on Value Added Tax. The Service Provider shall issue tax invoices compliant with UAE VAT regulations.",
    ],
  },
  {
    id: "cl-9",
    title: "Dispute Resolution — Arbitration (DIAC)",
    category: "Dispute Resolution",
    language: "EN/AR",
    lastUsed: "May 14, 2026",
    timesUsed: 45,
    text: "Any dispute, controversy, or claim arising out of or in connection with this Agreement, including any question regarding its existence, validity, or termination, shall be referred to and finally resolved by arbitration administered by the Dubai International Arbitration Centre ('DIAC') in accordance with the DIAC Arbitration Rules in force at the time of filing. The arbitral tribunal shall consist of a sole arbitrator appointed in accordance with the DIAC Rules. The seat of arbitration shall be Dubai, United Arab Emirates. The language of arbitration shall be English. The arbitral award shall be final and binding on the Parties and may be enforced in any court of competent jurisdiction.",
    variations: [
      "The Parties agree to first attempt to resolve any dispute through good-faith negotiation for a period of thirty (30) days. If the dispute remains unresolved, it shall be submitted to mediation under the DIAC Mediation Rules. If mediation fails within sixty (60) days, the dispute shall proceed to binding arbitration under the DIAC Arbitration Rules.",
      "Any dispute arising under this Agreement shall be resolved by the competent courts of Dubai, United Arab Emirates, which shall have exclusive jurisdiction. The Parties irrevocably submit to the jurisdiction of the Dubai Courts and waive any objection to venue or forum non conveniens.",
      "For disputes involving amounts not exceeding AED 500,000, the Parties agree to submit the matter to the DIAC expedited arbitration procedure. The sole arbitrator shall render an award within ninety (90) days of the constitution of the tribunal. For disputes exceeding AED 500,000, the standard DIAC arbitration procedure shall apply with a three-member tribunal.",
    ],
  },
  {
    id: "cl-10",
    title: "Governing Law — UAE Federal",
    category: "Governing Law",
    language: "EN",
    lastUsed: "May 19, 2026",
    timesUsed: 58,
    text: "This Agreement shall be governed by and construed in accordance with the laws of the United Arab Emirates, including all applicable federal laws and the laws of the Emirate of Dubai, without regard to its conflict of laws principles. The Parties agree that the UAE Civil Transactions Law (Federal Law No. 5 of 1985, as amended) and the UAE Commercial Transactions Law (Federal Law No. 18 of 1993, as amended) shall apply to the interpretation and enforcement of this Agreement to the extent relevant.",
    variations: [
      "This Agreement shall be governed by and construed in accordance with the laws of the Dubai International Financial Centre (DIFC), including the DIFC Contract Law (DIFC Law No. 6 of 2004, as amended). The DIFC Courts shall have exclusive jurisdiction over any disputes arising under this Agreement.",
      "This Agreement shall be governed by and construed in accordance with the laws of the Abu Dhabi Global Market (ADGM), including the ADGM Application of English Law Regulations 2015. The ADGM Courts shall have non-exclusive jurisdiction to settle any dispute arising out of or in connection with this Agreement.",
      "The Parties agree that this Agreement shall be interpreted in accordance with Sharia principles to the extent applicable and not inconsistent with the express terms hereof. In the event of any conflict between the terms of this Agreement and mandatory provisions of UAE law, the mandatory provisions shall prevail.",
    ],
  },
  {
    id: "cl-11",
    title: "Termination for Cause",
    category: "Termination",
    language: "EN",
    lastUsed: "May 6, 2026",
    timesUsed: 29,
    text: "Either Party may terminate this Agreement immediately upon written notice if the other Party: (a) commits a material breach of any provision of this Agreement and fails to cure such breach within fifteen (15) business days after receiving written notice thereof; (b) becomes insolvent, files for bankruptcy, or has a receiver or administrator appointed over its assets; (c) ceases or threatens to cease to carry on business; or (d) is subject to a change of control that, in the non-affected Party's reasonable judgment, adversely affects its interests under this Agreement.",
    variations: [
      "The Client may terminate this Agreement with immediate effect if the Service Provider fails to meet the service levels specified in Schedule A for three (3) consecutive months, provided that the Client has notified the Service Provider in writing of each such failure.",
      "Upon termination for cause, the defaulting Party shall be liable for all damages suffered by the non-defaulting Party as a result of the breach, including direct damages, costs of transition to a replacement service provider, and reasonable attorneys' fees.",
      "In the event of termination for cause by the Client, the Service Provider shall refund any prepaid fees for services not yet rendered as of the effective date of termination, less any amounts owed by the Client for services already performed.",
    ],
  },
  {
    id: "cl-12",
    title: "Confidentiality — Third-Party Disclosure",
    category: "Confidentiality",
    language: "AR",
    lastUsed: "April 22, 2026",
    timesUsed: 12,
    text: "يتعهد الطرف المتلقي بعدم الإفصاح عن أي معلومات سرية لأي طرف ثالث دون الحصول على موافقة خطية مسبقة من الطرف المفصح، باستثناء ما يكون مطلوباً بموجب القانون أو أمر صادر عن محكمة مختصة أو جهة تنظيمية في دولة الإمارات العربية المتحدة. في حالة وجود التزام قانوني بالإفصاح، يجب على الطرف المتلقي إخطار الطرف المفصح فوراً وبذل جهود معقولة لتقليل نطاق الإفصاح.",
    variations: [
      "لا يجوز للطرف المتلقي الإفصاح عن المعلومات السرية إلا لموظفيه ومستشاريه الذين يحتاجون إلى معرفتها لأغراض هذه الاتفاقية، شريطة أن يكونوا ملزمين بالتزامات سرية مماثلة.",
      "يحق للطرف المفصح في أي وقت أن يطلب من الطرف المتلقي إعادة أو إتلاف جميع نسخ المعلومات السرية في حوزته وتقديم شهادة خطية تؤكد الامتثال لهذا الطلب.",
      "تستمر التزامات السرية المنصوص عليها في هذا البند لمدة سبع (7) سنوات من تاريخ الإفصاح، بصرف النظر عن انتهاء أو إنهاء هذه الاتفاقية.",
    ],
  },
  {
    id: "cl-13",
    title: "Indemnity — IP Infringement",
    category: "Indemnity",
    language: "EN",
    lastUsed: "April 30, 2026",
    timesUsed: 16,
    text: "The Service Provider shall indemnify, defend, and hold harmless the Client from and against any and all claims, suits, actions, or proceedings alleging that the Work Product or any deliverable provided under this Agreement infringes, misappropriates, or otherwise violates any intellectual property rights of any third party. The Service Provider shall, at its expense, either: (a) procure the right for the Client to continue using the Work Product; (b) modify or replace the infringing Work Product so that it becomes non-infringing; or (c) if neither (a) nor (b) is commercially practicable, refund the fees paid for the infringing Work Product.",
    variations: [
      "The Service Provider's indemnification obligation under this clause shall not apply to the extent that the alleged infringement results from: (i) modifications made by the Client without the Service Provider's prior written consent; (ii) the Client's combination of the Work Product with materials not provided or approved by the Service Provider; or (iii) the Client's use of the Work Product in a manner not contemplated by this Agreement.",
      "The Client shall promptly notify the Service Provider of any infringement claim, grant the Service Provider sole control of the defense and settlement, and provide reasonable cooperation. The Service Provider shall not settle any claim in a manner that imposes obligations on the Client without the Client's prior written consent.",
      "The indemnification obligations in this clause represent the Service Provider's sole and exclusive liability, and the Client's sole and exclusive remedy, with respect to any claims of intellectual property infringement relating to the Work Product.",
    ],
  },
  {
    id: "cl-14",
    title: "Non-Compete — Employee Covenant",
    category: "Non-Compete",
    language: "EN",
    lastUsed: "May 2, 2026",
    timesUsed: 22,
    text: "In accordance with Article 10 of UAE Federal Decree-Law No. 33 of 2021 (Labour Law) and its Executive Regulations, the Employee agrees that for a period not exceeding two (2) years following the termination of employment, the Employee shall not compete with the Employer or participate in any competing project within the geographic area and business scope specified herein. This non-compete obligation is limited to the specific work performed by the Employee and the clients and contacts to whom the Employee was introduced during the course of employment.",
    variations: [
      "The Employer acknowledges that the enforceability of this non-compete clause under UAE law requires that it be limited in time, geographic scope, and type of work to what is necessary to protect the Employer's legitimate interests. The Parties agree that the restrictions set forth herein are reasonable and proportionate.",
      "During the restricted period, the Employee shall not, directly or indirectly, solicit, entice, or encourage any employee, consultant, or contractor of the Employer to leave the Employer's service or to breach any agreement with the Employer.",
      "In consideration of the Employee's non-compete obligation, the Employer shall pay the Employee a monthly compensation of [amount] during the restricted period, payable on the first business day of each month. Failure by the Employer to make such payments shall render this non-compete clause void and unenforceable.",
    ],
  },
  {
    id: "cl-15",
    title: "Dispute Resolution — Escalation Ladder",
    category: "Dispute Resolution",
    language: "EN",
    lastUsed: "May 11, 2026",
    timesUsed: 18,
    text: "The Parties agree to resolve disputes through the following escalation procedure: (1) The designated representatives of each Party shall first attempt to resolve the dispute through direct negotiation within fourteen (14) days of written notice of the dispute. (2) If unresolved, the dispute shall be escalated to the senior management of each Party for negotiation within a further fourteen (14) days. (3) If still unresolved, the Parties shall submit the dispute to mediation under the Abu Dhabi Commercial Conciliation and Arbitration Centre (ADCCAC) Mediation Rules for a period not exceeding thirty (30) days. (4) If mediation fails, the dispute shall be finally resolved by arbitration under the ADCCAC Arbitration Rules.",
    variations: [
      "Prior to initiating any formal dispute resolution proceedings, the Parties shall engage in a structured negotiation process. Each Party shall appoint a senior executive with authority to settle the dispute, and such executives shall meet (in person or by video conference) within ten (10) business days of a written request to negotiate.",
      "The Parties agree that any mediation or arbitration proceedings shall be conducted in both English and Arabic, with all documents submitted in both languages. In the event of any discrepancy between the English and Arabic versions, the [English/Arabic] version shall prevail.",
      "Notwithstanding the dispute resolution procedure set forth above, either Party may seek urgent interim or injunctive relief from the competent courts of the UAE to prevent irreparable harm, without being required to first exhaust the negotiation and mediation steps.",
    ],
  },
];

const categoryColors: Record<ClauseCategory, string> = {
  Termination: "bg-red-100 text-red-700",
  Confidentiality: "bg-blue-100 text-blue-700",
  "Force Majeure": "bg-amber-100 text-amber-700",
  Indemnity: "bg-purple-100 text-purple-700",
  "Limitation of Liability": "bg-orange-100 text-orange-700",
  IP: "bg-cyan-100 text-cyan-700",
  "Non-Compete": "bg-pink-100 text-pink-700",
  Payment: "bg-emerald-100 text-emerald-700",
  "Dispute Resolution": "bg-indigo-100 text-indigo-700",
  "Governing Law": "bg-gray-200 text-gray-700",
};

export default function ClauseLibraryPage() {
  const [clauses, setClauses] = useState<Clause[]>(initialClauses);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [variationsId, setVariationsId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newClause, setNewClause] = useState({
    title: "",
    category: "" as string,
    language: "EN" as "EN" | "AR" | "EN/AR",
    text: "",
  });

  const filteredClauses = clauses.filter((clause) => {
    const matchesSearch =
      searchQuery === "" ||
      clause.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      clause.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
      clause.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      categoryFilter === "all" || clause.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const handleCopy = (clause: Clause) => {
    navigator.clipboard.writeText(clause.text);
    setCopiedId(clause.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleAddClause = () => {
    if (!newClause.title || !newClause.category || !newClause.text) return;
    const clause: Clause = {
      id: `cl-custom-${Date.now()}`,
      title: newClause.title,
      category: newClause.category as ClauseCategory,
      language: newClause.language,
      lastUsed: "Never",
      timesUsed: 0,
      text: newClause.text,
      variations: [],
    };
    setClauses([clause, ...clauses]);
    setNewClause({ title: "", category: "", language: "EN", text: "" });
    setAddDialogOpen(false);
  };

  const categoryCounts = allCategories.map((cat) => ({
    name: cat,
    count: clauses.filter((c) => c.category === cat).length,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Clause Library</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Searchable library of reusable legal clauses with AI variations
            </p>
          </div>
        </div>
        <Button
          onClick={() => setAddDialogOpen(true)}
          className="gap-2 bg-black hover:bg-gray-800 text-white"
        >
          <Plus className="w-4 h-4" />
          Add Custom Clause
        </Button>
      </div>

      <div className="grid grid-cols-5 gap-3">
        <Card className="border-black">
          <CardContent className="p-4">
            <p className="text-2xl font-bold">{clauses.length}</p>
            <p className="text-xs text-gray-500">Total Clauses</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-bold">{allCategories.length}</p>
            <p className="text-xs text-gray-500">Categories</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-bold">
              {clauses.filter((c) => c.language === "EN/AR").length}
            </p>
            <p className="text-xs text-gray-500">Bilingual</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-bold">
              {clauses.reduce((sum, c) => sum + c.timesUsed, 0)}
            </p>
            <p className="text-xs text-gray-500">Total Uses</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-bold">
              {clauses.filter((c) => c.variations.length > 0).length}
            </p>
            <p className="text-xs text-gray-500">With Variations</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search clauses by title, content, or category..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v ?? "all")}>
          <SelectTrigger className="w-56 h-10">
            <Filter className="w-4 h-4 text-gray-400" />
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {allCategories.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {cat}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {categoryFilter === "all" && searchQuery === "" && (
        <div className="flex flex-wrap gap-2">
          {categoryCounts.map((cat) => (
            <button
              key={cat.name}
              onClick={() => setCategoryFilter(cat.name)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors hover:opacity-80 ${categoryColors[cat.name as ClauseCategory]}`}
            >
              {cat.name}
              <span className="opacity-60">({cat.count})</span>
            </button>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {filteredClauses.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center">
              <BookOpen className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">
                No clauses match your search criteria
              </p>
            </CardContent>
          </Card>
        )}

        {filteredClauses.map((clause) => {
          const isExpanded = expandedId === clause.id;
          const showVariations = variationsId === clause.id;

          return (
            <Card
              key={clause.id}
              className={isExpanded ? "border-black" : ""}
            >
              <div
                className="flex items-center justify-between p-4 cursor-pointer"
                onClick={() =>
                  setExpandedId(isExpanded ? null : clause.id)
                }
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex-shrink-0">
                    <FileText className="w-5 h-5 text-gray-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-gray-900">
                        {clause.title}
                      </span>
                      <Badge
                        className={`text-[10px] ${categoryColors[clause.category]}`}
                      >
                        {clause.category}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] gap-1">
                        <Globe className="w-3 h-3" />
                        {clause.language}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {clause.lastUsed}
                      </span>
                      <span className="flex items-center gap-1">
                        <Hash className="w-3 h-3" />
                        Used {clause.timesUsed} times
                      </span>
                    </div>
                  </div>
                </div>
                {isExpanded ? (
                  <ChevronUp className="w-5 h-5 text-gray-400 flex-shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400 flex-shrink-0" />
                )}
              </div>

              {isExpanded && (
                <CardContent className="pt-0 pb-4 px-4 space-y-4">
                  <div className="border-t pt-4">
                    <p
                      className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap"
                      dir={clause.language === "AR" ? "rtl" : "ltr"}
                    >
                      {clause.text}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopy(clause);
                      }}
                    >
                      {copiedId === clause.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === clause.id ? "Copied!" : "Copy to Clipboard"}
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1.5" asChild>
                      <a href="/ai/doc-creator">
                        <ArrowRight className="w-3.5 h-3.5" />
                        Insert into Doc Creator
                      </a>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        setVariationsId(
                          showVariations ? null : clause.id
                        );
                      }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Generate Variation
                    </Button>
                  </div>

                  {showVariations && clause.variations.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 text-gray-400" />
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                          Alternative Wordings
                        </span>
                      </div>
                      {clause.variations.map((variation, idx) => (
                        <div
                          key={idx}
                          className="p-3 bg-gray-50 rounded border border-gray-200"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <Badge variant="outline" className="text-[10px]">
                              Variation {idx + 1}
                            </Badge>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-xs gap-1"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard.writeText(variation);
                              }}
                            >
                              <Copy className="w-3 h-3" />
                              Copy
                            </Button>
                          </div>
                          <p
                            className="text-sm text-gray-600 leading-relaxed"
                            dir={clause.language === "AR" ? "rtl" : "ltr"}
                          >
                            {variation}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Custom Clause</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                Clause Title
              </label>
              <Input
                placeholder="e.g. Custom Indemnification Clause"
                value={newClause.title}
                onChange={(e) =>
                  setNewClause({ ...newClause, title: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Category
                </label>
                <Select
                  value={newClause.category}
                  onValueChange={(val) =>
                    setNewClause({ ...newClause, category: val ?? "" })
                  }
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue placeholder="Select category..." />
                  </SelectTrigger>
                  <SelectContent>
                    {allCategories.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Language
                </label>
                <Select
                  value={newClause.language}
                  onValueChange={(val) =>
                    setNewClause({
                      ...newClause,
                      language: (val ?? "EN") as "EN" | "AR" | "EN/AR",
                    })
                  }
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue placeholder="Select language..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EN">English</SelectItem>
                    <SelectItem value="AR">Arabic</SelectItem>
                    <SelectItem value="EN/AR">Bilingual (EN/AR)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                Clause Text
              </label>
              <Textarea
                placeholder="Enter the full clause text..."
                value={newClause.text}
                onChange={(e) =>
                  setNewClause({ ...newClause, text: e.target.value })
                }
                rows={6}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAddDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddClause}
              disabled={
                !newClause.title || !newClause.category || !newClause.text
              }
              className="bg-black hover:bg-gray-800 text-white"
            >
              Add Clause
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
