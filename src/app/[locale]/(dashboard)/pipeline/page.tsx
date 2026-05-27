"use client";

import { useState } from "react";
import {
  Plus,
  ChevronRight,
  ChevronLeft,
  Filter,
  Briefcase,
  DollarSign,
  Clock,
  TrendingUp,
  User,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type PipelineStage = "lead" | "active" | "discovery" | "trial" | "closed";

interface PipelineCase {
  id: string;
  title: string;
  client: string;
  caseType: string;
  value: number;
  daysInStage: number;
  assignedLawyer: string;
  lawyerInitial: string;
  stage: PipelineStage;
}

const stageLabels: Record<PipelineStage, string> = {
  lead: "Lead",
  active: "Active",
  discovery: "Discovery",
  trial: "Trial",
  closed: "Closed",
};

const stageOrder: PipelineStage[] = [
  "lead",
  "active",
  "discovery",
  "trial",
  "closed",
];

const caseTypeBadgeColors: Record<string, string> = {
  Civil: "bg-blue-50 text-blue-700 border-blue-200",
  Commercial: "bg-purple-50 text-purple-700 border-purple-200",
  Labor: "bg-orange-50 text-orange-700 border-orange-200",
  "Real Estate": "bg-emerald-50 text-emerald-700 border-emerald-200",
  Criminal: "bg-red-50 text-red-700 border-red-200",
};

const initialCases: PipelineCase[] = [
  {
    id: "1",
    title: "نزاع عقاري — برج الخور",
    client: "عبدالرحمن الحمادي",
    caseType: "Real Estate",
    value: 1200000,
    daysInStage: 3,
    assignedLawyer: "Fatima Al Hashimi",
    lawyerInitial: "FH",
    stage: "lead",
  },
  {
    id: "2",
    title: "قضية تجارية — شركة الوحدة",
    client: "محمد الشحي",
    caseType: "Commercial",
    value: 850000,
    daysInStage: 7,
    assignedLawyer: "Omar Al Suwaidi",
    lawyerInitial: "OS",
    stage: "lead",
  },
  {
    id: "3",
    title: "دعوى عمالية — مجموعة الإمارات",
    client: "سارة الكعبي",
    caseType: "Labor",
    value: 320000,
    daysInStage: 5,
    assignedLawyer: "Fatima Al Hashimi",
    lawyerInitial: "FH",
    stage: "active",
  },
  {
    id: "4",
    title: "قضية مدنية — تعويض ضرر",
    client: "يوسف المري",
    caseType: "Civil",
    value: 500000,
    daysInStage: 12,
    assignedLawyer: "Omar Al Suwaidi",
    lawyerInitial: "OS",
    stage: "active",
  },
  {
    id: "5",
    title: "نزاع ملكية — فيلا الشارقة",
    client: "منى العلي",
    caseType: "Real Estate",
    value: 2500000,
    daysInStage: 2,
    assignedLawyer: "Fatima Al Hashimi",
    lawyerInitial: "FH",
    stage: "active",
  },
  {
    id: "6",
    title: "قضية تجارية — عقد توريد",
    client: "علي الهاشمي",
    caseType: "Commercial",
    value: 780000,
    daysInStage: 20,
    assignedLawyer: "Omar Al Suwaidi",
    lawyerInitial: "OS",
    stage: "discovery",
  },
  {
    id: "7",
    title: "دعوى جنائية — خيانة أمانة",
    client: "حمدان النقبي",
    caseType: "Criminal",
    value: 0,
    daysInStage: 8,
    assignedLawyer: "Fatima Al Hashimi",
    lawyerInitial: "FH",
    stage: "discovery",
  },
  {
    id: "8",
    title: "قضية مدنية — إيجار متأخر",
    client: "خديجة الزعابي",
    caseType: "Civil",
    value: 180000,
    daysInStage: 15,
    assignedLawyer: "Omar Al Suwaidi",
    lawyerInitial: "OS",
    stage: "discovery",
  },
  {
    id: "9",
    title: "قضية عمالية — فصل تعسفي",
    client: "ناصر الدرمكي",
    caseType: "Labor",
    value: 450000,
    daysInStage: 30,
    assignedLawyer: "Fatima Al Hashimi",
    lawyerInitial: "FH",
    stage: "trial",
  },
  {
    id: "10",
    title: "قضية تجارية — شراكة منحلة",
    client: "لطيفة المهيري",
    caseType: "Commercial",
    value: 1500000,
    daysInStage: 25,
    assignedLawyer: "Omar Al Suwaidi",
    lawyerInitial: "OS",
    stage: "trial",
  },
  {
    id: "11",
    title: "قضية عقارية — تأخر تسليم",
    client: "سلمان الرميثي",
    caseType: "Real Estate",
    value: 950000,
    daysInStage: 45,
    assignedLawyer: "Fatima Al Hashimi",
    lawyerInitial: "FH",
    stage: "closed",
  },
  {
    id: "12",
    title: "قضية مدنية — تشهير",
    client: "آمنة المزروعي",
    caseType: "Civil",
    value: 200000,
    daysInStage: 60,
    assignedLawyer: "Omar Al Suwaidi",
    lawyerInitial: "OS",
    stage: "closed",
  },
];

function getUrgencyColor(days: number): string {
  if (days <= 7) return "bg-green-500";
  if (days <= 21) return "bg-amber-500";
  return "bg-red-500";
}

function formatAED(value: number): string {
  if (value === 0) return "N/A";
  return `AED ${value.toLocaleString()}`;
}

export default function PipelinePage() {
  const [cases, setCases] = useState<PipelineCase[]>(initialCases);
  const [selectedCase, setSelectedCase] = useState<PipelineCase | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [filterType, setFilterType] = useState("all");
  const [formData, setFormData] = useState({
    title: "",
    client: "",
    caseType: "",
    value: "",
    assignedLawyer: "",
  });

  const filtered =
    filterType === "all"
      ? cases
      : cases.filter((c) => c.caseType === filterType);

  const casesInStage = (stage: PipelineStage) =>
    filtered.filter((c) => c.stage === stage);

  const stageValue = (stage: PipelineStage) =>
    casesInStage(stage).reduce((sum, c) => sum + c.value, 0);

  const totalPipelineValue = cases.reduce((sum, c) => sum + c.value, 0);
  const closedCases = cases.filter((c) => c.stage === "closed").length;
  const winRate =
    cases.length > 0
      ? ((closedCases / cases.length) * 100).toFixed(0)
      : "0";

  const handleAdd = () => {
    const lawyer = formData.assignedLawyer || "Fatima Al Hashimi";
    const newCase: PipelineCase = {
      id: Date.now().toString(),
      title: formData.title,
      client: formData.client,
      caseType: formData.caseType,
      value: parseInt(formData.value) || 0,
      daysInStage: 0,
      assignedLawyer: lawyer,
      lawyerInitial: lawyer
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase(),
      stage: "lead",
    };
    setCases((prev) => [...prev, newCase]);
    setFormData({
      title: "",
      client: "",
      caseType: "",
      value: "",
      assignedLawyer: "",
    });
    setDialogOpen(false);
  };

  const handleMoveStage = (
    caseId: string,
    direction: "next" | "prev"
  ) => {
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        const idx = stageOrder.indexOf(c.stage);
        const newIdx =
          direction === "next"
            ? Math.min(idx + 1, stageOrder.length - 1)
            : Math.max(idx - 1, 0);
        return { ...c, stage: stageOrder[newIdx], daysInStage: 0 };
      })
    );
    setSelectedCase(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Case Pipeline</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#000000] hover:bg-[#111111]">
              <Plus className="w-4 h-4 me-2" /> Add Case to Pipeline
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Add Case to Pipeline</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Case Title</Label>
                <Input
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  placeholder="عنوان القضية"
                  dir="rtl"
                />
              </div>
              <div className="space-y-2">
                <Label>Client Name</Label>
                <Input
                  value={formData.client}
                  onChange={(e) =>
                    setFormData({ ...formData, client: e.target.value })
                  }
                  placeholder="اسم الموكل"
                  dir="rtl"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Case Type</Label>
                  <Select
                    value={formData.caseType}
                    onValueChange={(v) =>
                      setFormData({ ...formData, caseType: v ?? "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Civil">Civil</SelectItem>
                      <SelectItem value="Commercial">Commercial</SelectItem>
                      <SelectItem value="Labor">Labor</SelectItem>
                      <SelectItem value="Real Estate">
                        Real Estate
                      </SelectItem>
                      <SelectItem value="Criminal">Criminal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Value (AED)</Label>
                  <Input
                    type="number"
                    value={formData.value}
                    onChange={(e) =>
                      setFormData({ ...formData, value: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Assigned Lawyer</Label>
                <Select
                  value={formData.assignedLawyer}
                  onValueChange={(v) =>
                    setFormData({ ...formData, assignedLawyer: v ?? "" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select lawyer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Fatima Al Hashimi">
                      Fatima Al Hashimi
                    </SelectItem>
                    <SelectItem value="Omar Al Suwaidi">
                      Omar Al Suwaidi
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                className="w-full bg-[#000000] hover:bg-[#111111]"
                onClick={handleAdd}
              >
                Add to Pipeline
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-md">
                <DollarSign className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  AED {(totalPipelineValue / 1000000).toFixed(1)}M
                </p>
                <p className="text-xs text-gray-500">Total Pipeline Value</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-md">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">18.5</p>
                <p className="text-xs text-gray-500">Avg Days per Stage</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-md">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">{winRate}%</p>
                <p className="text-xs text-gray-500">Closure Rate</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-3">
        <Filter className="w-4 h-4 text-gray-400" />
        <Select
          value={filterType}
          onValueChange={(v) => setFilterType(v ?? "all")}
        >
          <SelectTrigger className="w-44 h-8 text-xs">
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="Civil">Civil</SelectItem>
            <SelectItem value="Commercial">Commercial</SelectItem>
            <SelectItem value="Labor">Labor</SelectItem>
            <SelectItem value="Real Estate">Real Estate</SelectItem>
            <SelectItem value="Criminal">Criminal</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-5 gap-3">
        {stageOrder.map((stage) => {
          const stageCases = casesInStage(stage);
          const total = stageValue(stage);
          return (
            <div key={stage} className="space-y-2">
              <div className="px-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
                    {stageLabels[stage]}
                  </h3>
                  <Badge variant="secondary" className="text-[10px] h-5">
                    {stageCases.length}
                  </Badge>
                </div>
                {total > 0 && (
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    AED {total.toLocaleString()}
                  </p>
                )}
              </div>
              <div className="space-y-2 min-h-[300px] bg-gray-50 rounded-md p-2">
                {stageCases.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCase(c)}
                    className="w-full text-left"
                  >
                    <Card className="hover:ring-2 hover:ring-black/20 transition-all cursor-pointer">
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between gap-1">
                          <div
                            className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${getUrgencyColor(c.daysInStage)}`}
                          />
                          <div className="flex-1 min-w-0">
                            <p
                              className="font-medium text-xs truncate"
                              dir="rtl"
                            >
                              {c.title}
                            </p>
                            <p
                              className="text-[11px] text-gray-500 mt-0.5"
                              dir="rtl"
                            >
                              {c.client}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between mt-2">
                          <Badge
                            variant="outline"
                            className={`text-[9px] h-4 px-1.5 ${caseTypeBadgeColors[c.caseType] || ""}`}
                          >
                            {c.caseType}
                          </Badge>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-gray-400">
                              {c.daysInStage}d
                            </span>
                            <div className="w-5 h-5 rounded-full bg-black text-white flex items-center justify-center text-[8px] font-medium">
                              {c.lawyerInitial}
                            </div>
                          </div>
                        </div>
                        {c.value > 0 && (
                          <p className="text-[10px] text-gray-400 mt-1">
                            {formatAED(c.value)}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog
        open={!!selectedCase}
        onOpenChange={(open) => {
          if (!open) setSelectedCase(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Case Options</DialogTitle>
          </DialogHeader>
          {selectedCase && (
            <div className="space-y-4">
              <div>
                <p className="font-semibold" dir="rtl">
                  {selectedCase.title}
                </p>
                <p className="text-sm text-gray-500" dir="rtl">
                  {selectedCase.client}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-gray-500">Type</p>
                  <Badge
                    variant="outline"
                    className={
                      caseTypeBadgeColors[selectedCase.caseType] || ""
                    }
                  >
                    {selectedCase.caseType}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Value</p>
                  <p className="font-medium">
                    {formatAED(selectedCase.value)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Stage</p>
                  <p className="font-medium">
                    {stageLabels[selectedCase.stage]}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Days in Stage</p>
                  <p className="font-medium">{selectedCase.daysInStage}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <User className="w-3.5 h-3.5 text-gray-400" />
                <span className="text-sm">{selectedCase.assignedLawyer}</span>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t">
                {selectedCase.stage !== "lead" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      handleMoveStage(selectedCase.id, "prev")
                    }
                  >
                    <ChevronLeft className="w-3.5 h-3.5 me-1" /> Previous
                  </Button>
                )}
                {selectedCase.stage !== "closed" && (
                  <Button
                    size="sm"
                    className="flex-1 bg-[#000000] hover:bg-[#111111]"
                    onClick={() =>
                      handleMoveStage(selectedCase.id, "next")
                    }
                  >
                    Next Stage{" "}
                    <ChevronRight className="w-3.5 h-3.5 ms-1" />
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
