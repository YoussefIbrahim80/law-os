"use client";

import { useState } from "react";
import {
  Search,
  Scale,
  Calendar,
  Clock,
  BookOpen,
  AlertTriangle,
  CheckCircle,
  Plus,
  History,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface CourtRule {
  id: string;
  text_en: string;
  text_ar: string;
  category: "filing" | "procedural" | "service";
  source: string;
  deadlineDays: number | null;
}

interface DeadlineCalc {
  rule: string;
  eventDate: string;
  deadline: string;
  daysRemaining: number;
}

const courtRulesData: Record<string, CourtRule[]> = {
  dubai: [
    { id: "d1", text_en: "Appeal must be filed within 30 days of judgment date", text_ar: "يجب تقديم الاستئناف خلال 30 يومًا من تاريخ الحكم", category: "filing", source: "Civil Procedures Law No. 11/1992, Art. 159", deadlineDays: 30 },
    { id: "d2", text_en: "Statement of Defense must be submitted within 30 days of service", text_ar: "يجب تقديم مذكرة الدفاع خلال 30 يومًا من الإعلان", category: "filing", source: "Civil Procedures Law No. 11/1992, Art. 47", deadlineDays: 30 },
    { id: "d3", text_en: "Counter-claim must be filed within 15 days of defense submission", text_ar: "يجب تقديم الدعوى المقابلة خلال 15 يومًا من تقديم الدفاع", category: "filing", source: "Civil Procedures Law No. 11/1992, Art. 98", deadlineDays: 15 },
    { id: "d4", text_en: "Expert report challenge within 5 working days of receipt", text_ar: "الطعن في تقرير الخبير خلال 5 أيام عمل من الاستلام", category: "filing", source: "Evidence Law No. 35/2022, Art. 87", deadlineDays: 5 },
    { id: "d5", text_en: "Cassation appeal within 60 days of appellate judgment", text_ar: "الطعن بالنقض خلال 60 يومًا من حكم الاستئناف", category: "filing", source: "Civil Procedures Law No. 11/1992, Art. 173", deadlineDays: 60 },
    { id: "d6", text_en: "Request for re-trial within 30 days of discovering fraud", text_ar: "طلب إعادة المحاكمة خلال 30 يومًا من اكتشاف الغش", category: "filing", source: "Civil Procedures Law No. 11/1992, Art. 169", deadlineDays: 30 },
    { id: "d7", text_en: "Grievance against execution must be filed within 7 days", text_ar: "التظلم من التنفيذ خلال 7 أيام", category: "filing", source: "Execution Law No. 57/2018, Art. 11", deadlineDays: 7 },
    { id: "d8", text_en: "Urgent application for injunction within 48 hours of event", text_ar: "طلب الأمر المستعجل خلال 48 ساعة من الحدث", category: "filing", source: "Civil Procedures Law No. 11/1992, Art. 20", deadlineDays: 2 },
    { id: "d9", text_en: "All documents must be notarized by a UAE Notary Public", text_ar: "يجب توثيق جميع المستندات من كاتب العدل", category: "procedural", source: "Notary Public Law No. 4/2013, Art. 5", deadlineDays: null },
    { id: "d10", text_en: "Arabic translation required for all foreign language documents", text_ar: "يشترط الترجمة العربية لجميع المستندات الأجنبية", category: "procedural", source: "Civil Procedures Law No. 11/1992, Art. 6", deadlineDays: null },
    { id: "d11", text_en: "Power of Attorney must be attested by the Ministry of Justice", text_ar: "يجب تصديق التوكيل من وزارة العدل", category: "procedural", source: "Civil Transactions Law No. 5/1985, Art. 924", deadlineDays: null },
    { id: "d12", text_en: "Court fees must be paid before case registration", text_ar: "يجب دفع الرسوم قبل تسجيل الدعوى", category: "procedural", source: "Court Fees Law No. 21/2015, Art. 3", deadlineDays: null },
    { id: "d13", text_en: "Witness list must be submitted 3 days before hearing", text_ar: "يجب تقديم قائمة الشهود قبل 3 أيام من الجلسة", category: "procedural", source: "Evidence Law No. 35/2022, Art. 45", deadlineDays: 3 },
    { id: "d14", text_en: "Legal representative must appear at first hearing or face dismissal", text_ar: "يجب حضور الممثل القانوني بالجلسة الأولى وإلا شطبت الدعوى", category: "procedural", source: "Civil Procedures Law No. 11/1992, Art. 55", deadlineDays: null },
    { id: "d15", text_en: "Service by publication after 3 failed personal service attempts", text_ar: "الإعلان بالنشر بعد 3 محاولات إعلان شخصي فاشلة", category: "service", source: "Civil Procedures Law No. 11/1992, Art. 8", deadlineDays: null },
    { id: "d16", text_en: "Response to injunction application within 72 hours", text_ar: "الرد على طلب الأمر الوقتي خلال 72 ساعة", category: "service", source: "Civil Procedures Law No. 11/1992, Art. 22", deadlineDays: 3 },
    { id: "d17", text_en: "Notification of hearing date at least 10 days in advance", text_ar: "الإخطار بموعد الجلسة قبل 10 أيام على الأقل", category: "service", source: "Civil Procedures Law No. 11/1992, Art. 7", deadlineDays: 10 },
    { id: "d18", text_en: "Service on corporate entities via registered office address", text_ar: "إعلان الشركات على عنوان مقرها المسجل", category: "service", source: "Commercial Companies Law No. 2/2015, Art. 12", deadlineDays: null },
  ],
  abudhabi: [
    { id: "a1", text_en: "Appeal filing within 30 days from notification of judgment", text_ar: "تقديم الاستئناف خلال 30 يومًا من الإخطار بالحكم", category: "filing", source: "ADJD Decision No. 23/2019, Art. 14", deadlineDays: 30 },
    { id: "a2", text_en: "Defense memorandum within 20 days of service", text_ar: "مذكرة الدفاع خلال 20 يومًا من الإعلان", category: "filing", source: "ADJD Decision No. 23/2019, Art. 8", deadlineDays: 20 },
    { id: "a3", text_en: "Execution challenge within 15 days of notification", text_ar: "تحدي التنفيذ خلال 15 يومًا من الإخطار", category: "filing", source: "ADJD Execution Rules 2020, Art. 6", deadlineDays: 15 },
    { id: "a4", text_en: "Urgent matters hearing within 24 hours of filing", text_ar: "نظر الأمور المستعجلة خلال 24 ساعة من التقديم", category: "filing", source: "ADJD Decision No. 23/2019, Art. 30", deadlineDays: 1 },
    { id: "a5", text_en: "Settlement conference mandatory before first hearing", text_ar: "جلسة الصلح إلزامية قبل الجلسة الأولى", category: "procedural", source: "ADJD Mediation Rules 2021, Art. 3", deadlineDays: null },
    { id: "a6", text_en: "Electronic filing mandatory for all civil claims", text_ar: "التقديم الإلكتروني إلزامي لجميع الدعاوى المدنية", category: "procedural", source: "ADJD Circular No. 7/2022", deadlineDays: null },
    { id: "a7", text_en: "Service via smart system (SMS/Email) for known parties", text_ar: "الإعلان عبر النظام الذكي للأطراف المعروفة", category: "service", source: "ADJD Decision No. 15/2021, Art. 4", deadlineDays: null },
    { id: "a8", text_en: "International service requires 60 days response period", text_ar: "الإعلان الدولي يتطلب 60 يومًا للرد", category: "service", source: "ADJD Decision No. 23/2019, Art. 12", deadlineDays: 60 },
  ],
  difc: [
    { id: "f1", text_en: "Claim form must be filed within limitation period of 6 years", text_ar: "يجب تقديم صحيفة الدعوى خلال مدة التقادم 6 سنوات", category: "filing", source: "DIFC Court Law No. 10/2004, Art. 29", deadlineDays: null },
    { id: "f2", text_en: "Acknowledgment of service within 14 days", text_ar: "الإقرار بالاستلام خلال 14 يومًا", category: "filing", source: "RDC Rule 9.6", deadlineDays: 14 },
    { id: "f3", text_en: "Defense must be filed within 28 days of acknowledgment", text_ar: "يجب تقديم الدفاع خلال 28 يومًا من الإقرار", category: "filing", source: "RDC Rule 15.4", deadlineDays: 28 },
    { id: "f4", text_en: "Application for summary judgment after defense filing", text_ar: "طلب الحكم المستعجل بعد تقديم الدفاع", category: "filing", source: "RDC Rule 24.2", deadlineDays: null },
    { id: "f5", text_en: "Witness statements exchanged 21 days before trial", text_ar: "تبادل أقوال الشهود قبل 21 يومًا من المحاكمة", category: "procedural", source: "RDC Rule 28.8", deadlineDays: 21 },
    { id: "f6", text_en: "Disclosure of documents within 28 days of order", text_ar: "الإفصاح عن المستندات خلال 28 يومًا من الأمر", category: "procedural", source: "RDC Rule 19.3", deadlineDays: 28 },
    { id: "f7", text_en: "Service outside DIFC requires court permission", text_ar: "الإعلان خارج مركز دبي المالي يتطلب إذن المحكمة", category: "service", source: "RDC Rule 9.25", deadlineDays: null },
    { id: "f8", text_en: "Alternative service application after 2 failed attempts", text_ar: "طلب الإعلان البديل بعد محاولتين فاشلتين", category: "service", source: "RDC Rule 9.30", deadlineDays: null },
  ],
  adgm: [
    { id: "g1", text_en: "Statement of Claim must include full particulars and evidence list", text_ar: "يجب أن تتضمن صحيفة الدعوى كافة التفاصيل وقائمة الأدلة", category: "filing", source: "ADGM Courts Rules 2015, Rule 55", deadlineDays: null },
    { id: "g2", text_en: "Response to claim within 28 days of service", text_ar: "الرد على الدعوى خلال 28 يومًا من الإعلان", category: "filing", source: "ADGM Courts Rules 2015, Rule 62", deadlineDays: 28 },
    { id: "g3", text_en: "Appeal within 28 days of decision", text_ar: "الاستئناف خلال 28 يومًا من القرار", category: "filing", source: "ADGM Courts Rules 2015, Rule 185", deadlineDays: 28 },
    { id: "g4", text_en: "Case management conference within 21 days of defense", text_ar: "مؤتمر إدارة القضية خلال 21 يومًا من الدفاع", category: "procedural", source: "ADGM Courts Rules 2015, Rule 70", deadlineDays: 21 },
    { id: "g5", text_en: "Electronic service permitted via ADGM e-filing system", text_ar: "الإعلان الإلكتروني مسموح عبر نظام التقديم الإلكتروني", category: "service", source: "ADGM Courts Rules 2015, Rule 35", deadlineDays: null },
    { id: "g6", text_en: "Small claims track for disputes under USD 100,000", text_ar: "مسار الدعاوى الصغيرة للنزاعات تحت 100,000 دولار", category: "procedural", source: "ADGM Courts Rules 2015, Rule 50", deadlineDays: null },
  ],
  sharjah: [
    { id: "s1", text_en: "Appeal within 30 days of judgment notification", text_ar: "الاستئناف خلال 30 يومًا من إعلان الحكم", category: "filing", source: "Federal Civil Procedures (Sharjah), Art. 159", deadlineDays: 30 },
    { id: "s2", text_en: "Statement of defense within 30 days", text_ar: "مذكرة الدفاع خلال 30 يومًا", category: "filing", source: "Federal Civil Procedures (Sharjah), Art. 47", deadlineDays: 30 },
    { id: "s3", text_en: "Mandatory mediation for family and labor disputes", text_ar: "الوساطة الإلزامية للنزاعات الأسرية والعمالية", category: "procedural", source: "Sharjah Mediation Law No. 3/2020, Art. 2", deadlineDays: null },
    { id: "s4", text_en: "All filings must be in Arabic only", text_ar: "جميع المستندات يجب أن تكون باللغة العربية فقط", category: "procedural", source: "Sharjah Court Circular No. 12/2019", deadlineDays: null },
    { id: "s5", text_en: "Personal service required for initial claim notification", text_ar: "الإعلان الشخصي مطلوب لإخطار الدعوى الأولي", category: "service", source: "Federal Civil Procedures (Sharjah), Art. 8", deadlineDays: null },
  ],
  federal: [
    { id: "fe1", text_en: "Federal Supreme Court appeal within 60 days", text_ar: "الطعن أمام المحكمة الاتحادية العليا خلال 60 يومًا", category: "filing", source: "Federal Law No. 10/1973, Art. 33", deadlineDays: 60 },
    { id: "fe2", text_en: "Constitutional challenge must be referred by presiding judge", text_ar: "الطعن الدستوري يجب أن يحال من القاضي المختص", category: "filing", source: "Federal Law No. 10/1973, Art. 58", deadlineDays: null },
    { id: "fe3", text_en: "Execution of federal judgments within 15 days of issuance", text_ar: "تنفيذ الأحكام الاتحادية خلال 15 يومًا من الصدور", category: "filing", source: "Federal Execution Law No. 57/2018, Art. 7", deadlineDays: 15 },
    { id: "fe4", text_en: "Legalization of foreign documents via UAE embassy required", text_ar: "تصديق المستندات الأجنبية عبر سفارة الإمارات مطلوب", category: "procedural", source: "Federal Law No. 8/2006, Art. 4", deadlineDays: null },
    { id: "fe5", text_en: "Federal courts have jurisdiction over inter-emirate disputes", text_ar: "المحاكم الاتحادية مختصة بالنزاعات بين الإمارات", category: "procedural", source: "Constitution Art. 99", deadlineDays: null },
    { id: "fe6", text_en: "Service on federal entities via official correspondence only", text_ar: "إعلان الجهات الاتحادية بالمراسلات الرسمية فقط", category: "service", source: "Federal Civil Procedures, Art. 9", deadlineDays: null },
  ],
};

const uaePublicHolidays2026 = [
  "2026-01-01", "2026-03-20", "2026-03-21", "2026-03-22",
  "2026-05-29", "2026-05-30", "2026-06-26", "2026-06-27",
  "2026-07-07", "2026-09-17", "2026-12-01", "2026-12-02", "2026-12-03",
];

function calculateDeadline(eventDate: string, days: number): { deadline: string; daysRemaining: number } {
  const start = new Date(eventDate);
  let businessDays = 0;
  const current = new Date(start);

  while (businessDays < days) {
    current.setDate(current.getDate() + 1);
    const dayOfWeek = current.getDay();
    const dateStr = current.toISOString().split("T")[0];
    if (dayOfWeek !== 5 && dayOfWeek !== 6 && !uaePublicHolidays2026.includes(dateStr)) {
      businessDays++;
    }
  }

  const now = new Date();
  const diffTime = current.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return {
    deadline: current.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
    daysRemaining,
  };
}

export default function CourtRulesPage() {
  const [selectedCourt, setSelectedCourt] = useState("dubai");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRule, setSelectedRule] = useState<CourtRule | null>(null);
  const [eventDate, setEventDate] = useState("");
  const [calculatedDeadline, setCalculatedDeadline] = useState<{ deadline: string; daysRemaining: number } | null>(null);
  const [calcHistory, setCalcHistory] = useState<DeadlineCalc[]>([
    { rule: "Appeal filing (Dubai)", eventDate: "2026-05-10", deadline: "June 22, 2026", daysRemaining: 31 },
    { rule: "Defense submission (DIFC)", eventDate: "2026-05-15", deadline: "June 24, 2026", daysRemaining: 33 },
    { rule: "Expert challenge (Dubai)", eventDate: "2026-05-20", deadline: "May 27, 2026", daysRemaining: 5 },
    { rule: "Counter-claim (Abu Dhabi)", eventDate: "2026-05-18", deadline: "June 8, 2026", daysRemaining: 17 },
    { rule: "Execution grievance (Federal)", eventDate: "2026-05-19", deadline: "May 28, 2026", daysRemaining: 6 },
  ]);

  const courtLabels: Record<string, string> = {
    dubai: "Dubai Courts",
    abudhabi: "Abu Dhabi",
    difc: "DIFC",
    adgm: "ADGM",
    sharjah: "Sharjah",
    federal: "Federal",
  };

  const rules = courtRulesData[selectedCourt] || [];
  const filteredRules = rules.filter(
    (r) =>
      r.text_en.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.text_ar.includes(searchQuery) ||
      r.source.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filingRules = filteredRules.filter((r) => r.category === "filing");
  const proceduralRules = filteredRules.filter((r) => r.category === "procedural");
  const serviceRules = filteredRules.filter((r) => r.category === "service");

  const handleCalculate = () => {
    if (!selectedRule || !eventDate || !selectedRule.deadlineDays) return;
    const result = calculateDeadline(eventDate, selectedRule.deadlineDays);
    setCalculatedDeadline(result);
    setCalcHistory((prev) => [
      { rule: `${selectedRule.text_en.slice(0, 30)}... (${courtLabels[selectedCourt]})`, eventDate, deadline: result.deadline, daysRemaining: result.daysRemaining },
      ...prev.slice(0, 4),
    ]);
  };

  const getUrgencyColor = (days: number) => {
    if (days > 14) return "text-green-600 bg-green-50";
    if (days >= 7) return "text-amber-600 bg-amber-50";
    return "text-red-600 bg-red-50";
  };

  const renderRuleCard = (rule: CourtRule) => (
    <div key={rule.id} className="border rounded-md p-4 space-y-2 hover:bg-muted/30 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-1">
          <p className="text-sm font-medium">{rule.text_en}</p>
          <p className="text-sm text-muted-foreground" dir="rtl">{rule.text_ar}</p>
          <p className="text-xs text-muted-foreground">{rule.source}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {rule.deadlineDays && (
            <Badge variant="outline" className="text-xs">
              {rule.deadlineDays} days
            </Badge>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 pt-1">
        {rule.deadlineDays && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={() => setSelectedRule(rule)}
          >
            <Calendar className="w-3 h-3 mr-1" />
            Calculate Deadline
          </Button>
        )}
        <Button size="sm" variant="outline" className="h-7 text-xs">
          <Plus className="w-3 h-3 mr-1" />
          Add to Case
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Court Rules Database</h1>
          <p className="text-muted-foreground">UAE procedural rules and deadline calculator by emirate</p>
        </div>
        <div className="flex items-center gap-3">
          <Card size="sm">
            <CardContent className="flex items-center gap-2 py-0">
              <BookOpen className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Total Rules</p>
                <p className="text-sm font-semibold">42</p>
              </div>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardContent className="flex items-center gap-2 py-0">
              <Scale className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Courts</p>
                <p className="text-sm font-semibold">6</p>
              </div>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardContent className="flex items-center gap-2 py-0">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Updated</p>
                <p className="text-sm font-semibold">May 2026</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search rules by keyword, article, or law number..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Tabs defaultValue="dubai" onValueChange={(v) => setSelectedCourt(v ?? "dubai")}>
            <TabsList>
              <TabsTrigger value="dubai">Dubai Courts</TabsTrigger>
              <TabsTrigger value="abudhabi">Abu Dhabi</TabsTrigger>
              <TabsTrigger value="difc">DIFC</TabsTrigger>
              <TabsTrigger value="adgm">ADGM</TabsTrigger>
              <TabsTrigger value="sharjah">Sharjah</TabsTrigger>
              <TabsTrigger value="federal">Federal</TabsTrigger>
            </TabsList>

            {Object.keys(courtRulesData).map((court) => (
              <TabsContent key={court} value={court} className="space-y-6 mt-4">
                {filingRules.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Filing Deadlines ({filingRules.length})
                    </h3>
                    <div className="space-y-2">
                      {filingRules.map(renderRuleCard)}
                    </div>
                  </div>
                )}
                {proceduralRules.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <BookOpen className="w-4 h-4" />
                      Procedural Requirements ({proceduralRules.length})
                    </h3>
                    <div className="space-y-2">
                      {proceduralRules.map(renderRuleCard)}
                    </div>
                  </div>
                )}
                {serviceRules.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" />
                      Service Rules ({serviceRules.length})
                    </h3>
                    <div className="space-y-2">
                      {serviceRules.map(renderRuleCard)}
                    </div>
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Deadline Calculator
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedRule ? (
                <>
                  <div className="p-3 bg-muted/50 rounded-md space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">Selected Rule</p>
                    <p className="text-sm">{selectedRule.text_en}</p>
                    <Badge variant="outline" className="text-xs mt-1">
                      {selectedRule.deadlineDays} days deadline
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Event Date</label>
                    <Input
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                    />
                  </div>
                  <Button
                    className="w-full bg-[#000000] hover:bg-[#111111]"
                    onClick={handleCalculate}
                    disabled={!eventDate}
                  >
                    Calculate Deadline
                  </Button>
                  {calculatedDeadline && (
                    <div className={`p-3 rounded-md ${getUrgencyColor(calculatedDeadline.daysRemaining)}`}>
                      <div className="flex items-center gap-2">
                        {calculatedDeadline.daysRemaining > 14 ? (
                          <CheckCircle className="w-4 h-4" />
                        ) : (
                          <AlertTriangle className="w-4 h-4" />
                        )}
                        <span className="text-sm font-medium">Deadline: {calculatedDeadline.deadline}</span>
                      </div>
                      <p className="text-xs mt-1">
                        {calculatedDeadline.daysRemaining > 0
                          ? `${calculatedDeadline.daysRemaining} calendar days remaining`
                          : "OVERDUE"}
                      </p>
                    </div>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => { setSelectedRule(null); setCalculatedDeadline(null); setEventDate(""); }}
                  >
                    Clear Selection
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Select a rule with a deadline to calculate due dates
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <History className="w-4 h-4" />
                Recent Calculations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {calcHistory.map((calc, i) => (
                <div key={i} className="flex items-center justify-between p-2 border rounded-md text-xs">
                  <div className="space-y-0.5">
                    <p className="font-medium">{calc.rule}</p>
                    <p className="text-muted-foreground">{calc.deadline}</p>
                  </div>
                  <Badge variant="outline" className={`text-xs ${getUrgencyColor(calc.daysRemaining)}`}>
                    {calc.daysRemaining}d
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
