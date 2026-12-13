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
} from "lucide-react";
import { Skeleton } from "@/components/ui/Primitives";

export default function OverviewPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    profileName: "",
    completeness: 0,
    completenessTip: "",
    baseResumes: 0,
    tailoredResumes: 0,
    jobsFound: 0,
    applied: 0,
    needsYou: 0,
    recentTailored: [] as Array<{ id: number; title: string; atsScore: number; createdAt: string }>,
  });

  useEffect(() => {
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
          completeness: Math.round((doneCount / checks.length) * 100),
          completenessTip: missing ? missing.tip : "Your Master Profile is complete!",
          baseResumes: bases.baseResumes?.length || 0,
          tailoredResumes: tailored.tailoredResumes?.length || 0,
          jobsFound: jobs.jobs?.length || 0,
          applied: appList.filter((a: { status: string }) => a.status === "applied").length,
          needsYou: appList.filter((a: { status: string }) => a.status === "needs_you").length,
          recentTailored: (tailored.tailoredResumes || []).slice(0, 4),
        });
      })
      .finally(() => setLoading(false));
  }, []);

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
            Edit Profile →
          </Link>
        </div>
      </div>

      {/* Stats */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard label="Role Resumes" value={stats.baseResumes} sub="Saved variants" />
          <StatCard label="JD Tailored" value={stats.tailoredResumes} sub="Fact-locked" />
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
          desc="Switch between 7 trending IT formats and share PDF"
        />
        <QuickLink
          href="/profile"
          icon={<UserCircle className="w-5 h-5 text-indigo-600" />}
          title="Update Skills & Certifications"
          desc="Add with AI or edit tabs — syncs to all resumes"
        />
      </div>

      {/* Recent Tailored Resumes */}
      {stats.recentTailored.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="font-semibold text-sm">Recent Tailored Resumes</div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {stats.recentTailored.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                <span className="truncate font-medium">{item.title}</span>
                <span className="shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                  {item.atsScore}% ATS
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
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
