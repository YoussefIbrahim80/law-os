"use client";

import { useState } from "react";
import {
  Plus,
  Search,
  Phone,
  Mail,
  Calendar,
  User,
  ChevronRight,
  ChevronLeft,
  X,
  Users,
  TrendingUp,
  Clock,
  CalendarDays,
  ShieldCheck,
  Filter,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

type Stage =
  | "new_inquiry"
  | "consultation"
  | "conflict_check"
  | "engagement"
  | "retained";

interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string;
  caseType: string;
  source: string;
  dateReceived: string;
  assignedLawyer: string;
  notes: string;
  stage: Stage;
  conflictChecked: boolean;
}

const stageLabels: Record<Stage, string> = {
  new_inquiry: "New Inquiry",
  consultation: "Consultation Scheduled",
  conflict_check: "Conflict Check",
  engagement: "Engagement Letter",
  retained: "Retained",
};

const stageOrder: Stage[] = [
  "new_inquiry",
  "consultation",
  "conflict_check",
  "engagement",
  "retained",
];

const initialLeads: Lead[] = [
  {
    id: "1",
    name: "عبدالله المنصوري",
    phone: "+971 50 123 4567",
    email: "a.mansouri@gmail.com",
    caseType: "Real Estate Dispute",
    source: "Referral",
    dateReceived: "2026-05-18",
    assignedLawyer: "Fatima Al Hashimi",
    notes: "Referred by existing client Ahmad. Property in JBR.",
    stage: "new_inquiry",
    conflictChecked: false,
  },
  {
    id: "2",
    name: "نورة الكتبي",
    phone: "+971 55 234 5678",
    email: "noura.k@yahoo.com",
    caseType: "Employment Termination",
    source: "Website",
    dateReceived: "2026-05-17",
    assignedLawyer: "Omar Al Suwaidi",
    notes: "Wrongful termination claim. 5 years of service.",
    stage: "new_inquiry",
    conflictChecked: false,
  },
  {
    id: "3",
    name: "سعيد بن حمد",
    phone: "+971 56 345 6789",
    email: "saeed.hamad@outlook.com",
    caseType: "Commercial Contract",
    source: "Walk-in",
    dateReceived: "2026-05-15",
    assignedLawyer: "Fatima Al Hashimi",
    notes: "Breach of supply contract. AED 2.5M in dispute.",
    stage: "consultation",
    conflictChecked: false,
  },
  {
    id: "4",
    name: "مريم الشامسي",
    phone: "+971 52 456 7890",
    email: "mariam.sh@gmail.com",
    caseType: "Family Law",
    source: "Social Media",
    dateReceived: "2026-05-14",
    assignedLawyer: "Omar Al Suwaidi",
    notes: "Custody dispute. Two children involved.",
    stage: "consultation",
    conflictChecked: false,
  },
  {
    id: "5",
    name: "خالد العتيبي",
    phone: "+971 50 567 8901",
    email: "k.otaibi@hotmail.com",
    caseType: "Criminal Defense",
    source: "Referral",
    dateReceived: "2026-05-12",
    assignedLawyer: "Fatima Al Hashimi",
    notes: "Fraud allegation. Client denies all charges.",
    stage: "conflict_check",
    conflictChecked: false,
  },
  {
    id: "6",
    name: "فاطمة النعيمي",
    phone: "+971 54 678 9012",
    email: "fatima.n@gmail.com",
    caseType: "Real Estate Dispute",
    source: "Website",
    dateReceived: "2026-05-10",
    assignedLawyer: "Omar Al Suwaidi",
    notes: "Off-plan property. Developer delays. RERA complaint filed.",
    stage: "engagement",
    conflictChecked: true,
  },
  {
    id: "7",
    name: "راشد المزروعي",
    phone: "+971 55 789 0123",
    email: "rashed.m@corporatemail.ae",
    caseType: "Commercial Contract",
    source: "Referral",
    dateReceived: "2026-05-08",
    assignedLawyer: "Fatima Al Hashimi",
    notes: "Partnership dissolution. Amicable resolution preferred.",
    stage: "engagement",
    conflictChecked: true,
  },
  {
    id: "8",
    name: "هند الفلاسي",
    phone: "+971 50 890 1234",
    email: "hind.f@company.ae",
    caseType: "Employment Termination",
    source: "Walk-in",
    dateReceived: "2026-05-05",
    assignedLawyer: "Omar Al Suwaidi",
    notes: "End of service benefits dispute. Large corporation.",
    stage: "retained",
    conflictChecked: true,
  },
];

