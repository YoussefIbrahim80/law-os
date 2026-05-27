"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Edit, Trash2, Eye, StickyNote, Link } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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

interface Expert {
  id: string;
  name_en: string;
  name_ar: string;
  specialization: string;
  hourly_rate: number;
  phone: string;
  email: string;
  linked_cases: string[];
}

const sampleCases = [
  { id: "2024/001", label: "2024/001 - Property Dispute" },
  { id: "2024/002", label: "2024/002 - Employment" },
  { id: "2024/003", label: "2024/003 - Commercial Fraud" },
  { id: "2024/004", label: "2024/004 - Contract Breach" },
];

const initialExperts: Expert[] = [
  { id: "1", name_en: "Dr. Youssef Ibrahim", name_ar: "د. يوسف إبراهيم", specialization: "Real Estate Valuation", hourly_rate: 500, phone: "+971 50 111 2222", email: "y.ibrahim@experts.ae", linked_cases: ["2024/001"] },
  { id: "2", name_en: "Eng. Layla Hassan", name_ar: "م. ليلى حسن", specialization: "Construction Engineering", hourly_rate: 450, phone: "+971 55 333 4444", email: "l.hassan@experts.ae", linked_cases: ["2024/003"] },
  { id: "3", name_en: "Prof. Nadia Al Farsi", name_ar: "أ.د. نادية الفارسي", specialization: "Financial Auditing", hourly_rate: 600, phone: "+971 50 555 6666", email: "n.alfarsi@experts.ae", linked_cases: ["2024/002", "2024/003"] },
];

const emptyExpert: Expert = { id: "", name_en: "", name_ar: "", specialization: "", hourly_rate: 0, phone: "", email: "", linked_cases: [] };

