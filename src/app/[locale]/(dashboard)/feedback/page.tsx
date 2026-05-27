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
  Star,
  Send,
  MessageSquare,
  BarChart3,
  TrendingUp,
  Eye,
  Mail,
  ThumbsUp,
  Clock,
  Users,
  ChevronLeft,
  X,
} from "lucide-react";

interface SurveyQuestion {
  question: string;
  rating: number;
  comment: string;
}

interface CompletedSurvey {
  id: string;
  client: string;
  clientAr: string;
  date: string;
  overallScore: number;
  caseRef: string;
  caseName: string;
  responses: SurveyQuestion[];
}

interface ActiveSurvey {
  id: string;
  client: string;
  clientAr: string;
  caseRef: string;
  sentDate: string;
  status: "Pending" | "Completed" | "Expired";
}

const activeSurveys: ActiveSurvey[] = [
  { id: "s1", client: "Mohammed Al Rashid", clientAr: "محمد الراشد", caseRef: "DC-COM-2026-04521", sentDate: "2026-05-18", status: "Pending" },
  { id: "s2", client: "Deyaar Development", clientAr: "ديار للتطوير", caseRef: "DC-RE-2026-00789", sentDate: "2026-05-15", status: "Pending" },
  { id: "s3", client: "Al Noor Insurance", clientAr: "النور للتأمين", caseRef: "AD-INS-2026-00891", sentDate: "2026-05-12", status: "Pending" },
];

const surveyTemplates = [
  {
    id: "t1",
    name: "Case Closure",
    questions: [
      "How satisfied are you with the overall outcome of your case?",
      "How would you rate the communication throughout the matter?",
      "Was the legal strategy explained clearly to you?",
      "How satisfied are you with the timeliness of case resolution?",
      "Would you recommend our firm to others?",
    ],
  },
  {
    id: "t2",
    name: "Mid-Matter Check",
    questions: [
      "How well are your expectations being met so far?",
      "How would you rate the responsiveness of your legal team?",
      "Are you kept informed about case developments promptly?",
      "How satisfied are you with the billing transparency?",
      "Do you feel your concerns are being addressed?",
    ],
  },
  {
    id: "t3",
    name: "General Satisfaction",
    questions: [
      "How would you rate your overall experience with our firm?",
      "How professional was the team handling your matter?",
      "How satisfied are you with the value for fees charged?",
      "How would you rate the accessibility of your assigned lawyer?",
      "How likely are you to engage our firm for future matters?",
    ],
  },
];

