"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import {
  Search,
  Sparkles,
  Scale,
  Calendar,
  ChevronRight,
  ExternalLink,
  Filter,
  Tag,
  Gavel,
  Building2,
  TrendingUp,
  Clock,
  Hash,
  Link2,
  Database,
} from "lucide-react";

interface JudgmentResult {
  id: string;
  caseName: string;
  caseNumber: string;
  court: string;
  date: string;
  relevance: number;
  excerpt: string;
  highlightTerms: string[];
  tags: string[];
  judges: string;
  parties: { plaintiff: string; defendant: string };
}

const mockJudgments: JudgmentResult[] = [
  {
    id: "1",
    caseName: "Al Futtaim Group v. Emirates Contracting LLC — Breach of Construction Contract",
    caseNumber: "CAS/2025/1247",
    court: "Dubai Court of Cassation",
    date: "February 18, 2025",
    relevance: 97,
    excerpt:
      'The Court held that a contractor\'s failure to complete works within the stipulated time constitutes a material breach entitling the employer to liquidated damages under Article 386 of the Civil Transactions Law. The Cassation Court emphasized that "the contractual penalty clause shall be enforceable unless the debtor proves that the creditor suffered no loss," thereby reversing the Court of Appeal\'s decision to reduce the penalty.',
    highlightTerms: ["material breach", "liquidated damages", "penalty clause"],
    tags: ["Commercial", "Construction", "Penalty Clauses"],
    judges: "Justice Mohammed Al Hashimi (Presiding)",
    parties: { plaintiff: "Al Futtaim Group Real Estate", defendant: "Emirates Contracting LLC" },
  },
  {
    id: "2",
    caseName: "Nakheel Properties v. Horizon Interiors — Defective Works Liability",
    caseNumber: "CA/2024/0893",
    court: "Dubai Courts — Court of Appeal",
    date: "November 5, 2024",
    relevance: 94,
    excerpt:
      'The Court of Appeal upheld the first instance ruling that the contractor bears liability for latent defects discovered within the decennial liability period under Article 880 of the UAE Civil Code. The Court further clarified that "the ten-year guarantee applies regardless of any contractual limitation period agreed between the parties," as the provision is a matter of public order.',
    highlightTerms: ["latent defects", "decennial liability", "public order"],
    tags: ["Real Estate", "Construction", "Defects"],
    judges: "Justice Fatima Al Zaabi (Presiding)",
    parties: { plaintiff: "Nakheel Properties PJSC", defendant: "Horizon Interiors LLC" },
  },
  {
    id: "3",
    caseName: "Dubai Investment Fund v. Al Baraka Trading — Arbitration Clause Enforcement",
    caseNumber: "DIFC/CFI/2025/0042",
    court: "DIFC Courts",
    date: "March 30, 2025",
    relevance: 91,
    excerpt:
      "The DIFC Court confirmed that arbitration clauses in commercial agreements are binding and enforceable under DIFC Law No. 1 of 2008, even where one party alleges fraud in the underlying contract. The principle of separability requires that the arbitration agreement is treated as independent from the main contract, and challenges to the contract's validity must be determined by the arbitral tribunal.",
    highlightTerms: ["arbitration clauses", "separability", "arbitral tribunal"],
    tags: ["Commercial", "Arbitration", "DIFC"],
    judges: "Justice Sir Richard Field",
    parties: { plaintiff: "Dubai Investment Fund Ltd", defendant: "Al Baraka Trading FZCO" },
  },
  {
    id: "4",
    caseName: "Etisalat Digital v. Bright Solutions — Non-Compete Violation",
    caseNumber: "LAB/2025/0312",
    court: "Abu Dhabi Labour Court",
    date: "January 22, 2025",
    relevance: 88,
    excerpt:
      'The Labour Court ruled that the non-compete clause was enforceable as it was limited to two years, a specific geographic region (Abu Dhabi Emirate), and directly related to the employee\'s specialized role. The Court awarded damages of AED 500,000 finding that the former employee\'s solicitation of key clients constituted "clear competitive harm to legitimate business interests" under Article 10 of Federal Decree-Law No. 33 of 2021.',
    highlightTerms: ["non-compete clause", "competitive harm", "legitimate business interests"],
    tags: ["Labor", "Non-Compete", "Employment"],
    judges: "Justice Ahmed Al Mansoori (Presiding)",
    parties: { plaintiff: "Etisalat Digital Services", defendant: "Bright Solutions FZ-LLC" },
  },
  {
    id: "5",
    caseName: "RAK Properties v. Skyline Developers — Joint Venture Dispute",
    caseNumber: "COM/2024/0756",
    court: "Dubai Courts — Commercial Division",
    date: "September 14, 2024",
    relevance: 85,
    excerpt:
      'The Commercial Division held that a joint venture partner who unilaterally diverts project revenues breaches the fiduciary duty owed to co-venturers under Article 659 of the Civil Transactions Law. The Court ordered an independent audit and disgorgement of profits amounting to AED 12.3 million, stating that "a partner must act in the utmost good faith and account for all benefits derived from the partnership business."',
    highlightTerms: ["fiduciary duty", "disgorgement of profits", "good faith"],
    tags: ["Commercial", "Real Estate", "Joint Venture"],
    judges: "Justice Huda Al Serkal (Presiding)",
    parties: { plaintiff: "RAK Properties PJSC", defendant: "Skyline Developers LLC" },
  },
  {
    id: "6",
    caseName: "ADNOC Logistics v. Al Jazeera Shipping — Maritime Cargo Damage",
    caseNumber: "CAS/2024/1023",
    court: "Abu Dhabi Court of Cassation",
    date: "July 8, 2024",
    relevance: 82,
    excerpt:
      "The Cassation Court affirmed that the carrier's liability under the UAE Maritime Code is strict for damage to cargo during transit, unless the carrier proves the damage resulted from an excepted peril under Article 276. The limitation of liability provisions under international conventions (Hague-Visby Rules) were held to apply as incorporated by reference in the bill of lading terms.",
    highlightTerms: ["carrier's liability", "excepted peril", "limitation of liability"],
    tags: ["Maritime", "Commercial", "Insurance"],
    judges: "Justice Khalid Al Dhaheri (Presiding)",
    parties: { plaintiff: "ADNOC Logistics & Services", defendant: "Al Jazeera Shipping Co." },
  },
  {
    id: "7",
    caseName: "Emirates NBD v. Golden Gate Trading — Bank Guarantee Call",
    caseNumber: "COM/2025/0188",
    court: "Dubai Courts — Commercial Division",
    date: "April 2, 2025",
    relevance: 79,
    excerpt:
      'The Court reinforced the autonomy principle of bank guarantees, ruling that the issuing bank must honor a compliant demand regardless of disputes in the underlying commercial relationship. The Court rejected the applicant\'s request for an injunction restraining the guarantee call, holding that "fraud must be clearly established and not merely alleged" to justify interference with the guarantee mechanism.',
    highlightTerms: ["autonomy principle", "bank guarantees", "fraud exception"],
    tags: ["Banking", "Commercial", "Guarantees"],
    judges: "Justice Mariam Al Mheiri (Presiding)",
    parties: { plaintiff: "Emirates NBD Bank PJSC", defendant: "Golden Gate Trading LLC" },
  },
  {
    id: "8",
    caseName: "Emaar Properties v. Vista Décor — Tenant Eviction Dispute",
    caseNumber: "RDC/2025/0094",
    court: "Dubai Rental Disputes Center",
    date: "May 6, 2025",
    relevance: 76,
    excerpt:
      "The Rental Disputes Center ruled that the landlord's notice of eviction for personal use must comply with the 12-month notice requirement under Article 25(2) of Law No. 26 of 2007. The Center further held that the landlord must demonstrate a genuine intention to occupy the premises, and a mere assertion without supporting evidence is insufficient to warrant eviction of a commercial tenant.",
    highlightTerms: ["notice of eviction", "personal use", "genuine intention"],
    tags: ["Real Estate", "Tenancy", "RERA"],
    judges: "Judge Saeed Al Kindi",
    parties: { plaintiff: "Emaar Properties PJSC", defendant: "Vista Décor Interiors LLC" },
  },
];

