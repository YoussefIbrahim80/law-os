"use client";

import { useState } from "react";
import {
  Plus,
  Trash2,
  Edit,
  ChevronUp,
  ChevronDown,
  Settings,
  Database,
  Layers,
  CheckSquare,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

type FieldType = "Text" | "Number" | "Date" | "Dropdown" | "Checkbox" | "Multi-select" | "Currency" | "Phone" | "Email" | "URL";

interface CustomField {
  id: string;
  name: string;
  type: FieldType;
  required: boolean;
  showInList: boolean;
  createdBy: string;
  createdDate: string;
  usageCount: number;
  options?: string[];
  min?: number;
  max?: number;
  currency?: string;
  placeholder?: string;
  helpText?: string;
}

type EntityType = "cases" | "clients" | "hearings" | "tasks" | "documents" | "opponents";

const initialFieldsData: Record<EntityType, CustomField[]> = {
  cases: [
    { id: "cf1", name: "Urgency Level", type: "Dropdown", required: true, showInList: true, createdBy: "أحمد المنصوري", createdDate: "2026-03-15", usageCount: 45, options: ["Critical", "High", "Medium", "Low"] },
    { id: "cf2", name: "Estimated Value", type: "Currency", required: false, showInList: true, createdBy: "سارة الهاشمي", createdDate: "2026-03-20", usageCount: 38, currency: "AED" },
    { id: "cf3", name: "Court Branch", type: "Text", required: false, showInList: true, createdBy: "محمد الراشد", createdDate: "2026-04-01", usageCount: 52, placeholder: "e.g. Dubai Court of First Instance - Branch 4" },
    { id: "cf4", name: "Insurance Reference", type: "Text", required: false, showInList: false, createdBy: "أحمد المنصوري", createdDate: "2026-04-10", usageCount: 12, placeholder: "Insurance policy or claim number" },
    { id: "cf5", name: "Conflict Cleared", type: "Checkbox", required: true, showInList: true, createdBy: "نورة الكتبي", createdDate: "2026-04-15", usageCount: 45, helpText: "Confirm conflict check has been completed" },
  ],
  clients: [
    { id: "cf6", name: "Preferred Language", type: "Dropdown", required: true, showInList: true, createdBy: "سارة الهاشمي", createdDate: "2026-03-10", usageCount: 67, options: ["Arabic", "English", "Both"] },
    { id: "cf7", name: "VIP Client", type: "Checkbox", required: false, showInList: true, createdBy: "أحمد المنصوري", createdDate: "2026-03-12", usageCount: 15 },
    { id: "cf8", name: "Company Registration #", type: "Text", required: false, showInList: false, createdBy: "محمد الراشد", createdDate: "2026-03-18", usageCount: 34, placeholder: "DED or ADCCI registration number" },
    { id: "cf9", name: "Industry", type: "Dropdown", required: false, showInList: true, createdBy: "نورة الكتبي", createdDate: "2026-04-02", usageCount: 42, options: ["Real Estate", "Construction", "Trading", "Technology", "Healthcare", "Finance", "Government", "Other"] },
    { id: "cf10", name: "Credit Limit", type: "Currency", required: false, showInList: false, createdBy: "سارة الهاشمي", createdDate: "2026-04-08", usageCount: 23, currency: "AED" },
    { id: "cf11", name: "Emirates ID", type: "Text", required: false, showInList: false, createdBy: "محمد الراشد", createdDate: "2026-05-01", usageCount: 55, placeholder: "784-XXXX-XXXXXXX-X" },
  ],
  hearings: [
    { id: "cf12", name: "Judge Name", type: "Text", required: false, showInList: true, createdBy: "أحمد المنصوري", createdDate: "2026-03-22", usageCount: 28, placeholder: "Presiding judge name" },
    { id: "cf13", name: "Court Room", type: "Text", required: false, showInList: true, createdBy: "محمد الراشد", createdDate: "2026-03-25", usageCount: 31 },
    { id: "cf14", name: "Hearing Type", type: "Dropdown", required: true, showInList: true, createdBy: "سارة الهاشمي", createdDate: "2026-04-01", usageCount: 44, options: ["First Hearing", "Argument", "Judgment", "Expert", "Settlement", "Procedural"] },
    { id: "cf15", name: "Remote Hearing", type: "Checkbox", required: false, showInList: true, createdBy: "نورة الكتبي", createdDate: "2026-04-12", usageCount: 19 },
  ],
  tasks: [
    { id: "cf16", name: "Billable", type: "Checkbox", required: false, showInList: true, createdBy: "أحمد المنصوري", createdDate: "2026-03-28", usageCount: 89, helpText: "Is this task billable to the client?" },
    { id: "cf17", name: "Time Estimate (hours)", type: "Number", required: false, showInList: true, createdBy: "سارة الهاشمي", createdDate: "2026-04-05", usageCount: 56, min: 0.25, max: 100 },
    { id: "cf18", name: "External Deadline", type: "Date", required: false, showInList: true, createdBy: "محمد الراشد", createdDate: "2026-04-14", usageCount: 33, helpText: "Court or regulatory deadline for this task" },
    { id: "cf19", name: "Priority Score", type: "Number", required: false, showInList: false, createdBy: "نورة الكتبي", createdDate: "2026-05-10", usageCount: 22, min: 1, max: 10 },
  ],
  documents: [
    { id: "cf20", name: "Document Language", type: "Dropdown", required: true, showInList: true, createdBy: "سارة الهاشمي", createdDate: "2026-03-14", usageCount: 78, options: ["Arabic", "English", "Arabic & English", "Other"] },
    { id: "cf21", name: "Notarized", type: "Checkbox", required: false, showInList: true, createdBy: "أحمد المنصوري", createdDate: "2026-03-20", usageCount: 41 },
    { id: "cf22", name: "Expiry Date", type: "Date", required: false, showInList: true, createdBy: "محمد الراشد", createdDate: "2026-04-03", usageCount: 27 },
    { id: "cf23", name: "Source URL", type: "URL", required: false, showInList: false, createdBy: "نورة الكتبي", createdDate: "2026-05-15", usageCount: 8, placeholder: "https://..." },
  ],
  opponents: [
    { id: "cf24", name: "Opponent Lawyer", type: "Text", required: false, showInList: true, createdBy: "أحمد المنصوري", createdDate: "2026-03-30", usageCount: 36, placeholder: "Opposing counsel name and firm" },
    { id: "cf25", name: "Opponent Phone", type: "Phone", required: false, showInList: false, createdBy: "محمد الراشد", createdDate: "2026-04-06", usageCount: 18 },
    { id: "cf26", name: "Opponent Email", type: "Email", required: false, showInList: false, createdBy: "سارة الهاشمي", createdDate: "2026-04-11", usageCount: 21 },
    { id: "cf27", name: "Known Affiliates", type: "Multi-select", required: false, showInList: false, createdBy: "نورة الكتبي", createdDate: "2026-05-18", usageCount: 7, options: ["Government Entity", "Free Zone Company", "Mainland Company", "Individual", "International Entity"] },
  ],
};

const fieldTypeIcons: Record<FieldType, string> = {
  Text: "Aa",
  Number: "#",
  Date: "📅",
  Dropdown: "▼",
  Checkbox: "☑",
  "Multi-select": "☰",
  Currency: "$",
  Phone: "☎",
  Email: "@",
  URL: "🔗",
};

export default function CustomFieldsPage() {
  const [fieldsData, setFieldsData] = useState(initialFieldsData);
  const [selectedEntity, setSelectedEntity] = useState<EntityType>("cases");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingField, setEditingField] = useState<CustomField | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldType, setNewFieldType] = useState<FieldType>("Text");
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [newFieldShowInList, setNewFieldShowInList] = useState(false);
  const [newFieldPlaceholder, setNewFieldPlaceholder] = useState("");
  const [newFieldHelpText, setNewFieldHelpText] = useState("");
  const [newFieldOptions, setNewFieldOptions] = useState<string[]>([""]);
  const [newFieldMin, setNewFieldMin] = useState("");
  const [newFieldMax, setNewFieldMax] = useState("");
  const [newFieldCurrency, setNewFieldCurrency] = useState("AED");

  const entityLabels: Record<EntityType, string> = {
    cases: "Cases",
    clients: "Clients",
    hearings: "Hearings",
    tasks: "Tasks",
    documents: "Documents",
    opponents: "Opponents",
  };

  const totalFields = Object.values(fieldsData).reduce((s, f) => s + f.length, 0);
  const configuredEntities = Object.values(fieldsData).filter((f) => f.length > 0).length;

  const currentFields = fieldsData[selectedEntity];

  const handleAddField = () => {
    if (!newFieldName) return;
    const newField: CustomField = {
      id: `cf${Date.now()}`,
      name: newFieldName,
      type: newFieldType,
      required: newFieldRequired,
      showInList: newFieldShowInList,
      createdBy: "أنت (You)",
      createdDate: new Date().toISOString().split("T")[0],
      usageCount: 0,
      placeholder: newFieldPlaceholder || undefined,
      helpText: newFieldHelpText || undefined,
      options: (newFieldType === "Dropdown" || newFieldType === "Multi-select") ? newFieldOptions.filter(Boolean) : undefined,
      min: newFieldType === "Number" && newFieldMin ? parseFloat(newFieldMin) : undefined,
      max: newFieldType === "Number" && newFieldMax ? parseFloat(newFieldMax) : undefined,
      currency: newFieldType === "Currency" ? newFieldCurrency : undefined,
    };
    setFieldsData({
      ...fieldsData,
      [selectedEntity]: [...fieldsData[selectedEntity], newField],
    });
    resetForm();
  };

  const handleEditSave = () => {
    if (!editingField) return;
    setFieldsData({
      ...fieldsData,
      [selectedEntity]: fieldsData[selectedEntity].map((f) => f.id === editingField.id ? editingField : f),
    });
    setEditingField(null);
  };

  const handleDelete = (fieldId: string) => {
    setFieldsData({
      ...fieldsData,
      [selectedEntity]: fieldsData[selectedEntity].filter((f) => f.id !== fieldId),
    });
    setDeleteConfirm(null);
  };

  const handleMoveUp = (idx: number) => {
    if (idx === 0) return;
    const arr = [...fieldsData[selectedEntity]];
    [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
    setFieldsData({ ...fieldsData, [selectedEntity]: arr });
  };

  const handleMoveDown = (idx: number) => {
    const arr = [...fieldsData[selectedEntity]];
    if (idx === arr.length - 1) return;
    [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
    setFieldsData({ ...fieldsData, [selectedEntity]: arr });
  };

  const resetForm = () => {
    setShowAddForm(false);
    setNewFieldName("");
    setNewFieldType("Text");
    setNewFieldRequired(false);
    setNewFieldShowInList(false);
    setNewFieldPlaceholder("");
    setNewFieldHelpText("");
    setNewFieldOptions([""]);
    setNewFieldMin("");
    setNewFieldMax("");
    setNewFieldCurrency("AED");
  };

  const renderFieldPreview = () => {
    switch (newFieldType) {
      case "Text":
      case "Phone":
      case "Email":
      case "URL":
        return <Input placeholder={newFieldPlaceholder || `Enter ${newFieldName || "value"}...`} disabled />;
      case "Number":
        return <Input type="number" placeholder={`${newFieldMin || "0"} - ${newFieldMax || "∞"}`} disabled />;
      case "Date":
        return <Input type="date" disabled />;
      case "Currency":
        return (
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">{newFieldCurrency}</span>
            <Input type="number" placeholder="0.00" disabled className="flex-1" />
          </div>
        );
      case "Checkbox":
        return (
          <div className="flex items-center gap-2">
            <Switch disabled />
            <span className="text-sm text-muted-foreground">{newFieldName || "Toggle"}</span>
          </div>
        );
      case "Dropdown":
        return (
          <Select disabled>
            <SelectTrigger><SelectValue placeholder={`Select ${newFieldName || "option"}...`} /></SelectTrigger>
            <SelectContent>
              {newFieldOptions.filter(Boolean).map((opt, i) => (
                <SelectItem key={i} value={opt}>{opt}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      case "Multi-select":
        return (
          <div className="flex flex-wrap gap-1 p-2 border rounded-md min-h-[36px]">
            {newFieldOptions.filter(Boolean).slice(0, 3).map((opt, i) => (
              <Badge key={i} variant="outline" className="text-xs">{opt}</Badge>
            ))}
            {newFieldOptions.filter(Boolean).length === 0 && <span className="text-sm text-muted-foreground">Select options...</span>}
          </div>
        );
      default:
        return <Input placeholder="Preview" disabled />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Custom Field Builder</h1>
          <p className="text-muted-foreground">Add custom fields to entities for your firm</p>
        </div>
        <div className="flex items-center gap-3">
          <Card size="sm">
            <CardContent className="flex items-center gap-2 py-0">
              <Database className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Total Fields</p>
                <p className="text-sm font-semibold">{totalFields}</p>
              </div>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardContent className="flex items-center gap-2 py-0">
              <Layers className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Entities</p>
                <p className="text-sm font-semibold">{configuredEntities}</p>
              </div>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardContent className="flex items-center gap-2 py-0">
              <CheckSquare className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Last Added</p>
                <p className="text-sm font-semibold">Today</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Tabs defaultValue="cases" onValueChange={(v) => { setSelectedEntity((v ?? "cases") as EntityType); setShowAddForm(false); setEditingField(null); }}>
        <TabsList>
          <TabsTrigger value="cases">Cases ({fieldsData.cases.length})</TabsTrigger>
          <TabsTrigger value="clients">Clients ({fieldsData.clients.length})</TabsTrigger>
          <TabsTrigger value="hearings">Hearings ({fieldsData.hearings.length})</TabsTrigger>
          <TabsTrigger value="tasks">Tasks ({fieldsData.tasks.length})</TabsTrigger>
          <TabsTrigger value="documents">Documents ({fieldsData.documents.length})</TabsTrigger>
          <TabsTrigger value="opponents">Opponents ({fieldsData.opponents.length})</TabsTrigger>
        </TabsList>

        {(Object.keys(fieldsData) as EntityType[]).map((entity) => (
          <TabsContent key={entity} value={entity} className="mt-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{entityLabels[entity]} Custom Fields</h3>
              <Button
                size="sm"
                className="bg-[#000000] hover:bg-[#111111]"
                onClick={() => { setShowAddForm(true); setEditingField(null); }}
              >
                <Plus className="w-3 h-3 mr-1" /> Add Custom Field
              </Button>
            </div>

            <div className="space-y-2">
              {currentFields.map((field, idx) => (
                <div key={field.id} className="border rounded-md p-3 hover:bg-muted/30 transition-colors">
                  {editingField?.id === field.id ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-xs font-medium">Field Name</label>
                          <Input
                            value={editingField.name}
                            onChange={(e) => setEditingField({ ...editingField, name: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium">Field Type</label>
                          <Select value={editingField.type} onValueChange={(v) => setEditingField({ ...editingField, type: (v ?? "Text") as FieldType })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {(["Text", "Number", "Date", "Dropdown", "Checkbox", "Multi-select", "Currency", "Phone", "Email", "URL"] as FieldType[]).map((t) => (
                                <SelectItem key={t} value={t}>{t}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                          <Switch checked={editingField.required} onCheckedChange={(v) => setEditingField({ ...editingField, required: v })} />
                          <span className="text-xs">Required</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch checked={editingField.showInList} onCheckedChange={(v) => setEditingField({ ...editingField, showInList: v })} />
                          <span className="text-xs">Show in List</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" className="bg-[#000000] hover:bg-[#111111]" onClick={handleEditSave}>Save</Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingField(null)}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center text-xs font-mono">
                          {fieldTypeIcons[field.type]}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{field.name}</span>
                            <Badge variant="outline" className="text-xs">{field.type}</Badge>
                            {field.required && <Badge className="text-xs bg-black text-white hover:bg-black">Required</Badge>}
                            {field.showInList && <Badge variant="outline" className="text-xs">In List</Badge>}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                            <span>By {field.createdBy}</span>
                            <span>{field.createdDate}</span>
                            <span>Used in {field.usageCount} records</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => handleMoveUp(idx)} disabled={idx === 0}>
                          <ChevronUp className="w-3 h-3" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => handleMoveDown(idx)} disabled={idx === currentFields.length - 1}>
                          <ChevronDown className="w-3 h-3" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setEditingField(field)}>
                          <Edit className="w-3 h-3" />
                        </Button>
                        {deleteConfirm === field.id ? (
                          <div className="flex items-center gap-1">
                            <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => handleDelete(field.id)}>
                              Confirm
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setDeleteConfirm(null)}>
                              <X className="w-3 h-3" />
                            </Button>
                          </div>
                        ) : (
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-red-500 hover:text-red-700" onClick={() => setDeleteConfirm(field.id)}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </TabsContent>
        ))}
      </Tabs>

      {showAddForm && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-4 h-4" />
                Add Custom Field to {entityLabels[selectedEntity]}
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={resetForm}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Field Name</label>
                    <Input value={newFieldName} onChange={(e) => setNewFieldName(e.target.value)} placeholder="e.g. Priority Level" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Field Type</label>
                    <Select value={newFieldType} onValueChange={(v) => setNewFieldType((v ?? "Text") as FieldType)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(["Text", "Number", "Date", "Dropdown", "Checkbox", "Multi-select", "Currency", "Phone", "Email", "URL"] as FieldType[]).map((t) => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2">
                    <Switch checked={newFieldRequired} onCheckedChange={(v) => setNewFieldRequired(v)} />
                    <span className="text-sm">Required</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={newFieldShowInList} onCheckedChange={(v) => setNewFieldShowInList(v)} />
                    <span className="text-sm">Show in List View</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Placeholder Text</label>
                  <Input value={newFieldPlaceholder} onChange={(e) => setNewFieldPlaceholder(e.target.value)} placeholder="Optional placeholder" />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Help Text</label>
                  <Input value={newFieldHelpText} onChange={(e) => setNewFieldHelpText(e.target.value)} placeholder="Optional help text shown below the field" />
                </div>

                {(newFieldType === "Dropdown" || newFieldType === "Multi-select") && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium">Options</label>
                      <Button size="sm" variant="outline" onClick={() => setNewFieldOptions([...newFieldOptions, ""])}>
                        <Plus className="w-3 h-3 mr-1" /> Add Option
                      </Button>
                    </div>
                    {newFieldOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <Input
                          value={opt}
                          onChange={(e) => {
                            const updated = [...newFieldOptions];
                            updated[idx] = e.target.value;
                            setNewFieldOptions(updated);
                          }}
                          placeholder={`Option ${idx + 1}`}
                        />
                        {newFieldOptions.length > 1 && (
                          <Button size="sm" variant="ghost" onClick={() => setNewFieldOptions(newFieldOptions.filter((_, i) => i !== idx))}>
                            <X className="w-3 h-3" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {newFieldType === "Number" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Min Value</label>
                      <Input type="number" value={newFieldMin} onChange={(e) => setNewFieldMin(e.target.value)} placeholder="0" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Max Value</label>
                      <Input type="number" value={newFieldMax} onChange={(e) => setNewFieldMax(e.target.value)} placeholder="No limit" />
                    </div>
                  </div>
                )}

                {newFieldType === "Currency" && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Currency</label>
                    <Select value={newFieldCurrency} onValueChange={(v) => setNewFieldCurrency(v ?? "AED")}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AED">AED - UAE Dirham</SelectItem>
                        <SelectItem value="USD">USD - US Dollar</SelectItem>
                        <SelectItem value="EUR">EUR - Euro</SelectItem>
                        <SelectItem value="GBP">GBP - British Pound</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <Button className="w-full bg-[#000000] hover:bg-[#111111]" onClick={handleAddField} disabled={!newFieldName}>
                  Add Field
                </Button>
              </div>

              <div className="space-y-3">
                <label className="text-sm font-medium">Field Preview</label>
                <Card>
                  <CardContent className="pt-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <label className="text-sm font-medium">
                        {newFieldName || "Field Name"}
                        {newFieldRequired && <span className="text-red-500 ml-1">*</span>}
                      </label>
                    </div>
                    {renderFieldPreview()}
                    {newFieldHelpText && (
                      <p className="text-xs text-muted-foreground">{newFieldHelpText}</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
