"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import Link from "next/link";
import { Scale, Mail, Loader2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });

    if (error) {
      setError(error.message);
    } else {
      setSent(true);
    }
    setLoading(false);
  };

  return (
    <Card className="shadow-lg border-0">
      <CardHeader className="text-center pb-2">
        <div className="flex items-center justify-center gap-2 mb-4 lg:hidden">
          <Scale className="w-6 h-6 text-[#000000]" />
          <span className="text-xl font-semibold text-[#000000]">E-CASE</span>
        </div>
        <h2 className="text-2xl font-bold text-gray-900">
          {t("forgotPassword")}
        </h2>
      </CardHeader>
      <CardContent>
        {sent ? (
          <div className="text-center py-8">
            <Mail className="w-12 h-12 text-[#333333] mx-auto mb-4" />
            <p className="text-gray-600">{t("checkEmail")}</p>
            <Link
              href={`/${locale}/login`}
              className="inline-flex items-center gap-2 mt-4 text-[#333333] hover:underline"
            >
              <ArrowLeft className="w-4 h-4" />
              {t("login")}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            {error && (
              <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">{t("email")}</Label>
              <div className="relative">
                <Mail className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="ps-10"
                  placeholder="name@firm.com"
                  required
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full bg-[#000000] hover:bg-[#111111]"
              disabled={loading}
            >
              {loading && <Loader2 className="w-4 h-4 me-2 animate-spin" />}
              {t("resetButton")}
            </Button>

            <p className="text-center text-sm">
              <Link
                href={`/${locale}/login`}
                className="inline-flex items-center gap-1 text-[#333333] hover:underline"
              >
                <ArrowLeft className="w-3 h-3" />
                {t("login")}
              </Link>
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
