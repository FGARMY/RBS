"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { TEMPLATE_CATALOG } from "@/templates/catalog";
import type { ResumeData, TemplateId } from "@/lib/types";
import { shareOrDownloadBlob } from "@/lib/download";
import {
  Sparkles,
  Download,
  Share2,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Copy,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { ScaledResumePreview, Skeleton } from "@/components/ui/Primitives";

interface TailoredResult {
  tailoredResume: {
    id: number;
    templateId: TemplateId;
    title: string;
    coverLetter: string;
    atsScore: number;
  };
  tailoredData: ResumeData;
  ats: {
    atsScore: number;
    matchedKeywords: string[];
    missingKeywords: string[];
  };
  factCheck: {
    valid: boolean;
    warnings: Array<{ bulletId: number; issue: string; rewritten: string; source: string }>;
  };
}

export default function TailorPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [resultTab, setResultTab] = useState<"preview" | "ats" | "factlock" | "cover">("preview");

  const [jdText, setJdText] = useState("");
  const [company, setCompany] = useState("");
  const [templateId, setTemplateId] = useState<TemplateId | "">("");
  const [bases, setBases] = useState<Array<{ id: number; name: string; roleTag: string }>>([]);
  const [baseResumeId, setBaseResumeId] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TailoredResult | null>(null);
  const [previewHtml, setPreviewHtml] = useState("");

  useEffect(() => {
    fetch("/api/resumes/base")
      .then((r) => r.json())
      .then((res) => setBases(res.baseResumes || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!result) return;
    fetch("/api/resumes/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: result.tailoredData,
        templateId: result.tailoredResume.templateId,
        format: "html",
      }),
    })
      .then((r) => r.text())
      .then(setPreviewHtml)
      .catch(() => {});
  }, [result]);

  async function handleTailor() {
    if (!jdText.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/resumes/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jdText,
          company,
          baseResumeId: baseResumeId || null,
          templateId: templateId || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setResult(json);
      setStep(3);
      setResultTab("preview");
      toast.success(`Tailored resume ready (${json.ats.atsScore}% ATS match)`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to tailor resume");
    } finally {
      setLoading(false);
    }
  }

  async function exportOrShare(format: "pdf" | "docx", share = false) {
    if (!result) return;
    try {
      const filename = `${(result.tailoredData.fullName || "Resume").replace(/\s+/g, "_")}_${(company || "Tailored").replace(/\s+/g, "_")}.${format}`;
      const res = await fetch("/api/resumes/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: result.tailoredData,
          templateId: result.tailoredResume.templateId,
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
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">JD Tailor</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          3-step fact-locked resume tailoring with ATS scoring & cover letter.
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { n: 1 as const, label: "1. Paste JD" },
          { n: 2 as const, label: "2. Format" },
          { n: 3 as const, label: "3. Result" },
        ].map((s) => (
          <button
            key={s.n}
            disabled={s.n === 3 && !result}
            onClick={() => setStep(s.n)}
            className={`min-h-11 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
              step === s.n
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 disabled:opacity-40"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Step 1: Paste JD */}
      {step === 1 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Company Name (optional)
            </label>
            <input
              className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base md:text-sm"
              placeholder="e.g. Cisco, Red Hat, CrowdStrike"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Job Description
            </label>
            <textarea
              rows={10}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-base md:text-sm"
              placeholder="Paste the full job description here..."
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
            />
          </div>
          <button
            onClick={() => setStep(2)}
            disabled={!jdText.trim()}
            className="w-full min-h-12 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            Next: Choose Role & Format <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* Step 2: Role & Format */}
      {step === 2 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Base Role Resume
              </label>
              <select
                className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base md:text-sm"
                value={baseResumeId}
                onChange={(e) => setBaseResumeId(e.target.value)}
              >
                <option value="">Auto-detect closest role</option>
                {bases.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.roleTag})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Resume Format
              </label>
              <select
                className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base md:text-sm"
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value as TemplateId | "")}
              >
                <option value="">Auto-pick best format for role</option>
                {TEMPLATE_CATALOG.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setStep(1)}
              className="min-h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              onClick={handleTailor}
              disabled={loading}
              className="flex-1 min-h-12 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {loading ? "Tailoring with Gemini..." : "Generate Tailored Resume"}
            </button>
          </div>
        </section>
      )}

      {/* Step 3: Results */}
      {step === 3 && result && (
        <section className="space-y-4">
          {/* Action bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { id: "preview" as const, label: "Preview" },
                { id: "ats" as const, label: `ATS (${result.ats.atsScore}%)` },
                {
                  id: "factlock" as const,
                  label: result.factCheck.valid
                    ? "Fact-Lock ✓"
                    : `Fact-Lock (${result.factCheck.warnings.length})`,
                },
                { id: "cover" as const, label: "Cover Letter" },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setResultTab(t.id)}
                  className={`min-h-10 px-3.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap ${
                    resultTab === t.id
                      ? "bg-slate-900 dark:bg-indigo-600 text-white"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/resumes/export?tailoredId=${result.tailoredResume.id}&format=pdf`}
                download
                className="min-h-10 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Download PDF
              </a>
              <button
                onClick={() => exportOrShare("pdf", true)}
                className="min-h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" /> Share
              </button>
              <a
                href={`/api/resumes/export?tailoredId=${result.tailoredResume.id}&format=docx`}
                download
                className="min-h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> DOCX
              </a>
            </div>
          </div>

          {resultTab === "preview" && (
            previewHtml ? <ScaledResumePreview html={previewHtml} /> : <Skeleton className="h-[460px]" />
          )}

          {resultTab === "ats" && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
              <div className="flex items-center gap-5">
                <div className="relative h-20 w-20 shrink-0">
                  <svg className="h-20 w-20 -rotate-90" viewBox="0 0 36 36">
                    <path
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeWidth="3.5"
                    />
                    <path
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="currentColor"
                      className="text-indigo-600"
                      strokeWidth="3.5"
                      strokeDasharray={`${result.ats.atsScore}, 100`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center font-bold text-lg">
                    {result.ats.atsScore}%
                  </div>
                </div>
                <div>
                  <div className="font-semibold">ATS Keyword Coverage</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {result.ats.matchedKeywords.length} matched · {result.ats.missingKeywords.length} missing
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Matched Keywords
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {result.ats.matchedKeywords.map((k, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300"
                    >
                      {k}
                    </span>
                  ))}
                </div>
              </div>

              {result.ats.missingKeywords.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                    Missing Keywords (only add if you genuinely have them)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.ats.missingKeywords.map((k, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                      >
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {resultTab === "factlock" && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              {result.factCheck.valid ? (
                <div className="flex items-center gap-3 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-6 h-6 shrink-0" />
                  <div>
                    <div className="font-semibold text-sm">Fact-Lock Passed</div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      Every rewritten bullet matches your Master Profile with no invented numbers or unknown tools.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-semibold text-sm">
                    <AlertTriangle className="w-5 h-5" />
                    {result.factCheck.warnings.length} Fact-Lock Warning(s)
                  </div>
                  {result.factCheck.warnings.map((w, i) => (
                    <div key={i} className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs space-y-1">
                      <div className="font-semibold text-amber-900 dark:text-amber-200">{w.issue}</div>
                      <div className="italic">{w.rewritten}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {resultTab === "cover" && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">Cover Letter</span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(result.tailoredResume.coverLetter || "");
                    toast.success("Cover letter copied");
                  }}
                  className="min-h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              </div>
              <pre className="whitespace-pre-wrap text-sm font-sans leading-relaxed text-slate-700 dark:text-slate-300">
                {result.tailoredResume.coverLetter || "No cover letter generated."}
              </pre>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
