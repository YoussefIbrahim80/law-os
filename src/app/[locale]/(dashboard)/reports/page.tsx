"use client";

import { useTranslations } from "next-intl";
import { FileText, Download, BarChart3, Calendar, DollarSign, Users, Shield, PieChart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const reportTypes = [
  { key: "caseSummary", icon: FileText, color: "text-blue-600", bg: "bg-blue-50" },
  { key: "hearingReport", icon: Calendar, color: "text-orange-600", bg: "bg-orange-50" },
  { key: "financialReport", icon: DollarSign, color: "text-green-600", bg: "bg-green-50" },
  { key: "taskReport", icon: Users, color: "text-purple-600", bg: "bg-purple-50" },
  { key: "auditTrail", icon: Shield, color: "text-red-600", bg: "bg-red-50" },
  { key: "statisticalReport", icon: PieChart, color: "text-indigo-600", bg: "bg-indigo-50" },
  { key: "dailyRoll", icon: BarChart3, color: "text-teal-600", bg: "bg-teal-50" },
  { key: "clientReport", icon: Users, color: "text-yellow-600", bg: "bg-yellow-50" },
];

export default function ReportsPage() {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      {/* Date Range Filter */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1">
              <Label className="text-xs">{t("fromDate")}</Label>
              <Input type="date" className="w-40" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("toDate")}</Label>
              <Input type="date" className="w-40" />
            </div>
            <Button variant="outline">{tCommon("filter")}</Button>
          </div>
        </CardContent>
      </Card>

      {/* Report Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {reportTypes.map((report) => {
          const Icon = report.icon;
          return (
            <Card key={report.key} className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="p-6 text-center">
                <div className={`w-12 h-12 rounded-lg ${report.bg} flex items-center justify-center mx-auto mb-3`}>
                  <Icon className={`w-6 h-6 ${report.color}`} />
                </div>
                <h3 className="font-medium text-sm mb-3">{t(report.key)}</h3>
                <Button size="sm" variant="outline" className="w-full">
                  <Download className="w-3 h-3 me-1" />
                  {t("exportPdf")}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
