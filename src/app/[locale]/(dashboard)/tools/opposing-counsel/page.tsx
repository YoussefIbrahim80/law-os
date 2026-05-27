"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  UserX,
  Plus,
  Search,
  Edit,
  Trash2,
  Eye,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Building2,
  Scale,
  TrendingUp,
  TrendingDown,
  Trophy,
  Target,
  StickyNote,
  Briefcase,
  Gavel,
  BarChart3,
} from "lucide-react";

interface CaseRecord {
  caseNumber: string;
  caseName: string;
  outcome: "Won" | "Lost" | "Settled" | "Ongoing";
  judge: string;
  year: string;
}

interface CounselEntry {
  id: string;
  name: string;
  firm: string;
  casesAgainst: number;
  wins: number;
  losses: number;
  settled: number;
  ongoing: number;
  notes: string;
  caseHistory: CaseRecord[];
  strategies: string[];
  aiProfile: string;
}

const initialCounsel: CounselEntry[] = [
  {
    id: "oc-1",
    name: "Adv. Tariq Al Mansouri",
    firm: "Al Mansouri & Partners Legal Consultants",
    casesAgainst: 7,
    wins: 4,
    losses: 1,
    settled: 1,
    ongoing: 1,
    notes: "Senior partner with 25+ years of experience in commercial litigation. Known for aggressive discovery tactics and extensive use of expert witnesses. Typically files voluminous motions to pressure settlement. Maintains strong relationships with court-appointed experts.",
    caseHistory: [
      { caseNumber: "DC-COM-2026-04521", caseName: "Al Mazroui v. Gulf Properties", outcome: "Ongoing", judge: "Judge Hamad Al Mualla", year: "2026" },
      { caseNumber: "DC-COM-2025-02341", caseName: "Sunrise Holdings v. Marina Dev.", outcome: "Won", judge: "Judge Aisha Al Rashidi", year: "2025" },
      { caseNumber: "DC-COM-2025-00892", caseName: "Pacific Trading v. Gulf Imports", outcome: "Won", judge: "Judge Khalid Al Shamsi", year: "2025" },
      { caseNumber: "DC-COM-2024-08123", caseName: "Crescent Real Estate Dispute", outcome: "Settled", judge: "Judge Hamad Al Mualla", year: "2024" },
      { caseNumber: "DC-COM-2024-05467", caseName: "Al Noor Construction v. BuildCo", outcome: "Won", judge: "Judge Salem Al Dhaheri", year: "2024" },
      { caseNumber: "DC-COM-2023-11245", caseName: "Horizon Maritime v. Port Auth.", outcome: "Lost", judge: "Judge Aisha Al Rashidi", year: "2023" },
      { caseNumber: "DC-COM-2023-07891", caseName: "Golden Gate Trading Dispute", outcome: "Won", judge: "Judge Khalid Al Shamsi", year: "2023" },
    ],
    strategies: [
      "Files multiple interlocutory motions to delay proceedings",
      "Relies heavily on documentary evidence and expert reports",
      "Frequently requests adjournments citing need for additional discovery",
      "Known for last-minute settlement offers before trial dates",
      "Prefers DIAC arbitration for high-value commercial disputes",
    ],
    aiProfile: "Based on 7 encounters, Adv. Tariq Al Mansouri favors a war-of-attrition approach — expect numerous motions, extensive discovery requests, and frequent adjournment applications. His cases average 14 months to resolution. Recommended counter-strategy: Push for expedited hearing schedules, oppose adjournments firmly, and prepare comprehensive responses to discovery to neutralize delay tactics. He is most vulnerable when cases reach trial stage quickly, as his settlement leverage diminishes. Watch for expert witness shopping — he tends to engage multiple experts before selecting the most favorable one.",
  },
  {
    id: "oc-2",
    name: "Adv. Layla bint Faisal",
    firm: "Dubai Legal Group",
    casesAgainst: 5,
    wins: 2,
    losses: 2,
    settled: 0,
    ongoing: 1,
    notes: "Specializes in employment and labour law. Known for thorough preparation and strong courtroom presence. Former legal advisor at the Ministry of Human Resources. Published author on UAE employment regulations. Always well-prepared on MOHRE procedures.",
    caseHistory: [
      { caseNumber: "DC-LAB-2026-01952", caseName: "Al Hashimi Employment Claim", outcome: "Ongoing", judge: "Judge Fatima Al Ketbi", year: "2026" },
      { caseNumber: "DC-LAB-2025-04290", caseName: "Al Mansoori Labour Dispute", outcome: "Won", judge: "Judge Fatima Al Ketbi", year: "2025" },
      { caseNumber: "DC-LAB-2025-01567", caseName: "Ibrahim v. Tech Solutions LLC", outcome: "Lost", judge: "Judge Omar Al Hashimi", year: "2025" },
      { caseNumber: "DC-LAB-2024-09234", caseName: "Nasser Wrongful Termination", outcome: "Won", judge: "Judge Fatima Al Ketbi", year: "2024" },
      { caseNumber: "DC-LAB-2024-06789", caseName: "Al Khoury Benefits Dispute", outcome: "Lost", judge: "Judge Omar Al Hashimi", year: "2024" },
    ],
    strategies: [
      "Meticulous preparation of employee testimony and documentation",
      "Frequently cites MOHRE circulars and internal guidance documents",
      "Leverages precedents from Abu Dhabi labour courts",
      "Files complaints with MOHRE simultaneously with court cases",
      "Strong at calculating complex end-of-service benefit entitlements",
    ],
    aiProfile: "Adv. Layla bint Faisal is a highly focused labour law practitioner. Her win rate against us is 50%, making her a formidable opponent. She excels before Judge Fatima Al Ketbi (2 wins in 2 appearances). Recommended counter-strategy: Challenge her MOHRE circular interpretations with Federal Supreme Court precedents. Focus on procedural compliance of the employer — she often exploits minor procedural gaps. When facing her, ensure all HR documentation (offer letters, warning letters, termination notices) is meticulously prepared and timeline-accurate.",
  },
  {
    id: "oc-3",
    name: "Adv. Mohammed Bin Zayed Al Nahyan",
    firm: "Al Nahyan Legal Consultancy",
    casesAgainst: 4,
    wins: 3,
    losses: 1,
    settled: 0,
    ongoing: 0,
    notes: "Focuses on real estate and construction disputes. Strong technical knowledge of RERA regulations and Dubai Land Department procedures. Methodical approach, rarely takes aggressive positions. Prefers mediation before litigation.",
    caseHistory: [
      { caseNumber: "DC-CIV-2025-05678", caseName: "Palm Views Defects Claim", outcome: "Won", judge: "Judge Salem Al Dhaheri", year: "2025" },
      { caseNumber: "DC-CIV-2025-02345", caseName: "Marina Tower Completion", outcome: "Won", judge: "Judge Hamad Al Mualla", year: "2025" },
      { caseNumber: "DC-CIV-2024-10123", caseName: "JBR Property Registration", outcome: "Lost", judge: "Judge Aisha Al Rashidi", year: "2024" },
      { caseNumber: "DC-CIV-2024-07456", caseName: "Business Bay Delay Claim", outcome: "Won", judge: "Judge Salem Al Dhaheri", year: "2024" },
    ],
    strategies: [
      "Always proposes mediation at the DIAC before proceeding to trial",
      "Engages structural engineering experts early in the process",
      "Files detailed technical reports with initial case submission",
      "Focuses on RERA and Dubai Land Department compliance issues",
      "Conservative approach — rarely makes claims without strong documentary basis",
    ],
    aiProfile: "Adv. Mohammed Al Nahyan is methodical and well-prepared in real estate disputes. Our record against him is strong (3W-1L). His weakness is his conservative approach — he rarely takes bold positions, which can be exploited by framing arguments aggressively. His strength is technical preparation, particularly in construction defect cases. Recommended counter-strategy: Challenge his expert reports with competing experts, and push for early trial dates as he benefits from extended timelines. He is uncomfortable with oral arguments and prefers written submissions.",
  },
  {
    id: "oc-4",
    name: "Adv. Hessa Al Falasi",
    firm: "Emirates Advocates & Legal Consultants",
    casesAgainst: 3,
    wins: 1,
    losses: 2,
    settled: 0,
    ongoing: 0,
    notes: "Corporate and commercial specialist. Known for creative legal arguments and novel interpretations of UAE Commercial Companies Law. Active member of the Dubai Legal Affairs Department advisory committee. Strong network within the DIFC Courts.",
    caseHistory: [
      { caseNumber: "DC-COM-2025-06789", caseName: "TechVentures Shareholder Dispute", outcome: "Lost", judge: "Judge Khalid Al Shamsi", year: "2025" },
      { caseNumber: "DC-COM-2024-12345", caseName: "Gulf Energy Partnership Claim", outcome: "Lost", judge: "Judge Aisha Al Rashidi", year: "2024" },
      { caseNumber: "DC-COM-2024-09012", caseName: "Falcon Aviation Supply Contract", outcome: "Won", judge: "Judge Hamad Al Mualla", year: "2024" },
    ],
    strategies: [
      "Creative interpretations of UAE Commercial Companies Law",
      "Frequently files concurrent claims in DIFC and onshore courts",
      "Leverages jurisdictional arguments to gain strategic advantage",
      "Strong written advocacy — detailed legal memoranda",
      "Tends to raise novel legal points not previously adjudicated in UAE",
    ],
    aiProfile: "Adv. Hessa Al Falasi is a creative litigator who often raises novel legal arguments. Our record against her is favorable (2W-1L). Be prepared for jurisdictional challenges, particularly DIFC vs. onshore court arguments. Recommended counter-strategy: Counter her novel arguments with established precedent from the Federal Supreme Court and Dubai Court of Cassation. Her creative approach can backfire when judges prefer settled law — highlight the stability of your legal position. She is most dangerous in cases involving cross-border or dual-jurisdiction elements.",
  },
  {
    id: "oc-5",
    name: "Adv. Sultan Al Owais",
    firm: "Al Owais & Al Suwaidi Advocates",
    casesAgainst: 6,
    wins: 2,
    losses: 3,
    settled: 1,
    ongoing: 0,
    notes: "General practice with emphasis on civil litigation. Partner at one of Dubai's oldest law firms. Known for leveraging firm's institutional reputation. Good relationships with senior judges. Tends to overwhelm opponents with sheer volume of submissions.",
    caseHistory: [
      { caseNumber: "DC-CIV-2025-08901", caseName: "Heritage Villa Ownership", outcome: "Lost", judge: "Judge Salem Al Dhaheri", year: "2025" },
      { caseNumber: "DC-CIV-2025-04567", caseName: "Al Wasl Property Dispute", outcome: "Won", judge: "Judge Hamad Al Mualla", year: "2025" },
      { caseNumber: "DC-COM-2024-11234", caseName: "Arabian Textile v. FabricMart", outcome: "Lost", judge: "Judge Khalid Al Shamsi", year: "2024" },
      { caseNumber: "DC-CIV-2024-08901", caseName: "Jumeirah Plot Boundary", outcome: "Settled", judge: "Judge Aisha Al Rashidi", year: "2024" },
      { caseNumber: "DC-COM-2023-12567", caseName: "Deira Commercial Lease", outcome: "Lost", judge: "Judge Fatima Al Ketbi", year: "2023" },
      { caseNumber: "DC-COM-2023-09234", caseName: "Creek Tower Investment", outcome: "Won", judge: "Judge Hamad Al Mualla", year: "2023" },
    ],
    strategies: [
      "Submits voluminous evidence bundles to overwhelm opposing counsel",
      "Relies on firm's institutional reputation and historical track record",
      "Frequently requests multiple hearing dates for complex arguments",
      "Strong network among senior judges — often assigned to experienced panels",
      "Prefers face-to-face negotiations over formal mediation",
    ],
    aiProfile: "Adv. Sultan Al Owais is a volume-based litigator who relies on institutional weight. Our record against him is strong (3W-2L-1S). His main weakness is substantive legal analysis — he compensates with quantity over quality. Recommended counter-strategy: File focused, well-organized submissions that contrast with his voluminous approach. Judges appreciate concise, well-structured arguments. Request the court to set strict page limits on submissions. Be prepared to sift through large document productions — often contains irrelevant material intended to burden opposing counsel.",
  },
  {
    id: "oc-6",
    name: "Adv. Amal Al Qubaisi",
    firm: "International Legal Associates — Abu Dhabi",
    casesAgainst: 2,
    wins: 0,
    losses: 2,
    settled: 0,
    ongoing: 0,
    notes: "Abu Dhabi-based advocate specializing in banking and finance litigation. Dual-qualified (UAE and England & Wales). Extremely thorough in financial document analysis. Strong technical knowledge of Islamic finance principles. Not frequently encountered but a tough opponent.",
    caseHistory: [
      { caseNumber: "AD-COM-2025-03456", caseName: "Masdar Finance v. National Fund", outcome: "Lost", judge: "Judge Abdulaziz Al Mehairi", year: "2025" },
      { caseNumber: "AD-COM-2024-07890", caseName: "Al Ain Banking Dispute", outcome: "Lost", judge: "Judge Abdulaziz Al Mehairi", year: "2024" },
    ],
    strategies: [
      "Deep technical analysis of financial documents and banking records",
      "Applies both common law and UAE civil law principles",
      "Leverages dual qualification for cross-jurisdictional arguments",
      "Expert in Islamic finance (Murabaha, Ijara, Sukuk structures)",
      "Engages forensic accountants early to trace fund flows",
    ],
    aiProfile: "Adv. Amal Al Qubaisi has defeated us in both encounters (0W-2L). She is our most challenging opponent and should be treated with the highest level of preparation. Her dual qualification allows her to draw on common law principles that UAE courts sometimes find persuasive. Recommended counter-strategy: Retain your own dual-qualified expert early. Focus on UAE-specific statutory provisions where the Civil Transactions Law differs from common law principles. Her financial document analysis is meticulous — ensure your client's financial records are in perfect order before discovery. Consider engaging a forensic accountant proactively.",
  },
];

