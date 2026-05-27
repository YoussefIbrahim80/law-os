"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Users, Shield, Code, Building2, FileText, Plus, Edit, Trash2, Check, Lock, RotateCcw, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable } from "@/components/shared/data-table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface UserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
}

const initialUsers: UserItem[] = [
  { id: "1", name: "Dr. Ahmad Legal", email: "ahmad@firm.ae", role: "Partner", is_active: true },
  { id: "2", name: "Fatima Al Hashimi", email: "fatima@firm.ae", role: "Lawyer", is_active: true },
  { id: "3", name: "Omar Al Suwaidi", email: "omar@firm.ae", role: "Lawyer", is_active: true },
  { id: "4", name: "Noor Admin", email: "noor@firm.ae", role: "Secretary", is_active: true },
  { id: "5", name: "Khalid Tech", email: "khalid@firm.ae", role: "Admin", is_active: false },
];

const mockAuditLog = [
  { id: "1", user: "Fatima Al Hashimi", action: "Created", entity: "Case #2024/005", date: "2024-06-15 14:30" },
  { id: "2", user: "Omar Al Suwaidi", action: "Updated", entity: "Hearing - Case #2024/001", date: "2024-06-15 11:20" },
  { id: "3", user: "Noor Admin", action: "Uploaded", entity: "Document - Contract.pdf", date: "2024-06-14 16:45" },
  { id: "4", user: "Dr. Ahmad Legal", action: "Deleted", entity: "Task #342", date: "2024-06-14 09:10" },
];

type PermRole = "Admin" | "Senior Lawyer" | "Associate" | "Paralegal" | "Client";

const permRoles: PermRole[] = ["Admin", "Senior Lawyer", "Associate", "Paralegal", "Client"];

interface PermModule {
  name: string;
  category: "core" | "ai";
}

const permModules: PermModule[] = [
  { name: "Cases", category: "core" },
  { name: "Clients", category: "core" },
  { name: "Hearings", category: "core" },
  { name: "Tasks", category: "core" },
  { name: "Documents", category: "core" },
  { name: "Financials", category: "core" },
  { name: "Buildings", category: "core" },
  { name: "Time Tracking", category: "core" },
  { name: "Email", category: "core" },
  { name: "Templates", category: "core" },
  { name: "Reports", category: "core" },
  { name: "AI Assistant", category: "ai" },
  { name: "Doc Analysis", category: "ai" },
  { name: "Contract Review", category: "ai" },
  { name: "Legal Research", category: "ai" },
  { name: "Case Prediction", category: "ai" },
  { name: "Voice Notes", category: "ai" },
  { name: "Case Summaries", category: "ai" },
];

type PermMatrix = Record<PermRole, Record<string, boolean>>;

function buildDefaultPermissions(): PermMatrix {
  const m: PermMatrix = {} as PermMatrix;
  for (const role of permRoles) {
    m[role] = {};
    for (const mod of permModules) {
      if (role === "Admin") {
        m[role][mod.name] = true;
      } else if (role === "Senior Lawyer") {
        m[role][mod.name] = true;
      } else if (role === "Associate") {
        if (mod.category === "core") {
          m[role][mod.name] = true;
        } else {
          m[role][mod.name] = ["AI Assistant", "Legal Research", "Doc Analysis"].includes(mod.name);
        }
      } else if (role === "Paralegal") {
        m[role][mod.name] = ["Cases", "Tasks", "Documents", "Time Tracking"].includes(mod.name);
      } else {
        m[role][mod.name] = false;
      }
    }
  }
  return m;
}

