"use client";

import { useState } from "react";
import {
  BookOpen,
  Search,
  Plus,
  Eye,
  Pin,
  ArrowLeft,
  Clock,
  User,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

interface Article {
  id: string;
  title: string;
  titleEn: string;
  category: string;
  author: string;
  updatedAt: string;
  views: number;
  pinned: boolean;
  content: string;
  tags: string[];
}

const categories = [
  "Procedures",
  "Checklists",
  "Templates Guide",
  "Court Rules",
  "Fee Schedules",
  "Training",
  "FAQs",
];

const initialArticles: Article[] = [
  {
    id: "1",
    title: "إجراءات رفع دعوى مدنية",
    titleEn: "Civil Case Filing Procedure",
    category: "Procedures",
    author: "أحمد المنصوري",
    updatedAt: "2024-06-15",
    views: 142,
    pinned: true,
    tags: ["civil", "filing", "procedure"],
    content: `## المتطلبات الأساسية\n\n- صورة عن الهوية الإماراتية أو جواز السفر\n- نسخة من عقد التوكيل الرسمي\n- المستندات الداعمة للدعوى\n- رسوم المحكمة المطلوبة\n\n## الخطوات\n\n1. **تحضير صحيفة الدعوى**: يجب أن تتضمن أسماء الأطراف وعناوينهم وموضوع الدعوى والطلبات\n2. **تسجيل الدعوى إلكترونياً**: من خلال نظام المحاكم الإلكتروني\n3. **دفع الرسوم**: رسوم التسجيل 7.5% من قيمة الدعوى (حد أدنى 500 درهم)\n4. **إعلان المدعى عليه**: خلال 10 أيام من تسجيل الدعوى\n5. **تحديد جلسة أولى**: عادة خلال 20 يوم عمل\n\n## ملاحظات مهمة\n\n- **التقادم**: 15 سنة للدعاوى المدنية العامة\n- يجب ترجمة جميع المستندات الأجنبية إلى العربية`,
  },
  {
    id: "2",
    title: "قائمة مراجعة جلسة أولى",
    titleEn: "First Hearing Checklist",
    category: "Checklists",
    author: "فاطمة الهاشمي",
    updatedAt: "2024-06-14",
    views: 98,
    pinned: true,
    tags: ["hearing", "checklist", "preparation"],
    content: `## قبل الجلسة\n\n- [ ] مراجعة صحيفة الدعوى والمستندات\n- [ ] تحضير المذكرة الجوابية\n- [ ] التأكد من حضور الموكل أو وجود توكيل ساري\n- [ ] طباعة نسختين من جميع المستندات\n- [ ] التأكد من موعد ورقم القاعة\n\n## أثناء الجلسة\n\n- [ ] تقديم المذكرة وجميع المستندات\n- [ ] تسجيل ملاحظات القاضي\n- [ ] طلب أجل كافٍ للرد إذا لزم الأمر\n\n## بعد الجلسة\n\n- [ ] تحديث ملف القضية بنتائج الجلسة\n- [ ] إبلاغ الموكل بما جرى\n- [ ] تسجيل موعد الجلسة القادمة`,
  },
  {
    id: "3",
    title: "دليل حساب رسوم المحاكم",
    titleEn: "Court Fee Calculation Guide",
    category: "Fee Schedules",
    author: "عمر السويدي",
    updatedAt: "2024-06-12",
    views: 76,
    pinned: false,
    tags: ["fees", "courts", "calculation"],
    content: `## رسوم المحاكم المدنية\n\n| نوع الدعوى | النسبة | الحد الأدنى | الحد الأقصى |\n|---|---|---|---|\n| مدني عام | 7.5% | 500 AED | 40,000 AED |\n| تجاري | 7.5% | 500 AED | 30,000 AED |\n| عمالي | معفاة | — | — |\n| إيجاري | 3.5% | 250 AED | 15,000 AED |\n\n## رسوم إضافية\n\n- رسم الإعلان: 150 درهم\n- رسم النسخ: 50 درهم\n- رسم استئناف: 50% من رسم الدرجة الأولى`,
  },
  {
    id: "4",
    title: "إجراءات التوكيل الرسمي",
    titleEn: "POA Notarization Process",
    category: "Procedures",
    author: "نورة الكعبي",
    updatedAt: "2024-06-10",
    views: 64,
    pinned: false,
    tags: ["poa", "notarization", "legal"],
    content: `## المستندات المطلوبة\n\n- الهوية الإماراتية للموكل\n- جواز سفر ساري المفعول\n- صورة عن هوية الوكيل\n\n## الخطوات\n\n1. صياغة نص التوكيل\n2. مراجعة كاتب العدل\n3. حضور الموكل شخصياً\n4. دفع الرسوم (150-300 درهم)\n5. استلام التوكيل المصدق`,
  },
  {
    id: "5",
    title: "قواعد محكمة ديفك",
    titleEn: "DIFC Court Rules Summary",
    category: "Court Rules",
    author: "أحمد المنصوري",
    updatedAt: "2024-06-08",
    views: 53,
    pinned: false,
    tags: ["difc", "court", "rules", "english"],
    content: `## Overview\n\nThe DIFC Courts operate under the DIFC Court Law and RDC (Rules of the DIFC Courts).\n\n## Key Points\n\n- **Language**: Proceedings in English\n- **Filing**: Electronic filing through e-Registry\n- **Small Claims**: Up to AED 500,000\n- **Jurisdiction**: Civil and commercial disputes with DIFC nexus\n\n## Fees\n\n- Court fee based on claim value\n- Hearing fees may apply\n- Costs follow the event (loser pays)`,
  },
  {
    id: "6",
    title: "نموذج مذكرة دفاع",
    titleEn: "Defense Memorandum Template Guide",
    category: "Templates Guide",
    author: "فاطمة الهاشمي",
    updatedAt: "2024-06-05",
    views: 89,
    pinned: false,
    tags: ["template", "defense", "memorandum"],
    content: `## هيكل المذكرة\n\n1. **البيانات الأساسية**: رقم الدعوى، أسماء الأطراف، تاريخ الجلسة\n2. **الوقائع**: سرد مختصر للوقائع من وجهة نظر المدعى عليه\n3. **الأساس القانوني**: النصوص القانونية المؤيدة\n4. **الطلبات**: رفض الدعوى أو ما يراه المحامي مناسباً`,
  },
  {
    id: "7",
    title: "إجراءات التنفيذ الجبري",
    titleEn: "Enforcement Procedures",
    category: "Procedures",
    author: "عمر السويدي",
    updatedAt: "2024-06-03",
    views: 45,
    pinned: false,
    tags: ["enforcement", "execution", "judgment"],
    content: `## شروط التنفيذ\n\n- حكم نهائي واجب النفاذ\n- صورة تنفيذية من الحكم\n- إعلان المحكوم عليه\n\n## الخطوات\n\n1. تقديم طلب التنفيذ\n2. دفع رسم التنفيذ (1% من المبلغ)\n3. الحجز على أموال المحكوم عليه\n4. البيع بالمزاد إذا لزم الأمر`,
  },
  {
    id: "8",
    title: "دليل التحكيم التجاري",
    titleEn: "Commercial Arbitration Guide",
    category: "Procedures",
    author: "أحمد المنصوري",
    updatedAt: "2024-05-28",
    views: 37,
    pinned: false,
    tags: ["arbitration", "commercial", "alternative"],
    content: `## مراكز التحكيم في الإمارات\n\n- مركز دبي للتحكيم الدولي (DIAC)\n- مركز أبوظبي للتحكيم التجاري (ADCCAC)\n- محكمة لندن للتحكيم الدولي - فرع ديفك (LCIA-DIFC)\n\n## مراحل التحكيم\n\n1. تقديم طلب التحكيم\n2. تعيين المحكم أو هيئة التحكيم\n3. تبادل المذكرات\n4. جلسات الاستماع\n5. إصدار الحكم`,
  },
  {
    id: "9",
    title: "قائمة مراجعة فتح ملف عميل",
    titleEn: "Client Onboarding Checklist",
    category: "Checklists",
    author: "نورة الكعبي",
    updatedAt: "2024-05-25",
    views: 112,
    pinned: false,
    tags: ["client", "onboarding", "kyc"],
    content: `## المستندات المطلوبة\n\n- [ ] صورة الهوية / جواز السفر\n- [ ] إثبات العنوان\n- [ ] الرخصة التجارية (للشركات)\n- [ ] تحقق من تعارض المصالح\n\n## الإجراءات\n\n- [ ] توقيع اتفاقية الأتعاب\n- [ ] استلام الدفعة المقدمة\n- [ ] فتح الملف في النظام\n- [ ] تعيين المحامي المسؤول`,
  },
  {
    id: "10",
    title: "دورة تدريبية: مهارات الترافع",
    titleEn: "Training: Litigation Skills",
    category: "Training",
    author: "فاطمة الهاشمي",
    updatedAt: "2024-05-20",
    views: 67,
    pinned: false,
    tags: ["training", "litigation", "skills"],
    content: `## أهداف الدورة\n\n- تطوير مهارات المرافعة الشفوية\n- إتقان تقنيات الاستجواب\n- التعامل مع الاعتراضات\n\n## المحتوى\n\n1. أساسيات المرافعة\n2. بناء الحجة القانونية\n3. فن الإقناع\n4. تمارين عملية`,
  },
  {
    id: "11",
    title: "الأسئلة الشائعة - نظام eCASE",
    titleEn: "FAQs - eCASE System",
    category: "FAQs",
    author: "عمر السويدي",
    updatedAt: "2024-05-18",
    views: 203,
    pinned: false,
    tags: ["faq", "system", "help"],
    content: `## كيف أضيف قضية جديدة؟\n\nمن القائمة الرئيسية > القضايا > قضية جديدة\n\n## كيف أرفع مستنداً؟\n\nادخل ملف القضية > المستندات > رفع مستند\n\n## هل يمكنني تصدير التقارير؟\n\nnعم، من صفحة التقارير يمكنك تصدير بصيغة PDF أو CSV`,
  },
  {
    id: "12",
    title: "جدول رسوم الترجمة القانونية",
    titleEn: "Legal Translation Fee Schedule",
    category: "Fee Schedules",
    author: "نورة الكعبي",
    updatedAt: "2024-05-15",
    views: 41,
    pinned: false,
    tags: ["translation", "fees", "schedule"],
    content: `## أسعار الترجمة\n\n| النوع | السعر لكل صفحة |\n|---|---|\n| عربي - إنجليزي | 80 AED |\n| إنجليزي - عربي | 80 AED |\n| ترجمة محلفة | 120 AED |\n| ترجمة عاجلة | +50% |\n\n## مكاتب الترجمة المعتمدة\n\n- مكتب الفجر للترجمة\n- مكتب الخليج للترجمة القانونية\n- المركز العربي للترجمة`,
  },
];

export default function KnowledgeBasePage() {
  const [articles, setArticles] = useState<Article[]>(initialArticles);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>([]);
  const [newArticle, setNewArticle] = useState({
    title: "",
    category: "",
    content: "",
    tags: "",
  });

  const filtered = articles.filter((a) => {
    if (selectedCategory !== "all" && a.category !== selectedCategory) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.titleEn.toLowerCase().includes(q) ||
        a.tags.some((t) => t.includes(q))
      );
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return 0;
  });

  const recentArticles = recentlyViewed
    .slice(0, 3)
    .map((id) => articles.find((a) => a.id === id))
    .filter(Boolean) as Article[];

  const handleViewArticle = (article: Article) => {
    setSelectedArticle(article);
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, views: a.views + 1 } : a))
    );
    setRecentlyViewed((prev) => [article.id, ...prev.filter((id) => id !== article.id)].slice(0, 5));
  };

  const handleTogglePin = (id: string) => {
    setArticles((prev) =>
      prev.map((a) => (a.id === id ? { ...a, pinned: !a.pinned } : a))
    );
  };

  const handleAddArticle = () => {
    if (!newArticle.title || !newArticle.category) return;
    const article: Article = {
      id: Date.now().toString(),
      title: newArticle.title,
      titleEn: newArticle.title,
      category: newArticle.category,
      author: "أحمد المنصوري",
      updatedAt: new Date().toISOString().split("T")[0],
      views: 0,
      pinned: false,
      content: newArticle.content,
      tags: newArticle.tags.split(",").map((t) => t.trim()).filter(Boolean),
    };
    setArticles((prev) => [article, ...prev]);
    setNewArticle({ title: "", category: "", content: "", tags: "" });
    setAddOpen(false);
  };

  if (selectedArticle) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setSelectedArticle(null)}>
            <ArrowLeft className="w-4 h-4 me-2" /> Back
          </Button>
          <Badge variant="outline">{selectedArticle.category}</Badge>
        </div>
        <div>
          <h1 className="text-2xl font-bold">{selectedArticle.title}</h1>
          <p className="text-sm text-muted-foreground mt-1">{selectedArticle.titleEn}</p>
          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1"><User className="w-3.5 h-3.5" /> {selectedArticle.author}</span>
            <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {selectedArticle.updatedAt}</span>
            <span className="flex items-center gap-1"><Eye className="w-3.5 h-3.5" /> {selectedArticle.views} views</span>
          </div>
        </div>
        <Card>
          <CardContent className="p-6 prose prose-sm max-w-none">
            {selectedArticle.content.split("\n").map((line, i) => {
              if (line.startsWith("## ")) return <h2 key={i} className="text-lg font-bold mt-4 mb-2">{line.replace("## ", "")}</h2>;
              if (line.startsWith("- [ ] ")) return <div key={i} className="flex items-center gap-2 ml-2"><input type="checkbox" disabled className="rounded" /><span className="text-sm">{line.replace("- [ ] ", "")}</span></div>;
              if (line.startsWith("- ")) return <div key={i} className="ml-4 text-sm">• {line.replace("- ", "")}</div>;
              if (line.startsWith("1. ") || line.startsWith("2. ") || line.startsWith("3. ") || line.startsWith("4. ") || line.startsWith("5. ") || line.startsWith("6. ")) return <div key={i} className="ml-4 text-sm">{line}</div>;
              if (line.startsWith("| ")) return <div key={i} className="text-sm font-mono bg-muted/50 px-2 py-0.5">{line}</div>;
              if (line.startsWith("**")) return <p key={i} className="text-sm font-semibold">{line.replace(/\*\*/g, "")}</p>;
              if (line.trim() === "") return <div key={i} className="h-2" />;
              return <p key={i} className="text-sm">{line}</p>;
            })}
          </CardContent>
        </Card>
        <div className="flex flex-wrap gap-1.5">
          {selectedArticle.tags.map((tag) => (
            <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Knowledge Base</h1>
        <Button className="bg-[#000000] hover:bg-[#111111]" onClick={() => setAddOpen(true)}>
          <Plus className="w-4 h-4 me-2" /> New Article
        </Button>
      </div>

      <div className="flex gap-6">
        <div className="w-48 flex-shrink-0 space-y-1">
          <button
            onClick={() => setSelectedCategory("all")}
            className={`w-full text-left text-sm px-3 py-1.5 rounded-md transition-colors ${selectedCategory === "all" ? "bg-black text-white font-medium" : "hover:bg-muted"}`}
          >
            All Articles
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`w-full text-left text-sm px-3 py-1.5 rounded-md transition-colors ${selectedCategory === cat ? "bg-black text-white font-medium" : "hover:bg-muted"}`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-6">
          <div className="relative max-w-md">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search articles..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>

          {recentArticles.length > 0 && !search && selectedCategory === "all" && (
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground mb-2">Last Viewed</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {recentArticles.map((a) => (
                  <Card
                    key={a.id}
                    className="cursor-pointer hover:ring-2 hover:ring-black/20 transition-all"
                    onClick={() => handleViewArticle(a)}
                  >
                    <CardContent className="p-3">
                      <Badge variant="outline" className="text-xs mb-1.5">{a.category}</Badge>
                      <p className="text-sm font-medium line-clamp-1">{a.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{a.titleEn}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sorted.map((article) => (
              <Card
                key={article.id}
                className="cursor-pointer hover:ring-2 hover:ring-black/20 transition-all"
                onClick={() => handleViewArticle(article)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-xs flex-shrink-0">{article.category}</Badge>
                        {article.pinned && <Pin className="w-3 h-3 text-black flex-shrink-0" />}
                      </div>
                      <h3 className="font-medium text-sm line-clamp-1">{article.title}</h3>
                      <p className="text-xs text-muted-foreground">{article.titleEn}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 flex-shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePin(article.id);
                      }}
                    >
                      <Pin className={`w-3.5 h-3.5 ${article.pinned ? "fill-black" : ""}`} />
                    </Button>
                  </div>
                  <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                    <span>{article.author}</span>
                    <span>{article.updatedAt}</span>
                    <span className="flex items-center gap-0.5"><Eye className="w-3 h-3" /> {article.views}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New Article</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={newArticle.title}
                onChange={(e) => setNewArticle({ ...newArticle, title: e.target.value })}
                placeholder="Article title"
              />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={newArticle.category} onValueChange={(v) => setNewArticle({ ...newArticle, category: v ?? "" })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Content</Label>
              <Textarea
                value={newArticle.content}
                onChange={(e) => setNewArticle({ ...newArticle, content: e.target.value })}
                placeholder="Write article content (supports markdown-style headings with ##)"
                rows={8}
              />
            </div>
            <div className="space-y-2">
              <Label>Tags (comma-separated)</Label>
              <Input
                value={newArticle.tags}
                onChange={(e) => setNewArticle({ ...newArticle, tags: e.target.value })}
                placeholder="e.g. civil, procedure, filing"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button className="bg-[#000000] hover:bg-[#111111]" onClick={handleAddArticle}>Publish</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
