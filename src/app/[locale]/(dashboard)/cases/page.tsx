"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Plus, Eye, Edit, Trash2, MessageSquare, ChevronDown, ChevronUp, Download } from "lucide-react";
import { loadFromStorage, saveToStorage, exportToCSV } from "@/lib/local-storage";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable } from "@/components/shared/data-table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

interface Case {
  id: string;
  file_number: string;
  subject: string;
  case_type: string;
  court: string;
  status: string;
  filing_date: string;
  client: string;
  notes: Note[];
}

const clientOptions = [
  "Mohammed Al Rashid",
  "Sarah Holdings LLC",
  "Dubai Trade Co.",
  "Deyaar Development",
  "Al Noor Insurance",
];

const initialCases: Case[] = [
  { id: "1", file_number: "2024/001", subject: "Property Dispute - Al Barsha Villa", case_type: "Real Estate", court: "Civil Court of First Instance", status: "open", filing_date: "2024-01-15", client: "Mohammed Al Rashid", notes: [{ id: "n1", text: "Initial consultation completed. Client provided property documents.", author: "Ahmed K.", timestamp: "2024-01-15 09:30" }] },
  { id: "2", file_number: "2024/002", subject: "Employment Contract Termination", case_type: "Labor", court: "Labor Court", status: "in_progress", filing_date: "2024-02-20", client: "Sarah Holdings LLC", notes: [] },
  { id: "3", file_number: "2024/003", subject: "Commercial Fraud Claim", case_type: "Commercial", court: "Commercial Court", status: "pending_hearing", filing_date: "2024-03-10", client: "Dubai Trade Co.", notes: [{ id: "n2", text: "Court hearing scheduled for next week.", author: "Fatima M.", timestamp: "2024-03-12 14:00" }] },
  { id: "4", file_number: "2024/004", subject: "Tenancy Eviction - Deyaar Building 5", case_type: "Real Estate", court: "Real Estate Court", status: "pending_judgment", filing_date: "2024-03-25", client: "Deyaar Development", notes: [] },
  { id: "5", file_number: "2024/005", subject: "Insurance Claim Dispute", case_type: "Civil", court: "Civil Court of Appeal", status: "appealed", filing_date: "2024-04-05", client: "Al Noor Insurance", notes: [] },
];

const statusColors: Record<string, string> = {
  open: "bg-blue-100 text-blue-700",
  in_progress: "bg-yellow-100 text-yellow-700",
  pending_hearing: "bg-orange-100 text-orange-700",
  pending_judgment: "bg-purple-100 text-purple-700",
  appealed: "bg-red-100 text-red-700",
  closed_won: "bg-green-100 text-green-700",
  closed_lost: "bg-gray-100 text-gray-700",
};

const statusOptions = ["open", "in_progress", "pending_hearing", "pending_judgment", "appealed", "closed_won", "closed_lost"];

