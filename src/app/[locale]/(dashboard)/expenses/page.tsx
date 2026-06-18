"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Download,
  Filter,
  Receipt,
  TrendingUp,
  DollarSign,
  PieChart,
  Check,
  Loader2,
} from "lucide-react";
import { exportToCSV } from "@/lib/local-storage";
import { createClient } from "@/lib/supabase/client";
import { getProfiles, type ProfileOption } from "@/lib/supabase/queries";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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

interface Expense {
  id: string;
  description: string;
  category: string;
  amount: number;
  case_id: string | null;
  caseFile: string;
  caseName: string;
  expense_date: string | null;
  paid_by: string;
  reimbursable: boolean;
  reimbursed: boolean;
  receipt_status: string;
}

interface CaseOption {
  id: string;
  file_number: string;
  subject: string;
}

const expenseCategories = [
  "Court Filing Fees",
  "Expert Fees",
  "Travel",
  "Translation",
  "Notarization",
  "Printing",
  "Courier",
  "Miscellaneous",
];

const categoryColors: Record<string, string> = {
  "Court Filing Fees": "#000000",
  "Expert Fees": "#333333",
  "Travel": "#555555",
  "Translation": "#777777",
  "Notarization": "#999999",
  "Printing": "#AAAAAA",
  "Courier": "#CCCCCC",
  "Miscellaneous": "#E5E5E5",
};

