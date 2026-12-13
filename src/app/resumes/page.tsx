"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { TEMPLATE_CATALOG } from "@/templates/catalog";
import type { ResumeData, TemplateId } from "@/lib/types";
import { shareOrDownloadBlob } from "@/lib/download";
import {
  Plus,
  Download,
  Share2,
  Eye,
  Trash2,
  Copy,
  Loader2,
} from "lucide-react";
import {
  BottomSheet,
  ConfirmDialog,
  ScaledResumePreview,
  Skeleton,
} from "@/components/ui/Primitives";

interface BaseResumeRow {
  id: number;
  name: string;
  roleTag: string;
  templateId: TemplateId;
  headline: string;
  summary: string;
  version: number;
  updatedAt: string;
}

export default function SavedResumesPage() {
  const [bases, setBases] = useState<BaseResumeRow[]>([]);
  const [profileData, setProfileData] = useState<ResumeData | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>("devops_skills_first");
  const [previewHtml, setPreviewHtml] = useState("");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BaseResumeRow | null>(null);

  const [newForm, setNewForm] = useState({
    name: "DevOps Engineer Base",
    roleTag: "devops",
    templateId: "devops_skills_first" as TemplateId,
    headline: "DevOps & Cloud Engineer | AWS · Docker · Kubernetes · Terraform",
  });

  async function loadAll() {
    try {
      const [bRes, pRes] = await Promise.all([
        fetch("/api/resumes/base").then((r) => r.json()),
        fetch("/api/profile").then((r) => r.json()),
      ]);
      setBases(bRes.baseResumes || []);
      setProfileData(pRes.data || null);
    } catch {
      toast.error("Failed to load resumes");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  // Debounced HTML preview
  useEffect(() => {
    if (!profileData) return;
    const timer = setTimeout(() => {
      fetch("/api/resumes/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: profileData,
          templateId: selectedTemplate,
          format: "html",
        }),
      })
        .then((r) => r.text())
        .then(setPreviewHtml)
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [profileData, selectedTemplate]);

  async function createBase() {
    const res = await fetch("/api/resumes/base", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newForm,
        summary: profileData?.summary || "",
      }),
    });
    if (res.ok) {
      toast.success("Role resume saved");
      setCreateOpen(false);
      await loadAll();
    } else {
      toast.error("Failed to create resume");
    }
  }

  async function duplicateBase(b: BaseResumeRow) {
    const res = await fetch("/api/resumes/base", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `${b.name} (Copy)`,
        roleTag: b.roleTag,
        templateId: b.templateId,
        headline: b.headline,
        summary: b.summary,
      }),
    });
    if (res.ok) {
      toast.success("Duplicated resume");
      await loadAll();
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await fetch(`/api/resumes/base?id=${deleteTarget.id}`, { method: "DELETE" });
    toast.success(`Deleted "${deleteTarget.name}"`);
    setDeleteTarget(null);
    await loadAll();
  }

  async function exportOrShare(
    format: "pdf" | "docx",
    share = false,
    tpl?: TemplateId
  ) {
    if (!profileData) return;
    setExporting(true);
    try {
      const chosenTpl = tpl || selectedTemplate;
      const filename = `${(profileData.fullName || "Resume").replace(/\s+/g, "_")}_${chosenTpl}.${format}`;
      const res = await fetch("/api/resumes/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: profileData,
          templateId: chosenTpl,
          format,
          filename,
        }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const mime =
        format === "pdf"
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

      const outcome = await shareOrDownloadBlob(blob, filename, mime, share);
      if (outcome === "downloaded") {
        toast.success(`Downloaded ${filename}`);
      } else if (outcome === "shared") {
        toast.success("Shared successfully");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Saved Resumes</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Role variants & all 7 trending IT resume formats.
          </p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="min-h-11 px-4 rounded-xl bg-indigo-600 text-white text-sm font-medium inline-flex items-center gap-1.5 hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" /> New Role Resume
        </button>
      </div>

      {/* Role Resume Cards */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : (
        <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {bases.map((b) => (
            <div
              key={b.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{b.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    <span className="uppercase font-medium text-indigo-600 dark:text-indigo-400">
                      {b.roleTag}
                    </span>{" "}
                    · v{b.version}
                  </div>
                </div>
                <div className="flex items-center">
                  <button
                    onClick={() => duplicateBase(b)}
                    aria-label="Duplicate"
                    className="min-h-9 min-w-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(b)}
                    aria-label="Delete"
                    className="min-h-9 min-w-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {TEMPLATE_CATALOG.find((t) => t.id === b.templateId)?.name || b.templateId}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => setSelectedTemplate(b.templateId)}
                  className="min-h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium inline-flex items-center justify-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> View
                </button>
                <a
                  href={`/api/resumes/export?templateId=${encodeURIComponent(b.templateId)}&baseId=${b.id}&format=pdf`}
                  download
                  className="min-h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-medium inline-flex items-center justify-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> PDF
                </a>
                <button
                  onClick={() => exportOrShare("pdf", true, b.templateId)}
                  className="min-h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center justify-center gap-1"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Template Picker (Horizontal Carousel on Phone, Sidebar on Desktop) + Scaled Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 min-w-0 space-y-2">
          <div className="font-semibold text-sm">7 Trending IT Formats</div>
          <div className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-visible no-scrollbar pb-1 max-w-full">
            {TEMPLATE_CATALOG.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelectedTemplate(t.id)}
                className={`w-64 lg:w-full shrink-0 text-left p-3.5 rounded-2xl border transition-all ${
                  selectedTemplate === t.id
                    ? "border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/50"
                    : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm truncate">{t.name}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                      t.atsSafe
                        ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300"
                        : "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300"
                    }`}
                  >
                    {t.badge}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                  {t.tagline}
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-sm">Live Scaled Preview</span>
            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/resumes/export?templateId=${encodeURIComponent(selectedTemplate)}&format=pdf`}
                download
                className="min-h-10 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Download PDF
              </a>
              <button
                onClick={() => exportOrShare("pdf", true)}
                disabled={exporting}
                className="min-h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
              >
                {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
                Share
              </button>
              <a
                href={`/api/resumes/export?templateId=${encodeURIComponent(selectedTemplate)}&format=docx`}
                download
                className="min-h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> DOCX
              </a>
            </div>
          </div>

          {previewHtml ? (
            <ScaledResumePreview html={previewHtml} />
          ) : (
            <Skeleton className="h-[460px] w-full" />
          )}
        </div>
      </section>

      {/* Create Role Resume Sheet */}
      <BottomSheet
        open={createOpen}
        title="New Saved Role Resume"
        onClose={() => setCreateOpen(false)}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Name</label>
            <input
              className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base md:text-sm"
              value={newForm.name}
              onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Role Tag</label>
            <select
              className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base md:text-sm"
              value={newForm.roleTag}
              onChange={(e) => setNewForm({ ...newForm, roleTag: e.target.value })}
            >
              <option value="devops">DevOps / Cloud</option>
              <option value="security">Security / DevSecOps</option>
              <option value="sre">SRE / Platform</option>
              <option value="fullstack">Full Stack</option>
              <option value="backend">Backend / SDE</option>
              <option value="it_support">IT Support</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Default Format</label>
            <select
              className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base md:text-sm"
              value={newForm.templateId}
              onChange={(e) => setNewForm({ ...newForm, templateId: e.target.value as TemplateId })}
            >
              {TEMPLATE_CATALOG.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={createBase}
            className="w-full min-h-12 rounded-xl bg-indigo-600 text-white font-semibold text-sm"
          >
            Save Role Resume
          </button>
        </div>
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name}"?`}
        description="This deletes the saved role variant. Your Master Profile stays intact."
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
