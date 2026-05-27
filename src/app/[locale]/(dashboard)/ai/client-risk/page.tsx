"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  ShieldAlert,
  Users,
  TrendingUp,
  TrendingDown,
  Minus,
  Sparkles,
  AlertTriangle,
  CheckCircle,
  Clock,
  ChevronRight,
} from "lucide-react";

interface ClientRisk {
  id: string;
  name: string;
  score: number;
  riskLevel: "Low" | "Medium" | "High";
  paymentHistory: "On Time" | "Late" | "Overdue";
  activeCases: number;
  breakdown: {
    paymentReliability: number;
    communicationResponsiveness: number;
    caseComplexityExposure: number;
  };
  recommendation: string;
}

const clientsData: ClientRisk[] = [
  {
    id: "1",
    name: "Emirates Construction Group LLC",
    score: 32,
    riskLevel: "High",
    paymentHistory: "Overdue",
    activeCases: 3,
    breakdown: {
      paymentReliability: 25,
      communicationResponsiveness: 40,
      caseComplexityExposure: 85,
    },
    recommendation:
      "High-risk client. Payment history shows consistent delays exceeding 60 days on 4 of the last 6 invoices. Case portfolio includes complex construction disputes with high exposure. Recommend requiring retainer top-ups before commencing new work and implementing weekly payment follow-ups. Consider engagement letter amendments to include late payment penalties.",
  },
  {
    id: "2",
    name: "Ahmed bin Khalid Al Mansoori",
    score: 78,
    riskLevel: "Low",
    paymentHistory: "On Time",
    activeCases: 1,
    breakdown: {
      paymentReliability: 92,
      communicationResponsiveness: 85,
      caseComplexityExposure: 35,
    },
    recommendation:
      "Low-risk individual client. Excellent payment track record with all invoices settled within 15 days. Single active employment case with moderate complexity. Highly responsive to communications. Suitable for standard payment terms. Consider offering this client priority scheduling for consultations.",
  },
  {
    id: "3",
    name: "DIFC Investments Ltd",
    score: 85,
    riskLevel: "Low",
    paymentHistory: "On Time",
    activeCases: 2,
    breakdown: {
      paymentReliability: 95,
      communicationResponsiveness: 90,
      caseComplexityExposure: 45,
    },
    recommendation:
      "Excellent client profile. Institutional client with dedicated legal department ensuring prompt payments (average 7 days) and clear communication channels. Two active matters but both at advanced stages. Low risk across all factors. Ideal candidate for volume-based fee discounts or retainer arrangements.",
  },
  {
    id: "4",
    name: "Gulf Trading & Distribution FZCO",
    score: 55,
    riskLevel: "Medium",
    paymentHistory: "Late",
    activeCases: 2,
    breakdown: {
      paymentReliability: 58,
      communicationResponsiveness: 65,
      caseComplexityExposure: 60,
    },
    recommendation:
      "Medium-risk client. Payment pattern shows 30-45 day delays on average, though no invoices have gone to collections. Communication tends to slow during non-critical case phases. Two active commercial disputes with moderate complexity. Recommend shortened payment terms (net-15) and scheduled monthly case update calls to maintain engagement.",
  },
  {
    id: "5",
    name: "Sara Mohammed Al Hashimi",
    score: 71,
    riskLevel: "Low",
    paymentHistory: "On Time",
    activeCases: 1,
    breakdown: {
      paymentReliability: 80,
      communicationResponsiveness: 75,
      caseComplexityExposure: 25,
    },
    recommendation:
      "Low-risk individual client. Consistent payment behavior with occasional minor delays (5-10 days). Single real estate dispute with straightforward facts. Responsive via WhatsApp and email. Standard payment terms appropriate. The case has a clear resolution path with estimated 4-month timeline.",
  },
  {
    id: "6",
    name: "Al Mazroui Holdings Group",
    score: 45,
    riskLevel: "Medium",
    paymentHistory: "Late",
    activeCases: 4,
    breakdown: {
      paymentReliability: 42,
      communicationResponsiveness: 50,
      caseComplexityExposure: 78,
    },
    recommendation:
      "Medium-to-high risk. Large client with significant case portfolio but inconsistent payment patterns. Four active matters across commercial, real estate, and employment law create high complexity exposure. Internal approvals for legal invoices require 3-4 weeks. Recommend establishing a dedicated billing contact, quarterly retainer reviews, and monthly WIP reports to improve cash flow predictability.",
  },
];

const riskColors: Record<string, { badge: string; bar: string }> = {
  Low: { badge: "bg-emerald-100 text-emerald-700", bar: "bg-emerald-500" },
  Medium: { badge: "bg-amber-100 text-amber-700", bar: "bg-amber-500" },
  High: { badge: "bg-red-100 text-red-700", bar: "bg-red-500" },
};

const paymentIcons: Record<string, typeof CheckCircle> = {
  "On Time": CheckCircle,
  Late: Clock,
  Overdue: AlertTriangle,
};

const paymentColors: Record<string, string> = {
  "On Time": "text-emerald-600",
  Late: "text-amber-600",
  Overdue: "text-red-600",
};

