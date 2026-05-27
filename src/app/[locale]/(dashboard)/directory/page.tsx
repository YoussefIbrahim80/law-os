"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Users, Search, Mail, Phone, MapPin, Grid3X3, List } from "lucide-react";

const team = [
  { id: "1", nameEn: "Ahmed Al Mansouri", nameAr: "أحمد المنصوري", role: "Managing Partner", area: "Corporate", email: "ahmed@ecase.ae", phone: "+971 50 123 4567", office: "Dubai", status: "available", ext: "101", cases: 12 },
  { id: "2", nameEn: "Sarah Khalil", nameAr: "سارة خليل", role: "Partner", area: "Litigation", email: "sarah@ecase.ae", phone: "+971 50 234 5678", office: "Dubai", status: "available", ext: "102", cases: 18 },
  { id: "3", nameEn: "Omar Rashid", nameAr: "عمر راشد", role: "Partner", area: "Real Estate", email: "omar@ecase.ae", phone: "+971 50 345 6789", office: "Abu Dhabi", status: "in-court", ext: "201", cases: 15 },
  { id: "4", nameEn: "Fatima Al Hashimi", nameAr: "فاطمة الهاشمي", role: "Partner", area: "Family", email: "fatima@ecase.ae", phone: "+971 50 456 7890", office: "Dubai", status: "available", ext: "103", cases: 22 },
  { id: "5", nameEn: "Khalid Bin Saeed", nameAr: "خالد بن سعيد", role: "Senior Associate", area: "Corporate", email: "khalid@ecase.ae", phone: "+971 55 111 2222", office: "Dubai", status: "available", ext: "104", cases: 9 },
  { id: "6", nameEn: "Layla Abbas", nameAr: "ليلى عباس", role: "Senior Associate", area: "Litigation", email: "layla@ecase.ae", phone: "+971 55 222 3333", office: "Dubai", status: "on-leave", ext: "105", cases: 7 },
  { id: "7", nameEn: "Youssef Waheed", nameAr: "يوسف وحيد", role: "Associate", area: "Corporate", email: "youssef@ecase.ae", phone: "+971 55 333 4444", office: "Dubai", status: "available", ext: "106", cases: 6 },
  { id: "8", nameEn: "Nadia Sultan", nameAr: "نادية سلطان", role: "Associate", area: "Real Estate", email: "nadia@ecase.ae", phone: "+971 55 444 5555", office: "Abu Dhabi", status: "available", ext: "202", cases: 8 },
  { id: "9", nameEn: "Rashid Al Ketbi", nameAr: "راشد الكتبي", role: "Associate", area: "Litigation", email: "rashid@ecase.ae", phone: "+971 55 555 6666", office: "Dubai", status: "in-court", ext: "107", cases: 5 },
  { id: "10", nameEn: "Maryam Jaber", nameAr: "مريم جابر", role: "Associate", area: "Family", email: "maryam@ecase.ae", phone: "+971 55 666 7777", office: "Dubai", status: "available", ext: "108", cases: 10 },
  { id: "11", nameEn: "Ali Mohammed", nameAr: "علي محمد", role: "Associate", area: "Corporate", email: "ali@ecase.ae", phone: "+971 55 777 8888", office: "Abu Dhabi", status: "available", ext: "203", cases: 4 },
  { id: "12", nameEn: "Huda Saif", nameAr: "هدى سيف", role: "Paralegal", area: "Litigation", email: "huda@ecase.ae", phone: "+971 56 111 2222", office: "Dubai", status: "available", ext: "109", cases: 0 },
  { id: "13", nameEn: "Tariq Al Zaabi", nameAr: "طارق الزعابي", role: "Paralegal", area: "Corporate", email: "tariq@ecase.ae", phone: "+971 56 222 3333", office: "Dubai", status: "offline", ext: "110", cases: 0 },
  { id: "14", nameEn: "Noura Hamdan", nameAr: "نورة حمدان", role: "Paralegal", area: "Real Estate", email: "noura@ecase.ae", phone: "+971 56 333 4444", office: "Abu Dhabi", status: "available", ext: "204", cases: 0 },
  { id: "15", nameEn: "Hamad Khamis", nameAr: "حمد خميس", role: "Admin", area: "Operations", email: "hamad@ecase.ae", phone: "+971 56 444 5555", office: "Dubai", status: "available", ext: "100", cases: 0 },
];

