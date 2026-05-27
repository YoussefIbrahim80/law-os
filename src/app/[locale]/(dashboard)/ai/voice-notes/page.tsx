"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Mic,
  Square,
  Play,
  Save,
  Clock,
  FileText,
  Languages,
  CheckCircle,
  Volume2,
  BarChart3,
  Edit3,
  ArrowRightLeft,
  Loader2,
  Folder,
} from "lucide-react";

const dummyCases = [
  { id: "1", label: "COM-2026-03421 — Breach of Supply Agreement" },
  { id: "2", label: "CIV-2026-01892 — Construction Defects" },
  { id: "3", label: "LAB-2025-08734 — End-of-Service Benefits" },
  { id: "4", label: "COM-2025-11290 — Partnership Dissolution" },
  { id: "5", label: "RE-2026-00456 — Off-Plan Property Cancellation" },
];

const noteTypes = [
  "Hearing Notes",
  "Meeting Notes",
  "Case Notes",
  "General",
] as const;

const englishTranscript = `The hearing commenced at 10:15 AM before Judge Khalid Al Suwaidi at the Dubai Court of First Instance, Chamber 7.

The claimant's counsel presented the expert report dated April 15, 2026, confirming the defendant's breach of the supply agreement under Article 269 of the UAE Civil Transactions Law. The report details AED 2.3 million in damages from delayed shipments between January and March 2026.

The defendant's counsel objected to the admissibility of the expert report on procedural grounds, citing Article 83 of the Evidence Law. The court overruled the objection and admitted the report into evidence.

The defendant's counsel then requested an adjournment of 21 days to review the expert report and prepare a counter-submission. The court granted the request and scheduled the next hearing for June 18, 2026.

Action items: File a supplementary memo by June 4, submit additional shipping records, and notify the client of the extended timeline.`;

const arabicTranscript = `بدأت الجلسة في الساعة 10:15 صباحاً أمام القاضي خالد السويدي في محكمة دبي الابتدائية، الدائرة السابعة.

قدّم محامي المدعي تقرير الخبير المؤرخ 15 أبريل 2026، والذي يؤكد إخلال المدعى عليه باتفاقية التوريد بموجب المادة 269 من قانون المعاملات المدنية الإماراتي. يوضح التقرير أضراراً بقيمة 2.3 مليون درهم ناتجة عن تأخير الشحنات بين يناير ومارس 2026.

اعترض محامي المدعى عليه على قبول تقرير الخبير من الناحية الإجرائية، مستنداً إلى المادة 83 من قانون الإثبات. رفضت المحكمة الاعتراض وقبلت التقرير كدليل.

طلب محامي المدعى عليه تأجيل الجلسة لمدة 21 يوماً لمراجعة تقرير الخبير وإعداد رد. وافقت المحكمة على الطلب وحددت موعد الجلسة القادمة في 18 يونيو 2026.

المهام المطلوبة: تقديم مذكرة تكميلية بحلول 4 يونيو، وتقديم سجلات الشحن الإضافية، وإبلاغ الموكل بالجدول الزمني الممتد.`;

type RecordingState = "idle" | "recording" | "transcribing" | "done";

interface PastRecording {
  id: string;
  date: string;
  duration: string;
  language: "English" | "Arabic";
  caseAssigned: string;
  noteType: string;
  preview: string;
}

const pastRecordings: PastRecording[] = [
  {
    id: "1",
    date: "May 20, 2026",
    duration: "4:32",
    language: "English",
    caseAssigned: "COM-2026-03421 — Breach of Supply Agreement",
    noteType: "Hearing Notes",
    preview: "The hearing commenced at 10:15 AM before Judge Khalid Al Suwaidi at the Dubai Court of First Instance...",
  },
  {
    id: "2",
    date: "May 18, 2026",
    duration: "6:18",
    language: "Arabic",
    caseAssigned: "CIV-2026-01892 — Construction Defects",
    noteType: "Meeting Notes",
    preview: "بدأ الاجتماع مع الموكل في الساعة الثانية ظهراً لمناقشة تقرير المهندس الاستشاري حول عيوب البناء...",
  },
  {
    id: "3",
    date: "May 14, 2026",
    duration: "3:45",
    language: "English",
    caseAssigned: "LAB-2025-08734 — End-of-Service Benefits",
    noteType: "Case Notes",
    preview: "Reviewed the employment contract dated March 2019. The gratuity calculation appears incorrect per Article 132...",
  },
  {
    id: "4",
    date: "May 10, 2026",
    duration: "5:12",
    language: "Arabic",
    caseAssigned: "COM-2025-11290 — Partnership Dissolution",
    noteType: "Hearing Notes",
    preview: "قدم محامي المدعي المذكرة التكميلية المتضمنة كشوف الحسابات البنكية للشراكة خلال الفترة من 2023 إلى 2025...",
  },
  {
    id: "5",
    date: "May 5, 2026",
    duration: "2:58",
    language: "English",
    caseAssigned: "RE-2026-00456 — Off-Plan Property Cancellation",
    noteType: "General",
    preview: "Quick note on the property inspection results. The developer has not met the completion deadline per SPA clause 7.2...",
  },
  {
    id: "6",
    date: "Apr 28, 2026",
    duration: "7:22",
    language: "Arabic",
    caseAssigned: "COM-2026-03421 — Breach of Supply Agreement",
    noteType: "Meeting Notes",
    preview: "تمت مناقشة استراتيجية الدفاع مع الفريق القانوني وتحديد المستندات المطلوبة لجلسة الاستماع القادمة...",
  },
];

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

