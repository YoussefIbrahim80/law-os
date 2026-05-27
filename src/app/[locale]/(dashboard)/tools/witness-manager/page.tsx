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
  Users,
  Plus,
  Search,
  Edit,
  Trash2,
  MessageSquare,
  Phone,
  Mail,
  FileText,
  Calendar,
  Filter,
  ChevronDown,
  ChevronUp,
  Sparkles,
  User,
  Briefcase,
  CheckCircle,
  Clock,
  XCircle,
  StickyNote,
} from "lucide-react";

type WitnessRole = "Witness" | "Expert" | "Character";
type WitnessStatus = "Confirmed" | "Pending" | "Declined";
type StatementStatus = "Draft" | "Signed" | "Notarized";

interface Witness {
  id: string;
  name: string;
  role: WitnessRole;
  linkedCases: string[];
  status: WitnessStatus;
  phone: string;
  email: string;
  statementStatus: StatementStatus;
  availabilityDates: string;
  notes: string;
}

const casesList = [
  "DC-COM-2026-04521 — Al Mazroui v. Gulf Properties",
  "DC-COM-2026-03187 — Emirates Steel v. Tawazun",
  "DC-LAB-2026-01952 — Al Hashimi Employment Claim",
  "DC-CIV-2026-02384 — Noor Real Estate Dispute",
  "DC-COM-2026-05891 — Al Fahim Trading v. Orient Logistics",
];

const initialWitnesses: Witness[] = [
  {
    id: "w-1",
    name: "Dr. Ahmed Al Suwaidi",
    role: "Expert",
    linkedCases: [casesList[0], casesList[3]],
    status: "Confirmed",
    phone: "+971 50 123 4567",
    email: "ahmed.suwaidi@uaeexperts.ae",
    statementStatus: "Signed",
    availabilityDates: "June 5–12, 2026",
    notes: "Real estate valuation expert. 15+ years experience with RERA-regulated properties. Previously testified in 8 cases before Dubai Courts. Available for deposition and trial testimony.",
  },
  {
    id: "w-2",
    name: "Mariam Khalid Al Hammadi",
    role: "Witness",
    linkedCases: [casesList[0]],
    status: "Confirmed",
    phone: "+971 55 987 6543",
    email: "mariam.hammadi@gmail.com",
    statementStatus: "Notarized",
    availabilityDates: "June 1–30, 2026",
    notes: "Property broker who handled the original transaction. Has copies of all correspondence and agreements between the parties. Statement notarized at Dubai Notary Public on May 10, 2026.",
  },
  {
    id: "w-3",
    name: "Khalid bin Rashid Al Maktoum",
    role: "Witness",
    linkedCases: [casesList[1]],
    status: "Pending",
    phone: "+971 56 456 7890",
    email: "khalid.maktoum@emiratessteel.ae",
    statementStatus: "Draft",
    availabilityDates: "To be confirmed",
    notes: "Former procurement manager at Emirates Steel. Was involved in negotiating the supply contract with Tawazun. May have evidence of verbal amendments to the written agreement.",
  },
  {
    id: "w-4",
    name: "Dr. Fatima Al Zaabi",
    role: "Expert",
    linkedCases: [casesList[1], casesList[4]],
    status: "Confirmed",
    phone: "+971 50 234 5678",
    email: "f.zaabi@dubaichamber.ae",
    statementStatus: "Signed",
    availabilityDates: "May 25 – June 15, 2026",
    notes: "Commercial law expert and former judge at Abu Dhabi Commercial Court. PhD in Commercial Law from Sorbonne Abu Dhabi. Published extensively on UAE contract law interpretation.",
  },
  {
    id: "w-5",
    name: "Omar Hassan Al Shamsi",
    role: "Character",
    linkedCases: [casesList[2]],
    status: "Confirmed",
    phone: "+971 52 345 6789",
    email: "omar.shamsi@outlook.com",
    statementStatus: "Draft",
    availabilityDates: "Any date with 5 days notice",
    notes: "Former colleague of the claimant at the same company. Can testify to her professional conduct, work performance, and the circumstances leading up to her termination.",
  },
  {
    id: "w-6",
    name: "Saeed Abdullah Al Muhairi",
    role: "Witness",
    linkedCases: [casesList[2], casesList[4]],
    status: "Declined",
    phone: "+971 54 567 8901",
    email: "saeed.muhairi@hotmail.com",
    statementStatus: "Draft",
    availabilityDates: "N/A",
    notes: "Declined to participate citing personal reasons. Was present during the meeting where termination decision was discussed. Consider applying for court summons if testimony is critical.",
  },
  {
    id: "w-7",
    name: "Eng. Noura Al Ketbi",
    role: "Expert",
    linkedCases: [casesList[3]],
    status: "Pending",
    phone: "+971 50 678 9012",
    email: "noura.ketbi@engineering.ae",
    statementStatus: "Draft",
    availabilityDates: "July 2026",
    notes: "Structural engineering expert. Engaged to provide technical assessment of construction defects in the disputed property. Report expected by June 30, 2026.",
  },
  {
    id: "w-8",
    name: "Abdullah Rashid Al Dhaheri",
    role: "Witness",
    linkedCases: [casesList[4]],
    status: "Confirmed",
    phone: "+971 55 789 0123",
    email: "a.dhaheri@orientlogistics.ae",
    statementStatus: "Notarized",
    availabilityDates: "June 1–20, 2026",
    notes: "Operations manager at Orient Logistics. Direct knowledge of the shipment delays and cargo damage claims. Statement notarized on May 15, 2026. All supporting documents (BOLs, damage reports) attached.",
  },
];

