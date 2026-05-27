"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Scale, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const DEMO_CREDENTIALS = {
  email: "admin@ecase.ae",
  password: "demo1234",
};

export default function LoginPage() {
  const t = useTranslations("auth");
  const router = useRouter();
  const pathname = usePathname();
  const locale = pathname.split("/")[1] || "en";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (
      (email === DEMO_CREDENTIALS.email && password === DEMO_CREDENTIALS.password) ||
      (email && password)
    ) {
      localStorage.setItem(
        "ecase_user",
        JSON.stringify({
          id: "demo-user-001",
          email: email || DEMO_CREDENTIALS.email,
          name: "Ahmed Al Mansouri",
          role: "admin",
          tenant_id: "demo-tenant-001",
        })
      );
      await new Promise((r) => setTimeout(r, 600));
      router.push(`/${locale}/dashboard`);
      return;
    }

    setError("Please enter your email and password");
    setLoading(false);
  };

  const handleDemoLogin = () => {
    setEmail(DEMO_CREDENTIALS.email);
    setPassword(DEMO_CREDENTIALS.password);
  };

  return (
    <div className="min-h-dvh bg-white flex items-start justify-center px-6 pt-32 md:pt-40 pb-10 relative">
      {/* Logo */}
      <div className="absolute top-4 md:top-8 left-1/2 -translate-x-1/2">
        <Link href={`/${locale}`} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Scale className="w-5 h-5 text-[#000000]" />
          <span className="text-2xl md:text-3xl font-light font-serif">E-Case</span>
        </Link>
      </div>

      <div className="w-full max-w-md">
        <div className="bg-white border border-gray-200 rounded-lg p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-left text-2xl font-serif">{t("login")}</h2>
            <div className="bg-gray-100 p-1 rounded-md flex text-xs font-medium">
              <span className="text-gray-600 px-3 py-1 bg-white rounded-sm shadow-sm">
                {t("login")}
              </span>
              <Link
                href={`/${locale}/register`}
                className="px-3 py-1 text-gray-500 hover:text-gray-900"
              >
                {t("register")}
              </Link>
            </div>
          </div>

          {/* Demo access */}
          <button
            type="button"
            onClick={handleDemoLogin}
            className="w-full flex items-center gap-3 border border-dashed border-gray-200 rounded-md p-3 mb-5 hover:border-gray-300 hover:bg-gray-50 transition-colors text-start"
          >
            <div className="w-8 h-8 bg-[#000000] rounded-lg flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900">Quick Demo</p>
              <p className="text-xs text-gray-500">Click to fill credentials</p>
            </div>
          </button>

          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="text-red-600 text-sm bg-red-50 p-3 rounded">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                {t("email")}
              </label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@firm.com"
                required
                className="w-full"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                {t("password")}
              </label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full"
              />
            </div>

            <div className="flex items-center justify-end">
              <Link
                href={`/${locale}/forgot-password`}
                className="text-sm text-gray-500 hover:text-gray-900"
              >
                {t("forgotPassword")}
              </Link>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-[#000000] hover:bg-[#111111] text-white"
            >
              {loading ? "Logging in..." : t("loginButton")}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
