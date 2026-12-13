"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  UserCircle,
  FolderGit2,
  Sparkles,
  Briefcase,
  Kanban,
  Settings,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
} from "lucide-react";
import { BottomSheet } from "./ui/Primitives";

const ALL_NAV = [
  { href: "/", label: "Overview", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/profile", label: "Master Profile", shortLabel: "Profile", icon: UserCircle },
  { href: "/resumes", label: "Saved Resumes", shortLabel: "Resumes", icon: FolderGit2 },
  { href: "/tailor", label: "JD Tailor", shortLabel: "Tailor", icon: Sparkles },
  { href: "/jobs", label: "Job Discovery", shortLabel: "Jobs", icon: Briefcase },
  { href: "/tracker", label: "Tracker", shortLabel: "Tracker", icon: Kanban },
  { href: "/settings", label: "Settings", shortLabel: "Settings", icon: Settings },
];

const MOBILE_TABS = [
  ALL_NAV[0], // Home
  ALL_NAV[2], // Resumes
  ALL_NAV[3], // Tailor
  ALL_NAV[4], // Jobs
];

const MOBILE_MORE = [
  ALL_NAV[1], // Master Profile
  ALL_NAV[5], // Tracker
  ALL_NAV[6], // Settings
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentNav = ALL_NAV.find((n) => n.href === pathname) || ALL_NAV[0];
  const isMoreActive = MOBILE_MORE.some((m) => m.href === pathname);

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop / Tablet Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? "w-[72px]" : "md:w-[72px] lg:w-60"
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 shrink-0 rounded-xl bg-indigo-600 text-white font-bold flex items-center justify-center text-sm shadow-xs">
              RB
            </div>
            {!collapsed && (
              <div className="hidden lg:block truncate">
                <div className="font-semibold text-sm leading-tight">RBS Studio</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Private · SQLite
                </div>
              </div>
            )}
          </Link>
          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="p-2.5 space-y-1 flex-1 overflow-y-auto">
          {ALL_NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                className={`flex items-center gap-3 min-h-11 px-3 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {!collapsed && <span className="hidden lg:inline truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="min-h-10 min-w-10 px-2.5 flex items-center gap-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {mounted && resolvedTheme === "dark" ? (
              <Sun className="w-4 h-4 shrink-0" />
            ) : (
              <Moon className="w-4 h-4 shrink-0" />
            )}
            {!collapsed && (
              <span className="hidden lg:inline">
                {mounted && resolvedTheme === "dark" ? "Light Mode" : "Dark Mode"}
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-30 h-14 px-4 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between pt-safe">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-indigo-600 text-white font-bold flex items-center justify-center text-xs shrink-0">
            RB
          </div>
          <span className="font-semibold text-base truncate">{currentNav.label}</span>
        </div>
        <button
          onClick={toggleTheme}
          aria-label="Toggle dark mode"
          className="min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {mounted && resolvedTheme === "dark" ? (
            <Sun className="w-5 h-5" />
          ) : (
            <Moon className="w-5 h-5" />
          )}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 w-full max-w-6xl mx-auto px-4 py-5 md:px-8 md:py-7 pb-24 md:pb-10">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {MOBILE_TABS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 min-h-11 text-[11px] font-medium ${
                  active
                    ? "text-indigo-600 dark:text-indigo-400"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-1 min-h-11 text-[11px] font-medium ${
              isMoreActive
                ? "text-indigo-600 dark:text-indigo-400"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Sheet */}
      <BottomSheet open={moreOpen} title="More Pages" onClose={() => setMoreOpen(false)}>
        <div className="space-y-2">
          {MOBILE_MORE.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                className={`flex items-center gap-3 min-h-12 px-4 rounded-xl text-base font-medium ${
                  active
                    ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
                    : "bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200"
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </BottomSheet>
    </div>
  );
}
