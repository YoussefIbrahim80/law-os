"use client";

import { useTranslations } from "next-intl";
import { Briefcase, Calendar, FileText, Bell } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const mockPortalCases = [
  { id: "1", file_number: "2024/001", subject: "Property Dispute - Al Barsha Villa", status: "open", next_hearing: "2024-06-20", last_update: "Adjourned to expert report" },
  { id: "2", file_number: "2024/004", subject: "Tenancy Eviction - Deyaar Building 5", status: "pending_judgment", next_hearing: "—", last_update: "Judgment expected next week" },
];

export default function PortalPage() {
  const t = useTranslations("portal");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-gray-500">Welcome, Mohammed Al Rashid</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="bg-blue-50 p-3 rounded-lg"><Briefcase className="w-5 h-5 text-[#333333]" /></div>
            <div><p className="text-sm text-gray-500">{t("myCases")}</p><p className="text-2xl font-bold">2</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="bg-orange-50 p-3 rounded-lg"><Calendar className="w-5 h-5 text-orange-600" /></div>
            <div><p className="text-sm text-gray-500">{t("nextHearing")}</p><p className="text-2xl font-bold">Jun 20</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="bg-green-50 p-3 rounded-lg"><FileText className="w-5 h-5 text-green-600" /></div>
            <div><p className="text-sm text-gray-500">{t("myDocuments")}</p><p className="text-2xl font-bold">5</p></div>
          </CardContent>
        </Card>
      </div>

      {/* Cases */}
      <Card>
        <CardHeader><CardTitle>{t("myCases")}</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-4">
            {mockPortalCases.map((c) => (
              <div key={c.id} className="p-4 border rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="font-medium">{c.subject}</p>
                    <p className="text-sm text-gray-500">{c.file_number}</p>
                  </div>
                  <Badge className="bg-blue-100 text-blue-700">{c.status.replace("_", " ")}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-4 mt-3 text-sm">
                  <div><span className="text-gray-500">{t("nextHearing")}:</span> <span className="font-medium">{c.next_hearing}</span></div>
                  <div><span className="text-gray-500">{t("recentUpdates")}:</span> <span className="font-medium">{c.last_update}</span></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Updates */}
      <Card>
        <CardHeader><CardTitle>{t("recentUpdates")}</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { text: "Hearing adjourned - expert report requested", date: "Jun 15, 2024" },
              { text: "Document uploaded: Expert appointment letter", date: "Jun 12, 2024" },
              { text: "New hearing scheduled for June 20", date: "Jun 10, 2024" },
            ].map((update, i) => (
              <div key={i} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                <Bell className="w-4 h-4 text-[#333333] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm">{update.text}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{update.date}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
