"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Edit, FileText, Calendar, DollarSign, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";

export default function CaseDetailPage() {
  const t = useTranslations("cases");
  const pathname = usePathname();
  const locale = pathname.split("/")[1];

  const caseData = {
    id: "1",
    file_number: "2024/001",
    subject: "Property Dispute - Al Barsha Villa",
    case_type: "Real Estate",
    court: "Civil Court of First Instance",
    status: "open",
    filing_date: "2024-01-15",
    financial_claim: 500000,
    client: "Mohammed Al Rashid",
    opponent: "Ahmad Khaled",
    consultant: "Dr. Ahmad Legal",
    lawyer: "Fatima Al Hashimi",
    secretary: "Noor Admin",
    contract_no: "CT-2023-445",
    building: "Building A - Al Barsha",
    unit: "Unit 101",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" asChild>
            <Link href={`/${locale}/cases`}>
              <ArrowLeft className="w-4 h-4 me-2" />
              {t("title")}
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{caseData.subject}</h1>
            <p className="text-gray-500">{caseData.file_number}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Badge className="bg-blue-100 text-blue-700">
            {caseData.status}
          </Badge>
          <Button variant="outline" size="sm">
            <Edit className="w-4 h-4 me-2" />
            {t("editCase")}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{t("overview")}</TabsTrigger>
          <TabsTrigger value="hearings">
            <Calendar className="w-4 h-4 me-1" />
            Hearings
          </TabsTrigger>
          <TabsTrigger value="documents">
            <FileText className="w-4 h-4 me-1" />
            Documents
          </TabsTrigger>
          <TabsTrigger value="tasks">
            <Clock className="w-4 h-4 me-1" />
            Tasks
          </TabsTrigger>
          <TabsTrigger value="financials">
            <DollarSign className="w-4 h-4 me-1" />
            Financials
          </TabsTrigger>
          <TabsTrigger value="history">{t("history")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("caseDetails")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <InfoRow label={t("fileNumber")} value={caseData.file_number} />
                <InfoRow label={t("caseType")} value={caseData.case_type} />
                <InfoRow label={t("court")} value={caseData.court} />
                <InfoRow label={t("filingDate")} value={caseData.filing_date} />
                <InfoRow label={t("contractNo")} value={caseData.contract_no} />
                <InfoRow
                  label={t("financialClaim")}
                  value={`AED ${caseData.financial_claim.toLocaleString()}`}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("parties")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <InfoRow label={t("client")} value={caseData.client} />
                <InfoRow label={t("opponent")} value={caseData.opponent} />
                <Separator className="my-3" />
                <InfoRow label={t("consultant")} value={caseData.consultant} />
                <InfoRow label={t("lawyer")} value={caseData.lawyer} />
                <InfoRow label={t("secretary")} value={caseData.secretary} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="hearings" className="mt-6">
          <Card>
            <CardContent className="p-6">
              <p className="text-gray-500 text-center py-8">
                Hearings for this case will appear here.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents" className="mt-6">
          <Card>
            <CardContent className="p-6">
              <p className="text-gray-500 text-center py-8">
                Documents attached to this case will appear here.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tasks" className="mt-6">
          <Card>
            <CardContent className="p-6">
              <p className="text-gray-500 text-center py-8">
                Tasks related to this case will appear here.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="financials" className="mt-6">
          <Card>
            <CardContent className="p-6">
              <p className="text-gray-500 text-center py-8">
                Financial information for this case will appear here.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-6">
          <Card>
            <CardContent className="p-6">
              <p className="text-gray-500 text-center py-8">
                Audit history for this case will appear here.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}