function WaveformBars({ active, barCount = 32 }: { active?: boolean; barCount?: number }) {
  return (
    <div className="flex items-end justify-center gap-[2px] h-10">
      {Array.from({ length: barCount }).map((_, i) => (
        <div
          key={i}
          className={`w-[3px] rounded-sm origin-bottom ${
            active ? "bg-black" : "bg-gray-200"
          }`}
          style={
            active
              ? {
                  animation: "waveform-bounce 0.6s ease-in-out infinite alternate",
                  animationDelay: `${(i % 8) * 0.08}s`,
                  height: "4px",
                }
              : {
                  height: `${Math.max(3, Math.sin(i * 0.6) * 16 + 16)}px`,
                }
          }
        />
      ))}
    </div>
  );
}

function StaticWaveform() {
  return (
    <div className="flex items-center gap-[1.5px] h-6 w-28">
      {Array.from({ length: 24 }).map((_, i) => (
        <div
          key={i}
          className="w-[2px] bg-gray-300 rounded-sm"
          style={{ height: `${Math.max(15, Math.sin(i * 0.7) * 50 + 50)}%` }}
        />
      ))}
    </div>
  );
}

export default function VoiceNotesPage() {
  const [language, setLanguage] = useState<"en" | "ar">("en");
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [selectedCase, setSelectedCase] = useState("");
  const [selectedNoteType, setSelectedNoteType] = useState("");
  const [saved, setSaved] = useState(false);
  const [editingRecordingId, setEditingRecordingId] = useState<string | null>(null);
  const [reassigningRecordingId, setReassigningRecordingId] = useState<string | null>(null);

  useEffect(() => {
    if (recordingState !== "recording") return;
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [recordingState]);

  const handleStartRecording = useCallback(() => {
    setRecordingState("recording");
    setSeconds(0);
    setTranscript("");
    setSelectedCase("");
    setSelectedNoteType("");
    setSaved(false);
  }, []);

  const handleStopRecording = useCallback(() => {
    setRecordingState("transcribing");
    setTimeout(() => {
      setTranscript(language === "en" ? englishTranscript : arabicTranscript);
      setRecordingState("done");
    }, 2200);
  }, [language]);

  const handleSave = useCallback(() => {
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }, []);

  const handleNewRecording = useCallback(() => {
    setRecordingState("idle");
    setSeconds(0);
    setTranscript("");
    setSelectedCase("");
    setSelectedNoteType("");
    setSaved(false);
  }, []);

  return (
    <>
      <style>{`
        @keyframes waveform-bounce {
          0% { height: 4px; }
          100% { height: 32px; }
        }
        @keyframes transcribe-pulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 1; }
        }
      `}</style>

      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-black rounded flex items-center justify-center">
              <Mic className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold">AI Voice-to-Text</h1>
                <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                  BETA
                </Badge>
              </div>
              <p className="text-sm text-gray-500">
                Record hearing notes by voice and transcribe with AI
              </p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-gray-100 rounded flex items-center justify-center">
                  <Mic className="w-4 h-4 text-gray-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">48</p>
                  <p className="text-xs text-gray-500">Total Recordings</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-gray-100 rounded flex items-center justify-center">
                  <Clock className="w-4 h-4 text-gray-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">312</p>
                  <p className="text-xs text-gray-500">Minutes Transcribed</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-gray-100 rounded flex items-center justify-center">
                  <Folder className="w-4 h-4 text-gray-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">14</p>
                  <p className="text-xs text-gray-500">Cases Covered</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recording Area */}
        <Card>
          <CardContent className="py-10">
            <div className="flex flex-col items-center">
              {/* Language Selector */}
              <div className="flex items-center gap-2 mb-8">
                <Languages className="w-4 h-4 text-gray-500" />
                <div className="flex rounded border overflow-hidden">
                  <button
                    onClick={() => setLanguage("en")}
                    className={`px-4 py-1.5 text-sm font-medium transition-colors ${
                      language === "en"
                        ? "bg-black text-white"
                        : "bg-white text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    English
                  </button>
                  <button
                    onClick={() => setLanguage("ar")}
                    className={`px-4 py-1.5 text-sm font-medium transition-colors ${
                      language === "ar"
                        ? "bg-black text-white"
                        : "bg-white text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    العربية
                  </button>
                </div>
              </div>

              {/* Idle State */}
              {recordingState === "idle" && (
                <>
                  <button
                    onClick={handleStartRecording}
                    className="w-24 h-24 rounded-full bg-black hover:bg-gray-800 flex items-center justify-center transition-colors"
                  >
                    <Mic className="w-10 h-10 text-white" />
                  </button>
                  <p className="mt-5 text-sm text-gray-500">
                    Click the microphone to start recording
                  </p>
                </>
              )}

              {/* Recording State */}
              {recordingState === "recording" && (
                <>
                  <div className="relative">
                    <div className="absolute inset-0 -m-3 rounded-full bg-red-100 animate-ping opacity-30" />
                    <div className="absolute inset-0 -m-1.5 rounded-full bg-red-100 animate-pulse opacity-50" />
                    <button
                      onClick={handleStopRecording}
                      className="relative w-24 h-24 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center transition-colors"
                    >
                      <Square className="w-8 h-8 text-white" />
                    </button>
                  </div>
                  <div className="mt-5 flex flex-col items-center gap-1.5">
                    <p className="text-sm font-medium text-red-600 flex items-center gap-2">
                      <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse" />
                      Recording
                    </p>
                    <p className="text-2xl font-mono font-bold tabular-nums">
                      {formatTime(seconds)}
                    </p>
                    <p className="text-xs text-gray-400">Click the stop button to finish</p>
                  </div>
                  <div className="mt-6 w-72">
                    <WaveformBars active />
                  </div>
                </>
              )}

              {/* Transcribing State */}
              {recordingState === "transcribing" && (
                <>
                  <div className="w-24 h-24 rounded-full bg-gray-100 flex items-center justify-center">
                    <Loader2 className="w-10 h-10 text-black animate-spin" />
                  </div>
                  <div className="mt-5 flex flex-col items-center gap-2">
                    <p className="text-sm font-medium text-gray-700">Transcribing audio...</p>
                    <div className="flex gap-1">
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className="w-2 h-2 rounded-full bg-black"
                          style={{
                            animation: "transcribe-pulse 1.2s ease-in-out infinite",
                            animationDelay: `${i * 0.3}s`,
                          }}
                        />
                      ))}
                    </div>
                    <p className="text-xs text-gray-400">
                      Processing {formatTime(seconds)} of audio
                    </p>
                  </div>
                </>
              )}

              {/* Done State — prompt to scroll down */}
              {recordingState === "done" && (
                <>
                  <div className="w-24 h-24 rounded-full bg-gray-50 border-2 border-black flex items-center justify-center">
                    <CheckCircle className="w-10 h-10 text-black" />
                  </div>
                  <div className="mt-5 flex flex-col items-center gap-1.5">
                    <p className="text-sm font-medium text-gray-900 flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4" />
                      Transcription ready
                    </p>
                    <p className="text-xs text-gray-400">
                      {formatTime(seconds)} recorded — Review and save below
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4 text-xs"
                    onClick={handleNewRecording}
                  >
                    New Recording
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Transcription Result */}
        {recordingState === "done" && transcript && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="w-5 h-5 text-gray-500" />
                  Transcription Result
                </CardTitle>
                <Badge className="bg-gray-100 text-gray-700 text-xs rounded">
                  Confidence: 94%
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <textarea
                className="w-full min-h-[220px] p-4 border rounded text-sm leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-black/20"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                dir={language === "ar" ? "rtl" : "ltr"}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1.5 block">
                    Assign to Case
                  </label>
                  <select
                    className="w-full h-9 px-3 border rounded text-sm bg-white focus:outline-none focus:ring-2 focus:ring-black/20"
                    value={selectedCase}
                    onChange={(e) => setSelectedCase(e.target.value)}
                  >
                    <option value="">Select a case...</option>
                    {dummyCases.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1.5 block">
                    Note Type
                  </label>
                  <select
                    className="w-full h-9 px-3 border rounded text-sm bg-white focus:outline-none focus:ring-2 focus:ring-black/20"
                    value={selectedNoteType}
                    onChange={(e) => setSelectedNoteType(e.target.value)}
                  >
                    <option value="">Select type...</option>
                    {noteTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <Button
                  onClick={handleSave}
                  className="gap-2 bg-black hover:bg-gray-800 text-white rounded"
                  disabled={saved || !selectedCase || !selectedNoteType}
                >
                  {saved ? (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      Saved to Case
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Save &amp; Attach to Case
                    </>
                  )}
                </Button>
                {saved && (
                  <span className="text-xs text-emerald-600">
                    Note attached successfully
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Past Recordings */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-5 h-5 text-gray-500" />
                Past Recordings
              </CardTitle>
              <Badge variant="outline" className="text-xs rounded">
                {pastRecordings.length} recordings
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="divide-y">
              {pastRecordings.map((rec) => (
                <div key={rec.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start gap-4">
                    {/* Play button */}
                    <button className="w-9 h-9 rounded-full bg-black flex items-center justify-center flex-shrink-0 hover:bg-gray-800 transition-colors mt-0.5">
                      <Play className="w-3.5 h-3.5 text-white ml-0.5" />
                    </button>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-gray-900 truncate">
                          {rec.caseAssigned}
                        </span>
                        <Badge variant="outline" className="text-[10px] rounded">
                          {rec.language}
                        </Badge>
                        <Badge className="bg-gray-100 text-gray-600 text-[10px] rounded">
                          {rec.noteType}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-gray-500">{rec.date}</span>
                        <span className="text-gray-300">·</span>
                        <span className="text-xs text-gray-500 flex items-center gap-1">
                          <Volume2 className="w-3 h-3" />
                          {rec.duration}
                        </span>
                      </div>
                      <p
                        className="text-xs text-gray-400 mt-1.5 line-clamp-1"
                        dir={rec.language === "Arabic" ? "rtl" : "ltr"}
                      >
                        {rec.preview}
                      </p>
                    </div>

                    {/* Waveform */}
                    <div className="hidden md:block flex-shrink-0 mt-1">
                      <StaticWaveform />
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 flex-shrink-0 mt-0.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs text-gray-500"
                        onClick={() =>
                          setEditingRecordingId(
                            editingRecordingId === rec.id ? null : rec.id
                          )
                        }
                      >
                        <Edit3 className="w-3 h-3 mr-1" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs text-gray-500"
                        onClick={() =>
                          setReassigningRecordingId(
                            reassigningRecordingId === rec.id ? null : rec.id
                          )
                        }
                      >
                        <ArrowRightLeft className="w-3 h-3 mr-1" />
                        Re-assign
                      </Button>
                    </div>
                  </div>

                  {/* Inline edit transcription */}
                  {editingRecordingId === rec.id && (
                    <div className="mt-3 ml-13 pl-13">
                      <textarea
                        className="w-full min-h-[100px] p-3 border rounded text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-black/20"
                        defaultValue={rec.preview}
                        dir={rec.language === "Arabic" ? "rtl" : "ltr"}
                      />
                      <div className="flex gap-2 mt-2">
                        <Button size="sm" className="h-7 text-xs bg-black hover:bg-gray-800 rounded">
                          Save Changes
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs rounded"
                          onClick={() => setEditingRecordingId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Inline re-assign case */}
                  {reassigningRecordingId === rec.id && (
                    <div className="mt-3 ml-13 pl-13">
                      <div className="flex items-end gap-3">
                        <div className="flex-1">
                          <label className="text-xs font-medium text-gray-500 mb-1 block">
                            Re-assign to Case
                          </label>
                          <select className="w-full h-8 px-3 border rounded text-xs bg-white focus:outline-none focus:ring-2 focus:ring-black/20">
                            {dummyCases.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <Button size="sm" className="h-8 text-xs bg-black hover:bg-gray-800 rounded">
                          Update
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs rounded"
                          onClick={() => setReassigningRecordingId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