export default function OpposingCounselPage() {
  const [counsel, setCounsel] = useState<CounselEntry[]>(initialCounsel);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [editingCounsel, setEditingCounsel] = useState<CounselEntry | null>(null);
  const [isNew, setIsNew] = useState(false);

  const filteredCounsel = counsel.filter(
    (c) =>
      searchQuery === "" ||
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.firm.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalCases = counsel.reduce((s, c) => s + c.casesAgainst, 0);
  const totalWins = counsel.reduce((s, c) => s + c.wins, 0);
  const totalLosses = counsel.reduce((s, c) => s + c.losses, 0);

  const mostFaced = [...counsel].sort(
    (a, b) => b.casesAgainst - a.casesAgainst
  )[0];
  const bestRecord = [...counsel].sort((a, b) => {
    const aRate = a.casesAgainst > 0 ? a.wins / a.casesAgainst : 0;
    const bRate = b.casesAgainst > 0 ? b.wins / b.casesAgainst : 0;
    return bRate - aRate;
  })[0];
  const worstRecord = [...counsel].sort((a, b) => {
    const aRate = a.casesAgainst > 0 ? a.losses / a.casesAgainst : 0;
    const bRate = b.casesAgainst > 0 ? b.losses / b.casesAgainst : 0;
    return bRate - aRate;
  })[0];

  const openAddDialog = () => {
    setEditingCounsel({
      id: `oc-new-${Date.now()}`,
      name: "",
      firm: "",
      casesAgainst: 0,
      wins: 0,
      losses: 0,
      settled: 0,
      ongoing: 0,
      notes: "",
      caseHistory: [],
      strategies: [],
      aiProfile: "",
    });
    setIsNew(true);
    setEditDialogOpen(true);
  };

  const openEditDialog = (entry: CounselEntry) => {
    setEditingCounsel({ ...entry });
    setIsNew(false);
    setEditDialogOpen(true);
  };

  const saveCounsel = () => {
    if (!editingCounsel || !editingCounsel.name) return;
    if (isNew) {
      setCounsel([editingCounsel, ...counsel]);
    } else {
      setCounsel(
        counsel.map((c) =>
          c.id === editingCounsel.id ? editingCounsel : c
        )
      );
    }
    setEditDialogOpen(false);
    setEditingCounsel(null);
  };

  const deleteCounsel = (id: string) => {
    setCounsel(counsel.filter((c) => c.id !== id));
    setDeleteConfirmId(null);
  };

  const viewedCounsel = viewId ? counsel.find((c) => c.id === viewId) : null;

  const outcomeColors: Record<string, string> = {
    Won: "bg-emerald-100 text-emerald-700",
    Lost: "bg-red-100 text-red-700",
    Settled: "bg-amber-100 text-amber-700",
    Ongoing: "bg-blue-100 text-blue-700",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded flex items-center justify-center">
            <UserX className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Opposing Counsel Tracker</h1>
            <p className="text-sm text-gray-500">
              Track opposing lawyers and firms across your cases
            </p>
          </div>
        </div>
        <Button
          onClick={openAddDialog}
          className="gap-2 bg-black hover:bg-gray-800 text-white"
        >
          <Plus className="w-4 h-4" />
          Add Counsel
        </Button>
      </div>

      <div className="grid grid-cols-6 gap-3">
        <Card className="border-black">
          <CardContent className="p-4">
            <p className="text-2xl font-bold">{counsel.length}</p>
            <p className="text-xs text-gray-500">Counsel Tracked</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-bold">{totalCases}</p>
            <p className="text-xs text-gray-500">Total Cases</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-emerald-600">{totalWins}</p>
            <p className="text-xs text-gray-500">Wins</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-2xl font-bold text-red-600">{totalLosses}</p>
            <p className="text-xs text-gray-500">Losses</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-500" />
              <p className="text-xs text-gray-500">Best Record</p>
            </div>
            <p className="text-sm font-semibold mt-1 truncate">{bestRecord?.name.split(" ").slice(1).join(" ")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-1.5">
              <Target className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Most Faced</p>
            </div>
            <p className="text-sm font-semibold mt-1 truncate">{mostFaced?.name.split(" ").slice(1).join(" ")}</p>
          </CardContent>
        </Card>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input
          placeholder="Search by name or firm..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="space-y-3">
        {filteredCounsel.map((entry) => {
          const isExpanded = expandedId === entry.id;
          const winRate =
            entry.casesAgainst > 0
              ? Math.round((entry.wins / entry.casesAgainst) * 100)
              : 0;

          return (
            <Card key={entry.id} className={isExpanded ? "border-black" : ""}>
              <div
                className="flex items-center justify-between p-4 cursor-pointer"
                onClick={() =>
                  setExpandedId(isExpanded ? null : entry.id)
                }
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded bg-gray-100 flex items-center justify-center">
                    <Scale className="w-4 h-4 text-gray-500" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-gray-900">
                        {entry.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-gray-400 flex items-center gap-1">
                        <Building2 className="w-3 h-3" />
                        {entry.firm}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="tabular-nums">
                      <span className="font-semibold">{entry.casesAgainst}</span>{" "}
                      <span className="text-gray-400">cases</span>
                    </span>
                    <span className="text-emerald-600 tabular-nums font-medium">
                      {entry.wins}W
                    </span>
                    <span className="text-red-600 tabular-nums font-medium">
                      {entry.losses}L
                    </span>
                    {entry.settled > 0 && (
                      <span className="text-amber-600 tabular-nums font-medium">
                        {entry.settled}S
                      </span>
                    )}
                    {entry.ongoing > 0 && (
                      <span className="text-blue-600 tabular-nums font-medium">
                        {entry.ongoing}O
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewId(entry.id);
                      }}
                    >
                      <Eye className="w-4 h-4 text-gray-400" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditDialog(entry);
                      }}
                    >
                      <Edit className="w-4 h-4 text-gray-400" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirmId(entry.id);
                      }}
                    >
                      <Trash2 className="w-4 h-4 text-gray-400" />
                    </Button>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="w-5 h-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </div>
              </div>

              {isExpanded && (
                <CardContent className="pt-0 pb-4 px-4 space-y-4">
                  <div className="border-t pt-4">
                    <div className="flex items-center gap-2 mb-2">
                      <BarChart3 className="w-4 h-4 text-gray-400" />
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Win Rate Against: {winRate}%
                      </span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded overflow-hidden w-48">
                      <div
                        className={`h-full rounded ${
                          winRate >= 60
                            ? "bg-emerald-500"
                            : winRate >= 40
                              ? "bg-amber-500"
                              : "bg-red-500"
                        }`}
                        style={{ width: `${winRate}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <StickyNote className="w-4 h-4 text-gray-400 mt-0.5" />
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {entry.notes}
                    </p>
                  </div>

                  {entry.strategies.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <Target className="w-4 h-4 text-gray-400" />
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                          Known Strategies
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {entry.strategies.map((s, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2 text-sm text-gray-600"
                          >
                            <span className="text-gray-300 mt-0.5">•</span>
                            {s}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {entry.aiProfile && (
                    <div className="p-3 bg-gray-50 rounded border">
                      <div className="flex items-center gap-2 mb-2">
                        <Sparkles className="w-4 h-4 text-black" />
                        <span className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                          AI Profile
                        </span>
                        <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                          BETA
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 leading-relaxed">
                        {entry.aiProfile}
                      </p>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      <Dialog open={viewId !== null} onOpenChange={() => setViewId(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          {viewedCounsel && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Scale className="w-5 h-5 text-gray-500" />
                  {viewedCounsel.name}
                </DialogTitle>
                <p className="text-sm text-gray-500">{viewedCounsel.firm}</p>
              </DialogHeader>
              <div className="space-y-5 py-2">
                <div className="grid grid-cols-4 gap-3">
                  <div className="p-3 rounded bg-gray-50 border text-center">
                    <p className="text-lg font-bold">{viewedCounsel.casesAgainst}</p>
                    <p className="text-xs text-gray-500">Cases</p>
                  </div>
                  <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-center">
                    <p className="text-lg font-bold text-emerald-700">{viewedCounsel.wins}</p>
                    <p className="text-xs text-emerald-600">Wins</p>
                  </div>
                  <div className="p-3 rounded bg-red-50 border border-red-200 text-center">
                    <p className="text-lg font-bold text-red-700">{viewedCounsel.losses}</p>
                    <p className="text-xs text-red-600">Losses</p>
                  </div>
                  <div className="p-3 rounded bg-amber-50 border border-amber-200 text-center">
                    <p className="text-lg font-bold text-amber-700">{viewedCounsel.settled}</p>
                    <p className="text-xs text-amber-600">Settled</p>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Gavel className="w-4 h-4" />
                    Case History
                  </h4>
                  <div className="space-y-2">
                    {viewedCounsel.caseHistory.map((ch) => (
                      <div
                        key={ch.caseNumber}
                        className="flex items-center justify-between p-2.5 rounded border text-sm"
                      >
                        <div>
                          <p className="font-medium">{ch.caseName}</p>
                          <p className="text-xs text-gray-400">
                            {ch.caseNumber} · {ch.judge} · {ch.year}
                          </p>
                        </div>
                        <Badge className={`text-[10px] ${outcomeColors[ch.outcome]}`}>
                          {ch.outcome}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>

                {viewedCounsel.aiProfile && (
                  <div className="p-3 bg-gray-50 rounded border">
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles className="w-4 h-4 text-black" />
                      <span className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                        AI Profile & Recommended Approach
                      </span>
                      <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                        BETA
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {viewedCounsel.aiProfile}
                    </p>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setViewId(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isNew ? "Add Opposing Counsel" : "Edit Counsel"}
            </DialogTitle>
          </DialogHeader>
          {editingCounsel && (
            <div className="space-y-4 py-2">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Full Name
                </label>
                <Input
                  placeholder="e.g. Adv. Ahmed Al Mansouri"
                  value={editingCounsel.name}
                  onChange={(e) =>
                    setEditingCounsel({ ...editingCounsel, name: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Firm
                </label>
                <Input
                  placeholder="e.g. Al Mansouri & Partners"
                  value={editingCounsel.firm}
                  onChange={(e) =>
                    setEditingCounsel({ ...editingCounsel, firm: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1.5 block">
                  Notes
                </label>
                <Textarea
                  placeholder="Any notes about this opposing counsel..."
                  value={editingCounsel.notes}
                  onChange={(e) =>
                    setEditingCounsel({ ...editingCounsel, notes: e.target.value })
                  }
                  rows={4}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={saveCounsel}
              disabled={!editingCounsel?.name}
              className="bg-black hover:bg-gray-800 text-white"
            >
              {isNew ? "Add Counsel" : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteConfirmId !== null}
        onOpenChange={() => setDeleteConfirmId(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Counsel Entry</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600 py-2">
            Are you sure you want to remove this opposing counsel entry? All
            associated case history and notes will be deleted.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => deleteConfirmId && deleteCounsel(deleteConfirmId)}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