const emptyLead: Omit<Lead, "id" | "conflictChecked"> = {
  name: "",
  phone: "",
  email: "",
  caseType: "",
  source: "",
  dateReceived: new Date().toISOString().split("T")[0],
  assignedLawyer: "",
  notes: "",
  stage: "new_inquiry",
};

export default function IntakePage() {
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] =
    useState<Omit<Lead, "id" | "conflictChecked">>(emptyLead);
  const [filterSource, setFilterSource] = useState("all");
  const [filterStage, setFilterStage] = useState("all");
  const [conflictResult, setConflictResult] = useState<Record<string, string>>(
    {}
  );

  const filtered = leads.filter((l) => {
    if (filterSource !== "all" && l.source !== filterSource) return false;
    if (filterStage !== "all" && l.stage !== filterStage) return false;
    return true;
  });

  const leadsInStage = (stage: Stage) =>
    filtered.filter((l) => l.stage === stage);

  const totalLeads = leads.length;
  const retainedCount = leads.filter((l) => l.stage === "retained").length;
  const conversionRate =
    totalLeads > 0 ? ((retainedCount / totalLeads) * 100).toFixed(0) : "0";
  const thisMonth = leads.filter(
    (l) => l.dateReceived >= "2026-05-01"
  ).length;

  const handleAdd = () => {
    const newLead: Lead = {
      ...formData,
      id: Date.now().toString(),
      conflictChecked: false,
    };
    setLeads((prev) => [...prev, newLead]);
    setFormData(emptyLead);
    setDialogOpen(false);
  };

  const handleMoveStage = (leadId: string, direction: "next" | "prev") => {
    setLeads((prev) =>
      prev.map((l) => {
        if (l.id !== leadId) return l;
        const idx = stageOrder.indexOf(l.stage);
        const newIdx =
          direction === "next"
            ? Math.min(idx + 1, stageOrder.length - 1)
            : Math.max(idx - 1, 0);
        const updated = { ...l, stage: stageOrder[newIdx] };
        if (selectedLead?.id === leadId) setSelectedLead(updated);
        return updated;
      })
    );
  };

  const handleConflictCheck = (leadId: string) => {
    setConflictResult((prev) => ({
      ...prev,
      [leadId]: "checking",
    }));
    setTimeout(() => {
      setConflictResult((prev) => ({
        ...prev,
        [leadId]: "No conflicts found",
      }));
      setLeads((prev) =>
        prev.map((l) =>
          l.id === leadId ? { ...l, conflictChecked: true } : l
        )
      );
    }, 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Client Intake & Lead Pipeline</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#000000] hover:bg-[#111111]">
              <Plus className="w-4 h-4 me-2" /> Add New Lead
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>New Lead</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder="الاسم الكامل"
                    dir="rtl"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    placeholder="+971 50 000 0000"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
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
                      <SelectItem value="Real Estate Dispute">
                        Real Estate Dispute
                      </SelectItem>
                      <SelectItem value="Employment Termination">
                        Employment Termination
                      </SelectItem>
                      <SelectItem value="Commercial Contract">
                        Commercial Contract
                      </SelectItem>
                      <SelectItem value="Family Law">Family Law</SelectItem>
                      <SelectItem value="Criminal Defense">
                        Criminal Defense
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Source</Label>
                  <Select
                    value={formData.source}
                    onValueChange={(v) =>
                      setFormData({ ...formData, source: v ?? "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Referral">Referral</SelectItem>
                      <SelectItem value="Website">Website</SelectItem>
                      <SelectItem value="Walk-in">Walk-in</SelectItem>
                      <SelectItem value="Social Media">
                        Social Media
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData({ ...formData, notes: e.target.value })
                  }
                />
              </div>
              <Button
                className="w-full bg-[#000000] hover:bg-[#111111]"
                onClick={handleAdd}
              >
                Add Lead
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-md">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalLeads}</p>
                <p className="text-xs text-gray-500">Total Leads</p>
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
                <p className="text-2xl font-bold">{conversionRate}%</p>
                <p className="text-xs text-gray-500">Conversion Rate</p>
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
                <p className="text-2xl font-bold">8.5</p>
                <p className="text-xs text-gray-500">Avg Days to Retain</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-md">
                <CalendarDays className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl font-bold">{thisMonth}</p>
                <p className="text-xs text-gray-500">This Month</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-3">
        <Filter className="w-4 h-4 text-gray-400" />
        <Select
          value={filterSource}
          onValueChange={(v) => setFilterSource(v ?? "all")}
        >
          <SelectTrigger className="w-40 h-8 text-xs">
            <SelectValue placeholder="Filter by source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            <SelectItem value="Referral">Referral</SelectItem>
            <SelectItem value="Website">Website</SelectItem>
            <SelectItem value="Walk-in">Walk-in</SelectItem>
            <SelectItem value="Social Media">Social Media</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={filterStage}
          onValueChange={(v) => setFilterStage(v ?? "all")}
        >
          <SelectTrigger className="w-48 h-8 text-xs">
            <SelectValue placeholder="Filter by stage" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            {stageOrder.map((s) => (
              <SelectItem key={s} value={s}>
                {stageLabels[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-5 gap-3">
        {stageOrder.map((stage) => {
          const stageLeads = leadsInStage(stage);
          return (
            <div key={stage} className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
                  {stageLabels[stage]}
                </h3>
                <Badge variant="secondary" className="text-[10px] h-5">
                  {stageLeads.length}
                </Badge>
              </div>
              <div className="space-y-2 min-h-[200px] bg-gray-50 rounded-md p-2">
                {stageLeads.map((lead) => (
                  <button
                    key={lead.id}
                    onClick={() => setSelectedLead(lead)}
                    className="w-full text-left"
                  >
                    <Card className="hover:ring-2 hover:ring-black/20 transition-all cursor-pointer">
                      <CardContent className="p-3">
                        <p className="font-medium text-sm" dir="rtl">
                          {lead.name}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {lead.caseType}
                        </p>
                        <div className="flex items-center justify-between mt-2">
                          <Badge
                            variant="outline"
                            className="text-[10px] h-5"
                          >
                            {lead.source}
                          </Badge>
                          <span className="text-[10px] text-gray-400">
                            {lead.dateReceived}
                          </span>
                        </div>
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
        open={!!selectedLead}
        onOpenChange={(open) => {
          if (!open) setSelectedLead(null);
        }}
      >
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Lead Details</DialogTitle>
          </DialogHeader>
          {selectedLead && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-lg font-semibold" dir="rtl">
                  {selectedLead.name}
                </p>
                <Badge>{stageLabels[selectedLead.stage]}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2 text-gray-600">
                  <Phone className="w-3.5 h-3.5" />
                  {selectedLead.phone}
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Mail className="w-3.5 h-3.5" />
                  {selectedLead.email}
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Search className="w-3.5 h-3.5" />
                  {selectedLead.caseType}
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <User className="w-3.5 h-3.5" />
                  {selectedLead.assignedLawyer}
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Calendar className="w-3.5 h-3.5" />
                  {selectedLead.dateReceived}
                </div>
                <div>
                  <Badge variant="outline">{selectedLead.source}</Badge>
                </div>
              </div>
              {selectedLead.notes && (
                <div className="bg-gray-50 rounded-md p-3">
                  <p className="text-xs text-gray-500 mb-1">Notes</p>
                  <p className="text-sm">{selectedLead.notes}</p>
                </div>
              )}

              <div className="flex items-center gap-2">
                {selectedLead.stage !== "new_inquiry" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleMoveStage(selectedLead.id, "prev")
                    }
                  >
                    <ChevronLeft className="w-3.5 h-3.5 me-1" /> Previous
                    Stage
                  </Button>
                )}
                {selectedLead.stage !== "retained" && (
                  <Button
                    size="sm"
                    className="bg-[#000000] hover:bg-[#111111]"
                    onClick={() =>
                      handleMoveStage(selectedLead.id, "next")
                    }
                  >
                    Next Stage{" "}
                    <ChevronRight className="w-3.5 h-3.5 ms-1" />
                  </Button>
                )}
              </div>

              <div className="border-t pt-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleConflictCheck(selectedLead.id)
                    }
                    disabled={
                      conflictResult[selectedLead.id] === "checking"
                    }
                  >
                    <ShieldCheck className="w-3.5 h-3.5 me-1" />
                    {conflictResult[selectedLead.id] === "checking"
                      ? "Checking..."
                      : "Run Conflict Check"}
                  </Button>
                  {conflictResult[selectedLead.id] &&
                    conflictResult[selectedLead.id] !== "checking" && (
                      <Badge
                        variant="outline"
                        className="text-green-600 border-green-200 bg-green-50"
                      >
                        {conflictResult[selectedLead.id]}
                      </Badge>
                    )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