const completedSurveys: CompletedSurvey[] = [
  {
    id: "cs1", client: "Sarah Holdings LLC", clientAr: "سارة القابضة", date: "2026-05-10", overallScore: 5, caseRef: "DC-COM-2025-07100", caseName: "Corporate Restructuring",
    responses: [
      { question: "How satisfied are you with the overall outcome?", rating: 5, comment: "Excellent result. The team went above and beyond." },
      { question: "How would you rate the communication?", rating: 5, comment: "Always responsive and transparent." },
      { question: "Was the legal strategy explained clearly?", rating: 4, comment: "Clear, though some technical terms needed simplification." },
      { question: "How satisfied with timeliness?", rating: 5, comment: "Resolved faster than expected." },
      { question: "Would you recommend our firm?", rating: 5, comment: "Absolutely, already have." },
    ],
  },
  {
    id: "cs2", client: "Khalid Trading Co.", clientAr: "خالد للتجارة", date: "2026-05-08", overallScore: 4, caseRef: "DC-COM-2024-07821", caseName: "Trade Dispute Settlement",
    responses: [
      { question: "How satisfied are you with the overall outcome?", rating: 4, comment: "Good settlement, though we hoped for more." },
      { question: "How would you rate the communication?", rating: 4, comment: "Generally good, minor delays in email responses." },
      { question: "Was the legal strategy explained clearly?", rating: 5, comment: "Very thorough explanation at every stage." },
      { question: "How satisfied with timeliness?", rating: 4, comment: "Within reasonable timeframe." },
      { question: "Would you recommend our firm?", rating: 4, comment: "Yes, would recommend." },
    ],
  },
  {
    id: "cs3", client: "Noor Investments", clientAr: "نور للاستثمارات", date: "2026-05-05", overallScore: 5, caseRef: "DC-COM-2025-01456", caseName: "Investment Dispute",
    responses: [
      { question: "How satisfied are you with the overall outcome?", rating: 5, comment: "Won the judgment — extremely satisfied." },
      { question: "How would you rate the communication?", rating: 5, comment: "Outstanding. Weekly updates were appreciated." },
      { question: "Was the legal strategy explained clearly?", rating: 5, comment: "Crystal clear from day one." },
      { question: "How satisfied with timeliness?", rating: 4, comment: "Court delays were out of control, but team managed well." },
      { question: "Would you recommend our firm?", rating: 5, comment: "Without hesitation." },
    ],
  },
  {
    id: "cs4", client: "Emirates Steel Industries", clientAr: "الإمارات للصلب", date: "2026-04-28", overallScore: 3, caseRef: "DC-COM-2026-03187", caseName: "Contract Breach Claim",
    responses: [
      { question: "How satisfied are you with the overall outcome?", rating: 3, comment: "Still pending final resolution." },
      { question: "How would you rate the communication?", rating: 3, comment: "Could be more proactive with updates." },
      { question: "Was the legal strategy explained clearly?", rating: 4, comment: "Good explanation but needed follow-ups." },
      { question: "How satisfied with timeliness?", rating: 2, comment: "Taking longer than expected." },
      { question: "Would you recommend our firm?", rating: 3, comment: "Conditional — depending on final outcome." },
    ],
  },
  {
    id: "cs5", client: "Dubai Trade Co.", clientAr: "دبي للتجارة", date: "2026-04-20", overallScore: 5, caseRef: "DC-COM-2026-02345", caseName: "Commercial Fraud",
    responses: [
      { question: "How satisfied are you with the overall outcome?", rating: 5, comment: "Fraud claim was successful." },
      { question: "How would you rate the communication?", rating: 4, comment: "Good overall." },
      { question: "Was the legal strategy explained clearly?", rating: 5, comment: "Excellent briefings." },
      { question: "How satisfied with timeliness?", rating: 5, comment: "Swift action." },
      { question: "Would you recommend our firm?", rating: 5, comment: "Already referred two companies." },
    ],
  },
  {
    id: "cs6", client: "Al Mansoori Group", clientAr: "مجموعة المنصوري", date: "2026-04-15", overallScore: 4, caseRef: "DC-LAB-2026-00456", caseName: "Employment Dispute",
    responses: [
      { question: "How satisfied are you with the overall outcome?", rating: 4, comment: "Favorable settlement." },
      { question: "How would you rate the communication?", rating: 4, comment: "Regular updates." },
      { question: "Was the legal strategy explained clearly?", rating: 4, comment: "Good clarity." },
      { question: "How satisfied with timeliness?", rating: 4, comment: "Reasonable duration." },
      { question: "Would you recommend our firm?", rating: 5, comment: "Yes." },
    ],
  },
  {
    id: "cs7", client: "Gulf Properties LLC", clientAr: "الخليج للعقارات", date: "2026-04-10", overallScore: 4, caseRef: "DC-RE-2026-00123", caseName: "Property Transfer Dispute",
    responses: [
      { question: "How satisfied are you with the overall outcome?", rating: 4, comment: "Satisfactory resolution." },
      { question: "How would you rate the communication?", rating: 5, comment: "Excellent." },
      { question: "Was the legal strategy explained clearly?", rating: 4, comment: "Well explained." },
      { question: "How satisfied with timeliness?", rating: 3, comment: "Slightly delayed." },
      { question: "Would you recommend our firm?", rating: 4, comment: "Likely." },
    ],
  },
  {
    id: "cs8", client: "Fatima Al Hashimi", clientAr: "فاطمة الهاشمي", date: "2026-04-05", overallScore: 5, caseRef: "DC-LAB-2026-01952", caseName: "Wrongful Termination",
    responses: [
      { question: "How satisfied are you with the overall outcome?", rating: 5, comment: "Full compensation awarded." },
      { question: "How would you rate the communication?", rating: 5, comment: "Always available." },
      { question: "Was the legal strategy explained clearly?", rating: 5, comment: "Perfectly." },
      { question: "How satisfied with timeliness?", rating: 5, comment: "Very fast." },
      { question: "Would you recommend our firm?", rating: 5, comment: "To everyone I know." },
    ],
  },
];

