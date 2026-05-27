"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Plus, DollarSign, TrendingUp, TrendingDown, CreditCard, Edit, Trash2, Eye, StickyNote, Download } from "lucide-react";
import { loadFromStorage, saveToStorage, exportToCSV } from "@/lib/local-storage";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable } from "@/components/shared/data-table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Note {
  id: string;
  text: string;
  author: string;
  timestamp: string;
}

interface Payment {
  id: string;
  amount: number;
  date: string;
  method: string;
}

interface Invoice {
  id: string;
  invoice_number: string;
  case_file: string;
  client: string;
  amount: number;
  status: string;
  due_date: string;
  paid_date: string | null;
  payments: Payment[];
}

const sampleCases = [
  { id: "2024/001", label: "2024/001 - Property Dispute", client: "Mohammed Al Rashid" },
  { id: "2024/002", label: "2024/002 - Employment", client: "Sarah Holdings LLC" },
  { id: "2024/003", label: "2024/003 - Commercial Fraud", client: "Dubai Trade Co." },
  { id: "2024/004", label: "2024/004 - Contract Breach", client: "Deyaar Development" },
];

const initialInvoices: Invoice[] = [
  { id: "1", invoice_number: "INV-2024-001", case_file: "2024/001", client: "Mohammed Al Rashid", amount: 50000, status: "paid", due_date: "2024-02-15", paid_date: "2024-02-10", payments: [{ id: "p1", amount: 50000, date: "2024-02-10", method: "Bank Transfer" }] },
  { id: "2", invoice_number: "INV-2024-002", case_file: "2024/002", client: "Sarah Holdings LLC", amount: 25000, status: "sent", due_date: "2024-07-01", paid_date: null, payments: [] },
  { id: "3", invoice_number: "INV-2024-003", case_file: "2024/003", client: "Dubai Trade Co.", amount: 75000, status: "overdue", due_date: "2024-05-01", paid_date: null, payments: [{ id: "p2", amount: 25000, date: "2024-04-15", method: "Cheque" }] },
  { id: "4", invoice_number: "INV-2024-004", case_file: "2024/004", client: "Deyaar Development", amount: 100000, status: "paid", due_date: "2024-04-15", paid_date: "2024-04-14", payments: [{ id: "p3", amount: 100000, date: "2024-04-14", method: "Bank Transfer" }] },
];

const statusColors: Record<string, string> = {
  draft: "bg-gray-100 text-gray-700",
  sent: "bg-blue-100 text-blue-700",
  paid: "bg-green-100 text-green-700",
  overdue: "bg-red-100 text-red-700",
};

