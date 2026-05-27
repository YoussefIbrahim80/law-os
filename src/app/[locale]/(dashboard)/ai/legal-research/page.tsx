"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Search,
  BookOpen,
  Scale,
  FileText,
  MessageSquare,
  Clock,
  ExternalLink,
  Sparkles,
  ChevronRight,
  Star,
  TrendingUp,
  Library,
  Hash,
  Filter,
  Zap,
} from "lucide-react";

type ResultCategory = "statute" | "case" | "opinion";

interface ResearchResult {
  id: string;
  category: ResultCategory;
  title: string;
  source: string;
  articleNumber?: string;
  citation?: string;
  relevance: number;
  excerpt: string;
  date: string;
  jurisdiction: string;
  tags: string[];
}

const allResults: ResearchResult[] = [
  {
    id: "1",
    category: "statute",
    title: "UAE Civil Code — Contractual Obligations",
    source: "UAE Federal Law No. 5 of 1985",
    articleNumber: "Articles 246–271",
    relevance: 97,
    excerpt:
      "Article 246: The contract is the law of the contracting parties. It may not be revoked or modified except by mutual consent or for reasons permitted by law. Article 257: The contract must be performed in accordance with its contents, and in a manner consistent with the requirements of good faith. Article 267: When a contract is valid and binding, neither contracting party may unilaterally withdraw from it, except by mutual consent, order of the court, or by virtue of a provision of the law.",
    date: "1985 (Amended 2020)",
    jurisdiction: "UAE Federal",
    tags: ["Contract Law", "Obligations", "Good Faith"],
  },
  {
    id: "2",
    category: "statute",
    title: "UAE Labour Law — Employment Contracts & Termination",
    source: "UAE Federal Decree-Law No. 33 of 2021",
    articleNumber: "Articles 42–51",
    relevance: 94,
    excerpt:
      "Article 42: An employment contract may be terminated by mutual consent in writing. Article 43: Either party may terminate the contract for a legitimate reason, provided that the terminating party gives written notice of at least 30 days but not more than 90 days. Article 44: The employer may dismiss an employee without notice if the employee adopts a false identity, commits a fault causing substantial material loss, or violates workplace safety instructions. Article 51: End-of-service gratuity shall be calculated at 21 days' basic salary per year for the first five years and 30 days per year thereafter.",
    date: "February 2, 2022",
    jurisdiction: "UAE Federal",
    tags: ["Labour Law", "Termination", "Gratuity", "Employment"],
  },
  {
    id: "3",
    category: "statute",
    title: "UAE Commercial Transactions Law — Agency & Partnerships",
    source: "UAE Federal Law No. 18 of 1993",
    articleNumber: "Articles 203–233",
    relevance: 88,
    excerpt:
      "Article 203: A commercial agent is a person entrusted by a principal to conduct commercial transactions on his behalf. Article 211: The agent shall not delegate the agency to another person unless authorized by the principal. Article 218: If the agency is for a definite period, it may not be terminated before the expiry of such period except for a compelling reason, failing which the terminating party shall be liable for damages.",
    date: "1993 (Amended 2023)",
    jurisdiction: "UAE Federal",
    tags: ["Commercial Law", "Agency", "Partnership"],
  },
  {
    id: "4",
    category: "case",
    title: "Emirates Trading v. Gulf Contractors — Breach of Contract",
    source: "Dubai Court of Cassation",
    citation: "Case No. 234/2023",
    relevance: 95,
    excerpt:
      "The Court held that a delay exceeding 90 days in performing a contractual obligation constitutes a material breach entitling the aggrieved party to seek both specific performance and compensatory damages under Article 386 of the Civil Transactions Law. The Court further clarified that the burden of proving force majeure lies with the defaulting party, and mere commercial inconvenience does not satisfy the threshold of impossibility required under Article 273.",
    date: "June 14, 2023",
    jurisdiction: "Dubai",
    tags: ["Breach of Contract", "Material Breach", "Force Majeure"],
  },
  {
    id: "5",
    category: "case",
    title: "DIFC Investments Ltd v. Al Noor Holdings — Arbitration Enforcement",
    source: "DIFC Courts, Court of Appeal",
    citation: "CA-009/2024",
    relevance: 91,
    excerpt:
      "The DIFC Court of Appeal affirmed that arbitral awards rendered under DIAC Rules are enforceable within the DIFC, provided they comply with the New York Convention and DIFC Law No. 1 of 2008. The Court rejected the respondent's argument that the arbitral tribunal exceeded its jurisdiction, holding that the tribunal's interpretation of the arbitration clause was within the permissible scope of competence-competence under Article 23 of the DIAC Rules.",
    date: "March 22, 2024",
    jurisdiction: "DIFC",
    tags: ["Arbitration", "Enforcement", "DIAC", "New York Convention"],
  },
  {
    id: "6",
    category: "case",
    title: "National Bank of Fujairah v. Platinum Logistics — Guarantee Claims",
    source: "Abu Dhabi Court of Appeal",
    citation: "Case No. 187/2024",
    relevance: 87,
    excerpt:
      "The Court confirmed that a bank guarantee is an independent undertaking separate from the underlying contract between the principal and the beneficiary. The guarantor bank is obligated to pay upon presentation of compliant documents, regardless of any disputes between the parties to the underlying transaction. The Court also held that basic salary, for purposes of end-of-service gratuity calculation, excludes housing and transportation allowances.",
    date: "January 30, 2024",
    jurisdiction: "Abu Dhabi",
    tags: ["Bank Guarantee", "Independent Undertaking", "Financial Law"],
  },
  {
    id: "7",
    category: "opinion",
    title: "Legal Opinion on Non-Compete Clauses Under UAE Law",
    source: "Ministry of Human Resources — Advisory Opinion No. 47/2025",
    relevance: 92,
    excerpt:
      "Non-compete clauses are enforceable under Article 10 of Federal Decree-Law No. 33 of 2021, provided they are limited in time (not exceeding two years), geographical scope, and nature of work. Courts have consistently held that overly broad non-compete restrictions that effectively prevent an employee from earning a livelihood will be narrowed or struck down. Employers bear the burden of demonstrating that the restriction is necessary to protect legitimate business interests.",
    date: "April 15, 2025",
    jurisdiction: "UAE Federal",
    tags: ["Non-Compete", "Employment", "Restrictive Covenants"],
  },
  {
    id: "8",
    category: "opinion",
    title: "DIFC Authority Guidance on Data Protection Compliance",
    source: "DIFC Data Protection Commissioner — Guidance Note 2024/03",
    relevance: 85,
    excerpt:
      "All DIFC-registered entities processing personal data must comply with DIFC Law No. 5 of 2020 (Data Protection Law). Controllers must implement appropriate technical and organizational measures, including data protection impact assessments for high-risk processing activities. Cross-border data transfers are permitted only to jurisdictions with adequate data protection standards or where appropriate safeguards are in place.",
    date: "September 1, 2024",
    jurisdiction: "DIFC",
    tags: ["Data Protection", "Privacy", "DIFC", "Compliance"],
  },
  {
    id: "9",
    category: "opinion",
    title: "Advisory on Force Majeure Application Post-Pandemic",
    source: "UAE Federal Court System — Judicial Guidance Circular No. 12/2024",
    relevance: 83,
    excerpt:
      "The application of force majeure provisions requires proof of three elements: (1) the event was unforeseeable at the time of contracting, (2) the event was beyond the control of the affected party, and (3) the event rendered performance impossible (not merely more difficult or expensive). Pandemics that were known at the time of contract execution cannot constitute force majeure events for contracts entered into after March 2020.",
    date: "July 8, 2024",
    jurisdiction: "UAE Federal",
    tags: ["Force Majeure", "COVID-19", "Impossibility"],
  },
  {
    id: "10",
    category: "statute",
    title: "DIFC Contract Law — Formation and Validity",
    source: "DIFC Law No. 6 of 2004",
    articleNumber: "Articles 14–32",
    relevance: 82,
    excerpt:
      "Article 14: A contract is concluded by the mere agreement of the parties. Article 18: A contract may be concluded by accepting an offer or by conduct of the parties sufficient to show agreement. Article 27: A party who has negotiated or broken off negotiations in bad faith is liable for the losses caused to the other party. Article 32: Where a contract is void for mistake, either party may claim restitution.",
    date: "2004 (Amended 2024)",
    jurisdiction: "DIFC",
    tags: ["DIFC", "Contract Formation", "Common Law"],
  },
];

