"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Edit, Trash2, Eye, Building2, StickyNote, Link } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Note {
  id: string;
  text: string;
  author: string;
  timestamp: string;
}

interface BuildingItem {
  id: string;
  name: string;
  building_no: string;
  emirate: string;
  linked_cases: string[];
}

interface Unit {
  id: string;
  unit_no: string;
  building_id: string;
  building_name: string;
  unit_type: string;
  status: string;
  owner: string;
  linked_cases: string[];
}

const sampleCases = [
  { id: "2024/001", label: "2024/001 - Property Dispute" },
  { id: "2024/002", label: "2024/002 - Employment" },
  { id: "2024/003", label: "2024/003 - Commercial Fraud" },
  { id: "2024/004", label: "2024/004 - Contract Breach" },
];

const initialBuildings: BuildingItem[] = [
  { id: "1", name: "Al Barsha Heights Tower A", building_no: "BLD-001", emirate: "Dubai", linked_cases: ["2024/001"] },
  { id: "2", name: "Marina Diamond Tower B", building_no: "BLD-002", emirate: "Dubai", linked_cases: [] },
  { id: "3", name: "Corniche Residence", building_no: "BLD-003", emirate: "Abu Dhabi", linked_cases: ["2024/003"] },
];

const initialUnits: Unit[] = [
  { id: "1", unit_no: "101", building_id: "1", building_name: "Al Barsha Heights Tower A", unit_type: "Apartment", status: "Occupied", owner: "Mohammed Ali", linked_cases: ["2024/001"] },
  { id: "2", unit_no: "202", building_id: "1", building_name: "Al Barsha Heights Tower A", unit_type: "Office", status: "Vacant", owner: "", linked_cases: [] },
  { id: "3", unit_no: "A-15", building_id: "2", building_name: "Marina Diamond Tower B", unit_type: "Apartment", status: "Occupied", owner: "Sarah Holdings", linked_cases: [] },
  { id: "4", unit_no: "G-03", building_id: "3", building_name: "Corniche Residence", unit_type: "Shop", status: "Occupied", owner: "Gulf Trading", linked_cases: ["2024/003"] },
];

