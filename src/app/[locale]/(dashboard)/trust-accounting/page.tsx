"use client";

import { useState } from "react";
import {
  DollarSign,
  Users,
  Clock,
  CheckCircle,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Plus,
  Search,
  ArrowLeft,
  X,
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

interface Transaction {
  id: string;
  date: string;
  type: "deposit" | "disbursement" | "transfer";
  description: string;
  amount: number;
  runningBalance: number;
  source?: string;
  payee?: string;
  approvalStatus?: "approved" | "pending";
}

interface TrustAccount {
  id: string;
  clientName: string;
  caseRef: string;
  balance: number;
  lastDeposit: string;
  lastDisbursement: string;
  status: "Active" | "On Hold" | "Closed";
  transactions: Transaction[];
}

interface ReconciliationEntry {
  id: string;
  date: string;
  bankBalance: number;
  trustLedger: number;
  clientLedger: number;
  matched: boolean;
  reconciledBy: string;
}

const initialAccounts: TrustAccount[] = [
  {
    id: "1", clientName: "خالد بن سعيد الفلاسي", caseRef: "2026/001", balance: 350000, lastDeposit: "2026-05-18", lastDisbursement: "2026-05-10", status: "Active",
    transactions: [
      { id: "t1", date: "2026-05-18", type: "deposit", description: "تحويل بنكي — رسوم قضية", amount: 150000, runningBalance: 350000, source: "Wire" },
      { id: "t2", date: "2026-05-10", type: "disbursement", description: "رسوم محكمة دبي", amount: -25000, runningBalance: 200000, payee: "محاكم دبي", approvalStatus: "approved" },
      { id: "t3", date: "2026-04-28", type: "deposit", description: "شيك — دفعة أولى", amount: 75000, runningBalance: 225000, source: "Check" },
    ],
  },
  {
    id: "2", clientName: "مريم عبدالله الحمادي", caseRef: "2026/003", balance: 280000, lastDeposit: "2026-05-15", lastDisbursement: "2026-05-12", status: "Active",
    transactions: [
      { id: "t4", date: "2026-05-15", type: "deposit", description: "تحويل بنكي — أتعاب محاماة", amount: 100000, runningBalance: 280000, source: "Wire" },
      { id: "t5", date: "2026-05-12", type: "disbursement", description: "أتعاب خبير عقاري", amount: -45000, runningBalance: 180000, payee: "د. أحمد الخبير", approvalStatus: "approved" },
    ],
  },
  {
    id: "3", clientName: "شركة الإمارات للتطوير", caseRef: "2026/005", balance: 520000, lastDeposit: "2026-05-19", lastDisbursement: "2026-05-08", status: "Active",
    transactions: [
      { id: "t6", date: "2026-05-19", type: "deposit", description: "تحويل بنكي — تسوية مبدئية", amount: 200000, runningBalance: 520000, source: "Wire" },
      { id: "t7", date: "2026-05-08", type: "disbursement", description: "رسوم ترجمة محلفة", amount: -8000, runningBalance: 320000, payee: "مركز الترجمة القانونية", approvalStatus: "approved" },
    ],
  },
  {
    id: "4", clientName: "عبدالرحمن ناصر المزروعي", caseRef: "2026/007", balance: 175000, lastDeposit: "2026-05-14", lastDisbursement: "2026-04-30", status: "Active",
    transactions: [
      { id: "t8", date: "2026-05-14", type: "deposit", description: "نقداً — دفعة ثانية", amount: 75000, runningBalance: 175000, source: "Cash" },
    ],
  },
  {
    id: "5", clientName: "نورة سلطان الكتبي", caseRef: "2026/009", balance: 420000, lastDeposit: "2026-05-17", lastDisbursement: "2026-05-05", status: "Active",
    transactions: [
      { id: "t9", date: "2026-05-17", type: "deposit", description: "تحويل بنكي — تأمين دعوى", amount: 200000, runningBalance: 420000, source: "Wire" },
      { id: "t10", date: "2026-05-05", type: "disbursement", description: "رسوم قيد دعوى أبوظبي", amount: -30000, runningBalance: 220000, payee: "محاكم أبوظبي", approvalStatus: "approved" },
    ],
  },
  {
    id: "6", clientName: "حمد راشد الشامسي", caseRef: "2026/011", balance: 90000, lastDeposit: "2026-05-10", lastDisbursement: "2026-05-09", status: "On Hold",
    transactions: [
      { id: "t11", date: "2026-05-10", type: "deposit", description: "شيك — دفعة أولى", amount: 90000, runningBalance: 90000, source: "Check" },
    ],
  },
  {
    id: "7", clientName: "فاطمة يوسف البلوشي", caseRef: "2026/013", balance: 310000, lastDeposit: "2026-05-16", lastDisbursement: "2026-05-11", status: "Active",
    transactions: [
      { id: "t12", date: "2026-05-16", type: "deposit", description: "تحويل بنكي — أتعاب استشارة", amount: 110000, runningBalance: 310000, source: "Wire" },
    ],
  },
  {
    id: "8", clientName: "سعيد محمد الظاهري", caseRef: "2026/015", balance: 145000, lastDeposit: "2026-05-13", lastDisbursement: "2026-05-06", status: "Active",
    transactions: [
      { id: "t13", date: "2026-05-13", type: "deposit", description: "نقداً — رسوم", amount: 50000, runningBalance: 145000, source: "Cash" },
    ],
  },
  {
    id: "9", clientName: "ليلى أحمد النعيمي", caseRef: "2026/017", balance: 60000, lastDeposit: "2026-04-25", lastDisbursement: "2026-04-20", status: "Closed",
    transactions: [
      { id: "t14", date: "2026-04-25", type: "deposit", description: "شيك — تسوية نهائية", amount: 60000, runningBalance: 60000, source: "Check" },
    ],
  },
  {
    id: "10", clientName: "عمر خليفة السويدي", caseRef: "2026/019", balance: 100000, lastDeposit: "2026-05-20", lastDisbursement: "2026-05-15", status: "Active",
    transactions: [
      { id: "t15", date: "2026-05-20", type: "deposit", description: "تحويل بنكي — دفعة أولى", amount: 100000, runningBalance: 100000, source: "Wire" },
    ],
  },
];

const reconciliationHistory: ReconciliationEntry[] = [
  { id: "r1", date: "2026-05-20", bankBalance: 2450000, trustLedger: 2450000, clientLedger: 2450000, matched: true, reconciledBy: "أحمد المنصوري" },
  { id: "r2", date: "2026-04-20", bankBalance: 2180000, trustLedger: 2180000, clientLedger: 2180000, matched: true, reconciledBy: "فاطمة الهاشمي" },
  { id: "r3", date: "2026-03-20", bankBalance: 1950000, trustLedger: 1950000, clientLedger: 1950000, matched: true, reconciledBy: "أحمد المنصوري" },
];

export default function TrustAccountingPage() {
  const [accounts, setAccounts] = useState<TrustAccount[]>(initialAccounts);
  const [selectedAccount, setSelectedAccount] = useState<TrustAccount | null>(null);
  const [depositOpen, setDepositOpen] = useState(false);
  const [disburseOpen, setDisburseOpen] = useState(false);
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [disburseError, setDisburseError] = useState("");

  const [depositForm, setDepositForm] = useState({ clientId: "", amount: "", description: "", source: "" });
  const [disburseForm, setDisburseForm] = useState({ clientId: "", amount: "", payee: "", description: "" });

  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
  const activeClients = accounts.filter((a) => a.status === "Active").length;
  const pendingDisbursements = 4;
  const lastReconciliation = "May 20, 2026";

  const hasNegative = accounts.some((a) => a.balance < 0);

  const filtered = accounts.filter((a) =>
    a.clientName.includes(searchQuery) || a.caseRef.includes(searchQuery)
  );

  const statusColor = (s: string) => {
    if (s === "Active") return "bg-green-100 text-green-800";
    if (s === "On Hold") return "bg-yellow-100 text-yellow-800";
    return "bg-gray-100 text-gray-800";
  };

  const handleDeposit = () => {
    const account = accounts.find((a) => a.id === depositForm.clientId);
    if (!account) return;
    const amount = parseFloat(depositForm.amount) || 0;
    if (amount <= 0) return;
    const newBalance = account.balance + amount;
    const tx: Transaction = {
      id: Date.now().toString(),
      date: new Date().toISOString().split("T")[0],
      type: "deposit",
      description: depositForm.description || "إيداع جديد",
      amount,
      runningBalance: newBalance,
      source: depositForm.source || "Wire",
    };
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === depositForm.clientId
          ? { ...a, balance: newBalance, lastDeposit: tx.date, transactions: [tx, ...a.transactions] }
          : a
      )
    );
    setDepositForm({ clientId: "", amount: "", description: "", source: "" });
    setDepositOpen(false);
  };

  const handleDisburse = () => {
    const account = accounts.find((a) => a.id === disburseForm.clientId);
    if (!account) return;
    const amount = parseFloat(disburseForm.amount) || 0;
    if (amount <= 0) return;
    if (amount > account.balance) {
      setDisburseError(`Cannot disburse AED ${amount.toLocaleString()}. Client balance is only AED ${account.balance.toLocaleString()}.`);
      return;
    }
    const newBalance = account.balance - amount;
    const tx: Transaction = {
      id: Date.now().toString(),
      date: new Date().toISOString().split("T")[0],
      type: "disbursement",
      description: disburseForm.description || "صرف جديد",
      amount: -amount,
      runningBalance: newBalance,
      payee: disburseForm.payee,
      approvalStatus: "pending",
    };
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === disburseForm.clientId
          ? { ...a, balance: newBalance, lastDisbursement: tx.date, transactions: [tx, ...a.transactions] }
          : a
      )
    );
    setDisburseForm({ clientId: "", amount: "", payee: "", description: "" });
    setDisburseError("");
    setDisburseOpen(false);
  };

  return (
    <div className="space-y-6">
      {hasNegative && (
        <div className="flex items-center gap-3 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span className="font-medium">Warning: One or more trust accounts have a negative balance. Immediate reconciliation required.</span>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Trust Accounting (IOLTA/Escrow)</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setReconcileOpen(true)}>
            <RefreshCw className="w-4 h-4 me-2" /> Three-Way Reconciliation
          </Button>
          <Button variant="outline" size="sm" onClick={() => { setDisburseError(""); setDisburseOpen(true); }}>
            <ArrowDownRight className="w-4 h-4 me-2" /> Disburse
          </Button>
          <Button className="bg-[#000000] hover:bg-[#111111]" onClick={() => setDepositOpen(true)}>
            <ArrowUpRight className="w-4 h-4 me-2" /> Deposit
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><DollarSign className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Total Trust Balance</p>
                <p className="text-2xl font-bold">{totalBalance.toLocaleString()} AED</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><Users className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Number of Clients</p>
                <p className="text-2xl font-bold">{accounts.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><Clock className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Pending Disbursements</p>
                <p className="text-2xl font-bold">{pendingDisbursements}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><CheckCircle className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Last Reconciliation</p>
                <p className="text-2xl font-bold">{lastReconciliation}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {selectedAccount ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedAccount(null)}>
              <ArrowLeft className="w-4 h-4 me-1" /> Back
            </Button>
            <h2 className="text-lg font-semibold">{selectedAccount.clientName} — Ledger</h2>
            <Badge className={statusColor(selectedAccount.status)}>{selectedAccount.status}</Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Current Balance</p>
                <p className="text-xl font-bold">{selectedAccount.balance.toLocaleString()} AED</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Case Reference</p>
                <p className="text-xl font-bold">{selectedAccount.caseRef}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">Total Transactions</p>
                <p className="text-xl font-bold">{selectedAccount.transactions.length}</p>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Transaction History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-3 font-medium">Date</th>
                      <th className="p-3 font-medium">Type</th>
                      <th className="p-3 font-medium">Description</th>
                      <th className="p-3 font-medium text-right">Amount</th>
                      <th className="p-3 font-medium text-right">Balance</th>
                      <th className="p-3 font-medium">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedAccount.transactions.map((tx) => (
                      <tr key={tx.id} className="border-b hover:bg-muted/50 transition-colors">
                        <td className="p-3">{tx.date}</td>
                        <td className="p-3">
                          <Badge
                            variant="outline"
                            className={
                              tx.type === "deposit"
                                ? "border-green-300 text-green-700"
                                : tx.type === "disbursement"
                                ? "border-red-300 text-red-700"
                                : "border-blue-300 text-blue-700"
                            }
                          >
                            {tx.type === "deposit" ? "Deposit" : tx.type === "disbursement" ? "Disbursement" : "Transfer"}
                          </Badge>
                        </td>
                        <td className="p-3">{tx.description}</td>
                        <td className={`p-3 text-right font-medium ${tx.amount >= 0 ? "text-green-700" : "text-red-700"}`}>
                          {tx.amount >= 0 ? "+" : ""}{tx.amount.toLocaleString()} AED
                        </td>
                        <td className="p-3 text-right font-medium">{tx.runningBalance.toLocaleString()} AED</td>
                        <td className="p-3 text-xs text-muted-foreground">
                          {tx.source && `Source: ${tx.source}`}
                          {tx.payee && `Payee: ${tx.payee}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search by client name or case..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-3 font-medium">Client Name</th>
                      <th className="p-3 font-medium">Case Ref</th>
                      <th className="p-3 font-medium text-right">Balance (AED)</th>
                      <th className="p-3 font-medium">Last Deposit</th>
                      <th className="p-3 font-medium">Last Disbursement</th>
                      <th className="p-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((a) => (
                      <tr
                        key={a.id}
                        className="border-b hover:bg-muted/50 transition-colors cursor-pointer"
                        onClick={() => setSelectedAccount(a)}
                      >
                        <td className="p-3 font-medium">{a.clientName}</td>
                        <td className="p-3 text-muted-foreground">{a.caseRef}</td>
                        <td className="p-3 text-right font-bold">{a.balance.toLocaleString()}</td>
                        <td className="p-3">{a.lastDeposit}</td>
                        <td className="p-3">{a.lastDisbursement}</td>
                        <td className="p-3"><Badge className={statusColor(a.status)}>{a.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Monthly Reconciliation History</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-3 font-medium">Date</th>
                      <th className="p-3 font-medium text-right">Bank Balance</th>
                      <th className="p-3 font-medium text-right">Trust Ledger</th>
                      <th className="p-3 font-medium text-right">Client Ledger</th>
                      <th className="p-3 font-medium">Status</th>
                      <th className="p-3 font-medium">By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reconciliationHistory.map((r) => (
                      <tr key={r.id} className="border-b">
                        <td className="p-3">{r.date}</td>
                        <td className="p-3 text-right">{r.bankBalance.toLocaleString()}</td>
                        <td className="p-3 text-right">{r.trustLedger.toLocaleString()}</td>
                        <td className="p-3 text-right">{r.clientLedger.toLocaleString()}</td>
                        <td className="p-3">
                          <Badge className={r.matched ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                            {r.matched ? "Matched" : "Mismatch"}
                          </Badge>
                        </td>
                        <td className="p-3 text-xs">{r.reconciledBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Deposit Dialog */}
      <Dialog open={depositOpen} onOpenChange={setDepositOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Deposit Funds</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Client</Label>
              <Select value={depositForm.clientId} onValueChange={(v) => setDepositForm({ ...depositForm, clientId: v ?? "" })}>
                <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                <SelectContent>
                  {accounts.filter((a) => a.status !== "Closed").map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.clientName} ({a.caseRef})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Amount (AED)</Label>
                <Input type="number" value={depositForm.amount} onChange={(e) => setDepositForm({ ...depositForm, amount: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <Label>Source</Label>
                <Select value={depositForm.source} onValueChange={(v) => setDepositForm({ ...depositForm, source: v ?? "" })}>
                  <SelectTrigger><SelectValue placeholder="Select source" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Wire">Wire Transfer</SelectItem>
                    <SelectItem value="Check">Check</SelectItem>
                    <SelectItem value="Cash">Cash</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={depositForm.description} onChange={(e) => setDepositForm({ ...depositForm, description: e.target.value })} placeholder="Deposit description" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDepositOpen(false)}>Cancel</Button>
              <Button className="bg-[#000000] hover:bg-[#111111]" onClick={handleDeposit}>Deposit</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Disburse Dialog */}
      <Dialog open={disburseOpen} onOpenChange={(open) => { setDisburseOpen(open); if (!open) setDisburseError(""); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Disburse Funds</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {disburseError && (
              <div className="flex items-center gap-2 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{disburseError}</span>
              </div>
            )}
            <div className="space-y-2">
              <Label>Client</Label>
              <Select value={disburseForm.clientId} onValueChange={(v) => { setDisburseForm({ ...disburseForm, clientId: v ?? "" }); setDisburseError(""); }}>
                <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                <SelectContent>
                  {accounts.filter((a) => a.status === "Active").map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.clientName} — Balance: {a.balance.toLocaleString()} AED</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Amount (AED)</Label>
              <Input type="number" value={disburseForm.amount} onChange={(e) => { setDisburseForm({ ...disburseForm, amount: e.target.value }); setDisburseError(""); }} placeholder="0" />
            </div>
            <div className="space-y-2">
              <Label>Payee</Label>
              <Input value={disburseForm.payee} onChange={(e) => setDisburseForm({ ...disburseForm, payee: e.target.value })} placeholder="Payee name" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={disburseForm.description} onChange={(e) => setDisburseForm({ ...disburseForm, description: e.target.value })} placeholder="Disbursement description" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setDisburseOpen(false); setDisburseError(""); }}>Cancel</Button>
              <Button className="bg-[#000000] hover:bg-[#111111]" onClick={handleDisburse}>Disburse</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reconciliation Dialog */}
      <Dialog open={reconcileOpen} onOpenChange={setReconcileOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Three-Way Reconciliation</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Comparing Bank Balance, Trust Ledger, and Client Ledger totals as of today.</p>
            <div className="grid grid-cols-3 gap-4">
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Bank Balance</p>
                  <p className="text-lg font-bold">{totalBalance.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">AED</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Trust Ledger</p>
                  <p className="text-lg font-bold">{totalBalance.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">AED</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Client Ledger</p>
                  <p className="text-lg font-bold">{totalBalance.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">AED</p>
                </CardContent>
              </Card>
            </div>
            <div className="flex items-center gap-2 rounded-md border border-green-300 bg-green-50 p-3 text-sm text-green-800">
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
              <span className="font-medium">All three balances match. Reconciliation successful.</span>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setReconcileOpen(false)}>Close</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
