"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Plus, Edit, Trash2, Eye, MessageSquare, Download, Loader2 } from "lucide-react";
import { exportToCSV } from "@/lib/local-storage";
import { createClient } from "@/lib/supabase/client";
import { localizedName } from "@/lib/supabase/queries";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

interface ClientNote {
  id: string;
  text: string;
  created_at: string;
}

interface RelatedCase {
  id: string;
  file_number: string;
  subject: string;
  status: string;
}

interface Client {
  id: string;
  name_en: string;
  name_ar: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  portal_access: boolean;
  related_cases: RelatedCase[];
}

const emptyForm = {
  name_en: "",
  name_ar: "",
  contact_person: "",
  phone: "",
  email: "",
  address: "",
  portal_access: false,
};

const statusColors: Record<string, string> = {
  open: "bg-blue-100 text-blue-700",
  in_progress: "bg-yellow-100 text-yellow-700",
  pending_hearing: "bg-orange-100 text-orange-700",
  pending_judgment: "bg-purple-100 text-purple-700",
  appealed: "bg-red-100 text-red-700",
  closed_won: "bg-green-100 text-green-700",
  closed_lost: "bg-gray-100 text-gray-700",
};

export default function ClientsPage() {
  const t = useTranslations("clients");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("cases.statuses");
  const statusLabel = (s: string) => (tStatus.has(s) ? tStatus(s) : s.replace(/_/g, " "));
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  const supabase = createClient();

  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({ ...emptyForm });
  const [editClient, setEditClient] = useState<Client | null>(null);
  const [viewClient, setViewClient] = useState<Client | null>(null);
  const [deleteClient, setDeleteClient] = useState<Client | null>(null);
  // TAGGED with the client it was counted for and read derived, so a stale count from a previously-opened
  // confirm can never be shown against a different client (and the effect needs no synchronous clear).
  const [deleteImpact, setDeleteImpact] = useState<{
    clientId: string;
    /** null = the count could not be read. A number that was never fetched must not render as 0 in front of
     *  an irreversible cascade — "and 0 steps" is a reassurance, not a blank. */
    onboardings: number | null;
    steps: number | null;
    notes: number | null;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  // TAGGED with the client the rows belong to, rather than a bare array plus a boolean. Two things fall out
  // of that: `notesLoading` becomes DERIVED (no setState in the effect body, which is what
  // react-hooks/set-state-in-effect flags), and a slow response for a previously-opened client can no longer
  // render under the current one — it simply does not match the tag.
  const [viewNotes, setViewNotes] = useState<{ clientId: string; rows: ClientNote[] } | null>(null);
  const notes = viewClient && viewNotes?.clientId === viewClient.id ? viewNotes.rows : null;
  const notesLoading = !!viewClient && notes === null;
  const [newNoteText, setNewNoteText] = useState("");

  // Split so that the READ writes no state and the state write does no reading. The mount effect can then
  // run without a synchronous state update in its body — every write lands in a promise callback, which is
  // the shape React wants for fetch-on-mount (react-hooks/set-state-in-effect).
  const fetchClients = useCallback(async () => {
    const [{ data: clientData, error: cErr }, { data: partyData, error: pErr }, { data: caseData, error: caseErr }] =
      await Promise.all([
        supabase
          .from("clients")
          .select("id, name_en, name_ar, contact_person, phone, email, address, portal_access")
          .order("name_en", { ascending: true }),
        supabase.from("case_parties").select("case_id, party_id").eq("party_type", "client"),
        supabase.from("cases").select("id, file_number, subject, status"),
      ]);
    if (cErr) throw cErr;
    if (pErr) throw pErr;
    if (caseErr) throw caseErr;

    const caseById = new Map((caseData ?? []).map((c) => [c.id, c]));
    const casesByClient = new Map<string, RelatedCase[]>();
    (partyData ?? []).forEach((p) => {
      const c = caseById.get(p.case_id);
      if (!c) return;
      const list = casesByClient.get(p.party_id) ?? [];
      list.push(c);
      casesByClient.set(p.party_id, list);
    });

    return (clientData ?? []).map((c) => ({
      id: c.id,
      name_en: c.name_en,
      name_ar: c.name_ar ?? "",
      contact_person: c.contact_person ?? "",
      phone: c.phone ?? "",
      email: c.email ?? "",
      address: c.address ?? "",
      portal_access: c.portal_access ?? false,
      related_cases: casesByClient.get(c.id) ?? [],
    }));
  }, [supabase]);

  const applyClients = useCallback((rows: Client[]) => {
    setClients(rows);
    // Cleared on SUCCESS, not only in a prologue: the mount path has no prologue, so without this a failed
    // first load followed by a successful retry would keep its banner.
    setError(null);
  }, []);

  /** Imperative reload — the retry button and post-write refreshes, which DO want the spinner back. */
  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    return fetchClients()
      .then(applyClients)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load clients"))
      .finally(() => setLoading(false));
  }, [fetchClients, applyClients]);

  useEffect(() => {
    // Mount has nothing to set before the fetch: `loading` already starts true and `error` starts null.
    let cancelled = false;
    fetchClients()
      .then((rows) => {
        if (!cancelled) applyClients(rows);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load clients");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchClients, applyClients]);

  useEffect(() => {
    if (!viewClient) return;
    const clientId = viewClient.id;
    let cancelled = false;
    supabase
      .from("case_notes")
      .select("id, text, created_at")
      .eq("client_id", clientId)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (!cancelled) setViewNotes({ clientId, rows: data ?? [] });
      });
    return () => {
      cancelled = true;
    };
  }, [viewClient, supabase]);

  // What ELSE this delete destroys. `onboarding.client_id` is ON DELETE CASCADE, so removing a client also
  // removes their onboarding checklist and every step on it — work a colleague may have been part-way
  // through. Cascading is the right behaviour (a checklist without its client is meaningless), but it must
  // not be silent: the same lesson as the case-delete warning about invoices and payments.
  //
  // Counted only when the confirm opens, guarded against an out-of-order response, and left NULL on any
  // failure — a failed count must show no number rather than a reassuring "0".
  useEffect(() => {
    if (!deleteClient) return;
    let active = true;
    (async () => {
      const { data: obRows, error: obErr } = await supabase
        .from("onboarding")
        .select("id")
        .eq("client_id", deleteClient.id);
      if (!active) return;
      // case_notes.client_id is ON DELETE CASCADE too, so the notes this page lets you add are destroyed
      // by the same click. Counting only the checklist made the warning's enumeration incomplete.
      const { count: noteCount, error: noteErr } = await supabase
        .from("case_notes")
        .select("id", { count: "exact", head: true })
        .eq("client_id", deleteClient.id);
      if (!active) return;
      const notes = noteErr ? null : noteCount ?? 0;

      if (obErr || !obRows) {
        // Unknown, not zero. The dialog says so, because the cascade happens regardless.
        setDeleteImpact({ clientId: deleteClient.id, onboardings: null, steps: null, notes });
        return;
      }
      if (obRows.length === 0) {
        setDeleteImpact({ clientId: deleteClient.id, onboardings: 0, steps: 0, notes });
        return;
      }
      const { count, error: stepErr } = await supabase
        .from("onboarding_steps")
        .select("id", { count: "exact", head: true })
        .in(
          "onboarding_id",
          obRows.map((r) => r.id)
        );
      if (!active) return;
      setDeleteImpact({
        clientId: deleteClient.id,
        onboardings: obRows.length,
        steps: stepErr ? null : count ?? 0,
        notes,
      });
    })();
    return () => {
      active = false;
    };
  }, [deleteClient, supabase]);

  const filtered = clients.filter((c) =>
    (locale === "ar" ? c.name_ar || c.name_en : c.name_en).toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAdd = async () => {
    setSaving(true);
    const { error: insErr } = await supabase.from("clients").insert({
      name_en: formData.name_en,
      name_ar: formData.name_ar || null,
      contact_person: formData.contact_person || null,
      phone: formData.phone || null,
      email: formData.email || null,
      address: formData.address || null,
      portal_access: formData.portal_access,
    });
    setSaving(false);
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setFormData({ ...emptyForm });
    setDialogOpen(false);
    await load();
  };

  const handleEditSave = async () => {
    if (!editClient) return;
    setSaving(true);
    const { error: upErr } = await supabase
      .from("clients")
      .update({
        name_en: editClient.name_en,
        name_ar: editClient.name_ar || null,
        contact_person: editClient.contact_person || null,
        phone: editClient.phone || null,
        email: editClient.email || null,
        address: editClient.address || null,
        portal_access: editClient.portal_access,
      })
      .eq("id", editClient.id);
    setSaving(false);
    if (upErr) {
      setError(upErr.message);
      return;
    }
    setEditClient(null);
    await load();
  };

  const handleDelete = async (id: string) => {
    const { error: partyErr } = await supabase
      .from("case_parties")
      .delete()
      .eq("party_type", "client")
      .eq("party_id", id);
    if (partyErr) {
      setError(partyErr.message);
      return;
    }
    const { error: delErr } = await supabase.from("clients").delete().eq("id", id);
    if (delErr) setError(delErr.message);
    else setClients((prev) => prev.filter((c) => c.id !== id));
    setDeleteClient(null);
  };

  const handleAddNote = async (clientId: string) => {
    if (!newNoteText.trim()) return;
    setSaving(true);
    const { data, error: nErr } = await supabase
      .from("case_notes")
      .insert({ client_id: clientId, text: newNoteText.trim() })
      .select("id, text, created_at")
      .single();
    setSaving(false);
    if (nErr) {
      setError(nErr.message);
      return;
    }
    // Append only if the panel is still showing THIS client's notes, so a note cannot land in another
    // client's list if the dialog was switched while the insert was in flight.
    if (data) {
      setViewNotes((prev) =>
        prev && prev.clientId === clientId ? { clientId, rows: [...prev.rows, data] } : prev
      );
    }
    setNewNoteText("");
  };

  const columns = [
    { key: "name_en", header: t("clientName"), render: (item: Client) => localizedName(item, locale) },
    { key: "phone", header: t("phone"), render: (item: Client) => <span dir="ltr" className="inline-block">{item.phone}</span> },
    { key: "email", header: t("email"), render: (item: Client) => <span dir="ltr" className="inline-block">{item.email}</span> },
    {
      key: "total_cases",
      header: t("totalCases"),
      render: (item: Client) => (
        <Badge variant="outline" className="font-medium">
          {item.related_cases.length} {t("linked")}
        </Badge>
      ),
    },
    {
      key: "portal_access",
      header: t("portalAccess"),
      render: (item: Client) => (
        <Badge className={item.portal_access ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}>
          {item.portal_access ? t("active") : t("inactive")}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: tCommon("actions"),
      render: (item: Client) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => { setViewClient(item); setNewNoteText(""); }}>
            <Eye className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setEditClient({ ...item })}>
            <Edit className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" className="text-red-500" onClick={() => setDeleteClient(item)}>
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
            disabled={clients.length === 0}
            onClick={() =>
              exportToCSV(
                clients.map((c) => ({
                  name_en: c.name_en,
                  name_ar: c.name_ar,
                  contact_person: c.contact_person,
                  phone: c.phone,
                  email: c.email,
                  address: c.address,
                  portal_access: c.portal_access ? "Yes" : "No",
                  linked_cases: c.related_cases.length,
                })),
                "clients"
              )
            }
          >
            <Download className="w-4 h-4 me-2" /> {tCommon("exportCsv")}
          </Button>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#000000] hover:bg-[#111111]">
                <Plus className="w-4 h-4 me-2" />
                {t("newClient")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{t("newClient")}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{t("clientName")} (EN)</Label>
                    <Input value={formData.name_en} onChange={(e) => setFormData({ ...formData, name_en: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("clientName")} (AR)</Label>
                    <Input dir="rtl" value={formData.name_ar} onChange={(e) => setFormData({ ...formData, name_ar: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>{t("contactPerson")}</Label>
                  <Input value={formData.contact_person} onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{t("phone")}</Label>
                    <Input type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("email")}</Label>
                    <Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>{t("address")}</Label>
                  <Textarea rows={2} value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
                </div>
                <div className="flex items-center justify-between">
                  <Label>{t("portalAccess")}</Label>
                  <Switch checked={formData.portal_access} onCheckedChange={(v) => setFormData({ ...formData, portal_access: v })} />
                </div>
                <Button className="w-full bg-[#000000] hover:bg-[#111111]" disabled={saving || !formData.name_en.trim()} onClick={handleAdd}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : tCommon("save")}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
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
              <Button variant="outline" size="sm" onClick={() => load()}>{tCommon("retry")}</Button>
            </div>
          ) : clients.length === 0 ? (
            <div className="text-center py-16 text-gray-400 text-sm">No clients yet.</div>
          ) : (
            <DataTable columns={columns} data={filtered} onSearch={setSearchQuery} />
          )}
        </CardContent>
      </Card>

      {/* View Client Dialog */}
      <Dialog open={!!viewClient} onOpenChange={(open) => !open && setViewClient(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{t("clientDetails")}</DialogTitle></DialogHeader>
          {viewClient && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">{t("nameEn")}</p>
                  <p className="font-medium mt-0.5">{viewClient.name_en}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">{t("nameAr")}</p>
                  <p className="font-medium mt-0.5">{viewClient.name_ar || "—"}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">{t("contactPerson")}</p>
                  <p className="font-medium mt-0.5">{viewClient.contact_person || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">{t("email")}</p>
                  <p className="font-medium mt-0.5"><span dir="ltr" className="inline-block">{viewClient.email || "—"}</span></p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">{t("phone")}</p>
                  <p className="font-medium mt-0.5"><span dir="ltr" className="inline-block">{viewClient.phone || "—"}</span></p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">{t("portalAccess")}</p>
                  <Badge className={`mt-0.5 ${viewClient.portal_access ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                    {viewClient.portal_access ? t("active") : t("inactive")}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">{t("address")}</p>
                <p className="font-medium mt-0.5">{viewClient.address || "—"}</p>
              </div>

              {/* Related Cases */}
              <div className="border-t pt-4">
                <h3 className="font-semibold text-sm mb-3">{t("relatedCases")} ({viewClient.related_cases.length})</h3>
                {viewClient.related_cases.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">{t("noLinkedCases")}</p>
                ) : (
                  <div className="space-y-2">
                    {viewClient.related_cases.map((rc) => (
                      <div key={rc.id} className="flex items-center justify-between bg-gray-50 rounded-md p-3 border border-gray-100">
                        <p className="text-sm font-medium">{rc.file_number} — {rc.subject}</p>
                        <Badge className={statusColors[rc.status] || "bg-gray-100"}>
                          {statusLabel(rc.status)}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Notes */}
              <div className="border-t pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquare className="w-4 h-4" />
                  <h3 className="font-semibold text-sm">{t("notes")} ({notes?.length ?? 0})</h3>
                </div>
                {notesLoading ? (
                  <p className="text-sm text-gray-400 italic">{tCommon("loading")}</p>
                ) : !notes || notes.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">{t("noNotes")}</p>
                ) : (
                  <div className="space-y-2 mb-4 max-h-48 overflow-y-auto">
                    {notes.map((note) => (
                      <div key={note.id} className="bg-gray-50 rounded-md p-3 border border-gray-100">
                        <p className="text-sm">{note.text}</p>
                        <span className="text-xs text-gray-400">{new Date(note.created_at).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <Input
                    placeholder={t("addNotePlaceholder")}
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && viewClient) handleAddNote(viewClient.id); }}
                  />
                  <Button
                    className="bg-[#000000] hover:bg-[#111111] shrink-0"
                    disabled={saving}
                    onClick={() => handleAddNote(viewClient.id)}
                  >
                    {t("addNote")}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Client Dialog */}
      <Dialog open={!!editClient} onOpenChange={(open) => !open && setEditClient(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("editClient")}</DialogTitle></DialogHeader>
          {editClient && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("clientName")} (EN)</Label>
                  <Input value={editClient.name_en} onChange={(e) => setEditClient({ ...editClient, name_en: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("clientName")} (AR)</Label>
                  <Input dir="rtl" value={editClient.name_ar} onChange={(e) => setEditClient({ ...editClient, name_ar: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t("contactPerson")}</Label>
                <Input value={editClient.contact_person} onChange={(e) => setEditClient({ ...editClient, contact_person: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("phone")}</Label>
                  <Input value={editClient.phone} onChange={(e) => setEditClient({ ...editClient, phone: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("email")}</Label>
                  <Input value={editClient.email} onChange={(e) => setEditClient({ ...editClient, email: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t("address")}</Label>
                <Textarea rows={2} value={editClient.address} onChange={(e) => setEditClient({ ...editClient, address: e.target.value })} />
              </div>
              <div className="flex items-center justify-between">
                <Label>{t("portalAccess")}</Label>
                <Switch checked={editClient.portal_access} onCheckedChange={(v) => setEditClient({ ...editClient, portal_access: v })} />
              </div>
              <DialogFooter className="gap-3 sm:gap-3">
                <Button className="flex-1 bg-[#000000] hover:bg-[#111111]" disabled={saving} onClick={handleEditSave}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : tCommon("save")}
                </Button>
                <Button variant="outline" onClick={() => setEditClient(null)}>{tCommon("cancel")}</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteClient} onOpenChange={(open) => !open && setDeleteClient(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{t("deleteClient")}</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">{t("deleteConfirm", { name: deleteClient?.name_en ?? "" })}</p>
          {deleteImpact && deleteImpact.clientId === deleteClient?.id && (
            <>
              {deleteImpact.onboardings === null ? (
                <p role="alert" className="text-sm text-red-600 dark:text-red-400 mt-2">
                  {t("deleteCascadeUnknown")}
                </p>
              ) : deleteImpact.onboardings > 0 ? (
                <p role="alert" className="text-sm text-red-600 dark:text-red-400 mt-2">
                  {/* steps === null means the child count failed. The message's `=0` branch reads "and all
                      of their steps", which is true and claims no number we do not have. */}
                  {t("deleteCascadeOnboarding", {
                    count: deleteImpact.onboardings,
                    steps: deleteImpact.steps ?? 0,
                  })}
                </p>
              ) : null}
              {deleteImpact.notes !== null && deleteImpact.notes > 0 && (
                <p role="alert" className="text-sm text-red-600 dark:text-red-400 mt-2">
                  {t("deleteCascadeNotes", { count: deleteImpact.notes })}
                </p>
              )}
            </>
          )}
          <DialogFooter className="gap-3 sm:gap-3 mt-4">
            <Button
              variant="destructive"
              className="flex-1"
              disabled={!deleteImpact || deleteImpact.clientId !== deleteClient?.id}
              onClick={() => deleteClient && handleDelete(deleteClient.id)}
            >
              {tCommon("delete")}
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteClient(null)}>{tCommon("cancel")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
