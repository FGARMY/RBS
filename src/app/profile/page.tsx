"use client";

import { useEffect, useState } from "react";
import type { ResumeData } from "@/lib/types";
import { Upload, Save, Plus, Trash2, Loader2 } from "lucide-react";

interface AnswerItem {
  id?: number;
  key: string;
  questionPattern: string;
  answer: string;
  category: string;
}

const EMPTY_DATA: ResumeData = {
  fullName: "",
  email: "",
  phone: "",
  location: "",
  linkedinUrl: "",
  githubUrl: "",
  portfolioUrl: "",
  headline: "",
  summary: "",
  experiences: [],
  projects: [],
  skills: [],
  educations: [],
  certifications: [],
};

export default function ProfilePage() {
  const [data, setData] = useState<ResumeData>(EMPTY_DATA);
  const [answers, setAnswers] = useState<AnswerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [msg, setMsg] = useState("");
  const [newSkill, setNewSkill] = useState({ name: "", category: "Cloud", years: 2 });

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((res) => {
        if (res.data) setData(res.data);
        if (res.answerBank) setAnswers(res.answerBank);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave() {
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json.data);
      setMsg("Master Profile saved to SQLite.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setMsg("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/profile/import", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json.parsed);
      setMsg("Resume imported with Gemini! Review the fields below and click Save Profile.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  async function saveAnswer(item: AnswerItem) {
    const method = item.id ? "PUT" : "POST";
    const res = await fetch("/api/answers", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item),
    });
    const json = await res.json();
    if (res.ok) {
      if (item.id) {
        setAnswers((prev) => prev.map((a) => (a.id === item.id ? json.answer : a)));
      } else {
        setAnswers((prev) => [...prev, json.answer]);
      }
      setMsg("Answer bank updated.");
    }
  }

  if (loading) {
    return <div className="text-sm text-slate-500">Loading Master Profile...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Master Profile & Answer Bank</h1>
          <p className="text-sm text-slate-600">
            Single source of truth. The AI only selects and rewrites facts stored here.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium cursor-pointer hover:bg-slate-50">
            {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {importing ? "Importing..." : "Import PDF / DOCX"}
            <input type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={handleFileUpload} />
          </label>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-sm text-indigo-800">
          {msg}
        </div>
      )}

      {/* Personal Details */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="font-semibold text-slate-900">Personal Details</h2>
        <div className="grid md:grid-cols-3 gap-3">
          <Input label="Full Name" value={data.fullName} onChange={(v) => setData({ ...data, fullName: v })} />
          <Input label="Email" value={data.email} onChange={(v) => setData({ ...data, email: v })} />
          <Input label="Phone" value={data.phone} onChange={(v) => setData({ ...data, phone: v })} />
          <Input label="Location" value={data.location} onChange={(v) => setData({ ...data, location: v })} />
          <Input label="LinkedIn URL" value={data.linkedinUrl} onChange={(v) => setData({ ...data, linkedinUrl: v })} />
          <Input label="GitHub URL" value={data.githubUrl} onChange={(v) => setData({ ...data, githubUrl: v })} />
          <Input label="Portfolio URL" value={data.portfolioUrl} onChange={(v) => setData({ ...data, portfolioUrl: v })} />
          <div className="md:col-span-2">
            <Input label="Headline" value={data.headline} onChange={(v) => setData({ ...data, headline: v })} />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Summary</label>
          <textarea
            rows={3}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            value={data.summary}
            onChange={(e) => setData({ ...data, summary: e.target.value })}
          />
        </div>
      </section>

      {/* Skills */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="font-semibold text-slate-900">Skills ({data.skills.length})</h2>
        <div className="flex flex-wrap gap-2">
          {data.skills.map((s, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-xs font-medium text-slate-800"
            >
              <span className="text-slate-500">{s.category}:</span> {s.name} ({s.years}y)
              <button
                onClick={() =>
                  setData({ ...data, skills: data.skills.filter((_, i) => i !== idx) })
                }
                className="text-slate-400 hover:text-red-600"
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 items-end">
          <Input
            label="Skill"
            value={newSkill.name}
            onChange={(v) => setNewSkill({ ...newSkill, name: v })}
          />
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
            <select
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              value={newSkill.category}
              onChange={(e) => setNewSkill({ ...newSkill, category: e.target.value })}
            >
              {["Cloud", "IaC", "CI/CD", "Containers", "Observability", "Languages", "Frameworks", "Databases", "Tools"].map(
                (c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                )
              )}
            </select>
          </div>
          <Input
            label="Years"
            value={String(newSkill.years)}
            onChange={(v) => setNewSkill({ ...newSkill, years: Number(v) || 1 })}
          />
          <button
            onClick={() => {
              if (!newSkill.name.trim()) return;
              setData({
                ...data,
                skills: [
                  ...data.skills,
                  { ...newSkill, level: "Proficient" },
                ],
              });
              setNewSkill({ name: "", category: newSkill.category, years: 2 });
            }}
            className="px-3 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium inline-flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> Add Skill
          </button>
        </div>
      </section>

      {/* Experiences */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Experience ({data.experiences.length})</h2>
          <button
            onClick={() =>
              setData({
                ...data,
                experiences: [
                  ...data.experiences,
                  {
                    company: "",
                    title: "",
                    location: "",
                    startDate: "",
                    endDate: "",
                    isCurrent: false,
                    bullets: [{ content: "", tags: [] }],
                  },
                ],
              })
            }
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Role
          </button>
        </div>

        {data.experiences.map((exp, ei) => (
          <div key={ei} className="border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="grid md:grid-cols-5 gap-2">
              <Input
                label="Title"
                value={exp.title}
                onChange={(v) => {
                  const next = [...data.experiences];
                  next[ei] = { ...exp, title: v };
                  setData({ ...data, experiences: next });
                }}
              />
              <Input
                label="Company"
                value={exp.company}
                onChange={(v) => {
                  const next = [...data.experiences];
                  next[ei] = { ...exp, company: v };
                  setData({ ...data, experiences: next });
                }}
              />
              <Input
                label="Start"
                value={exp.startDate}
                onChange={(v) => {
                  const next = [...data.experiences];
                  next[ei] = { ...exp, startDate: v };
                  setData({ ...data, experiences: next });
                }}
              />
              <Input
                label="End"
                value={exp.endDate}
                onChange={(v) => {
                  const next = [...data.experiences];
                  next[ei] = { ...exp, endDate: v };
                  setData({ ...data, experiences: next });
                }}
              />
              <div className="flex items-end justify-end">
                <button
                  onClick={() =>
                    setData({
                      ...data,
                      experiences: data.experiences.filter((_, idx) => idx !== ei),
                    })
                  }
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-500">Bullets</div>
              {exp.bullets.map((b, bi) => (
                <div key={bi} className="flex gap-2">
                  <input
                    className="flex-1 border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
                    value={b.content}
                    placeholder="Accomplished X, measured by Y, by doing Z..."
                    onChange={(e) => {
                      const next = [...data.experiences];
                      const bullets = [...exp.bullets];
                      bullets[bi] = { ...b, content: e.target.value };
                      next[ei] = { ...exp, bullets };
                      setData({ ...data, experiences: next });
                    }}
                  />
                  <button
                    onClick={() => {
                      const next = [...data.experiences];
                      next[ei] = {
                        ...exp,
                        bullets: exp.bullets.filter((_, idx) => idx !== bi),
                      };
                      setData({ ...data, experiences: next });
                    }}
                    className="px-2 text-slate-400 hover:text-red-600"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                onClick={() => {
                  const next = [...data.experiences];
                  next[ei] = {
                    ...exp,
                    bullets: [...exp.bullets, { content: "", tags: [] }],
                  };
                  setData({ ...data, experiences: next });
                }}
                className="text-xs text-indigo-600 font-medium hover:underline"
              >
                + Add Bullet
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Projects */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Projects ({data.projects.length})</h2>
          <button
            onClick={() =>
              setData({
                ...data,
                projects: [
                  ...data.projects,
                  {
                    name: "",
                    role: "",
                    techStack: [],
                    liveUrl: "",
                    githubUrl: "",
                    description: "",
                    bullets: [""],
                  },
                ],
              })
            }
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Project
          </button>
        </div>

        {data.projects.map((proj, pi) => (
          <div key={pi} className="border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="grid md:grid-cols-4 gap-2">
              <Input
                label="Project Name"
                value={proj.name}
                onChange={(v) => {
                  const next = [...data.projects];
                  next[pi] = { ...proj, name: v };
                  setData({ ...data, projects: next });
                }}
              />
              <Input
                label="Tech Stack (comma-separated)"
                value={proj.techStack.join(", ")}
                onChange={(v) => {
                  const next = [...data.projects];
                  next[pi] = {
                    ...proj,
                    techStack: v.split(",").map((s) => s.trim()).filter(Boolean),
                  };
                  setData({ ...data, projects: next });
                }}
              />
              <Input
                label="GitHub URL"
                value={proj.githubUrl}
                onChange={(v) => {
                  const next = [...data.projects];
                  next[pi] = { ...proj, githubUrl: v };
                  setData({ ...data, projects: next });
                }}
              />
              <div className="flex items-end justify-end">
                <button
                  onClick={() =>
                    setData({
                      ...data,
                      projects: data.projects.filter((_, idx) => idx !== pi),
                    })
                  }
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="space-y-2">
              {proj.bullets.map((b, bi) => (
                <div key={bi} className="flex gap-2">
                  <input
                    className="flex-1 border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
                    value={b}
                    placeholder="Project achievement bullet..."
                    onChange={(e) => {
                      const next = [...data.projects];
                      const bullets = [...proj.bullets];
                      bullets[bi] = e.target.value;
                      next[pi] = { ...proj, bullets };
                      setData({ ...data, projects: next });
                    }}
                  />
                  <button
                    onClick={() => {
                      const next = [...data.projects];
                      next[pi] = {
                        ...proj,
                        bullets: proj.bullets.filter((_, idx) => idx !== bi),
                      };
                      setData({ ...data, projects: next });
                    }}
                    className="px-2 text-slate-400 hover:text-red-600"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                onClick={() => {
                  const next = [...data.projects];
                  next[pi] = { ...proj, bullets: [...proj.bullets, ""] };
                  setData({ ...data, projects: next });
                }}
                className="text-xs text-indigo-600 font-medium hover:underline"
              >
                + Add Bullet
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Certifications */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Certifications ({data.certifications.length})</h2>
          <button
            onClick={() =>
              setData({
                ...data,
                certifications: [
                  ...data.certifications,
                  { name: "", issuer: "", issueDate: "", expiryDate: "", credentialUrl: "" },
                ],
              })
            }
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Certification
          </button>
        </div>

        {data.certifications.map((cert, ci) => (
          <div key={ci} className="grid md:grid-cols-12 gap-2 items-end border border-slate-100 p-3 rounded-lg">
            <div className="md:col-span-5">
              <Input
                label="Certification Name"
                value={cert.name}
                onChange={(v) => {
                  const next = [...data.certifications];
                  next[ci] = { ...cert, name: v };
                  setData({ ...data, certifications: next });
                }}
              />
            </div>
            <div className="md:col-span-3">
              <Input
                label="Issuer"
                value={cert.issuer}
                onChange={(v) => {
                  const next = [...data.certifications];
                  next[ci] = { ...cert, issuer: v };
                  setData({ ...data, certifications: next });
                }}
              />
            </div>
            <div className="md:col-span-3">
              <Input
                label="Date"
                value={cert.issueDate}
                onChange={(v) => {
                  const next = [...data.certifications];
                  next[ci] = { ...cert, issueDate: v };
                  setData({ ...data, certifications: next });
                }}
              />
            </div>
            <div className="md:col-span-1 flex justify-end">
              <button
                onClick={() =>
                  setData({
                    ...data,
                    certifications: data.certifications.filter((_, idx) => idx !== ci),
                  })
                }
                className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Education */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Education ({data.educations.length})</h2>
          <button
            onClick={() =>
              setData({
                ...data,
                educations: [
                  ...data.educations,
                  { institution: "", degree: "", field: "", startDate: "", endDate: "", gpa: "" },
                ],
              })
            }
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Education
          </button>
        </div>

        {data.educations.map((ed, edi) => (
          <div key={edi} className="grid md:grid-cols-12 gap-2 items-end border border-slate-100 p-3 rounded-lg">
            <div className="md:col-span-4">
              <Input
                label="Institution"
                value={ed.institution}
                onChange={(v) => {
                  const next = [...data.educations];
                  next[edi] = { ...ed, institution: v };
                  setData({ ...data, educations: next });
                }}
              />
            </div>
            <div className="md:col-span-2">
              <Input
                label="Degree"
                value={ed.degree}
                onChange={(v) => {
                  const next = [...data.educations];
                  next[edi] = { ...ed, degree: v };
                  setData({ ...data, educations: next });
                }}
              />
            </div>
            <div className="md:col-span-3">
              <Input
                label="Field"
                value={ed.field}
                onChange={(v) => {
                  const next = [...data.educations];
                  next[edi] = { ...ed, field: v };
                  setData({ ...data, educations: next });
                }}
              />
            </div>
            <div className="md:col-span-2">
              <Input
                label="GPA / End Date"
                value={ed.gpa ? `${ed.gpa} (${ed.endDate})` : ed.endDate}
                onChange={(v) => {
                  const next = [...data.educations];
                  next[edi] = { ...ed, endDate: v, gpa: "" };
                  setData({ ...data, educations: next });
                }}
              />
            </div>
            <div className="md:col-span-1 flex justify-end">
              <button
                onClick={() =>
                  setData({
                    ...data,
                    educations: data.educations.filter((_, idx) => idx !== edi),
                  })
                }
                className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </section>

      {/* Application Answer Bank */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">Application Answer Bank</h2>
            <p className="text-xs text-slate-500">
              Used by Playwright to auto-fill screening questions without asking you.
            </p>
          </div>
          <button
            onClick={() =>
              setAnswers([
                ...answers,
                { key: "custom_q", questionPattern: "keyword1|keyword2", answer: "", category: "general" },
              ])
            }
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Answer
          </button>
        </div>

        <div className="space-y-2">
          {answers.map((ans, idx) => (
            <div key={idx} className="grid md:grid-cols-12 gap-2 items-center border border-slate-100 p-2 rounded-lg">
              <input
                className="md:col-span-2 border border-slate-300 rounded px-2.5 py-1.5 text-xs font-medium"
                value={ans.key}
                onChange={(e) => {
                  const next = [...answers];
                  next[idx] = { ...ans, key: e.target.value };
                  setAnswers(next);
                }}
              />
              <input
                className="md:col-span-4 border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-600"
                value={ans.questionPattern}
                onChange={(e) => {
                  const next = [...answers];
                  next[idx] = { ...ans, questionPattern: e.target.value };
                  setAnswers(next);
                }}
              />
              <input
                className="md:col-span-5 border border-slate-300 rounded px-2.5 py-1.5 text-xs"
                value={ans.answer}
                placeholder="Your default answer..."
                onChange={(e) => {
                  const next = [...answers];
                  next[idx] = { ...ans, answer: e.target.value };
                  setAnswers(next);
                }}
              />
              <button
                onClick={() => saveAnswer(ans)}
                className="md:col-span-1 px-2.5 py-1.5 bg-slate-900 text-white rounded text-xs font-medium"
              >
                Save
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
      <input
        className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
