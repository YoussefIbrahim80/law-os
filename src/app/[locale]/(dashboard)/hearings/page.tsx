"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Plus,
  Calendar as CalendarIcon,
  List,
  Printer,
  Edit,
  Trash2,
  Eye,
  MessageSquare,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable } from "@/components/shared/data-table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Note {
  id: string;
  text: string;
  author: string;
  timestamp: string;
}

interface Hearing {
  id: string;
  case_file: string;
  case_subject: string;
  hearing_date: string;
  hall: string;
  type: string;
  decision: string;
  lawyer: string;
  needs: string;
  outcome: string;
  next_steps: string;
  notes: Note[];
}

const initialHearings: Hearing[] = [
  {
    id: "1",
    case_file: "2024/001",
    case_subject: "Property Dispute - Al Barsha",
    hearing_date: "2024-06-15",
    hall: "Hall 3",
    type: "Follow-up",
    decision: "Adjourned to expert report",
    lawyer: "Fatima Al Hashimi",
    needs: "",
    outcome: "Adjourned",
    next_steps: "Await expert report by July 2024",
    notes: [
      {
        id: "n1",
        text: "Judge requested additional documentation from both parties.",
        author: "Fatima Al Hashimi",
        timestamp: "2024-06-15 10:30",
      },
    ],
  },
  {
    id: "2",
    case_file: "2024/002",
    case_subject: "Employment Termination",
    hearing_date: "2024-06-15",
    hall: "Hall 7",
    type: "Plea",
    decision: "Pending",
    lawyer: "Omar Al Suwaidi",
    needs: "",
    outcome: "",
    next_steps: "",
    notes: [],
  },
  {
    id: "3",
    case_file: "2024/003",
    case_subject: "Commercial Fraud",
    hearing_date: "2024-06-16",
    hall: "Hall 1",
    type: "First Hearing",
    decision: "",
    lawyer: "Fatima Al Hashimi",
    needs: "Prepare initial statement",
    outcome: "",
    next_steps: "Prepare initial statement before hearing",
    notes: [],
  },
  {
    id: "4",
    case_file: "2024/004",
    case_subject: "Tenancy Eviction",
    hearing_date: "2024-06-17",
    hall: "Hall 5",
    type: "Judgment",
    decision: "Judgment in favor",
    lawyer: "Omar Al Suwaidi",
    needs: "",
    outcome: "Judgment in favor of client",
    next_steps: "File enforcement application",
    notes: [
      {
        id: "n2",
        text: "Client satisfied with the ruling. Proceeding to enforcement.",
        author: "Omar Al Suwaidi",
        timestamp: "2024-06-17 14:00",
      },
    ],
  },
];

const emptyHearing: Hearing = {
  id: "",
  case_file: "",
  case_subject: "",
  hearing_date: "",
  hall: "",
  type: "",
  decision: "",
  lawyer: "",
  needs: "",
  outcome: "",
  next_steps: "",
  notes: [],
};