const statusMap: Record<string, { label: string; color: string }> = {
  available: { label: "Available", color: "bg-green-500" },
  "in-court": { label: "In Court", color: "bg-amber-500" },
  "on-leave": { label: "On Leave", color: "bg-red-500" },
  offline: { label: "Offline", color: "bg-gray-400" },
};

export default function DirectoryPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState<"grid" | "list">("grid");

  const filtered = team.filter((m) => {
    const matchSearch = m.nameEn.toLowerCase().includes(search.toLowerCase()) || m.nameAr.includes(search);
    const matchFilter = filter === "all" || m.role.toLowerCase().includes(filter) || m.area.toLowerCase().includes(filter);
    return matchSearch && matchFilter;
  });

  const roles = ["all", "partner", "senior", "associate", "paralegal", "admin"];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-serif">Firm Directory</h1>
          <p className="text-gray-500 text-sm mt-1">Team members, roles, and practice areas</p>
        </div>
        <div className="flex gap-1 border border-gray-200 rounded-md p-0.5">
          <button onClick={() => setView("grid")} className={`p-1.5 rounded ${view === "grid" ? "bg-gray-900 text-white" : "text-gray-400"}`}><Grid3X3 className="w-4 h-4" /></button>
          <button onClick={() => setView("list")} className={`p-1.5 rounded ${view === "list" ? "bg-gray-900 text-white" : "text-gray-400"}`}><List className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card><CardContent className="pt-3 text-center"><p className="text-xl font-semibold">15</p><p className="text-[10px] text-gray-500">Total</p></CardContent></Card>
        <Card><CardContent className="pt-3 text-center"><p className="text-xl font-semibold">4</p><p className="text-[10px] text-gray-500">Partners</p></CardContent></Card>
        <Card><CardContent className="pt-3 text-center"><p className="text-xl font-semibold">7</p><p className="text-[10px] text-gray-500">Associates</p></CardContent></Card>
        <Card><CardContent className="pt-3 text-center"><p className="text-xl font-semibold">3</p><p className="text-[10px] text-gray-500">Paralegals</p></CardContent></Card>
        <Card><CardContent className="pt-3 text-center"><p className="text-xl font-semibold">1</p><p className="text-[10px] text-gray-500">Admin</p></CardContent></Card>
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input placeholder="Search team..." value={search} onChange={(e) => setSearch(e.target.value)} className="ps-9" />
        </div>
        <div className="flex gap-1">
          {roles.map((r) => (
            <Button key={r} size="sm" variant={filter === r ? "default" : "outline"} onClick={() => setFilter(r)} className="capitalize text-xs">
              {r === "all" ? "All" : r}
            </Button>
          ))}
        </div>
      </div>

      {view === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((m) => (
            <Card key={m.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-4">
                <div className="flex items-start gap-3">
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center text-white text-sm font-medium">
                      {m.nameEn.split(" ").map(n => n[0]).join("").slice(0, 2)}
                    </div>
                    <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${statusMap[m.status].color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{m.nameEn}</p>
                    <p className="text-xs text-gray-400">{m.nameAr}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{m.role}</p>
                  </div>
                  <Badge className="bg-gray-100 text-gray-600 text-[9px]">{m.area}</Badge>
                </div>
                <div className="mt-3 pt-3 border-t border-gray-50 grid grid-cols-2 gap-1 text-[11px] text-gray-500">
                  <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{m.email.split("@")[0]}</span>
                  <span className="flex items-center gap-1"><Phone className="w-3 h-3" />Ext. {m.ext}</span>
                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{m.office}</span>
                  <span className="flex items-center gap-1"><Users className="w-3 h-3" />{m.cases} cases</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="pt-4">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-gray-500 text-xs"><th className="pb-2">Name</th><th className="pb-2">Role</th><th className="pb-2">Area</th><th className="pb-2">Office</th><th className="pb-2">Status</th><th className="pb-2">Cases</th></tr></thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m.id} className="border-b border-gray-50">
                    <td className="py-2 font-medium">{m.nameEn}</td>
                    <td className="py-2 text-gray-500">{m.role}</td>
                    <td className="py-2 text-gray-500">{m.area}</td>
                    <td className="py-2 text-gray-500">{m.office}</td>
                    <td className="py-2"><span className={`inline-block w-2 h-2 rounded-full ${statusMap[m.status].color} me-1.5`} />{statusMap[m.status].label}</td>
                    <td className="py-2">{m.cases}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
