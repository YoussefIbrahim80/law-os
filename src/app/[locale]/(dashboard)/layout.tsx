"use client";

import { useState, useEffect } from "react";
import { Menu } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { Providers } from "@/lib/providers";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  }, []);

  return (
    <Providers>
      <div className="h-dvh bg-white flex flex-col">
        <div className="flex-1 flex overflow-hidden">
          <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(!sidebarOpen)} />
          <div className="flex-1 flex flex-col h-dvh md:overflow-hidden relative w-full">
            {/* Mobile header */}
            <div className="flex md:hidden items-center gap-3 px-4 py-3 border-b border-gray-100 shrink-0">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="flex items-center justify-center w-8 h-8 rounded hover:bg-gray-100 text-gray-500 transition-colors"
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>
            <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
            <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-gray-50/50">
              {children}
            </main>
          </div>
        </div>
      </div>
    </Providers>
  );
}
