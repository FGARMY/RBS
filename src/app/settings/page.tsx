"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  Shield,
  Save,
  Sparkles,
  Database,
  Download,
  Upload,
  Sun,
  Moon,
  Laptop,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { Skeleton } from "@/components/ui/Primitives";

interface GuardrailSettings {
  autoApplyEnabled: boolean;
  autoApplyMode: "review" | "auto";
  dailyCap: number;
  minMatchScore: number;
  companyBlocklist: string[];
  cooldownDays: number;
  dryRun: boolean;
}

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [settings, setSettings] = useState<GuardrailSettings | null>(null);
  const [blocklistText, setBlocklistText] = useState("");
  const [geminiInfo, setGeminiInfo] = useState({ hasKey: false, model: "" });
  const [testingGemini, setTestingGemini] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/settings").then((r) => r.json()),
      fetch("/api/settings/test-gemini").then((r) => r.json()),
    ])
      .then(([sRes, gRes]) => {
        if (sRes.settings) {
          setSettings(sRes.settings);
          setBlocklistText((sRes.settings.companyBlocklist || []).join(", "));
        }
        setGeminiInfo(gRes);
      })
      .catch(() => toast.error("Failed to load settings"));
  }, []);

  async function saveSettings() {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          companyBlocklist: blocklistText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) throw new Error("Save failed");
      toast.success("Guardrail settings saved");
    } catch {
      toast.error("Could not save settings");
    } finally {
      setSaving(false);
    }
  }

  async function testGemini() {
    setTestingGemini(true);
    try {
      const res = await fetch("/api/settings/test-gemini", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Test failed");
      toast.success(`Gemini connected (${json.model})`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gemini test failed");
    } finally {
      setTestingGemini(false);
    }
  }

  async function restoreBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/settings/backup", { method: "POST", body: fd });
    const json = await res.json();
    if (res.ok) {
      toast.success(json.message || "Database restored");
    } else {
      toast.error(json.error || "Restore failed");
    }
  }

  async function importJsonSync(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await fetch("/api/settings/sync-json", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: text,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Sync failed");
      toast.success(json.message || "Data synced!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "JSON sync failed");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Auto-apply guardrails, Gemini API status, database backup, and appearance.
        </p>
      </div>

      {/* Auto-Apply Guardrails */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-semibold">
            <Shield className="w-5 h-5 text-indigo-600" /> Auto-Apply Guardrails
          </div>
          <button
            onClick={saveSettings}
            disabled={saving || !settings}
            className="min-h-11 px-4 rounded-xl bg-indigo-600 text-white text-sm font-medium inline-flex items-center gap-1.5 hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save"}
          </button>
        </div>

        {!settings ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 min-h-12 cursor-pointer">
                <div>
                  <div className="text-sm font-medium">Enable Worker Auto-Apply</div>
                  <div className="text-xs text-slate-500">Background cron applies to high matches</div>
                </div>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-indigo-600"
                  checked={settings.autoApplyEnabled}
                  onChange={(e) =>
                    setSettings({ ...settings, autoApplyEnabled: e.target.checked })
                  }
                />
              </label>

              <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 min-h-12 cursor-pointer">
                <div>
                  <div className="text-sm font-medium">Dry-Run Only (No Submit)</div>
                  <div className="text-xs text-slate-500">Fills forms & saves screenshots safely</div>
                </div>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-indigo-600"
                  checked={settings.dryRun}
                  onChange={(e) => setSettings({ ...settings, dryRun: e.target.checked })}
                />
              </label>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">Mode</label>
                <select
                  className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base md:text-sm"
                  value={settings.autoApplyMode}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      autoApplyMode: e.target.value as "review" | "auto",
                    })
                  }
                >
                  <option value="review">Review (One-Click Approve)</option>
                  <option value="auto">Full Auto</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                  Daily Cap ({settings.dailyCap} apps/day)
                </label>
                <input
                  type="range"
                  min={1}
                  max={30}
                  className="w-full accent-indigo-600 mt-2"
                  value={settings.dailyCap}
                  onChange={(e) =>
                    setSettings({ ...settings, dailyCap: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                  Min Match Score ({settings.minMatchScore}%)
                </label>
                <input
                  type="range"
                  min={40}
                  max={95}
                  step={5}
                  className="w-full accent-indigo-600 mt-2"
                  value={settings.minMatchScore}
                  onChange={(e) =>
                    setSettings({ ...settings, minMatchScore: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                Company Blocklist (comma-separated)
              </label>
              <input
                className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base md:text-sm"
                placeholder="e.g. CurrentEmployer, ExampleCorp"
                value={blocklistText}
                onChange={(e) => setBlocklistText(e.target.value)}
              />
            </div>
          </div>
        )}
      </section>

      {/* Gemini API & Database Backup */}
      <div className="grid md:grid-cols-2 gap-4">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 font-semibold">
            <Sparkles className="w-5 h-5 text-violet-600" /> Gemini AI Connection
          </div>
          <div className="text-sm space-y-1.5">
            <div className="flex items-center gap-2">
              <CheckCircle2
                className={`w-4 h-4 ${geminiInfo.hasKey ? "text-emerald-500" : "text-slate-400"}`}
              />
              <span>
                API Key:{" "}
                <strong>{geminiInfo.hasKey ? "Configured in .env" : "Missing"}</strong>
              </span>
            </div>
            <div className="text-slate-600 dark:text-slate-400">
              Active Model: <code className="text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{geminiInfo.model || "..."}</code>
            </div>
          </div>
          <button
            onClick={testGemini}
            disabled={testingGemini}
            className="min-h-11 w-full sm:w-auto px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {testingGemini && <Loader2 className="w-4 h-4 animate-spin" />}
            Test Gemini Connection
          </button>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 font-semibold">
            <Database className="w-5 h-5 text-emerald-600" /> Data Sync & Backup
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Use <strong>Export / Import JSON</strong> to copy all your data between your PC and Vercel (Turso), or backup your local SQLite file.
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/settings/sync-json"
              download
              className="min-h-11 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> Export JSON
            </a>
            <label className="min-h-11 px-4 rounded-xl border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 text-sm font-medium inline-flex items-center gap-2 cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-950/40">
              <Upload className="w-4 h-4" /> Import JSON
              <input type="file" accept=".json" className="hidden" onChange={importJsonSync} />
            </label>
            <a
              href="/api/settings/backup"
              className="min-h-11 px-3.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Local .db
            </a>
            <label className="min-h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              <Upload className="w-3.5 h-3.5" /> Restore .db
              <input type="file" accept=".db,.sqlite" className="hidden" onChange={restoreBackup} />
            </label>
          </div>
        </section>
      </div>

      {/* Theme */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="font-semibold text-sm">Appearance</div>
        <div className="grid grid-cols-3 gap-2 max-w-md">
          {[
            { id: "light", label: "Light", icon: Sun },
            { id: "dark", label: "Dark", icon: Moon },
            { id: "system", label: "System", icon: Laptop },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => setTheme(opt.id)}
                className={`min-h-11 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 ${
                  active
                    ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
                    : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="w-4 h-4" /> {opt.label}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