export default function BuildingsPage() {
  const t = useTranslations("buildings");
  const tCommon = useTranslations("common");
  const [buildings, setBuildings] = useState<BuildingItem[]>(initialBuildings);
  const [units, setUnits] = useState<Unit[]>(initialUnits);
  const [buildingDialogOpen, setBuildingDialogOpen] = useState(false);
  const [unitDialogOpen, setUnitDialogOpen] = useState(false);
  const [editBuilding, setEditBuilding] = useState<BuildingItem | null>(null);
  const [editUnit, setEditUnit] = useState<Unit | null>(null);
  const [viewBuilding, setViewBuilding] = useState<BuildingItem | null>(null);
  const [viewUnit, setViewUnit] = useState<Unit | null>(null);
  const [deleteBuilding, setDeleteBuilding] = useState<BuildingItem | null>(null);
  const [deleteUnit, setDeleteUnit] = useState<Unit | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [newBuilding, setNewBuilding] = useState({ name: "", building_no: "", emirate: "", linked_cases: [] as string[] });
  const [newUnit, setNewUnit] = useState({ unit_no: "", building_id: "", unit_type: "", owner: "", linked_cases: [] as string[] });

  const [notes, setNotes] = useState<Record<string, Note[]>>({});
  const [noteText, setNoteText] = useState("");

  const getUnitCount = (buildingId: string) => units.filter((u) => u.building_id === buildingId).length;

  const handleAddBuilding = () => {
    setBuildings((prev) => [...prev, { ...newBuilding, id: Date.now().toString() }]);
    setNewBuilding({ name: "", building_no: "", emirate: "", linked_cases: [] });
    setBuildingDialogOpen(false);
  };

  const handleAddUnit = () => {
    const building = buildings.find((b) => b.id === newUnit.building_id);
    setUnits((prev) => [...prev, {
      ...newUnit,
      id: Date.now().toString(),
      building_name: building?.name || "",
      status: newUnit.owner ? "Occupied" : "Vacant",
    }]);
    setNewUnit({ unit_no: "", building_id: "", unit_type: "", owner: "", linked_cases: [] });
    setUnitDialogOpen(false);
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

  const buildingColumns = [
    { key: "building_no", header: t("buildingNo") },
    { key: "name", header: t("buildingName") },
    { key: "emirate", header: t("emirate") },
    { key: "units", header: "Units", render: (item: BuildingItem) => <Badge variant="outline">{getUnitCount(item.id)}</Badge> },
    { key: "linked_cases", header: "Cases", render: (item: BuildingItem) => (
      <div className="flex gap-1 flex-wrap">
        {item.linked_cases.length > 0
          ? item.linked_cases.map((c) => <Badge key={c} variant="outline" className="text-xs">{c}</Badge>)
          : <span className="text-xs text-gray-400">None</span>}
      </div>
    )},
    { key: "actions", header: tCommon("actions"), render: (item: BuildingItem) => (
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={() => setViewBuilding(item)}><Eye className="w-4 h-4" /></Button>
        <Button variant="ghost" size="icon" onClick={() => setEditBuilding({ ...item })}><Edit className="w-4 h-4" /></Button>
        <Button variant="ghost" size="icon" className="text-red-500" onClick={() => setDeleteBuilding(item)}><Trash2 className="w-4 h-4" /></Button>
      </div>
    )},
  ];

  const unitColumns = [
    { key: "unit_no", header: "Unit No" },
    { key: "building_name", header: t("buildingName") },
    { key: "unit_type", header: t("unitType") },
    { key: "status", header: t("unitStatus"), render: (item: Unit) => (
      <Badge className={item.status === "Occupied" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}>{item.status}</Badge>
    )},
    { key: "owner", header: t("owner"), render: (item: Unit) => item.owner || "—" },
    { key: "actions", header: tCommon("actions"), render: (item: Unit) => (
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={() => setViewUnit(item)}><Eye className="w-4 h-4" /></Button>
        <Button variant="ghost" size="icon" onClick={() => setEditUnit({ ...item })}><Edit className="w-4 h-4" /></Button>
        <Button variant="ghost" size="icon" className="text-red-500" onClick={() => setDeleteUnit(item)}><Trash2 className="w-4 h-4" /></Button>
      </div>
    )},
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex gap-2">
          <Dialog open={buildingDialogOpen} onOpenChange={setBuildingDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#000000] hover:bg-[#111111]"><Plus className="w-4 h-4 me-2" />{t("newBuilding")}</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{t("newBuilding")}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>{t("buildingName")}</Label><Input value={newBuilding.name} onChange={(e) => setNewBuilding({ ...newBuilding, name: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t("buildingNo")}</Label><Input value={newBuilding.building_no} onChange={(e) => setNewBuilding({ ...newBuilding, building_no: e.target.value })} /></div>
                </div>
                <div className="space-y-2">
                  <Label>{t("emirate")}</Label>
                  <Select value={newBuilding.emirate} onValueChange={(v) => setNewBuilding({ ...newBuilding, emirate: v ?? "" })}>
                    <SelectTrigger><SelectValue placeholder="Select emirate" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Dubai">Dubai</SelectItem>
                      <SelectItem value="Abu Dhabi">Abu Dhabi</SelectItem>
                      <SelectItem value="Sharjah">Sharjah</SelectItem>
                      <SelectItem value="Ajman">Ajman</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Link to Cases</Label>
                  <Select onValueChange={(v) => { if (v && !newBuilding.linked_cases.includes(v as string)) setNewBuilding({ ...newBuilding, linked_cases: [...newBuilding.linked_cases, v as string] }); }}>
                    <SelectTrigger><SelectValue placeholder="Select a case" /></SelectTrigger>
                    <SelectContent>
                      {sampleCases.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <div className="flex gap-1 flex-wrap mt-1">
                    {newBuilding.linked_cases.map((c) => (
                      <Badge key={c} variant="secondary" className="cursor-pointer" onClick={() => setNewBuilding({ ...newBuilding, linked_cases: newBuilding.linked_cases.filter((x) => x !== c) })}>
                        {c} ×
                      </Badge>
                    ))}
                  </div>
                </div>
                <Button className="w-full bg-[#000000] hover:bg-[#111111]" onClick={handleAddBuilding}>{tCommon("save")}</Button>
              </div>
            </DialogContent>
          </Dialog>
          <Dialog open={unitDialogOpen} onOpenChange={setUnitDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline"><Plus className="w-4 h-4 me-2" />New Unit</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>New Unit</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>Unit No</Label><Input value={newUnit.unit_no} onChange={(e) => setNewUnit({ ...newUnit, unit_no: e.target.value })} /></div>
                  <div className="space-y-2">
                    <Label>{t("buildingName")}</Label>
                    <Select value={newUnit.building_id} onValueChange={(v) => setNewUnit({ ...newUnit, building_id: v ?? "" })}>
                      <SelectTrigger><SelectValue placeholder="Select building" /></SelectTrigger>
                      <SelectContent>
                        {buildings.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{t("unitType")}</Label>
                    <Select value={newUnit.unit_type} onValueChange={(v) => setNewUnit({ ...newUnit, unit_type: v ?? "" })}>
                      <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Apartment">Apartment</SelectItem>
                        <SelectItem value="Office">Office</SelectItem>
                        <SelectItem value="Shop">Shop</SelectItem>
                        <SelectItem value="Villa">Villa</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2"><Label>{t("owner")}</Label><Input value={newUnit.owner} onChange={(e) => setNewUnit({ ...newUnit, owner: e.target.value })} placeholder="Owner name (optional)" /></div>
                </div>
                <div className="space-y-2">
                  <Label>Link to Cases</Label>
                  <Select onValueChange={(v) => { const val = v as string; if (val && !newUnit.linked_cases.includes(val)) setNewUnit({ ...newUnit, linked_cases: [...newUnit.linked_cases, val] }); }}>
                    <SelectTrigger><SelectValue placeholder="Select a case" /></SelectTrigger>
                    <SelectContent>
                      {sampleCases.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <div className="flex gap-1 flex-wrap mt-1">
                    {newUnit.linked_cases.map((c) => (
                      <Badge key={c} variant="secondary" className="cursor-pointer" onClick={() => setNewUnit({ ...newUnit, linked_cases: newUnit.linked_cases.filter((x) => x !== c) })}>
                        {c} ×
                      </Badge>
                    ))}
                  </div>
                </div>
                <Button className="w-full bg-[#000000] hover:bg-[#111111]" onClick={handleAddUnit}>{tCommon("save")}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs defaultValue="buildings">
        <TabsList>
          <TabsTrigger value="buildings"><Building2 className="w-4 h-4 me-1" />{t("title")}</TabsTrigger>
          <TabsTrigger value="units">Units</TabsTrigger>
        </TabsList>
        <TabsContent value="buildings" className="mt-6">
          <Card><CardContent className="p-6"><DataTable columns={buildingColumns} data={buildings} onSearch={setSearchQuery} /></CardContent></Card>
        </TabsContent>
        <TabsContent value="units" className="mt-6">
          <Card><CardContent className="p-6"><DataTable columns={unitColumns} data={units} onSearch={setSearchQuery} /></CardContent></Card>
        </TabsContent>
      </Tabs>

      {/* View Building Dialog */}
      <Dialog open={!!viewBuilding} onOpenChange={(open) => { if (!open) { setViewBuilding(null); setNoteText(""); } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Building Details</DialogTitle></DialogHeader>
          {viewBuilding && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">Building Name</p><p className="font-medium">{viewBuilding.name}</p></div>
                <div><p className="text-xs text-gray-500">Building No</p><p className="font-medium">{viewBuilding.building_no}</p></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">Emirate</p><p className="font-medium">{viewBuilding.emirate}</p></div>
                <div><p className="text-xs text-gray-500">Unit Count</p><p className="font-medium">{getUnitCount(viewBuilding.id)}</p></div>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Link className="w-3 h-3" /> Linked Cases</p>
                <div className="flex gap-1 flex-wrap">
                  {viewBuilding.linked_cases.length > 0
                    ? viewBuilding.linked_cases.map((c) => <Badge key={c} variant="outline">{sampleCases.find((sc) => sc.id === c)?.label || c}</Badge>)
                    : <span className="text-sm text-gray-400">No linked cases</span>}
                </div>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-1">Units in this building</p>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {units.filter((u) => u.building_id === viewBuilding.id).length === 0 && <p className="text-xs text-gray-400">No units</p>}
                  {units.filter((u) => u.building_id === viewBuilding.id).map((u) => (
                    <div key={u.id} className="flex items-center justify-between bg-gray-50 rounded-md p-2 text-sm">
                      <span className="font-medium">Unit {u.unit_no}</span>
                      <span className="text-gray-500">{u.unit_type}</span>
                      <Badge className={u.status === "Occupied" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}>{u.status}</Badge>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-3 flex items-center gap-1"><StickyNote className="w-4 h-4" /> Notes</p>
                <div className="space-y-2 mb-3 max-h-40 overflow-y-auto">
                  {(notes[`bld-${viewBuilding.id}`] || []).length === 0 && <p className="text-xs text-gray-400">No notes yet</p>}
                  {(notes[`bld-${viewBuilding.id}`] || []).map((note) => (
                    <div key={note.id} className="bg-gray-50 rounded-md p-2">
                      <p className="text-sm">{note.text}</p>
                      <p className="text-xs text-gray-400 mt-1">{note.author} — {note.timestamp}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Textarea placeholder="Add a note..." value={noteText} onChange={(e) => setNoteText(e.target.value)} className="min-h-[60px]" />
                  <Button className="bg-[#000000] hover:bg-[#111111] self-end" onClick={() => handleAddNote(`bld-${viewBuilding.id}`)}>Add Note</Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* View Unit Dialog */}
      <Dialog open={!!viewUnit} onOpenChange={(open) => { if (!open) { setViewUnit(null); setNoteText(""); } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Unit Details</DialogTitle></DialogHeader>
          {viewUnit && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">Unit No</p><p className="font-medium">{viewUnit.unit_no}</p></div>
                <div><p className="text-xs text-gray-500">Building</p><p className="font-medium">{viewUnit.building_name}</p></div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div><p className="text-xs text-gray-500">Type</p><p className="font-medium">{viewUnit.unit_type}</p></div>
                <div><p className="text-xs text-gray-500">Status</p><Badge className={viewUnit.status === "Occupied" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}>{viewUnit.status}</Badge></div>
                <div><p className="text-xs text-gray-500">Owner</p><p className="font-medium">{viewUnit.owner || "—"}</p></div>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Link className="w-3 h-3" /> Linked Cases</p>
                <div className="flex gap-1 flex-wrap">
                  {viewUnit.linked_cases.length > 0
                    ? viewUnit.linked_cases.map((c) => <Badge key={c} variant="outline">{sampleCases.find((sc) => sc.id === c)?.label || c}</Badge>)
                    : <span className="text-sm text-gray-400">No linked cases</span>}
                </div>
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-3 flex items-center gap-1"><StickyNote className="w-4 h-4" /> Notes</p>
                <div className="space-y-2 mb-3 max-h-40 overflow-y-auto">
                  {(notes[`unit-${viewUnit.id}`] || []).length === 0 && <p className="text-xs text-gray-400">No notes yet</p>}
                  {(notes[`unit-${viewUnit.id}`] || []).map((note) => (
                    <div key={note.id} className="bg-gray-50 rounded-md p-2">
                      <p className="text-sm">{note.text}</p>
                      <p className="text-xs text-gray-400 mt-1">{note.author} — {note.timestamp}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Textarea placeholder="Add a note..." value={noteText} onChange={(e) => setNoteText(e.target.value)} className="min-h-[60px]" />
                  <Button className="bg-[#000000] hover:bg-[#111111] self-end" onClick={() => handleAddNote(`unit-${viewUnit.id}`)}>Add Note</Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Building */}
      <Dialog open={!!editBuilding} onOpenChange={(open) => !open && setEditBuilding(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Building</DialogTitle></DialogHeader>
          {editBuilding && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("buildingName")}</Label><Input value={editBuilding.name} onChange={(e) => setEditBuilding({ ...editBuilding, name: e.target.value })} /></div>
                <div className="space-y-2"><Label>{t("buildingNo")}</Label><Input value={editBuilding.building_no} onChange={(e) => setEditBuilding({ ...editBuilding, building_no: e.target.value })} /></div>
              </div>
              <div className="space-y-2">
                <Label>{t("emirate")}</Label>
                <Select value={editBuilding.emirate} onValueChange={(v) => setEditBuilding({ ...editBuilding, emirate: v ?? "" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Dubai">Dubai</SelectItem>
                    <SelectItem value="Abu Dhabi">Abu Dhabi</SelectItem>
                    <SelectItem value="Sharjah">Sharjah</SelectItem>
                    <SelectItem value="Ajman">Ajman</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Link to Cases</Label>
                <div className="space-y-1">
                  {sampleCases.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editBuilding.linked_cases.includes(c.id)}
                        onChange={() => {
                          const cases = editBuilding.linked_cases.includes(c.id)
                            ? editBuilding.linked_cases.filter((x) => x !== c.id)
                            : [...editBuilding.linked_cases, c.id];
                          setEditBuilding({ ...editBuilding, linked_cases: cases });
                        }}
                        className="accent-black"
                      />
                      {c.label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-3">
                <Button className="flex-1 bg-[#000000] hover:bg-[#111111]" onClick={() => { setBuildings(prev => prev.map(b => b.id === editBuilding.id ? editBuilding : b)); setEditBuilding(null); }}>{tCommon("save")}</Button>
                <Button variant="outline" onClick={() => setEditBuilding(null)}>{tCommon("cancel")}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Unit */}
      <Dialog open={!!editUnit} onOpenChange={(open) => !open && setEditUnit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Unit</DialogTitle></DialogHeader>
          {editUnit && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Unit No</Label><Input value={editUnit.unit_no} onChange={(e) => setEditUnit({ ...editUnit, unit_no: e.target.value })} /></div>
                <div className="space-y-2">
                  <Label>{t("buildingName")}</Label>
                  <Select value={editUnit.building_id} onValueChange={(v) => {
                    const bld = buildings.find((b) => b.id === v);
                    setEditUnit({ ...editUnit, building_id: v ?? "", building_name: bld?.name || "" });
                  }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {buildings.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("unitType")}</Label>
                  <Select value={editUnit.unit_type} onValueChange={(v) => setEditUnit({ ...editUnit, unit_type: v ?? "" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Apartment">Apartment</SelectItem>
                      <SelectItem value="Office">Office</SelectItem>
                      <SelectItem value="Shop">Shop</SelectItem>
                      <SelectItem value="Villa">Villa</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("unitStatus")}</Label>
                  <Select value={editUnit.status} onValueChange={(v) => setEditUnit({ ...editUnit, status: v ?? "" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Occupied">Occupied</SelectItem>
                      <SelectItem value="Vacant">Vacant</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2"><Label>{t("owner")}</Label><Input value={editUnit.owner} onChange={(e) => setEditUnit({ ...editUnit, owner: e.target.value })} /></div>
              <div className="space-y-2">
                <Label>Link to Cases</Label>
                <div className="space-y-1">
                  {sampleCases.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editUnit.linked_cases.includes(c.id)}
                        onChange={() => {
                          const cases = editUnit.linked_cases.includes(c.id)
                            ? editUnit.linked_cases.filter((x) => x !== c.id)
                            : [...editUnit.linked_cases, c.id];
                          setEditUnit({ ...editUnit, linked_cases: cases });
                        }}
                        className="accent-black"
                      />
                      {c.label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-3">
                <Button className="flex-1 bg-[#000000] hover:bg-[#111111]" onClick={() => { setUnits(prev => prev.map(u => u.id === editUnit.id ? editUnit : u)); setEditUnit(null); }}>{tCommon("save")}</Button>
                <Button variant="outline" onClick={() => setEditUnit(null)}>{tCommon("cancel")}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Building */}
      <Dialog open={!!deleteBuilding} onOpenChange={(open) => !open && setDeleteBuilding(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Building</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">Are you sure you want to delete <strong>{deleteBuilding?.name}</strong>?</p>
          <div className="flex gap-3 mt-4">
            <Button variant="destructive" className="flex-1" onClick={() => { setBuildings(prev => prev.filter(b => b.id !== deleteBuilding!.id)); setDeleteBuilding(null); }}>Delete</Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteBuilding(null)}>Cancel</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Unit */}
      <Dialog open={!!deleteUnit} onOpenChange={(open) => !open && setDeleteUnit(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Unit</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">Are you sure you want to delete unit <strong>{deleteUnit?.unit_no}</strong>?</p>
          <div className="flex gap-3 mt-4">
            <Button variant="destructive" className="flex-1" onClick={() => { setUnits(prev => prev.filter(u => u.id !== deleteUnit!.id)); setDeleteUnit(null); }}>Delete</Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteUnit(null)}>Cancel</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
