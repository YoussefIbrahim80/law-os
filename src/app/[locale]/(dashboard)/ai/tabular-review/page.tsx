"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  Sparkles,
  Plus,
  Download,
  Upload,
  X,
  ChevronRight,
  AlertTriangle,
  CheckCircle,
  FileText,
  Eye,
  Columns3,
  MessageSquare,
  Lightbulb,
  ArrowUpDown,
} from "lucide-react";

interface ContractRow {
  id: string;
  documentName: string;
  partyA: string;
  partyB: string;
  value: string;
  duration: string;
  terminationClause: string;
  liabilityCap: string;
  governingLaw: string;
  aiNote: string;
  discrepancies: string[];
}

interface Column {
  key: keyof ContractRow;
  label: string;
  width: string;
}

const defaultColumns: Column[] = [
  { key: "documentName", label: "Document Name", width: "180px" },
  { key: "partyA", label: "Party A", width: "150px" },
  { key: "partyB", label: "Party B", width: "150px" },
  { key: "value", label: "Value", width: "120px" },
  { key: "duration", label: "Duration", width: "110px" },
  { key: "terminationClause", label: "Termination Clause", width: "200px" },
  { key: "liabilityCap", label: "Liability Cap", width: "150px" },
  { key: "governingLaw", label: "Governing Law", width: "150px" },
];

const mockContracts: ContractRow[] = [
  {
    id: "1",
    documentName: "IT Services Agreement — Gulf Digital Solutions",
    partyA: "Gulf Digital Solutions LLC",
    partyB: "Emirates National Industries PJSC",
    value: "AED 4,800,000",
    duration: "3 years (auto-renew)",
    terminationClause: "90 days written notice for convenience; 30 days for material breach with cure period",
    liabilityCap: "12 months' fees (AED 1,600,000)",
    governingLaw: "UAE Federal Law — DIAC Arbitration (Dubai)",
    aiNote: "Standard terms. Auto-renewal clause lacks a cap on renewal periods. Recommend adding a maximum of 2 consecutive renewals.",
    discrepancies: [],
  },
  {
    id: "2",
    documentName: "Cloud Infrastructure Contract — Horizon Tech",
    partyA: "Horizon Tech FZ-LLC",
    partyB: "Abu Dhabi Investment Authority",
    value: "AED 7,200,000",
    duration: "5 years (fixed)",
    terminationClause: "60 days for convenience; immediate for material breach — NO cure period",
    liabilityCap: "Uncapped for data breaches; 6 months' fees otherwise",
    governingLaw: "ADGM Common Law — LCIA Arbitration (London)",
    aiNote: "DISCREPANCY: No cure period for material breach unlike other contracts. Data breach liability is uncapped which significantly differs from Contract 1 and Contract 3.",
    discrepancies: ["terminationClause", "liabilityCap"],
  },
  {
    id: "3",
    documentName: "Managed Services Agreement — Tatweer Systems",
    partyA: "Tatweer Systems LLC",
    partyB: "Dubai Holding Commercial Operations",
    value: "AED 3,600,000",
    duration: "2 years (auto-renew, max 2 renewals)",
    terminationClause: "90 days written notice for convenience; 30 days for material breach with 15-day cure period",
    liabilityCap: "24 months' fees (AED 3,600,000)",
    governingLaw: "UAE Federal Law — Dubai Courts",
    aiNote: "Liability cap is double the other contracts (24 months vs 12 months). Governing law specifies Dubai Courts litigation rather than arbitration — potential enforcement concern for cross-emirate disputes.",
    discrepancies: ["liabilityCap", "governingLaw"],
  },
  {
    id: "4",
    documentName: "Cybersecurity Retainer — Shield InfoSec",
    partyA: "Shield InfoSec DMCC",
    partyB: "Emirates NBD Bank PJSC",
    value: "AED 2,400,000",
    duration: "1 year (auto-renew)",
    terminationClause: "30 days written notice; immediate for regulatory non-compliance",
    liabilityCap: "12 months' fees — excludes willful misconduct and IP infringement",
    governingLaw: "DIFC Law No. 6 of 2004 — DIFC-LCIA Arbitration",
    aiNote: "DISCREPANCY: Significantly shorter termination notice (30 days vs 90 days in Contracts 1 & 3). Duration is only 1 year compared to 2-5 years in other contracts. DIFC governing law differs from other UAE Federal Law contracts.",
    discrepancies: ["terminationClause", "duration", "governingLaw"],
  },
];

const suggestedColumns = [
  "Confidentiality Period",
  "IP Ownership",
  "Data Protection Clause",
  "Force Majeure Scope",
  "Payment Terms",
  "Indemnification",
  "Insurance Requirements",
  "Audit Rights",
];

