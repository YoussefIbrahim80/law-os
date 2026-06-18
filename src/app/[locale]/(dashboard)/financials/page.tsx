"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Plus, DollarSign, TrendingUp, TrendingDown, CreditCard, Edit, Trash2, Eye, StickyNote, Download, Loader2 } from "lucide-react";
import { exportToCSV } from "@/lib/local-storage";
import { createClient } from "@/lib/supabase/client";
import { getClients, localizedName, type ClientOption } from "@/lib/supabase/queries";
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

interface Payment {
  id: string;
  amount: number;
  payment_date: string;
  payment_method: string | null;
}

interface InvoiceNote {
  id: string;
  text: string;
  created_at: string;
}

interface Invoice {
  id: string;
  invoice_number: string;
  case_id: string;
  caseFile: string;
  clientName: string;
  amount: number;
  status: string;
  due_date: string | null;
  paid_date: string | null;
  paidTotal: number;
}

interface CaseOption {
  id: string;
  file_number: string;
  subject: string;
}

const statusColors: Record<string, string> = {
  draft: "bg-gray-100 text-gray-700",
  sent: "bg-blue-100 text-blue-700",
  paid: "bg-green-100 text-green-700",
  overdue: "bg-red-100 text-red-700",
};

export default function FinancialsPage() {
  const t = useTranslations("financials");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("financials.statuses");
  const statusLabel = (s: string) => (tStatus.has(s) ? tStatus(s) : s.charAt(0).toUpperCase() + s.slice(1));
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  const supabase = createClient();

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [cases, setCases] = useState<CaseOption[]>([]);
  const [clientByCase, setClientByCase] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [editInvoice, setEditInvoice] = useState<Invoice | null>(null);
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [deleteInvoice, setDeleteInvoice] = useState<Invoice | null>(null);

  const [viewPayments, setViewPayments] = useState<Payment[]>([]);
  const [viewNotes, setViewNotes] = useState<InvoiceNote[]>([]);
  const [noteText, setNoteText] = useState("");

  const [paymentInvoiceId, setPaymentInvoiceId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");

  const [newInvoice, setNewInvoice] = useState({ invoice_number: "", case_id: "", amount: "", due_date: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [{ data: invData, error: iErr }, { data: payData, error: pErr }, { data: partyData, error: ptErr }, { data: caseData, error: cErr }, clientList] =
        await Promise.all([
          supabase
            .from("invoices")
            .select("id, invoice_number, case_id, amount, status, due_date, paid_date, cases:case_id(file_number)")
            .order("created_at", { ascending: false }),
          supabase.from("payments").select("invoice_id, amount"),
          supabase.from("case_parties").select("case_id, party_id").eq("party_type", "client"),
          supabase.from("cases").select("id, file_number, subject").order("file_number", { ascending: false }),
          getClients(supabase),
        ]);
      if (iErr) throw iErr;
      if (pErr) throw pErr;
      if (ptErr) throw ptErr;
      if (cErr) throw cErr;

      const clientById = new Map(clientList.map((c: ClientOption) => [c.id, c]));
      const caseToClient = new Map<string, string>();
      (partyData ?? []).forEach((p) => {
        if (!caseToClient.has(p.case_id)) {
          const cl = clientById.get(p.party_id);
          if (cl) caseToClient.set(p.case_id, localizedName(cl, locale));
        }
      });

      const paidByInvoice = new Map<string, number>();
      (payData ?? []).forEach((p) => {
        paidByInvoice.set(p.invoice_id, (paidByInvoice.get(p.invoice_id) ?? 0) + Number(p.amount));
      });

      setClientByCase(caseToClient);
      setCases(caseData ?? []);
      setInvoices(
        (invData ?? []).map((inv) => {
          const c = Array.isArray(inv.cases) ? inv.cases[0] : inv.cases;
          return {
            id: inv.id,
            invoice_number: inv.invoice_number,
            case_id: inv.case_id,
            caseFile: c?.file_number ?? "",
            clientName: caseToClient.get(inv.case_id) ?? "",
            amount: Number(inv.amount),
            status: inv.status,
            due_date: inv.due_date,
            paid_date: inv.paid_date,
            paidTotal: paidByInvoice.get(inv.id) ?? 0,
          };
        })
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, [supabase, locale]);

  useEffect(() => {
    load();
  }, [load]);

  // Load payments + notes for the viewed invoice.
  useEffect(() => {
    if (!viewInvoice) {
      setViewPayments([]);
      setViewNotes([]);
      return;
    }
    let active = true;
    supabase
      .from("payments")
      .select("id, amount, payment_date, payment_method")
      .eq("invoice_id", viewInvoice.id)
      .order("payment_date", { ascending: true })
      .then(({ data }) => { if (active) setViewPayments((data ?? []).map((p) => ({ ...p, amount: Number(p.amount) }))); });
    supabase
      .from("case_notes")
      .select("id, text, created_at")
      .eq("invoice_id", viewInvoice.id)
      .order("created_at", { ascending: true })
      .then(({ data }) => { if (active) setViewNotes(data ?? []); });
    return () => { active = false; };
  }, [viewInvoice, supabase]);

  const totalBilled = invoices.reduce((sum, inv) => sum + inv.amount, 0);
  const totalCollected = invoices.reduce((sum, inv) => sum + inv.paidTotal, 0);
  const outstanding = totalBilled - totalCollected;

  const handleAddInvoice = async () => {
    if (!newInvoice.case_id) {
      setError("Select a case for the invoice.");
      return;
    }
    setSaving(true);
    const year = new Date().getFullYear();
    const prefix = `INV-${year}-`;
    const maxSeq = invoices.reduce((max, inv) => {
      if (!inv.invoice_number.startsWith(prefix)) return max;
      const seq = parseInt(inv.invoice_number.slice(prefix.length), 10);
      return Number.isNaN(seq) ? max : Math.max(max, seq);
    }, 0);
    const { error: insErr } = await supabase.from("invoices").insert({
      invoice_number: newInvoice.invoice_number || `${prefix}${String(maxSeq + 1).padStart(3, "0")}`,
      case_id: newInvoice.case_id,
      amount: parseFloat(newInvoice.amount) || 0,
      status: "draft",
      due_date: newInvoice.due_date || null,
    });
    setSaving(false);
    if (insErr) {
      const isDuplicate = insErr.code === "23505" || insErr.message.toLowerCase().includes("duplicate");
      setError(isDuplicate ? t("duplicateInvoiceNumber") : insErr.message);
      return;
    }
    setNewInvoice({ invoice_number: "", case_id: "", amount: "", due_date: "" });
    setDialogOpen(false);
    await load();
  };

  const handleRecordPayment = async () => {
    const inv = invoices.find((i) => i.id === paymentInvoiceId);
    if (!inv) return;
    if (!paymentDate) {
      setError(t("paymentDateRequired"));
      return;
    }
    const amt = parseFloat(paymentAmount) || 0;
    setSaving(true);
    const { error: payErr } = await supabase.from("payments").insert({
      invoice_id: paymentInvoiceId,
      amount: amt,
      payment_method: paymentMethod,
      payment_date: paymentDate,
    });
    if (payErr) {
      setError(payErr.message);
      setSaving(false);
      return;
    }
    const newPaidTotal = inv.paidTotal + amt;
    if (newPaidTotal >= inv.amount) {
      await supabase.from("invoices").update({ status: "paid", paid_date: paymentDate }).eq("id", inv.id);
    }
    setSaving(false);
    setPaymentInvoiceId("");
    setPaymentAmount("");
    setPaymentMethod("Bank Transfer");
    setPaymentDialogOpen(false);
    await load();
  };

  const handleEditSave = async () => {
    if (!editInvoice) return;
    setSaving(true);
    const { error: upErr } = await supabase
      .from("invoices")
      .update({
        invoice_number: editInvoice.invoice_number,
        case_id: editInvoice.case_id,
        amount: editInvoice.amount,
        status: editInvoice.status,
        due_date: editInvoice.due_date || null,
        paid_date: editInvoice.status === "paid"
          ? (editInvoice.paid_date || new Date().toISOString().slice(0, 10))
          : null,
      })
      .eq("id", editInvoice.id);
    setSaving(false);
    if (upErr) {
      setError(upErr.message);
      return;
    }
    setEditInvoice(null);
    await load();
  };

  const handleDelete = async (id: string) => {
    const { error: delErr } = await supabase.from("invoices").delete().eq("id", id);
    if (delErr) setError(delErr.message);
    else setInvoices((prev) => prev.filter((i) => i.id !== id));
    setDeleteInvoice(null);
  };

  const handleAddNote = async (invoiceId: string) => {
    if (!noteText.trim()) return;
    setSaving(true);
    const { data, error: nErr } = await supabase
      .from("case_notes")
      .insert({ invoice_id: invoiceId, text: noteText.trim() })
      .select("id, text, created_at")
      .single();
    setSaving(false);
    if (nErr) {
      setError(nErr.message);
      return;
    }
    if (data) setViewNotes((prev) => [...prev, data]);
    setNoteText("");
  };

  // Base UI <SelectValue> needs an items map (value -> label) to show labels for id values.
  const caseItems = Object.fromEntries(cases.map((c) => [c.id, `${c.file_number} - ${c.subject}`]));
  const invoiceItems = Object.fromEntries(
    invoices.filter((i) => i.status !== "paid").map((i) => [i.id, `${i.invoice_number} - AED ${i.amount.toLocaleString()}`])
  );
  const invoiceStatusItems = Object.fromEntries(["draft", "pending", "sent", "paid", "overdue"].map((s) => [s, statusLabel(s)]));
  // Payment-method values stay English (stored in DB); only the displayed label is localized.
  const paymentMethodItems: Record<string, string> = {
    "Bank Transfer": t("bankTransfer"),
    Cheque: t("cheque"),
    Cash: t("cash"),
    "Credit Card": t("creditCard"),
  };

  const columns = [
    { key: "invoice_number", header: t("invoiceNumber") },
    { key: "caseFile", header: t("caseNumber") },
    { key: "clientName", header: t("client"), render: (item: Invoice) => item.clientName || "—" },
    { key: "amount", header: t("amount"), render: (item: Invoice) => `AED ${item.amount.toLocaleString()}` },
    { key: "status", header: tCommon("status"), render: (item: Invoice) => (
      <Badge className={statusColors[item.status] || "bg-gray-100 text-gray-700"}>{statusLabel(item.status)}</Badge>
    )},
    { key: "due_date", header: t("dueDate"), render: (item: Invoice) => item.due_date || "—" },
    { key: "paid_date", header: t("paidDate"), render: (item: Invoice) => item.paid_date || "—" },
    { key: "actions", header: tCommon("actions"), render: (item: Invoice) => (
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={() => setViewInvoice(item)}><Eye className="w-4 h-4" /></Button>
        {item.status !== "paid" && (
          <Button variant="ghost" size="icon" onClick={() => { setPaymentInvoiceId(item.id); setPaymentAmount(String(item.amount - item.paidTotal)); setPaymentDialogOpen(true); }}>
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
          <Button variant="outline" size="sm" disabled={invoices.length === 0} onClick={() => exportToCSV(invoices.map(({ paidTotal, ...rest }) => rest), "invoices")}>
            <Download className="w-4 h-4 me-2" /> {tCommon("exportCsv")}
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
                  <Label>{t("case")}</Label>
                  <Select items={caseItems} value={newInvoice.case_id} onValueChange={(v) => setNewInvoice({ ...newInvoice, case_id: v ?? "" })}>
                    <SelectTrigger><SelectValue placeholder={t("selectCase")} /></SelectTrigger>
                    <SelectContent>
                      {cases.map((c) => <SelectItem key={c.id} value={c.id}>{c.file_number} - {c.subject}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {newInvoice.case_id && (
                  <p className="text-xs text-gray-500">{t("client")}: {clientByCase.get(newInvoice.case_id) || "—"}</p>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2"><Label>{t("amount")} (AED)</Label><Input type="number" value={newInvoice.amount} onChange={(e) => setNewInvoice({ ...newInvoice, amount: e.target.value })} /></div>
                  <div className="space-y-2"><Label>{t("dueDate")}</Label><Input type="date" value={newInvoice.due_date} onChange={(e) => setNewInvoice({ ...newInvoice, due_date: e.target.value })} /></div>
                </div>
                <Button className="w-full bg-[#000000] hover:bg-[#111111]" disabled={saving} onClick={handleAddInvoice}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : tCommon("save")}
                </Button>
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
        <Card><CardContent className="p-5"><div className="flex items-center justify-between">
          <div><p className="text-sm text-gray-500">{t("totalBilled")}</p><p className="text-2xl font-bold">AED {totalBilled.toLocaleString()}</p></div>
          <DollarSign className="w-8 h-8 text-[#333333]" />
        </div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between">
          <div><p className="text-sm text-gray-500">{t("totalCollected")}</p><p className="text-2xl font-bold text-green-600">AED {totalCollected.toLocaleString()}</p></div>
          <TrendingUp className="w-8 h-8 text-green-500" />
        </div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between">
          <div><p className="text-sm text-gray-500">{t("outstanding")}</p><p className="text-2xl font-bold text-red-600">AED {outstanding.toLocaleString()}</p></div>
          <TrendingDown className="w-8 h-8 text-red-500" />
        </div></CardContent></Card>
      </div>

      <Card><CardContent className="p-6">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-gray-400"><Loader2 className="w-5 h-5 animate-spin me-2" /> {tCommon("loading")}</div>
        ) : error ? (
          <div className="text-center py-16"><p className="text-red-600 text-sm mb-3">{error}</p><Button variant="outline" size="sm" onClick={load}>{tCommon("retry")}</Button></div>
        ) : invoices.length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">{t("noInvoices")}</div>
        ) : (
          <DataTable columns={columns} data={invoices} />
        )}
      </CardContent></Card>

      {/* View Invoice Dialog */}
      <Dialog open={!!viewInvoice} onOpenChange={(open) => { if (!open) { setViewInvoice(null); setNoteText(""); } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{t("invoiceDetails")}</DialogTitle></DialogHeader>
          {viewInvoice && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">{t("invoiceNumber")}</p><p className="font-medium">{viewInvoice.invoice_number}</p></div>
                <div><p className="text-xs text-gray-500">{tCommon("status")}</p><Badge className={statusColors[viewInvoice.status] || "bg-gray-100 text-gray-700"}>{statusLabel(viewInvoice.status)}</Badge></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-500">{t("case")}</p><p className="font-medium">{viewInvoice.caseFile}</p></div>
                <div><p className="text-xs text-gray-500">{t("client")}</p><p className="font-medium">{viewInvoice.clientName || "—"}</p></div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div><p className="text-xs text-gray-500">{t("amount")}</p><p className="font-medium">AED {viewInvoice.amount.toLocaleString()}</p></div>
                <div><p className="text-xs text-gray-500">{t("dueDate")}</p><p className="font-medium">{viewInvoice.due_date || "—"}</p></div>
                <div><p className="text-xs text-gray-500">{t("paidDate")}</p><p className="font-medium">{viewInvoice.paid_date || "—"}</p></div>
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-2">{t("paymentHistory")}</p>
                {viewPayments.length === 0 && <p className="text-xs text-gray-400">{t("noPayments")}</p>}
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {viewPayments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between bg-green-50 rounded-md p-2 text-sm">
                      <span className="font-medium">AED {p.amount.toLocaleString()}</span>
                      <span className="text-gray-500">{p.payment_method ? (paymentMethodItems[p.payment_method] ?? p.payment_method) : "—"}</span>
                      <span className="text-gray-400 text-xs">{p.payment_date}</span>
                    </div>
                  ))}
                </div>
                {viewPayments.length > 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    {t("totalPaid")}: AED {viewPayments.reduce((s, p) => s + p.amount, 0).toLocaleString()} / AED {viewInvoice.amount.toLocaleString()}
                  </p>
                )}
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-3 flex items-center gap-1"><StickyNote className="w-4 h-4" /> {t("notes")}</p>
                <div className="space-y-2 mb-3 max-h-40 overflow-y-auto">
                  {viewNotes.length === 0 && <p className="text-xs text-gray-400">{t("noNotes")}</p>}
                  {viewNotes.map((note) => (
                    <div key={note.id} className="bg-gray-50 rounded-md p-2">
                      <p className="text-sm">{note.text}</p>
                      <p className="text-xs text-gray-400 mt-1">{new Date(note.created_at).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Textarea placeholder={t("addNotePlaceholder")} value={noteText} onChange={(e) => setNoteText(e.target.value)} className="min-h-[60px]" />
                  <Button className="bg-[#000000] hover:bg-[#111111] self-end" disabled={saving} onClick={() => handleAddNote(viewInvoice.id)}>{t("addNote")}</Button>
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
              <Label>{t("invoice")}</Label>
              <Select items={invoiceItems} value={paymentInvoiceId} onValueChange={(v) => { setPaymentInvoiceId(v ?? ""); const inv = invoices.find(i => i.id === v); if (inv) setPaymentAmount(String(inv.amount - inv.paidTotal)); }}>
                <SelectTrigger><SelectValue placeholder={t("selectInvoice")} /></SelectTrigger>
                <SelectContent>
                  {invoices.filter((i) => i.status !== "paid").map((inv) => (
                    <SelectItem key={inv.id} value={inv.id}>{inv.invoice_number} - AED {inv.amount.toLocaleString()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>{t("amount")} (AED)</Label><Input type="number" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} /></div>
            <div className="space-y-2">
              <Label>{t("paymentMethod")}</Label>
              <Select items={paymentMethodItems} value={paymentMethod} onValueChange={(v) => setPaymentMethod(v ?? "Bank Transfer")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Bank Transfer">{t("bankTransfer")}</SelectItem>
                  <SelectItem value="Cheque">{t("cheque")}</SelectItem>
                  <SelectItem value="Cash">{t("cash")}</SelectItem>
                  <SelectItem value="Credit Card">{t("creditCard")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>{t("paymentDate")}</Label><Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} /></div>
            <Button className="w-full bg-green-600 hover:bg-green-700" onClick={handleRecordPayment} disabled={!paymentInvoiceId || saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : t("recordPayment")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Invoice Dialog */}
      <Dialog open={!!editInvoice} onOpenChange={(open) => !open && setEditInvoice(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("editInvoice")}</DialogTitle></DialogHeader>
          {editInvoice && (
            <div className="space-y-4">
              <div className="space-y-2"><Label>{t("invoiceNumber")}</Label><Input value={editInvoice.invoice_number} onChange={(e) => setEditInvoice({ ...editInvoice, invoice_number: e.target.value })} /></div>
              <div className="space-y-2">
                <Label>{t("case")}</Label>
                <Select items={caseItems} value={editInvoice.case_id} onValueChange={(v) => setEditInvoice({ ...editInvoice, case_id: v ?? "" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {cases.map((c) => <SelectItem key={c.id} value={c.id}>{c.file_number} - {c.subject}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>{t("amount")} (AED)</Label><Input type="number" value={editInvoice.amount} onChange={(e) => setEditInvoice({ ...editInvoice, amount: parseFloat(e.target.value) || 0 })} /></div>
                <div className="space-y-2">
                  <Label>{tCommon("status")}</Label>
                  <Select items={invoiceStatusItems} value={editInvoice.status} onValueChange={(v) => setEditInvoice({ ...editInvoice, status: v ?? "" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">{tStatus("draft")}</SelectItem>
                      <SelectItem value="pending">{statusLabel("pending")}</SelectItem>
                      <SelectItem value="sent">{tStatus("sent")}</SelectItem>
                      <SelectItem value="paid">{tStatus("paid")}</SelectItem>
                      <SelectItem value="overdue">{tStatus("overdue")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2"><Label>{t("dueDate")}</Label><Input type="date" value={editInvoice.due_date ?? ""} onChange={(e) => setEditInvoice({ ...editInvoice, due_date: e.target.value })} /></div>
              <div className="flex gap-3">
                <Button className="flex-1 bg-[#000000] hover:bg-[#111111]" disabled={saving} onClick={handleEditSave}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : tCommon("save")}
                </Button>
                <Button variant="outline" onClick={() => setEditInvoice(null)}>{tCommon("cancel")}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteInvoice} onOpenChange={(open) => !open && setDeleteInvoice(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{t("deleteInvoice")}</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">{t("deleteConfirm", { name: deleteInvoice?.invoice_number ?? "" })}</p>
          <div className="flex gap-3 mt-4">
            <Button variant="destructive" className="flex-1" onClick={() => deleteInvoice && handleDelete(deleteInvoice.id)}>{tCommon("delete")}</Button>
            <Button variant="outline" className="flex-1" onClick={() => setDeleteInvoice(null)}>{tCommon("cancel")}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
