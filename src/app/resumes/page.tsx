"use client";

import { useEffect, useState } from "react";
import { TEMPLATE_CATALOG } from "@/templates/catalog";
import type { ResumeData, TemplateId } from "@/lib/types";
import { Plus, Download, Eye, Trash2 } from "lucide-react";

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
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>("jakes");
  const [previewHtml, setPreviewHtml] = useState("");
  const [newForm, setNewForm] = useState({
    name: "DevOps Engineer Base",
    roleTag: "devops",
    templateId: "devops_skills_first" as TemplateId,
    headline: "DevOps & Cloud Engineer | AWS · Kubernetes · Terraform · CI/CD",
  });

  async function loadAll() {
    const [bRes, pRes] = await Promise.all([
      fetch("/api/resumes/base").then((r) => r.json()),
      fetch("/api/profile").then((r) => r.json()),
    ]);
    setBases(bRes.baseResumes || []);
    setProfileData(pRes.data || null);
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!profileData) return;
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
  }, [profileData, selectedTemplate]);

  async function createBase() {
    await fetch("/api/resumes/base", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newForm,
        summary: profileData?.summary || "",
      }),
    });
    await loadAll();
  }

  async function deleteBase(id: number) {
    await fetch(`/api/resumes/base?id=${id}`, { method: "DELETE" });
    await loadAll();
  }

  async function downloadFile(format: "pdf" | "docx", dataOverride?: ResumeData, tpl?: TemplateId) {
    if (!profileData) return;
    const res = await fetch("/api/resumes/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: dataOverride || profileData,
        templateId: tpl || selectedTemplate,
        format,
        filename: `${profileData.fullName || "Resume"}_${tpl || selectedTemplate}`,
      }),
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${profileData.fullName || "Resume"}_${tpl || selectedTemplate}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Saved Resume Library & Trending IT Formats</h1>
        <p className="text-sm text-slate-600">
          Maintain role-specific base resumes (DevOps, Full Stack, Backend, SRE) and preview all 7 IT templates.
        </p>
      </div>

      {/* Create Base Resume */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="font-semibold text-sm text-slate-900">Create Saved Role Resume</h2>
        <div className="grid md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Name</label>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
              value={newForm.name}
              onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Role Tag</label>
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
              value={newForm.roleTag}
              onChange={(e) => setNewForm({ ...newForm, roleTag: e.target.value })}
            >
              <option value="devops">DevOps / SRE</option>
              <option value="fullstack">Full Stack</option>
              <option value="backend">Backend / SDE</option>
              <option value="frontend">Frontend</option>
              <option value="cloud">Cloud / Platform</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Default Template</label>
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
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
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" /> Save Role Resume
          </button>
        </div>
      </section>

      {/* Saved Role Resumes */}
      <section className="grid md:grid-cols-3 gap-4">
        {bases.map((b) => (
          <div key={b.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-semibold text-slate-900">{b.name}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Role: <span className="uppercase font-medium">{b.roleTag}</span> · v{b.version}
                </div>
              </div>
              <button onClick={() => deleteBase(b.id)} className="text-slate-400 hover:text-red-600">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-600">
              Template: {TEMPLATE_CATALOG.find((t) => t.id === b.templateId)?.name || b.templateId}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setSelectedTemplate(b.templateId)}
                className="flex-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1"
              >
                <Eye className="w-3.5 h-3.5" /> Preview
              </button>
              <button
                onClick={() => downloadFile("pdf", undefined, b.templateId)}
                className="px-2.5 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg text-xs font-medium inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> PDF
              </button>
              <button
                onClick={() => downloadFile("docx", undefined, b.templateId)}
                className="px-2.5 py-1.5 bg-slate-50 text-slate-700 hover:bg-slate-100 rounded-lg text-xs font-medium inline-flex items-center gap-1"
              >
                DOCX
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Template Switcher + Live Preview */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2">
          <h2 className="font-semibold text-slate-900">7 Trending IT Formats</h2>
          {TEMPLATE_CATALOG.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelectedTemplate(t.id)}
              className={`w-full text-left p-3 rounded-xl border transition-all ${
                selectedTemplate === t.id
                  ? "border-indigo-600 bg-indigo-50/60"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-sm text-slate-900">{t.name}</span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    t.atsSafe ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {t.badge}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">{t.tagline}</p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Live Preview</span>
            <div className="flex gap-2">
              <button
                onClick={() => downloadFile("pdf")}
                className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Export PDF
              </button>
              <button
                onClick={() => downloadFile("docx")}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Export DOCX
              </button>
            </div>
          </div>
          <iframe
            title="Resume Preview"
            srcDoc={previewHtml}
            className="w-full h-[760px] border border-slate-200 rounded-lg bg-white"
          />
        </div>
      </section>
    </div>
  );
}
