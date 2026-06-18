"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "next/navigation";
import { Globe, Bell, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const t = useTranslations("nav");
  const router = useRouter();
  const pathname = usePathname();
  const [isDark, setIsDark] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    // Theme is a UI preference, not tenant data — it stays in localStorage.
    const saved = localStorage.getItem("ecase_theme");
    const prefersDark = saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setIsDark(prefersDark);
    document.documentElement.classList.toggle("dark", prefersDark);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setUnreadCount(0);
        return;
      }
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("is_read", false)
        .eq("user_id", user.id);
      setUnreadCount(count ?? 0);
    })();
  }, []);

  const toggleDarkMode = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("ecase_theme", next ? "dark" : "light");
  };

  const currentLocale = pathname.split("/")[1];
  const otherLocale = currentLocale === "ar" ? "en" : "ar";

  const switchLanguage = () => {
    const newPath = pathname.replace(`/${currentLocale}`, `/${otherLocale}`);
    router.push(newPath);
  };

  return (
    <header className="hidden md:flex items-center justify-end gap-2 px-4 py-2.5 border-b border-border shrink-0 bg-background transition-colors duration-300">
      {/* Language Switcher */}
      <Button
        variant="ghost"
        size="sm"
        onClick={switchLanguage}
        className="text-muted-foreground hover:text-foreground gap-1.5 text-xs font-medium"
      >
        <Globe className="w-3.5 h-3.5" />
        {otherLocale === "ar" ? "العربية" : "English"}
      </Button>

      {/* Dark Mode Toggle */}
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleDarkMode}
        className="h-8 w-8 text-muted-foreground hover:text-foreground transition-colors"
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </Button>

      {/* Notifications */}
      <Button variant="ghost" size="icon" className="relative h-8 w-8">
        <Bell className="w-4 h-4 text-muted-foreground" />
        {unreadCount > 0 && (
          <Badge className="absolute -top-0.5 -end-0.5 h-4 w-4 flex items-center justify-center p-0 text-[9px] bg-red-500 text-white">
            {unreadCount}
          </Badge>
        )}
      </Button>
    </header>
  );
}