const mockQuestions: Record<string, string[]> = {
  Witness: [
    "Can you describe in your own words what you personally observed on the date in question?",
    "Were there any other individuals present during the events you witnessed? If so, who were they?",
    "Did you have any prior relationship with either of the parties involved in this dispute?",
    "Have you discussed your testimony with anyone other than the legal team representing the party that called you?",
    "Is there any document, photograph, or communication that corroborates what you have testified today?",
  ],
  Expert: [
    "What are your qualifications and experience that make you an expert in this particular field?",
    "What methodology did you use to arrive at the opinions expressed in your expert report?",
    "Are you aware of any alternative methodologies that could have been applied, and if so, why did you not use them?",
    "Have you previously provided expert testimony in similar cases, and if so, what were the outcomes?",
    "Were you provided with all the information you considered necessary to form your opinion, or were there gaps in the materials supplied to you?",
  ],
  Character: [
    "How long have you known the person on whose behalf you are testifying, and in what capacity?",
    "Can you describe this person's general reputation in the community or workplace?",
    "Have you ever witnessed this person acting in a manner inconsistent with the character traits you have described?",
    "Are you aware of any specific incidents that reflect positively or negatively on this person's character?",
    "Do you have any personal interest in the outcome of this case that might influence your testimony?",
  ],
};

const roleIcons: Record<WitnessRole, typeof User> = {
  Witness: User,
  Expert: Briefcase,
  Character: Users,
};

const statusConfig: Record<WitnessStatus, { color: string; icon: typeof CheckCircle }> = {
  Confirmed: { color: "bg-emerald-100 text-emerald-700", icon: CheckCircle },
  Pending: { color: "bg-amber-100 text-amber-700", icon: Clock },
  Declined: { color: "bg-red-100 text-red-700", icon: XCircle },
};

const statementConfig: Record<StatementStatus, string> = {
  Draft: "bg-gray-100 text-gray-700",
  Signed: "bg-blue-100 text-blue-700",
  Notarized: "bg-emerald-100 text-emerald-700",
};

