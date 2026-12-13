"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Plus, Sparkles, Send, ExternalLink, Loader2 } from "lucide-react";

interface JobRow {
  id: number;
  source: string;
  company: string;
  title: string;
  location: string;
  atsType: string;
  url: string;
  applyUrl: string;
  matchScore: number;
  matchReason: string;
  status: string;
}

export default function JobsPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [searches, setSearches] = useState<Array<{ id: number; name: string; query: string }>>([]);
  const [companies, setCompanies] = useState<
    Array<{ id: number; name: string; atsType: string; boardToken: string }>
  >([]);
  const [discovering, setDiscovering] = useState(false);
  const [busyJobId, setBusyJobId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");

  const [newSearch, setNewSearch] = useState({ query: "devops", remoteOnly: true });
  const [newCompany, setNewCompany] = useState({
    name: "",
    atsType: "greenhouse",
    boardToken: "",
  });
  const [manualJob, setManualJob] = useState({
    company: "",
    title: "",
    url: "",
    description: "",
  });

  async function loadAll() {
    const [jRes, sRes] = await Promise.all([
      fetch("/api/jobs").then((r) => r.json()),
      fetch("/api/searches").then((r) => r.json()),
    ]);
    setJobs(jRes.jobs || []);
    setSearches(sRes.searches || []);
    setCompanies(sRes.companies || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function runDiscovery() {
    setDiscovering(true);
    setMsg("");
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "discover" }),
      });
      const json = await res.json();
      setMsg(`Discovery finished: fetched ${json.fetched} listings, added ${json.inserted} new jobs.`);
      await loadAll();
    } finally {
      setDiscovering(false);
    }
  }

  async function addSearch() {
    if (!newSearch.query.trim()) return;
    await fetch("/api/searches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newSearch.query,
        query: newSearch.query,
        remoteOnly: newSearch.remoteOnly,
      }),
    });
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
    await loadAll();
  }

  async function triggerApply(jobId: number, dryRun: boolean) {
    setBusyJobId(jobId);
    setMsg("");
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, dryRun, mode: dryRun ? "review" : "auto" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setMsg(
        `Job #${jobId}: ${json.result.status}${
          json.result.errorMessage ? ` — ${json.result.errorMessage}` : ""
        }`
      );
      await loadAll();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusyJobId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Job Discovery & Auto-Apply</h1>
          <p className="text-sm text-slate-600">
            Free sources: Remotive, RemoteOK, Arbeitnow, plus Greenhouse / Lever / Ashby company boards.
          </p>
        </div>
        <button
          onClick={runDiscovery}
          disabled={discovering}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium inline-flex items-center gap-2 hover:bg-indigo-700 disabled:opacity-50"
        >
          {discovering ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          {discovering ? "Fetching Jobs..." : "Fetch Jobs Now"}
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-sm text-indigo-800">
          {msg}
        </div>
      )}

      {/* Config Cards */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="font-semibold text-sm">Saved Searches ({searches.length})</div>
          <div className="flex gap-2">
            <input
              className="flex-1 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
              placeholder="e.g. devops, fullstack"
              value={newSearch.query}
              onChange={(e) => setNewSearch({ ...newSearch, query: e.target.value })}
            />
            <button onClick={addSearch} className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {searches.map((s) => (
              <span key={s.id} className="px-2 py-0.5 bg-slate-100 rounded text-xs">
                {s.query}
              </span>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="font-semibold text-sm">Target ATS Boards ({companies.length})</div>
          <div className="grid grid-cols-3 gap-1.5">
            <input
              className="border border-slate-300 rounded px-2 py-1 text-xs"
              placeholder="Company"
              value={newCompany.name}
              onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
            />
            <select
              className="border border-slate-300 rounded px-1.5 py-1 text-xs"
              value={newCompany.atsType}
              onChange={(e) => setNewCompany({ ...newCompany, atsType: e.target.value })}
            >
              <option value="greenhouse">Greenhouse</option>
              <option value="lever">Lever</option>
              <option value="ashby">Ashby</option>
            </select>
            <div className="flex gap-1">
              <input
                className="w-full border border-slate-300 rounded px-2 py-1 text-xs"
                placeholder="token"
                value={newCompany.boardToken}
                onChange={(e) => setNewCompany({ ...newCompany, boardToken: e.target.value })}
              />
              <button onClick={addCompany} className="px-2 bg-slate-900 text-white rounded text-xs">
                +
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {companies.map((c) => (
              <span key={c.id} className="px-2 py-0.5 bg-slate-100 rounded text-xs">
                {c.name} ({c.atsType})
              </span>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="font-semibold text-sm">Paste Job Link / JD Manually</div>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              className="border border-slate-300 rounded px-2 py-1 text-xs"
              placeholder="Company"
              value={manualJob.company}
              onChange={(e) => setManualJob({ ...manualJob, company: e.target.value })}
            />
            <input
              className="border border-slate-300 rounded px-2 py-1 text-xs"
              placeholder="Job Title"
              value={manualJob.title}
              onChange={(e) => setManualJob({ ...manualJob, title: e.target.value })}
            />
          </div>
          <input
            className="w-full border border-slate-300 rounded px-2 py-1 text-xs"
            placeholder="Apply URL (Greenhouse/Lever/Ashby/etc.)"
            value={manualJob.url}
            onChange={(e) => setManualJob({ ...manualJob, url: e.target.value })}
          />
          <div className="flex gap-1.5">
            <input
              className="flex-1 border border-slate-300 rounded px-2 py-1 text-xs"
              placeholder="Paste JD text..."
              value={manualJob.description}
              onChange={(e) => setManualJob({ ...manualJob, description: e.target.value })}
            />
            <button onClick={addManualJob} className="px-3 py-1 bg-slate-900 text-white rounded text-xs">
              Add
            </button>
          </div>
        </div>
      </div>

      {/* Job Feed */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {jobs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No jobs yet. Add a search query (like &ldquo;devops&rdquo; or &ldquo;fullstack&rdquo;) and click Fetch Jobs Now.
          </div>
        ) : (
          jobs.map((job) => (
            <div key={job.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
                    {job.matchScore}% match
                  </span>
                  <span className="font-semibold text-slate-900">{job.title}</span>
                  <span className="text-sm text-slate-600">@ {job.company}</span>
                </div>
                <div className="text-xs text-slate-500">
                  {job.location || "Remote"} · Source: {job.source} · ATS: {job.atsType} · Status:{" "}
                  <span className="font-medium text-slate-700">{job.status}</span>
                </div>
                <div className="text-xs text-slate-600">{job.matchReason}</div>
              </div>

              <div className="flex items-center gap-2">
                {job.url && (
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50"
                    title="Open Job Page"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <button
                  onClick={() => triggerApply(job.id, true)}
                  disabled={busyJobId === job.id}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {busyJobId === job.id ? "Running..." : "Tailor & Dry-Run"}
                </button>
                <button
                  onClick={() => triggerApply(job.id, false)}
                  disabled={busyJobId === job.id}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" /> Auto-Apply
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
