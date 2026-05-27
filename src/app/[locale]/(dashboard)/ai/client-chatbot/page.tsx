"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  MessageCircle,
  Send,
  Bot,
  User,
  Globe,
  Settings,
  Shield,
  Eye,
  CheckCircle,
  Clock,
  MessageSquare,
  Sparkles,
  Phone,
  Wifi,
  Battery,
} from "lucide-react";

interface ChatMessage {
  id: number;
  sender: "client" | "ai";
  text: string;
  timestamp: string;
}

const initialMessages: ChatMessage[] = [
  {
    id: 1,
    sender: "client",
    text: "What is the status of my case?",
    timestamp: "10:23 AM",
  },
  {
    id: 2,
    sender: "ai",
    text: "Your case #2024/001 (Property Dispute — Al Barsha Villa) is currently Active. The next hearing is scheduled for June 15, 2025 at Dubai Courts, Hall 3. Your assigned advocate is Mr. Ahmed Al Rashidi.",
    timestamp: "10:23 AM",
  },
  {
    id: 3,
    sender: "client",
    text: "When was the last update?",
    timestamp: "10:24 AM",
  },
  {
    id: 4,
    sender: "ai",
    text: "The last activity was on May 20, 2025 when a document titled \"Expert Valuation Report\" was uploaded by your lawyer, Fatima Al Hashimi. Before that, a hearing memo was filed on May 12, 2025.",
    timestamp: "10:24 AM",
  },
];

const dummyResponses = [
  "Based on your case records, you have 2 active cases. Case #2024/001 (Property Dispute) has a hearing on June 15, and Case #2024/007 (Contract Review) is awaiting document submission from the opposing party. Would you like details on either?",
  "Your latest invoice (INV-2025-0034) for AED 15,000 was issued on May 1, 2025 for legal consultation fees. The payment status shows as \"Pending\". You can pay through the secure portal link sent to your registered email.",
  "I can see that 3 documents are currently pending your review: (1) Settlement Offer Draft, (2) Power of Attorney form, and (3) Court Submission Summary. Please log in to the document portal to review and sign them.",
  "Your advocate, Fatima Al Hashimi, is available for consultation on weekdays between 9 AM and 5 PM (GST). You can request a callback through this chat, or schedule a meeting via the appointments section in your portal.",
  "I understand your concern. Let me connect you with a team member who can provide more details. A callback has been requested and you should expect a call within 2 business hours during office hours (Sun-Thu, 9 AM - 5 PM GST).",
];

const allowedTopics = [
  { label: "Case Status Updates", enabled: true },
  { label: "Hearing Dates & Schedules", enabled: true },
  { label: "Document Upload Status", enabled: true },
  { label: "Invoice & Payment Info", enabled: true },
  { label: "Advocate Contact Details", enabled: false },
  { label: "Legal Advice (Restricted)", enabled: false },
];

