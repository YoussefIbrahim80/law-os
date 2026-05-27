"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Calculator,
  DollarSign,
  Building2,
  Scale,
  CheckCircle,
  AlertCircle,
  Save,
  BookOpen,
  Receipt,
} from "lucide-react";

interface FeeResult {
  filingFee: number;
  filingFormula: string;
  executionFee: number;
  expertFee: number;
  totalCost: number;
  feeWaiverEligible: boolean;
  feeWaiverReason: string;
}

const feeSchedule = [
  {
    court: "Dubai Courts",
    civil: "7.5% of claim amount (min AED 500, max AED 40,000)",
    commercial: "7.5% of claim amount (min AED 500, max AED 40,000)",
    labor: "Free for employee-initiated claims",
    realEstate: "7.5% of claim amount (min AED 500, max AED 40,000)",
  },
  {
    court: "Abu Dhabi Courts",
    civil: "5% of claim amount (min AED 1,000, max AED 30,000)",
    commercial: "5% of claim amount (min AED 1,000, max AED 30,000)",
    labor: "Free for employee-initiated claims",
    realEstate: "5% of claim amount (min AED 1,000, max AED 30,000)",
  },
  {
    court: "DIFC Courts",
    civil: "Fixed AED 8,000 + 1% above AED 500,000",
    commercial: "Fixed AED 8,000 + 1% above AED 500,000",
    labor: "Fixed AED 2,000 for employment claims",
    realEstate: "Fixed AED 8,000 + 1% above AED 500,000",
  },
  {
    court: "Sharjah Courts",
    civil: "6% of claim amount (min AED 500, max AED 35,000)",
    commercial: "6% of claim amount (min AED 500, max AED 35,000)",
    labor: "Free for employee-initiated claims",
    realEstate: "6% of claim amount (min AED 500, max AED 35,000)",
  },
];

function calculateFees(
  claimAmount: number,
  court: string,
  caseType: string
): FeeResult {
  let filingFee = 0;
  let filingFormula = "";
  let executionFee = 0;
  let expertFee = 0;
  let feeWaiverEligible = false;
  let feeWaiverReason = "";

  if (caseType === "Labor") {
    filingFee = 0;
    filingFormula = "AED 0 — Free for employee-initiated claims under UAE Labour Law";
    feeWaiverEligible = true;
    feeWaiverReason =
      "Labour claims filed by employees are exempt from court fees under Federal Decree-Law No. 33 of 2021, Article 54.";

    if (court === "DIFC") {
      filingFee = 2000;
      filingFormula = "Fixed fee of AED 2,000 for DIFC employment claims";
      feeWaiverEligible = false;
      feeWaiverReason = "DIFC Courts apply their own fee schedule for employment matters.";
    }

    executionFee = 0;
    expertFee = 0;

    return {
      filingFee,
      filingFormula,
      executionFee,
      expertFee,
      totalCost: filingFee + executionFee + expertFee,
      feeWaiverEligible,
      feeWaiverReason,
    };
  }

  switch (court) {
    case "Dubai": {
      const raw = claimAmount * 0.075;
      filingFee = Math.max(500, Math.min(40000, raw));
      filingFormula = `7.5% × AED ${claimAmount.toLocaleString()} = AED ${raw.toLocaleString()} → clamped to AED ${filingFee.toLocaleString()} (min 500, max 40,000)`;
      executionFee = Math.round(filingFee * 0.5);
      expertFee = claimAmount > 1000000 ? 25000 : claimAmount > 500000 ? 15000 : 10000;
      break;
    }
    case "Abu Dhabi": {
      const raw = claimAmount * 0.05;
      filingFee = Math.max(1000, Math.min(30000, raw));
      filingFormula = `5% × AED ${claimAmount.toLocaleString()} = AED ${raw.toLocaleString()} → clamped to AED ${filingFee.toLocaleString()} (min 1,000, max 30,000)`;
      executionFee = Math.round(filingFee * 0.5);
      expertFee = claimAmount > 1000000 ? 20000 : claimAmount > 500000 ? 12000 : 8000;
      break;
    }
    case "DIFC": {
      const fixedBase = 8000;
      const excess = Math.max(0, claimAmount - 500000);
      const variableFee = Math.round(excess * 0.01);
      filingFee = fixedBase + variableFee;
      filingFormula = `Fixed AED 8,000 + 1% of amount above AED 500,000 (AED ${excess.toLocaleString()} × 1% = AED ${variableFee.toLocaleString()}) = AED ${filingFee.toLocaleString()}`;
      executionFee = Math.round(filingFee * 0.25);
      expertFee = claimAmount > 5000000 ? 50000 : claimAmount > 1000000 ? 30000 : 15000;
      break;
    }
    case "Sharjah": {
      const raw = claimAmount * 0.06;
      filingFee = Math.max(500, Math.min(35000, raw));
      filingFormula = `6% × AED ${claimAmount.toLocaleString()} = AED ${raw.toLocaleString()} → clamped to AED ${filingFee.toLocaleString()} (min 500, max 35,000)`;
      executionFee = Math.round(filingFee * 0.5);
      expertFee = claimAmount > 1000000 ? 20000 : claimAmount > 500000 ? 12000 : 8000;
      break;
    }
  }

  if (claimAmount <= 20000) {
    feeWaiverEligible = true;
    feeWaiverReason =
      "Claims under AED 20,000 may be eligible for fee waiver under the small claims procedure.";
  }

  return {
    filingFee,
    filingFormula,
    executionFee,
    expertFee,
    totalCost: filingFee + executionFee + expertFee,
    feeWaiverEligible,
    feeWaiverReason,
  };
}

