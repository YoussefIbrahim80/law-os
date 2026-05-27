"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { Scale, LogOut, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const locale = pathname.split("/")[1];
  const otherLocale = locale === "ar" ? "en" : "ar";

  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link href={`/${locale}/portal`} className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-[#000000]" />
            <span className="font-semibold text-[#000000]">E-CASE Portal</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push(pathname.replace(`/${locale}`, `/${otherLocale}`))}
            >
              <Globe className="w-5 h-5" />
            </Button>
            <Button variant="ghost" size="sm" className="text-red-600">
              <LogOut className="w-4 h-4 me-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto p-6">{children}</main>
    </div>
  );
}
