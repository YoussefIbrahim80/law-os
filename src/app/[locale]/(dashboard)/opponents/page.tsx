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

interface Opponent {
  id: string;
  name_en: string;
  name_ar: string;
  lawyer_name: string;
  lawyer_phone: string;
  linked_cases: string[];
}

const sampleCases = [
  { id: "2024/001", label: "2024/001 - Property Dispute" },
  { id: "2024/002", label: "2024/002 - Employment" },
  { id: "2024/003", label: "2024/003 - Commercial Fraud" },
  { id: "2024/004", label: "2024/004 - Contract Breach" },
];

const initialOpponents: Opponent[] = [
  { id: "1", name_en: "Ahmad Khaled", name_ar: "أحمد خالد", lawyer_name: "Hassan Ali", lawyer_phone: "+971 50 999 0001", linked_cases: ["2024/001"] },
  { id: "2", name_en: "National Properties Co.", name_ar: "شركة العقارات الوطنية", lawyer_name: "Khalil Ibrahim", lawyer_phone: "+971 50 888 1111", linked_cases: ["2024/002"] },
  { id: "3", name_en: "Gulf Trading FZE", name_ar: "الخليج للتجارة", lawyer_name: "Salim Nasser", lawyer_phone: "+971 55 777 2222", linked_cases: ["2024/003"] },
];

const emptyOpponent: Opponent = { id: "", name_en: "", name_ar: "", lawyer_name: "", lawyer_phone: "", linked_cases: [] };

export default function OpponentsPage() {
  const t = useTranslations("opponents");
  const tCommon = useTranslations("common");
  const [opponents, setOpponents] = useState<Opponent[]>(initialOpponents);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState<Opponent | null>(null);
  const [viewItem, setViewItem] = useState<Opponent | null>(null);
  const [deleteItem, setDeleteItem] = useState<Opponent | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [formData, setFormData] = useState<Opponent>(emptyOpponent);

  const [notes, setNotes] = useState<Record<string, Note[]>>({});
  const [noteText, setNoteText] = useState("");

  const filtered = opponents.filter((o) =>
    o.name_en.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAdd = () => {
    setOpponents((prev) => [...prev, { ...formData, id: Date.now().toString() }]);
    setFormData(emptyOpponent);
    setDialogOpen(false);
  };

  const handleEditSave = () => {
    if (!editItem) return;
    setOpponents((prev) => prev.map((o) => (o.id === editItem.id ? editItem : o)));
    setEditItem(null);
  };

  const handleDelete = (id: string) => {
    setOpponents((prev) => prev.filter((o) => o.id !== id));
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
    { key: "name_en", header: t("opponentName") + " (EN)" },
    { key: "name_ar", header: t("opponentName") + " (AR)" },
    { key: "lawyer_name", header: t("lawyerName") },
    { key: "lawyer_phone", header: t("lawyerPhone") },
    { key: "linked_cases", header: "Cases", render: (item: Opponent) => (
      <div className="flex gap-1 flex-wrap">
        {item.linked_cases.length > 0
          ? item.linked_cases.map((c) => <Badge key={c} variant="outline" className="text-xs">{c}</Badge>)
          : <span className="text-xs text-gray-400">None</span>}
      </div>
    )},
    { key: "actions", header: tCommon("actions"), render: (item: Opponent) => (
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
              <Plus className="w-4 h-4 me-2" /> {t("newOpponent")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{t("newOpponent")}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("opponentName")} (EN)</Label><Input value={formData.name_en} onChange={(e) => setFormData({ ...formData, name_en: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("opponentName")} (AR)</Label><Input dir="rtl" value={formData.name_ar} onChange={(e) => setFormData({ ...formData, name_ar: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("lawyerName")}</Label><Input value={formData.lawyer_name} onChange={(e) => setFormData({ ...formData, lawyer_name: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("lawyerPhone")}</Label><Input type="tel" value={formData.lawyer_phone} onChange={(e) => setFormData({ ...formData, lawyer_phone: e.target.value })} /></div>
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
          <DialogHeader><DialogTitle>Opponent Details</DialogTitle></DialogHeader>
          {viewItem && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">Name (EN)</p><p className="font-medium">{viewItem.name_en}</p></div>
                <div><p className="text-xs text-gray-500">Name (AR)</p><p className="font-medium">{viewItem.name_ar}</p></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">Lawyer Name</p><p className="font-medium">{viewItem.lawyer_name}</p></div>
                <div><p className="text-xs text-gray-500">Lawyer Phone</p><p className="font-medium">{viewItem.lawyer_phone}</p></div>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Link className="w-3 h-3" /> Linked Cases</p>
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
          <DialogHeader><DialogTitle>Edit Opponent</DialogTitle></DialogHeader>
          {editItem && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("opponentName")} (EN)</Label><Input value={editItem.name_en} onChange={(e) => setEditItem({ ...editItem, name_en: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("opponentName")} (AR)</Label><Input dir="rtl" value={editItem.name_ar} onChange={(e) => setEditItem({ ...editItem, name_ar: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("lawyerName")}</Label><Input value={editItem.lawyer_name} onChange={(e) => setEditItem({ ...editItem, lawyer_name: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("lawyerPhone")}</Label><Input value={editItem.lawyer_phone} onChange={(e) => setEditItem({ ...editItem, lawyer_phone: e.target.value })} /></div>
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
          <DialogHeader><DialogTitle>Delete Opponent</DialogTitle></DialogHeader>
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
