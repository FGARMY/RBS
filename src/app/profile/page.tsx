"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { ResumeData } from "@/lib/types";
import {
  Upload,
  Save,
  Plus,
  Trash2,
  Loader2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Github,
} from "lucide-react";
import { ConfirmDialog, Skeleton } from "@/components/ui/Primitives";

interface AnswerItem {
  id?: number;
  key: string;
  questionPattern: string;
  answer: string;
  category: string;
}

type TabId =
  | "personal"
  | "experience"
  | "projects"
  | "skills"
  | "certifications"
  | "education"
  | "answers";

const TABS: { id: TabId; label: string }[] = [
  { id: "personal", label: "Personal" },
  { id: "experience", label: "Experience" },
  { id: "projects", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "certifications", label: "Certifications" },
  { id: "education", label: "Education" },
  { id: "answers", label: "Answer Bank" },
];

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
  const [activeTab, setActiveTab] = useState<TabId>("personal");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [importing, setImporting] = useState(false);
  const [syncingGithub, setSyncingGithub] = useState(false);

  const [aiNote, setAiNote] = useState("");
  const [aiAdding, setAiAdding] = useState(false);

  const [openExp, setOpenExp] = useState<number | null>(0);
  const [openProj, setOpenProj] = useState<number | null>(0);

  const [newSkill, setNewSkill] = useState({ name: "", category: "Cloud", years: 1 });
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    onConfirm: () => void;
  }>({ open: false, title: "", onConfirm: () => {} });

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((res) => {
        if (res.data) setData(res.data);
        if (res.answerBank) setAnswers(res.answerBank);
      })
      .catch(() => toast.error("Failed to load profile"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function updateData(next: ResumeData) {
    setData(next);
    setDirty(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json.data);
      setDirty(false);
      toast.success("Master Profile saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/profile/import", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      updateData(json.parsed);
      toast.success("Resume imported! Review tabs and tap Save Profile.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  async function handleQuickAdd() {
    if (!aiNote.trim()) return;
    setAiAdding(true);
    try {
      const res = await fetch("/api/profile/quick-add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: aiNote }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      const p = json.parsed || {};
      const next: ResumeData = {
        ...data,
        skills: [...data.skills, ...(p.skills || [])],
        certifications: [...data.certifications, ...(p.certifications || [])],
        projects: [...data.projects, ...(p.projects || [])],
        experiences: [...data.experiences, ...(p.experiences || [])],
      };
      updateData(next);
      setAiNote("");
      const added = [
        p.skills?.length ? `${p.skills.length} skill(s)` : "",
        p.certifications?.length ? `${p.certifications.length} cert(s)` : "",
        p.projects?.length ? `${p.projects.length} project(s)` : "",
        p.experiences?.length ? `${p.experiences.length} role(s)` : "",
      ].filter(Boolean);
      toast.success(
        added.length ? `Added ${added.join(", ")} — tap Save Profile!` : "Nothing new extracted"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Add with AI failed");
    } finally {
      setAiAdding(false);
    }
  }

  async function handleGithubSync() {
    setSyncingGithub(true);
    try {
      const res = await fetch("/api/profile/import-github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: data.githubUrl }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      const newProjects = json.projects || [];
      const newSkills = json.skills || [];
      if (newProjects.length === 0 && newSkills.length === 0) {
        toast.info(json.message || "No new GitHub projects found");
        return;
      }
      updateData({
        ...data,
        projects: [...newProjects, ...data.projects],
        skills: [...data.skills, ...newSkills],
      });
      setActiveTab("projects");
      toast.success(
        `Imported ${newProjects.length} project(s) & ${newSkills.length} skill(s) from GitHub — tap Save Profile!`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "GitHub sync failed");
    } finally {
      setSyncingGithub(false);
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
      toast.success("Answer saved");
    } else {
      toast.error("Failed to save answer");
    }
  }

  function addSkillNow() {
    if (!newSkill.name.trim()) return;
    updateData({
      ...data,
      skills: [...data.skills, { ...newSkill, name: newSkill.name.trim(), level: "Proficient" }],
    });
    setNewSkill({ name: "", category: newSkill.category, years: newSkill.years });
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-20">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Master Profile</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Update once here — syncs to all role resumes & JD tailoring.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleGithubSync}
            disabled={syncingGithub}
            className="min-h-11 px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-50"
          >
            {syncingGithub ? <Loader2 className="w-4 h-4 animate-spin" /> : <Github className="w-4 h-4" />}
            {syncingGithub ? "Scanning GitHub..." : "Sync GitHub"}
          </button>
          <label className="min-h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium inline-flex items-center gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
            {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {importing ? "Importing..." : "Import PDF / DOCX"}
            <input type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={handleFileUpload} />
          </label>
        </div>
      </div>

      {/* Add with AI Bar */}
      <div className="bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-950/50 dark:to-violet-950/50 border border-indigo-200 dark:border-indigo-900 rounded-2xl p-3.5 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
          <Sparkles className="w-3.5 h-3.5" /> Quick Add with AI
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            className="flex-1 min-h-11 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 px-3.5 text-base md:text-sm"
            placeholder='e.g. "Completed AWS CCP in Dec 2026" or "Learned Helm & ArgoCD"'
            value={aiNote}
            onChange={(e) => setAiNote(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleQuickAdd()}
          />
          <button
            onClick={handleQuickAdd}
            disabled={aiAdding || !aiNote.trim()}
            className="min-h-11 px-4 rounded-xl bg-indigo-600 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:bg-indigo-700 disabled:opacity-50 shrink-0"
          >
            {aiAdding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Add with AI
          </button>
        </div>
      </div>

      {/* Scrollable Chip Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 md:mx-0 md:px-0">
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`min-h-10 px-4 rounded-full text-sm font-medium whitespace-nowrap transition-colors shrink-0 ${
                active
                  ? "bg-slate-900 dark:bg-indigo-600 text-white"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "personal" && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <Field label="Full Name" value={data.fullName} onChange={(v) => updateData({ ...data, fullName: v })} />
            <Field label="Email" value={data.email} onChange={(v) => updateData({ ...data, email: v })} />
            <Field label="Phone" value={data.phone} onChange={(v) => updateData({ ...data, phone: v })} />
            <Field label="Location" value={data.location} onChange={(v) => updateData({ ...data, location: v })} />
            <Field label="LinkedIn URL" value={data.linkedinUrl} onChange={(v) => updateData({ ...data, linkedinUrl: v })} />
            <Field label="GitHub URL" value={data.githubUrl} onChange={(v) => updateData({ ...data, githubUrl: v })} />
            <Field label="Portfolio URL" value={data.portfolioUrl} onChange={(v) => updateData({ ...data, portfolioUrl: v })} />
            <div className="sm:col-span-2">
              <Field label="Headline" value={data.headline} onChange={(v) => updateData({ ...data, headline: v })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Summary</label>
            <textarea
              rows={4}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-base md:text-sm"
              value={data.summary}
              onChange={(e) => updateData({ ...data, summary: e.target.value })}
            />
          </div>
        </section>
      )}

      {activeTab === "experience" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{data.experiences.length} Roles</span>
            <button
              onClick={() => {
                const idx = data.experiences.length;
                updateData({
                  ...data,
                  experiences: [
                    ...data.experiences,
                    { company: "", title: "", location: "", startDate: "", endDate: "", isCurrent: false, bullets: [{ content: "", tags: [] }] },
                  ],
                });
                setOpenExp(idx);
              }}
              className="min-h-10 px-3.5 rounded-xl bg-indigo-600 text-white text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Role
            </button>
          </div>

          {data.experiences.map((exp, ei) => {
            const isOpen = openExp === ei;
            return (
              <div
                key={ei}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenExp(isOpen ? null : ei)}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left min-h-14"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-semibold text-sm truncate">
                      {exp.title || "Untitled Role"}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {exp.company || "Company"} · {exp.startDate} – {exp.isCurrent ? "Present" : exp.endDate}
                    </div>
                  </div>
                  {isOpen ? <ChevronUp className="w-5 h-5 shrink-0" /> : <ChevronDown className="w-5 h-5 shrink-0" />}
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Field label="Title" value={exp.title} onChange={(v) => {
                        const next = [...data.experiences];
                        next[ei] = { ...exp, title: v };
                        updateData({ ...data, experiences: next });
                      }} />
                      <Field label="Company" value={exp.company} onChange={(v) => {
                        const next = [...data.experiences];
                        next[ei] = { ...exp, company: v };
                        updateData({ ...data, experiences: next });
                      }} />
                      <Field label="Start Date" value={exp.startDate} onChange={(v) => {
                        const next = [...data.experiences];
                        next[ei] = { ...exp, startDate: v };
                        updateData({ ...data, experiences: next });
                      }} />
                      <Field label="End Date" value={exp.endDate} onChange={(v) => {
                        const next = [...data.experiences];
                        next[ei] = { ...exp, endDate: v };
                        updateData({ ...data, experiences: next });
                      }} />
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-500">Bullets</div>
                      {exp.bullets.map((b, bi) => (
                        <div key={bi} className="flex gap-2 items-start">
                          <textarea
                            rows={2}
                            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-base md:text-sm"
                            value={b.content}
                            placeholder="Accomplished X, measured by Y, by doing Z..."
                            onChange={(e) => {
                              const next = [...data.experiences];
                              const bullets = [...exp.bullets];
                              bullets[bi] = { ...b, content: e.target.value };
                              next[ei] = { ...exp, bullets };
                              updateData({ ...data, experiences: next });
                            }}
                          />
                          <button
                            onClick={() => {
                              const next = [...data.experiences];
                              next[ei] = { ...exp, bullets: exp.bullets.filter((_, idx) => idx !== bi) };
                              updateData({ ...data, experiences: next });
                            }}
                            className="min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      <div className="flex items-center justify-between pt-1">
                        <button
                          onClick={() => {
                            const next = [...data.experiences];
                            next[ei] = { ...exp, bullets: [...exp.bullets, { content: "", tags: [] }] };
                            updateData({ ...data, experiences: next });
                          }}
                          className="min-h-10 text-sm text-indigo-600 dark:text-indigo-400 font-medium"
                        >
                          + Add Bullet
                        </button>
                        <button
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              title: `Delete "${exp.title || "this role"}"?`,
                              onConfirm: () => {
                                updateData({
                                  ...data,
                                  experiences: data.experiences.filter((_, idx) => idx !== ei),
                                });
                                setConfirmState((s) => ({ ...s, open: false }));
                              },
                            })
                          }
                          className="min-h-10 px-3 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          Delete Role
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {activeTab === "projects" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{data.projects.length} Projects</span>
            <button
              onClick={() => {
                const idx = data.projects.length;
                updateData({
                  ...data,
                  projects: [
                    ...data.projects,
                    { name: "", role: "", techStack: [], liveUrl: "", githubUrl: "", description: "", bullets: [""] },
                  ],
                });
                setOpenProj(idx);
              }}
              className="min-h-10 px-3.5 rounded-xl bg-indigo-600 text-white text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Project
            </button>
          </div>

          {data.projects.map((proj, pi) => {
            const isOpen = openProj === pi;
            return (
              <div
                key={pi}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenProj(isOpen ? null : pi)}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left min-h-14"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-semibold text-sm truncate">{proj.name || "Untitled Project"}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {proj.techStack.join(" · ") || "No tech stack yet"}
                    </div>
                  </div>
                  {isOpen ? <ChevronUp className="w-5 h-5 shrink-0" /> : <ChevronDown className="w-5 h-5 shrink-0" />}
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Field label="Project Name" value={proj.name} onChange={(v) => {
                        const next = [...data.projects];
                        next[pi] = { ...proj, name: v };
                        updateData({ ...data, projects: next });
                      }} />
                      <Field label="Tech Stack (comma-separated)" value={proj.techStack.join(", ")} onChange={(v) => {
                        const next = [...data.projects];
                        next[pi] = { ...proj, techStack: v.split(",").map((s) => s.trim()).filter(Boolean) };
                        updateData({ ...data, projects: next });
                      }} />
                      <Field label="GitHub URL" value={proj.githubUrl} onChange={(v) => {
                        const next = [...data.projects];
                        next[pi] = { ...proj, githubUrl: v };
                        updateData({ ...data, projects: next });
                      }} />
                      <Field label="Live URL" value={proj.liveUrl} onChange={(v) => {
                        const next = [...data.projects];
                        next[pi] = { ...proj, liveUrl: v };
                        updateData({ ...data, projects: next });
                      }} />
                    </div>
                    <div className="space-y-2">
                      {proj.bullets.map((b, bi) => (
                        <div key={bi} className="flex gap-2 items-start">
                          <textarea
                            rows={2}
                            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-base md:text-sm"
                            value={b}
                            onChange={(e) => {
                              const next = [...data.projects];
                              const bullets = [...proj.bullets];
                              bullets[bi] = e.target.value;
                              next[pi] = { ...proj, bullets };
                              updateData({ ...data, projects: next });
                            }}
                          />
                          <button
                            onClick={() => {
                              const next = [...data.projects];
                              next[pi] = { ...proj, bullets: proj.bullets.filter((_, idx) => idx !== bi) };
                              updateData({ ...data, projects: next });
                            }}
                            className="min-h-11 min-w-11 flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      <div className="flex items-center justify-between pt-1">
                        <button
                          onClick={() => {
                            const next = [...data.projects];
                            next[pi] = { ...proj, bullets: [...proj.bullets, ""] };
                            updateData({ ...data, projects: next });
                          }}
                          className="min-h-10 text-sm text-indigo-600 dark:text-indigo-400 font-medium"
                        >
                          + Add Bullet
                        </button>
                        <button
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              title: `Delete "${proj.name || "this project"}"?`,
                              onConfirm: () => {
                                updateData({
                                  ...data,
                                  projects: data.projects.filter((_, idx) => idx !== pi),
                                });
                                setConfirmState((s) => ({ ...s, open: false }));
                              },
                            })
                          }
                          className="min-h-10 px-3 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          Delete Project
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {activeTab === "skills" && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="grid sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-5">
              <label className="block text-xs font-medium text-slate-500 mb-1">Add Skill (press Enter)</label>
              <input
                className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base md:text-sm"
                placeholder="e.g. Kubernetes, Terraform, Go"
                value={newSkill.name}
                onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && addSkillNow()}
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
              <select
                className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-base md:text-sm"
                value={newSkill.category}
                onChange={(e) => setNewSkill({ ...newSkill, category: e.target.value })}
              >
                {["Cloud", "IaC", "CI/CD", "Containers", "Observability", "Languages", "Frameworks", "Databases", "Tools"].map(
                  (c) => <option key={c} value={c}>{c}</option>
                )}
              </select>
            </div>
            <div className="sm:col-span-3">
              <button
                onClick={addSkillNow}
                className="w-full min-h-11 rounded-xl bg-indigo-600 text-white text-sm font-medium inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {data.skills.map((s, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 min-h-9 px-3 rounded-full bg-slate-100 dark:bg-slate-800 text-sm"
              >
                <span className="text-xs text-slate-500">{s.category}:</span>
                <span className="font-medium">{s.name}</span>
                <button
                  onClick={() => updateData({ ...data, skills: data.skills.filter((_, i) => i !== idx) })}
                  className="ml-1 text-slate-400 hover:text-red-500 px-1"
                  aria-label={`Remove ${s.name}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </section>
      )}

      {activeTab === "certifications" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{data.certifications.length} Certifications</span>
            <button
              onClick={() =>
                updateData({
                  ...data,
                  certifications: [
                    ...data.certifications,
                    { name: "", issuer: "", issueDate: "", expiryDate: "", credentialUrl: "" },
                  ],
                })
              }
              className="min-h-10 px-3.5 rounded-xl bg-indigo-600 text-white text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Cert
            </button>
          </div>
          {data.certifications.map((cert, ci) => (
            <div
              key={ci}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
            >
              <div className="grid sm:grid-cols-3 gap-3">
                <Field label="Certification Name" value={cert.name} onChange={(v) => {
                  const next = [...data.certifications];
                  next[ci] = { ...cert, name: v };
                  updateData({ ...data, certifications: next });
                }} />
                <Field label="Issuer" value={cert.issuer} onChange={(v) => {
                  const next = [...data.certifications];
                  next[ci] = { ...cert, issuer: v };
                  updateData({ ...data, certifications: next });
                }} />
                <Field label="Issue Date" value={cert.issueDate} onChange={(v) => {
                  const next = [...data.certifications];
                  next[ci] = { ...cert, issueDate: v };
                  updateData({ ...data, certifications: next });
                }} />
              </div>
              <button
                onClick={() =>
                  updateData({ ...data, certifications: data.certifications.filter((_, i) => i !== ci) })
                }
                className="text-xs font-medium text-red-600"
              >
                Remove Certification
              </button>
            </div>
          ))}
        </section>
      )}

      {activeTab === "education" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{data.educations.length} Education Entries</span>
            <button
              onClick={() =>
                updateData({
                  ...data,
                  educations: [
                    ...data.educations,
                    { institution: "", degree: "", field: "", startDate: "", endDate: "", gpa: "" },
                  ],
                })
              }
              className="min-h-10 px-3.5 rounded-xl bg-indigo-600 text-white text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Education
            </button>
          </div>
          {data.educations.map((ed, edi) => (
            <div
              key={edi}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
            >
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Institution" value={ed.institution} onChange={(v) => {
                  const next = [...data.educations];
                  next[edi] = { ...ed, institution: v };
                  updateData({ ...data, educations: next });
                }} />
                <Field label="Degree" value={ed.degree} onChange={(v) => {
                  const next = [...data.educations];
                  next[edi] = { ...ed, degree: v };
                  updateData({ ...data, educations: next });
                }} />
                <Field label="Field" value={ed.field} onChange={(v) => {
                  const next = [...data.educations];
                  next[edi] = { ...ed, field: v };
                  updateData({ ...data, educations: next });
                }} />
                <Field label="Graduation / GPA" value={ed.gpa ? `${ed.endDate} · GPA ${ed.gpa}` : ed.endDate} onChange={(v) => {
                  const next = [...data.educations];
                  next[edi] = { ...ed, endDate: v, gpa: "" };
                  updateData({ ...data, educations: next });
                }} />
              </div>
              <button
                onClick={() =>
                  updateData({ ...data, educations: data.educations.filter((_, i) => i !== edi) })
                }
                className="text-xs font-medium text-red-600"
              >
                Remove Education
              </button>
            </div>
          ))}
        </section>
      )}

      {activeTab === "answers" && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Auto-Apply Answer Bank</span>
            <button
              onClick={() =>
                setAnswers([
                  ...answers,
                  { key: "custom_question", questionPattern: "keyword1|keyword2", answer: "", category: "general" },
                ])
              }
              className="min-h-10 px-3.5 rounded-xl bg-indigo-600 text-white text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Answer
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            {answers.map((ans, idx) => {
              const missing = !ans.answer.trim();
              return (
                <div
                  key={idx}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      className="font-semibold text-sm bg-transparent border-b border-transparent focus:border-indigo-500 outline-none"
                      value={ans.key}
                      onChange={(e) => {
                        const next = [...answers];
                        next[idx] = { ...ans, key: e.target.value };
                        setAnswers(next);
                      }}
                    />
                    {missing && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                        <AlertCircle className="w-3 h-3" /> Missing
                      </span>
                    )}
                  </div>
                  <input
                    className="w-full min-h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-600 dark:text-slate-400"
                    value={ans.questionPattern}
                    placeholder="Regex keywords..."
                    onChange={(e) => {
                      const next = [...answers];
                      next[idx] = { ...ans, questionPattern: e.target.value };
                      setAnswers(next);
                    }}
                  />
                  <input
                    className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base md:text-sm"
                    value={ans.answer}
                    placeholder="Type your default answer..."
                    onChange={(e) => {
                      const next = [...answers];
                      next[idx] = { ...ans, answer: e.target.value };
                      setAnswers(next);
                    }}
                  />
                  <button
                    onClick={() => saveAnswer(ans)}
                    className="min-h-10 w-full rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium"
                  >
                    Save Answer
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Sticky Save Bar */}
      {dirty && (
        <div className="fixed bottom-16 md:bottom-4 inset-x-4 md:left-auto md:right-8 z-20 md:w-96 rounded-2xl bg-slate-900 dark:bg-indigo-950 text-white p-3 shadow-2xl border border-slate-700 flex items-center justify-between gap-3">
          <div className="text-xs sm:text-sm font-medium pl-1">Unsaved changes</div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="min-h-11 px-4 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        description="This removes the item from your Master Profile once you save."
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />
    </div>
  );
}

function Field({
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
      <label className="block text-xs font-medium text-slate-500 mb-1">{label}</label>
      <input
        className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-base md:text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