export default function ClientRiskPage() {
  const [selectedClient, setSelectedClient] = useState<ClientRisk | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [weights, setWeights] = useState({
    payment: 40,
    communication: 30,
    complexity: 30,
  });

  const handleClientClick = (client: ClientRisk) => {
    setSelectedClient(client);
    setDialogOpen(true);
  };

  const getWeightedScore = (client: ClientRisk) => {
    const total = weights.payment + weights.communication + weights.complexity;
    if (total === 0) return 0;
    return Math.round(
      (client.breakdown.paymentReliability * weights.payment +
        client.breakdown.communicationResponsiveness * weights.communication +
        (100 - client.breakdown.caseComplexityExposure) * weights.complexity) /
        total
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Client Risk Scoring</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Assess client risk based on payment history, communication, and case complexity
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-9">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-5 h-5 text-gray-500" />
                Client Risk Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">
                        Client
                      </th>
                      <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">
                        Risk Score
                      </th>
                      <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">
                        Risk Level
                      </th>
                      <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">
                        Payment History
                      </th>
                      <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider">
                        Active Cases
                      </th>
                      <th className="pb-3 font-medium text-gray-500 text-xs uppercase tracking-wider" />
                    </tr>
                  </thead>
                  <tbody>
                    {clientsData.map((client) => {
                      const PayIcon = paymentIcons[client.paymentHistory];
                      const riskStyle = riskColors[client.riskLevel];
                      return (
                        <tr
                          key={client.id}
                          className="border-b last:border-0 hover:bg-gray-50 cursor-pointer transition-colors"
                          onClick={() => handleClientClick(client)}
                        >
                          <td className="py-3.5">
                            <span className="font-medium text-gray-900">{client.name}</span>
                          </td>
                          <td className="py-3.5">
                            <div className="flex items-center gap-3 w-40">
                              <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${riskStyle.bar}`}
                                  style={{ width: `${client.score}%` }}
                                />
                              </div>
                              <span className="text-sm font-bold w-8 text-right tabular-nums">
                                {client.score}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5">
                            <Badge className={`text-[10px] ${riskStyle.badge}`}>
                              {client.riskLevel}
                            </Badge>
                          </td>
                          <td className="py-3.5">
                            <div className="flex items-center gap-1.5">
                              <PayIcon
                                className={`w-4 h-4 ${paymentColors[client.paymentHistory]}`}
                              />
                              <span className="text-gray-700">{client.paymentHistory}</span>
                            </div>
                          </td>
                          <td className="py-3.5 text-gray-700">{client.activeCases}</td>
                          <td className="py-3.5">
                            <ChevronRight className="w-4 h-4 text-gray-300" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider">
                Adjust Weights
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-gray-700">Payment Reliability</span>
                  <span className="font-medium tabular-nums">{weights.payment}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={weights.payment}
                  onChange={(e) =>
                    setWeights((w) => ({ ...w, payment: Number(e.target.value) }))
                  }
                  className="w-full h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-black"
                />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-gray-700">Communication</span>
                  <span className="font-medium tabular-nums">{weights.communication}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={weights.communication}
                  onChange={(e) =>
                    setWeights((w) => ({ ...w, communication: Number(e.target.value) }))
                  }
                  className="w-full h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-black"
                />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-gray-700">Case Complexity</span>
                  <span className="font-medium tabular-nums">{weights.complexity}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={weights.complexity}
                  onChange={(e) =>
                    setWeights((w) => ({ ...w, complexity: Number(e.target.value) }))
                  }
                  className="w-full h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-black"
                />
              </div>
              <div className="pt-3 border-t">
                <p className="text-xs text-gray-400 mb-2">Weighted Scores Preview</p>
                <div className="space-y-1.5">
                  {clientsData
                    .map((c) => ({ name: c.name, score: getWeightedScore(c) }))
                    .sort((a, b) => b.score - a.score)
                    .map((c, i) => (
                      <div key={i} className="flex justify-between text-xs">
                        <span className="text-gray-600 truncate mr-2">{c.name.split(" ").slice(0, 2).join(" ")}</span>
                        <span className="font-medium tabular-nums">{c.score}</span>
                      </div>
                    ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          {selectedClient && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedClient.name}</DialogTitle>
              </DialogHeader>
              <div className="space-y-5 py-2">
                <div className="flex items-center gap-4">
                  <div
                    className={`w-16 h-16 rounded flex items-center justify-center border-2 ${
                      selectedClient.riskLevel === "Low"
                        ? "border-emerald-500"
                        : selectedClient.riskLevel === "Medium"
                        ? "border-amber-500"
                        : "border-red-500"
                    }`}
                  >
                    <div className="text-center">
                      <div className="text-2xl font-bold">{selectedClient.score}</div>
                      <div className="text-[9px] text-gray-400">/100</div>
                    </div>
                  </div>
                  <div>
                    <Badge className={`text-xs ${riskColors[selectedClient.riskLevel].badge}`}>
                      {selectedClient.riskLevel} Risk
                    </Badge>
                    <p className="text-xs text-gray-500 mt-1">
                      {selectedClient.activeCases} active case{selectedClient.activeCases !== 1 ? "s" : ""}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {[
                    { label: "Payment Reliability", value: selectedClient.breakdown.paymentReliability },
                    { label: "Communication Responsiveness", value: selectedClient.breakdown.communicationResponsiveness },
                    { label: "Case Complexity Exposure", value: selectedClient.breakdown.caseComplexityExposure },
                  ].map((item, i) => (
                    <div key={i}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-600">{item.label}</span>
                        <span className="font-medium tabular-nums">{item.value}/100</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            item.value >= 70
                              ? "bg-emerald-500"
                              : item.value >= 45
                              ? "bg-amber-500"
                              : "bg-red-500"
                          }`}
                          style={{ width: `${item.value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-3 rounded border bg-gray-50">
                  <div className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-black flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-gray-900 mb-1">
                        AI Recommendation
                      </p>
                      <p className="text-xs text-gray-600 leading-relaxed">
                        {selectedClient.recommendation}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
