"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  FileSignature,
  Download,
  Send,
  Save,
  FileText,
  User,
  CreditCard,
  Globe,
  Calendar,
  Shield,
  CheckCircle,
  Sparkles,
  ArrowRight,
} from "lucide-react";

interface POAForm {
  principalNameEN: string;
  principalNameAR: string;
  principalIdNumber: string;
  principalNationality: string;
  agentNameEN: string;
  agentNameAR: string;
  agentIdNumber: string;
  poaType: string;
  powers: string[];
  startDate: string;
  endDate: string;
  notarization: boolean;
}

const poaTypes = [
  { value: "general", label: "General Power of Attorney (توكيل عام)" },
  { value: "specific", label: "Specific Power of Attorney (توكيل خاص)" },
  { value: "banking", label: "Banking Power of Attorney (توكيل مصرفي)" },
  { value: "real-estate", label: "Real Estate Power of Attorney (توكيل عقاري)" },
  { value: "court", label: "Court Power of Attorney (توكيل قضائي)" },
];

const availablePowers = [
  { id: "buy-sell", label: "Buy/Sell Property", labelAR: "بيع وشراء العقارات" },
  { id: "sign-docs", label: "Sign Documents", labelAR: "توقيع المستندات" },
  { id: "court-rep", label: "Court Representation", labelAR: "التمثيل أمام المحاكم" },
  { id: "bank-txn", label: "Bank Transactions", labelAR: "المعاملات البنكية" },
  { id: "company-mgmt", label: "Company Management", labelAR: "إدارة الشركة" },
  { id: "rent-lease", label: "Rent/Lease Properties", labelAR: "تأجير العقارات" },
  { id: "govt-txn", label: "Government Transactions", labelAR: "المعاملات الحكومية" },
  { id: "collect-money", label: "Collect Debts/Payments", labelAR: "تحصيل الديون والمدفوعات" },
  { id: "legal-notices", label: "Issue Legal Notices", labelAR: "إصدار الإخطارات القانونية" },
  { id: "open-accounts", label: "Open/Close Bank Accounts", labelAR: "فتح وإغلاق الحسابات البنكية" },
];

const nationalities = [
  "UAE", "Saudi Arabia", "Kuwait", "Bahrain", "Qatar", "Oman",
  "Jordan", "Egypt", "Lebanon", "Syria", "Iraq", "Palestine",
  "India", "Pakistan", "Bangladesh", "Philippines", "United Kingdom",
  "United States", "France", "Germany", "Other",
];