const courts = ["All Courts", "Dubai Courts", "Abu Dhabi Courts", "DIFC Courts", "Court of Cassation", "Rental Disputes Center"];
const caseTypes = ["All Types", "Commercial", "Labor", "Real Estate", "Construction", "Banking", "Maritime"];
const years = ["All Years", "2025", "2024", "2023", "2022", "2021"];

function RelevanceBar({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-20 h-2 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-black rounded-full transition-all"
          style={{ width: `${score}%` }}
        />
      </div>
      <span className="text-xs font-semibold tabular-nums">{score}%</span>
    </div>
  );
}

export default function JudgmentSearchPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<JudgmentResult[]>([]);
  const [semanticSearch, setSemanticSearch] = useState(true);
  const [selectedCourt, setSelectedCourt] = useState("All Courts");
  const [selectedYear, setSelectedYear] = useState("All Years");
  const [selectedType, setSelectedType] = useState("All Types");
  const [expandedResult, setExpandedResult] = useState<string | null>(null);

  const handleSearch = (q?: string) => {
    const searchQuery = q || query.trim();
    if (!searchQuery) return;
    setQuery(searchQuery);
    setSearching(true);
    setSearched(false);

    setTimeout(() => {
      setResults(mockJudgments);
      setSearching(false);
      setSearched(true);
    }, 1800);
  };

  const filteredResults = results.filter((r) => {
    if (selectedCourt !== "All Courts" && !r.court.includes(selectedCourt.replace(" Courts", "").replace("Court of ", ""))) return false;
    if (selectedYear !== "All Years" && !r.date.includes(selectedYear)) return false;
    if (selectedType !== "All Types" && !r.tags.includes(selectedType)) return false;
    return true;
  });

  function highlightExcerpt(text: string, terms: string[]) {
    let result = text;
    terms.forEach((term) => {
      const regex = new RegExp(`(${term})`, "gi");
      result = result.replace(regex, `<mark class="bg-yellow-100 text-yellow-900 px-0.5 rounded font-medium">$1</mark>`);
    });
    return result;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <Gavel className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Judgment Search</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Search across court judgments using AI-powered semantic embeddings
            </p>
          </div>
        </div>
        {searched && (
          <div className="flex items-center gap-3 text-sm text-gray-500">
            <Database className="w-4 h-4" />
            <span>42,318 judgments indexed</span>
          </div>
        )}
      </div>

      {/* Search Bar */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleSearch(); }}
                placeholder="Search judgments by topic, case number, or legal principle..."
                className="pl-12 h-12 bg-gray-50 border-gray-200 focus:bg-white text-sm"
              />
            </div>
            <Button
              onClick={() => handleSearch()}
              disabled={!query.trim() || searching}
              className="bg-black hover:bg-gray-800 text-white h-12 px-8"
            >
              {searching ? (
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 animate-spin" />
                  Searching...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Search className="w-4 h-4" />
                  Search
                </div>
              )}
            </Button>
          </div>

          {/* Filters Row */}
          <div className="flex items-center justify-between mt-4">
            <div className="flex items-center gap-3">
              <Filter className="w-4 h-4 text-gray-400" />
              <select
                value={selectedCourt}
                onChange={(e) => setSelectedCourt(e.target.value)}
                className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-black"
              >
                {courts.map((c) => <option key={c}>{c}</option>)}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-black"
              >
                {years.map((y) => <option key={y}>{y}</option>)}
              </select>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-black"
              >
                {caseTypes.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">Keyword</span>
                <Switch
                  checked={semanticSearch}
                  onCheckedChange={setSemanticSearch}
                />
                <span className={`text-xs font-medium ${semanticSearch ? "text-black" : "text-gray-500"}`}>
                  Semantic Search
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 mt-3">
            <Sparkles className="w-3 h-3 text-gray-400" />
            <span className="text-[11px] text-gray-400">
              Powered by Vector Embeddings — searches across Dubai Courts, Abu Dhabi Judicial Department, DIFC Courts & ADGM Courts
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Empty State */}
      {!searched && !searching && (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center mb-6">
            <Scale className="w-10 h-10 text-gray-300" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Search UAE Court Judgments</h3>
          <p className="text-sm text-gray-500 mb-8 text-center max-w-md">
            Enter a legal topic, case number, or legal principle to find relevant court judgments across UAE jurisdictions.
          </p>
          <div className="grid grid-cols-3 gap-3 max-w-2xl">
            {[
              { label: "Breach of construction contract", icon: Building2 },
              { label: "Non-compete clause enforcement", icon: Scale },
              { label: "Bank guarantee fraud exception", icon: Gavel },
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => { setQuery(item.label); handleSearch(item.label); }}
                className="flex items-center gap-2 p-3 rounded-md border border-gray-200 bg-white hover:border-black hover:shadow-sm transition-all text-left group"
              >
                <item.icon className="w-4 h-4 text-gray-400 group-hover:text-black transition-colors flex-shrink-0" />
                <span className="text-xs font-medium text-gray-600 group-hover:text-black">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Searching State */}
      {searching && (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <h3 className="text-lg font-semibold mb-2">Searching Judgments...</h3>
          <p className="text-sm text-gray-500">
            {semanticSearch ? "Running semantic vector search" : "Running keyword search"} across 42,318 indexed judgments
          </p>
        </div>
      )}

      {/* Results */}
      {searched && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-gray-900">{filteredResults.length} judgments found</h2>
              <span className="text-xs text-gray-400">for &ldquo;{query}&rdquo;</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <TrendingUp className="w-3.5 h-3.5" />
              Sorted by relevance
            </div>
          </div>

          <div className="space-y-3">
            {filteredResults.map((result) => (
              <Card key={result.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-[10px] font-mono shrink-0">
                          {result.caseNumber}
                        </Badge>
                        <span className="text-[10px] text-gray-400">{result.court}</span>
                        <span className="text-gray-300">·</span>
                        <span className="text-[10px] text-gray-400">{result.date}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-gray-900 leading-snug">
                        {result.caseName}
                      </h3>
                    </div>
                    <div className="ml-4 shrink-0">
                      <RelevanceBar score={result.relevance} />
                    </div>
                  </div>

                  <div
                    className="text-sm text-gray-600 leading-relaxed mb-3"
                    dangerouslySetInnerHTML={{
                      __html: highlightExcerpt(
                        expandedResult === result.id ? result.excerpt : result.excerpt.slice(0, 200) + "...",
                        result.highlightTerms
                      ),
                    }}
                  />

                  {result.excerpt.length > 200 && (
                    <button
                      onClick={() => setExpandedResult(expandedResult === result.id ? null : result.id)}
                      className="text-xs font-medium text-black hover:underline mb-3"
                    >
                      {expandedResult === result.id ? "Show less" : "Read full excerpt"}
                    </button>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 flex-wrap">
                      {result.tags.map((tag) => (
                        <button
                          key={tag}
                          onClick={() => { setQuery(tag); handleSearch(tag); }}
                          className="px-2 py-0.5 bg-gray-100 hover:bg-black hover:text-white text-gray-600 rounded text-[10px] font-medium transition-colors"
                        >
                          {tag}
                        </button>
                      ))}
                      <span className="text-[10px] text-gray-400 ml-1">{result.judges}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs gap-1.5 h-7"
                        onClick={() => { setQuery(`similar:${result.caseNumber}`); handleSearch(`similar:${result.caseNumber}`); }}
                      >
                        <Link2 className="w-3 h-3" />
                        Similar Judgments
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs gap-1.5 h-7">
                        <ExternalLink className="w-3 h-3" />
                        Full Text
                      </Button>
                    </div>
                  </div>

                  {expandedResult === result.id && (
                    <>
                      <Separator className="my-3" />
                      <div className="grid grid-cols-2 gap-4 text-xs">
                        <div className="p-2.5 rounded-lg bg-gray-50">
                          <div className="text-gray-400 font-medium uppercase tracking-wider mb-1">Plaintiff</div>
                          <div className="font-medium text-gray-700">{result.parties.plaintiff}</div>
                        </div>
                        <div className="p-2.5 rounded-lg bg-gray-50">
                          <div className="text-gray-400 font-medium uppercase tracking-wider mb-1">Defendant</div>
                          <div className="font-medium text-gray-700">{result.parties.defendant}</div>
                        </div>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {filteredResults.length === 0 && (
            <div className="text-center py-12 text-gray-400 text-sm">
              No judgments match your current filter criteria. Try broadening your filters.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
