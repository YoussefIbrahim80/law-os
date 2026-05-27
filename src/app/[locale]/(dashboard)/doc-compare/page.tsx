"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import {
  FileText,
  GitCompare,
  Download,
  CheckCircle,
  Plus,
  Minus,
  PenLine,
  History,
  ArrowRight,
} from "lucide-react";

interface DiffLine {
  id: number;
  type: "addition" | "deletion" | "modification" | "unchanged";
  textA: string;
  textB: string;
  accepted: boolean;
}

const documents = [
  { id: "doc-1", name: "عقد بيع عقار — نسخة أصلية", nameEn: "Real Estate Sale Agreement — Original", version: "v1.0" },
  { id: "doc-2", name: "عقد بيع عقار — نسخة معدلة", nameEn: "Real Estate Sale Agreement — Revised", version: "v2.1" },
  { id: "doc-3", name: "اتفاقية عدم إفشاء", nameEn: "Non-Disclosure Agreement — Draft", version: "v1.0" },
  { id: "doc-4", name: "اتفاقية عدم إفشاء — نهائي", nameEn: "Non-Disclosure Agreement — Final", version: "v2.0" },
  { id: "doc-5", name: "عقد توظيف — مسودة", nameEn: "Employment Contract — Draft", version: "v1.0" },
  { id: "doc-6", name: "عقد توظيف — نسخة موقعة", nameEn: "Employment Contract — Signed", version: "v3.0" },
  { id: "doc-7", name: "اتفاقية شراكة — أولية", nameEn: "Partnership Agreement — Initial", version: "v1.0" },
  { id: "doc-8", name: "اتفاقية شراكة — نهائية", nameEn: "Partnership Agreement — Final", version: "v2.5" },
];

const diffParagraphs: DiffLine[] = [
  { id: 1, type: "unchanged", textA: "This Agreement (\"Agreement\") is entered into as of the date of last signature below (the \"Effective Date\") by and between the following parties.", textB: "This Agreement (\"Agreement\") is entered into as of the date of last signature below (the \"Effective Date\") by and between the following parties.", accepted: false },
  { id: 2, type: "modification", textA: "PARTY A: Al Mazroui Holdings LLC, a company organized under the laws of the United Arab Emirates, with registration number 12345.", textB: "PARTY A: Al Mazroui Holdings LLC, a company organized under the laws of the United Arab Emirates, with commercial license number DED-54321.", accepted: false },
  { id: 3, type: "unchanged", textA: "PARTY B: Gulf Properties Investment Group, a company organized under the laws of Dubai, with its principal office at Business Bay.", textB: "PARTY B: Gulf Properties Investment Group, a company organized under the laws of Dubai, with its principal office at Business Bay.", accepted: false },
  { id: 4, type: "addition", textA: "", textB: "PARTY C: Emirates Trust Escrow Services LLC shall act as the neutral escrow agent for all transactions contemplated under this Agreement.", accepted: false },
  { id: 5, type: "modification", textA: "The total consideration for this transaction shall be AED 5,000,000 (Five Million Dirhams) payable in three installments.", textB: "The total consideration for this transaction shall be AED 7,500,000 (Seven Million Five Hundred Thousand Dirhams) payable in four equal installments.", accepted: false },
  { id: 6, type: "unchanged", textA: "All payments shall be made via bank transfer to the designated account specified in Schedule A hereto.", textB: "All payments shall be made via bank transfer to the designated account specified in Schedule A hereto.", accepted: false },
  { id: 7, type: "deletion", textA: "In the event of default by either party, a penalty of 5% of the total consideration shall be imposed per month of delay.", textB: "", accepted: false },
  { id: 8, type: "modification", textA: "The parties agree to resolve any dispute arising from this Agreement through arbitration at the Dubai International Arbitration Centre (DIAC).", textB: "The parties agree to resolve any dispute arising from this Agreement through arbitration at the DIFC-LCIA Arbitration Centre in accordance with its rules.", accepted: false },
  { id: 9, type: "unchanged", textA: "This Agreement shall be governed by and construed in accordance with the federal laws of the United Arab Emirates.", textB: "This Agreement shall be governed by and construed in accordance with the federal laws of the United Arab Emirates.", accepted: false },
  { id: 10, type: "addition", textA: "", textB: "Each party shall bear its own costs and expenses incurred in connection with the negotiation and execution of this Agreement.", accepted: false },
  { id: 11, type: "modification", textA: "Confidentiality obligations under this Agreement shall survive for a period of two (2) years from the date of termination.", textB: "Confidentiality obligations under this Agreement shall survive for a period of five (5) years from the date of termination or expiry.", accepted: false },
  { id: 12, type: "unchanged", textA: "Neither party may assign its rights or obligations under this Agreement without the prior written consent of the other party.", textB: "Neither party may assign its rights or obligations under this Agreement without the prior written consent of the other party.", accepted: false },
  { id: 13, type: "deletion", textA: "This Agreement may be amended only by a written instrument signed by both parties and notarized by a UAE notary public.", textB: "", accepted: false },
  { id: 14, type: "addition", textA: "", textB: "Any amendments to this Agreement must be executed in writing and signed by all parties, with copies filed with the relevant Dubai Land Department.", accepted: false },
  { id: 15, type: "modification", textA: "This Agreement constitutes the entire understanding between the parties and supersedes all prior negotiations and agreements.", textB: "This Agreement, together with all Schedules attached hereto, constitutes the entire understanding between the parties and supersedes all prior negotiations, representations, and agreements.", accepted: false },
];

