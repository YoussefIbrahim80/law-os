"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FileText,
  Search,
  Plus,
  Eye,
  Clock,
  Globe,
  FolderOpen,
  X,
  ChevronRight,
  Scale,
  Briefcase,
  ScrollText,
  Handshake,
  FileSignature,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Template {
  id: string;
  name: string;
  nameAr: string;
  category: string;
  description: string;
  language: "en" | "ar" | "both";
  lastModified: string;
  pages: number;
  usageCount: number;
}

const templates: Template[] = [
  {
    id: "1",
    name: "Power of Attorney",
    nameAr: "توكيل رسمي",
    category: "Agreement",
    description: "General and special power of attorney template compliant with UAE law. Includes provisions for real estate, litigation, and financial matters.",
    language: "both",
    lastModified: "2024-06-15",
    pages: 4,
    usageCount: 45,
  },
  {
    id: "2",
    name: "Demand Letter",
    nameAr: "خطاب إنذار",
    category: "Letter",
    description: "Formal demand letter for debt collection and breach of contract claims. Includes payment deadline and legal consequences notice.",
    language: "both",
    lastModified: "2024-06-10",
    pages: 2,
    usageCount: 38,
  },
  {
    id: "3",
    name: "Employment Contract",
    nameAr: "عقد عمل",
    category: "Contract",
    description: "UAE Labour Law compliant employment contract with probation, benefits, termination clauses, and non-compete provisions.",
    language: "both",
    lastModified: "2024-06-08",
    pages: 8,
    usageCount: 52,
  },
  {
    id: "4",
    name: "Non-Disclosure Agreement",
    nameAr: "اتفاقية سرية",
    category: "Agreement",
    description: "Mutual and unilateral NDA templates for protecting confidential business information and trade secrets.",
    language: "en",
    lastModified: "2024-06-05",
    pages: 5,
    usageCount: 29,
  },
  {
    id: "5",
    name: "Lease Agreement",
    nameAr: "عقد إيجار",
    category: "Contract",
    description: "Commercial and residential lease agreement compliant with Ejari registration requirements and RERA regulations.",
    language: "both",
    lastModified: "2024-05-28",
    pages: 10,
    usageCount: 41,
  },
  {
    id: "6",
    name: "Court Submission",
    nameAr: "مذكرة دفاع",
    category: "Court Filing",
    description: "Defense memorandum and court submission template formatted per Abu Dhabi and Dubai court requirements.",
    language: "ar",
    lastModified: "2024-06-12",
    pages: 6,
    usageCount: 67,
  },
  {
    id: "7",
    name: "Legal Memo",
    nameAr: "مذكرة قانونية",
    category: "Memo",
    description: "Internal legal research memorandum with issue analysis, applicable law, precedent review, and recommendations.",
    language: "en",
    lastModified: "2024-06-14",
    pages: 3,
    usageCount: 33,
  },
  {
    id: "8",
    name: "Settlement Agreement",
    nameAr: "اتفاقية تسوية",
    category: "Agreement",
    description: "Comprehensive settlement agreement with payment terms, release of claims, confidentiality, and enforcement provisions.",
    language: "both",
    lastModified: "2024-06-01",
    pages: 7,
    usageCount: 22,
  },
  {
    id: "9",
    name: "Engagement Letter",
    nameAr: "خطاب تكليف",
    category: "Letter",
    description: "Client engagement letter outlining scope of legal services, fee structure, billing terms, and termination clauses.",
    language: "en",
    lastModified: "2024-05-20",
    pages: 4,
    usageCount: 56,
  },
  {
    id: "10",
    name: "Client Retainer",
    nameAr: "عقد توكيل محاماة",
    category: "Contract",
    description: "Monthly retainer agreement for ongoing legal services with scope definition, reporting requirements, and fee caps.",
    language: "both",
    lastModified: "2024-05-15",
    pages: 6,
    usageCount: 18,
  },
  {
    id: "11",
    name: "Notice of Termination",
    nameAr: "إشعار إنهاء",
    category: "Letter",
    description: "Employment or contract termination notice compliant with UAE labour law notice periods and end-of-service calculations.",
    language: "both",
    lastModified: "2024-06-03",
    pages: 2,
    usageCount: 31,
  },
  {
    id: "12",
    name: "Will / Testament",
    nameAr: "وصية",
    category: "Agreement",
    description: "Last will and testament registered with DIFC Wills Service Center or Abu Dhabi Judicial Department for non-Muslim expatriates.",
    language: "en",
    lastModified: "2024-04-22",
    pages: 8,
    usageCount: 14,
  },
];