function generatePOADocument(form: POAForm): { en: string; ar: string } {
  const typeLabel = poaTypes.find((t) => t.value === form.poaType)?.label ?? "Power of Attorney";
  const typeAR = typeLabel.match(/\(([^)]+)\)/)?.[1] ?? "توكيل";
  const typeEN = typeLabel.split(" (")[0];

  const selectedPowers = availablePowers.filter((p) =>
    form.powers.includes(p.id)
  );

  const powersEN = selectedPowers.map((p) => p.label).join("; ");
  const powersAR = selectedPowers.map((p) => p.labelAR).join("؛ ");

  const en = `${typeEN.toUpperCase()}

IN THE NAME OF GOD, THE MOST GRACIOUS, THE MOST MERCIFUL

I, the undersigned:

PRINCIPAL:
Name: ${form.principalNameEN || "[Principal Name]"}
Emirates ID / Passport No.: ${form.principalIdNumber || "[ID Number]"}
Nationality: ${form.principalNationality || "[Nationality]"}

Do hereby appoint and authorize:

AGENT:
Name: ${form.agentNameEN || "[Agent Name]"}
Emirates ID / Passport No.: ${form.agentIdNumber || "[ID Number]"}

To act on my behalf and in my name with full authority to perform the following acts:

SCOPE OF AUTHORITY:
${selectedPowers.map((p, i) => `${i + 1}. ${p.label}`).join("\n") || "[No powers selected]"}

The Agent is authorized to sign any and all documents, applications, forms, and correspondence necessary to carry out the above-mentioned acts before all relevant authorities in the United Arab Emirates, including but not limited to government departments, courts, municipalities, notary publics, banks, and any other public or private entities.

DURATION:
This Power of Attorney shall be valid from ${form.startDate || "[Start Date]"} to ${form.endDate || "[End Date]"}, unless revoked earlier by the Principal through a written revocation delivered to the Agent and registered with the relevant authorities.

${form.notarization ? "NOTARIZATION:\nThis Power of Attorney shall be notarized and attested before the Dubai Courts Notary Public in accordance with UAE Federal Law No. 5 of 1985 (Civil Transactions Law) and its amendments.\n" : ""}GOVERNING LAW:
This Power of Attorney is governed by the laws of the United Arab Emirates, including the UAE Civil Transactions Law (Federal Law No. 5 of 1985, as amended).

IN WITNESS WHEREOF, I have executed this Power of Attorney on this date.

____________________________
${form.principalNameEN || "[Principal Name]"}
Principal

Date: _______________
Place: Dubai, United Arab Emirates

${form.notarization ? "NOTARY PUBLIC ATTESTATION:\n\n____________________________\nNotary Public — Dubai Courts\nStamp & Seal\nDate: _______________\nRef No.: _______________" : ""}`;

  const ar = `${typeAR}

بسم الله الرحمن الرحيم

أنا الموقع أدناه:

الموكّل:
الاسم: ${form.principalNameAR || "[اسم الموكل]"}
رقم الهوية / جواز السفر: ${form.principalIdNumber || "[رقم الهوية]"}
الجنسية: ${form.principalNationality || "[الجنسية]"}

أقر بأنني وكّلت وفوّضت:

الوكيل:
الاسم: ${form.agentNameAR || "[اسم الوكيل]"}
رقم الهوية / جواز السفر: ${form.agentIdNumber || "[رقم الهوية]"}

للتصرف نيابةً عني وباسمي بكامل الصلاحية لأداء الأعمال التالية:

نطاق التفويض:
${selectedPowers.map((p, i) => `${i + 1}. ${p.labelAR}`).join("\n") || "[لم يتم اختيار صلاحيات]"}

يحق للوكيل التوقيع على جميع المستندات والطلبات والنماذج والمراسلات اللازمة لتنفيذ الأعمال المذكورة أعلاه أمام جميع الجهات المختصة في دولة الإمارات العربية المتحدة، بما في ذلك على سبيل المثال لا الحصر الدوائر الحكومية والمحاكم والبلديات وكاتب العدل والبنوك وأي جهات عامة أو خاصة أخرى.

المدة:
يسري هذا التوكيل من ${form.startDate || "[تاريخ البداية]"} إلى ${form.endDate || "[تاريخ النهاية]"}، ما لم يتم إلغاؤه مسبقاً من قبل الموكل بموجب إلغاء خطي يُسلّم إلى الوكيل ويُسجّل لدى الجهات المختصة.

${form.notarization ? "التصديق:\nيُصدّق هذا التوكيل ويُوثّق أمام كاتب العدل بمحاكم دبي وفقاً للقانون الاتحادي رقم 5 لسنة 1985 بشأن المعاملات المدنية وتعديلاته.\n" : ""}القانون الواجب التطبيق:
يخضع هذا التوكيل لقوانين دولة الإمارات العربية المتحدة، بما في ذلك قانون المعاملات المدنية (القانون الاتحادي رقم 5 لسنة 1985 وتعديلاته).

وإثباتاً لما تقدم، وقّعت هذا التوكيل في التاريخ المذكور.

____________________________
${form.principalNameAR || "[اسم الموكل]"}
الموكّل

التاريخ: _______________
المكان: دبي، الإمارات العربية المتحدة

${form.notarization ? "تصديق كاتب العدل:\n\n____________________________\nكاتب العدل — محاكم دبي\nالختم والتوقيع\nالتاريخ: _______________\nرقم المرجع: _______________" : ""}`;

  return { en, ar };
}