export default function FinancialsPage() {
  const t = useTranslations("financials");
  const tCommon = useTranslations("common");
  const [invoices, setInvoices] = useState<Invoice[]>(() => loadFromStorage("invoices", initialInvoices));
  const [dialogOpen, setDialogOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [editInvoice, setEditInvoice] = useState<Invoice | null>(null);
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [deleteInvoice, setDeleteInvoice] = useState<Invoice | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");

  const [newInvoice, setNewInvoice] = useState({ invoice_number: "", case_file: "", client: "", amount: "", due_date: "" });

  const [notes, setNotes] = useState<Record<string, Note[]>>({});
  const [noteText, setNoteText] = useState("");

  useEffect(() => { saveToStorage("invoices", invoices); }, [invoices]);

  const totalBilled = invoices.reduce((sum, inv) => sum + inv.amount, 0);
  const totalCollected = invoices.filter((i) => i.status === "paid").reduce((sum, inv) => sum + inv.amount, 0);
  const outstanding = totalBilled - totalCollected;

  const handleAddInvoice = () => {
    const inv: Invoice = {
      id: Date.now().toString(),
      invoice_number: newInvoice.invoice_number || `INV-2024-${String(invoices.length + 1).padStart(3, "0")}`,
      case_file: newInvoice.case_file,
      client: newInvoice.client,
      amount: parseInt(newInvoice.amount) || 0,
      status: "draft",
      due_date: newInvoice.due_date,
      paid_date: null,
      payments: [],
    };
    setInvoices((prev) => [...prev, inv]);
    setNewInvoice({ invoice_number: "", case_file: "", client: "", amount: "", due_date: "" });
    setDialogOpen(false);
  };

  const handleRecordPayment = () => {
    const amt = parseInt(paymentAmount) || 0;
    const newPayment: Payment = { id: Date.now().toString(), amount: amt, date: paymentDate, method: paymentMethod };
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id !== paymentInvoiceId) return inv;
        const updatedPayments = [...inv.payments, newPayment];
        const totalPaid = updatedPayments.reduce((s, p) => s + p.amount, 0);
        return {
          ...inv,
          payments: updatedPayments,
          status: totalPaid >= inv.amount ? "paid" : inv.status,
          paid_date: totalPaid >= inv.amount ? paymentDate : inv.paid_date,
        };
      })
    );
    setPaymentInvoiceId("");
    setPaymentAmount("");
    setPaymentMethod("Bank Transfer");
    setPaymentDialogOpen(false);
  };

  const handleEditSave = () => {
    if (!editInvoice) return;
    setInvoices((prev) => prev.map((i) => (i.id === editInvoice.id ? editInvoice : i)));
    setEditInvoice(null);
  };

  const handleDelete = (id: string) => {
    setInvoices((prev) => prev.filter((i) => i.id !== id));
    setDeleteInvoice(null);
  };

  const handleAddNote = (itemId: string) => {
    if (!noteText.trim()) return;
    const newNote: Note = {
      id: Date.now().toString(),
      text: noteText.trim(),
      author: "Current User",
      timestamp: new Date().toLocaleString(),
    };
    setNotes((prev) => ({ ...prev, [itemId]: [...(prev[itemId] || []), newNote] }));
    setNoteText("");
  };

  const columns = [
    { key: "invoice_number", header: t("invoiceNumber") },
    { key: "case_file", header: "Case #" },
    { key: "client", header: "Client" },
    { key: "amount", header: t("amount"), render: (item: Invoice) => `AED ${item.amount.toLocaleString()}` },
    { key: "status", header: tCommon("status"), render: (item: Invoice) => (
      <Badge className={statusColors[item.status] || "bg-gray-100 text-gray-700"}>{item.status.charAt(0).toUpperCase() + item.status.slice(1)}</Badge>
    )},
    { key: "due_date", header: t("dueDate") },
    { key: "paid_date", header: t("paidDate"), render: (item: Invoice) => item.paid_date || "—" },
    { key: "actions", header: tCommon("actions"), render: (item: Invoice) => (
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={() => setViewInvoice(item)}><Eye className="w-4 h-4" /></Button>
        {item.status !== "paid" && (
          <Button variant="ghost" size="icon" onClick={() => { setPaymentInvoiceId(item.id); setPaymentAmount(String(item.amount - item.payments.reduce((s, p) => s + p.amount, 0))); setPaymentDialogOpen(true); }}>
            <CreditCard className="w-4 h-4 text-green-600" />
          </Button>
        )}
        <Button variant="ghost" size="icon" onClick={() => setEditInvoice({ ...item })}><Edit className="w-4 h-4" /></Button>
        <Button variant="ghost" size="icon" className="text-red-500" onClick={() => setDeleteInvoice(item)}><Trash2 className="w-4 h-4" /></Button>
      </div>
    )},
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => exportToCSV(invoices.map(({ payments, ...rest }) => rest), "invoices")}>
            <Download className="w-4 h-4 me-2" /> Export CSV
          </Button>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#000000] hover:bg-[#111111]"><Plus className="w-4 h-4 me-2" />{t("newInvoice")}</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{t("newInvoice")}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2"><Label>{t("invoiceNumber")}</Label><Input placeholder="INV-2024-005" value={newInvoice.invoice_number} onChange={(e) => setNewInvoice({ ...newInvoice, invoice_number: e.target.value })} /></div>
                <div className="space-y-2">
                  <Label>Case</Label>
                  <Select value={newInvoice.case_file} onValueChange={(v) => {
                    const matched = sampleCases.find((c) => c.id === v);
                    setNewInvoice({ ...newInvoice, case_file: v ?? "", client: matched?.client || newInvoice.client });
                  }}>
                    <SelectTrigger><SelectValue placeholder="Select case" /></SelectTrigger>
                    <SelectContent>
                      {sampleCases.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>Client</Label><Input value={newInvoice.client} onChange={(e) => setNewInvoice({ ...newInvoice, client: e.target.value })} placeholder="Client name" /></div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>{t("amount")} (AED)</Label><Input type="number" value={newInvoice.amount} onChange={(e) => setNewInvoice({ ...newInvoice, amount: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t("dueDate")}</Label><Input type="date" value={newInvoice.due_date} onChange={(e) => setNewInvoice({ ...newInvoice, due_date: e.target.value })} /></div>
                </div>
                <Button className="w-full bg-[#000000] hover:bg-[#111111]" onClick={handleAddInvoice}>{tCommon("save")}</Button>
              </div>
            </DialogContent>
          </Dialog>
          <Button variant="outline" onClick={() => setPaymentDialogOpen(true)}>
            <CreditCard className="w-4 h-4 me-2" />{t("recordPayment")}
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{t("totalBilled")}</p>
                <p className="text-2xl font-bold">AED {totalBilled.toLocaleString()}</p>
              </div>
              <DollarSign className="w-8 h-8 text-[#333333]" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{t("totalCollected")}</p>
                <p className="text-2xl font-bold text-green-600">AED {totalCollected.toLocaleString()}</p>
              </div>
              <TrendingUp className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{t("outstanding")}</p>
                <p className="text-2xl font-bold text-red-600">AED {outstanding.toLocaleString()}</p>
              </div>
              <TrendingDown className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card><CardContent className="p-6"><DataTable columns={columns} data={invoices} /></CardContent></Card>

      {/* View Invoice Dialog */}
      <Dialog open={!!viewInvoice} onOpenChange={(open) => { if (!open) { setViewInvoice(null); setNoteText(""); } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Invoice Details</DialogTitle></DialogHeader>
          {viewInvoice && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">Invoice #</p><p className="font-medium">{viewInvoice.invoice_number}</p></div>
                <div><p className="text-xs text-gray-500">Status</p><Badge className={statusColors[viewInvoice.status] || "bg-gray-100 text-gray-700"}>{viewInvoice.status.charAt(0).toUpperCase() + viewInvoice.status.slice(1)}</Badge></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">Case</p><p className="font-medium">{viewInvoice.case_file}</p></div>
                <div><p className="text-xs text-gray-500">Client</p><p className="font-medium">{viewInvoice.client}</p></div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div><p className="text-xs text-gray-500">Amount</p><p className="font-medium">AED {viewInvoice.amount.toLocaleString()}</p></div>
                <div><p className="text-xs text-gray-500">Due Date</p><p className="font-medium">{viewInvoice.due_date}</p></div>
                <div><p className="text-xs text-gray-500">Paid Date</p><p className="font-medium">{viewInvoice.paid_date || "—"}</p></div>
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-2">Payment History</p>
                {viewInvoice.payments.length === 0 && <p className="text-xs text-gray-400">No payments recorded</p>}
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {viewInvoice.payments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between bg-green-50 rounded-md p-2 text-sm">
                      <span className="font-medium">AED {p.amount.toLocaleString()}</span>
                      <span className="text-gray-500">{p.method}</span>
                      <span className="text-gray-400 text-xs">{p.date}</span>
                    </div>
                  ))}
                </div>
                {viewInvoice.payments.length > 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    Total paid: AED {viewInvoice.payments.reduce((s, p) => s + p.amount, 0).toLocaleString()} / AED {viewInvoice.amount.toLocaleString()}
                  </p>
                )}
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-3 flex items-center gap-1"><StickyNote className="w-4 h-4" /> Notes</p>
                <div className="space-y-2 mb-3 max-h-40 overflow-y-auto">
                  {(notes[viewInvoice.id] || []).length === 0 && <p className="text-xs text-gray-400">No notes yet</p>}
                  {(notes[viewInvoice.id] || []).map((note) => (
                    <div key={note.id} className="bg-gray-50 rounded-md p-2">
                      <p className="text-sm">{note.text}</p>
                      <p className="text-xs text-gray-400 mt-1">{note.author} — {note.timestamp}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Textarea placeholder="Add a note..." value={noteText} onChange={(e) => setNoteText(e.target.value)} className="min-h-[60px]" />
                  <Button className="bg-[#000000] hover:bg-[#111111] self-end" onClick={() => handleAddNote(viewInvoice.id)}>Add Note</Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Record Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{t("recordPayment")}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Invoice</Label>
              <Select value={paymentInvoiceId} onValueChange={(v) => { setPaymentInvoiceId(v ?? ""); const inv = invoices.find(i => i.id === v); if (inv) setPaymentAmount(String(inv.amount - inv.payments.reduce((s, p) => s + p.amount, 0))); }}>
                <SelectTrigger><SelectValue placeholder="Select invoice" /></SelectTrigger>
                <SelectContent>
                  {invoices.filter((i) => i.status !== "paid").map((inv) => (
                    <SelectItem key={inv.id} value={inv.id}>{inv.invoice_number} - AED {inv.amount.toLocaleString()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("amount")} (AED)</Label>
              <Input type="number" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Payment Method</Label>
              <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v ?? "Bank Transfer")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                  <SelectItem value="Cheque">Cheque</SelectItem>
                  <SelectItem value="Cash">Cash</SelectItem>
                  <SelectItem value="Credit Card">Credit Card</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Payment Date</Label>
              <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
            </div>
            <Button className="w-full bg-green-600 hover:bg-green-700" onClick={handleRecordPayment} disabled={!paymentInvoiceId}>
              Record Payment
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Invoice Dialog */}
      <Dialog open={!!editInvoice} onOpenChange={(open) => !open && setEditInvoice(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Invoice</DialogTitle></DialogHeader>
          {editInvoice && (
            <div className="space-y-4">
              <div className="space-y-2"><Label>{t("invoiceNumber")}</Label><Input value={editInvoice.invoice_number} onChange={(e) => setEditInvoice({ ...editInvoice, invoice_number: e.target.value })} /></div>
              <div className="space-y-2">
                <Label>Case</Label>
                <Select value={editInvoice.case_file} onValueChange={(v) => {
                  const matched = sampleCases.find((c) => c.id === v);
                  setEditInvoice({ ...editInvoice, case_file: v ?? "", client: matched?.client || editInvoice.client });
                }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {sampleCases.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label>Client</Label><Input value={editInvoice.client} onChange={(e) => setEditInvoice({ ...editInvoice, client: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("amount")} (AED)</Label><Input type="number" value={editInvoice.amount} onChange={(e) => setEditInvoice({ ...editInvoice, amount: parseInt(e.target.value) || 0 })} /></div>
                <div className="space-y-2">
                  <Label>{tCommon("status")}</Label>
                  <Select value={editInvoice.status} onValueChange={(v) => setEditInvoice({ ...editInvoice, status: v ?? "" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="sent">Sent</SelectItem>
                      <SelectItem value="paid">Paid</SelectItem>
                      <SelectItem value="overdue">Overdue</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2"><Label>{t("dueDate")}</Label><Input type="date" value={editInvoice.due_date} onChange={(e) => setEditInvoice({ ...editInvoice, due_date: e.target.value })} /></div>
              <div className="flex gap-3">
                <Button className="flex-1 bg-[#000000] hover:bg-[#111111]" onClick={handleEditSave}>{tCommon("save")}</Button>
                <Button variant="outline" onClick={() => setEditInvoice(null)}>{tCommon("cancel")}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteInvoice} onOpenChange={(open) => !open && setDeleteInvoice(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Invoice</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">Are you sure you want to delete <strong>{deleteInvoice?.invoice_number}</strong>?</p>
          <div className="flex gap-3 mt-4">
            <Button variant="destructive" className="flex-1" onClick={() => deleteInvoice && handleDelete(deleteInvoice.id)}>Delete</Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteInvoice(null)}>Cancel</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
