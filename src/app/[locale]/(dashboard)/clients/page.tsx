"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Plus, Edit, Trash2, Eye, MessageSquare, Download } from "lucide-react";
import { loadFromStorage, saveToStorage, exportToCSV } from "@/lib/local-storage";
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

interface Note {
  id: string;
  text: string;
  author: string;
  timestamp: string;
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
  total_cases: number;
  portal_access: boolean;
  notes: Note[];
  related_cases: RelatedCase[];
}

const initialClients: Client[] = [
  {
    id: "1", name_en: "Mohammed Al Rashid", name_ar: "محمد الراشد", contact_person: "Mohammed", phone: "+971 50 123 4567", email: "m.rashid@email.com", address: "Dubai Marina, Dubai", total_cases: 3, portal_access: true,
    notes: [{ id: "n1", text: "VIP client — prioritize all requests.", author: "Ahmed K.", timestamp: "2024-01-10 10:00" }],
    related_cases: [{ id: "1", file_number: "2024/001", subject: "Property Dispute - Al Barsha Villa", status: "open" }],
  },
  {
    id: "2", name_en: "Sarah Holdings LLC", name_ar: "سارة القابضة", contact_person: "Sarah Ahmed", phone: "+971 4 567 8900", email: "legal@sarah.ae", address: "DIFC, Dubai", total_cases: 7, portal_access: true,
    notes: [],
    related_cases: [{ id: "2", file_number: "2024/002", subject: "Employment Contract Termination", status: "in_progress" }],
  },
  {
    id: "3", name_en: "Deyaar Development", name_ar: "ديار للتطوير", contact_person: "Khalid Omar", phone: "+971 4 321 9876", email: "legal@deyaar.ae", address: "Business Bay, Dubai", total_cases: 15, portal_access: false,
    notes: [{ id: "n2", text: "Requires Arabic correspondence only.", author: "Fatima M.", timestamp: "2024-02-05 16:30" }],
    related_cases: [{ id: "4", file_number: "2024/004", subject: "Tenancy Eviction - Deyaar Building 5", status: "pending_judgment" }],
  },
  {
    id: "4", name_en: "Dubai Trade Co.", name_ar: "دبي للتجارة", contact_person: "Ali Hassan", phone: "+971 4 111 2233", email: "info@dubaitrade.ae", address: "Jebel Ali, Dubai", total_cases: 2, portal_access: false,
    notes: [],
    related_cases: [{ id: "3", file_number: "2024/003", subject: "Commercial Fraud Claim", status: "pending_hearing" }],
  },
  {
    id: "5", name_en: "Al Noor Insurance", name_ar: "النور للتأمين", contact_person: "Fatima Noor", phone: "+971 2 445 6677", email: "claims@alnoor.ae", address: "Corniche, Abu Dhabi", total_cases: 4, portal_access: true,
    notes: [],
    related_cases: [{ id: "5", file_number: "2024/005", subject: "Insurance Claim Dispute", status: "appealed" }],
  },
];