const comparisonHistory = [
  { date: "2026-05-18", docA: "عقد بيع عقار — نسخة أصلية", docB: "عقد بيع عقار — نسخة معدلة", changes: 12 },
  { date: "2026-05-15", docA: "اتفاقية عدم إفشاء", docB: "اتفاقية عدم إفشاء — نهائي", changes: 8 },
  { date: "2026-05-10", docA: "عقد توظيف — مسودة", docB: "عقد توظيف — نسخة موقعة", changes: 15 },
  { date: "2026-05-05", docA: "اتفاقية شراكة — أولية", docB: "اتفاقية شراكة — نهائية", changes: 10 },
  { date: "2026-04-28", docA: "عقد بيع عقار — نسخة أصلية", docB: "عقد بيع عقار — نسخة معدلة", changes: 9 },
];

export default function DocComparePage() {
  const [docA, setDocA] = useState("");
  const [docB, setDocB] = useState("");
  const [compared, setCompared] = useState(false);
  const [lines, setLines] = useState<DiffLine[]>(diffParagraphs);
  const [exported, setExported] = useState(false);

  const additions = lines.filter((l) => l.type === "addition").length;
  const deletions = lines.filter((l) => l.type === "deletion").length;
  const modifications = lines.filter((l) => l.type === "modification").length;

  const handleCompare = () => {
    if (docA && docB) {
      setCompared(true);
      setLines(diffParagraphs.map((l) => ({ ...l, accepted: false })));
    }
  };

  const toggleAccept = (id: number) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, accepted: !l.accepted } : l))
    );
  };

  const handleExport = () => {
    setExported(true);
    setTimeout(() => setExported(false), 2000);
  };

  const getLineBg = (type: DiffLine["type"]) => {
    switch (type) {
      case "addition": return "bg-emerald-50 border-l-2 border-l-emerald-500";
      case "deletion": return "bg-red-50 border-l-2 border-l-red-500";
      case "modification": return "bg-amber-50 border-l-2 border-l-amber-500";
      default: return "";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-md flex items-center justify-center">
            <GitCompare className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Document Comparison</h1>
            <p className="text-sm text-gray-500">Side-by-side comparison of document versions</p>
          </div>
        </div>
        {compared && (
          <Button onClick={handleExport} className="gap-2 bg-black hover:bg-gray-800 text-white">
            <Download className="w-4 h-4" />
            {exported ? "Exported!" : "Export Report"}
          </Button>
        )}
      </div>

      {/* Document Selection */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Select Documents</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-4">
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-medium text-gray-600">Document A</label>
              <Select value={docA} onValueChange={(v) => setDocA(v ?? "")}>
                <SelectTrigger>
                  <FileText className="w-4 h-4 text-gray-400" />
                  <SelectValue placeholder="Select document..." />
                </SelectTrigger>
                <SelectContent>
                  {documents.map((doc) => (
                    <SelectItem key={doc.id} value={doc.id}>
                      {doc.nameEn} ({doc.version})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ArrowRight className="w-5 h-5 text-gray-300 mb-2.5" />
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-medium text-gray-600">Document B</label>
              <Select value={docB} onValueChange={(v) => setDocB(v ?? "")}>
                <SelectTrigger>
                  <FileText className="w-4 h-4 text-gray-400" />
                  <SelectValue placeholder="Select document..." />
                </SelectTrigger>
                <SelectContent>
                  {documents.map((doc) => (
                    <SelectItem key={doc.id} value={doc.id}>
                      {doc.nameEn} ({doc.version})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleCompare}
              disabled={!docA || !docB || docA === docB}
              className="bg-black hover:bg-gray-800 text-white"
            >
              <GitCompare className="w-4 h-4 mr-2" />
              Compare
            </Button>
          </div>
        </CardContent>
      </Card>

      {compared && (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-8 h-8 bg-emerald-100 rounded-md flex items-center justify-center">
                  <Plus className="w-4 h-4 text-emerald-600" />
                </div>
                <div>
                  <p className="text-lg font-bold tabular-nums">{additions}</p>
                  <p className="text-xs text-gray-500">Additions</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-8 h-8 bg-red-100 rounded-md flex items-center justify-center">
                  <Minus className="w-4 h-4 text-red-600" />
                </div>
                <div>
                  <p className="text-lg font-bold tabular-nums">{deletions}</p>
                  <p className="text-xs text-gray-500">Deletions</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-8 h-8 bg-amber-100 rounded-md flex items-center justify-center">
                  <PenLine className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                  <p className="text-lg font-bold tabular-nums">{modifications}</p>
                  <p className="text-xs text-gray-500">Modifications</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Side-by-side Diff */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Comparison Result</CardTitle>
                <div className="flex items-center gap-3 text-xs">
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Addition</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-500" /> Deletion</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Modification</span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-0 border rounded-md overflow-hidden">
                <div className="border-b bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-600 border-r">
                  Version A — {documents.find((d) => d.id === docA)?.nameEn ?? "Document A"}
                </div>
                <div className="border-b bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-600">
                  Version B — {documents.find((d) => d.id === docB)?.nameEn ?? "Document B"}
                </div>
                {lines.map((line) => (
                  <div key={line.id} className="contents">
                    <div className={`px-3 py-2 border-b border-r font-mono text-xs leading-relaxed ${
                      line.type === "deletion" ? "bg-red-50" :
                      line.type === "modification" ? "bg-amber-50" :
                      line.type === "addition" ? "bg-gray-50" : ""
                    }`}>
                      <div className="flex items-start gap-2">
                        <span className="text-gray-300 w-4 text-right tabular-nums shrink-0 select-none">{line.id}</span>
                        <span className={line.type === "deletion" ? "line-through text-red-700" : line.type === "addition" ? "text-gray-300 italic" : ""}>
                          {line.textA || "—"}
                        </span>
                      </div>
                    </div>
                    <div className={`px-3 py-2 border-b font-mono text-xs leading-relaxed ${
                      line.type === "addition" ? "bg-emerald-50" :
                      line.type === "modification" ? "bg-amber-50" :
                      line.type === "deletion" ? "bg-gray-50" : ""
                    }`}>
                      <div className="flex items-start gap-2">
                        <span className="text-gray-300 w-4 text-right tabular-nums shrink-0 select-none">{line.id}</span>
                        <span className={line.type === "addition" ? "text-emerald-700 font-medium" : line.type === "deletion" ? "text-gray-300 italic" : ""}>
                          {line.textB || "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Accept Changes */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-gray-500" />
                Accept Changes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {lines.filter((l) => l.type !== "unchanged").map((line) => (
                  <div
                    key={line.id}
                    className={`flex items-start gap-3 p-3 rounded-md border ${getLineBg(line.type)} ${line.accepted ? "opacity-60" : ""}`}
                  >
                    <Checkbox
                      checked={line.accepted}
                      onCheckedChange={() => toggleAccept(line.id)}
                      className="mt-0.5"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge className={
                          line.type === "addition" ? "bg-emerald-100 text-emerald-700" :
                          line.type === "deletion" ? "bg-red-100 text-red-700" :
                          "bg-amber-100 text-amber-700"
                        }>
                          {line.type === "addition" ? "Addition" : line.type === "deletion" ? "Deletion" : "Modification"}
                        </Badge>
                        <span className="text-xs text-gray-400">Paragraph {line.id}</span>
                      </div>
                      <p className="text-xs font-mono text-gray-600 truncate">
                        {line.type === "deletion" ? line.textA : line.textB}
                      </p>
                    </div>
                    {line.accepted && (
                      <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between">
                <p className="text-sm text-gray-500">
                  {lines.filter((l) => l.type !== "unchanged" && l.accepted).length} of{" "}
                  {lines.filter((l) => l.type !== "unchanged").length} changes accepted
                </p>
                <Button className="bg-black hover:bg-gray-800 text-white" size="sm">
                  Apply Accepted Changes
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Comparison History */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <History className="w-4 h-4 text-gray-500" />
            Comparison History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Document A</th>
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Document B</th>
                  <th className="text-center py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Changes</th>
                </tr>
              </thead>
              <tbody>
                {comparisonHistory.map((entry, i) => (
                  <tr key={i} className="border-b last:border-b-0 hover:bg-gray-50">
                    <td className="py-3 px-3 tabular-nums">{entry.date}</td>
                    <td className="py-3 px-3" dir="rtl">{entry.docA}</td>
                    <td className="py-3 px-3" dir="rtl">{entry.docB}</td>
                    <td className="py-3 px-3 text-center">
                      <Badge variant="outline">{entry.changes}</Badge>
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