const monthlyScores = [
  { month: "Dec", score: 4.1 },
  { month: "Jan", score: 4.3 },
  { month: "Feb", score: 4.0 },
  { month: "Mar", score: 4.5 },
  { month: "Apr", score: 4.2 },
  { month: "May", score: 4.6 },
];

const closedCaseClients = [
  { id: "c1", name: "Sarah Holdings LLC", caseRef: "DC-COM-2025-07100" },
  { id: "c2", name: "Khalid Trading Co.", caseRef: "DC-COM-2024-07821" },
  { id: "c3", name: "Al Mansoori Group", caseRef: "DC-LAB-2026-00456" },
  { id: "c4", name: "Gulf Properties LLC", caseRef: "DC-RE-2026-00123" },
];

export default function FeedbackPage() {
  const [viewingSurvey, setViewingSurvey] = useState<CompletedSurvey | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [selectedClient, setSelectedClient] = useState("");
  const [customMessage, setCustomMessage] = useState("");
  const [showTemplatePreview, setShowTemplatePreview] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const avgScore = completedSurveys.reduce((sum, s) => sum + s.overallScore, 0) / completedSurveys.length;
  const maxMonthlyScore = 5;

  const handleSend = () => {
    if (selectedClient && selectedTemplate) {
      setSent(true);
      setTimeout(() => {
        setSent(false);
        setSelectedClient("");
        setSelectedTemplate("");
        setCustomMessage("");
      }, 2000);
    }
  };

  const renderStars = (score: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`w-3.5 h-3.5 ${i < score ? "fill-amber-400 text-amber-400" : "text-gray-200"}`}
      />
    ));
  };

  if (viewingSurvey) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setViewingSurvey(null)} className="gap-1">
            <ChevronLeft className="w-4 h-4" /> Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Survey Response</h1>
            <p className="text-sm text-gray-500">
              {viewingSurvey.client} ({viewingSurvey.clientAr}) — {viewingSurvey.caseName}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-gray-500 mb-1">Overall Score</p>
              <div className="flex items-center gap-2">
                <p className="text-2xl font-bold">{viewingSurvey.overallScore}/5</p>
                <div className="flex">{renderStars(viewingSurvey.overallScore)}</div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-gray-500 mb-1">Case Reference</p>
              <p className="text-sm font-medium">{viewingSurvey.caseRef}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-gray-500 mb-1">Date Completed</p>
              <p className="text-sm font-medium">{viewingSurvey.date}</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Responses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {viewingSurvey.responses.map((r, i) => (
                <div key={i} className="p-4 rounded-md border">
                  <div className="flex items-start justify-between mb-2">
                    <p className="text-sm font-medium flex-1">{i + 1}. {r.question}</p>
                    <div className="flex items-center gap-1 shrink-0 ml-4">{renderStars(r.rating)}</div>
                  </div>
                  <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded">{r.comment}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {viewingSurvey.overallScore <= 3 && (
          <Card className="border-amber-200">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-amber-500" />
                <div>
                  <p className="text-sm font-medium">Low satisfaction — follow-up recommended</p>
                  <p className="text-xs text-gray-500">Draft a follow-up email to address concerns</p>
                </div>
              </div>
              <Button size="sm" className="bg-black hover:bg-gray-800 text-white gap-2">
                <Mail className="w-3.5 h-3.5" /> Draft Follow-up
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-black rounded-md flex items-center justify-center">
          <MessageSquare className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Client Feedback & Surveys</h1>
          <p className="text-sm text-gray-500">Collect satisfaction ratings after case closure</p>
        </div>
      </div>

      {/* Aggregate Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Average NPS</p>
            </div>
            <p className="text-2xl font-bold">8.4<span className="text-sm text-gray-400">/10</span></p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <ThumbsUp className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Satisfaction</p>
            </div>
            <p className="text-2xl font-bold">92%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Users className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Response Rate</p>
            </div>
            <p className="text-2xl font-bold">68%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Star className="w-4 h-4 text-gray-400" />
              <p className="text-xs text-gray-500">Top Themes</p>
            </div>
            <div className="flex flex-wrap gap-1 mt-1">
              <Badge variant="outline" className="text-[10px]">Communication</Badge>
              <Badge variant="outline" className="text-[10px]">Speed</Badge>
              <Badge variant="outline" className="text-[10px]">Professionalism</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Score Chart */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-gray-500" />
            Average Score by Month
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-3 h-36">
            {monthlyScores.map((d) => {
              const height = (d.score / maxMonthlyScore) * 100;
              return (
                <div key={d.month} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[10px] text-gray-400 tabular-nums">{d.score.toFixed(1)}</span>
                  <div className="w-full flex items-end justify-center" style={{ height: "100px" }}>
                    <div
                      className="w-full max-w-10 bg-black rounded-t transition-all"
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className="text-xs text-gray-500">{d.month}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-12 gap-6">
        {/* Active Surveys */}
        <div className="col-span-12 lg:col-span-7">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Send className="w-4 h-4 text-gray-500" />
                Active Surveys
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {activeSurveys.map((s) => (
                  <div key={s.id} className="flex items-center justify-between p-3 rounded-md border">
                    <div>
                      <p className="text-sm font-medium">{s.client} <span className="text-gray-400">({s.clientAr})</span></p>
                      <p className="text-xs text-gray-400">{s.caseRef} · Sent {s.sentDate}</p>
                    </div>
                    <Badge className={
                      s.status === "Pending" ? "bg-amber-100 text-amber-700" :
                      s.status === "Completed" ? "bg-emerald-100 text-emerald-700" :
                      "bg-gray-100 text-gray-500"
                    }>
                      {s.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Send Survey Form */}
        <div className="col-span-12 lg:col-span-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Mail className="w-4 h-4 text-gray-500" />
                Send Survey
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-600">Client (Closed Cases)</label>
                <Select value={selectedClient} onValueChange={(v) => setSelectedClient(v ?? "")}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select client..." />
                  </SelectTrigger>
                  <SelectContent>
                    {closedCaseClients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name} — {c.caseRef}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-600">Template</label>
                <Select value={selectedTemplate} onValueChange={(v) => setSelectedTemplate(v ?? "")}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select template..." />
                  </SelectTrigger>
                  <SelectContent>
                    {surveyTemplates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-600">Custom Message</label>
                <Input
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="Add a personal note..."
                />
              </div>
              <Button
                onClick={handleSend}
                disabled={!selectedClient || !selectedTemplate}
                className="w-full bg-black hover:bg-gray-800 text-white gap-2"
              >
                <Send className="w-4 h-4" />
                {sent ? "Sent!" : "Send Survey"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Survey Templates Preview */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Survey Templates</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {surveyTemplates.map((template) => (
              <div key={template.id} className="border rounded-md p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold">{template.name}</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs"
                    onClick={() => setShowTemplatePreview(showTemplatePreview === template.id ? null : template.id)}
                  >
                    <Eye className="w-3.5 h-3.5 mr-1" />
                    {showTemplatePreview === template.id ? "Hide" : "Preview"}
                  </Button>
                </div>
                <p className="text-xs text-gray-400 mb-2">{template.questions.length} questions · Rating 1-5 + open text</p>
                {showTemplatePreview === template.id && (
                  <div className="space-y-2 mt-3 pt-3 border-t">
                    {template.questions.map((q, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className="text-xs text-gray-300 w-4 shrink-0">{i + 1}.</span>
                        <p className="text-xs text-gray-600">{q}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Completed Surveys */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-gray-500" />
            Completed Surveys ({completedSurveys.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Client</th>
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Case</th>
                  <th className="text-center py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Score</th>
                  <th className="text-right py-2.5 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Action</th>
                </tr>
              </thead>
              <tbody>
                {completedSurveys.map((s) => (
                  <tr key={s.id} className="border-b last:border-b-0 hover:bg-gray-50">
                    <td className="py-3 px-3">
                      <p className="font-medium">{s.client}</p>
                      <p className="text-xs text-gray-400">{s.clientAr}</p>
                    </td>
                    <td className="py-3 px-3 tabular-nums text-gray-600">{s.date}</td>
                    <td className="py-3 px-3">
                      <p className="text-xs text-gray-600">{s.caseRef}</p>
                      <p className="text-xs text-gray-400">{s.caseName}</p>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-0.5">
                        {renderStars(s.overallScore)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setViewingSurvey(s)}
                        className="text-xs"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" /> View
                      </Button>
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
