"use client";

import { useEffect, useState } from "react";
import { TEMPLATE_CATALOG } from "@/templates/catalog";
import type { ResumeData, TemplateId } from "@/lib/types";
import { Sparkles, Download, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";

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
  const [jdText, setJdText] = useState("");
  const [company, setCompany] = useState("");
  const [templateId, setTemplateId] = useState<TemplateId | "">("");
  const [bases, setBases] = useState<Array<{ id: number; name: string; roleTag: string }>>([]);
  const [baseResumeId, setBaseResumeId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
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
    setError("");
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
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to tailor resume");
    } finally {
      setLoading(false);
    }
  }

  async function download(format: "pdf" | "docx") {
    if (!result) return;
    const filename = `${result.tailoredData.fullName || "Resume"}_${company || "Tailored"}`;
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
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">JD-Tailored Resume Generator</h1>
        <p className="text-sm text-slate-600">
          Paste a job description. Gemini selects & rewrites your bullets in XYZ style with Fact-Lock verification.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Company (optional)</label>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
              placeholder="e.g. Stripe, Razorpay, Datadog"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Base Resume</label>
              <select
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Format Template</label>
              <select
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value as TemplateId | "")}
              >
                <option value="">Auto-pick for role</option>
                {TEMPLATE_CATALOG.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Job Description</label>
            <textarea
              rows={12}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              placeholder="Paste the full job description here..."
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
            />
          </div>

          <button
            onClick={handleTailor}
            disabled={loading || !jdText.trim()}
            className="w-full py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? "Tailoring with Gemini..." : "Generate Tailored Resume"}
          </button>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {result && (
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">ATS Keyword Match</span>
                <span className="text-lg font-bold text-indigo-600">{result.ats.atsScore}%</span>
              </div>
              <div className="text-xs text-emerald-700">
                <strong>Matched:</strong> {result.ats.matchedKeywords.join(", ") || "None"}
              </div>
              {result.ats.missingKeywords.length > 0 && (
                <div className="text-xs text-amber-700">
                  <strong>Missing:</strong> {result.ats.missingKeywords.join(", ")}
                </div>
              )}

              {result.factCheck.valid ? (
                <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 p-2.5 rounded-lg">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Fact-Lock Passed: No fabricated metrics or unverified acronyms.
                </div>
              ) : (
                <div className="text-xs text-amber-800 bg-amber-50 p-3 rounded-lg space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="w-4 h-4" /> Fact-Lock Warnings ({result.factCheck.warnings.length})
                  </div>
                  {result.factCheck.warnings.map((w, i) => (
                    <div key={i} className="border-t border-amber-200 pt-1">
                      <div>{w.issue}</div>
                      <div className="text-amber-900 italic">{w.rewritten}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Tailored Resume Preview</span>
              {result && (
                <div className="flex gap-2">
                  <button
                    onClick={() => download("pdf")}
                    className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> PDF
                  </button>
                  <button
                    onClick={() => download("docx")}
                    className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-medium inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> DOCX
                  </button>
                </div>
              )}
            </div>
            {previewHtml ? (
              <iframe
                title="Tailored Preview"
                srcDoc={previewHtml}
                className="w-full h-[680px] border border-slate-200 rounded-lg bg-white"
              />
            ) : (
              <div className="h-[400px] flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-lg">
                Paste a JD on the left to generate your tailored resume.
              </div>
            )}
          </div>

          {result?.tailoredResume.coverLetter && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="text-sm font-semibold">Generated Cover Letter</div>
              <pre className="whitespace-pre-wrap text-xs text-slate-700 font-sans leading-relaxed">
                {result.tailoredResume.coverLetter}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