export default function CourtFeesPage() {
  const [claimAmount, setClaimAmount] = useState("");
  const [court, setCourt] = useState("");
  const [caseType, setCaseType] = useState("");
  const [result, setResult] = useState<FeeResult | null>(null);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleCalculate = () => {
    const amount = parseFloat(claimAmount.replace(/,/g, ""));
    if (isNaN(amount) || !court || !caseType) return;
    setResult(calculateFees(amount, court, caseType));
    setSaved(false);
  };

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaveDialogOpen(false), 1200);
  };

  const courtLabel: Record<string, string> = {
    Dubai: "Dubai Courts",
    "Abu Dhabi": "Abu Dhabi Courts",
    DIFC: "DIFC Courts",
    Sharjah: "Sharjah Courts",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded flex items-center justify-center">
            <Calculator className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Court Fee Calculator</h1>
            <p className="text-sm text-gray-500">
              Calculate court filing fees for UAE courts with real fee schedules
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Receipt className="w-5 h-5 text-gray-500" />
                Fee Calculation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Claim Amount (AED)
                </label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    placeholder="e.g. 1,000,000"
                    value={claimAmount}
                    onChange={(e) => setClaimAmount(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">Court</label>
                  <Select value={court} onValueChange={(v) => setCourt(v ?? "dubai")}>
                    <SelectTrigger className="w-full h-10">
                      <SelectValue placeholder="Select court..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Dubai">Dubai Courts</SelectItem>
                      <SelectItem value="Abu Dhabi">Abu Dhabi Courts</SelectItem>
                      <SelectItem value="DIFC">DIFC Courts</SelectItem>
                      <SelectItem value="Sharjah">Sharjah Courts</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Case Type
                  </label>
                  <Select value={caseType} onValueChange={(v) => setCaseType(v ?? "civil")}>
                    <SelectTrigger className="w-full h-10">
                      <SelectValue placeholder="Select type..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Civil">Civil</SelectItem>
                      <SelectItem value="Commercial">Commercial</SelectItem>
                      <SelectItem value="Labor">Labor</SelectItem>
                      <SelectItem value="Real Estate">Real Estate</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button
                onClick={handleCalculate}
                disabled={!claimAmount || !court || !caseType}
                className="w-full gap-2 bg-black hover:bg-gray-800 text-white"
              >
                <Calculator className="w-4 h-4" />
                Calculate Fees
              </Button>
            </CardContent>
          </Card>

          {result && (
            <Card className="border-black">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-gray-500" />
                    Fee Breakdown
                  </CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => setSaveDialogOpen(true)}
                  >
                    <Save className="w-4 h-4" />
                    Save to Case
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between p-3 rounded border bg-gray-50">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">Filing Fee</p>
                      <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
                        {result.filingFormula}
                      </p>
                    </div>
                    <p className="text-lg font-bold tabular-nums ml-4">
                      AED {result.filingFee.toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded border">
                    <div>
                      <p className="text-sm font-medium text-gray-900">Execution Fee</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Estimated fee for judgment execution
                      </p>
                    </div>
                    <p className="text-lg font-bold tabular-nums">
                      AED {result.executionFee.toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded border">
                    <div>
                      <p className="text-sm font-medium text-gray-900">Expert Fees (Estimated)</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Court-appointed expert assessment fee
                      </p>
                    </div>
                    <p className="text-lg font-bold tabular-nums">
                      AED {result.expertFee.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-base font-semibold text-gray-900">Total Estimated Costs</p>
                    <p className="text-2xl font-bold">
                      AED {result.totalCost.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div
                  className={`p-3 rounded border flex items-start gap-3 ${
                    result.feeWaiverEligible
                      ? "bg-emerald-50 border-emerald-200"
                      : "bg-gray-50 border-gray-200"
                  }`}
                >
                  {result.feeWaiverEligible ? (
                    <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        result.feeWaiverEligible ? "text-emerald-800" : "text-gray-700"
                      }`}
                    >
                      {result.feeWaiverEligible
                        ? "Fee Waiver Eligible"
                        : "Fee Waiver Not Applicable"}
                    </p>
                    <p
                      className={`text-xs mt-0.5 ${
                        result.feeWaiverEligible ? "text-emerald-700" : "text-gray-500"
                      }`}
                    >
                      {result.feeWaiverReason || "Standard fees apply for this claim amount and case type."}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                Fee Schedule Reference
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {feeSchedule.map((row, i) => (
                <div key={i} className="p-3 rounded border space-y-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-gray-500" />
                    <span className="text-sm font-semibold text-gray-900">{row.court}</span>
                  </div>
                  <div className="space-y-1.5 text-xs text-gray-600">
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="text-[9px] w-20 justify-center flex-shrink-0">
                        Civil
                      </Badge>
                      <span>{row.civil}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="text-[9px] w-20 justify-center flex-shrink-0">
                        Commercial
                      </Badge>
                      <span>{row.commercial}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="text-[9px] w-20 justify-center flex-shrink-0">
                        Labor
                      </Badge>
                      <span>{row.labor}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Badge variant="outline" className="text-[9px] w-20 justify-center flex-shrink-0">
                        Real Estate
                      </Badge>
                      <span>{row.realEstate}</span>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Save to Case</DialogTitle>
          </DialogHeader>
          {saved ? (
            <div className="py-6 flex flex-col items-center">
              <CheckCircle className="w-12 h-12 text-emerald-500 mb-3" />
              <p className="text-sm font-medium text-gray-900">Saved Successfully</p>
              <p className="text-xs text-gray-500 mt-1">Fee calculation attached to case file.</p>
            </div>
          ) : (
            <>
              <div className="py-2">
                <p className="text-sm text-gray-600">
                  This will save the fee calculation of{" "}
                  <span className="font-semibold">
                    AED {result?.totalCost.toLocaleString()}
                  </span>{" "}
                  ({courtLabel[court] || court} — {caseType}) to the selected case file.
                </p>
                <div className="mt-3">
                  <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                    Case Reference
                  </label>
                  <Input placeholder="e.g. CIV-2026-04218" />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSaveDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSave}
                  className="gap-2 bg-black hover:bg-gray-800 text-white"
                >
                  <Save className="w-4 h-4" />
                  Save
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
