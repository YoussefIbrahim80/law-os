"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Plus, Eye, Edit, Trash2, MessageSquare, Download, Loader2 } from "lucide-react";
import { exportToCSV } from "@/lib/local-storage";
import { createClient } from "@/lib/supabase/client";
import {
  getLookups,
  getClients,
  localizedName,
  type LookupOption,
  type ClientOption,
} from "@/lib/supabase/queries";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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

interface CaseNote {
  id: string;
  text: string;
  author_id: string | null;
  created_at: string;
}

interface CaseRow {
  id: string;
  file_number: string;
  subject: string;
  status: string;
  filing_date: string | null;
  case_type_id: string | null;
  court_id: string | null;
  caseTypeName: string;
  courtName: string;
  clientId: string | null;
  clientName: string;
}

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
  const tStatus = useTranslations("cases.statuses");
  const statusLabel = (s: string) => (tStatus.has(s) ? tStatus(s) : s.replace(/_/g, " "));
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  const supabase = createClient();

  const [cases, setCases] = useState<CaseRow[]>([]);
  const [caseTypes, setCaseTypes] = useState<LookupOption[]>([]);
  const [courts, setCourts] = useState<LookupOption[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [editCase, setEditCase] = useState<CaseRow | null>(null);
  const [deleteCase, setDeleteCase] = useState<CaseRow | null>(null);
  const [viewCase, setViewCase] = useState<CaseRow | null>(null);
  const [viewNotes, setViewNotes] = useState<CaseNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [newNoteText, setNewNoteText] = useState("");
  const [saving, setSaving] = useState(false);

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [{ data: caseData, error: caseErr }, { data: partyData, error: partyErr }, clientList] =
        await Promise.all([
          supabase
            .from("cases")
            .select(
              "id, file_number, subject, status, filing_date, case_type_id, court_id, case_type:case_type_id(name_en,name_ar), court:court_id(name_en,name_ar)"
            )
            .order("created_at", { ascending: false }),
          supabase.from("case_parties").select("case_id, party_id").eq("party_type", "client"),
          getClients(supabase),
        ]);

      if (caseErr) throw caseErr;
      if (partyErr) throw partyErr;

      const clientById = new Map(clientList.map((c) => [c.id, c]));
      const clientByCase = new Map<string, string>();
      (partyData ?? []).forEach((p) => {
        if (!clientByCase.has(p.case_id)) clientByCase.set(p.case_id, p.party_id);
      });

      const rows: CaseRow[] = (caseData ?? []).map((c) => {
        const clientId = clientByCase.get(c.id) ?? null;
        const client = clientId ? clientById.get(clientId) : null;
        const ct = Array.isArray(c.case_type) ? c.case_type[0] : c.case_type;
        const court = Array.isArray(c.court) ? c.court[0] : c.court;
        return {
          id: c.id,
          file_number: c.file_number,
          subject: c.subject,
          status: c.status,
          filing_date: c.filing_date,
          case_type_id: c.case_type_id,
          court_id: c.court_id,
          caseTypeName: localizedName(ct, locale),
          courtName: localizedName(court, locale),
          clientId,
          clientName: client ? localizedName(client, locale) : "",
        };
      });

      setClients(clientList);
      setCases(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load cases");
    } finally {
      setLoading(false);
    }
  }, [supabase, locale]);

  useEffect(() => {
    loadCases();
    getLookups(supabase)
      .then(({ caseTypes, courts }) => {
        setCaseTypes(caseTypes);
        setCourts(courts);
      })
      .catch(() => {});
  }, [loadCases, supabase]);

  // Load notes for the case being viewed.
  useEffect(() => {
    if (!viewCase) {
      setViewNotes([]);
      return;
    }
    setNotesLoading(true);
    supabase
      .from("case_notes")
      .select("id, text, author_id, created_at")
      .eq("case_id", viewCase.id)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        setViewNotes(data ?? []);
        setNotesLoading(false);
      });
  }, [viewCase, supabase]);

  const filteredCases = cases.filter(
    (c) =>
      c.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.file_number.includes(searchQuery) ||
      c.clientName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDelete = async (id: string) => {
    const { error: delErr } = await supabase.from("cases").delete().eq("id", id);
    if (delErr) {
      setError(delErr.message);
    } else {
      setCases((prev) => prev.filter((c) => c.id !== id));
    }
    setDeleteCase(null);
  };

  const handleEditSave = async () => {
    if (!editCase) return;
    setSaving(true);
    const { error: upErr } = await supabase
      .from("cases")
      .update({
        file_number: editCase.file_number,
        subject: editCase.subject,
        case_type_id: editCase.case_type_id,
        court_id: editCase.court_id,
        status: editCase.status,
        filing_date: editCase.filing_date || null,
      })
      .eq("id", editCase.id);

    if (upErr) {
      setError(upErr.message);
      setSaving(false);
      return;
    }

    // Update the client link via case_parties (replace any existing client party).
    const { error: partyDelErr } = await supabase
      .from("case_parties")
      .delete()
      .eq("case_id", editCase.id)
      .eq("party_type", "client");

    if (partyDelErr) {
      setError(partyDelErr.message);
      setSaving(false);
      return;
    }

    if (editCase.clientId) {
      const { error: partyInsErr } = await supabase.from("case_parties").insert({
        case_id: editCase.id,
        party_type: "client",
        party_id: editCase.clientId,
      });

      if (partyInsErr) {
        setError(partyInsErr.message);
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    setEditCase(null);
    await loadCases();
  };

  const handleStatusChange = async (caseId: string, newStatus: string) => {
    setCases((prev) => prev.map((c) => (c.id === caseId ? { ...c, status: newStatus } : c)));
    const { error: upErr } = await supabase.from("cases").update({ status: newStatus }).eq("id", caseId);
    if (upErr) {
      setError(upErr.message);
      await loadCases();
    }
  };

  const handleAddNote = async (caseId: string) => {
    if (!newNoteText.trim()) return;
    setSaving(true);
    const { data, error: noteErr } = await supabase
      .from("case_notes")
      .insert({ case_id: caseId, text: newNoteText.trim() })
      .select("id, text, author_id, created_at")
      .single();
    setSaving(false);
    if (noteErr) {
      setError(noteErr.message);
      return;
    }
    if (data) setViewNotes((prev) => [...prev, data]);
    setNewNoteText("");
  };

  // Base UI <SelectValue> needs an items map (value -> label) to show labels for id values.
  const caseTypeItems = Object.fromEntries(caseTypes.map((c) => [c.id, localizedName(c, locale)]));
  const courtItems = Object.fromEntries(courts.map((c) => [c.id, localizedName(c, locale)]));
  const clientItems = Object.fromEntries(clients.map((c) => [c.id, localizedName(c, locale)]));
  const statusItems = Object.fromEntries(statusOptions.map((s) => [s, statusLabel(s)]));

  const columns = [
    { key: "file_number", header: t("fileNumber") },
    { key: "subject", header: t("subject") },
    { key: "caseTypeName", header: t("caseType") },
    { key: "courtName", header: t("court") },
    {
      key: "status",
      header: t("caseStatus"),
      render: (item: CaseRow) => (
        <Select value={item.status} onValueChange={(v) => handleStatusChange(item.id, v ?? "")}>
          <SelectTrigger className="h-7 w-[140px] border-0 p-0 focus:ring-0">
            <Badge className={statusColors[item.status] || "bg-gray-100"}>
              {statusLabel(item.status)}
            </Badge>
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((s) => (
              <SelectItem key={s} value={s}>{statusLabel(s)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      ),
    },
    { key: "clientName", header: t("client") },
    { key: "filing_date", header: t("filingDate") },
    {
      key: "actions",
      header: tCommon("actions"),
      render: (item: CaseRow) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/${locale}/cases/${item.id}`}><Eye className="w-4 h-4" /></Link>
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
          <Button
            variant="outline"
            size="sm"
            disabled={cases.length === 0}
            onClick={() =>
              exportToCSV(
                cases.map((c) => ({
                  file_number: c.file_number,
                  subject: c.subject,
                  case_type: c.caseTypeName,
                  court: c.courtName,
                  status: c.status,
                  client: c.clientName,
                  filing_date: c.filing_date ?? "",
                })),
                "cases"
              )
            }
          >
            <Download className="w-4 h-4 me-2" /> {tCommon("exportCsv")}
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
          {loading ? (
            <div className="flex items-center justify-center py-16 text-gray-400">
              <Loader2 className="w-5 h-5 animate-spin me-2" /> {tCommon("loading")}
            </div>
          ) : error ? (
            <div className="text-center py-16">
              <p className="text-red-600 text-sm mb-3">{error}</p>
              <Button variant="outline" size="sm" onClick={loadCases}>{tCommon("retry")}</Button>
            </div>
          ) : cases.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-sm">{t("noCases")}</p>
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={filteredCases}
              onSearch={setSearchQuery}
              searchPlaceholder={`${tCommon("search")}...`}
            />
          )}
        </CardContent>
      </Card>

      {/* View Case Dialog */}
      <Dialog open={!!viewCase} onOpenChange={(open) => !open && setViewCase(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {t("caseDetails")} — {viewCase?.file_number}
            </DialogTitle>
          </DialogHeader>
          {viewCase && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">{t("subject")}</p>
                  <p className="font-medium mt-0.5">{viewCase.subject}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">{t("client")}</p>
                  <p className="font-medium mt-0.5">{viewCase.clientName || "—"}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">{t("caseType")}</p>
                  <p className="font-medium mt-0.5">{viewCase.caseTypeName || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">{t("court")}</p>
                  <p className="font-medium mt-0.5">{viewCase.courtName || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">{t("caseStatus")}</p>
                  <Badge className={`mt-0.5 ${statusColors[viewCase.status] || "bg-gray-100"}`}>
                    {statusLabel(viewCase.status)}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">{t("filingDate")}</p>
                <p className="font-medium mt-0.5">{viewCase.filing_date || "—"}</p>
              </div>

              <div className="border-t pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquare className="w-4 h-4" />
                  <h3 className="font-semibold text-sm">{t("notes")} ({viewNotes.length})</h3>
                </div>

                {notesLoading ? (
                  <p className="text-sm text-gray-400 italic">{tCommon("loading")}</p>
                ) : viewNotes.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">{t("noNotesYet")}</p>
                ) : (
                  <div className="space-y-2 mb-4 max-h-48 overflow-y-auto">
                    {viewNotes.map((note) => (
                      <div key={note.id} className="bg-gray-50 rounded-md p-3 border border-gray-100">
                        <p className="text-sm">{note.text}</p>
                        <span className="text-xs text-gray-400">
                          {new Date(note.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <Input
                    placeholder={t("addNotePlaceholder")}
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") handleAddNote(viewCase.id); }}
                  />
                  <Button
                    className="bg-[#000000] hover:bg-[#111111] shrink-0"
                    disabled={saving}
                    onClick={() => handleAddNote(viewCase.id)}
                  >
                    {t("addNote")}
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
          <DialogHeader><DialogTitle>{t("editCase")}</DialogTitle></DialogHeader>
          {editCase && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("fileNumber")}</Label>
                  <Input value={editCase.file_number} onChange={(e) => setEditCase({ ...editCase, file_number: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("caseType")}</Label>
                  <Select items={caseTypeItems} value={editCase.case_type_id ?? ""} onValueChange={(v) => setEditCase({ ...editCase, case_type_id: v ?? null })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {caseTypes.map((ct) => (
                        <SelectItem key={ct.id} value={ct.id}>{localizedName(ct, locale)}</SelectItem>
                      ))}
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
                  <Select items={clientItems} value={editCase.clientId ?? ""} onValueChange={(v) => setEditCase({ ...editCase, clientId: v ?? null })}>
                    <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                    <SelectContent>
                      {clients.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{localizedName(c, locale)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("caseStatus")}</Label>
                  <Select items={statusItems} value={editCase.status} onValueChange={(v) => setEditCase({ ...editCase, status: v ?? "" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((s) => (
                        <SelectItem key={s} value={s}>{statusLabel(s)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("court")}</Label>
                  <Select items={courtItems} value={editCase.court_id ?? ""} onValueChange={(v) => setEditCase({ ...editCase, court_id: v ?? null })}>
                    <SelectTrigger><SelectValue placeholder="Select court" /></SelectTrigger>
                    <SelectContent>
                      {courts.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{localizedName(c, locale)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("filingDate")}</Label>
                  <Input type="date" value={editCase.filing_date ?? ""} onChange={(e) => setEditCase({ ...editCase, filing_date: e.target.value })} />
                </div>
              </div>
              <DialogFooter className="gap-3 sm:gap-3">
                <Button className="flex-1 bg-[#000000] hover:bg-[#111111]" disabled={saving} onClick={handleEditSave}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : tCommon("save")}
                </Button>
                <Button variant="outline" onClick={() => setEditCase(null)}>{tCommon("cancel")}</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteCase} onOpenChange={(open) => !open && setDeleteCase(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{t("deleteCase")}</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">
            {t("deleteConfirm", { fileNumber: deleteCase?.file_number ?? "" })}
          </p>
          <p className="text-sm text-red-600 mt-2">
            {t("deleteCascadeWarning")}
          </p>
          <DialogFooter className="gap-3 sm:gap-3 mt-4">
            <Button variant="destructive" className="flex-1" onClick={() => deleteCase && handleDelete(deleteCase.id)}>
              {tCommon("delete")}
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteCase(null)}>
              {tCommon("cancel")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