export default function CasesPage() {
  const t = useTranslations("cases");
  const tCommon = useTranslations("common");
  const pathname = usePathname();
  const locale = pathname.split("/")[1];
  const [searchQuery, setSearchQuery] = useState("");
  const [cases, setCases] = useState<Case[]>(() => loadFromStorage("cases", initialCases));
  const [editCase, setEditCase] = useState<Case | null>(null);
  const [deleteCase, setDeleteCase] = useState<Case | null>(null);
  const [viewCase, setViewCase] = useState<Case | null>(null);
  const [newNoteText, setNewNoteText] = useState("");
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);

  useEffect(() => { saveToStorage("cases", cases); }, [cases]);

  const filteredCases = cases.filter(
    (c) =>
      c.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.file_number.includes(searchQuery) ||
      c.client.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDelete = (id: string) => {
    setCases((prev) => prev.filter((c) => c.id !== id));
    setDeleteCase(null);
  };

  const handleEditSave = () => {
    if (!editCase) return;
    setCases((prev) => prev.map((c) => (c.id === editCase.id ? editCase : c)));
    setEditCase(null);
  };

  const handleStatusChange = (caseId: string, newStatus: string) => {
    setCases((prev) => prev.map((c) => (c.id === caseId ? { ...c, status: newStatus } : c)));
  };

  const handleAddNote = (caseId: string) => {
    if (!newNoteText.trim()) return;
    const note: Note = {
      id: Date.now().toString(),
      text: newNoteText.trim(),
      author: "Current User",
      timestamp: new Date().toLocaleString(),
    };
    setCases((prev) =>
      prev.map((c) => (c.id === caseId ? { ...c, notes: [...c.notes, note] } : c))
    );
    if (viewCase && viewCase.id === caseId) {
      setViewCase({ ...viewCase, notes: [...viewCase.notes, note] });
    }
    setNewNoteText("");
  };

  const columns = [
    { key: "file_number", header: t("fileNumber") },
    { key: "subject", header: t("subject") },
    { key: "case_type", header: t("caseType") },
    { key: "court", header: t("court") },
    {
      key: "status",
      header: t("caseStatus"),
      render: (item: Case) => (
        <Select value={item.status} onValueChange={(v) => handleStatusChange(item.id, v ?? "")}>
          <SelectTrigger className="h-7 w-[140px] border-0 p-0 focus:ring-0">
            <Badge className={statusColors[item.status] || "bg-gray-100"}>
              {item.status.replace(/_/g, " ")}
            </Badge>
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((s) => (
              <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      ),
    },
    { key: "client", header: t("client") },
    { key: "filing_date", header: t("filingDate") },
    {
      key: "actions",
      header: tCommon("actions"),
      render: (item: Case) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => { setViewCase(item); setNewNoteText(""); }}>
            <Eye className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setEditCase({ ...item })}>
            <Edit className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" className="text-red-500" onClick={() => setDeleteCase(item)}>
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToCSV(cases.map(({ notes, ...rest }) => rest), "cases")}>
            <Download className="w-4 h-4 me-2" /> Export CSV
          </Button>
          <Button asChild className="bg-[#000000] hover:bg-[#111111]">
            <Link href={`/${locale}/cases/new`}>
              <Plus className="w-4 h-4 me-2" />
              {t("newCase")}
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <DataTable
            columns={columns}
            data={filteredCases}
            onSearch={setSearchQuery}
            searchPlaceholder={`${tCommon("search")}...`}
          />
        </CardContent>
      </Card>

      {/* View Case Dialog */}
      <Dialog open={!!viewCase} onOpenChange={(open) => !open && setViewCase(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Case Details — {viewCase?.file_number}
            </DialogTitle>
          </DialogHeader>
          {viewCase && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Subject</p>
                  <p className="font-medium mt-0.5">{viewCase.subject}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Client</p>
                  <p className="font-medium mt-0.5">{viewCase.client}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Type</p>
                  <p className="font-medium mt-0.5">{viewCase.case_type}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Court</p>
                  <p className="font-medium mt-0.5">{viewCase.court}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Status</p>
                  <Badge className={`mt-0.5 ${statusColors[viewCase.status] || "bg-gray-100"}`}>
                    {viewCase.status.replace(/_/g, " ")}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Filing Date</p>
                <p className="font-medium mt-0.5">{viewCase.filing_date}</p>
              </div>

              <div className="border-t pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquare className="w-4 h-4" />
                  <h3 className="font-semibold text-sm">Notes ({viewCase.notes.length})</h3>
                </div>

                {viewCase.notes.length === 0 && (
                  <p className="text-sm text-gray-400 italic">No notes yet.</p>
                )}

                <div className="space-y-2 mb-4 max-h-48 overflow-y-auto">
                  {viewCase.notes.map((note) => (
                    <div key={note.id} className="bg-gray-50 rounded-md p-3 border border-gray-100">
                      <p className="text-sm">{note.text}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-xs text-gray-500">{note.author}</span>
                        <span className="text-xs text-gray-400">·</span>
                        <span className="text-xs text-gray-400">{note.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <Input
                    placeholder="Add a note..."
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") handleAddNote(viewCase.id); }}
                  />
                  <Button
                    className="bg-[#000000] hover:bg-[#111111] shrink-0"
                    onClick={() => handleAddNote(viewCase.id)}
                  >
                    Add Note
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editCase} onOpenChange={(open) => !open && setEditCase(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Case</DialogTitle></DialogHeader>
          {editCase && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("fileNumber")}</Label>
                  <Input value={editCase.file_number} onChange={(e) => setEditCase({ ...editCase, file_number: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("caseType")}</Label>
                  <Select value={editCase.case_type} onValueChange={(v) => setEditCase({ ...editCase, case_type: v ?? "" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Real Estate">Real Estate</SelectItem>
                      <SelectItem value="Labor">Labor</SelectItem>
                      <SelectItem value="Commercial">Commercial</SelectItem>
                      <SelectItem value="Civil">Civil</SelectItem>
                      <SelectItem value="Criminal">Criminal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t("subject")}</Label>
                <Input value={editCase.subject} onChange={(e) => setEditCase({ ...editCase, subject: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("client")}</Label>
                  <Select value={editCase.client} onValueChange={(v) => setEditCase({ ...editCase, client: v ?? "" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {clientOptions.map((c) => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("caseStatus")}</Label>
                  <Select value={editCase.status} onValueChange={(v) => setEditCase({ ...editCase, status: v ?? "" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((s) => (
                        <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("court")}</Label>
                  <Input value={editCase.court} onChange={(e) => setEditCase({ ...editCase, court: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("filingDate")}</Label>
                  <Input type="date" value={editCase.filing_date} onChange={(e) => setEditCase({ ...editCase, filing_date: e.target.value })} />
                </div>
              </div>
              <DialogFooter className="gap-3 sm:gap-3">
                <Button className="flex-1 bg-[#000000] hover:bg-[#111111]" onClick={handleEditSave}>{tCommon("save")}</Button>
                <Button variant="outline" onClick={() => setEditCase(null)}>{tCommon("cancel")}</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteCase} onOpenChange={(open) => !open && setDeleteCase(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Case</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">
            Are you sure you want to delete case <strong>{deleteCase?.file_number}</strong>? This action cannot be undone.
          </p>
          <DialogFooter className="gap-3 sm:gap-3 mt-4">
            <Button variant="destructive" className="flex-1" onClick={() => deleteCase && handleDelete(deleteCase.id)}>
              Delete
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteCase(null)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