export default function SettingsPage() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const [users, setUsers] = useState<UserItem[]>(initialUsers);
  const [userDialogOpen, setUserDialogOpen] = useState(false);
  const [editUser, setEditUser] = useState<UserItem | null>(null);
  const [deleteUser, setDeleteUser] = useState<UserItem | null>(null);
  const [newUser, setNewUser] = useState({ name: "", email: "", role: "" });
  const [firmSaved, setFirmSaved] = useState(false);
  const [firmName, setFirmName] = useState("Al Rashid & Partners");
  const [firmNameAr, setFirmNameAr] = useState("الراشد وشركاه");
  const [permissions, setPermissions] = useState<PermMatrix>(buildDefaultPermissions);
  const [permSaved, setPermSaved] = useState(false);
  const currentUserRole: PermRole = "Admin";

  const handleAddUser = () => {
    setUsers((prev) => [...prev, { ...newUser, id: Date.now().toString(), is_active: true }]);
    setNewUser({ name: "", email: "", role: "" });
    setUserDialogOpen(false);
  };

  const handleToggleActive = (id: string) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, is_active: !u.is_active } : u)));
  };

  const handleDeleteUser = (id: string) => {
    setUsers((prev) => prev.filter((u) => u.id !== id));
    setDeleteUser(null);
  };

  const handleEditSave = () => {
    if (!editUser) return;
    setUsers((prev) => prev.map((u) => (u.id === editUser.id ? editUser : u)));
    setEditUser(null);
  };

  const handleFirmSave = () => {
    setFirmSaved(true);
    setTimeout(() => setFirmSaved(false), 2000);
  };

  const togglePermission = (role: PermRole, moduleName: string) => {
    setPermissions((prev) => ({
      ...prev,
      [role]: { ...prev[role], [moduleName]: !prev[role][moduleName] },
    }));
  };

  const handlePermSave = () => {
    setPermSaved(true);
    setTimeout(() => setPermSaved(false), 2500);
  };

  const handlePermReset = () => {
    setPermissions(buildDefaultPermissions());
  };

  const userColumns = [
    { key: "name", header: tCommon("name") },
    { key: "email", header: "Email" },
    { key: "role", header: t("role"), render: (item: UserItem) => <Badge variant="outline">{item.role}</Badge> },
    { key: "is_active", header: tCommon("status"), render: (item: UserItem) => (
      <button onClick={() => handleToggleActive(item.id)}>
        <Badge className={`cursor-pointer ${item.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
          {item.is_active ? tCommon("active") : tCommon("inactive")}
        </Badge>
      </button>
    )},
    { key: "actions", header: tCommon("actions"), render: (item: UserItem) => (
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={() => setEditUser({ ...item })}><Edit className="w-4 h-4" /></Button>
        <Button variant="ghost" size="icon" className="text-red-500" onClick={() => setDeleteUser(item)}><Trash2 className="w-4 h-4" /></Button>
      </div>
    )},
  ];

  const auditColumns = [
    { key: "date", header: tCommon("date") },
    { key: "user", header: "User" },
    { key: "action", header: "Action", render: (item: (typeof mockAuditLog)[0]) => <Badge variant="outline">{item.action}</Badge> },
    { key: "entity", header: "Entity" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      <Tabs defaultValue="users">
        <TabsList className="flex-wrap">
          <TabsTrigger value="users"><Users className="w-4 h-4 me-1" />{t("users")}</TabsTrigger>
          <TabsTrigger value="roles"><Shield className="w-4 h-4 me-1" />{t("roles")}</TabsTrigger>
          <TabsTrigger value="codes"><Code className="w-4 h-4 me-1" />{t("lookupCodes")}</TabsTrigger>
          <TabsTrigger value="firm"><Building2 className="w-4 h-4 me-1" />{t("firmSettings")}</TabsTrigger>
          <TabsTrigger value="permissions"><Lock className="w-4 h-4 me-1" />Permissions</TabsTrigger>
          <TabsTrigger value="audit"><FileText className="w-4 h-4 me-1" />{t("auditLog")}</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>{t("users")}</CardTitle>
              <Dialog open={userDialogOpen} onOpenChange={setUserDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-[#000000] hover:bg-[#111111]"><Plus className="w-4 h-4 me-2" />{t("newUser")}</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>{t("newUser")}</DialogTitle></DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-2"><Label>Full Name</Label><Input value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} /></div>
                    <div className="space-y-2"><Label>Email</Label><Input type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} /></div>
                    <div className="space-y-2">
                      <Label>{t("role")}</Label>
                      <Select value={newUser.role} onValueChange={(v) => setNewUser({ ...newUser, role: v ?? "" })}>
                        <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Admin">Admin</SelectItem>
                          <SelectItem value="Partner">Partner</SelectItem>
                          <SelectItem value="Lawyer">Lawyer</SelectItem>
                          <SelectItem value="Secretary">Secretary</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button className="w-full bg-[#000000] hover:bg-[#111111]" onClick={handleAddUser}>{tCommon("save")}</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent><DataTable columns={userColumns} data={users} /></CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roles" className="mt-6">
          <Card>
            <CardHeader><CardTitle>{t("roles")}</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {["Admin", "Partner", "Lawyer", "Secretary", "Client"].map((role) => (
                  <div key={role} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-medium">{role}</h3>
                      <Badge variant="outline">{users.filter(u => u.role === role).length} users</Badge>
                    </div>
                    <p className="text-sm text-gray-500 mb-3">
                      {role === "Admin" && "Full access to all features and settings"}
                      {role === "Partner" && "Full access with financial reporting"}
                      {role === "Lawyer" && "Case, hearing, and task management"}
                      {role === "Secretary" && "Read access + hearing roll generation"}
                      {role === "Client" && "Portal access only - view own cases"}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {role === "Admin" && ["All Permissions"].map(p => <Badge key={p} className="bg-[#000000]/10 text-[#000000] text-[10px]">{p}</Badge>)}
                      {role === "Partner" && ["Cases", "Hearings", "Financial", "Reports"].map(p => <Badge key={p} className="bg-[#000000]/10 text-[#000000] text-[10px]">{p}</Badge>)}
                      {role === "Lawyer" && ["Cases", "Hearings", "Tasks", "Documents"].map(p => <Badge key={p} className="bg-[#000000]/10 text-[#000000] text-[10px]">{p}</Badge>)}
                      {role === "Secretary" && ["Read Cases", "Hearings", "Roll Print"].map(p => <Badge key={p} className="bg-[#000000]/10 text-[#000000] text-[10px]">{p}</Badge>)}
                      {role === "Client" && ["View Cases", "View Hearings", "View Documents"].map(p => <Badge key={p} className="bg-[#000000]/10 text-[#000000] text-[10px]">{p}</Badge>)}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="codes" className="mt-6">
          <Card>
            <CardHeader><CardTitle>{t("lookupCodes")}</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { name: "Courts", count: 12 }, { name: "Case Types", count: 8 },
                  { name: "Case Statuses", count: 7 }, { name: "Hearing Types", count: 5 },
                  { name: "Emirates", count: 7 }, { name: "Task Types", count: 6 },
                  { name: "Unit Types", count: 4 }, { name: "Payment Methods", count: 3 },
                ].map((cat) => (
                  <div key={cat.name} className="p-4 border rounded-lg text-center hover:bg-gray-50 transition-colors">
                    <p className="font-medium text-sm">{cat.name}</p>
                    <p className="text-2xl font-bold text-[#333333] mt-1">{cat.count}</p>
                    <p className="text-xs text-gray-500">entries</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="firm" className="mt-6">
          <Card>
            <CardHeader><CardTitle>{t("firmSettings")}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("firmName")} (EN)</Label><Input value={firmName} onChange={(e) => setFirmName(e.target.value)} /></div>
                <div className="space-y-2"><Label>{t("firmName")} (AR)</Label><Input dir="rtl" value={firmNameAr} onChange={(e) => setFirmNameAr(e.target.value)} /></div>
              </div>
              <div className="space-y-2"><Label>{t("firmLogo")}</Label><Input type="file" accept="image/*" /></div>
              <div className="flex items-center justify-between">
                <Label>{t("language")}</Label>
                <Select defaultValue="en"><SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="ar">العربية</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button className="bg-[#000000] hover:bg-[#111111]" onClick={handleFirmSave}>
                {firmSaved ? <><Check className="w-4 h-4 me-2" />Saved!</> : tCommon("save")}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="permissions" className="mt-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Role Permissions Matrix</CardTitle>
                  <p className="text-sm text-gray-500 mt-1">
                    Configure module access for each role across the system
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">
                    Your role: <strong className="ml-1">{currentUserRole}</strong>
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded border overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b">
                      <th className="text-left py-2.5 px-4 font-medium text-gray-700 min-w-[180px]">
                        Module
                      </th>
                      {permRoles.map((role) => (
                        <th key={role} className="text-center py-2.5 px-3 font-medium text-gray-700 min-w-[100px]">
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="text-xs">{role}</span>
                            {role === currentUserRole && (
                              <span className="text-[9px] text-gray-400">(you)</span>
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {/* Core Modules group header */}
                    <tr className="bg-gray-50/60">
                      <td colSpan={permRoles.length + 1} className="py-1.5 px-4 text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
                        Core Modules
                      </td>
                    </tr>
                    {permModules
                      .filter((m) => m.category === "core")
                      .map((mod) => (
                        <tr key={mod.name} className="border-b last:border-b-0 hover:bg-gray-50/40">
                          <td className="py-2 px-4 text-gray-700">{mod.name}</td>
                          {permRoles.map((role) => (
                            <td key={role} className="text-center py-2 px-3">
                              <input
                                type="checkbox"
                                checked={permissions[role][mod.name]}
                                onChange={() => togglePermission(role, mod.name)}
                                className="h-4 w-4 rounded border-gray-300 accent-black cursor-pointer"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    {/* AI Features group header */}
                    <tr className="bg-gray-50/60">
                      <td colSpan={permRoles.length + 1} className="py-1.5 px-4 text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
                        AI Features
                      </td>
                    </tr>
                    {permModules
                      .filter((m) => m.category === "ai")
                      .map((mod) => (
                        <tr key={mod.name} className="border-b last:border-b-0 hover:bg-gray-50/40">
                          <td className="py-2 px-4 text-gray-700">{mod.name}</td>
                          {permRoles.map((role) => (
                            <td key={role} className="text-center py-2 px-3">
                              <input
                                type="checkbox"
                                checked={permissions[role][mod.name]}
                                onChange={() => togglePermission(role, mod.name)}
                                className="h-4 w-4 rounded border-gray-300 accent-black cursor-pointer"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 rounded p-3">
                <Info className="w-3.5 h-3.5 flex-shrink-0" />
                Changes will affect all users with the selected role.
              </div>

              <div className="flex items-center gap-3">
                <Button className="bg-[#000000] hover:bg-[#111111]" onClick={handlePermSave}>
                  {permSaved ? <><Check className="w-4 h-4 me-2" />Permissions Saved</> : <><Shield className="w-4 h-4 me-2" />Save Permissions</>}
                </Button>
                <Button variant="outline" onClick={handlePermReset}>
                  <RotateCcw className="w-4 h-4 me-2" />Reset to Default
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="mt-6">
          <Card>
            <CardHeader><CardTitle>{t("auditLog")}</CardTitle></CardHeader>
            <CardContent><DataTable columns={auditColumns} data={mockAuditLog} /></CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit User Dialog */}
      <Dialog open={!!editUser} onOpenChange={(open) => !open && setEditUser(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit User</DialogTitle></DialogHeader>
          {editUser && (
            <div className="space-y-4">
              <div className="space-y-2"><Label>Full Name</Label><Input value={editUser.name} onChange={(e) => setEditUser({ ...editUser, name: e.target.value })} /></div>
              <div className="space-y-2"><Label>Email</Label><Input value={editUser.email} onChange={(e) => setEditUser({ ...editUser, email: e.target.value })} /></div>
              <div className="space-y-2">
                <Label>{t("role")}</Label>
                <Select value={editUser.role} onValueChange={(v) => setEditUser({ ...editUser, role: v ?? "" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Admin">Admin</SelectItem>
                    <SelectItem value="Partner">Partner</SelectItem>
                    <SelectItem value="Lawyer">Lawyer</SelectItem>
                    <SelectItem value="Secretary">Secretary</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-3">
                <Button className="flex-1 bg-[#000000] hover:bg-[#111111]" onClick={handleEditSave}>{tCommon("save")}</Button>
                <Button variant="outline" onClick={() => setEditUser(null)}>{tCommon("cancel")}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete User Confirmation */}
      <Dialog open={!!deleteUser} onOpenChange={(open) => !open && setDeleteUser(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete User</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">Are you sure you want to delete <strong>{deleteUser?.name}</strong>?</p>
          <div className="flex gap-3 mt-4">
            <Button variant="destructive" className="flex-1" onClick={() => deleteUser && handleDeleteUser(deleteUser.id)}>Delete</Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteUser(null)}>Cancel</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