export default function POAGeneratorPage() {
  const [form, setForm] = useState<POAForm>({
    principalNameEN: "",
    principalNameAR: "",
    principalIdNumber: "",
    principalNationality: "",
    agentNameEN: "",
    agentNameAR: "",
    agentIdNumber: "",
    poaType: "",
    powers: [],
    startDate: "",
    endDate: "",
    notarization: true,
  });

  const [generated, setGenerated] = useState(false);
  const [document, setDocument] = useState<{ en: string; ar: string } | null>(null);
  const [downloadClicked, setDownloadClicked] = useState(false);
  const [savedToDocs, setSavedToDocs] = useState(false);

  const updateField = <K extends keyof POAForm>(key: K, value: POAForm[K]) => {
    setForm({ ...form, [key]: value });
    setGenerated(false);
  };

  const togglePower = (powerId: string) => {
    const newPowers = form.powers.includes(powerId)
      ? form.powers.filter((p) => p !== powerId)
      : [...form.powers, powerId];
    updateField("powers", newPowers);
  };

  const handleGenerate = () => {
    const doc = generatePOADocument(form);
    setDocument(doc);
    setGenerated(true);
    setDownloadClicked(false);
    setSavedToDocs(false);
  };

  const handleDownload = () => {
    setDownloadClicked(true);
    setTimeout(() => setDownloadClicked(false), 2000);
  };

  const handleSave = () => {
    setSavedToDocs(true);
    setTimeout(() => setSavedToDocs(false), 2000);
  };

  const isFormValid =
    form.principalNameEN &&
    form.agentNameEN &&
    form.poaType &&
    form.powers.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded flex items-center justify-center">
            <FileSignature className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Power of Attorney Generator</h1>
            <p className="text-sm text-gray-500">
              Generate UAE-compliant Powers of Attorney with bilingual output
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-5 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="w-5 h-5 text-gray-500" />
                Principal (الموكّل)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Name (English)
                  </label>
                  <Input
                    placeholder="e.g. Abdullah Al Mazroui"
                    value={form.principalNameEN}
                    onChange={(e) => updateField("principalNameEN", e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Name (Arabic)
                  </label>
                  <Input
                    dir="rtl"
                    placeholder="مثال: عبدالله المزروعي"
                    value={form.principalNameAR}
                    onChange={(e) => updateField("principalNameAR", e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Emirates ID / Passport
                  </label>
                  <Input
                    placeholder="784-XXXX-XXXXXXX-X"
                    value={form.principalIdNumber}
                    onChange={(e) => updateField("principalIdNumber", e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Nationality
                  </label>
                  <Select
                    value={form.principalNationality}
                    onValueChange={(val) => updateField("principalNationality", val ?? "")}
                  >
                    <SelectTrigger className="w-full h-10">
                      <Globe className="w-4 h-4 text-gray-400" />
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      {nationalities.map((n) => (
                        <SelectItem key={n} value={n}>
                          {n}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="w-5 h-5 text-gray-500" />
                Agent (الوكيل)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Name (English)
                  </label>
                  <Input
                    placeholder="e.g. Fatima Al Shamsi"
                    value={form.agentNameEN}
                    onChange={(e) => updateField("agentNameEN", e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Name (Arabic)
                  </label>
                  <Input
                    dir="rtl"
                    placeholder="مثال: فاطمة الشامسي"
                    value={form.agentNameAR}
                    onChange={(e) => updateField("agentNameAR", e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Emirates ID / Passport
                </label>
                <Input
                  placeholder="784-XXXX-XXXXXXX-X"
                  value={form.agentIdNumber}
                  onChange={(e) => updateField("agentIdNumber", e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-5 h-5 text-gray-500" />
                POA Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  POA Type
                </label>
                <Select
                  value={form.poaType}
                  onValueChange={(val) => updateField("poaType", val ?? "")}
                >
                  <SelectTrigger className="w-full h-10">
                    <SelectValue placeholder="Select type..." />
                  </SelectTrigger>
                  <SelectContent>
                    {poaTypes.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Scope / Powers
                </label>
                <div className="space-y-2">
                  {availablePowers.map((power) => (
                    <label
                      key={power.id}
                      className="flex items-center gap-2.5 cursor-pointer"
                    >
                      <Checkbox
                        checked={form.powers.includes(power.id)}
                        onCheckedChange={() => togglePower(power.id)}
                      />
                      <span className="text-sm text-gray-700">
                        {power.label}
                      </span>
                      <span className="text-xs text-gray-400">
                        ({power.labelAR})
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Start Date
                  </label>
                  <Input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => updateField("startDate", e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    End Date
                  </label>
                  <Input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => updateField("endDate", e.target.value)}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <Checkbox
                  checked={form.notarization}
                  onCheckedChange={(checked) =>
                    updateField("notarization", checked === true)
                  }
                />
                <span className="text-sm text-gray-700">
                  Requires notarization (Dubai Courts Notary Public)
                </span>
              </label>
            </CardContent>
          </Card>

          <Button
            onClick={handleGenerate}
            disabled={!isFormValid}
            className="w-full gap-2 bg-black hover:bg-gray-800 text-white"
          >
            <Sparkles className="w-4 h-4" />
            Generate Power of Attorney
          </Button>
        </div>

        <div className="col-span-7 space-y-6">
          {!generated && (
            <Card className="h-full flex items-center justify-center">
              <CardContent className="text-center p-12">
                <FileSignature className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                <p className="text-sm text-gray-400 mb-1">
                  Fill in the form and click &quot;Generate&quot; to preview your
                  Power of Attorney
                </p>
                <p className="text-xs text-gray-300">
                  The document will appear here in both English and Arabic
                </p>
              </CardContent>
            </Card>
          )}

          {generated && document && (
            <>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                  <span className="text-sm font-medium text-emerald-700">
                    Document generated successfully
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={handleDownload}
                  >
                    {downloadClicked ? (
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    {downloadClicked ? "Downloaded!" : "Download PDF"}
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5" asChild>
                    <a href="/ai/doc-creator">
                      <Send className="w-3.5 h-3.5" />
                      Send to Doc Creator
                    </a>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={handleSave}
                  >
                    {savedToDocs ? (
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    {savedToDocs ? "Saved!" : "Save to Documents"}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="border-b">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Globe className="w-4 h-4 text-gray-500" />
                      English Version
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4">
                    <pre className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap font-sans">
                      {document.en}
                    </pre>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="border-b">
                    <CardTitle className="text-sm flex items-center gap-2 justify-end">
                      النسخة العربية
                      <Globe className="w-4 h-4 text-gray-500" />
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-4">
                    <pre
                      className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap font-sans"
                      dir="rtl"
                    >
                      {document.ar}
                    </pre>
                  </CardContent>
                </Card>
              </div>

              <Card className="bg-gray-50">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Shield className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" />
                    <div className="text-xs text-gray-500 leading-relaxed">
                      <p className="font-medium text-gray-700 mb-1">
                        Legal Disclaimer
                      </p>
                      This Power of Attorney has been generated based on the
                      information provided and follows the general format
                      accepted by UAE courts and notary publics. However, this
                      document is provided as a template and should be reviewed
                      by a qualified legal professional before execution.
                      Specific transactions may require additional clauses or
                      modifications. The document must be notarized at the
                      Dubai Courts Notary Public (or the relevant emirate&apos;s
                      notary) and may require attestation by the Ministry of
                      Foreign Affairs for use outside the UAE. Powers of
                      Attorney are governed by Articles 924–941 of UAE Federal
                      Law No. 5 of 1985 (Civil Transactions Law).
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