export default function ExpertsPage() {
  const t = useTranslations("experts");
  const tCommon = useTranslations("common");
  const [experts, setExperts] = useState<Expert[]>(initialExperts);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<Expert | null>(null);
  const [viewItem, setViewItem] = useState<Expert | null>(null);
  const [deleteItem, setDeleteItem] = useState<Expert | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [formData, setFormData] = useState<Expert>(emptyExpert);

  const [notes, setNotes] = useState<Record<string, Note[]>>({});
  const [noteText, setNoteText] = useState("");

  const filtered = experts.filter((e) =>
    e.name_en.toLowerCase().includes(searchQuery.toLowerCase()) ||
    e.specialization.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAdd = () => {
    setExperts((prev) => [...prev, { ...formData, id: Date.now().toString() }]);
    setFormData(emptyExpert);
    setDialogOpen(false);
  };

  const handleEditSave = () => {
    if (!editItem) return;
    setExperts((prev) => prev.map((e) => (e.id === editItem.id ? editItem : e)));
    setEditItem(null);
  };

  const handleDelete = (id: string) => {
    setExperts((prev) => prev.filter((e) => e.id !== id));
    setDeleteItem(null);
  };

  const handleAddNote = (itemId: string) => {
    if (!noteText.trim()) return;
    const newNote: Note = {
      id: Date.now().toString(),
      text: noteText.trim(),
      author: "Current User",
      timestamp: new Date().toLocaleString(),
    };
    setNotes((prev) => ({ ...prev, [itemId]: [...(prev[itemId] || []), newNote] }));
    setNoteText("");
  };

  const handleToggleCase = (caseId: string) => {
    if (!editItem) return;
    const cases = editItem.linked_cases.includes(caseId)
      ? editItem.linked_cases.filter((c) => c !== caseId)
      : [...editItem.linked_cases, caseId];
    setEditItem({ ...editItem, linked_cases: cases });
  };

  const columns = [
    { key: "name_en", header: t("expertName") },
    { key: "specialization", header: t("specialization") },
    { key: "hourly_rate", header: "Rate/hr", render: (item: Expert) => `AED ${item.hourly_rate}` },
    { key: "linked_cases", header: "Cases", render: (item: Expert) => (
      <Badge variant="outline">{item.linked_cases.length} assigned</Badge>
    )},
    { key: "phone", header: t("phone") },
    { key: "actions", header: tCommon("actions"), render: (item: Expert) => (
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={() => setViewItem(item)}><Eye className="w-4 h-4" /></Button>
        <Button variant="ghost" size="icon" onClick={() => setEditItem({ ...item })}><Edit className="w-4 h-4" /></Button>
        <Button variant="ghost" size="icon" className="text-red-500" onClick={() => setDeleteItem(item)}><Trash2 className="w-4 h-4" /></Button>
      </div>
    )},
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#000000] hover:bg-[#111111]">
              <Plus className="w-4 h-4 me-2" /> {t("newExpert")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{t("newExpert")}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("expertName")} (EN)</Label><Input value={formData.name_en} onChange={(e) => setFormData({ ...formData, name_en: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("expertName")} (AR)</Label><Input dir="rtl" value={formData.name_ar} onChange={(e) => setFormData({ ...formData, name_ar: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("specialization")}</Label><Input value={formData.specialization} onChange={(e) => setFormData({ ...formData, specialization: e.target.value })} /></div>
                <div className="space-y-2"><Label>Hourly Rate (AED)</Label><Input type="number" value={formData.hourly_rate || ""} onChange={(e) => setFormData({ ...formData, hourly_rate: parseInt(e.target.value) || 0 })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("phone")}</Label><Input type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("email")}</Label><Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} /></div>
              </div>
              <div className="space-y-2">
                <Label>Link to Cases</Label>
                <Select onValueChange={(v) => { const val = v as string; if (val && !formData.linked_cases.includes(val)) setFormData({ ...formData, linked_cases: [...formData.linked_cases, val] }); }}>
                  <SelectTrigger><SelectValue placeholder="Select a case" /></SelectTrigger>
                  <SelectContent>
                    {sampleCases.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <div className="flex gap-1 flex-wrap mt-1">
                  {formData.linked_cases.map((c) => (
                    <Badge key={c} variant="secondary" className="cursor-pointer" onClick={() => setFormData({ ...formData, linked_cases: formData.linked_cases.filter((x) => x !== c) })}>
                      {c} ×
                    </Badge>
                  ))}
                </div>
              </div>
              <Button className="w-full bg-[#000000] hover:bg-[#111111]" onClick={handleAdd}>{tCommon("save")}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card><CardContent className="p-6"><DataTable columns={columns} data={filtered} onSearch={setSearchQuery} /></CardContent></Card>

      {/* View Dialog */}
      <Dialog open={!!viewItem} onOpenChange={(open) => { if (!open) { setViewItem(null); setNoteText(""); } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Expert Details</DialogTitle></DialogHeader>
          {viewItem && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">Name (EN)</p><p className="font-medium">{viewItem.name_en}</p></div>
                <div><p className="text-xs text-gray-500">Name (AR)</p><p className="font-medium">{viewItem.name_ar}</p></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">Specialization</p><p className="font-medium">{viewItem.specialization}</p></div>
                <div><p className="text-xs text-gray-500">Hourly Rate</p><p className="font-medium">AED {viewItem.hourly_rate}</p></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">Phone</p><p className="font-medium">{viewItem.phone}</p></div>
                <div><p className="text-xs text-gray-500">Email</p><p className="font-medium">{viewItem.email}</p></div>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Link className="w-3 h-3" /> Cases Assigned ({viewItem.linked_cases.length})</p>
                <div className="flex gap-1 flex-wrap">
                  {viewItem.linked_cases.length > 0
                    ? viewItem.linked_cases.map((c) => <Badge key={c} variant="outline">{sampleCases.find((sc) => sc.id === c)?.label || c}</Badge>)
                    : <span className="text-sm text-gray-400">No linked cases</span>}
                </div>
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-3 flex items-center gap-1"><StickyNote className="w-4 h-4" /> Notes</p>
                <div className="space-y-2 mb-3 max-h-40 overflow-y-auto">
                  {(notes[viewItem.id] || []).length === 0 && <p className="text-xs text-gray-400">No notes yet</p>}
                  {(notes[viewItem.id] || []).map((note) => (
                    <div key={note.id} className="bg-gray-50 rounded-md p-2">
                      <p className="text-sm">{note.text}</p>
                      <p className="text-xs text-gray-400 mt-1">{note.author} — {note.timestamp}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Textarea placeholder="Add a note..." value={noteText} onChange={(e) => setNoteText(e.target.value)} className="min-h-[60px]" />
                  <Button className="bg-[#000000] hover:bg-[#111111] self-end" onClick={() => handleAddNote(viewItem.id)}>Add Note</Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editItem} onOpenChange={(open) => !open && setEditItem(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit Expert</DialogTitle></DialogHeader>
          {editItem && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("expertName")} (EN)</Label><Input value={editItem.name_en} onChange={(e) => setEditItem({ ...editItem, name_en: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("expertName")} (AR)</Label><Input dir="rtl" value={editItem.name_ar} onChange={(e) => setEditItem({ ...editItem, name_ar: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("specialization")}</Label><Input value={editItem.specialization} onChange={(e) => setEditItem({ ...editItem, specialization: e.target.value })} /></div>
                <div className="space-y-2"><Label>Hourly Rate (AED)</Label><Input type="number" value={editItem.hourly_rate} onChange={(e) => setEditItem({ ...editItem, hourly_rate: parseInt(e.target.value) || 0 })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("phone")}</Label><Input value={editItem.phone} onChange={(e) => setEditItem({ ...editItem, phone: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("email")}</Label><Input value={editItem.email} onChange={(e) => setEditItem({ ...editItem, email: e.target.value })} /></div>
              </div>
              <div className="space-y-2">
                <Label>Link to Cases</Label>
                <div className="space-y-1">
                  {sampleCases.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input type="checkbox" checked={editItem.linked_cases.includes(c.id)} onChange={() => handleToggleCase(c.id)} className="accent-black" />
                      {c.label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-3">
                <Button className="flex-1 bg-[#000000] hover:bg-[#111111]" onClick={handleEditSave}>{tCommon("save")}</Button>
                <Button variant="outline" onClick={() => setEditItem(null)}>{tCommon("cancel")}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteItem} onOpenChange={(open) => !open && setDeleteItem(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Expert</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">Are you sure you want to delete <strong>{deleteItem?.name_en}</strong>?</p>
          <div className="flex gap-3 mt-4">
            <Button variant="destructive" className="flex-1" onClick={() => deleteItem && handleDelete(deleteItem.id)}>Delete</Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteItem(null)}>Cancel</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