const categories = ["All", "Contract", "Letter", "Memo", "Court Filing", "Agreement"];

const categoryIcons: Record<string, React.ReactNode> = {
  Contract: <FileSignature className="w-5 h-5" />,
  Letter: <FileText className="w-5 h-5" />,
  Memo: <ScrollText className="w-5 h-5" />,
  "Court Filing": <Scale className="w-5 h-5" />,
  Agreement: <Handshake className="w-5 h-5" />,
};

const categoryColors: Record<string, string> = {
  Contract: "bg-blue-50 text-blue-600",
  Letter: "bg-amber-50 text-amber-600",
  Memo: "bg-purple-50 text-purple-600",
  "Court Filing": "bg-red-50 text-red-600",
  Agreement: "bg-green-50 text-green-600",
};

const langLabels: Record<string, string> = {
  en: "English",
  ar: "العربية",
  both: "AR / EN",
};

const langColors: Record<string, string> = {
  en: "bg-sky-50 text-sky-700",
  ar: "bg-emerald-50 text-emerald-700",
  both: "bg-gray-100 text-gray-700",
};

export default function TemplatesPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);

  const filtered = templates.filter((t) => {
    const matchesCategory = activeCategory === "All" || t.category === activeCategory;
    const matchesSearch =
      !searchQuery ||
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.nameAr.includes(searchQuery) ||
      t.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Templates</h1>
        <Button className="bg-[#000000] hover:bg-[#111111]">
          <Plus className="w-4 h-4 me-2" /> Create New Template
        </Button>
      </div>

      {/* Search & Filter */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <Tabs defaultValue="All" onValueChange={setActiveCategory}>
        <TabsList>
          {categories.map((cat) => (
            <TabsTrigger key={cat} value={cat} className="text-xs">
              {cat === "All" ? (
                <FolderOpen className="w-3.5 h-3.5 me-1" />
              ) : (
                <span className="me-1">{categoryIcons[cat]}</span>
              )}
              {cat}
              <span className="ml-1 text-[10px] text-gray-400">
                ({cat === "All" ? templates.length : templates.filter((t) => t.category === cat).length})
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        {categories.map((cat) => (
          <TabsContent key={cat} value={cat} className="mt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.map((template) => (
                <Card
                  key={template.id}
                  className="group hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => setPreviewTemplate(template)}
                >
                  <CardContent className="p-0">
                    {/* Thumbnail mock */}
                    <div className="h-32 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-neutral-900 dark:to-neutral-800 rounded-t-lg flex items-center justify-center relative overflow-hidden">
                      <div className="w-20 h-24 bg-white dark:bg-neutral-700 rounded shadow-sm border flex flex-col items-center justify-center gap-1">
                        <div className={`w-8 h-8 rounded-md flex items-center justify-center ${categoryColors[template.category] || "bg-gray-100 text-gray-500"}`}>
                          {categoryIcons[template.category] || <FileText className="w-4 h-4" />}
                        </div>
                        <div className="space-y-0.5 w-14">
                          <div className="h-0.5 bg-gray-200 rounded w-full" />
                          <div className="h-0.5 bg-gray-200 rounded w-3/4" />
                          <div className="h-0.5 bg-gray-200 rounded w-5/6" />
                        </div>
                      </div>
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button size="icon" variant="secondary" className="h-7 w-7">
                          <Eye className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                      <div className="absolute top-2 left-2">
                        <Badge className={`text-[10px] border-0 ${langColors[template.language]}`}>
                          {langLabels[template.language]}
                        </Badge>
                      </div>
                    </div>

                    <div className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-medium text-sm truncate">{template.name}</h3>
                          <p className="text-xs text-gray-400 truncate">{template.nameAr}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge
                          variant="outline"
                          className="text-[10px] font-normal"
                        >
                          {template.category}
                        </Badge>
                        <span className="text-[10px] text-gray-400">
                          {template.pages} pages
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-3 pt-2 border-t">
                        <span className="text-[10px] text-gray-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {template.lastModified}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 text-[10px] px-2"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewTemplate(template);
                          }}
                        >
                          Use Template
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {filtered.length === 0 && (
                <div className="col-span-full text-center py-16 text-gray-400">
                  <FileText className="w-10 h-10 mx-auto mb-3 text-gray-300" />
                  <p className="text-sm">No templates found</p>
                </div>
              )}
            </div>
          </TabsContent>
        ))}
      </Tabs>

      {/* Preview Dialog */}
      <Dialog open={!!previewTemplate} onOpenChange={(open) => !open && setPreviewTemplate(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{previewTemplate?.name}</DialogTitle>
          </DialogHeader>
          {previewTemplate && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline">{previewTemplate.category}</Badge>
                <Badge className={`border-0 text-[10px] ${langColors[previewTemplate.language]}`}>
                  {langLabels[previewTemplate.language]}
                </Badge>
                <span className="text-xs text-gray-400">{previewTemplate.pages} pages</span>
                <span className="text-xs text-gray-400">Used {previewTemplate.usageCount} times</span>
              </div>

              {/* Mock preview */}
              <div className="bg-gray-50 dark:bg-neutral-900 rounded-lg p-6 min-h-[200px]">
                <div className="max-w-xs mx-auto space-y-3">
                  <div className="text-center space-y-1">
                    <div className={`w-10 h-10 rounded-lg mx-auto flex items-center justify-center ${categoryColors[previewTemplate.category]}`}>
                      {categoryIcons[previewTemplate.category]}
                    </div>
                    <p className="text-sm font-medium">{previewTemplate.name}</p>
                    <p className="text-xs text-gray-400">{previewTemplate.nameAr}</p>
                  </div>
                  <div className="space-y-1.5 pt-3">
                    <div className="h-2 bg-gray-200 dark:bg-neutral-700 rounded w-full" />
                    <div className="h-2 bg-gray-200 dark:bg-neutral-700 rounded w-5/6" />
                    <div className="h-2 bg-gray-200 dark:bg-neutral-700 rounded w-4/5" />
                    <div className="h-2 bg-gray-200 dark:bg-neutral-700 rounded w-full" />
                    <div className="h-2 bg-gray-200 dark:bg-neutral-700 rounded w-3/4" />
                    <div className="h-2 bg-gray-200 dark:bg-neutral-700 rounded w-5/6" />
                    <div className="h-2 bg-gray-200 dark:bg-neutral-700 rounded w-2/3" />
                  </div>
                </div>
              </div>

              <p className="text-sm text-gray-600 dark:text-gray-400">
                {previewTemplate.description}
              </p>

              <div className="flex items-center justify-between pt-2 text-xs text-gray-400">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Last modified: {previewTemplate.lastModified}
                </span>
              </div>

              <div className="flex gap-3 pt-2">
                <Link href="/ai/doc-creator" className="flex-1">
                  <Button className="w-full bg-[#000000] hover:bg-[#111111]">
                    Use in Doc Creator <ChevronRight className="w-4 h-4 ms-1" />
                  </Button>
                </Link>
                <Button variant="outline" onClick={() => setPreviewTemplate(null)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
