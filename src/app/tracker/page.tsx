"use client";

import { useEffect, useState } from "react";
import { Shield, Save } from "lucide-react";

interface AppRecord {
  id: number;
  jobId: number;
  status: string;
  mode: string;
  atsType: string;
  screenshotPath: string;
  errorMessage: string;
  appliedAt: string;
  updatedAt: string;
  job: { company: string; title: string; url: string } | null;
}

interface GuardrailSettings {
  autoApplyEnabled: boolean;
  autoApplyMode: "review" | "auto";
  dailyCap: number;
  minMatchScore: number;
  companyBlocklist: string[];
  cooldownDays: number;
  dryRun: boolean;
}

export default function TrackerPage() {
  const [apps, setApps] = useState<AppRecord[]>([]);
  const [settings, setSettings] = useState<GuardrailSettings | null>(null);
  const [blocklistText, setBlocklistText] = useState("");
  const [msg, setMsg] = useState("");

  async function loadAll() {
    const [aRes, sRes] = await Promise.all([
      fetch("/api/applications").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ]);
    setApps(aRes.applications || []);
    if (sRes.settings) {
      setSettings(sRes.settings);
      setBlocklistText((sRes.settings.companyBlocklist || []).join(", "));
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function saveSettings() {
    if (!settings) return;
    const payload = {
      ...settings,
      companyBlocklist: blocklistText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) setMsg("Guardrail settings saved.");
  }

  async function updateStatus(id: number, status: string) {
    await fetch("/api/applications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    await loadAll();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Application Tracker & Auto-Apply Guardrails</h1>
        <p className="text-sm text-slate-600">
          Review filled forms, screenshots, the Needs You queue, and configure full-auto limits.
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {msg}
        </div>
      )}

      {settings && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Shield className="w-4 h-4 text-indigo-600" /> Auto-Apply Guardrails
            </div>
            <button
              onClick={saveSettings}
              className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1"
            >
              <Save className="w-3.5 h-3.5" /> Save Settings
            </button>
          </div>

          <div className="grid md:grid-cols-5 gap-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.autoApplyEnabled}
                onChange={(e) => setSettings({ ...settings, autoApplyEnabled: e.target.checked })}
              />
              Enable Worker Auto-Apply
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.dryRun}
                onChange={(e) => setSettings({ ...settings, dryRun: e.target.checked })}
              />
              Dry-Run Only (No Submit)
            </label>
            <div>
              <span className="block text-xs text-slate-500">Mode</span>
              <select
                className="w-full border border-slate-300 rounded px-2 py-1 text-xs"
                value={settings.autoApplyMode}
                onChange={(e) =>
                  setSettings({ ...settings, autoApplyMode: e.target.value as "review" | "auto" })
                }
              >
                <option value="review">Review (One-Click)</option>
                <option value="auto">Full Auto</option>
              </select>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Daily Cap</span>
              <input
                type="number"
                className="w-full border border-slate-300 rounded px-2 py-1 text-xs"
                value={settings.dailyCap}
                onChange={(e) => setSettings({ ...settings, dailyCap: Number(e.target.value) })}
              />
            </div>
            <div>
              <span className="block text-xs text-slate-500">Min Match Score (%)</span>
              <input
                type="number"
                className="w-full border border-slate-300 rounded px-2 py-1 text-xs"
                value={settings.minMatchScore}
                onChange={(e) => setSettings({ ...settings, minMatchScore: Number(e.target.value) })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">
              Company Blocklist (comma-separated)
            </label>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
              placeholder="e.g. CurrentEmployer, Acme Corp"
              value={blocklistText}
              onChange={(e) => setBlocklistText(e.target.value)}
            />
          </div>
        </section>
      )}

      {/* Applications Table */}
      <section className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {apps.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No applications recorded yet. Go to Job Discovery to run a Dry-Run or Auto-Apply.
          </div>
        ) : (
          apps.map((app) => (
            <div key={app.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="font-semibold text-slate-900">
                  {app.job?.title || `Job #${app.jobId}`}{" "}
                  <span className="text-slate-500 font-normal">@ {app.job?.company || "Unknown"}</span>
                </div>
                <div className="text-xs text-slate-500">
                  ATS: {app.atsType} · Mode: {app.mode} · Updated: {app.updatedAt.slice(0, 16)}
                </div>
                {app.errorMessage && (
                  <div className="text-xs text-amber-700">{app.errorMessage}</div>
                )}
              </div>

              <div className="flex items-center gap-3">
                {app.screenshotPath && (
                  <a
                    href={app.screenshotPath}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-indigo-600 hover:underline"
                  >
                    View Screenshot
                  </a>
                )}
                <select
                  className="border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-medium"
                  value={app.status}
                  onChange={(e) => updateStatus(app.id, e.target.value)}
                >
                  <option value="ready">Ready</option>
                  <option value="needs_you">Needs You</option>
                  <option value="applied">Applied</option>
                  <option value="interview">Interview</option>
                  <option value="offer">Offer</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
