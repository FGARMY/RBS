"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  UserCircle,
  FolderGit2,
  Sparkles,
  Briefcase,
  Kanban,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/profile", label: "Master Profile", icon: UserCircle },
  { href: "/resumes", label: "Saved Resumes", icon: FolderGit2 },
  { href: "/tailor", label: "JD Tailor", icon: Sparkles },
  { href: "/jobs", label: "Job Discovery", icon: Briefcase },
  { href: "/tracker", label: "Tracker & Apply", icon: Kanban },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-60 shrink-0 border-r border-slate-200 bg-white flex flex-col min-h-screen">
      <div className="p-5 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-indigo-600 text-white font-bold flex items-center justify-center text-sm">
            RB
          </div>
          <div>
            <div className="font-semibold text-sm text-slate-900">RBS Studio</div>
            <div className="text-xs text-slate-500">Private · Local SQLite</div>
          </div>
        </div>
      </div>

      <nav className="p-3 space-y-1 flex-1">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 text-xs text-slate-500">
        <div>Gemini API + Playwright</div>
        <div className="mt-0.5 text-slate-400">100% Free Self-Hosted</div>
      </div>
    </aside>
  );
}
