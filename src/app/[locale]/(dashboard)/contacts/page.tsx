"use client";

import { useState } from "react";
import {
  Plus,
  Search,
  Filter,
  Users,
  UserPlus,
  Link2,
  ArrowLeft,
  Download,
  Upload,
  Merge,
  Phone,
  Mail,
  Building2,
  MapPin,
  X,
  Star,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ContactType = "Client" | "Opposing" | "Lawyer" | "Judge" | "Expert" | "Court Staff" | "Other";

interface Contact {
  id: string;
  nameAr: string;
  nameEn: string;
  type: ContactType;
  organization: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  tags: string[];
  linkedCases: string[];
  relatedContacts: { contactId: string; relationship: string }[];
  lastEmailDate: string;
  lastCallDate: string;
  createdDate: string;
  notesHistory: { date: string; text: string }[];
}

const contactTypes: ContactType[] = ["Client", "Opposing", "Lawyer", "Judge", "Expert", "Court Staff", "Other"];

const typeColors: Record<ContactType, string> = {
  Client: "bg-green-100 text-green-800",
  Opposing: "bg-red-100 text-red-800",
  Lawyer: "bg-blue-100 text-blue-800",
  Judge: "bg-purple-100 text-purple-800",
  Expert: "bg-amber-100 text-amber-800",
  "Court Staff": "bg-gray-100 text-gray-800",
  Other: "bg-gray-100 text-gray-600",
};

const initialContacts: Contact[] = [
  { id: "1", nameAr: "خالد بن سعيد الفلاسي", nameEn: "Khaled Al Falasi", type: "Client", organization: "فلاسي للتجارة", phone: "+971 50 111 2233", email: "khaled@falasi.ae", address: "دبي، الخليج التجاري", notes: "عميل رئيسي منذ 2022", tags: ["VIP", "Corporate"], linkedCases: ["2026/001", "2026/015"], relatedContacts: [{ contactId: "5", relationship: "Lawyer for opponent in 2026/001" }], lastEmailDate: "2026-05-20", lastCallDate: "2026-05-19", createdDate: "2022-03-15", notesHistory: [{ date: "2026-05-20", text: "ناقشنا تحديث القضية" }, { date: "2026-04-10", text: "طلب مراجعة العقد" }] },
  { id: "2", nameAr: "مريم عبدالله الحمادي", nameEn: "Mariam Al Hammadi", type: "Client", organization: "—", phone: "+971 55 222 3344", email: "mariam.h@gmail.com", address: "أبوظبي، شارع الكورنيش", notes: "قضية أحوال شخصية", tags: ["Individual"], linkedCases: ["2026/003"], relatedContacts: [], lastEmailDate: "2026-05-18", lastCallDate: "2026-05-15", createdDate: "2025-11-20", notesHistory: [{ date: "2026-05-18", text: "تأكيد موعد الجلسة" }] },
  { id: "3", nameAr: "أحمد راشد المنصوري", nameEn: "Ahmed Al Mansouri", type: "Lawyer", organization: "المنصوري للمحاماة", phone: "+971 50 333 4455", email: "ahmed@mansouri-law.ae", address: "دبي، مركز دبي المالي العالمي", notes: "محامي شريك", tags: ["Partner"], linkedCases: ["2026/001", "2026/005", "2026/007"], relatedContacts: [{ contactId: "1", relationship: "Lead lawyer for Khaled" }], lastEmailDate: "2026-05-21", lastCallDate: "2026-05-21", createdDate: "2020-01-10", notesHistory: [{ date: "2026-05-21", text: "مناقشة استراتيجية القضية" }] },
  { id: "4", nameAr: "القاضي عبدالعزيز الشامسي", nameEn: "Judge Abdulaziz Al Shamsi", type: "Judge", organization: "محاكم دبي", phone: "—", email: "—", address: "محاكم دبي، ديرة", notes: "القاضي المختص بالقضايا التجارية", tags: ["Commercial Court"], linkedCases: ["2026/001", "2026/009"], relatedContacts: [], lastEmailDate: "—", lastCallDate: "—", createdDate: "2023-06-01", notesHistory: [] },
  { id: "5", nameAr: "سارة محمد الهاشمي", nameEn: "Sara Al Hashimi", type: "Opposing", organization: "الهاشمي وشركاه", phone: "+971 56 555 6677", email: "sara@hashimi-legal.ae", address: "دبي، البرشاء", notes: "محامية الطرف المقابل في قضية الفلاسي", tags: ["Opponent Counsel"], linkedCases: ["2026/001"], relatedContacts: [{ contactId: "1", relationship: "Opposing counsel for Khaled in 2026/001" }], lastEmailDate: "2026-05-17", lastCallDate: "2026-05-10", createdDate: "2024-02-15", notesHistory: [{ date: "2026-05-17", text: "تبادل المذكرات" }] },
  { id: "6", nameAr: "د. فاطمة يوسف الكعبي", nameEn: "Dr. Fatima Al Kaabi", type: "Expert", organization: "مكتب الخبرة العقارية", phone: "+971 50 666 7788", email: "fatima@real-estate-expert.ae", address: "أبوظبي، جزيرة الريم", notes: "خبيرة عقارية معتمدة", tags: ["Real Estate", "Certified"], linkedCases: ["2026/005", "2026/011"], relatedContacts: [], lastEmailDate: "2026-05-16", lastCallDate: "2026-05-14", createdDate: "2023-09-20", notesHistory: [{ date: "2026-05-16", text: "استلام تقرير الخبرة" }] },
  { id: "7", nameAr: "عمر خليفة السويدي", nameEn: "Omar Al Suwaidi", type: "Lawyer", organization: "المنصوري للمحاماة", phone: "+971 55 777 8899", email: "omar@mansouri-law.ae", address: "دبي، مركز دبي المالي العالمي", notes: "محامي مشارك", tags: ["Associate"], linkedCases: ["2026/003", "2026/009", "2026/013"], relatedContacts: [{ contactId: "3", relationship: "Works under Ahmed at same firm" }], lastEmailDate: "2026-05-20", lastCallDate: "2026-05-19", createdDate: "2021-05-01", notesHistory: [] },
  { id: "8", nameAr: "نورة سلطان الكتبي", nameEn: "Noura Al Ketbi", type: "Client", organization: "الكتبي العقارية", phone: "+971 50 888 9900", email: "noura@ketbi-prop.ae", address: "الشارقة، المجاز", notes: "عميلة — نزاع عقاري", tags: ["Real Estate"], linkedCases: ["2026/009"], relatedContacts: [], lastEmailDate: "2026-05-15", lastCallDate: "2026-05-12", createdDate: "2025-08-10", notesHistory: [{ date: "2026-05-15", text: "تحديث حول حكم المحكمة" }] },
  { id: "9", nameAr: "ياسر علي الزعابي", nameEn: "Yasser Al Zaabi", type: "Opposing", organization: "—", phone: "+971 56 999 0011", email: "yasser.z@hotmail.com", address: "عجمان", notes: "طرف مقابل — قضية عمالية", tags: ["Individual"], linkedCases: ["2026/007"], relatedContacts: [], lastEmailDate: "2026-05-10", lastCallDate: "—", createdDate: "2026-01-05", notesHistory: [] },
  { id: "10", nameAr: "حمد راشد الشامسي", nameEn: "Hamad Al Shamsi", type: "Client", organization: "—", phone: "+971 50 100 2233", email: "hamad.shamsi@gmail.com", address: "رأس الخيمة", notes: "قضية تجارية معلقة", tags: ["Individual"], linkedCases: ["2026/011"], relatedContacts: [], lastEmailDate: "2026-05-08", lastCallDate: "2026-05-05", createdDate: "2025-12-01", notesHistory: [{ date: "2026-05-08", text: "القضية معلقة — بانتظار رد المحكمة" }] },
  { id: "11", nameAr: "عائشة حسن البلوشي", nameEn: "Aisha Al Balushi", type: "Court Staff", organization: "محاكم أبوظبي", phone: "+971 2 444 5566", email: "aisha.b@adj.gov.ae", address: "أبوظبي، المدينة القضائية", notes: "مسجل قضايا", tags: ["Clerk"], linkedCases: ["2026/003", "2026/005"], relatedContacts: [], lastEmailDate: "2026-05-14", lastCallDate: "2026-05-13", createdDate: "2024-04-01", notesHistory: [] },
  { id: "12", nameAr: "محمد سيف النعيمي", nameEn: "Mohammed Al Nuaimi", type: "Expert", organization: "مكتب النعيمي للمحاسبة", phone: "+971 50 200 3344", email: "m.nuaimi@accounting.ae", address: "دبي، ديرة", notes: "خبير محاسبي معتمد", tags: ["Accounting", "Certified"], linkedCases: ["2026/001", "2026/015"], relatedContacts: [], lastEmailDate: "2026-05-19", lastCallDate: "2026-05-18", createdDate: "2022-07-15", notesHistory: [{ date: "2026-05-19", text: "تقديم تقرير المحاسبة النهائي" }] },
  { id: "13", nameAr: "ليلى أحمد النعيمي", nameEn: "Laila Al Nuaimi", type: "Client", organization: "—", phone: "+971 55 300 4455", email: "laila.n@yahoo.com", address: "الفجيرة", notes: "قضية منتهية — تسوية", tags: ["Settled"], linkedCases: ["2026/017"], relatedContacts: [], lastEmailDate: "2026-04-25", lastCallDate: "2026-04-20", createdDate: "2025-06-10", notesHistory: [] },
  { id: "14", nameAr: "سعيد محمد الظاهري", nameEn: "Saeed Al Dhaheri", type: "Client", organization: "مجموعة الظاهري التجارية", phone: "+971 50 400 5566", email: "saeed@dhaheri-group.ae", address: "أبوظبي، الخالدية", notes: "عميل شركات — عقود", tags: ["Corporate", "Contracts"], linkedCases: ["2026/015"], relatedContacts: [{ contactId: "12", relationship: "Expert witness for Saeed's case" }], lastEmailDate: "2026-05-13", lastCallDate: "2026-05-11", createdDate: "2024-10-01", notesHistory: [{ date: "2026-05-13", text: "مراجعة العقد الجديد" }] },
  { id: "15", nameAr: "فاطمة يوسف البلوشي", nameEn: "Fatima Al Balushi", type: "Client", organization: "—", phone: "+971 55 500 6677", email: "fatima.b@outlook.com", address: "العين", notes: "نزاع إيجاري", tags: ["Individual", "Rental"], linkedCases: ["2026/013"], relatedContacts: [], lastEmailDate: "2026-05-16", lastCallDate: "2026-05-14", createdDate: "2025-09-15", notesHistory: [] },
  { id: "16", nameAr: "القاضي سلطان المهيري", nameEn: "Judge Sultan Al Muhairi", type: "Judge", organization: "محاكم أبوظبي", phone: "—", email: "—", address: "أبوظبي، المدينة القضائية", notes: "قاضي الاستئناف", tags: ["Appeal Court"], linkedCases: ["2026/003"], relatedContacts: [], lastEmailDate: "—", lastCallDate: "—", createdDate: "2024-01-15", notesHistory: [] },
  { id: "17", nameAr: "راشد عبدالله المرر", nameEn: "Rashid Al Murar", type: "Opposing", organization: "شركة المرر للمقاولات", phone: "+971 56 700 8899", email: "rashid@murar-const.ae", address: "دبي، القصيص", notes: "الطرف المقابل — قضية بناء", tags: ["Construction"], linkedCases: ["2026/005"], relatedContacts: [], lastEmailDate: "2026-05-12", lastCallDate: "2026-05-08", createdDate: "2025-03-20", notesHistory: [{ date: "2026-05-12", text: "رفض عرض التسوية" }] },
  { id: "18", nameAr: "عبدالرحمن ناصر المزروعي", nameEn: "Abdulrahman Al Mazrouei", type: "Client", organization: "—", phone: "+971 50 800 9900", email: "abdulrahman.m@gmail.com", address: "أم القيوين", notes: "قضية عمالية", tags: ["Individual", "Labor"], linkedCases: ["2026/007"], relatedContacts: [{ contactId: "9", relationship: "Opposing party in labor case 2026/007" }], lastEmailDate: "2026-05-14", lastCallDate: "2026-05-12", createdDate: "2025-12-20", notesHistory: [{ date: "2026-05-14", text: "تحضير لجلسة الخبرة" }] },
  { id: "19", nameAr: "هند سالم الكعبي", nameEn: "Hind Al Kaabi", type: "Court Staff", organization: "محاكم دبي", phone: "+971 4 555 6677", email: "hind.k@dc.gov.ae", address: "دبي، محاكم دبي", notes: "مسؤولة التسجيل — الدائرة التجارية", tags: ["Commercial Registry"], linkedCases: ["2026/001", "2026/009"], relatedContacts: [], lastEmailDate: "2026-05-20", lastCallDate: "2026-05-18", createdDate: "2023-11-01", notesHistory: [] },
  { id: "20", nameAr: "سلمان جمعة الحوسني", nameEn: "Salman Al Hosani", type: "Other", organization: "مكتب ترجمة الحوسني", phone: "+971 50 900 1122", email: "salman@hosani-trans.ae", address: "دبي، الممزر", notes: "مترجم قانوني محلف", tags: ["Translator", "Sworn"], linkedCases: ["2026/001", "2026/003", "2026/005"], relatedContacts: [], lastEmailDate: "2026-05-19", lastCallDate: "2026-05-17", createdDate: "2021-02-10", notesHistory: [{ date: "2026-05-19", text: "تسليم ترجمة العقد" }] },
];

const duplicatePairs = [
  { a: "فاطمة يوسف الكعبي", b: "فاطمة يوسف البلوشي", reason: "Similar first and middle names" },
  { a: "حمد راشد الشامسي", b: "القاضي عبدالعزيز الشامسي", reason: "Same family name — Al Shamsi" },
];

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>(initialContacts);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [filterType, setFilterType] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [newContact, setNewContact] = useState({
    nameAr: "", nameEn: "", type: "" as ContactType | "", organization: "", phone: "", email: "", address: "", notes: "", tags: "",
  });

  const totalContacts = contacts.length;
  const newThisMonth = contacts.filter((c) => c.createdDate >= "2026-05-01").length;
  const mostConnected = contacts.reduce((best, c) => c.linkedCases.length > best.linkedCases.length ? c : best, contacts[0]);

  const filtered = contacts.filter((c) => {
    if (filterType !== "all" && c.type !== filterType) return false;
    if (searchQuery && !c.nameAr.includes(searchQuery) && !c.nameEn.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const handleAdd = () => {
    const contact: Contact = {
      id: Date.now().toString(),
      nameAr: newContact.nameAr,
      nameEn: newContact.nameEn,
      type: (newContact.type || "Other") as ContactType,
      organization: newContact.organization || "—",
      phone: newContact.phone,
      email: newContact.email,
      address: newContact.address,
      notes: newContact.notes,
      tags: newContact.tags ? newContact.tags.split(",").map((t) => t.trim()) : [],
      linkedCases: [],
      relatedContacts: [],
      lastEmailDate: "—",
      lastCallDate: "—",
      createdDate: new Date().toISOString().split("T")[0],
      notesHistory: [],
    };
    setContacts((prev) => [contact, ...prev]);
    setNewContact({ nameAr: "", nameEn: "", type: "", organization: "", phone: "", email: "", address: "", notes: "", tags: "" });
    setAddOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Contact Manager (CRM)</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setMergeOpen(true)}>
            <Merge className="w-4 h-4 me-2" /> Merge Duplicates
          </Button>
          <Button variant="outline" size="sm">
            <Upload className="w-4 h-4 me-2" /> Import CSV
          </Button>
          <Button variant="outline" size="sm">
            <Download className="w-4 h-4 me-2" /> Export CSV
          </Button>
          <Button className="bg-[#000000] hover:bg-[#111111]" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4 me-2" /> Add Contact
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><Users className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Total Contacts</p>
                <p className="text-2xl font-bold">{totalContacts}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><UserPlus className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">New This Month</p>
                <p className="text-2xl font-bold">{newThisMonth}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><Star className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Most Connected</p>
                <p className="text-lg font-bold truncate">{mostConnected.nameEn}</p>
                <p className="text-xs text-muted-foreground">{mostConnected.linkedCases.length} cases</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {selectedContact ? (
        <div className="space-y-4">
          <Button variant="ghost" size="sm" onClick={() => setSelectedContact(null)}>
            <ArrowLeft className="w-4 h-4 me-1" /> Back to Contacts
          </Button>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{selectedContact.nameAr}</CardTitle>
                    <Badge className={typeColors[selectedContact.type]}>{selectedContact.type}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">{selectedContact.nameEn}</p>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="flex items-center gap-2"><Building2 className="w-4 h-4 text-muted-foreground" /> {selectedContact.organization}</div>
                    <div className="flex items-center gap-2"><Phone className="w-4 h-4 text-muted-foreground" /> {selectedContact.phone}</div>
                    <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-muted-foreground" /> {selectedContact.email}</div>
                    <div className="flex items-center gap-2"><MapPin className="w-4 h-4 text-muted-foreground" /> {selectedContact.address}</div>
                  </div>
                  <div className="flex flex-wrap gap-1 pt-2">
                    {selectedContact.tags.map((t) => (
                      <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-3 border-t text-sm">
                    <div><span className="text-muted-foreground">Last Email:</span> {selectedContact.lastEmailDate}</div>
                    <div><span className="text-muted-foreground">Last Call:</span> {selectedContact.lastCallDate}</div>
                  </div>
                  {selectedContact.notes && <p className="text-sm text-muted-foreground pt-2 border-t">{selectedContact.notes}</p>}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-sm">Related Cases</CardTitle></CardHeader>
                <CardContent>
                  {selectedContact.linkedCases.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {selectedContact.linkedCases.map((c) => (
                        <Badge key={c} variant="outline">{c}</Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No linked cases</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-sm">Relationship Map</CardTitle></CardHeader>
                <CardContent>
                  {selectedContact.relatedContacts.length > 0 ? (
                    <div className="space-y-2">
                      {selectedContact.relatedContacts.map((r) => {
                        const related = contacts.find((c) => c.id === r.contactId);
                        return (
                          <div key={r.contactId} className="flex items-center justify-between p-2 rounded-md bg-muted/50 text-sm">
                            <div className="flex items-center gap-2">
                              <Link2 className="w-4 h-4 text-muted-foreground" />
                              <span className="font-medium">{related?.nameAr || "Unknown"}</span>
                            </div>
                            <span className="text-xs text-muted-foreground">{r.relationship}</span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No linked contacts</p>
                  )}
                </CardContent>
              </Card>
            </div>

            <div>
              <Card>
                <CardHeader><CardTitle className="text-sm">Notes History</CardTitle></CardHeader>
                <CardContent>
                  {selectedContact.notesHistory.length > 0 ? (
                    <div className="space-y-3">
                      {selectedContact.notesHistory.map((n, i) => (
                        <div key={i} className="border-b pb-2 last:border-0">
                          <p className="text-xs text-muted-foreground">{n.date}</p>
                          <p className="text-sm">{n.text}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No notes yet</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search by name..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
            </div>
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Select value={filterType} onValueChange={(v) => setFilterType(v ?? "all")}>
              <SelectTrigger className="w-44"><SelectValue placeholder="All Types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {contactTypes.map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-3 font-medium">Name</th>
                      <th className="p-3 font-medium">Type</th>
                      <th className="p-3 font-medium">Organization</th>
                      <th className="p-3 font-medium">Phone</th>
                      <th className="p-3 font-medium">Email</th>
                      <th className="p-3 font-medium text-center">Cases</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((c) => (
                      <tr key={c.id} className="border-b hover:bg-muted/50 transition-colors cursor-pointer" onClick={() => setSelectedContact(c)}>
                        <td className="p-3">
                          <div className="font-medium">{c.nameAr}</div>
                          <div className="text-xs text-muted-foreground">{c.nameEn}</div>
                        </td>
                        <td className="p-3"><Badge className={typeColors[c.type] + " text-xs"}>{c.type}</Badge></td>
                        <td className="p-3 text-muted-foreground">{c.organization}</td>
                        <td className="p-3 text-xs">{c.phone}</td>
                        <td className="p-3 text-xs truncate max-w-[180px]">{c.email}</td>
                        <td className="p-3 text-center"><Badge variant="outline">{c.linkedCases.length}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add Contact Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Contact</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Name (Arabic)</Label>
                <Input value={newContact.nameAr} onChange={(e) => setNewContact({ ...newContact, nameAr: e.target.value })} placeholder="الاسم بالعربية" />
              </div>
              <div className="space-y-2">
                <Label>Name (English)</Label>
                <Input value={newContact.nameEn} onChange={(e) => setNewContact({ ...newContact, nameEn: e.target.value })} placeholder="Name in English" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={newContact.type} onValueChange={(v) => setNewContact({ ...newContact, type: (v ?? "") as ContactType | "" })}>
                <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>
                  {contactTypes.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Organization</Label>
              <Input value={newContact.organization} onChange={(e) => setNewContact({ ...newContact, organization: e.target.value })} placeholder="Firm / Company" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input value={newContact.phone} onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })} placeholder="+971 ..." />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={newContact.email} onChange={(e) => setNewContact({ ...newContact, email: e.target.value })} placeholder="email@example.com" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Input value={newContact.address} onChange={(e) => setNewContact({ ...newContact, address: e.target.value })} placeholder="Address" />
            </div>
            <div className="space-y-2">
              <Label>Tags (comma-separated)</Label>
              <Input value={newContact.tags} onChange={(e) => setNewContact({ ...newContact, tags: e.target.value })} placeholder="VIP, Corporate, ..." />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Input value={newContact.notes} onChange={(e) => setNewContact({ ...newContact, notes: e.target.value })} placeholder="Additional notes" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button className="bg-[#000000] hover:bg-[#111111]" onClick={handleAdd}>Add Contact</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Merge Duplicates Dialog */}
      <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Potential Duplicates</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Found {duplicatePairs.length} potential duplicate pairs based on name similarity.</p>
            {duplicatePairs.map((d, i) => (
              <div key={i} className="rounded-md border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{d.a}</p>
                    <p className="text-sm font-medium">{d.b}</p>
                  </div>
                  <Badge variant="outline" className="text-xs">{d.reason}</Badge>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="text-xs">
                    <Merge className="w-3 h-3 me-1" /> Merge
                  </Button>
                  <Button size="sm" variant="ghost" className="text-xs">
                    <X className="w-3 h-3 me-1" /> Dismiss
                  </Button>
                </div>
              </div>
            ))}
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setMergeOpen(false)}>Close</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