export default function WitnessManagerPage() {
  const [witnesses, setWitnesses] = useState<Witness[]>(initialWitnesses);
  const [searchQuery, setSearchQuery] = useState("");
  const [caseFilter, setCaseFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [questionsId, setQuestionsId] = useState<string | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [editingWitness, setEditingWitness] = useState<Witness | null>(null);
  const [isNewWitness, setIsNewWitness] = useState(false);

  const filteredWitnesses = witnesses.filter((w) => {
    const matchesSearch =
      searchQuery === "" ||
      w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.notes.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCase =
      caseFilter === "all" || w.linkedCases.some((c) => c.includes(caseFilter));
    const matchesStatus =
      statusFilter === "all" || w.status === statusFilter;
    return matchesSearch && matchesCase && matchesStatus;
  });

  const openAddDialog = () => {
    setEditingWitness({
      id: `w-new-${Date.now()}`,
      name: "",
      role: "Witness",
      linkedCases: [],
      status: "Pending",
      phone: "",
      email: "",
      statementStatus: "Draft",
      availabilityDates: "",
      notes: "",
    });
    setIsNewWitness(true);
    setEditDialogOpen(true);
  };

  const openEditDialog = (w: Witness) => {
    setEditingWitness({ ...w });
    setIsNewWitness(false);
    setEditDialogOpen(true);
  };

  const saveWitness = () => {
    if (!editingWitness || !editingWitness.name) return;
    if (isNewWitness) {
      setWitnesses([editingWitness, ...witnesses]);
    } else {
      setWitnesses(
        witnesses.map((w) =>
          w.id === editingWitness.id ? editingWitness : w
        )
      );
    }
    setEditDialogOpen(false);
    setEditingWitness(null);
  };

  const deleteWitness = (id: string) => {
    setWitnesses(witnesses.filter((w) => w.id !== id));
    setDeleteConfirmId(null);
  };

  const confirmedCount = witnesses.filter((w) => w.status === "Confirmed").length;
  const pendingCount = witnesses.filter((w) => w.status === "Pending").length;
  const declinedCount = witnesses.filter((w) => w.status === "Declined").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded flex items-center justify-center">
            <Users className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Witness Manager</h1>
            <p className="text-sm text-gray-500">
              Track and manage witnesses across all active cases
            </p>
          </div>
        </div>
        <Button
          onClick={openAddDialog}
          className="gap-2 bg-black hover:bg-gray-800 text-white"
        >
          <Plus className="w-4 h-4" />
          Add Witness
        </Button>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card className="border-black">
          <CardContent className="p-4">
            <p className="text-2xl font-bold">{witnesses.length}</p>
            <p className="text-xs text-gray-500">Total Witnesses</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-emerald-500" />
            <div>
              <p className="text-2xl font-bold">{confirmedCount}</p>
              <p className="text-xs text-gray-500">Confirmed</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-amber-500" />
            <div>
              <p className="text-2xl font-bold">{pendingCount}</p>
              <p className="text-xs text-gray-500">Pending</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            <div>
              <p className="text-2xl font-bold">{declinedCount}</p>
              <p className="text-xs text-gray-500">Declined</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search by witness name or notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={caseFilter} onValueChange={(v) => setCaseFilter(v ?? "all")}>
          <SelectTrigger className="w-60 h-10">
            <Filter className="w-4 h-4 text-gray-400" />
            <SelectValue placeholder="All Cases" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Cases</SelectItem>
            {casesList.map((c) => (
              <SelectItem key={c} value={c.split(" — ")[0]}>
                {c.split(" — ")[0]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? "all")}>
          <SelectTrigger className="w-40 h-10">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="Confirmed">Confirmed</SelectItem>
            <SelectItem value="Pending">Pending</SelectItem>
            <SelectItem value="Declined">Declined</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-3">
        {filteredWitnesses.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center">
              <Users className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">No witnesses match your filters</p>
            </CardContent>
          </Card>
        )}

        {filteredWitnesses.map((witness) => {
          const isExpanded = expandedId === witness.id;
          const showQuestions = questionsId === witness.id;
          const StatusIcon = statusConfig[witness.status].icon;
          const RoleIcon = roleIcons[witness.role];

          return (
            <Card
              key={witness.id}
              className={isExpanded ? "border-black" : ""}
            >
              <div
                className="flex items-center justify-between p-4 cursor-pointer"
                onClick={() =>
                  setExpandedId(isExpanded ? null : witness.id)
                }
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded bg-gray-100 flex items-center justify-center">
                    <RoleIcon className="w-4 h-4 text-gray-500" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-gray-900">
                        {witness.name}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {witness.role}
                      </Badge>
                      <Badge className={`text-[10px] ${statusConfig[witness.status].color}`}>
                        {witness.status}
                      </Badge>
                      <Badge className={`text-[10px] ${statementConfig[witness.statementStatus]}`}>
                        {witness.statementStatus}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {witness.linkedCases.map((c) => c.split(" — ")[0]).join(", ")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditDialog(witness);
                    }}
                  >
                    <Edit className="w-4 h-4 text-gray-400" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteConfirmId(witness.id);
                    }}
                  >
                    <Trash2 className="w-4 h-4 text-gray-400" />
                  </Button>
                  {isExpanded ? (
                    <ChevronUp className="w-5 h-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </div>
              </div>

              {isExpanded && (
                <CardContent className="pt-0 pb-4 px-4 space-y-4">
                  <div className="border-t pt-4 grid grid-cols-3 gap-4">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Phone className="w-4 h-4 text-gray-400" />
                      {witness.phone}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Mail className="w-4 h-4 text-gray-400" />
                      {witness.email}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      {witness.availabilityDates}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Briefcase className="w-4 h-4 text-gray-400" />
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Linked Cases
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {witness.linkedCases.map((c) => (
                        <Badge key={c} variant="outline" className="text-[10px]">
                          {c}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <StickyNote className="w-4 h-4 text-gray-400 mt-0.5" />
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {witness.notes}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={(e) => {
                        e.stopPropagation();
                        setQuestionsId(showQuestions ? null : witness.id);
                      }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Prepare Questions
                    </Button>
                  </div>

                  {showQuestions && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-gray-400" />
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                          Cross-Examination Questions ({witness.role})
                        </span>
                      </div>
                      {mockQuestions[witness.role].map((q, idx) => (
                        <div
                          key={idx}
                          className="p-3 bg-gray-50 rounded border border-gray-200 flex items-start gap-2"
                        >
                          <span className="text-xs font-semibold text-gray-400 mt-0.5 w-5 flex-shrink-0">
                            Q{idx + 1}
                          </span>
                          <p className="text-sm text-gray-700">{q}</p>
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

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isNewWitness ? "Add Witness" : "Edit Witness"}
            </DialogTitle>
          </DialogHeader>
          {editingWitness && (
            <div className="space-y-4 py-2">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Full Name
                </label>
                <Input
                  placeholder="e.g. Dr. Ahmed Al Suwaidi"
                  value={editingWitness.name}
                  onChange={(e) =>
                    setEditingWitness({ ...editingWitness, name: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Role
                  </label>
                  <Select
                    value={editingWitness.role}
                    onValueChange={(val) =>
                      setEditingWitness({
                        ...editingWitness,
                        role: (val ?? "witness") as WitnessRole,
                      })
                    }
                  >
                    <SelectTrigger className="w-full h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Witness">Witness</SelectItem>
                      <SelectItem value="Expert">Expert</SelectItem>
                      <SelectItem value="Character">Character</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Status
                  </label>
                  <Select
                    value={editingWitness.status}
                    onValueChange={(val) =>
                      setEditingWitness({
                        ...editingWitness,
                        status: (val ?? "pending") as WitnessStatus,
                      })
                    }
                  >
                    <SelectTrigger className="w-full h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Confirmed">Confirmed</SelectItem>
                      <SelectItem value="Pending">Pending</SelectItem>
                      <SelectItem value="Declined">Declined</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Phone
                  </label>
                  <Input
                    placeholder="+971 50 XXX XXXX"
                    value={editingWitness.phone}
                    onChange={(e) =>
                      setEditingWitness({ ...editingWitness, phone: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Email
                  </label>
                  <Input
                    placeholder="email@example.com"
                    value={editingWitness.email}
                    onChange={(e) =>
                      setEditingWitness({ ...editingWitness, email: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Statement Status
                  </label>
                  <Select
                    value={editingWitness.statementStatus}
                    onValueChange={(val) =>
                      setEditingWitness({
                        ...editingWitness,
                        statementStatus: (val ?? "draft") as StatementStatus,
                      })
                    }
                  >
                    <SelectTrigger className="w-full h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Draft">Draft</SelectItem>
                      <SelectItem value="Signed">Signed</SelectItem>
                      <SelectItem value="Notarized">Notarized</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Availability
                  </label>
                  <Input
                    placeholder="e.g. June 5–12, 2026"
                    value={editingWitness.availabilityDates}
                    onChange={(e) =>
                      setEditingWitness({
                        ...editingWitness,
                        availabilityDates: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Notes
                </label>
                <Textarea
                  placeholder="Add any relevant notes about this witness..."
                  value={editingWitness.notes}
                  onChange={(e) =>
                    setEditingWitness({ ...editingWitness, notes: e.target.value })
                  }
                  rows={3}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={saveWitness}
              disabled={!editingWitness?.name}
              className="bg-black hover:bg-gray-800 text-white"
            >
              {isNewWitness ? "Add Witness" : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteConfirmId !== null}
        onOpenChange={() => setDeleteConfirmId(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Witness</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600 py-2">
            Are you sure you want to remove this witness? This action cannot be
            undone.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteConfirmId(null)}
            >
              Cancel
            </Button>
            <Button
              onClick={() => deleteConfirmId && deleteWitness(deleteConfirmId)}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