const recentSearches = [
  { query: "End-of-service gratuity calculation UAE", date: "May 21, 2026", results: 14 },
  { query: "DIFC arbitration enforcement", date: "May 20, 2026", results: 23 },
  { query: "UAE non-compete clause enforceability", date: "May 19, 2026", results: 18 },
  { query: "Property dispute limitation period Dubai", date: "May 18, 2026", results: 9 },
  { query: "Commercial agency termination UAE", date: "May 16, 2026", results: 21 },
];

const categoryConfig: Record<ResultCategory, { label: string; icon: typeof BookOpen; color: string }> = {
  statute: { label: "Statute", icon: BookOpen, color: "bg-blue-50 text-blue-700 border-blue-200" },
  case: { label: "Case Law", icon: Scale, color: "bg-purple-50 text-purple-700 border-purple-200" },
  opinion: { label: "Opinion", icon: MessageSquare, color: "bg-amber-50 text-amber-700 border-amber-200" },
};

function RelevanceBar({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-black rounded-full transition-all"
          style={{ width: `${score}%` }}
        />
      </div>
      <span className="text-xs font-medium text-gray-500">{score}%</span>
    </div>
  );
}

function ResultCard({ result, onSearch }: { result: ResearchResult; onSearch: (q: string) => void }) {
  const cfg = categoryConfig[result.category];
  const Icon = cfg.icon;

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
              result.category === "statute" ? "bg-blue-100 text-blue-700" :
              result.category === "case" ? "bg-purple-100 text-purple-700" :
              "bg-amber-100 text-amber-700"
            }`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-gray-900 leading-snug">{result.title}</h3>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="text-xs text-gray-500">{result.source}</span>
                {result.articleNumber && (
                  <>
                    <span className="text-gray-300">·</span>
                    <span className="text-xs font-mono text-gray-500">{result.articleNumber}</span>
                  </>
                )}
                {result.citation && (
                  <>
                    <span className="text-gray-300">·</span>
                    <span className="text-xs font-mono text-gray-500">{result.citation}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <RelevanceBar score={result.relevance} />
        </div>

        <p className="text-sm text-gray-600 leading-relaxed mb-3 line-clamp-3">
          {result.excerpt}
        </p>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className={`text-[10px] ${cfg.color}`}>{cfg.label}</Badge>
            <Badge variant="outline" className="text-[10px]">{result.jurisdiction}</Badge>
            <span className="text-[10px] text-gray-400">{result.date}</span>
          </div>
          <Button variant="outline" size="sm" className="text-xs gap-1.5 h-7">
            <ExternalLink className="w-3 h-3" />
            View Full Text
          </Button>
        </div>

        {result.tags.length > 0 && (
          <div className="flex items-center gap-1.5 mt-3 flex-wrap">
            {result.tags.map((tag) => (
              <button
                key={tag}
                onClick={() => onSearch(tag)}
                className="px-2 py-0.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded text-[10px] font-medium transition-colors"
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function LegalResearchPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<ResearchResult[]>([]);
  const [filterTab, setFilterTab] = useState("all");

  const handleSearch = (q?: string) => {
    const searchQuery = q || query.trim();
    if (!searchQuery) return;
    setQuery(searchQuery);
    setSearching(true);
    setSearched(false);

    setTimeout(() => {
      setResults(allResults);
      setSearching(false);
      setSearched(true);
    }, 1500);
  };

  const filteredResults = filterTab === "all"
    ? results
    : results.filter((r) =>
        filterTab === "statutes" ? r.category === "statute" :
        filterTab === "cases" ? r.category === "case" :
        r.category === "opinion"
      );

  const statutes = results.filter((r) => r.category === "statute").length;
  const cases = results.filter((r) => r.category === "case").length;
  const opinions = results.filter((r) => r.category === "opinion").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <Search className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Legal Research</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              Search UAE law — statutes, cases, and legal opinions
            </p>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleSearch(); }}
                placeholder="Research UAE law..."
                className="pl-10 h-11 bg-gray-50 border-gray-200 focus:bg-white text-sm"
              />
            </div>
            <Button
              onClick={() => handleSearch()}
              disabled={!query.trim() || searching}
              className="bg-black hover:bg-gray-800 text-white h-11 px-6"
            >
              {searching ? (
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 animate-spin" />
                  Searching...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  Research
                </div>
              )}
            </Button>
          </div>
          <div className="flex items-center gap-1.5 mt-2">
            <Sparkles className="w-3 h-3 text-gray-400" />
            <span className="text-[11px] text-gray-400">Powered by AI Embeddings — searches across UAE Federal Law, DIFC, ADGM, and Dubai Courts databases</span>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-12 gap-6">
        {/* Main Content */}
        <div className="col-span-9">
          {!searched && !searching && (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center mb-6">
                <Library className="w-10 h-10 text-gray-300" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Search UAE Legal Database</h3>
              <p className="text-sm text-gray-500 mb-8 text-center max-w-md">
                Enter a legal topic, article reference, or case citation to find relevant statutes, case precedents, and legal opinions.
              </p>
              <div className="grid grid-cols-3 gap-3 max-w-xl">
                {[
                  { label: "Contract breach remedies UAE", icon: FileText },
                  { label: "Labour termination rights", icon: Scale },
                  { label: "DIFC arbitration enforcement", icon: BookOpen },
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

          {searching && (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-16 h-16 bg-black rounded-lg flex items-center justify-center mb-6 animate-pulse">
                <Sparkles className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Researching...</h3>
              <p className="text-sm text-gray-500">Searching across UAE legal databases for &ldquo;{query}&rdquo;</p>
            </div>
          )}

          {searched && (
            <div className="space-y-4">
              {/* Results Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-gray-900">{results.length} results found</h2>
                  <span className="text-xs text-gray-400">for &ldquo;{query}&rdquo;</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Sorted by relevance
                </div>
              </div>

              {/* Filter Tabs */}
              <Tabs value={filterTab} onValueChange={setFilterTab}>
                <TabsList>
                  <TabsTrigger value="all">
                    <Filter className="w-3.5 h-3.5 me-1.5" />
                    All ({results.length})
                  </TabsTrigger>
                  <TabsTrigger value="statutes">
                    <BookOpen className="w-3.5 h-3.5 me-1.5" />
                    Statutes ({statutes})
                  </TabsTrigger>
                  <TabsTrigger value="cases">
                    <Scale className="w-3.5 h-3.5 me-1.5" />
                    Cases ({cases})
                  </TabsTrigger>
                  <TabsTrigger value="opinions">
                    <MessageSquare className="w-3.5 h-3.5 me-1.5" />
                    Opinions ({opinions})
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              {/* Results List */}
              <div className="space-y-3">
                {filteredResults.map((result) => (
                  <ResultCard key={result.id} result={result} onSearch={handleSearch} />
                ))}
              </div>

              {filteredResults.length === 0 && (
                <div className="text-center py-12 text-gray-400 text-sm">
                  No results matching this filter.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="col-span-3 space-y-4">
          {searched && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider">Search Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-blue-50">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-medium text-blue-700">Statutes</span>
                  </div>
                  <span className="text-sm font-bold text-blue-700">{statutes}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-purple-50">
                  <div className="flex items-center gap-2">
                    <Scale className="w-4 h-4 text-purple-600" />
                    <span className="text-sm font-medium text-purple-700">Cases</span>
                  </div>
                  <span className="text-sm font-bold text-purple-700">{cases}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-amber-600" />
                    <span className="text-sm font-medium text-amber-700">Opinions</span>
                  </div>
                  <span className="text-sm font-bold text-amber-700">{opinions}</span>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <Clock className="w-3.5 h-3.5" />
                Recent Searches
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="max-h-[400px]">
                <div className="px-4 pb-4 space-y-1">
                  {recentSearches.map((item, i) => (
                    <button
                      key={i}
                      onClick={() => { setQuery(item.query); handleSearch(item.query); }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-50 transition-colors text-left group"
                    >
                      <Search className="w-3.5 h-3.5 text-gray-300 group-hover:text-black flex-shrink-0 transition-colors" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-gray-700 group-hover:text-black truncate transition-colors">{item.query}</div>
                        <div className="flex items-center gap-2 text-[10px] text-gray-400">
                          <span>{item.date}</span>
                          <span>·</span>
                          <span>{item.results} results</span>
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-black flex-shrink-0 transition-colors" />
                    </button>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <Star className="w-3.5 h-3.5" />
                Popular Topics
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Contract Breach",
                  "Labour Rights",
                  "Property Disputes",
                  "Arbitration",
                  "Company Formation",
                  "Visa & Immigration",
                  "Insurance Claims",
                  "Banking Law",
                  "IP Protection",
                  "Criminal Defense",
                ].map((topic) => (
                  <button
                    key={topic}
                    onClick={() => { setQuery(topic); handleSearch(topic); }}
                    className="px-2.5 py-1 bg-gray-100 hover:bg-black hover:text-white text-gray-600 rounded-md text-xs font-medium transition-colors"
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
