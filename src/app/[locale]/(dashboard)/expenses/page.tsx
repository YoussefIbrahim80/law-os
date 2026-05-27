"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  Download,
  Filter,
  Receipt,
  TrendingUp,
  DollarSign,
  PieChart,
  Check,
  X,
} from "lucide-react";
import { loadFromStorage, saveToStorage, exportToCSV } from "@/lib/local-storage";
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
  caseRef: string;
  caseName: string;
  date: string;
  paidBy: string;
  reimbursable: boolean;
  reimbursed: boolean;
  receiptStatus: "attached" | "pending" | "missing";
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

const caseOptions = [
  { ref: "2024/001", name: "Al Rashid v. Emirates Trading" },
  { ref: "2024/003", name: "Dubai Trade Co. Dispute" },
  { ref: "2024/004", name: "Deyaar Construction Defects" },
  { ref: "2024/005", name: "Employment Wrongful Termination" },
  { ref: "2024/008", name: "Dubai Properties Dispute" },
  { ref: "2024/012", name: "Al Mazroui vs Emirates Steel" },
];

const lawyers = ["أحمد المنصوري", "فاطمة الهاشمي", "عمر السويدي", "نورة الكعبي"];

const initialExpenses: Expense[] = [
  { id: "1", description: "رسوم تسجيل دعوى مدنية", category: "Court Filing Fees", amount: 3750, caseRef: "2024/012", caseName: "Al Mazroui vs Emirates Steel", date: "2024-06-18", paidBy: "أحمد المنصوري", reimbursable: true, reimbursed: false, receiptStatus: "attached" },
  { id: "2", description: "أتعاب خبير هندسي", category: "Expert Fees", amount: 15000, caseRef: "2024/004", caseName: "Deyaar Construction Defects", date: "2024-06-17", paidBy: "عمر السويدي", reimbursable: true, reimbursed: false, receiptStatus: "attached" },
  { id: "3", description: "ترجمة عقد إلى الإنجليزية (12 صفحة)", category: "Translation", amount: 960, caseRef: "2024/003", caseName: "Dubai Trade Co. Dispute", date: "2024-06-17", paidBy: "فاطمة الهاشمي", reimbursable: true, reimbursed: false, receiptStatus: "attached" },
  { id: "4", description: "سفر إلى أبوظبي - حضور جلسة", category: "Travel", amount: 450, caseRef: "2024/001", caseName: "Al Rashid v. Emirates Trading", date: "2024-06-16", paidBy: "أحمد المنصوري", reimbursable: true, reimbursed: true, receiptStatus: "attached" },
  { id: "5", description: "توثيق توكيل رسمي", category: "Notarization", amount: 300, caseRef: "2024/005", caseName: "Employment Wrongful Termination", date: "2024-06-16", paidBy: "نورة الكعبي", reimbursable: false, reimbursed: false, receiptStatus: "attached" },
  { id: "6", description: "طباعة ملف القضية (250 صفحة)", category: "Printing", amount: 125, caseRef: "2024/012", caseName: "Al Mazroui vs Emirates Steel", date: "2024-06-15", paidBy: "فاطمة الهاشمي", reimbursable: false, reimbursed: false, receiptStatus: "pending" },
  { id: "7", description: "خدمة بريد سريع - إرسال مستندات للمحكمة", category: "Courier", amount: 85, caseRef: "2024/003", caseName: "Dubai Trade Co. Dispute", date: "2024-06-15", paidBy: "نورة الكعبي", reimbursable: false, reimbursed: false, receiptStatus: "missing" },
  { id: "8", description: "رسوم استئناف حكم ابتدائي", category: "Court Filing Fees", amount: 1875, caseRef: "2024/001", caseName: "Al Rashid v. Emirates Trading", date: "2024-06-14", paidBy: "أحمد المنصوري", reimbursable: true, reimbursed: false, receiptStatus: "attached" },
  { id: "9", description: "أتعاب خبير محاسبي", category: "Expert Fees", amount: 8000, caseRef: "2024/003", caseName: "Dubai Trade Co. Dispute", date: "2024-06-14", paidBy: "فاطمة الهاشمي", reimbursable: true, reimbursed: false, receiptStatus: "attached" },
  { id: "10", description: "تذاكر طيران - جلسة الشارقة", category: "Travel", amount: 1200, caseRef: "2024/005", caseName: "Employment Wrongful Termination", date: "2024-06-13", paidBy: "عمر السويدي", reimbursable: true, reimbursed: true, receiptStatus: "attached" },
  { id: "11", description: "ترجمة محلفة لشهادة خبرة", category: "Translation", amount: 480, caseRef: "2024/004", caseName: "Deyaar Construction Defects", date: "2024-06-12", paidBy: "عمر السويدي", reimbursable: true, reimbursed: false, receiptStatus: "pending" },
  { id: "12", description: "رسوم تصديق مستندات", category: "Notarization", amount: 200, caseRef: "2024/008", caseName: "Dubai Properties Dispute", date: "2024-06-11", paidBy: "نورة الكعبي", reimbursable: false, reimbursed: false, receiptStatus: "attached" },
  { id: "13", description: "طباعة وتغليف تقارير الخبرة", category: "Printing", amount: 350, caseRef: "2024/004", caseName: "Deyaar Construction Defects", date: "2024-06-10", paidBy: "عمر السويدي", reimbursable: false, reimbursed: false, receiptStatus: "attached" },
  { id: "14", description: "قرطاسية ولوازم مكتبية", category: "Miscellaneous", amount: 275, caseRef: "2024/012", caseName: "Al Mazroui vs Emirates Steel", date: "2024-06-09", paidBy: "نورة الكعبي", reimbursable: false, reimbursed: false, receiptStatus: "missing" },
  { id: "15", description: "رسوم تقديم طلب تنفيذ", category: "Court Filing Fees", amount: 500, caseRef: "2024/008", caseName: "Dubai Properties Dispute", date: "2024-06-08", paidBy: "أحمد المنصوري", reimbursable: true, reimbursed: true, receiptStatus: "attached" },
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
  const [expenses, setExpenses] = useState<Expense[]>(() => loadFromStorage("expenses", initialExpenses));
  const [addOpen, setAddOpen] = useState(false);
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterCase, setFilterCase] = useState("all");
  const [filterReimbursable, setFilterReimbursable] = useState("all");

  const [newExpense, setNewExpense] = useState({
    description: "",
    amount: "",
    category: "",
    caseRef: "",
    date: new Date().toISOString().split("T")[0],
    paidBy: "",
    reimbursable: false,
  });

  useEffect(() => { saveToStorage("expenses", expenses); }, [expenses]);

  const filtered = expenses.filter((e) => {
    if (filterCategory !== "all" && e.category !== filterCategory) return false;
    if (filterCase !== "all" && e.caseRef !== filterCase) return false;
    if (filterReimbursable === "yes" && !e.reimbursable) return false;
    if (filterReimbursable === "no" && e.reimbursable) return false;
    return true;
  });

  const totalThisMonth = filtered.reduce((s, e) => s + e.amount, 0);
  const reimbursablePending = filtered
    .filter((e) => e.reimbursable && !e.reimbursed)
    .reduce((s, e) => s + e.amount, 0);
  const uniqueCases = new Set(filtered.map((e) => e.caseRef));
  const avgPerCase = uniqueCases.size > 0 ? Math.round(totalThisMonth / uniqueCases.size) : 0;

  const categoryTotals = filtered.reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});
  const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0];
  const totalForChart = Object.values(categoryTotals).reduce((a, b) => a + b, 0);

  const handleAdd = () => {
    const caseMatch = caseOptions.find((c) => c.ref === newExpense.caseRef);
    const expense: Expense = {
      id: Date.now().toString(),
      description: newExpense.description,
      category: newExpense.category,
      amount: parseFloat(newExpense.amount) || 0,
      caseRef: newExpense.caseRef,
      caseName: caseMatch?.name || "Other",
      date: newExpense.date,
      paidBy: newExpense.paidBy,
      reimbursable: newExpense.reimbursable,
      reimbursed: false,
      receiptStatus: "pending",
    };
    setExpenses((prev) => [expense, ...prev]);
    setNewExpense({ description: "", amount: "", category: "", caseRef: "", date: new Date().toISOString().split("T")[0], paidBy: "", reimbursable: false });
    setAddOpen(false);
  };

  const handleMarkReimbursed = (id: string) => {
    setExpenses((prev) =>
      prev.map((e) => (e.id === id ? { ...e, reimbursed: true } : e))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Expense Tracker</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToCSV(expenses.map((e) => ({ ...e, reimbursable: e.reimbursable ? "Yes" : "No", reimbursed: e.reimbursed ? "Yes" : "No" })), "expenses")}>
            <Download className="w-4 h-4 me-2" /> Export Report
          </Button>
          <Button className="bg-[#000000] hover:bg-[#111111]" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4 me-2" /> Add Expense
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><DollarSign className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Total Expenses</p>
                <p className="text-2xl font-bold">{totalThisMonth.toLocaleString()} AED</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><Receipt className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Reimbursable Pending</p>
                <p className="text-2xl font-bold">{reimbursablePending.toLocaleString()} AED</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><TrendingUp className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Average per Case</p>
                <p className="text-2xl font-bold">{avgPerCase.toLocaleString()} AED</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><PieChart className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Top Category</p>
                <p className="text-2xl font-bold">{topCategory ? topCategory[0].split(" ").slice(0, 2).join(" ") : "—"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Select value={filterCategory} onValueChange={(v) => setFilterCategory(v ?? "all")}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {expenseCategories.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterCase} onValueChange={(v) => setFilterCase(v ?? "all")}>
              <SelectTrigger className="w-52">
                <SelectValue placeholder="All Cases" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Cases</SelectItem>
                {caseOptions.map((c) => (
                  <SelectItem key={c.ref} value={c.ref}>{c.ref} - {c.name.split(" ").slice(0, 2).join(" ")}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterReimbursable} onValueChange={(v) => setFilterReimbursable(v ?? "all")}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Reimbursable" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="yes">Reimbursable</SelectItem>
                <SelectItem value="no">Non-Reimbursable</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-3 font-medium">Description</th>
                      <th className="p-3 font-medium">Category</th>
                      <th className="p-3 font-medium text-right">Amount</th>
                      <th className="p-3 font-medium">Case</th>
                      <th className="p-3 font-medium">Date</th>
                      <th className="p-3 font-medium">Paid By</th>
                      <th className="p-3 font-medium">Status</th>
                      <th className="p-3 font-medium">Receipt</th>
                      <th className="p-3 font-medium"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((e) => (
                      <tr key={e.id} className="border-b hover:bg-muted/50 transition-colors">
                        <td className="p-3 max-w-[200px] truncate">{e.description}</td>
                        <td className="p-3"><Badge variant="outline" className="text-xs">{e.category}</Badge></td>
                        <td className="p-3 text-right font-medium">{e.amount.toLocaleString()} AED</td>
                        <td className="p-3 text-xs text-muted-foreground">{e.caseRef}</td>
                        <td className="p-3 text-xs">{e.date}</td>
                        <td className="p-3 text-xs">{e.paidBy}</td>
                        <td className="p-3">
                          {e.reimbursable ? (
                            e.reimbursed ? (
                              <Badge className="bg-green-100 text-green-800 text-xs">Reimbursed</Badge>
                            ) : (
                              <Badge className="bg-yellow-100 text-yellow-800 text-xs">Pending</Badge>
                            )
                          ) : (
                            <Badge variant="secondary" className="text-xs">Non-reimb.</Badge>
                          )}
                        </td>
                        <td className="p-3">
                          <Badge
                            variant="outline"
                            className={`text-xs ${e.receiptStatus === "attached" ? "border-green-300 text-green-700" : e.receiptStatus === "pending" ? "border-yellow-300 text-yellow-700" : "border-red-300 text-red-700"}`}
                          >
                            {e.receiptStatus === "attached" ? "Attached" : e.receiptStatus === "pending" ? "Pending" : "Missing"}
                          </Badge>
                        </td>
                        <td className="p-3">
                          {e.reimbursable && !e.reimbursed && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => handleMarkReimbursed(e.id)}
                            >
                              <Check className="w-3 h-3 me-1" /> Reimburse
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Breakdown by Category</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-center">
                <div className="relative w-32 h-32">
                  <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                    {(() => {
                      let offset = 0;
                      return Object.entries(categoryTotals)
                        .sort((a, b) => b[1] - a[1])
                        .map(([cat, val]) => {
                          const pct = totalForChart > 0 ? (val / totalForChart) * 100 : 0;
                          const el = (
                            <circle
                              key={cat}
                              cx="18"
                              cy="18"
                              r="15.9"
                              fill="none"
                              stroke={categoryColors[cat] || "#ccc"}
                              strokeWidth="3"
                              strokeDasharray={`${pct} ${100 - pct}`}
                              strokeDashoffset={`${-offset}`}
                            />
                          );
                          offset += pct;
                          return el;
                        });
                    })()}
                  </svg>
                </div>
              </div>
              <div className="space-y-1.5">
                {Object.entries(categoryTotals)
                  .sort((a, b) => b[1] - a[1])
                  .map(([cat, val]) => (
                    <div key={cat} className="flex items-center gap-2 text-xs">
                      <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: categoryColors[cat] || "#ccc" }} />
                      <span className="flex-1 truncate">{cat}</span>
                      <span className="font-medium">{val.toLocaleString()}</span>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Expense</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={newExpense.description}
                onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })}
                placeholder="Expense description"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Amount (AED)</Label>
                <Input
                  type="number"
                  value={newExpense.amount}
                  onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={newExpense.date}
                  onChange={(e) => setNewExpense({ ...newExpense, date: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={newExpense.category} onValueChange={(v) => setNewExpense({ ...newExpense, category: v ?? "" })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {expenseCategories.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Case</Label>
              <Select value={newExpense.caseRef} onValueChange={(v) => setNewExpense({ ...newExpense, caseRef: v ?? "" })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select case" />
                </SelectTrigger>
                <SelectContent>
                  {caseOptions.map((c) => (
                    <SelectItem key={c.ref} value={c.ref}>{c.ref} - {c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Paid By</Label>
              <Select value={newExpense.paidBy} onValueChange={(v) => setNewExpense({ ...newExpense, paidBy: v ?? "" })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select person" />
                </SelectTrigger>
                <SelectContent>
                  {lawyers.map((l) => (
                    <SelectItem key={l} value={l}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                checked={newExpense.reimbursable}
                onCheckedChange={(checked) => setNewExpense({ ...newExpense, reimbursable: !!checked })}
              />
              <Label>Reimbursable</Label>
            </div>
            <div className="space-y-2">
              <Label>Receipt</Label>
              <div className="border border-dashed rounded-md p-4 text-center text-sm text-muted-foreground">
                Click to upload receipt (placeholder)
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button className="bg-[#000000] hover:bg-[#111111]" onClick={handleAdd}>Add Expense</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
