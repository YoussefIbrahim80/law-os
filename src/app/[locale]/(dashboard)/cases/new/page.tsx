"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const steps = ["details", "parties", "property", "team", "financials"];

export default function NewCasePage() {
  const t = useTranslations("cases");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const locale = pathname.split("/")[1];
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState({
    file_number: "",
    subject: "",
    case_type: "",
    court: "",
    filing_date: "",
    notes: "",
    client_id: "",
    opponent_id: "",
    building_id: "",
    unit_id: "",
    contract_no: "",
    consultant_id: "",
    lawyer_id: "",
    secretary_id: "",
    financial_claim: "",
  });

  const updateField = (field: string, value: string | null) => {
    setFormData((prev) => ({ ...prev, [field]: value || "" }));
  };

  const nextStep = () => setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1));
  const prevStep = () => setCurrentStep((prev) => Math.max(prev - 1, 0));

  const handleSubmit = async () => {
    router.push(`/${locale}/cases`);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="w-4 h-4 me-2" />
          {tCommon("back")}
        </Button>
        <h1 className="text-2xl font-bold">{t("newCase")}</h1>
      </div>

      {/* Step Indicator */}
      <div className="flex items-center justify-center gap-2">
        {steps.map((step, idx) => (
          <div key={step} className="flex items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                idx < currentStep
                  ? "bg-green-500 text-white"
                  : idx === currentStep
                  ? "bg-[#000000] text-white"
                  : "bg-gray-200 text-gray-500"
              }`}
            >
              {idx < currentStep ? <Check className="w-4 h-4" /> : idx + 1}
            </div>
            {idx < steps.length - 1 && (
              <div
                className={`w-12 h-0.5 ${
                  idx < currentStep ? "bg-green-500" : "bg-gray-200"
                }`}
              />
            )}
          </div>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {currentStep === 0 && t("caseDetails")}
            {currentStep === 1 && t("parties")}
            {currentStep === 2 && "Property Details"}
            {currentStep === 3 && t("assignedTeam")}
            {currentStep === 4 && t("financialClaim")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Step 0: Case Details */}
          {currentStep === 0 && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("fileNumber")}</Label>
                  <Input
                    value={formData.file_number}
                    onChange={(e) => updateField("file_number", e.target.value)}
                    placeholder="2024/001"
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t("filingDate")}</Label>
                  <Input
                    type="date"
                    value={formData.filing_date}
                    onChange={(e) => updateField("filing_date", e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t("subject")}</Label>
                <Input
                  value={formData.subject}
                  onChange={(e) => updateField("subject", e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("caseType")}</Label>
                  <Select
                    value={formData.case_type}
                    onValueChange={(v) => updateField("case_type", v)}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="civil">Civil</SelectItem>
                      <SelectItem value="commercial">Commercial</SelectItem>
                      <SelectItem value="labor">Labor</SelectItem>
                      <SelectItem value="real_estate">Real Estate</SelectItem>
                      <SelectItem value="criminal">Criminal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("court")}</Label>
                  <Select
                    value={formData.court}
                    onValueChange={(v) => updateField("court", v)}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="civil_first">Civil Court of First Instance</SelectItem>
                      <SelectItem value="civil_appeal">Civil Court of Appeal</SelectItem>
                      <SelectItem value="labor">Labor Court</SelectItem>
                      <SelectItem value="commercial">Commercial Court</SelectItem>
                      <SelectItem value="real_estate">Real Estate Court</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => updateField("notes", e.target.value)}
                  rows={3}
                />
              </div>
            </>
          )}

          {/* Step 1: Parties */}
          {currentStep === 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="font-semibold">{t("client")}</h3>
                <Select
                  value={formData.client_id}
                  onValueChange={(v) => updateField("client_id", v)}
                >
                  <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Mohammed Al Rashid</SelectItem>
                    <SelectItem value="2">Sarah Holdings LLC</SelectItem>
                    <SelectItem value="3">Deyaar Development</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-4">
                <h3 className="font-semibold">{t("opponent")}</h3>
                <Select
                  value={formData.opponent_id}
                  onValueChange={(v) => updateField("opponent_id", v)}
                >
                  <SelectTrigger><SelectValue placeholder="Select opponent" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Ahmad Khaled</SelectItem>
                    <SelectItem value="2">National Properties Co.</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Step 2: Property */}
          {currentStep === 2 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t("buildingNo")}</Label>
                <Select
                  value={formData.building_id}
                  onValueChange={(v) => updateField("building_id", v)}
                >
                  <SelectTrigger><SelectValue placeholder="Select building" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Building A - Al Barsha</SelectItem>
                    <SelectItem value="2">Tower B - Marina</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("unitNo")}</Label>
                <Select
                  value={formData.unit_id}
                  onValueChange={(v) => updateField("unit_id", v)}
                >
                  <SelectTrigger><SelectValue placeholder="Select unit" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Unit 101</SelectItem>
                    <SelectItem value="2">Unit 202</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("contractNo")}</Label>
                <Input
                  value={formData.contract_no}
                  onChange={(e) => updateField("contract_no", e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Step 3: Team */}
          {currentStep === 3 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t("consultant")}</Label>
                <Select
                  value={formData.consultant_id}
                  onValueChange={(v) => updateField("consultant_id", v)}
                >
                  <SelectTrigger><SelectValue placeholder="Select consultant" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Dr. Ahmad Legal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("lawyer")}</Label>
                <Select
                  value={formData.lawyer_id}
                  onValueChange={(v) => updateField("lawyer_id", v)}
                >
                  <SelectTrigger><SelectValue placeholder="Select lawyer" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Fatima Al Hashimi</SelectItem>
                    <SelectItem value="2">Omar Al Suwaidi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("secretary")}</Label>
                <Select
                  value={formData.secretary_id}
                  onValueChange={(v) => updateField("secretary_id", v)}
                >
                  <SelectTrigger><SelectValue placeholder="Select secretary" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Noor Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Step 4: Financials */}
          {currentStep === 4 && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{t("financialClaim")} (AED)</Label>
                <Input
                  type="number"
                  value={formData.financial_claim}
                  onChange={(e) => updateField("financial_claim", e.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between pt-4 border-t">
            <Button
              variant="outline"
              onClick={prevStep}
              disabled={currentStep === 0}
            >
              <ArrowLeft className="w-4 h-4 me-2" />
              {tCommon("previous")}
            </Button>
            {currentStep < steps.length - 1 ? (
              <Button onClick={nextStep} className="bg-[#000000] hover:bg-[#111111]">
                {tCommon("next")}
                <ArrowRight className="w-4 h-4 ms-2" />
              </Button>
            ) : (
              <Button onClick={handleSubmit} className="bg-green-600 hover:bg-green-700">
                <Check className="w-4 h-4 me-2" />
                {tCommon("save")}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
