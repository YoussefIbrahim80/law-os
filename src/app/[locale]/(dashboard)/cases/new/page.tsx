"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  getLookups,
  getClients,
  getOpponents,
  getProfiles,
  getBuildings,
  getUnits,
  localizedName,
  type LookupOption,
  type ClientOption,
  type OpponentOption,
  type ProfileOption,
  type BuildingOption,
  type UnitOption,
} from "@/lib/supabase/queries";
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
  const locale = pathname.split("/")[1] || "en";
  const isAr = locale === "ar";
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const FwdIcon = isAr ? ArrowLeft : ArrowRight;
  const supabase = createClient();

  const [currentStep, setCurrentStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [caseTypes, setCaseTypes] = useState<LookupOption[]>([]);
  const [courts, setCourts] = useState<LookupOption[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [opponents, setOpponents] = useState<OpponentOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [buildings, setBuildings] = useState<BuildingOption[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);

  const [formData, setFormData] = useState({
    file_number: "",
    subject: "",
    case_type_id: "",
    court_id: "",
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

  useEffect(() => {
    const onLoadError = () => setError(tCommon("loadError"));
    getLookups(supabase).then(({ caseTypes, courts }) => {
      setCaseTypes(caseTypes);
      setCourts(courts);
    }).catch(onLoadError);
    getClients(supabase).then(setClients).catch(onLoadError);
    getOpponents(supabase).then(setOpponents).catch(onLoadError);
    getProfiles(supabase).then(setProfiles).catch(onLoadError);
    getBuildings(supabase).then(setBuildings).catch(onLoadError);
    getUnits(supabase).then(setUnits).catch(onLoadError);
  }, [supabase, tCommon]);

  const updateField = (field: string, value: string | null) => {
    setFormData((prev) => ({ ...prev, [field]: value || "" }));
  };

  const nextStep = () => setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1));
  const prevStep = () => setCurrentStep((prev) => Math.max(prev - 1, 0));

  const handleSubmit = async () => {
    setError(null);
    if (!formData.file_number.trim() || !formData.subject.trim()) {
      setError("File number and subject are required.");
      setCurrentStep(0);
      return;
    }
    setSaving(true);

    // tenant_id + created_by are set by DB triggers/defaults; the client never sends them.
    const { data: created, error: insErr } = await supabase
      .from("cases")
      .insert({
        file_number: formData.file_number.trim(),
        subject: formData.subject.trim(),
        case_type_id: formData.case_type_id || null,
        court_id: formData.court_id || null,
        status: "open",
        filing_date: formData.filing_date || null,
        financial_claim: formData.financial_claim ? Number(formData.financial_claim) : null,
        contract_no: formData.contract_no || null,
        building_id: formData.building_id || null,
        unit_id: formData.unit_id || null,
      })
      .select("id")
      .single();

    if (insErr || !created) {
      setError(insErr?.message ?? "Failed to create case.");
      setSaving(false);
      return;
    }

    // Notes live in the separate case_notes table, not on the cases row.
    if (formData.notes.trim()) {
      const { error: noteErr } = await supabase
        .from("case_notes")
        .insert({ case_id: created.id, text: formData.notes.trim() });
      if (noteErr) {
        setError(noteErr.message);
        setSaving(false);
        return;
      }
    }

    // Parties (many-to-many via case_parties).
    const parties: { case_id: string; party_type: string; party_id: string }[] = [];
    if (formData.client_id) parties.push({ case_id: created.id, party_type: "client", party_id: formData.client_id });
    if (formData.opponent_id) parties.push({ case_id: created.id, party_type: "opponent", party_id: formData.opponent_id });
    if (parties.length) {
      const { error: partiesErr } = await supabase.from("case_parties").insert(parties);
      if (partiesErr) {
        setError(partiesErr.message);
        setSaving(false);
        return;
      }
    }

    // Team assignments via case_teams.
    const team: { case_id: string; user_id: string; role: string }[] = [];
    if (formData.consultant_id) team.push({ case_id: created.id, user_id: formData.consultant_id, role: "consultant" });
    if (formData.lawyer_id) team.push({ case_id: created.id, user_id: formData.lawyer_id, role: "lawyer" });
    if (formData.secretary_id) team.push({ case_id: created.id, user_id: formData.secretary_id, role: "secretary" });
    if (team.length) {
      const { error: teamErr } = await supabase.from("case_teams").insert(team);
      if (teamErr) {
        setError(teamErr.message);
        setSaving(false);
        return;
      }
    }

    router.push(`/${locale}/cases`);
  };

  const unitsForBuilding = formData.building_id
    ? units.filter((u) => u.building_id === formData.building_id)
    : units;

  // Base UI's <SelectValue> renders the selected value unless the root is given an
  // items map (value -> label). Our values are ids, so build label maps.
  const profileLabel = (p: ProfileOption) => (locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en);
  const caseTypeItems = Object.fromEntries(caseTypes.map((c) => [c.id, localizedName(c, locale)]));
  const courtItems = Object.fromEntries(courts.map((c) => [c.id, localizedName(c, locale)]));
  const clientItems = Object.fromEntries(clients.map((c) => [c.id, localizedName(c, locale)]));
  const opponentItems = Object.fromEntries(opponents.map((o) => [o.id, localizedName(o, locale)]));
  const buildingItems = Object.fromEntries(buildings.map((b) => [b.id, `${b.name} (${b.building_no})`]));
  const unitItems = Object.fromEntries(units.map((u) => [u.id, u.unit_no]));
  const profileItems = Object.fromEntries(profiles.map((p) => [p.id, profileLabel(p)]));

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => router.back()}>
          <BackIcon className="w-4 h-4 me-2" />
          {tCommon("back")}
        </Button>
        <h1 className="text-2xl font-bold">{t("newCase")}</h1>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg max-w-4xl">{error}</div>
      )}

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
            {currentStep === 2 && t("propertyDetails")}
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
                    items={caseTypeItems}
                    value={formData.case_type_id}
                    onValueChange={(v) => updateField("case_type_id", v)}
                  >
                    <SelectTrigger><SelectValue placeholder={t("selectType")} /></SelectTrigger>
                    <SelectContent>
                      {caseTypes.map((ct) => (
                        <SelectItem key={ct.id} value={ct.id}>{localizedName(ct, locale)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("court")}</Label>
                  <Select
                    items={courtItems}
                    value={formData.court_id}
                    onValueChange={(v) => updateField("court_id", v)}
                  >
                    <SelectTrigger><SelectValue placeholder={t("selectCourt")} /></SelectTrigger>
                    <SelectContent>
                      {courts.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{localizedName(c, locale)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t("notes")}</Label>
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
                  items={clientItems}
                  value={formData.client_id}
                  onValueChange={(v) => updateField("client_id", v)}
                >
                  <SelectTrigger><SelectValue placeholder={t("selectClient")} /></SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{localizedName(c, locale)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-4">
                <h3 className="font-semibold">{t("opponent")}</h3>
                <Select
                  items={opponentItems}
                  value={formData.opponent_id}
                  onValueChange={(v) => updateField("opponent_id", v)}
                >
                  <SelectTrigger><SelectValue placeholder={t("selectOpponent")} /></SelectTrigger>
                  <SelectContent>
                    {opponents.length === 0 ? (
                      <SelectItem value="none" disabled>{t("noOpponents")}</SelectItem>
                    ) : (
                      opponents.map((o) => (
                        <SelectItem key={o.id} value={o.id}>{localizedName(o, locale)}</SelectItem>
                      ))
                    )}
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
                  items={buildingItems}
                  value={formData.building_id}
                  onValueChange={(v) => setFormData((p) => ({ ...p, building_id: v || "", unit_id: "" }))}
                >
                  <SelectTrigger><SelectValue placeholder={t("selectBuilding")} /></SelectTrigger>
                  <SelectContent>
                    {buildings.length === 0 ? (
                      <SelectItem value="none" disabled>{t("noBuildings")}</SelectItem>
                    ) : (
                      buildings.map((b) => (
                        <SelectItem key={b.id} value={b.id}>{b.name} ({b.building_no})</SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("unitNo")}</Label>
                <Select
                  items={unitItems}
                  value={formData.unit_id}
                  onValueChange={(v) => updateField("unit_id", v)}
                >
                  <SelectTrigger><SelectValue placeholder={t("selectUnit")} /></SelectTrigger>
                  <SelectContent>
                    {unitsForBuilding.length === 0 ? (
                      <SelectItem value="none" disabled>{t("noUnits")}</SelectItem>
                    ) : (
                      unitsForBuilding.map((u) => (
                        <SelectItem key={u.id} value={u.id}>{u.unit_no}</SelectItem>
                      ))
                    )}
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
              {(["consultant_id", "lawyer_id", "secretary_id"] as const).map((field, i) => (
                <div key={field} className="space-y-2">
                  <Label>{t(["consultant", "lawyer", "secretary"][i])}</Label>
                  <Select
                    items={profileItems}
                    value={formData[field]}
                    onValueChange={(v) => updateField(field, v)}
                  >
                    <SelectTrigger><SelectValue placeholder={t("selectMember")} /></SelectTrigger>
                    <SelectContent>
                      {profiles.length === 0 ? (
                        <SelectItem value="none" disabled>{t("noMembers")}</SelectItem>
                      ) : (
                        profiles.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {locale === "ar" ? p.full_name_ar || p.full_name_en : p.full_name_en}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              ))}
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

          {/* Navigation Buttons. In RTL the directional arrows flip: "back" points
              right (BackIcon) and "next" points left (FwdIcon). Button positions
              already mirror via flex + dir="rtl". */}
          <div className="flex items-center justify-between pt-4 border-t">
            <Button
              variant="outline"
              onClick={prevStep}
              disabled={currentStep === 0}
            >
              <BackIcon className="w-4 h-4 me-2" />
              {tCommon("previous")}
            </Button>
            {currentStep < steps.length - 1 ? (
              <Button onClick={nextStep} className="bg-[#000000] hover:bg-[#111111]">
                {tCommon("next")}
                <FwdIcon className="w-4 h-4 ms-2" />
              </Button>
            ) : (
              <Button onClick={handleSubmit} disabled={saving} className="bg-green-600 hover:bg-green-700">
                {saving ? <Loader2 className="w-4 h-4 me-2 animate-spin" /> : <Check className="w-4 h-4 me-2" />}
                {tCommon("save")}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
