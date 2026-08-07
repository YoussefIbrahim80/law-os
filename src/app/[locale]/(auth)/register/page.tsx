"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Scale, Mail, Lock, User, Building2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const [formData, setFormData] = useState({
    fullName: "",
    firmName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      setLoading(false);
      return;
    }

    const supabase = createClient();
    // Everything in options.data lands in auth.users.raw_user_meta_data, which is written by an
    // anonymous caller holding nothing but the publishable anon key. Anyone can therefore put any
    // value they like in here by calling supabase.auth.signUp directly, without ever loading this
    // page, so nothing sent from here can be treated as a decision the server is entitled to trust.
    // Only self-descriptive display strings belong in this object: full_name becomes the profile's
    // display name and firm_name becomes the new firm's name, and both are visible only inside the
    // brand-new single-member tenant that the signup creates.
    //
    // In particular do NOT re-add role, permissions or tenant_id. This call used to send
    // role: "admin", and the trigger obeyed it, which made the register page a working demonstration
    // of a privilege-escalation hole rather than the cause of one. handle_new_user() now assigns all
    // three server-side (migration 00034): it always mints a FRESH tenant so a caller can never aim
    // their profile at an existing firm, it sets role = 'admin' because the creator of a new firm has
    // to be able to administer it, and it starts permissions empty. Those three keys are ignored on
    // arrival now, so sending them would not change the outcome -- it would only teach the next
    // reader that the browser gets a say in authorization, and hand an attacker the payload to copy.
    const { error } = await supabase.auth.signUp({
      email: formData.email,
      password: formData.password,
      options: {
        data: {
          full_name: formData.fullName,
          firm_name: formData.firmName,
        },
      },
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    router.push(`/${locale}/login`);
  };

  return (
    <Card className="shadow-lg border-0">
      <CardHeader className="text-center pb-2">
        <div className="flex items-center justify-center gap-2 mb-4 lg:hidden">
          <Scale className="w-6 h-6 text-[#000000]" />
          <span className="text-xl font-semibold text-[#000000]">E-CASE</span>
        </div>
        <h2 className="text-2xl font-bold text-gray-900">{t("register")}</h2>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleRegister} className="space-y-4">
          {error && (
            <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="fullName">{t("fullName")}</Label>
            <div className="relative">
              <User className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                id="fullName"
                value={formData.fullName}
                onChange={(e) =>
                  setFormData({ ...formData, fullName: e.target.value })
                }
                className="ps-10"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="firmName">{t("firmName")}</Label>
            <div className="relative">
              <Building2 className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                id="firmName"
                value={formData.firmName}
                onChange={(e) =>
                  setFormData({ ...formData, firmName: e.target.value })
                }
                className="ps-10"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">{t("email")}</Label>
            <div className="relative">
              <Mail className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                className="ps-10"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">{t("password")}</Label>
            <div className="relative">
              <Lock className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                id="password"
                type="password"
                value={formData.password}
                onChange={(e) =>
                  setFormData({ ...formData, password: e.target.value })
                }
                className="ps-10"
                required
                minLength={6}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">{t("confirmPassword")}</Label>
            <div className="relative">
              <Lock className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                id="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={(e) =>
                  setFormData({ ...formData, confirmPassword: e.target.value })
                }
                className="ps-10"
                required
                minLength={6}
              />
            </div>
          </div>

          <Button
            type="submit"
            className="w-full bg-[#000000] hover:bg-[#111111]"
            disabled={loading}
          >
            {loading && <Loader2 className="w-4 h-4 me-2 animate-spin" />}
            {t("registerButton")}
          </Button>

          <p className="text-center text-sm text-gray-600 mt-4">
            {t("hasAccount")}{" "}
            <Link
              href={`/${locale}/login`}
              className="text-[#333333] font-medium hover:underline"
            >
              {t("login")}
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
