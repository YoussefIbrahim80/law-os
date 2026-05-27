"use client";

import { useState } from "react";
import {
  Send,
  Paperclip,
  AtSign,
  Pin,
  Link2,
  Hash,
  MessageSquare,
  Users,
  Info,
  Search,
  Circle,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

interface Channel {
  id: string;
  name: string;
  type: "case" | "team" | "dm";
  unread: number;
  lastMessage: string;
  caseRef?: string;
  members?: string[];
  online?: boolean;
}

interface Message {
  id: string;
  channelId: string;
  sender: string;
  initials: string;
  timestamp: string;
  text: string;
  pinned: boolean;
  attachment?: string;
  caseRef?: string;
}

const channels: Channel[] = [
  { id: "c1", name: "Case: Al Mazroui vs Emirates Steel", type: "case", unread: 3, lastMessage: "فاطمة: تم رفع المذكرة", caseRef: "2024/012", members: ["أحمد المنصوري", "فاطمة الهاشمي", "عمر السويدي"] },
  { id: "c2", name: "Case: Dubai Properties", type: "case", unread: 0, lastMessage: "أحمد: الجلسة يوم الأحد", caseRef: "2024/008", members: ["أحمد المنصوري", "نورة الكعبي"] },
  { id: "c3", name: "Case: Al Hashimi Trust", type: "case", unread: 1, lastMessage: "عمر: بحاجة لمراجعة العقد", caseRef: "2024/006", members: ["عمر السويدي", "فاطمة الهاشمي"] },
  { id: "t1", name: "#general", type: "team", unread: 5, lastMessage: "نورة: صباح الخير جميعاً", members: ["أحمد المنصوري", "فاطمة الهاشمي", "عمر السويدي", "نورة الكعبي"] },
  { id: "t2", name: "#urgent-matters", type: "team", unread: 2, lastMessage: "أحمد: يرجى مراجعة القضية فوراً", members: ["أحمد المنصوري", "فاطمة الهاشمي", "عمر السويدي", "نورة الكعبي"] },
  { id: "d1", name: "أحمد المنصوري", type: "dm", unread: 0, lastMessage: "شكراً لك", online: true },
  { id: "d2", name: "فاطمة الهاشمي", type: "dm", unread: 1, lastMessage: "هل راجعت المستند؟", online: true },
  { id: "d3", name: "عمر السويدي", type: "dm", unread: 0, lastMessage: "تم الانتهاء من البحث", online: false },
];

const allMessages: Message[] = [
  { id: "m1", channelId: "c1", sender: "أحمد المنصوري", initials: "أم", timestamp: "08:00 AM", text: "صباح الخير، أريد مناقشة استراتيجية القضية قبل الجلسة القادمة", pinned: true },
  { id: "m2", channelId: "c1", sender: "فاطمة الهاشمي", initials: "فه", timestamp: "08:15 AM", text: "صباح النور. لقد أنهيت مراجعة العقد المبدئي وهناك عدة نقاط مهمة", pinned: false },
  { id: "m3", channelId: "c1", sender: "عمر السويدي", initials: "عس", timestamp: "08:22 AM", text: "أتفق مع @فاطمة، خاصة البند الثالث من العقد يحتاج تدقيق إضافي", pinned: false },
  { id: "m4", channelId: "c1", sender: "أحمد المنصوري", initials: "أم", timestamp: "08:30 AM", text: "ممتاز. هل يمكنك تحضير مذكرة بالنقاط الرئيسية؟", pinned: false },
  { id: "m5", channelId: "c1", sender: "فاطمة الهاشمي", initials: "فه", timestamp: "08:45 AM", text: "بالتأكيد، سأرسلها قبل نهاية اليوم", pinned: false, attachment: "contract_review_notes.pdf" },
  { id: "m6", channelId: "c1", sender: "عمر السويدي", initials: "عس", timestamp: "09:00 AM", text: "وجدت سابقة قضائية مهمة في محكمة التمييز - حكم رقم 2023/456", pinned: true, caseRef: "2024/012" },
  { id: "m7", channelId: "c1", sender: "أحمد المنصوري", initials: "أم", timestamp: "09:15 AM", text: "ممتاز يا عمر! أرفق لنا نسخة من الحكم", pinned: false },
  { id: "m8", channelId: "c1", sender: "عمر السويدي", initials: "عس", timestamp: "09:20 AM", text: "تفضلوا", pinned: false, attachment: "precedent_case_2023_456.pdf" },
  { id: "m9", channelId: "c1", sender: "فاطمة الهاشمي", initials: "فه", timestamp: "10:00 AM", text: "تم رفع المذكرة الجوابية على النظام. يرجى المراجعة والموافقة @أحمد", pinned: false, attachment: "defense_memo_v2.docx" },
  { id: "m10", channelId: "c1", sender: "أحمد المنصوري", initials: "أم", timestamp: "10:30 AM", text: "جاري المراجعة. سأعلق على المسودة خلال ساعة", pinned: false },
  { id: "m11", channelId: "c1", sender: "أحمد المنصوري", initials: "أم", timestamp: "11:30 AM", text: "المذكرة ممتازة. تعديل بسيط على الفقرة الرابعة - يجب الإشارة إلى المادة 282 من قانون المعاملات المدنية", pinned: false },
  { id: "m12", channelId: "c1", sender: "فاطمة الهاشمي", initials: "فه", timestamp: "11:45 AM", text: "تم التعديل وإعادة الرفع. النسخة النهائية جاهزة", pinned: false, attachment: "defense_memo_final.docx" },
  { id: "m13", channelId: "c1", sender: "عمر السويدي", initials: "عس", timestamp: "12:00 PM", text: "تذكير: جلسة الغد في القاعة 3 الساعة 10 صباحاً", pinned: true },
  { id: "m14", channelId: "c1", sender: "أحمد المنصوري", initials: "أم", timestamp: "12:15 PM", text: "شكراً عمر. @فاطمة يرجى تحضير ملف الجلسة", pinned: false },
  { id: "m15", channelId: "c1", sender: "فاطمة الهاشمي", initials: "فه", timestamp: "12:30 PM", text: "تم تحضير الملف كاملاً. الحمد لله كل شيء جاهز للجلسة", pinned: false },
];

const onlineUsers = ["أحمد المنصوري", "فاطمة الهاشمي"];

export default function ChatPage() {
  const [activeChannel, setActiveChannel] = useState("c1");
  const [messageInput, setMessageInput] = useState("");
  const [messages, setMessages] = useState<Message[]>(allMessages);
  const [searchQuery, setSearchQuery] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [channelList, setChannelList] = useState(channels);

  const currentChannel = channelList.find((c) => c.id === activeChannel)!;
  const channelMessages = messages.filter((m) => m.channelId === activeChannel);

  const handleSend = () => {
    if (!messageInput.trim()) return;
    const msg: Message = {
      id: `msg_${Date.now()}`,
      channelId: activeChannel,
      sender: "أحمد المنصوري",
      initials: "أم",
      timestamp: new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
      text: messageInput,
      pinned: false,
    };
    setMessages((prev) => [...prev, msg]);
    setMessageInput("");
  };

  const handlePin = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, pinned: !m.pinned } : m))
    );
  };

  const handleSelectChannel = (channelId: string) => {
    setActiveChannel(channelId);
    setChannelList((prev) =>
      prev.map((c) => (c.id === channelId ? { ...c, unread: 0 } : c))
    );
  };

  const filteredChannels = channelList.filter((c) =>
    !searchQuery || c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const caseChannels = filteredChannels.filter((c) => c.type === "case");
  const teamChannels = filteredChannels.filter((c) => c.type === "team");
  const dmChannels = filteredChannels.filter((c) => c.type === "dm");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Team Chat</h1>

      <div className="flex gap-0 border rounded-md overflow-hidden" style={{ height: "calc(100vh - 180px)", minHeight: 500 }}>
        {/* Left: Channel List */}
        <div className="w-72 border-r flex flex-col bg-muted/30">
          <div className="p-3 border-b">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Search channels..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-4">
            {caseChannels.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground px-2 mb-1 uppercase">Cases</p>
                {caseChannels.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => handleSelectChannel(ch.id)}
                    className={`w-full text-left px-2 py-1.5 rounded-md text-sm flex items-center gap-2 transition-colors ${activeChannel === ch.id ? "bg-black text-white" : "hover:bg-muted"}`}
                  >
                    <MessageSquare className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="flex-1 truncate">{ch.name}</span>
                    {ch.unread > 0 && (
                      <span className="bg-black text-white text-xs rounded-full px-1.5 py-0.5 min-w-[18px] text-center">{ch.unread}</span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {teamChannels.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground px-2 mb-1 uppercase">Teams</p>
                {teamChannels.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => handleSelectChannel(ch.id)}
                    className={`w-full text-left px-2 py-1.5 rounded-md text-sm flex items-center gap-2 transition-colors ${activeChannel === ch.id ? "bg-black text-white" : "hover:bg-muted"}`}
                  >
                    <Hash className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="flex-1 truncate">{ch.name}</span>
                    {ch.unread > 0 && (
                      <span className="bg-black text-white text-xs rounded-full px-1.5 py-0.5 min-w-[18px] text-center">{ch.unread}</span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {dmChannels.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground px-2 mb-1 uppercase">Direct Messages</p>
                {dmChannels.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => handleSelectChannel(ch.id)}
                    className={`w-full text-left px-2 py-1.5 rounded-md text-sm flex items-center gap-2 transition-colors ${activeChannel === ch.id ? "bg-black text-white" : "hover:bg-muted"}`}
                  >
                    <div className="relative flex-shrink-0">
                      <Users className="w-3.5 h-3.5" />
                      {ch.online && (
                        <Circle className="w-2 h-2 absolute -bottom-0.5 -right-0.5 fill-green-500 text-green-500" />
                      )}
                    </div>
                    <span className="flex-1 truncate">{ch.name}</span>
                    {ch.unread > 0 && (
                      <span className="bg-black text-white text-xs rounded-full px-1.5 py-0.5 min-w-[18px] text-center">{ch.unread}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Center: Message Thread */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="p-3 border-b flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">{currentChannel.name}</h2>
              {currentChannel.caseRef && (
                <span className="text-xs text-muted-foreground">Case #{currentChannel.caseRef}</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {currentChannel.caseRef && (
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
                  <Link2 className="w-3 h-3" /> Link to Case
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0"
                onClick={() => setShowInfo(!showInfo)}
              >
                {showInfo ? <X className="w-4 h-4" /> : <Info className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {channelMessages.map((msg) => (
              <div key={msg.id} className={`group flex items-start gap-2.5 ${msg.pinned ? "bg-yellow-50/50 -mx-2 px-2 py-1 rounded-md border-l-2 border-yellow-400" : ""}`}>
                <div className="flex-shrink-0 w-8 h-8 rounded-md bg-black text-white flex items-center justify-center text-xs font-medium relative">
                  {msg.initials}
                  {onlineUsers.includes(msg.sender) && (
                    <Circle className="w-2 h-2 absolute -bottom-0.5 -right-0.5 fill-green-500 text-green-500" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{msg.sender}</span>
                    <span className="text-xs text-muted-foreground">{msg.timestamp}</span>
                    {msg.pinned && <Pin className="w-3 h-3 text-yellow-600" />}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-5 w-5 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => handlePin(msg.id)}
                    >
                      <Pin className={`w-3 h-3 ${msg.pinned ? "fill-yellow-600 text-yellow-600" : ""}`} />
                    </Button>
                  </div>
                  <p className="text-sm mt-0.5">{msg.text}</p>
                  {msg.attachment && (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 bg-muted/50 px-2 py-1 rounded-md text-xs">
                      <Paperclip className="w-3 h-3" />
                      {msg.attachment}
                    </div>
                  )}
                  {msg.caseRef && (
                    <Badge variant="secondary" className="mt-1 text-xs">Case #{msg.caseRef}</Badge>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 border-t">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0 flex-shrink-0">
                <Paperclip className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0 flex-shrink-0">
                <AtSign className="w-4 h-4" />
              </Button>
              <Input
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
              />
              <Button
                className="bg-[#000000] hover:bg-[#111111] h-9 w-9 p-0 flex-shrink-0"
                onClick={handleSend}
                disabled={!messageInput.trim()}
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Right: Channel Info */}
        {showInfo && (
          <div className="w-64 border-l p-4 space-y-4 bg-muted/20">
            <h3 className="text-sm font-semibold">Channel Info</h3>
            {currentChannel.caseRef && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Linked Case</p>
                <Badge variant="outline">Case #{currentChannel.caseRef}</Badge>
              </div>
            )}
            <div>
              <p className="text-xs text-muted-foreground mb-2">Members ({currentChannel.members?.length ?? 0})</p>
              <div className="space-y-2">
                {currentChannel.members?.map((member) => (
                  <div key={member} className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-black text-white flex items-center justify-center text-[10px] relative">
                      {member.slice(0, 2)}
                      {onlineUsers.includes(member) && (
                        <Circle className="w-1.5 h-1.5 absolute -bottom-0.5 -right-0.5 fill-green-500 text-green-500" />
                      )}
                    </div>
                    <span className="text-sm">{member}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-2">Pinned Messages</p>
              <div className="space-y-1.5">
                {channelMessages.filter((m) => m.pinned).map((m) => (
                  <div key={m.id} className="text-xs p-2 bg-yellow-50/50 rounded-md border-l-2 border-yellow-400">
                    <p className="font-medium">{m.sender}</p>
                    <p className="text-muted-foreground line-clamp-2">{m.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
