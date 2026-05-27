"use client";

import { useState } from "react";
import {
  CreditCard,
  DollarSign,
  Clock,
  AlertTriangle,
  Search,
  Plus,
  Send,
  Download,
  CheckCircle,
  ArrowLeft,
  Trash2,
  Eye,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface LineItem {
  id: string;
  description: string;
  amount: number;
}

interface PaymentRecord {
  id: string;
  amount: number;
  method: string;
  reference: string;
  date: string;
}

interface Invoice {
  id: string;
  number: string;
  client_ar: string;
  client_en: string;
  caseRef: string;
  amount: number;
  issueDate: string;
  dueDate: string;
  status: "paid" | "pending" | "overdue" | "partial";
  method: string;
  lineItems: LineItem[];
  payments: PaymentRecord[];
}

const invoicesData: Invoice[] = [
  {
    id: "1", number: "INV-2026-001", client_ar: "محمد أحمد الراشد", client_en: "Mohammed Al Rashid", caseRef: "2026/DC/0142",
    amount: 75000, issueDate: "2026-04-01", dueDate: "2026-04-30", status: "paid", method: "Bank Transfer",
    lineItems: [
      { id: "l1", description: "Legal consultation - 8 hours @ AED 2,500/hr", amount: 20000 },
      { id: "l2", description: "Court representation - Initial hearing", amount: 35000 },
      { id: "l3", description: "Document preparation and filing fees", amount: 15000 },
      { id: "l4", description: "Expert witness coordination", amount: 5000 },
    ],
    payments: [{ id: "p1", amount: 75000, method: "Bank Transfer", reference: "BT-2026-04-28-001", date: "2026-04-28" }],
  },
  {
    id: "2", number: "INV-2026-002", client_ar: "شركة الخليج للتجارة ذ.م.م", client_en: "Gulf Trading LLC", caseRef: "2026/DC/0087",
    amount: 120000, issueDate: "2026-03-15", dueDate: "2026-04-15", status: "overdue", method: "Credit Card",
    lineItems: [
      { id: "l1", description: "Commercial litigation - Retainer (March)", amount: 50000 },
      { id: "l2", description: "Arbitration filing and preparation", amount: 45000 },
      { id: "l3", description: "Translation and notarization services", amount: 15000 },
      { id: "l4", description: "Court fees advancement", amount: 10000 },
    ],
    payments: [{ id: "p1", amount: 50000, method: "Credit Card", reference: "CC-2026-04-01-003", date: "2026-04-01" }],
  },
  {
    id: "3", number: "INV-2026-003", client_ar: "فاطمة عبدالله النعيمي", client_en: "Fatima Al Nuaimi", caseRef: "2026/DIFC/0023",
    amount: 45000, issueDate: "2026-04-20", dueDate: "2026-05-20", status: "pending", method: "Bank Transfer",
    lineItems: [
      { id: "l1", description: "Employment dispute consultation - 6 hours", amount: 15000 },
      { id: "l2", description: "Demand letter drafting and service", amount: 12000 },
      { id: "l3", description: "DIFC Court claim preparation", amount: 18000 },
    ],
    payments: [],
  },
  {
    id: "4", number: "INV-2026-004", client_ar: "مجموعة الإمارات العقارية", client_en: "Emirates Real Estate Group", caseRef: "2026/DC/0201",
    amount: 95000, issueDate: "2026-05-01", dueDate: "2026-06-01", status: "pending", method: "Check",
    lineItems: [
      { id: "l1", description: "Property dispute - Full case handling", amount: 60000 },
      { id: "l2", description: "Injunction application (urgent)", amount: 25000 },
      { id: "l3", description: "Site inspection and expert coordination", amount: 10000 },
    ],
    payments: [],
  },
  {
    id: "5", number: "INV-2026-005", client_ar: "خالد سعيد المزروعي", client_en: "Khalid Al Mazrouei", caseRef: "2026/AD/0056",
    amount: 32500, issueDate: "2026-03-01", dueDate: "2026-03-31", status: "overdue", method: "Bank Transfer",
    lineItems: [
      { id: "l1", description: "Family law consultation - 5 hours", amount: 12500 },
      { id: "l2", description: "Court application drafting", amount: 15000 },
      { id: "l3", description: "Process service fees", amount: 5000 },
    ],
    payments: [],
  },
  {
    id: "6", number: "INV-2026-006", client_ar: "شركة النور للمقاولات", client_en: "Al Noor Contracting", caseRef: "2026/DC/0178",
    amount: 50000, issueDate: "2026-04-10", dueDate: "2026-05-10", status: "paid", method: "Bank Transfer",
    lineItems: [
      { id: "l1", description: "Construction dispute - Arbitration", amount: 35000 },
      { id: "l2", description: "Expert report review", amount: 10000 },
      { id: "l3", description: "Correspondence and follow-up", amount: 5000 },
    ],
    payments: [{ id: "p1", amount: 50000, method: "Bank Transfer", reference: "BT-2026-05-08-002", date: "2026-05-08" }],
  },
  {
    id: "7", number: "INV-2026-007", client_ar: "عائشة يوسف الهاشمي", client_en: "Aisha Al Hashimi", caseRef: "2026/SHJ/0034",
    amount: 28000, issueDate: "2026-05-05", dueDate: "2026-06-05", status: "pending", method: "Cash",
    lineItems: [
      { id: "l1", description: "Personal status case consultation", amount: 8000 },
      { id: "l2", description: "Mediation session representation", amount: 12000 },
      { id: "l3", description: "Document attestation and filing", amount: 8000 },
    ],
    payments: [],
  },
  {
    id: "8", number: "INV-2026-008", client_ar: "مؤسسة الفجر التجارية", client_en: "Al Fajr Trading Est.", caseRef: "2026/DC/0215",
    amount: 67000, issueDate: "2026-02-20", dueDate: "2026-03-20", status: "overdue", method: "Bank Transfer",
    lineItems: [
      { id: "l1", description: "Commercial fraud investigation", amount: 30000 },
      { id: "l2", description: "Criminal complaint filing", amount: 22000 },
      { id: "l3", description: "Asset freeze application", amount: 15000 },
    ],
    payments: [{ id: "p1", amount: 30000, method: "Bank Transfer", reference: "BT-2026-03-10-004", date: "2026-03-10" }],
  },
  {
    id: "9", number: "INV-2026-009", client_ar: "سعيد عمر الكتبي", client_en: "Saeed Al Ketbi", caseRef: "2026/AD/0089",
    amount: 18000, issueDate: "2026-05-12", dueDate: "2026-06-12", status: "pending", method: "Credit Card",
    lineItems: [
      { id: "l1", description: "Labor dispute - Employee side", amount: 12000 },
      { id: "l2", description: "MOHRE complaint filing", amount: 6000 },
    ],
    payments: [],
  },
  {
    id: "10", number: "INV-2026-010", client_ar: "شركة دبي للتطوير", client_en: "Dubai Development Co.", caseRef: "2026/DIFC/0041",
    amount: 150000, issueDate: "2026-04-25", dueDate: "2026-05-25", status: "partial", method: "Bank Transfer",
    lineItems: [
      { id: "l1", description: "DIFC Court proceedings - Full representation", amount: 80000 },
      { id: "l2", description: "Disclosure and witness preparation", amount: 40000 },
      { id: "l3", description: "Expert witness fees (advanced)", amount: 20000 },
      { id: "l4", description: "Administrative and filing costs", amount: 10000 },
    ],
    payments: [
      { id: "p1", amount: 80000, method: "Bank Transfer", reference: "BT-2026-05-01-005", date: "2026-05-01" },
      { id: "p2", amount: 20000, method: "Bank Transfer", reference: "BT-2026-05-15-006", date: "2026-05-15" },
    ],
  },
  {
    id: "11", number: "INV-2026-011", client_ar: "نورة حسن المنصوري", client_en: "Noura Al Mansoori", caseRef: "2026/DC/0256",
    amount: 22000, issueDate: "2026-05-18", dueDate: "2026-06-18", status: "pending", method: "Bank Transfer",
    lineItems: [
      { id: "l1", description: "Tenancy dispute - RDSC filing", amount: 8000 },
      { id: "l2", description: "Hearing representation (2 sessions)", amount: 10000 },
      { id: "l3", description: "Enforcement application", amount: 4000 },
    ],
    payments: [],
  },
  {
    id: "12", number: "INV-2026-012", client_ar: "مجموعة الصقر القابضة", client_en: "Al Saqr Holding Group", caseRef: "2026/ADGM/0012",
    amount: 200000, issueDate: "2026-05-01", dueDate: "2026-05-31", status: "pending", method: "Bank Transfer",
    lineItems: [
      { id: "l1", description: "ADGM arbitration - Lead counsel", amount: 120000 },
      { id: "l2", description: "Document review and disclosure", amount: 45000 },
      { id: "l3", description: "Hearing preparation and attendance", amount: 25000 },
      { id: "l4", description: "Post-hearing submissions", amount: 10000 },
    ],
    payments: [],
  },
];

export default function PaymentsPage() {
  const [invoices, setInvoices] = useState<Invoice[]>(invoicesData);
  const [view, setView] = useState<"list" | "detail" | "create" | "checkout">("list");
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [checkoutInvoice, setCheckoutInvoice] = useState<Invoice | null>(null);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);

  const [newClient, setNewClient] = useState("");
  const [newCase, setNewCase] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newLineItems, setNewLineItems] = useState<LineItem[]>([
    { id: "1", description: "", amount: 0 },
  ]);

  const outstanding = invoices.filter((i) => i.status !== "paid").reduce((s, i) => s + i.amount - i.payments.reduce((a, p) => a + p.amount, 0), 0);
  const paidThisMonth = invoices.filter((i) => i.status === "paid" && i.payments.some((p) => p.date.startsWith("2026-05"))).reduce((s, i) => s + i.amount, 0);
  const pendingCount = invoices.filter((i) => i.status === "pending" || i.status === "partial").length;
  const overdueCount = invoices.filter((i) => i.status === "overdue").length;

  const filteredInvoices = invoices.filter((inv) => {
    const matchStatus = filterStatus === "all" || inv.status === filterStatus;
    const matchSearch = inv.number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.client_ar.includes(searchQuery) ||
      inv.client_en.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.caseRef.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchSearch;
  });

  const getDaysOverdue = (dueDate: string) => {
    const due = new Date(dueDate);
    const now = new Date();
    const diff = Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "paid": return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Paid</Badge>;
      case "pending": return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Pending</Badge>;
      case "overdue": return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Overdue</Badge>;
      case "partial": return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Partially Paid</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const handleRecordPayment = () => {
    if (!selectedInvoice || !paymentAmount) return;
    const amount = parseFloat(paymentAmount);
    const newPayment: PaymentRecord = {
      id: `p${Date.now()}`,
      amount,
      method: paymentMethod,
      reference: paymentRef || `REF-${Date.now()}`,
      date: paymentDate,
    };
    const updated = invoices.map((inv) => {
      if (inv.id !== selectedInvoice.id) return inv;
      const updatedPayments = [...inv.payments, newPayment];
      const totalPaid = updatedPayments.reduce((s, p) => s + p.amount, 0);
      const newStatus = totalPaid >= inv.amount ? "paid" : "partial";
      return { ...inv, payments: updatedPayments, status: newStatus as Invoice["status"] };
    });
    setInvoices(updated);
    const updatedInv = updated.find((i) => i.id === selectedInvoice.id)!;
    setSelectedInvoice(updatedInv);
    setPaymentAmount("");
    setPaymentRef("");
  };

  const handleCreateInvoice = () => {
    const validItems = newLineItems.filter((li) => li.description && li.amount > 0);
    if (!newClient || validItems.length === 0) return;
    const subtotal = validItems.reduce((s, li) => s + li.amount, 0);
    const vat = subtotal * 0.05;
    const total = subtotal + vat;
    const newInv: Invoice = {
      id: `${Date.now()}`,
      number: `INV-2026-${String(invoices.length + 1).padStart(3, "0")}`,
      client_ar: newClient,
      client_en: newClient,
      caseRef: newCase || "N/A",
      amount: total,
      issueDate: new Date().toISOString().split("T")[0],
      dueDate: newDueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      status: "pending",
      method: "Bank Transfer",
      lineItems: validItems,
      payments: [],
    };
    setInvoices([newInv, ...invoices]);
    setView("list");
    setNewClient("");
    setNewCase("");
    setNewDueDate("");
    setNewNotes("");
    setNewLineItems([{ id: "1", description: "", amount: 0 }]);
  };

  const handleCheckout = () => {
    setCheckoutSuccess(true);
    if (checkoutInvoice) {
      const updated = invoices.map((inv) =>
        inv.id === checkoutInvoice.id ? { ...inv, status: "paid" as const, payments: [...inv.payments, { id: `p${Date.now()}`, amount: inv.amount - inv.payments.reduce((s, p) => s + p.amount, 0), method: "Credit Card", reference: `STRIPE-${Date.now()}`, date: new Date().toISOString().split("T")[0] }] } : inv
      );
      setInvoices(updated);
    }
  };

  if (view === "checkout" && checkoutInvoice) {
    const remaining = checkoutInvoice.amount - checkoutInvoice.payments.reduce((s, p) => s + p.amount, 0);
    return (
      <div className="max-w-md mx-auto space-y-6 py-12">
        {!checkoutSuccess ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <Button variant="ghost" size="sm" onClick={() => { setView("list"); setCheckoutInvoice(null); }}>
                  <ArrowLeft className="w-4 h-4 mr-1" /> Back
                </Button>
                <Badge variant="outline">Secure Payment</Badge>
              </div>
              <CardTitle className="text-center mt-4">Pay Invoice {checkoutInvoice.number}</CardTitle>
              <p className="text-center text-2xl font-bold mt-2">AED {remaining.toLocaleString()}</p>
              <p className="text-center text-sm text-muted-foreground">{checkoutInvoice.client_en}</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Card Number</label>
                <Input placeholder="4242 4242 4242 4242" defaultValue="4242 •••• •••• 4242" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Expiry</label>
                  <Input placeholder="MM/YY" defaultValue="12/28" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">CVV</label>
                  <Input placeholder="•••" defaultValue="•••" type="password" />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Cardholder Name</label>
                <Input defaultValue={checkoutInvoice.client_en} />
              </div>
              <Button className="w-full bg-[#000000] hover:bg-[#111111] h-11" onClick={handleCheckout}>
                <CreditCard className="w-4 h-4 mr-2" />
                Pay AED {remaining.toLocaleString()}
              </Button>
              <p className="text-xs text-center text-muted-foreground">Secured by Stripe. Your payment info is encrypted.</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="py-12 text-center space-y-4">
              <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-green-600" />
              </div>
              <h2 className="text-xl font-bold">Payment Successful!</h2>
              <p className="text-muted-foreground">AED {remaining.toLocaleString()} has been paid for {checkoutInvoice.number}</p>
              <p className="text-sm text-muted-foreground">A receipt has been sent to your email.</p>
              <Button className="bg-[#000000] hover:bg-[#111111]" onClick={() => { setView("list"); setCheckoutInvoice(null); setCheckoutSuccess(false); }}>
                Return to Payments
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  if (view === "create") {
    const subtotal = newLineItems.reduce((s, li) => s + (li.amount || 0), 0);
    const vat = subtotal * 0.05;
    const total = subtotal + vat;

    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setView("list")}>
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <h1 className="text-2xl font-bold">Create Invoice</h1>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardContent className="space-y-4 pt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Client Name</label>
                    <Input value={newClient} onChange={(e) => setNewClient(e.target.value)} placeholder="Client name (Arabic or English)" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Case Reference</label>
                    <Input value={newCase} onChange={(e) => setNewCase(e.target.value)} placeholder="e.g. 2026/DC/0001" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Due Date</label>
                    <Input type="date" value={newDueDate} onChange={(e) => setNewDueDate(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Notes</label>
                    <Input value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="Optional notes" />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Line Items</label>
                    <Button size="sm" variant="outline" onClick={() => setNewLineItems([...newLineItems, { id: `${Date.now()}`, description: "", amount: 0 }])}>
                      <Plus className="w-3 h-3 mr-1" /> Add Item
                    </Button>
                  </div>
                  {newLineItems.map((item, idx) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <Input
                        className="flex-1"
                        placeholder="Description"
                        value={item.description}
                        onChange={(e) => {
                          const updated = [...newLineItems];
                          updated[idx] = { ...updated[idx], description: e.target.value };
                          setNewLineItems(updated);
                        }}
                      />
                      <Input
                        className="w-32"
                        type="number"
                        placeholder="Amount"
                        value={item.amount || ""}
                        onChange={(e) => {
                          const updated = [...newLineItems];
                          updated[idx] = { ...updated[idx], amount: parseFloat(e.target.value) || 0 };
                          setNewLineItems(updated);
                        }}
                      />
                      {newLineItems.length > 1 && (
                        <Button size="sm" variant="ghost" onClick={() => setNewLineItems(newLineItems.filter((_, i) => i !== idx))}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
          <div>
            <Card>
              <CardHeader>
                <CardTitle>Invoice Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span>Subtotal</span>
                  <span>AED {subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>VAT (5%)</span>
                  <span>AED {vat.toLocaleString()}</span>
                </div>
                <div className="border-t pt-2 flex justify-between font-bold">
                  <span>Total</span>
                  <span>AED {total.toLocaleString()}</span>
                </div>
                <Button className="w-full bg-[#000000] hover:bg-[#111111] mt-4" onClick={handleCreateInvoice} disabled={!newClient || subtotal === 0}>
                  Create Invoice
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (view === "detail" && selectedInvoice) {
    const subtotal = selectedInvoice.lineItems.reduce((s, li) => s + li.amount, 0);
    const vat = subtotal * 0.05;
    const total = subtotal + vat;
    const totalPaid = selectedInvoice.payments.reduce((s, p) => s + p.amount, 0);
    const remaining = selectedInvoice.amount - totalPaid;

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => { setView("list"); setSelectedInvoice(null); }}>
              <ArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
            <h1 className="text-2xl font-bold">{selectedInvoice.number}</h1>
            {getStatusBadge(selectedInvoice.status)}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => { setCheckoutInvoice(selectedInvoice); setView("checkout"); setCheckoutSuccess(false); }} disabled={selectedInvoice.status === "paid"}>
              <CreditCard className="w-4 h-4 mr-1" /> Generate Pay Link
            </Button>
            <Button variant="outline" size="sm">
              <Send className="w-4 h-4 mr-1" /> Send Reminder
            </Button>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4 mr-1" /> Export PDF
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Invoice Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><span className="text-muted-foreground">Client:</span> <span className="font-medium">{selectedInvoice.client_en}</span></div>
                  <div><span className="text-muted-foreground">Client (AR):</span> <span className="font-medium" dir="rtl">{selectedInvoice.client_ar}</span></div>
                  <div><span className="text-muted-foreground">Case:</span> <span className="font-medium">{selectedInvoice.caseRef}</span></div>
                  <div><span className="text-muted-foreground">Method:</span> <span className="font-medium">{selectedInvoice.method}</span></div>
                  <div><span className="text-muted-foreground">Issued:</span> <span className="font-medium">{selectedInvoice.issueDate}</span></div>
                  <div><span className="text-muted-foreground">Due:</span> <span className="font-medium">{selectedInvoice.dueDate}</span></div>
                </div>

                <div className="border-t pt-4 space-y-2">
                  <h4 className="text-sm font-semibold">Line Items</h4>
                  {selectedInvoice.lineItems.map((li) => (
                    <div key={li.id} className="flex justify-between text-sm py-1">
                      <span>{li.description}</span>
                      <span className="font-medium">AED {li.amount.toLocaleString()}</span>
                    </div>
                  ))}
                  <div className="border-t pt-2 space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>Subtotal</span>
                      <span>AED {subtotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>VAT (5%)</span>
                      <span>AED {vat.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>Grand Total</span>
                      <span>AED {total.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {selectedInvoice.payments.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Payment History</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {selectedInvoice.payments.map((p) => (
                      <div key={p.id} className="flex items-center justify-between p-2 border rounded-md text-sm">
                        <div>
                          <p className="font-medium">AED {p.amount.toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground">{p.method} • {p.reference}</p>
                        </div>
                        <span className="text-xs text-muted-foreground">{p.date}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Record Payment</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-3 bg-muted/50 rounded-md text-center">
                  <p className="text-xs text-muted-foreground">Remaining Balance</p>
                  <p className="text-lg font-bold">AED {remaining.toLocaleString()}</p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Amount (AED)</label>
                  <Input type="number" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} placeholder={String(remaining)} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Method</label>
                  <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v ?? "Bank Transfer")}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                      <SelectItem value="Credit Card">Credit Card</SelectItem>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="Check">Check</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Reference Number</label>
                  <Input value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} placeholder="e.g. BT-2026-05-22" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Date</label>
                  <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
                </div>
                <Button className="w-full bg-green-600 hover:bg-green-700" onClick={handleRecordPayment} disabled={!paymentAmount || remaining <= 0}>
                  Record Payment
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Client Payment Portal</h1>
          <p className="text-muted-foreground">Manage invoices, payments, and billing</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Download className="w-4 h-4 mr-1" /> Export Statement
          </Button>
          <Button className="bg-[#000000] hover:bg-[#111111]" onClick={() => setView("create")}>
            <Plus className="w-4 h-4 mr-1" /> Create Invoice
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-red-100 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Outstanding Balance</p>
                <p className="text-lg font-bold">AED {outstanding.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-green-100 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Paid This Month</p>
                <p className="text-lg font-bold">AED {paidThisMonth.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-blue-100 flex items-center justify-center">
                <Clock className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Pending Payments</p>
                <p className="text-lg font-bold">{pendingCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-amber-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Overdue</p>
                <p className="text-lg font-bold">{overdueCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground">
            <span>Collection rate: <strong className="text-foreground">87%</strong></span>
            <span>Avg. days to payment: <strong className="text-foreground">18</strong></span>
            <span>Most prompt: <strong className="text-foreground">محمد أحمد الراشد</strong></span>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by invoice #, client, or case..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={filterStatus} onValueChange={(v) => setFilterStatus(v ?? "all")}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Filter status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
            <SelectItem value="partial">Partially Paid</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="pt-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-2 font-medium">Invoice #</th>
                  <th className="pb-2 font-medium">Client</th>
                  <th className="pb-2 font-medium">Case</th>
                  <th className="pb-2 font-medium text-right">Amount</th>
                  <th className="pb-2 font-medium">Issued</th>
                  <th className="pb-2 font-medium">Due</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Method</th>
                  <th className="pb-2 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className={`border-b last:border-0 ${inv.status === "overdue" ? "bg-red-50/50" : ""}`}>
                    <td className="py-2.5 font-medium">{inv.number}</td>
                    <td className="py-2.5">
                      <div>
                        <span className="block text-xs" dir="rtl">{inv.client_ar}</span>
                      </div>
                    </td>
                    <td className="py-2.5 text-muted-foreground">{inv.caseRef}</td>
                    <td className="py-2.5 text-right font-medium">AED {inv.amount.toLocaleString()}</td>
                    <td className="py-2.5 text-muted-foreground">{inv.issueDate}</td>
                    <td className="py-2.5 text-muted-foreground">
                      {inv.dueDate}
                      {inv.status === "overdue" && (
                        <span className="block text-xs text-red-600">{getDaysOverdue(inv.dueDate)} days overdue</span>
                      )}
                    </td>
                    <td className="py-2.5">{getStatusBadge(inv.status)}</td>
                    <td className="py-2.5 text-muted-foreground">{inv.method}</td>
                    <td className="py-2.5">
                      <Button variant="ghost" size="sm" onClick={() => { setSelectedInvoice(inv); setView("detail"); }}>
                        <Eye className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
