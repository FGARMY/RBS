"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Settings, Image as ImageIcon, AlertTriangle, ExternalLink } from "lucide-react";
import { BottomSheet, Skeleton } from "@/components/ui/Primitives";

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

const STATUSES = [
  { id: "needs_you", label: "Needs You", accent: "text-amber-700 dark:text-amber-300" },
  { id: "ready", label: "Ready", accent: "text-sky-700 dark:text-sky-300" },
  { id: "applied", label: "Applied", accent: "text-indigo-700 dark:text-indigo-300" },
  { id: "interview", label: "Interview", accent: "text-violet-700 dark:text-violet-300" },
  { id: "offer", label: "Offer", accent: "text-emerald-700 dark:text-emerald-300" },
  { id: "rejected", label: "Rejected", accent: "text-slate-600 dark:text-slate-400" },
];

export default function TrackerPage() {
  const [apps, setApps] = useState<AppRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [mobileTab, setMobileTab] = useState("needs_you");
  const [shotModal, setShotModal] = useState<AppRecord | null>(null);

  async function loadAll() {
    try {
      const res = await fetch("/api/applications").then((r) => r.json());
      const list = (res.applications || []) as AppRecord[];
      setApps(list);
      // Pick first non-empty tab on mobile if Needs You is empty
      if (list.length > 0 && !list.some((a) => a.status === "needs_you")) {
        setMobileTab(list[0].status);
      }
    } catch {
      toast.error("Failed to load applications");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function updateStatus(id: number, status: string) {
    const res = await fetch("/api/applications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setApps((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
      toast.success(`Moved to ${status.replace("_", " ")}`);
    }
  }

  const renderCard = (app: AppRecord) => (
    <div
      key={app.id}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5 shadow-2xs"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold text-sm truncate">
            {app.job?.title || `Job #${app.jobId}`}
          </div>
          <div className="text-xs text-slate-500 truncate">
            {app.job?.company || "Unknown"} · {app.atsType}
          </div>
        </div>
        {app.status === "needs_you" && (
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        )}
      </div>

      {app.errorMessage && (
        <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-lg p-2">
          {app.errorMessage}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <select
          className="flex-1 min-h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium"
          value={app.status}
          onChange={(e) => updateStatus(app.id, e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>

        {app.screenshotPath && (
          <button
            onClick={() => setShotModal(app)}
            className="min-h-10 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium inline-flex items-center gap-1"
          >
            <ImageIcon className="w-3.5 h-3.5" /> Shot
          </button>
        )}
        {app.job?.url && (
          <a
            href={app.job.url}
            target="_blank"
            rel="noreferrer"
            aria-label="Open job link"
            className="min-h-10 min-w-10 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Application Tracker</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Track status, screenshots, and your Needs You queue.
          </p>
        </div>
        <Link
          href="/settings"
          className="min-h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium inline-flex items-center gap-2"
        >
          <Settings className="w-4 h-4" /> Guardrails
        </Link>
      </div>

      {loading ? (
        <div className="grid md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : apps.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2">
          <div className="font-semibold text-sm">No applications tracked yet</div>
          <p className="text-xs text-slate-500">
            Go to Job Discovery to run a Dry-Run or Auto-Apply on any listing.
          </p>
          <Link
            href="/jobs"
            className="inline-flex items-center justify-center min-h-11 px-4 mt-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
          >
            Browse Jobs
          </Link>
        </div>
      ) : (
        <>
          {/* Mobile: Status Tabs + List */}
          <div className="lg:hidden space-y-4">
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
              {STATUSES.map((s) => {
                const count = apps.filter((a) => a.status === s.id).length;
                const active = mobileTab === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => setMobileTab(s.id)}
                    className={`min-h-10 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                      active
                        ? "bg-slate-900 dark:bg-indigo-600 text-white"
                        : s.id === "needs_you" && count > 0
                        ? "bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200"
                        : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    {s.label}
                    <span className="px-1.5 py-0.5 rounded-full bg-black/10 dark:bg-white/10 text-[10px]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              {apps.filter((a) => a.status === mobileTab).length === 0 ? (
                <div className="text-center text-xs text-slate-500 py-8">
                  No applications in this status.
                </div>
              ) : (
                apps.filter((a) => a.status === mobileTab).map(renderCard)
              )}
            </div>
          </div>

          {/* Desktop: Kanban Board */}
          <div className="hidden lg:grid lg:grid-cols-3 xl:grid-cols-6 gap-3.5 items-start">
            {STATUSES.map((s) => {
              const colApps = apps.filter((a) => a.status === s.id);
              return (
                <div
                  key={s.id}
                  className="bg-slate-100/70 dark:bg-slate-900/50 rounded-2xl p-3 space-y-3 min-h-[240px]"
                >
                  <div className="flex items-center justify-between px-1">
                    <span className={`text-xs font-bold uppercase tracking-wider ${s.accent}`}>
                      {s.label}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">{colApps.length}</span>
                  </div>
                  <div className="space-y-2.5">{colApps.map(renderCard)}</div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Fullscreen Screenshot Sheet */}
      <BottomSheet
        open={Boolean(shotModal)}
        title={shotModal ? `Screenshot — ${shotModal.job?.company || "Application"}` : ""}
        onClose={() => setShotModal(null)}
      >
        {shotModal?.screenshotPath && (
          <img
            src={shotModal.screenshotPath}
            alt="Application form screenshot"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800"
          />
        )}
      </BottomSheet>
    </div>
  );
}