export default function TabularReviewPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [columns, setColumns] = useState<Column[]>(defaultColumns);
  const [expandedCell, setExpandedCell] = useState<{ row: string; col: string } | null>(null);
  const [showAddColumn, setShowAddColumn] = useState(false);
  const [showAiNotes, setShowAiNotes] = useState(true);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);

  const handleStart = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setStarted(true);
    }, 2000);
  };

  const getCellClass = (contract: ContractRow, colKey: string) => {
    if (contract.discrepancies.includes(colKey)) {
      return "bg-red-50 border-red-200";
    }
    return "bg-white";
  };

  const getCellTextClass = (contract: ContractRow, colKey: string) => {
    if (contract.discrepancies.includes(colKey)) {
      return "text-red-800";
    }
    return "text-gray-700";
  };

  const totalDiscrepancies = mockContracts.reduce((sum, c) => sum + c.discrepancies.length, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <Columns3 className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Tabular Review</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Compare multiple documents side-by-side in a structured table
            </p>
          </div>
        </div>
        {started && (
          <div className="flex items-center gap-2">
            <Button variant="outline" className="gap-2" onClick={() => setStarted(false)}>
              <Upload className="w-4 h-4" />
              New Review
            </Button>
            <Button className="gap-2 bg-black hover:bg-gray-800 text-white">
              <Download className="w-4 h-4" />
              Export to Excel
            </Button>
          </div>
        )}
      </div>

      {/* Empty State */}
      {!started && !loading && (
        <Card className="border-2 border-dashed border-gray-300 hover:border-black transition-colors">
          <CardContent className="p-0">
            <button
              onClick={handleStart}
              className="flex flex-col items-center justify-center py-20 px-6 w-full transition-colors hover:bg-gray-50"
            >
              <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center mb-4">
                <Columns3 className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-1">
                Start a New Tabular Review
              </h3>
              <p className="text-sm text-gray-500 mb-4 max-w-md text-center">
                Upload multiple contracts or documents to compare them side-by-side. AI will extract key terms and highlight discrepancies.
              </p>
              <Button className="bg-black hover:bg-gray-800 text-white gap-2">
                <Plus className="w-4 h-4" />
                New Review
              </Button>
            </button>
          </CardContent>
        </Card>
      )}

      {/* Loading State */}
      {loading && (
        <Card>
          <CardContent className="py-20 flex flex-col items-center justify-center">
            <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Analyzing Documents...</h3>
            <p className="text-sm text-gray-500 mb-6">Extracting and comparing terms across 4 contracts</p>
            <div className="mt-2 space-y-1 text-sm text-gray-500">
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> 4 documents uploaded
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-500" /> Key terms identified
              </p>
              <p className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500 animate-spin" /> Running cross-document comparison...
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Review Interface */}
      {started && (
        <>
          {/* Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">{mockContracts.length}</div>
                <div className="text-xs text-gray-500 mt-1">Documents</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">{columns.length}</div>
                <div className="text-xs text-gray-500 mt-1">Columns Extracted</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-red-600">{totalDiscrepancies}</div>
                <div className="text-xs text-gray-500 mt-1">Discrepancies Found</div>
              </CardContent>
            </Card>
            <Card className="border-black">
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">
                  {mockContracts.filter((c) => c.discrepancies.length === 0).length}/{mockContracts.length}
                </div>
                <div className="text-xs text-gray-500 mt-1">Contracts Aligned</div>
              </CardContent>
            </Card>
          </div>

          {/* Toolbar */}
          <Card>
            <CardContent className="p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs h-8"
                    onClick={() => setShowAddColumn(!showAddColumn)}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Column
                  </Button>
                  <Button
                    variant={showAiNotes ? "default" : "outline"}
                    size="sm"
                    className={`gap-1.5 text-xs h-8 ${showAiNotes ? "bg-black hover:bg-gray-800" : ""}`}
                    onClick={() => setShowAiNotes(!showAiNotes)}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    AI Notes
                  </Button>
                  <Separator orientation="vertical" className="h-6 mx-1" />
                  <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
                    <Sparkles className="w-3 h-3" />
                    AI-extracted comparison — click any cell to view full text
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-gray-500">
                    <div className="w-3 h-3 rounded bg-red-100 border border-red-300" />
                    Discrepancy
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-gray-500">
                    <div className="w-3 h-3 rounded bg-white border border-gray-300" />
                    Aligned
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Add Column Panel */}
          {showAddColumn && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-500" />
                    <h3 className="text-sm font-medium">AI-Suggested Columns</h3>
                  </div>
                  <button onClick={() => setShowAddColumn(false)} className="text-gray-400 hover:text-gray-600">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {suggestedColumns.map((col) => (
                    <button
                      key={col}
                      className="px-3 py-1.5 bg-gray-100 hover:bg-black hover:text-white text-gray-600 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5"
                    >
                      <Plus className="w-3 h-3" />
                      {col}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Comparison Table */}
          <Card>
            <CardContent className="p-0">
              <ScrollArea className="w-full">
                <div className="min-w-[1400px]">
                  {/* Table Header */}
                  <div className="flex border-b bg-gray-50 sticky top-0 z-10">
                    {columns.map((col) => (
                      <div
                        key={col.key}
                        className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider border-r last:border-r-0 flex items-center gap-1.5 shrink-0"
                        style={{ width: col.width, minWidth: col.width }}
                      >
                        <ArrowUpDown className="w-3 h-3 text-gray-300" />
                        {col.label}
                      </div>
                    ))}
                  </div>

                  {/* Table Rows */}
                  {mockContracts.map((contract) => (
                    <div key={contract.id}>
                      <div className="flex border-b hover:bg-gray-50/50 transition-colors">
                        {columns.map((col) => {
                          const cellValue = contract[col.key] as string;
                          const isExpanded = expandedCell?.row === contract.id && expandedCell?.col === col.key;
                          const hasDiscrepancy = contract.discrepancies.includes(col.key);

                          return (
                            <div
                              key={col.key}
                              className={`px-4 py-3 border-r last:border-r-0 cursor-pointer transition-colors shrink-0 ${getCellClass(contract, col.key)}`}
                              style={{ width: col.width, minWidth: col.width }}
                              onClick={() => setExpandedCell(isExpanded ? null : { row: contract.id, col: col.key })}
                            >
                              <div className="flex items-start gap-1">
                                {hasDiscrepancy && (
                                  <AlertTriangle className="w-3 h-3 text-red-500 shrink-0 mt-0.5" />
                                )}
                                <span className={`text-xs leading-relaxed ${getCellTextClass(contract, col.key)} ${
                                  col.key === "documentName" ? "font-medium" : ""
                                } ${isExpanded ? "" : "line-clamp-2"}`}>
                                  {cellValue}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* AI Note Row */}
                      {showAiNotes && (
                        <div className="flex border-b bg-gray-50/50">
                          <div className="w-full px-4 py-2.5 flex items-start gap-2">
                            <Sparkles className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
                            <span className={`text-[11px] leading-relaxed ${
                              contract.discrepancies.length > 0 ? "text-red-700" : "text-gray-500"
                            }`}>
                              {contract.aiNote}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Summary Cards */}
          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-8">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    AI Comparison Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="p-4 rounded-lg border bg-red-50 border-red-200">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-semibold text-red-800 mb-1">Critical Discrepancy: Liability Caps</h4>
                        <p className="text-xs text-red-700 leading-relaxed">
                          Contract 2 (Horizon Tech) has uncapped liability for data breaches, while Contract 3 (Tatweer) has a 24-month cap — double the standard 12-month cap in Contracts 1 and 4. Recommend standardizing to a 12-month cap with explicit carve-outs for data breaches and willful misconduct.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 rounded-lg border bg-amber-50 border-amber-200">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-semibold text-amber-800 mb-1">Inconsistent Governing Law</h4>
                        <p className="text-xs text-amber-700 leading-relaxed">
                          Four different dispute resolution frameworks across four contracts: DIAC Arbitration, LCIA Arbitration, Dubai Courts litigation, and DIFC-LCIA Arbitration. This creates enforcement complexity if disputes arise simultaneously. Consider standardizing to a single arbitration institution.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 rounded-lg border bg-amber-50 border-amber-200">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-semibold text-amber-800 mb-1">Termination Notice Variation</h4>
                        <p className="text-xs text-amber-700 leading-relaxed">
                          Notice periods range from 30 to 90 days across contracts. Contract 2 lacks a cure period for material breach, creating significant risk of abrupt termination. Recommend standardizing to 60-day notice with a 30-day cure period.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 rounded-lg border bg-emerald-50 border-emerald-200">
                    <div className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-semibold text-emerald-800 mb-1">Aligned: Contract Values & Structure</h4>
                        <p className="text-xs text-emerald-700 leading-relaxed">
                          All contracts follow a similar structure with identifiable party designations, clear term definitions, and payment schedules. Contract values are proportionate to scope and duration.
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="col-span-4 space-y-4">
              <Card className="border-black">
                <CardHeader>
                  <CardTitle className="text-base">Review Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {mockContracts.map((contract) => (
                    <div key={contract.id} className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-gray-400 shrink-0" />
                        <span className="text-xs font-medium text-gray-700 truncate">
                          {contract.documentName.split("—")[0].trim()}
                        </span>
                      </div>
                      {contract.discrepancies.length > 0 ? (
                        <Badge className="bg-red-100 text-red-700 text-[10px] shrink-0">
                          {contract.discrepancies.length} issues
                        </Badge>
                      ) : (
                        <Badge className="bg-emerald-100 text-emerald-700 text-[10px] shrink-0">
                          Aligned
                        </Badge>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Quick Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button variant="outline" className="w-full justify-start gap-2 text-xs h-9">
                    <Eye className="w-3.5 h-3.5" />
                    View All Discrepancies
                  </Button>
                  <Button variant="outline" className="w-full justify-start gap-2 text-xs h-9">
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate Alignment Report
                  </Button>
                  <Button variant="outline" className="w-full justify-start gap-2 text-xs h-9">
                    <FileText className="w-3.5 h-3.5" />
                    Export Summary as PDF
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