export default function ExpensesPage() {
  const t = useTranslations("expenses");
  const tCommon = useTranslations("common");
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  const supabase = createClient();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [cases, setCases] = useState<CaseOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterCase, setFilterCase] = useState("all");
  const [filterReimbursable, setFilterReimbursable] = useState("all");

  const [newExpense, setNewExpense] = useState({
    description: "",
    amount: "",
    category: "",
    case_id: "",
    date: new Date().toISOString().split("T")[0],
    paid_by: "",
    reimbursable: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [{ data: expData, error: eErr }, { data: caseData, error: cErr }] = await Promise.all([
        supabase
          .from("expenses")
          .select("id, description, category, amount, case_id, expense_date, paid_by, reimbursable, reimbursed, receipt_status, cases:case_id(file_number, subject)")
          .order("expense_date", { ascending: false }),
        supabase.from("cases").select("id, file_number, subject").order("file_number", { ascending: false }),
      ]);
      if (eErr) throw eErr;
      if (cErr) throw cErr;

      setCases(caseData ?? []);
      setExpenses(
        (expData ?? []).map((e) => {
          const c = Array.isArray(e.cases) ? e.cases[0] : e.cases;
          return {
            id: e.id,
            description: e.description,
            category: e.category ?? "",
            amount: Number(e.amount),
            case_id: e.case_id,
            caseFile: c?.file_number ?? "",
            caseName: c?.subject ?? "",
            expense_date: e.expense_date,
            paid_by: e.paid_by ?? "",
            reimbursable: e.reimbursable ?? false,
            reimbursed: e.reimbursed ?? false,
            receipt_status: e.receipt_status ?? "pending",
          };
        })
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load expenses");
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    load();
    getProfiles(supabase).then(setProfiles).catch(() => {});
  }, [load, supabase]);

  const filtered = expenses.filter((e) => {
    if (filterCategory !== "all" && e.category !== filterCategory) return false;
    if (filterCase !== "all" && e.case_id !== filterCase) return false;
    if (filterReimbursable === "yes" && !e.reimbursable) return false;
    if (filterReimbursable === "no" && e.reimbursable) return false;
    return true;
  });

  const totalThisMonth = filtered.reduce((s, e) => s + e.amount, 0);
  const reimbursablePending = filtered.filter((e) => e.reimbursable && !e.reimbursed).reduce((s, e) => s + e.amount, 0);
  const uniqueCases = new Set(filtered.map((e) => e.case_id).filter(Boolean));
  const avgPerCase = uniqueCases.size > 0 ? Math.round(totalThisMonth / uniqueCases.size) : 0;

  const categoryTotals = filtered.reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});
  const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0];
  const totalForChart = Object.values(categoryTotals).reduce((a, b) => a + b, 0);

  // The paid_by column is free text. A name saved in Arabic on /ar and English on
  // /en would otherwise split the same person (the seed stores Arabic names).
  // Canonicalize any stored Arabic name back to the profile's English name, then
  // localize only for display.
  const arToEn = new Map(profiles.filter((p) => p.full_name_ar).map((p) => [p.full_name_ar as string, p.full_name_en]));
  const enToLocalized = new Map(profiles.map((p) => [p.full_name_en, locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en]));
  const canonicalPaidBy = (v: string) => arToEn.get(v) ?? v;
  const paidByLabel = (v: string) => {
    const en = canonicalPaidBy(v);
    return enToLocalized.get(en) ?? en;
  };
  // Options use the canonical English name as VALUE so newExpense.paid_by stores
  // the canonical name, while the label is localized.
  const paidByOptions = profiles.map((p) => ({ value: p.full_name_en, label: locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en }));

  // Categories are stored in English in the DB; map the stored value to a localized label.
  const catMap: Record<string, string> = {
    "Court Filing Fees": t("catCourtFiling"),
    "Expert Fees": t("catExpert"),
    "Travel": t("catTravel"),
    "Translation": t("catTranslation"),
    "Notarization": t("catNotarization"),
    "Printing": t("catPrinting"),
    "Courier": t("catCourier"),
    "Miscellaneous": t("catMisc"),
  };
  const categoryLabel = (c: string) => catMap[c] ?? c;
  const receiptLabel = (s: string) => (s === "attached" ? t("attached") : s === "pending" ? t("pending") : t("missing"));

  // Base UI <SelectValue> needs an items map (value -> label).
  const caseItems = Object.fromEntries(cases.map((c) => [c.id, `${c.file_number} - ${c.subject}`]));
  const caseFilterItems = { all: t("allCases"), ...Object.fromEntries(cases.map((c) => [c.id, `${c.file_number} - ${c.subject.split(" ").slice(0, 2).join(" ")}`])) };
  const categoryItems = Object.fromEntries(expenseCategories.map((c) => [c, categoryLabel(c)]));
  const categoryFilterItems = { all: t("allCategories"), ...categoryItems };
  const reimbItems = { all: t("all"), yes: t("reimbursable"), no: t("nonReimbursable") };

  const handleAdd = async () => {
    setSaving(true);
    const { error: insErr } = await supabase.from("expenses").insert({
      description: newExpense.description,
      category: newExpense.category || null,
      amount: parseFloat(newExpense.amount) || 0,
      case_id: newExpense.case_id || null,
      expense_date: newExpense.date || null,
      paid_by: newExpense.paid_by || null,
      reimbursable: newExpense.reimbursable,
      reimbursed: false,
      receipt_status: "pending",
    });
    setSaving(false);
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setNewExpense({ description: "", amount: "", category: "", case_id: "", date: new Date().toISOString().split("T")[0], paid_by: "", reimbursable: false });
    setAddOpen(false);
    await load();
  };

  const handleMarkReimbursed = async (id: string) => {
    setExpenses((prev) => prev.map((e) => (e.id === id ? { ...e, reimbursed: true } : e)));
    const { error: upErr } = await supabase.from("expenses").update({ reimbursed: true }).eq("id", id);
    if (upErr) {
      setError(upErr.message);
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={expenses.length === 0} onClick={() => exportToCSV(expenses.map((e) => ({ description: e.description, category: e.category, amount: e.amount, case: e.caseFile, date: e.expense_date ?? "", paid_by: e.paid_by ? paidByLabel(e.paid_by) : "", reimbursable: e.reimbursable ? "Yes" : "No", reimbursed: e.reimbursed ? "Yes" : "No" })), "expenses")}>
            <Download className="w-4 h-4 me-2" /> {t("exportReport")}
          </Button>
          <Button className="bg-[#000000] hover:bg-[#111111]" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4 me-2" /> {t("addExpense")}
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-gray-400"><Loader2 className="w-5 h-5 animate-spin me-2" /> {tCommon("loading")}</div>
      ) : error ? (
        <div className="text-center py-24"><p className="text-red-600 text-sm mb-3">{error}</p><Button variant="outline" size="sm" onClick={load}>{tCommon("retry")}</Button></div>
      ) : (
      <>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><div className="flex items-center gap-3">
          <div className="p-2 bg-black/5 rounded-md"><DollarSign className="w-5 h-5" /></div>
          <div><p className="text-sm text-muted-foreground">{t("totalExpenses")}</p><p className="text-2xl font-bold">{totalThisMonth.toLocaleString()} AED</p></div>
        </div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center gap-3">
          <div className="p-2 bg-black/5 rounded-md"><Receipt className="w-5 h-5" /></div>
          <div><p className="text-sm text-muted-foreground">{t("reimbursablePending")}</p><p className="text-2xl font-bold">{reimbursablePending.toLocaleString()} AED</p></div>
        </div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center gap-3">
          <div className="p-2 bg-black/5 rounded-md"><TrendingUp className="w-5 h-5" /></div>
          <div><p className="text-sm text-muted-foreground">{t("avgPerCase")}</p><p className="text-2xl font-bold">{avgPerCase.toLocaleString()} AED</p></div>
        </div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="flex items-center gap-3">
          <div className="p-2 bg-black/5 rounded-md"><PieChart className="w-5 h-5" /></div>
          <div><p className="text-sm text-muted-foreground">{t("topCategory")}</p><p className="text-2xl font-bold">{topCategory ? categoryLabel(topCategory[0]) : "—"}</p></div>
        </div></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Select items={categoryFilterItems} value={filterCategory} onValueChange={(v) => setFilterCategory(v ?? "all")}>
              <SelectTrigger className="w-44"><SelectValue placeholder={t("allCategories")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allCategories")}</SelectItem>
                {expenseCategories.map((c) => (<SelectItem key={c} value={c}>{categoryLabel(c)}</SelectItem>))}
              </SelectContent>
            </Select>
            <Select items={caseFilterItems} value={filterCase} onValueChange={(v) => setFilterCase(v ?? "all")}>
              <SelectTrigger className="w-52"><SelectValue placeholder={t("allCases")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allCases")}</SelectItem>
                {cases.map((c) => (<SelectItem key={c.id} value={c.id}>{c.file_number} - {c.subject.split(" ").slice(0, 2).join(" ")}</SelectItem>))}
              </SelectContent>
            </Select>
            <Select items={reimbItems} value={filterReimbursable} onValueChange={(v) => setFilterReimbursable(v ?? "all")}>
              <SelectTrigger className="w-44"><SelectValue placeholder={t("reimbursableFilter")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("all")}</SelectItem>
                <SelectItem value="yes">{t("reimbursable")}</SelectItem>
                <SelectItem value="no">{t("nonReimbursable")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Card><CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-start">
                    <th className="p-3 font-medium text-start">{t("description")}</th>
                    <th className="p-3 font-medium text-start">{t("category")}</th>
                    <th className="p-3 font-medium text-end">{t("amount")}</th>
                    <th className="p-3 font-medium text-start">{t("case")}</th>
                    <th className="p-3 font-medium text-start">{t("date")}</th>
                    <th className="p-3 font-medium text-start">{t("paidBy")}</th>
                    <th className="p-3 font-medium text-start">{t("status")}</th>
                    <th className="p-3 font-medium text-start">{t("receipt")}</th>
                    <th className="p-3 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan={9} className="p-8 text-center text-gray-400">{t("noExpenses")}</td></tr>
                  ) : filtered.map((e) => (
                    <tr key={e.id} className="border-b hover:bg-muted/50 transition-colors">
                      <td className="p-3 max-w-[200px] truncate">{e.description}</td>
                      <td className="p-3"><Badge variant="outline" className="text-xs">{categoryLabel(e.category)}</Badge></td>
                      <td className="p-3 text-end font-medium">{e.amount.toLocaleString()} AED</td>
                      <td className="p-3 text-xs text-muted-foreground">{e.caseFile || "—"}</td>
                      <td className="p-3 text-xs">{e.expense_date || "—"}</td>
                      <td className="p-3 text-xs">{e.paid_by ? paidByLabel(e.paid_by) : "—"}</td>
                      <td className="p-3">
                        {e.reimbursable ? (
                          e.reimbursed ? <Badge className="bg-green-100 text-green-800 text-xs">{t("reimbursed")}</Badge> : <Badge className="bg-yellow-100 text-yellow-800 text-xs">{t("pending")}</Badge>
                        ) : <Badge variant="secondary" className="text-xs">{t("nonReimbShort")}</Badge>}
                      </td>
                      <td className="p-3">
                        <Badge variant="outline" className={`text-xs ${e.receipt_status === "attached" ? "border-green-300 text-green-700" : e.receipt_status === "pending" ? "border-yellow-300 text-yellow-700" : "border-red-300 text-red-700"}`}>
                          {receiptLabel(e.receipt_status)}
                        </Badge>
                      </td>
                      <td className="p-3">
                        {e.reimbursable && !e.reimbursed && (
                          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handleMarkReimbursed(e.id)}>
                            <Check className="w-3 h-3 me-1" /> {t("reimburse")}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent></Card>
        </div>

        <div>
          <Card>
            <CardHeader><CardTitle className="text-sm">{t("breakdown")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {totalForChart === 0 ? (
                <p className="text-xs text-gray-400 text-center py-8">{t("noChartData")}</p>
              ) : (
              <>
              <div className="flex justify-center">
                <div className="relative w-32 h-32">
                  <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                    {(() => {
                      let offset = 0;
                      return Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]).map(([cat, val]) => {
                        const pct = totalForChart > 0 ? (val / totalForChart) * 100 : 0;
                        const el = (
                          <circle key={cat} cx="18" cy="18" r="15.9" fill="none" stroke={categoryColors[cat] || "#ccc"} strokeWidth="3" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={`${-offset}`} />
                        );
                        offset += pct;
                        return el;
                      });
                    })()}
                  </svg>
                </div>
              </div>
              <div className="space-y-1.5">
                {Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]).map(([cat, val]) => (
                  <div key={cat} className="flex items-center gap-2 text-xs">
                    <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: categoryColors[cat] || "#ccc" }} />
                    <span className="flex-1 truncate">{categoryLabel(cat)}</span>
                    <span className="font-medium">{val.toLocaleString()}</span>
                  </div>
                ))}
              </div>
              </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      </>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{t("addExpense")}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t("description")}</Label>
              <Input value={newExpense.description} onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })} placeholder={t("description")} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>{t("amountAed")}</Label><Input type="number" value={newExpense.amount} onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })} placeholder="0" /></div>
              <div className="space-y-2"><Label>{t("date")}</Label><Input type="date" value={newExpense.date} onChange={(e) => setNewExpense({ ...newExpense, date: e.target.value })} /></div>
            </div>
            <div className="space-y-2">
              <Label>{t("category")}</Label>
              <Select items={categoryItems} value={newExpense.category} onValueChange={(v) => setNewExpense({ ...newExpense, category: v ?? "" })}>
                <SelectTrigger><SelectValue placeholder={t("selectCategory")} /></SelectTrigger>
                <SelectContent>{expenseCategories.map((c) => (<SelectItem key={c} value={c}>{categoryLabel(c)}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("case")}</Label>
              <Select items={caseItems} value={newExpense.case_id} onValueChange={(v) => setNewExpense({ ...newExpense, case_id: v ?? "" })}>
                <SelectTrigger><SelectValue placeholder={t("selectCase")} /></SelectTrigger>
                <SelectContent>{cases.map((c) => (<SelectItem key={c.id} value={c.id}>{c.file_number} - {c.subject}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("paidBy")}</Label>
              <Select items={Object.fromEntries(paidByOptions.map((o) => [o.value, o.label]))} value={newExpense.paid_by} onValueChange={(v) => setNewExpense({ ...newExpense, paid_by: v ?? "" })}>
                <SelectTrigger><SelectValue placeholder={t("selectPerson")} /></SelectTrigger>
                <SelectContent>
                  {paidByOptions.length === 0 ? (
                    <SelectItem value="none" disabled>{t("noMembers")}</SelectItem>
                  ) : paidByOptions.map((o) => (<SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={newExpense.reimbursable} onCheckedChange={(checked) => setNewExpense({ ...newExpense, reimbursable: !!checked })} />
              <Label className="w-auto">{t("reimbursable")}</Label>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddOpen(false)}>{tCommon("cancel")}</Button>
              <Button className="bg-[#000000] hover:bg-[#111111]" disabled={saving || !newExpense.description.trim()} onClick={handleAdd}>
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : t("addExpense")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
