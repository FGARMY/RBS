import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { db, schema } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { getFullProfile, saveFullProfile } from "@/lib/profile";
import { generateTailoredResume } from "@/lib/ai/tailor";
import { runJobDiscovery } from "@/lib/sources/discover";
import { defaultTemplateForRole } from "@/templates/catalog";
import type { ResumeData, TemplateId } from "@/lib/types";

interface ActionLink {
  label: string;
  href: string;
  download?: boolean;
}

function getAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  return {
    ai: new GoogleGenAI({ apiKey }),
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  };
}

function cleanJson<T>(text: string): T {
  const cleaned = (text || "{}")
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const { message } = (await req.json()) as { message?: string };
    if (!message?.trim()) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const { data: profile } = await getFullProfile();
    const baseResumes = await db.select().from(schema.baseResumes);
    const jobs = await db.select().from(schema.jobs);
    const apps = await db.select().from(schema.applications);

    const { ai, model } = getAI();

    const routerPrompt = `You are the built-in action assistant for RBS Studio (a personal Resume Builder & Job Auto-Apply app for ${profile.fullName || "the user"}).
Decide which ONE action to execute based on the user's message and return ONLY valid JSON:

Allowed actions:
1. "add_profile_items" — user wants to add skills, certifications, projects, or experience/internships.
   params: {
     "skills": [{ "name": string, "category": "Cloud|IaC|CI/CD|Containers|Observability|Languages|Frameworks|Databases|Tools", "level": "Proficient", "years": 1 }],
     "certifications": [{ "name": string, "issuer": string, "issueDate": string, "expiryDate": "", "credentialUrl": "" }],
     "projects": [{ "name": string, "role": string, "techStack": string[], "liveUrl": "", "githubUrl": "", "description": string, "bullets": string[] }],
     "experiences": [{ "company": string, "title": string, "location": string, "startDate": string, "endDate": string, "isCurrent": boolean, "bullets": [{ "content": string, "tags": string[] }] }]
   }
2. "sync_github" — user wants to import/sync projects from GitHub (either their profile GitHub or a specific repo URL).
   params: { "repoUrl": string (optional, if a specific repo URL was pasted) }
3. "discover_jobs" — user wants to search/fetch new jobs (e.g. "find devops jobs", "fetch jobs").
   params: { "query": string (optional new search keyword to add before fetching) }
4. "tailor_resume" — user pasted a job description or asks to tailor a resume for a specific role & company.
   params: { "company": string, "jdText": string }
5. "create_base_resume" — user wants to create a new saved role resume variant (e.g. "create a Cloud Architect resume").
   params: { "name": string, "roleTag": string, "templateId": "jakes|google_xyz|devops_skills_first|project_first|modern_accent|senior_impact|two_column_visual", "headline": string }
6. "export_resume" — user wants to download or view a PDF/DOCX of their resume.
   params: { "templateId": "jakes|google_xyz|devops_skills_first|project_first|modern_accent|senior_impact|two_column_visual", "format": "pdf|docx" }
7. "answer" — general question about their profile, stats, resumes, or how to use the app.
   params: {}

Current user stats:
- Name: ${profile.fullName}
- Experiences: ${profile.experiences.length}
- Projects: ${profile.projects.length}
- Skills: ${profile.skills.length}
- Saved Role Resumes: ${baseResumes.map((b) => `${b.name} (${b.roleTag}, ${b.templateId})`).join(", ")}
- Jobs discovered: ${jobs.length}
- Applications: ${apps.length}

Return JSON:
{
  "action": "add_profile_items|sync_github|discover_jobs|tailor_resume|create_base_resume|export_resume|answer",
  "params": { ... },
  "reply": "Short, friendly response explaining what you did or answering the question"
}

User message:
${message}`;

    const planRes = await ai.models.generateContent({
      model,
      contents: routerPrompt,
      config: { responseMimeType: "application/json" },
    });

    const plan = cleanJson<{
      action: string;
      params?: Record<string, unknown>;
      reply?: string;
    }>(planRes.text || "{}");

    const links: ActionLink[] = [];
    let reply = plan.reply || "Done!";
    let mutated = false;

    if (plan.action === "add_profile_items" && plan.params) {
      const p = plan.params as Partial<ResumeData>;
      const next: ResumeData = {
        ...profile,
        skills: [...profile.skills, ...(p.skills || [])],
        certifications: [...profile.certifications, ...(p.certifications || [])],
        projects: [...profile.projects, ...(p.projects || [])],
        experiences: [...(p.experiences || []), ...profile.experiences],
      };
      await saveFullProfile(next);
      mutated = true;
      const summaryParts = [
        p.experiences?.length ? `${p.experiences.length} experience(s)` : "",
        p.projects?.length ? `${p.projects.length} project(s)` : "",
        p.skills?.length ? `${p.skills.length} skill(s)` : "",
        p.certifications?.length ? `${p.certifications.length} certification(s)` : "",
      ].filter(Boolean);
      reply = summaryParts.length
        ? `Added ${summaryParts.join(", ")} to your Master Profile! All resumes now include this.`
        : "I didn't find any new items to add — try describing the skill, project, cert, or role.";
      links.push({ label: "View Profile", href: "/profile" });
      links.push({
        label: "Download Updated PDF",
        href: "/api/resumes/export?templateId=devops_skills_first&format=pdf",
        download: true,
      });
    } else if (plan.action === "sync_github") {
      const repoUrl = String(plan.params?.repoUrl || "").trim();
      if (repoUrl && repoUrl.includes("github.com/")) {
        const match = repoUrl.replace(/\.git$/i, "").match(/github\.com\/([^/]+\/[^/]+)/i);
        if (match) {
          const slug = match[1];
          const [owner, repo] = slug.split("/");
          const metaRes = await fetch(`https://api.github.com/repos/${slug}`, {
            headers: { "User-Agent": "RBS-Studio" },
          });
          const meta = metaRes.ok ? ((await metaRes.json()) as Record<string, unknown>) : {};
          const langRes = await fetch(`https://api.github.com/repos/${slug}/languages`, {
            headers: { "User-Agent": "RBS-Studio" },
          });
          const langs = langRes.ok ? Object.keys((await langRes.json()) as Record<string, number>) : [];
          const newProj = {
            name: String(meta.name || repo).replace(/[-_]+/g, " "),
            role: "Developer",
            techStack: langs.length ? langs : ["GitHub"],
            liveUrl: String(meta.homepage || ""),
            githubUrl: `https://github.com/${slug}`,
            description: String(meta.description || `Project ${repo}`),
            bullets: [
              String(
                meta.description ||
                  `Built and published ${repo} using ${langs.join(", ") || "modern engineering tools"}.`
              ),
            ],
          };
          await saveFullProfile({
            ...profile,
            projects: [...profile.projects, newProj],
          });
          mutated = true;
          reply = `Imported "${newProj.name}" from GitHub (${slug}) into your Master Profile!`;
          links.push({ label: "View Projects", href: "/profile" });
        }
      } else {
        // Trigger full GitHub profile sync
        const origin = new URL(req.url).origin;
        const ghRes = await fetch(`${origin}/api/profile/import-github`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: profile.githubUrl }),
        });
        const ghJson = (await ghRes.json()) as {
          projects?: ResumeData["projects"];
          skills?: ResumeData["skills"];
          message?: string;
          error?: string;
        };
        if (!ghRes.ok) throw new Error(ghJson.error || "GitHub sync failed");
        const addedP = ghJson.projects || [];
        const addedS = ghJson.skills || [];
        if (addedP.length > 0 || addedS.length > 0) {
          await saveFullProfile({
            ...profile,
            projects: [...addedP, ...profile.projects],
            skills: [...profile.skills, ...addedS],
          });
          mutated = true;
          reply = `Synced ${addedP.length} new project(s) and ${addedS.length} new skill(s) from GitHub!`;
        } else {
          reply = ghJson.message || "Your GitHub repos are already up to date in your Master Profile.";
        }
        links.push({ label: "View Profile", href: "/profile" });
      }
    } else if (plan.action === "discover_jobs") {
      const q = String(plan.params?.query || "").trim();
      if (q) {
        const existingSearches = await db.select().from(schema.savedSearches);
        if (!existingSearches.some((s) => s.query.toLowerCase() === q.toLowerCase())) {
          await db.insert(schema.savedSearches).values({
            name: q,
            query: q,
            location: "Remote / India",
            remoteOnly: true,
            roleTag: "devops",
            sourcesJson: JSON.stringify(["remotive", "remoteok", "arbeitnow"]),
            enabled: true,
          });
        }
      }
      const res = await runJobDiscovery();
      mutated = true;
      reply = `Scanned free job boards${q ? ` for "${q}"` : ""}: fetched ${res.fetched} listings and added ${res.inserted} new matching jobs!`;
      links.push({ label: "Open Job Discovery", href: "/jobs" });
    } else if (plan.action === "tailor_resume") {
      const jdText = String(plan.params?.jdText || message);
      const company = String(plan.params?.company || "");
      const tailored = await generateTailoredResume({ jdText, company });
      mutated = true;
      reply = `Generated tailored resume "${tailored.tailoredResume.title}" (${tailored.ats.atsScore}% ATS keyword match, ${
        tailored.factCheck.valid ? "Fact-Lock passed" : `${tailored.factCheck.warnings.length} Fact-Lock note(s)`
      }).`;
      links.push({
        label: "Download Tailored PDF",
        href: `/api/resumes/export?tailoredId=${tailored.tailoredResume.id}&format=pdf`,
        download: true,
      });
      links.push({
        label: "Download DOCX",
        href: `/api/resumes/export?tailoredId=${tailored.tailoredResume.id}&format=docx`,
        download: true,
      });
    } else if (plan.action === "create_base_resume") {
      const name = String(plan.params?.name || "Custom Role Resume");
      const roleTag = String(plan.params?.roleTag || "fullstack");
      const templateId = (plan.params?.templateId as TemplateId) || defaultTemplateForRole(roleTag);
      const now = new Date().toISOString();
      const [created] = await db
        .insert(schema.baseResumes)
        .values({
          profileId: 1,
          name,
          roleTag,
          templateId,
          headline: String(plan.params?.headline || profile.headline),
          summary: profile.summary,
          selectedBulletIdsJson: "[]",
          selectedProjectIdsJson: "[]",
          skillOrderJson: "[]",
          version: 1,
          useCount: 0,
          lastUsedAt: now,
          updatedAt: now,
        })
        .returning();
      mutated = true;
      reply = `Created saved role resume "${created.name}" using the ${templateId} format.`;
      links.push({ label: "Open Saved Resumes", href: "/resumes" });
      links.push({
        label: "Download PDF",
        href: `/api/resumes/export?templateId=${templateId}&baseId=${created.id}&format=pdf`,
        download: true,
      });
    } else if (plan.action === "export_resume") {
      const tpl = (plan.params?.templateId as TemplateId) || "devops_skills_first";
      const fmt = plan.params?.format === "docx" ? "docx" : "pdf";
      reply = `Your ${fmt.toUpperCase()} resume (${tpl} format) is ready to download below.`;
      links.push({
        label: `Download ${fmt.toUpperCase()}`,
        href: `/api/resumes/export?templateId=${encodeURIComponent(tpl)}&format=${fmt}`,
        download: true,
      });
      links.push({ label: "Preview Formats", href: "/resumes" });
    }

    return NextResponse.json({
      reply,
      action: plan.action,
      mutated,
      links,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Assistant failed" },
      { status: 500 }
    );
  }
}
