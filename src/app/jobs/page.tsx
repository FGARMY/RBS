"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  RefreshCw,
  Plus,
  Sparkles,
  Send,
  ExternalLink,
  Loader2,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { BottomSheet, Skeleton } from "@/components/ui/Primitives";

interface JobRow {
  id: number;
  source: string;
  company: string;
  title: string;
  location: string;
  remoteType: string;
  atsType: string;
  url: string;
  applyUrl: string;
  description: string;
  matchScore: number;
  matchReason: string;
  status: string;
  discoveredAt: string;
}

export default function JobsPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [searches, setSearches] = useState<Array<{ id: number; name: string; query: string }>>([]);
  const [companies, setCompanies] = useState<
    Array<{ id: number; name: string; atsType: string; boardToken: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [discovering, setDiscovering] = useState(false);
  const [busyJobId, setBusyJobId] = useState<number | null>(null);

  // Filters
  const [searchText, setSearchText] = useState("");
  const [filterRemote, setFilterRemote] = useState(false);
  const [filterHighScore, setFilterHighScore] = useState(false);
  const [filterAts, setFilterAts] = useState(false);
  const [sortBy, setSortBy] = useState<"score" | "newest">("score");

  // Sheets
  const [selectedJob, setSelectedJob] = useState<JobRow | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  const [newSearch, setNewSearch] = useState("");
  const [newCompany, setNewCompany] = useState({ name: "", atsType: "greenhouse", boardToken: "" });
  const [manualJob, setManualJob] = useState({ company: "", title: "", url: "", description: "" });

  async function loadAll() {
    try {
      const [jRes, sRes] = await Promise.all([
        fetch("/api/jobs").then((r) => r.json()),
        fetch("/api/searches").then((r) => r.json()),
      ]);
      setJobs(jRes.jobs || []);
      setSearches(sRes.searches || []);
      setCompanies(sRes.companies || []);
    } catch {
      toast.error("Failed to load jobs");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const filteredJobs = useMemo(() => {
    const q = searchText.toLowerCase().trim();
    return jobs
      .filter((j) => {
        if (q && !`${j.title} ${j.company} ${j.location}`.toLowerCase().includes(q)) return false;
        if (filterRemote && j.remoteType !== "remote" && !/remote/i.test(j.location)) return false;
        if (filterHighScore && j.matchScore < 75) return false;
        if (filterAts && !["greenhouse", "lever", "ashby", "workable"].includes(j.atsType)) return false;
        return true;
      })
      .sort((a, b) =>
        sortBy === "score"
          ? b.matchScore - a.matchScore
          : b.discoveredAt.localeCompare(a.discoveredAt)
      );
  }, [jobs, searchText, filterRemote, filterHighScore, filterAts, sortBy]);

  async function runDiscovery() {
    setDiscovering(true);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "discover" }),
      });
      const json = await res.json();
      toast.success(`Fetched ${json.fetched} listings, added ${json.inserted} new jobs`);
      await loadAll();
    } catch {
      toast.error("Job discovery failed");
    } finally {
      setDiscovering(false);
    }
  }

  async function addSearch() {
    if (!newSearch.trim()) return;
    await fetch("/api/searches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newSearch, query: newSearch, remoteOnly: true }),
    });
    setNewSearch("");
    toast.success("Search added");
    await loadAll();
  }

  async function addCompany() {
    if (!newCompany.name.trim() || !newCompany.boardToken.trim()) return;
    await fetch("/api/searches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "company", ...newCompany }),
    });
    setNewCompany({ name: "", atsType: "greenhouse", boardToken: "" });
    toast.success("Target company board added");
    await loadAll();
  }

  async function addManualJob() {
    if (!manualJob.title.trim() || !manualJob.description.trim()) return;
    await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(manualJob),
    });
    setManualJob({ company: "", title: "", url: "", description: "" });
    setManualOpen(false);
    toast.success("Job added to feed");
    await loadAll();
  }

  async function triggerApply(jobId: number, dryRun: boolean) {
    setBusyJobId(jobId);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, dryRun, mode: dryRun ? "review" : "auto" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(
        `${json.result.status.toUpperCase()}${
          json.result.errorMessage ? ` — ${json.result.errorMessage}` : ""
        }`
      );
      setSelectedJob(null);
      await loadAll();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Apply action failed");
    } finally {
      setBusyJobId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Job Discovery</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {filteredJobs.length} matching jobs · Tap any card for details & apply.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setSourcesOpen(true)}
            className="min-h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium inline-flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-4 h-4" /> Sources
          </button>
          <button
            onClick={() => setManualOpen(true)}
            className="min-h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Paste JD
          </button>
          <button
            onClick={runDiscovery}
            disabled={discovering}
            className="min-h-11 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {discovering ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            <span className="hidden sm:inline">{discovering ? "Fetching..." : "Fetch Now"}</span>
          </button>
        </div>
      </div>

      {/* Search + Filter Chips */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className="w-full min-h-11 pl-10 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-base md:text-sm"
            placeholder="Search by role, company, or location..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <FilterChip active={filterRemote} onClick={() => setFilterRemote((v) => !v)} label="Remote" />
          <FilterChip active={filterHighScore} onClick={() => setFilterHighScore((v) => !v)} label="Score ≥ 75%" />
          <FilterChip active={filterAts} onClick={() => setFilterAts((v) => !v)} label="ATS Auto-Apply" />
          <select
            className="min-h-9 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-medium ml-auto shrink-0"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "score" | "newest")}
          >
            <option value="score">Best Match</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      {/* Job Feed Cards */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2">
          <div className="font-semibold text-sm">No jobs match your filters</div>
          <p className="text-xs text-slate-500">
            Tap &ldquo;Fetch Now&rdquo; to pull live jobs or clear your filter chips.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredJobs.map((job) => (
            <button
              key={job.id}
              type="button"
              onClick={() => setSelectedJob(job)}
              className="w-full text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 rounded-2xl p-4 transition-colors space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-sm sm:text-base truncate">{job.title}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {job.company} · {job.location || "Remote"}
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                  {job.matchScore}%
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {job.source}
                </span>
                {job.atsType !== "unknown" && (
                  <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-medium">
                    ATS: {job.atsType}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 capitalize">
                  {job.status.replace("_", " ")}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Job Details Bottom Sheet */}
      <BottomSheet
        open={Boolean(selectedJob)}
        title={selectedJob ? `${selectedJob.title} @ ${selectedJob.company}` : ""}
        onClose={() => setSelectedJob(null)}
      >
        {selectedJob && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                {selectedJob.matchScore}% Match
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
                {selectedJob.location || "Remote"}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
                ATS: {selectedJob.atsType}
              </span>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400">
              {selectedJob.matchReason}
            </div>

            <div className="max-h-56 overflow-y-auto rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
              {selectedJob.description.slice(0, 2500)}
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <button
                onClick={() => triggerApply(selectedJob.id, true)}
                disabled={busyJobId === selectedJob.id}
                className="min-h-12 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                {busyJobId === selectedJob.id ? "Running..." : "Tailor & Dry-Run"}
              </button>
              <button
                onClick={() => triggerApply(selectedJob.id, false)}
                disabled={busyJobId === selectedJob.id}
                className="min-h-12 rounded-xl bg-indigo-600 text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" /> Auto-Apply
              </button>
            </div>

            {selectedJob.url && (
              <a
                href={selectedJob.url}
                target="_blank"
                rel="noreferrer"
                className="min-h-11 w-full rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium inline-flex items-center justify-center gap-2"
              >
                Open Original Listing <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        )}
      </BottomSheet>

      {/* Sources Sheet */}
      <BottomSheet open={sourcesOpen} title="Job Sources & ATS Boards" onClose={() => setSourcesOpen(false)}>
        <div className="space-y-5">
          <div className="space-y-2.5">
            <div className="text-sm font-semibold">Saved Searches ({searches.length})</div>
            <div className="flex gap-2">
              <input
                className="flex-1 min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base md:text-sm"
                placeholder="e.g. devops, cloud security"
                value={newSearch}
                onChange={(e) => setNewSearch(e.target.value)}
              />
              <button onClick={addSearch} className="min-h-11 px-4 rounded-xl bg-indigo-600 text-white text-sm font-medium">
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {searches.map((s) => (
                <span key={s.id} className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs">
                  {s.query}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="text-sm font-semibold">Target Company Boards ({companies.length})</div>
            <div className="grid grid-cols-2 gap-2">
              <input
                className="min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base md:text-sm"
                placeholder="Company"
                value={newCompany.name}
                onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
              />
              <select
                className="min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base md:text-sm"
                value={newCompany.atsType}
                onChange={(e) => setNewCompany({ ...newCompany, atsType: e.target.value })}
              >
                <option value="greenhouse">Greenhouse</option>
                <option value="lever">Lever</option>
                <option value="ashby">Ashby</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                className="flex-1 min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base md:text-sm"
                placeholder="Board token (e.g. stripe, datadog)"
                value={newCompany.boardToken}
                onChange={(e) => setNewCompany({ ...newCompany, boardToken: e.target.value })}
              />
              <button onClick={addCompany} className="min-h-11 px-4 rounded-xl bg-indigo-600 text-white text-sm font-medium">
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {companies.map((c) => (
                <span key={c.id} className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs">
                  {c.name} ({c.atsType})
                </span>
              ))}
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* Manual Job Sheet */}
      <BottomSheet open={manualOpen} title="Add Job Manually" onClose={() => setManualOpen(false)}>
        <div className="space-y-3">
          <input
            className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base md:text-sm"
            placeholder="Company"
            value={manualJob.company}
            onChange={(e) => setManualJob({ ...manualJob, company: e.target.value })}
          />
          <input
            className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base md:text-sm"
            placeholder="Job Title"
            value={manualJob.title}
            onChange={(e) => setManualJob({ ...manualJob, title: e.target.value })}
          />
          <input
            className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base md:text-sm"
            placeholder="Apply URL (Greenhouse/Lever/Ashby/etc.)"
            value={manualJob.url}
            onChange={(e) => setManualJob({ ...manualJob, url: e.target.value })}
          />
          <textarea
            rows={5}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-base md:text-sm"
            placeholder="Paste job description..."
            value={manualJob.description}
            onChange={(e) => setManualJob({ ...manualJob, description: e.target.value })}
          />
          <button
            onClick={addManualJob}
            className="w-full min-h-12 rounded-xl bg-indigo-600 text-white font-semibold text-sm"
          >
            Add Job to Feed
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`min-h-9 px-3.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
        active
          ? "bg-indigo-600 text-white border-indigo-600"
          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
      }`}
    >
      {label}
    </button>
  );
}
