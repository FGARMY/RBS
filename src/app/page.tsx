"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  UserCircle,
  FolderGit2,
  Sparkles,
  Briefcase,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

export default function OverviewPage() {
  const [stats, setStats] = useState({
    profileName: "",
    experiences: 0,
    skills: 0,
    baseResumes: 0,
    tailoredResumes: 0,
    jobsFound: 0,
    applied: 0,
    needsYou: 0,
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
        const appList = apps.applications || [];
        setStats({
          profileName: prof.data?.fullName || "",
          experiences: prof.data?.experiences?.length || 0,
          skills: prof.data?.skills?.length || 0,
          baseResumes: bases.baseResumes?.length || 0,
          tailoredResumes: tailored.tailoredResumes?.length || 0,
          jobsFound: jobs.jobs?.length || 0,
          applied: appList.filter((a: { status: string }) => a.status === "applied").length,
          needsYou: appList.filter((a: { status: string }) => a.status === "needs_you").length,
        });
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {stats.profileName ? `Welcome back, ${stats.profileName}` : "Personalized Resume Builder & Auto-Apply"}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Private, local-first workspace powered by SQLite, Gemini API, and Playwright.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Base Resumes" value={stats.baseResumes} sub="DevOps, Full Stack, etc." />
        <StatCard label="JD Tailored" value={stats.tailoredResumes} sub="Fact-locked versions" />
        <StatCard label="Jobs Discovered" value={stats.jobsFound} sub="Ranked by match score" />
        <StatCard
          label="Applications"
          value={stats.applied}
          sub={stats.needsYou > 0 ? `${stats.needsYou} need your review` : "All clear"}
        />
      </div>

      {stats.needsYou > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <div>
              <div className="font-medium text-amber-900">
                {stats.needsYou} application(s) paused in the Needs You queue
              </div>
              <div className="text-xs text-amber-700">
                CAPTCHA, login wall, or low-confidence screening question detected.
              </div>
            </div>
          </div>
          <Link
            href="/tracker"
            className="px-3 py-1.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700"
          >
            Review Queue
          </Link>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <ActionCard
          href="/profile"
          icon={<UserCircle className="w-5 h-5 text-indigo-600" />}
          title="1. Master Profile & Answer Bank"
          desc={
            stats.skills > 0
              ? `${stats.experiences} experiences · ${stats.skills} skills loaded`
              : "Upload your existing PDF/DOCX resume to populate your single source of truth."
          }
          done={stats.skills > 0}
        />
        <ActionCard
          href="/resumes"
          icon={<FolderGit2 className="w-5 h-5 text-emerald-600" />}
          title="2. Saved Role Resumes (7 Trending Formats)"
          desc="Create reusable DevOps, Full Stack, Backend, or SRE base resumes with version history."
          done={stats.baseResumes > 0}
        />
        <ActionCard
          href="/tailor"
          icon={<Sparkles className="w-5 h-5 text-violet-600" />}
          title="3. Tailor Resume to a Job Description"
          desc="Paste any JD, rewrite bullets in Google XYZ style, verify Fact-Lock, and export PDF/DOCX."
          done={stats.tailoredResumes > 0}
        />
        <ActionCard
          href="/jobs"
          icon={<Briefcase className="w-5 h-5 text-sky-600" />}
          title="4. Job Discovery & Auto-Apply"
          desc="Fetch jobs from Greenhouse, Lever, Ashby, Remotive & RemoteOK and auto-fill ATS forms."
          done={stats.jobsFound > 0}
        />
      </div>
    </div>
  );
}

function StatCard({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</div>
      <div className="text-3xl font-bold text-slate-900 mt-1">{value}</div>
      <div className="text-xs text-slate-500 mt-1">{sub}</div>
    </div>
  );
}

function ActionCard({
  href,
  icon,
  title,
  desc,
  done,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  desc: string;
  done: boolean;
}) {
  return (
    <Link
      href={href}
      className="bg-white border border-slate-200 rounded-xl p-5 hover:border-indigo-300 hover:shadow-sm transition-all flex items-start justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">{icon}</div>
        <div>
          <div className="font-semibold text-slate-900">{title}</div>
          <div className="text-sm text-slate-600 mt-1">{desc}</div>
        </div>
      </div>
      {done && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />}
    </Link>
  );
}
