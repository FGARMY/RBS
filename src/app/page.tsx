"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  UserCircle,
  FolderGit2,
  Sparkles,
  Briefcase,
  AlertTriangle,
  ArrowRight,
  Download,
  FileText,
  Flame,
  Clock,
} from "lucide-react";
import { Skeleton } from "@/components/ui/Primitives";
import { DashboardChat } from "@/components/DashboardChat";

interface BaseResumeRow {
  id: number;
  name: string;
  roleTag: string;
  templateId: string;
  useCount?: number;
  lastUsedAt?: string;
  updatedAt: string;
}

interface TailoredRow {
  id: number;
  title: string;
  templateId: string;
  atsScore: number;
  createdAt: string;
}

export default function OverviewPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    profileName: "",
    experiences: 0,
    projects: 0,
    skills: 0,
    certifications: 0,
    completeness: 0,
    completenessTip: "",
    baseResumes: [] as BaseResumeRow[],
    tailoredResumes: [] as TailoredRow[],
    jobsFound: 0,
    applied: 0,
    needsYou: 0,
  });

  function loadDashboard() {
    Promise.all([
      fetch("/api/profile").then((r) => r.json()),
      fetch("/api/resumes/base").then((r) => r.json()),
      fetch("/api/resumes/tailor").then((r) => r.json()),
      fetch("/api/jobs").then((r) => r.json()),
      fetch("/api/applications").then((r) => r.json()),
    ])
      .then(([prof, bases, tailored, jobs, apps]) => {
        const d = prof.data || {};
        const checks = [
          { ok: Boolean(d.fullName && d.email), tip: "Add your name & email" },
          { ok: (d.experiences?.length || 0) > 0, tip: "Add work experience" },
          { ok: (d.projects?.length || 0) > 0, tip: "Add at least 1 project" },
          { ok: (d.skills?.length || 0) >= 5, tip: "Add at least 5 skills" },
          { ok: (d.educations?.length || 0) > 0, tip: "Add your education" },
          { ok: (d.certifications?.length || 0) > 0, tip: "Add a certification" },
        ];
        const doneCount = checks.filter((c) => c.ok).length;
        const missing = checks.find((c) => !c.ok);
        const appList = apps.applications || [];

        setStats({
          profileName: d.fullName || "",
          experiences: d.experiences?.length || 0,
          projects: d.projects?.length || 0,
          skills: d.skills?.length || 0,
          certifications: d.certifications?.length || 0,
          completeness: Math.round((doneCount / checks.length) * 100),
          completenessTip: missing ? missing.tip : "Your Master Profile is complete!",
          baseResumes: (bases.baseResumes || []) as BaseResumeRow[],
          tailoredResumes: (tailored.tailoredResumes || []) as TailoredRow[],
          jobsFound: jobs.jobs?.length || 0,
          applied: appList.filter((a: { status: string }) => a.status === "applied").length,
          needsYou: appList.filter((a: { status: string }) => a.status === "needs_you").length,
        });
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const mostUsed = [...stats.baseResumes]
    .sort((a, b) => (b.useCount || 0) - (a.useCount || 0))
    .slice(0, 4);

  const recentlyUsed = [
    ...stats.baseResumes.map((b) => ({
      key: `base-${b.id}`,
      title: b.name,
      subtitle: `${b.roleTag.toUpperCase()} · ${b.useCount || 0} uses`,
      timestamp: b.lastUsedAt || b.updatedAt || "",
      pdfUrl: `/api/resumes/export?templateId=${encodeURIComponent(b.templateId)}&baseId=${b.id}&format=pdf`,
    })),
    ...stats.tailoredResumes.map((t) => ({
      key: `tailored-${t.id}`,
      title: t.title,
      subtitle: `JD Tailored · ${t.atsScore}% ATS`,
      timestamp: t.createdAt || "",
      pdfUrl: `/api/resumes/export?tailoredId=${t.id}&format=pdf`,
    })),
  ]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {stats.profileName ? `Hi, ${stats.profileName.split(" ")[0]}` : "RBS Studio"}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Private resume builder, JD tailoring & ATS auto-apply.
        </p>
      </div>

      {/* Dashboard AI Command Chat Box */}
      <DashboardChat onActionComplete={loadDashboard} />

      {/* Complete Master Resume Banner */}
      <section className="bg-gradient-to-br from-indigo-600 to-violet-700 text-white rounded-2xl p-5 shadow-md space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-100">
              <FileText className="w-3.5 h-3.5" /> Complete Master Resume
            </div>
            <div className="text-lg sm:text-xl font-bold">
              {stats.profileName || "All Skills, Experience & Projects"}
            </div>
            <div className="text-xs text-indigo-100">
              {stats.experiences} experiences · {stats.projects} projects · {stats.skills} skills ·{" "}
              {stats.certifications} certifications
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href="/api/resumes/export?templateId=devops_skills_first&format=pdf"
              download
              className="min-h-11 px-4 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Download PDF
            </a>
            <a
              href="/api/resumes/export?templateId=devops_skills_first&format=docx"
              download
              className="min-h-11 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> DOCX
            </a>
            <Link
              href="/resumes"
              className="min-h-11 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-medium inline-flex items-center gap-1.5"
            >
              Preview
            </Link>
          </div>
        </div>
      </section>

      {/* Most Used & Recently Used Resumes */}
      {loading ? (
        <div className="grid md:grid-cols-2 gap-4">
          <Skeleton className="h-52" />
          <Skeleton className="h-52" />
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {/* Most Used */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Flame className="w-4 h-4 text-orange-500" /> Most Used Resumes
              </div>
              <Link href="/resumes" className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                View all →
              </Link>
            </div>
            {mostUsed.length === 0 ? (
              <div className="text-xs text-slate-500 py-4">No saved role resumes yet.</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {mostUsed.map((b) => (
                  <div key={b.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{b.name}</div>
                      <div className="text-xs text-slate-500">
                        <span className="uppercase">{b.roleTag}</span> · {b.useCount || 0} uses
                      </div>
                    </div>
                    <a
                      href={`/api/resumes/export?templateId=${encodeURIComponent(b.templateId)}&baseId=${b.id}&format=pdf`}
                      download
                      className="min-h-9 px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-medium inline-flex items-center gap-1 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recently Used */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Clock className="w-4 h-4 text-sky-500" /> Recently Used Resumes
              </div>
              <Link href="/tailor" className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                Tailor new →
              </Link>
            </div>
            {recentlyUsed.length === 0 ? (
              <div className="text-xs text-slate-500 py-4">No resume activity yet.</div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentlyUsed.map((item) => (
                  <div key={item.key} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{item.title}</div>
                      <div className="text-xs text-slate-500 truncate">{item.subtitle}</div>
                    </div>
                    <a
                      href={item.pdfUrl}
                      download
                      className="min-h-9 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium inline-flex items-center gap-1 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Profile Completeness Meter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-2.5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">Master Profile Completeness</span>
          <span className="font-bold text-indigo-600 dark:text-indigo-400">
            {loading ? "—" : `${stats.completeness}%`}
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-indigo-600 rounded-full transition-all duration-500"
            style={{ width: `${stats.completeness}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>{stats.completenessTip}</span>
          <Link href="/profile" className="text-indigo-600 dark:text-indigo-400 font-medium">
            Edit / Sync GitHub →
          </Link>
        </div>
      </div>

      {/* Stats */}
      {!loading && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard label="Role Resumes" value={stats.baseResumes.length} sub="Saved variants" />
          <StatCard label="JD Tailored" value={stats.tailoredResumes.length} sub="Fact-locked" />
          <StatCard label="Jobs Found" value={stats.jobsFound} sub="Ranked feed" />
          <StatCard
            label="Applied"
            value={stats.applied}
            sub={stats.needsYou > 0 ? `${stats.needsYou} need you` : "All clear"}
          />
        </div>
      )}

      {stats.needsYou > 0 && (
        <Link
          href="/tracker"
          className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-2xl p-4 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <div className="font-semibold text-sm text-amber-900 dark:text-amber-200">
                {stats.needsYou} job(s) waiting in Needs You
              </div>
              <div className="text-xs text-amber-700 dark:text-amber-400">
                Tap to review screenshots & complete manually
              </div>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-amber-600 shrink-0" />
        </Link>
      )}

      {/* Quick Actions */}
      <div className="grid sm:grid-cols-2 gap-3">
        <QuickLink
          href="/tailor"
          icon={<Sparkles className="w-5 h-5 text-violet-600" />}
          title="Tailor for a Job Description"
          desc="3-step guided flow with ATS score & PDF share"
        />
        <QuickLink
          href="/jobs"
          icon={<Briefcase className="w-5 h-5 text-sky-600" />}
          title="Browse & Auto-Apply Jobs"
          desc="Filter remote/ATS jobs and run dry-run or auto-apply"
        />
        <QuickLink
          href="/resumes"
          icon={<FolderGit2 className="w-5 h-5 text-emerald-600" />}
          title="Saved Role Resumes"
          desc="Switch between 7 trending IT formats and download PDF"
        />
        <QuickLink
          href="/profile"
          icon={<UserCircle className="w-5 h-5 text-indigo-600" />}
          title="Sync GitHub / Add with AI"
          desc="Pull GitHub repos or type new skills — syncs everywhere"
        />
      </div>
    </div>
  );
}

function StatCard({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
      <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
        {label}
      </div>
      <div className="text-2xl sm:text-3xl font-bold mt-1">{value}</div>
      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{sub}</div>
    </div>
  );
}

function QuickLink({
  href,
  icon,
  title,
  desc,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <Link
      href={href}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-indigo-400 transition-colors flex items-start gap-3.5 min-h-[76px]"
    >
      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 shrink-0">{icon}</div>
      <div className="min-w-0">
        <div className="font-semibold text-sm">{title}</div>
        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{desc}</div>
      </div>
    </Link>
  );
}
