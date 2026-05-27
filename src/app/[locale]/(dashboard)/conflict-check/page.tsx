"use client";

import { useState } from "react";
import {
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  BarChart3,
  FileText,
  Plus,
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

interface ConflictMatch {
  partyName: string;
  relatedCase: string;
  reason: string;
  riskLevel: "High" | "Medium" | "Low";
}

interface ConflictCheck {
  id: string;
  date: string;
  partyName: string;
  partyType: "Individual" | "Company";
  relatedParties: string;
  caseType: string;
  requestingLawyer: string;
  result: "Clear" | "Flagged";
  resolved: boolean;
  resolvedAction?: "Approved" | "Rejected" | "Waiver";
  waiverReason?: string;
  matches: ConflictMatch[];
}

const riskColors: Record<string, string> = {
  High: "bg-red-100 text-red-800",
  Medium: "bg-amber-100 text-amber-800",
  Low: "bg-yellow-100 text-yellow-700",
};

const initialChecks: ConflictCheck[] = [
  { id: "1", date: "2026-05-21", partyName: "شركة الخليج للتطوير العقاري", partyType: "Company", relatedParties: "مجموعة الخليج القابضة", caseType: "Commercial", requestingLawyer: "أحمد المنصوري", result: "Flagged", resolved: true, resolvedAction: "Waiver", waiverReason: "Different subsidiary, no material conflict", matches: [{ partyName: "مجموعة الخليج القابضة", relatedCase: "2025/044", reason: "Same company group — parent company was opposing party", riskLevel: "High" }] },
  { id: "2", date: "2026-05-20", partyName: "عبدالله سالم الكتبي", partyType: "Individual", relatedParties: "نورة الكتبي", caseType: "Family", requestingLawyer: "فاطمة الهاشمي", result: "Flagged", resolved: false, matches: [{ partyName: "نورة سلطان الكتبي", relatedCase: "2026/009", reason: "Same party — family member is existing client", riskLevel: "High" }] },
  { id: "3", date: "2026-05-19", partyName: "محمد علي الراشدي", partyType: "Individual", relatedParties: "", caseType: "Labor", requestingLawyer: "عمر السويدي", result: "Clear", resolved: true, resolvedAction: "Approved", matches: [] },
  { id: "4", date: "2026-05-18", partyName: "شركة البنيان للمقاولات", partyType: "Company", relatedParties: "البنيان الذهبي", caseType: "Construction", requestingLawyer: "أحمد المنصوري", result: "Flagged", resolved: true, resolvedAction: "Rejected", matches: [{ partyName: "شركة البنيان الذهبي", relatedCase: "2026/005", reason: "Opposing party in another active case", riskLevel: "High" }] },
  { id: "5", date: "2026-05-16", partyName: "فاطمة حسن البلوشي", partyType: "Individual", relatedParties: "", caseType: "Rental", requestingLawyer: "نورة الكعبي", result: "Clear", resolved: true, resolvedAction: "Approved", matches: [] },
  { id: "6", date: "2026-05-14", partyName: "مجموعة الظاهري التجارية", partyType: "Company", relatedParties: "سعيد الظاهري", caseType: "Commercial", requestingLawyer: "فاطمة الهاشمي", result: "Flagged", resolved: true, resolvedAction: "Waiver", waiverReason: "Client consented after disclosure", matches: [{ partyName: "سعيد محمد الظاهري", relatedCase: "2026/015", reason: "Same party — company owner is existing client", riskLevel: "Medium" }] },
  { id: "7", date: "2026-05-12", partyName: "خالد إبراهيم النعيمي", partyType: "Individual", relatedParties: "", caseType: "Criminal", requestingLawyer: "عمر السويدي", result: "Clear", resolved: true, resolvedAction: "Approved", matches: [] },
  { id: "8", date: "2026-05-10", partyName: "شركة الإمارات الصناعية", partyType: "Company", relatedParties: "Emirates Industrial Group", caseType: "Commercial", requestingLawyer: "أحمد المنصوري", result: "Flagged", resolved: true, resolvedAction: "Approved", matches: [{ partyName: "Emirates Steel Trading", relatedCase: "2025/088", reason: "Same company group — related entity", riskLevel: "Low" }] },
  { id: "9", date: "2026-05-08", partyName: "ليلى سعيد المهيري", partyType: "Individual", relatedParties: "", caseType: "Family", requestingLawyer: "نورة الكعبي", result: "Clear", resolved: true, resolvedAction: "Approved", matches: [] },
  { id: "10", date: "2026-05-05", partyName: "مؤسسة الوادي للتجارة", partyType: "Company", relatedParties: "", caseType: "Commercial", requestingLawyer: "فاطمة الهاشمي", result: "Clear", resolved: true, resolvedAction: "Approved", matches: [] },
  { id: "11", date: "2026-05-03", partyName: "راشد عبدالله المرر", partyType: "Individual", relatedParties: "شركة المرر للمقاولات", caseType: "Construction", requestingLawyer: "أحمد المنصوري", result: "Flagged", resolved: true, resolvedAction: "Rejected", matches: [{ partyName: "راشد عبدالله المرر", relatedCase: "2026/005", reason: "Same party — is opposing party in active case", riskLevel: "High" }] },
  { id: "12", date: "2026-04-28", partyName: "سلمان جمعة الحوسني", partyType: "Individual", relatedParties: "", caseType: "Civil", requestingLawyer: "عمر السويدي", result: "Flagged", resolved: true, resolvedAction: "Waiver", waiverReason: "Only a service provider, not party to dispute", matches: [{ partyName: "سلمان جمعة الحوسني", relatedCase: "2026/001", reason: "Same party — provides translation services for the firm", riskLevel: "Low" }] },
];

const caseTypes = ["Commercial", "Labor", "Family", "Criminal", "Construction", "Rental", "Civil", "Administrative"];
const lawyers = ["أحمد المنصوري", "فاطمة الهاشمي", "عمر السويدي", "نورة الكعبي"];

export default function ConflictCheckPage() {
  const [checks, setChecks] = useState<ConflictCheck[]>(initialChecks);
  const [waiverOpen, setWaiverOpen] = useState(false);
  const [waiverCheckId, setWaiverCheckId] = useState("");
  const [waiverReason, setWaiverReason] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanResults, setScanResults] = useState<ConflictMatch[]>([]);

  const [form, setForm] = useState({
    partyName: "",
    partyType: "" as "Individual" | "Company" | "",
    relatedParties: "",
    caseType: "",
    requestingLawyer: "",
  });

  const checksThisMonth = checks.filter((c) => c.date >= "2026-05-01").length;
  const flaggedRate = checks.length > 0 ? Math.round((checks.filter((c) => c.result === "Flagged").length / checks.length) * 100) : 0;
  const avgResolutionDays = 1.8;

  const handleRunCheck = () => {
    if (!form.partyName) return;
    setScanning(true);
    setShowResults(false);
    setScanResults([]);

    setTimeout(() => {
      const matches: ConflictMatch[] = [];
      const nameLC = form.partyName.toLowerCase();
      if (nameLC.includes("المرر") || nameLC.includes("murar")) {
        matches.push({ partyName: "راشد عبدالله المرر", relatedCase: "2026/005", reason: "Opposing party in active construction case", riskLevel: "High" });
      }
      if (nameLC.includes("الكتبي") || nameLC.includes("ketbi")) {
        matches.push({ partyName: "نورة سلطان الكتبي", relatedCase: "2026/009", reason: "Same family name as existing client", riskLevel: "Medium" });
      }
      if (form.relatedParties.includes("الظاهري") || form.relatedParties.includes("dhaheri")) {
        matches.push({ partyName: "سعيد محمد الظاهري", relatedCase: "2026/015", reason: "Related party is existing client", riskLevel: "Medium" });
      }

      const newCheck: ConflictCheck = {
        id: Date.now().toString(),
        date: new Date().toISOString().split("T")[0],
        partyName: form.partyName,
        partyType: (form.partyType || "Individual") as "Individual" | "Company",
        relatedParties: form.relatedParties,
        caseType: form.caseType || "Civil",
        requestingLawyer: form.requestingLawyer || "—",
        result: matches.length > 0 ? "Flagged" : "Clear",
        resolved: matches.length === 0,
        resolvedAction: matches.length === 0 ? "Approved" : undefined,
        matches,
      };

      setChecks((prev) => [newCheck, ...prev]);
      setScanResults(matches);
      setScanning(false);
      setShowResults(true);
    }, 1500);
  };

  const handleApprove = (id: string) => {
    setChecks((prev) => prev.map((c) => c.id === id ? { ...c, resolved: true, resolvedAction: "Approved" } : c));
  };

  const handleReject = (id: string) => {
    setChecks((prev) => prev.map((c) => c.id === id ? { ...c, resolved: true, resolvedAction: "Rejected" } : c));
  };

  const handleWaiver = () => {
    setChecks((prev) => prev.map((c) => c.id === waiverCheckId ? { ...c, resolved: true, resolvedAction: "Waiver", waiverReason } : c));
    setWaiverOpen(false);
    setWaiverReason("");
    setWaiverCheckId("");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Conflict Check</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><BarChart3 className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Checks This Month</p>
                <p className="text-2xl font-bold">{checksThisMonth}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><ShieldAlert className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Flagged Rate</p>
                <p className="text-2xl font-bold">{flaggedRate}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-black/5 rounded-md"><Clock className="w-5 h-5" /></div>
              <div>
                <p className="text-sm text-muted-foreground">Avg Resolution Time</p>
                <p className="text-2xl font-bold">{avgResolutionDays} days</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-sm">New Conflict Check</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Party Name</Label>
              <Input value={form.partyName} onChange={(e) => setForm({ ...form, partyName: e.target.value })} placeholder="اسم الطرف / Party name" />
            </div>
            <div className="space-y-2">
              <Label>Party Type</Label>
              <Select value={form.partyType} onValueChange={(v) => setForm({ ...form, partyType: (v ?? "") as "Individual" | "Company" | "" })}>
                <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Individual">Individual</SelectItem>
                  <SelectItem value="Company">Company</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Related Parties (comma-separated)</Label>
              <Input value={form.relatedParties} onChange={(e) => setForm({ ...form, relatedParties: e.target.value })} placeholder="أطراف ذات صلة" />
            </div>
            <div className="space-y-2">
              <Label>Case Type</Label>
              <Select value={form.caseType} onValueChange={(v) => setForm({ ...form, caseType: v ?? "" })}>
                <SelectTrigger><SelectValue placeholder="Select case type" /></SelectTrigger>
                <SelectContent>
                  {caseTypes.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Requesting Lawyer</Label>
              <Select value={form.requestingLawyer} onValueChange={(v) => setForm({ ...form, requestingLawyer: v ?? "" })}>
                <SelectTrigger><SelectValue placeholder="Select lawyer" /></SelectTrigger>
                <SelectContent>
                  {lawyers.map((l) => (<SelectItem key={l} value={l}>{l}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button className="bg-[#000000] hover:bg-[#111111] w-full" onClick={handleRunCheck} disabled={scanning || !form.partyName}>
                {scanning ? (
                  <><Clock className="w-4 h-4 me-2 animate-spin" /> Scanning Database...</>
                ) : (
                  <><Search className="w-4 h-4 me-2" /> Run Check</>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {showResults && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              {scanResults.length > 0 ? (
                <><ShieldAlert className="w-4 h-4 text-red-600" /> Potential Conflict Detected</>
              ) : (
                <><ShieldCheck className="w-4 h-4 text-green-600" /> No Direct Conflicts Found</>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {scanResults.length > 0 ? (
              <div className="space-y-3">
                {scanResults.map((m, i) => (
                  <div key={i} className="flex items-start justify-between p-3 rounded-md border">
                    <div className="space-y-1">
                      <p className="text-sm font-medium">{m.partyName}</p>
                      <p className="text-xs text-muted-foreground">Case: {m.relatedCase}</p>
                      <p className="text-xs text-muted-foreground">{m.reason}</p>
                    </div>
                    <Badge className={riskColors[m.riskLevel]}>{m.riskLevel} Risk</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-green-700">
                <CheckCircle className="w-4 h-4" />
                <span>No matches found in the client/case database. Safe to proceed.</span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-sm">Conflict Check History</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="p-3 font-medium">Date</th>
                  <th className="p-3 font-medium">Party Checked</th>
                  <th className="p-3 font-medium">Type</th>
                  <th className="p-3 font-medium">Case Type</th>
                  <th className="p-3 font-medium">Checked By</th>
                  <th className="p-3 font-medium">Result</th>
                  <th className="p-3 font-medium">Resolved</th>
                  <th className="p-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {checks.map((c) => (
                  <tr key={c.id} className="border-b hover:bg-muted/50 transition-colors">
                    <td className="p-3">{c.date}</td>
                    <td className="p-3 font-medium max-w-[180px] truncate">{c.partyName}</td>
                    <td className="p-3"><Badge variant="outline" className="text-xs">{c.partyType}</Badge></td>
                    <td className="p-3 text-xs text-muted-foreground">{c.caseType}</td>
                    <td className="p-3 text-xs">{c.requestingLawyer}</td>
                    <td className="p-3">
                      <Badge className={c.result === "Clear" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                        {c.result}
                      </Badge>
                    </td>
                    <td className="p-3">
                      {c.resolved ? (
                        <Badge variant="outline" className="text-xs border-green-300 text-green-700">
                          {c.resolvedAction}
                        </Badge>
                      ) : (
                        <Badge className="bg-amber-100 text-amber-800 text-xs">Pending</Badge>
                      )}
                    </td>
                    <td className="p-3">
                      {c.result === "Flagged" && !c.resolved && (
                        <div className="flex gap-1">
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-green-700" onClick={() => handleApprove(c.id)}>
                            <CheckCircle className="w-3 h-3 me-1" /> Approve
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-red-700" onClick={() => handleReject(c.id)}>
                            <XCircle className="w-3 h-3 me-1" /> Reject
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setWaiverCheckId(c.id); setWaiverOpen(true); }}>
                            <FileText className="w-3 h-3 me-1" /> Waiver
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={waiverOpen} onOpenChange={setWaiverOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Request Waiver</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Provide justification for proceeding despite the identified conflict.</p>
            <div className="space-y-2">
              <Label>Waiver Reason</Label>
              <Input value={waiverReason} onChange={(e) => setWaiverReason(e.target.value)} placeholder="Reason for waiver..." />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setWaiverOpen(false)}>Cancel</Button>
              <Button className="bg-[#000000] hover:bg-[#111111]" onClick={handleWaiver} disabled={!waiverReason}>Submit Waiver</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