export default function HearingsPage() {
  const t = useTranslations("hearings");
  const tCommon = useTranslations("common");
  const [hearings, setHearings] = useState<Hearing[]>(initialHearings);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editHearing, setEditHearing] = useState<Hearing | null>(null);
  const [deleteHearing, setDeleteHearing] = useState<Hearing | null>(null);
  const [viewHearing, setViewHearing] = useState<Hearing | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [formData, setFormData] = useState<Hearing>(emptyHearing);
  const [newNote, setNewNote] = useState("");

  const filteredHearings = hearings.filter(
    (h) =>
      h.case_subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      h.case_file.includes(searchQuery)
  );

  const handleAdd = () => {
    const caseMap: Record<string, string> = {
      "2024/001": "Property Dispute - Al Barsha",
      "2024/002": "Employment Termination",
      "2024/003": "Commercial Fraud",
    };
    const newHearing: Hearing = {
      ...formData,
      id: Date.now().toString(),
      case_subject: caseMap[formData.case_file] || formData.case_file,
    };
    setHearings((prev) => [...prev, newHearing]);
    setFormData(emptyHearing);
    setDialogOpen(false);
  };

  const handleEditSave = () => {
    if (!editHearing) return;
    setHearings((prev) =>
      prev.map((h) => (h.id === editHearing.id ? editHearing : h))
    );
    setEditHearing(null);
  };

  const handleDelete = (id: string) => {
    setHearings((prev) => prev.filter((h) => h.id !== id));
    setDeleteHearing(null);
  };

  const handleAddNote = (hearingId: string) => {
    if (!newNote.trim()) return;
    const note: Note = {
      id: Date.now().toString(),
      text: newNote.trim(),
      author: "Current User",
      timestamp: new Date().toLocaleString(),
    };
    setHearings((prev) =>
      prev.map((h) =>
        h.id === hearingId ? { ...h, notes: [...h.notes, note] } : h
      )
    );
    if (viewHearing && viewHearing.id === hearingId) {
      setViewHearing((prev) =>
        prev ? { ...prev, notes: [...prev.notes, note] } : prev
      );
    }
    setNewNote("");
  };

  const columns = [
    { key: "case_file", header: "Case #" },
    {
      key: "case_subject",
      header: "Subject",
      render: (item: Hearing) => (
        <div>
          <span className="font-medium">{item.case_subject}</span>
          <span className="block text-xs text-gray-400">
            Ref: {item.case_file}
          </span>
        </div>
      ),
    },
    { key: "hearing_date", header: t("hearingDate") },
    { key: "hall", header: t("hall") },
    {
      key: "type",
      header: t("hearingType"),
      render: (item: Hearing) => (
        <Badge variant="outline">{item.type}</Badge>
      ),
    },
    {
      key: "outcome",
      header: "Outcome",
      render: (item: Hearing) =>
        item.outcome ? (
          <span className="text-sm">{item.outcome}</span>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
    { key: "lawyer", header: t("assignedLawyer") },
    {
      key: "actions",
      header: tCommon("actions"),
      render: (item: Hearing) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              setViewHearing(item);
              setNewNote("");
            }}
          >
            <Eye className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setEditHearing({ ...item })}
          >
            <Edit className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-red-500"
            onClick={() => setDeleteHearing(item)}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  const todayHearings = hearings.filter(
    (h) => h.hearing_date === "2024-06-15"
  );

  const getHearingCountsPerDay = () => {
    const counts: Record<number, number> = {};
    hearings.forEach((h) => {
      const day = parseInt(h.hearing_date.split("-")[2]);
      if (!isNaN(day)) {
        counts[day] = (counts[day] || 0) + 1;
      }
    });
    return counts;
  };

  const dayCounts = getHearingCountsPerDay();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="w-4 h-4 me-2" />
            {t("printRoll")}
          </Button>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#000000] hover:bg-[#111111]">
                <Plus className="w-4 h-4 me-2" />
                {t("newHearing")}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{t("newHearing")}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Case</Label>
                  <Select
                    value={formData.case_file}
                    onValueChange={(v) =>
                      setFormData({ ...formData, case_file: v ?? "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select case" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2024/001">
                        2024/001 - Property Dispute
                      </SelectItem>
                      <SelectItem value="2024/002">
                        2024/002 - Employment
                      </SelectItem>
                      <SelectItem value="2024/003">
                        2024/003 - Commercial Fraud
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{t("hearingDate")}</Label>
                    <Input
                      type="date"
                      value={formData.hearing_date}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          hearing_date: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("hall")}</Label>
                    <Input
                      placeholder="Hall 3"
                      value={formData.hall}
                      onChange={(e) =>
                        setFormData({ ...formData, hall: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>{t("hearingType")}</Label>
                  <Select
                    value={formData.type}
                    onValueChange={(v) =>
                      setFormData({ ...formData, type: v ?? "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="First Hearing">
                        First Hearing
                      </SelectItem>
                      <SelectItem value="Follow-up">Follow-up</SelectItem>
                      <SelectItem value="Plea">Plea</SelectItem>
                      <SelectItem value="Judgment">Judgment</SelectItem>
                      <SelectItem value="Expert Session">
                        Expert Session
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("assignedLawyer")}</Label>
                  <Select
                    value={formData.lawyer}
                    onValueChange={(v) =>
                      setFormData({ ...formData, lawyer: v ?? "" })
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
                <div className="space-y-2">
                  <Label>{t("needs")}</Label>
                  <Textarea
                    rows={2}
                    value={formData.needs}
                    onChange={(e) =>
                      setFormData({ ...formData, needs: e.target.value })
                    }
                  />
                </div>
                <Button
                  className="w-full bg-[#000000] hover:bg-[#111111]"
                  onClick={handleAdd}
                >
                  {tCommon("save")}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs defaultValue="list">
        <TabsList>
          <TabsTrigger value="list">
            <List className="w-4 h-4 me-1" />
            {t("list")}
          </TabsTrigger>
          <TabsTrigger value="calendar">
            <CalendarIcon className="w-4 h-4 me-1" />
            {t("calendar")}
          </TabsTrigger>
          <TabsTrigger value="roll">{t("dailyRoll")}</TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="mt-6">
          <Card>
            <CardContent className="p-6">
              <DataTable
                columns={columns}
                data={filteredHearings}
                onSearch={setSearchQuery}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="calendar" className="mt-6">
          <Card>
            <CardContent className="p-6">
              <div className="grid grid-cols-7 gap-2 text-center text-sm">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                  (day) => (
                    <div
                      key={day}
                      className="font-medium text-gray-500 py-2"
                    >
                      {day}
                    </div>
                  )
                )}
                {Array.from({ length: 30 }, (_, i) => {
                  const dayNum = i + 1;
                  const count = dayCounts[dayNum] || 0;
                  return (
                    <div
                      key={i}
                      className={`p-2 rounded-lg border min-h-[60px] text-start ${
                        count > 0
                          ? "bg-gray-50 border-[#000000]"
                          : "border-gray-100"
                      }`}
                    >
                      <span className="text-xs font-medium">{dayNum}</span>
                      {count > 0 && (
                        <div className="mt-1">
                          <div className="text-[10px] bg-[#000000] text-white px-1 rounded">
                            {count} hearing{count > 1 ? "s" : ""}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roll" className="mt-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>{t("dailyRoll")} - June 15, 2024</CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
              >
                <Printer className="w-4 h-4 me-2" />
                {t("printRoll")}
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {todayHearings.length === 0 && (
                  <p className="text-center text-gray-400 py-8">
                    No hearings scheduled for today
                  </p>
                )}
                {todayHearings.map((hearing, idx) => (
                  <div
                    key={hearing.id}
                    className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#000000] text-white flex items-center justify-center text-sm font-bold shrink-0">
                      {idx + 1}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">
                            {hearing.case_file} - {hearing.case_subject}
                          </p>
                          <span className="text-xs text-gray-400">
                            Case Ref: {hearing.case_file}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{hearing.type}</Badge>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => {
                              setViewHearing(hearing);
                              setNewNote("");
                            }}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="flex gap-4 mt-1 text-sm text-gray-500">
                        <span>{hearing.hall}</span>
                        <span>{hearing.lawyer}</span>
                      </div>
                      {hearing.outcome && (
                        <p className="text-sm text-gray-600 mt-1">
                          Outcome: {hearing.outcome}
                        </p>
                      )}
                      {hearing.next_steps && (
                        <p className="text-sm text-gray-500 mt-0.5">
                          Next Steps: {hearing.next_steps}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* View Hearing Dialog */}
      <Dialog
        open={!!viewHearing}
        onOpenChange={(open) => !open && setViewHearing(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Hearing Details</DialogTitle>
          </DialogHeader>
          {viewHearing && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-500">Case Reference</p>
                  <p className="font-medium">
                    {viewHearing.case_file} — {viewHearing.case_subject}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Hearing Date</p>
                  <p className="font-medium">{viewHearing.hearing_date}</p>
                </div>
                <div>
                  <p className="text-gray-500">Hall</p>
                  <p className="font-medium">{viewHearing.hall}</p>
                </div>
                <div>
                  <p className="text-gray-500">Type</p>
                  <Badge variant="outline">{viewHearing.type}</Badge>
                </div>
                <div>
                  <p className="text-gray-500">Assigned Lawyer</p>
                  <p className="font-medium">{viewHearing.lawyer}</p>
                </div>
                <div>
                  <p className="text-gray-500">Decision</p>
                  <p className="font-medium">
                    {viewHearing.decision || "—"}
                  </p>
                </div>
              </div>

              <div className="border-t pt-4 space-y-3">
                <h4 className="font-semibold text-sm">Outcome</h4>
                <p className="text-sm text-gray-700 bg-gray-50 rounded-lg p-3">
                  {viewHearing.outcome || "No outcome recorded yet."}
                </p>
              </div>

              <div className="border-t pt-4 space-y-3">
                <h4 className="font-semibold text-sm">Next Steps</h4>
                <p className="text-sm text-gray-700 bg-gray-50 rounded-lg p-3">
                  {viewHearing.next_steps || "No next steps defined."}
                </p>
              </div>

              {viewHearing.needs && (
                <div className="border-t pt-4 space-y-3">
                  <h4 className="font-semibold text-sm">Needs</h4>
                  <p className="text-sm text-gray-700 bg-gray-50 rounded-lg p-3">
                    {viewHearing.needs}
                  </p>
                </div>
              )}

              <div className="border-t pt-4 space-y-3">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  <h4 className="font-semibold text-sm">
                    Notes ({viewHearing.notes.length})
                  </h4>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {viewHearing.notes.length === 0 && (
                    <p className="text-sm text-gray-400 py-2">
                      No notes yet.
                    </p>
                  )}
                  {viewHearing.notes.map((note) => (
                    <div
                      key={note.id}
                      className="bg-gray-50 rounded-lg p-3 text-sm"
                    >
                      <p>{note.text}</p>
                      <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-400">
                        <span className="font-medium">{note.author}</span>
                        <span>·</span>
                        <span>{note.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="Add a note..."
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleAddNote(viewHearing.id);
                      }
                    }}
                  />
                  <Button
                    size="icon"
                    className="bg-[#000000] hover:bg-[#111111] shrink-0"
                    onClick={() => handleAddNote(viewHearing.id)}
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog
        open={!!editHearing}
        onOpenChange={(open) => !open && setEditHearing(null)}
      >
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Hearing</DialogTitle>
          </DialogHeader>
          {editHearing && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("hearingDate")}</Label>
                  <Input
                    type="date"
                    value={editHearing.hearing_date}
                    onChange={(e) =>
                      setEditHearing({
                        ...editHearing,
                        hearing_date: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t("hall")}</Label>
                  <Input
                    value={editHearing.hall}
                    onChange={(e) =>
                      setEditHearing({
                        ...editHearing,
                        hall: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t("hearingType")}</Label>
                <Select
                  value={editHearing.type}
                  onValueChange={(v) =>
                    setEditHearing({ ...editHearing, type: v ?? "" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="First Hearing">
                      First Hearing
                    </SelectItem>
                    <SelectItem value="Follow-up">Follow-up</SelectItem>
                    <SelectItem value="Plea">Plea</SelectItem>
                    <SelectItem value="Judgment">Judgment</SelectItem>
                    <SelectItem value="Expert Session">
                      Expert Session
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("decision")}</Label>
                <Input
                  value={editHearing.decision}
                  onChange={(e) =>
                    setEditHearing({
                      ...editHearing,
                      decision: e.target.value,
                    })
                  }
                  placeholder="Enter decision..."
                />
              </div>
              <div className="space-y-2">
                <Label>Outcome</Label>
                <Textarea
                  rows={2}
                  value={editHearing.outcome}
                  onChange={(e) =>
                    setEditHearing({
                      ...editHearing,
                      outcome: e.target.value,
                    })
                  }
                  placeholder="Enter hearing outcome..."
                />
              </div>
              <div className="space-y-2">
                <Label>Next Steps</Label>
                <Textarea
                  rows={2}
                  value={editHearing.next_steps}
                  onChange={(e) =>
                    setEditHearing({
                      ...editHearing,
                      next_steps: e.target.value,
                    })
                  }
                  placeholder="Enter next steps..."
                />
              </div>
              <div className="space-y-2">
                <Label>{t("assignedLawyer")}</Label>
                <Select
                  value={editHearing.lawyer}
                  onValueChange={(v) =>
                    setEditHearing({ ...editHearing, lawyer: v ?? "" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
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
              <div className="space-y-2">
                <Label>{t("needs")}</Label>
                <Textarea
                  rows={2}
                  value={editHearing.needs}
                  onChange={(e) =>
                    setEditHearing({
                      ...editHearing,
                      needs: e.target.value,
                    })
                  }
                />
              </div>
              <div className="flex gap-3">
                <Button
                  className="flex-1 bg-[#000000] hover:bg-[#111111]"
                  onClick={handleEditSave}
                >
                  {tCommon("save")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setEditHearing(null)}
                >
                  {tCommon("cancel")}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog
        open={!!deleteHearing}
        onOpenChange={(open) => !open && setDeleteHearing(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Hearing</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            Are you sure you want to delete this hearing for case{" "}
            <strong>{deleteHearing?.case_file}</strong>?
          </p>
          <div className="flex gap-3 mt-4">
            <Button
              variant="destructive"
              className="flex-1"
              onClick={() =>
                deleteHearing && handleDelete(deleteHearing.id)
              }
            >
              Delete
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setDeleteHearing(null)}
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