export default function ClientChatbotPage() {
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [newMessage, setNewMessage] = useState("");
  const [language, setLanguage] = useState<"en" | "ar">("en");
  const [chatEnabled, setChatEnabled] = useState(true);
  const [responseStyle, setResponseStyle] = useState<"formal" | "friendly">("formal");
  const [topics, setTopics] = useState(allowedTopics);
  const [responseIndex, setResponseIndex] = useState(0);

  const handleSend = () => {
    if (!newMessage.trim()) return;

    const clientMsg: ChatMessage = {
      id: messages.length + 1,
      sender: "client",
      text: newMessage,
      timestamp: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }),
    };

    const aiResponse: ChatMessage = {
      id: messages.length + 2,
      sender: "ai",
      text: dummyResponses[responseIndex % dummyResponses.length],
      timestamp: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }),
    };

    setMessages((prev) => [...prev, clientMsg, aiResponse]);
    setNewMessage("");
    setResponseIndex((prev) => prev + 1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const toggleTopic = (index: number) => {
    setTopics((prev) =>
      prev.map((t, i) => (i === index ? { ...t, enabled: !t.enabled } : t))
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
            <MessageCircle className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">AI Client Portal Chatbot</h1>
              <Badge className="bg-black text-white text-[10px] px-1.5 py-0 rounded font-medium">
                BETA
              </Badge>
            </div>
            <p className="text-sm text-gray-500">
              AI-powered chatbot for client self-service case inquiries
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5">
            <div className={`w-2 h-2 rounded-full ${chatEnabled ? "bg-emerald-500" : "bg-gray-400"}`} />
            {chatEnabled ? "Live" : "Offline"}
          </Badge>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold">1,247</div>
            <div className="text-xs text-gray-500 mt-1">Total Conversations</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-emerald-600">94%</div>
            <div className="text-xs text-gray-500 mt-1">Resolution Rate</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold">1.2s</div>
            <div className="text-xs text-gray-500 mt-1">Avg Response Time</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold">4.7<span className="text-sm font-normal text-gray-400">/5</span></div>
            <div className="text-xs text-gray-500 mt-1">Client Satisfaction</div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content: Chat Widget + Settings */}
      <div className="grid grid-cols-12 gap-6">
        {/* Chat Widget (Phone Frame) */}
        <div className="col-span-5 flex flex-col items-center">
          <div className="mb-3 flex items-center gap-2">
            <Eye className="w-4 h-4 text-gray-400" />
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Client sees this
            </span>
          </div>

          {/* Phone Frame */}
          <div className="w-full max-w-sm mx-auto">
            <div className="bg-black rounded-[2.5rem] p-3 shadow-2xl">
              <div className="bg-white rounded-[2rem] overflow-hidden">
                {/* Phone Status Bar */}
                <div className="bg-black px-6 pt-3 pb-2 flex items-center justify-between">
                  <span className="text-white text-xs font-medium">9:41</span>
                  <div className="flex items-center gap-1.5">
                    <Wifi className="w-3.5 h-3.5 text-white" />
                    <Battery className="w-4 h-4 text-white" />
                  </div>
                </div>

                {/* Chat Header */}
                <div className="bg-black px-4 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                      <Bot className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="text-white text-sm font-semibold">E-Case Legal Assistant</div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span className="text-gray-400 text-[10px]">Online • Powered by AI</span>
                      </div>
                    </div>
                    <button
                      className="px-2 py-1 rounded-md bg-white/10 text-white text-[10px] font-medium"
                      onClick={() => setLanguage(language === "en" ? "ar" : "en")}
                    >
                      <Globe className="w-3.5 h-3.5 inline me-1" />
                      {language === "en" ? "عربي" : "EN"}
                    </button>
                  </div>
                </div>

                {/* Chat Messages */}
                <div className="h-[400px] overflow-y-auto p-4 space-y-3 bg-gray-50">
                  {/* System Message */}
                  <div className="flex justify-center">
                    <span className="text-[10px] text-gray-400 bg-white px-3 py-1 rounded-full shadow-sm">
                      {language === "en" ? "Today" : "اليوم"}
                    </span>
                  </div>

                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.sender === "client" ? "justify-end" : "justify-start"}`}
                    >
                      <div className={`max-w-[80%] ${msg.sender === "client" ? "order-2" : ""}`}>
                        {msg.sender === "ai" && (
                          <div className="flex items-center gap-1.5 mb-1">
                            <Bot className="w-3 h-3 text-gray-400" />
                            <span className="text-[10px] text-gray-400">AI Assistant</span>
                          </div>
                        )}
                        <div
                          className={`px-3.5 py-2.5 rounded-lg text-sm leading-relaxed ${
                            msg.sender === "client"
                              ? "bg-black text-white rounded-br-md"
                              : "bg-white text-gray-800 rounded-bl-md shadow-sm border"
                          }`}
                          dir={language === "ar" ? "rtl" : "ltr"}
                        >
                          {msg.text}
                        </div>
                        <div
                          className={`text-[10px] text-gray-400 mt-1 ${
                            msg.sender === "client" ? "text-right" : "text-left"
                          }`}
                        >
                          {msg.timestamp}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Chat Input */}
                <div className="p-3 bg-white border-t">
                  <div className="flex items-center gap-2">
                    <Input
                      placeholder={language === "en" ? "Type a message..." : "...اكتب رسالة"}
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="rounded-full text-sm h-9"
                      dir={language === "ar" ? "rtl" : "ltr"}
                    />
                    <Button
                      size="icon"
                      className="rounded-full h-9 w-9 bg-[#000000] hover:bg-[#111111] flex-shrink-0"
                      onClick={handleSend}
                      disabled={!newMessage.trim()}
                    >
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 mt-2">
                    <Shield className="w-3 h-3 text-gray-300" />
                    <span className="text-[9px] text-gray-400">End-to-end encrypted • PDPL compliant</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Settings Panel */}
        <div className="col-span-7 space-y-6">
          {/* Chatbot Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Settings className="w-5 h-5 text-gray-500" />
                Chatbot Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Enable Chatbot</div>
                  <div className="text-xs text-gray-500">Toggle the client-facing chatbot on or off</div>
                </div>
                <Switch checked={chatEnabled} onCheckedChange={setChatEnabled} />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Response Language</div>
                  <div className="text-xs text-gray-500">Primary language for AI responses</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant={language === "en" ? "default" : "outline"}
                    size="sm"
                    className={language === "en" ? "bg-black hover:bg-gray-800 text-white" : ""}
                    onClick={() => setLanguage("en")}
                  >
                    English
                  </Button>
                  <Button
                    variant={language === "ar" ? "default" : "outline"}
                    size="sm"
                    className={language === "ar" ? "bg-black hover:bg-gray-800 text-white" : ""}
                    onClick={() => setLanguage("ar")}
                  >
                    العربية
                  </Button>
                </div>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Response Style</div>
                  <div className="text-xs text-gray-500">Tone used in AI-generated responses</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant={responseStyle === "formal" ? "default" : "outline"}
                    size="sm"
                    className={responseStyle === "formal" ? "bg-black hover:bg-gray-800 text-white" : ""}
                    onClick={() => setResponseStyle("formal")}
                  >
                    Formal
                  </Button>
                  <Button
                    variant={responseStyle === "friendly" ? "default" : "outline"}
                    size="sm"
                    className={responseStyle === "friendly" ? "bg-black hover:bg-gray-800 text-white" : ""}
                    onClick={() => setResponseStyle("friendly")}
                  >
                    Friendly
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Allowed Topics */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-gray-500" />
                Allowed Topics
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {topics.map((topic, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${topic.enabled ? "bg-emerald-500" : "bg-gray-300"}`} />
                    <span className="text-sm">{topic.label}</span>
                  </div>
                  <Switch checked={topic.enabled} onCheckedChange={() => toggleTopic(i)} />
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-5 h-5 text-gray-500" />
                Recent Conversations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  client: "Mohammed Al Rashid",
                  query: "Asked about case hearing date",
                  time: "2 hours ago",
                  resolved: true,
                },
                {
                  client: "Sarah Holdings LLC",
                  query: "Requested document upload status",
                  time: "5 hours ago",
                  resolved: true,
                },
                {
                  client: "Deyaar Development",
                  query: "Invoice payment inquiry",
                  time: "1 day ago",
                  resolved: false,
                },
                {
                  client: "Al Noor Insurance",
                  query: "Case status check — transferred to advocate",
                  time: "1 day ago",
                  resolved: true,
                },
                {
                  client: "Dubai Trade Co.",
                  query: "Asked about settlement timeline",
                  time: "2 days ago",
                  resolved: true,
                },
              ].map((conv, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                      <User className="w-4 h-4 text-gray-500" />
                    </div>
                    <div>
                      <div className="text-sm font-medium">{conv.client}</div>
                      <div className="text-xs text-gray-500">{conv.query}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-xs text-gray-400">{conv.time}</span>
                    {conv.resolved ? (
                      <Badge className="bg-emerald-100 text-emerald-700 text-[10px]">Resolved</Badge>
                    ) : (
                      <Badge className="bg-amber-100 text-amber-700 text-[10px]">Pending</Badge>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