const emptyClient: Client = {
  id: "", name_en: "", name_ar: "", contact_person: "", phone: "", email: "", address: "", total_cases: 0, portal_access: false, notes: [], related_cases: [],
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
  const [clients, setClients] = useState<Client[]>(() => loadFromStorage("clients", initialClients));
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editClient, setEditClient] = useState<Client | null>(null);
  const [viewClient, setViewClient] = useState<Client | null>(null);
  const [deleteClient, setDeleteClient] = useState<Client | null>(null);
  const [formData, setFormData] = useState<Client>(emptyClient);
  const [newNoteText, setNewNoteText] = useState("");

  useEffect(() => { saveToStorage("clients", clients); }, [clients]);

  const filtered = clients.filter((c) =>
    c.name_en.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAdd = () => {
    const newClient: Client = { ...formData, id: Date.now().toString(), total_cases: 0, notes: [], related_cases: [] };
    setClients((prev) => [...prev, newClient]);
    setFormData(emptyClient);
    setDialogOpen(false);
  };

  const handleEditSave = () => {
    if (!editClient) return;
    setClients((prev) => prev.map((c) => (c.id === editClient.id ? editClient : c)));
    setEditClient(null);
  };

  const handleDelete = (id: string) => {
    setClients((prev) => prev.filter((c) => c.id !== id));
    setDeleteClient(null);
  };

  const handleAddNote = (clientId: string) => {
    if (!newNoteText.trim()) return;
    const note: Note = {
      id: Date.now().toString(),
      text: newNoteText.trim(),
      author: "Current User",
      timestamp: new Date().toLocaleString(),
    };
    setClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, notes: [...c.notes, note] } : c))
    );
    if (viewClient && viewClient.id === clientId) {
      setViewClient({ ...viewClient, notes: [...viewClient.notes, note] });
    }
    setNewNoteText("");
  };

  const columns = [
    { key: "name_en", header: t("clientName") },
    { key: "phone", header: t("phone") },
    { key: "email", header: t("email") },
    {
      key: "total_cases",
      header: t("totalCases"),
      render: (item: Client) => (
        <Badge variant="outline" className="font-medium">
          {item.related_cases.length} linked
        </Badge>
      ),
    },
    {
      key: "portal_access",
      header: t("portalAccess"),
      render: (item: Client) => (
        <Badge className={item.portal_access ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}>
          {item.portal_access ? "Active" : "Inactive"}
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
          <Button variant="outline" size="sm" onClick={() => exportToCSV(clients.map(({ notes, related_cases, ...rest }) => rest), "clients")}>
            <Download className="w-4 h-4 me-2" /> Export CSV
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
              <Button className="w-full bg-[#000000] hover:bg-[#111111]" onClick={handleAdd}>
                {tCommon("save")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <DataTable columns={columns} data={filtered} onSearch={setSearchQuery} />
        </CardContent>
      </Card>

      {/* View Client Dialog */}
      <Dialog open={!!viewClient} onOpenChange={(open) => !open && setViewClient(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Client Details</DialogTitle></DialogHeader>
          {viewClient && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Name (EN)</p>
                  <p className="font-medium mt-0.5">{viewClient.name_en}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Name (AR)</p>
                  <p className="font-medium mt-0.5">{viewClient.name_ar}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Contact Person</p>
                  <p className="font-medium mt-0.5">{viewClient.contact_person}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Email</p>
                  <p className="font-medium mt-0.5">{viewClient.email}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Phone</p>
                  <p className="font-medium mt-0.5">{viewClient.phone}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wide">Portal Access</p>
                  <Badge className={`mt-0.5 ${viewClient.portal_access ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                    {viewClient.portal_access ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Address</p>
                <p className="font-medium mt-0.5">{viewClient.address}</p>
              </div>

              {/* Related Cases Section */}
              <div className="border-t pt-4">
                <h3 className="font-semibold text-sm mb-3">Related Cases ({viewClient.related_cases.length})</h3>
                {viewClient.related_cases.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">No linked cases.</p>
                ) : (
                  <div className="space-y-2">
                    {viewClient.related_cases.map((rc) => (
                      <div key={rc.id} className="flex items-center justify-between bg-gray-50 rounded-md p-3 border border-gray-100">
                        <div>
                          <p className="text-sm font-medium">{rc.file_number} — {rc.subject}</p>
                        </div>
                        <Badge className={statusColors[rc.status] || "bg-gray-100"}>
                          {rc.status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Notes Section */}
              <div className="border-t pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquare className="w-4 h-4" />
                  <h3 className="font-semibold text-sm">Notes ({viewClient.notes.length})</h3>
                </div>

                {viewClient.notes.length === 0 && (
                  <p className="text-sm text-gray-400 italic">No notes yet.</p>
                )}

                <div className="space-y-2 mb-4 max-h-48 overflow-y-auto">
                  {viewClient.notes.map((note) => (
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
                    onKeyDown={(e) => { if (e.key === "Enter" && viewClient) handleAddNote(viewClient.id); }}
                  />
                  <Button
                    className="bg-[#000000] hover:bg-[#111111] shrink-0"
                    onClick={() => handleAddNote(viewClient.id)}
                  >
                    Add Note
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
          <DialogHeader><DialogTitle>Edit Client</DialogTitle></DialogHeader>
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
                <Button className="flex-1 bg-[#000000] hover:bg-[#111111]" onClick={handleEditSave}>{tCommon("save")}</Button>
                <Button variant="outline" onClick={() => setEditClient(null)}>{tCommon("cancel")}</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteClient} onOpenChange={(open) => !open && setDeleteClient(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Client</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">Are you sure you want to delete <strong>{deleteClient?.name_en}</strong>? This action cannot be undone.</p>
          <DialogFooter className="gap-3 sm:gap-3 mt-4">
            <Button variant="destructive" className="flex-1" onClick={() => deleteClient && handleDelete(deleteClient.id)}>Delete</Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteClient(null)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
