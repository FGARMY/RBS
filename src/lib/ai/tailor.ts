import { db, schema } from "../db";
import { getFullProfile } from "../profile";
import {
  parseJobDescription,
  selectRelevantItemsForJD,
  rewriteBulletsForJD,
  generateTailoredSummaryAndCoverLetter,
} from "./gemini";
import { computeAtsScore, validateFactLock } from "./factLock";
import { defaultTemplateForRole } from "../../templates/catalog";
import type { ParsedJD, ResumeData, TemplateId } from "../types";
import { eq, sql } from "drizzle-orm";

export interface TailorOptions {
  jdText: string;
  company?: string;
  title?: string;
  baseResumeId?: number | null;
  templateId?: TemplateId;
  jobId?: number | null;
  parsedJd?: ParsedJD;
}

/**
 * Deterministic relevance scorer used as a fallback and guardrail
 * so tailored resumes NEVER dump the full master profile.
 */
export function selectTopFallbackItems(profile: ResumeData, parsedJd: ParsedJD) {
  const must = parsedJd.mustHaveSkills.map((s) => s.toLowerCase());
  const nice = [...parsedJd.niceToHaveSkills, ...parsedJd.keywords].map((s) =>
    s.toLowerCase()
  );
  const roleWords = `${parsedJd.roleTitle} ${parsedJd.roleCategory}`
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter((w) => w.length > 2);

  const scoreText = (text: string) => {
    const low = text.toLowerCase();
    let s = 0;
    for (const m of must) if (low.includes(m)) s += 4;
    for (const n of nice) if (low.includes(n)) s += 2;
    for (const w of roleWords) if (low.includes(w)) s += 1;
    return s;
  };

  const rankedProjects = [...profile.projects]
    .map((p) => ({
      p,
      score: scoreText(`${p.name} ${p.role} ${p.techStack.join(" ")} ${p.description} ${p.bullets.join(" ")}`),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => x.p);

  const rankedSkills = [...profile.skills]
    .map((sk) => ({
      sk,
      score: scoreText(`${sk.name} ${sk.category}`),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map((x) => x.sk);

  const rankedExps = [...profile.experiences]
    .map((e) => ({
      e,
      score: scoreText(
        `${e.title} ${e.company} ${e.bullets.map((b) => `${b.content} ${b.tags.join(" ")}`).join(" ")}`
      ),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => ({
      ...x.e,
      bullets: [...x.e.bullets]
        .sort((a, b) => scoreText(`${b.content} ${b.tags.join(" ")}`) - scoreText(`${a.content} ${a.tags.join(" ")}`))
        .slice(0, 3),
    }));

  return {
    experiences: rankedExps,
    projects: rankedProjects,
    skills: rankedSkills,
    certifications: profile.certifications.slice(0, 4),
  };
}

export async function generateTailoredResume(opts: TailorOptions) {
  const { data: master } = await getFullProfile();
  const parsedJd = opts.parsedJd || (await parseJobDescription(opts.jdText));

  // Pick closest base resume if not explicitly specified
  const allBases = await db.select().from(schema.baseResumes);
  let chosenBase = opts.baseResumeId
    ? allBases.find((b) => b.id === opts.baseResumeId)
    : undefined;

  if (!chosenBase && allBases.length > 0) {
    const cat = parsedJd.roleCategory.toLowerCase();
    chosenBase =
      allBases.find((b) => b.roleTag.toLowerCase().includes(cat)) ||
      allBases.find((b) => cat.includes(b.roleTag.toLowerCase())) ||
      allBases[0];
  }

  const templateId: TemplateId =
    opts.templateId ||
    (chosenBase?.templateId as TemplateId) ||
    defaultTemplateForRole(parsedJd.roleCategory);

  // Step 1: Let Gemini pick ONLY the most relevant projects, skills, experiences & bullets for this JD
  let selectedExperiences = master.experiences;
  let selectedProjects = master.projects;
  let selectedSkills = master.skills;
  let selectedCerts = master.certifications;
  let tailoredHeadline = parsedJd.roleTitle || chosenBase?.headline || master.headline;

  try {
    const picked = await selectRelevantItemsForJD(master, parsedJd);
    if (picked.headline) tailoredHeadline = picked.headline;

    const projSet = new Set(picked.selectedProjectIds || []);
    const skillSet = new Set(picked.selectedSkillIds || []);
    const expSet = new Set(picked.selectedExperienceIds || []);
    const bulletSet = new Set(picked.selectedBulletIds || []);
    const certSet = new Set(picked.selectedCertificationIds || []);

    const fallback = selectTopFallbackItems(master, parsedJd);

    // Filter projects strictly (max 4)
    const aiProjects = master.projects.filter((p) => p.id && projSet.has(p.id)).slice(0, 4);
    selectedProjects = aiProjects.length > 0 ? aiProjects : fallback.projects;

    // Filter skills strictly (max 14)
    const aiSkills = master.skills.filter((s) => s.id && skillSet.has(s.id)).slice(0, 14);
    selectedSkills = aiSkills.length > 0 ? aiSkills : fallback.skills;

    // Filter experiences & bullets strictly (max 4 roles, max 10 bullets total)
    const aiExps = master.experiences
      .filter((e) => (expSet.size === 0 ? true : e.id && expSet.has(e.id)))
      .map((e) => ({
        ...e,
        bullets:
          bulletSet.size > 0
            ? e.bullets.filter((b) => b.id && bulletSet.has(b.id)).slice(0, 3)
            : e.bullets.slice(0, 3),
      }))
      .filter((e) => e.bullets.length > 0)
      .slice(0, 4);
    selectedExperiences = aiExps.length > 0 ? aiExps : fallback.experiences;

    const aiCerts = master.certifications.filter((c) => c.id && certSet.has(c.id)).slice(0, 4);
    selectedCerts = aiCerts.length > 0 ? aiCerts : fallback.certifications;
  } catch {
    const fallback = selectTopFallbackItems(master, parsedJd);
    selectedExperiences = fallback.experiences;
    selectedProjects = fallback.projects;
    selectedSkills = fallback.skills;
    selectedCerts = fallback.certifications;
  }

  // Step 2: Rewrite ONLY the selected bullets in XYZ style for this JD
  const sourceBullets: { id: number; content: string; tags: string[] }[] = [];
  for (const exp of selectedExperiences) {
    for (const b of exp.bullets) {
      if (b.id) {
        sourceBullets.push({ id: b.id, content: b.content, tags: b.tags });
      }
    }
  }

  const rewritten = await rewriteBulletsForJD(sourceBullets, parsedJd);
  const rewrittenMap = new Map(
    rewritten.map((r) => [r.sourceBulletId, r.rewritten])
  );

  const factCheck = validateFactLock(
    rewritten,
    sourceBullets.map((b) => ({ id: b.id, content: b.content })),
    master.skills.map((s) => s.name)
  );

  // Build focused subset profile for summary & cover letter generation
  const focusedProfile: ResumeData = {
    ...master,
    headline: tailoredHeadline,
    experiences: selectedExperiences.map((exp) => ({
      ...exp,
      bullets: exp.bullets.map((b) => ({
        ...b,
        content: (b.id && rewrittenMap.get(b.id)) || b.content,
        sourceBulletId: b.id,
      })),
    })),
    projects: selectedProjects,
    skills: selectedSkills,
    certifications: selectedCerts,
  };

  const { summary, coverLetter } = await generateTailoredSummaryAndCoverLetter(
    focusedProfile,
    parsedJd,
    opts.company || ""
  );

  const tailoredData: ResumeData = {
    ...focusedProfile,
    summary: summary || chosenBase?.summary || master.summary,
  };

  // Compute ATS keyword score on the focused tailored resume
  const flatText = [
    tailoredData.headline,
    tailoredData.summary,
    tailoredData.skills.map((s) => s.name).join(" "),
    tailoredData.experiences
      .map((e) => `${e.title} ${e.company} ${e.bullets.map((b) => b.content).join(" ")}`)
      .join(" "),
    tailoredData.projects
      .map((p) => `${p.name} ${p.techStack.join(" ")} ${p.bullets.join(" ")}`)
      .join(" "),
    tailoredData.certifications.map((c) => c.name).join(" "),
  ].join("\n");

  const ats = computeAtsScore(flatText, parsedJd);
  const now = new Date().toISOString();

  const [saved] = await db
    .insert(schema.tailoredResumes)
    .values({
      jobId: opts.jobId || null,
      baseResumeId: chosenBase?.id || null,
      templateId,
      title: opts.title || `${parsedJd.roleTitle}${opts.company ? ` @ ${opts.company}` : ""}`,
      summary: tailoredData.summary,
      tailoredDataJson: JSON.stringify(tailoredData),
      coverLetter,
      atsScore: ats.atsScore,
      matchedKeywordsJson: JSON.stringify(ats.matchedKeywords),
      missingKeywordsJson: JSON.stringify(ats.missingKeywords),
      factCheckWarningsJson: JSON.stringify(factCheck.warnings),
      pdfPath: "",
      docxPath: "",
      createdAt: now,
    })
    .returning();

  if (chosenBase) {
    await db
      .update(schema.baseResumes)
      .set({
        useCount: sql`${schema.baseResumes.useCount} + 1`,
        lastUsedAt: now,
      })
      .where(eq(schema.baseResumes.id, chosenBase.id))
      .catch(() => {});
  }

  if (opts.jobId) {
    await db
      .update(schema.jobs)
      .set({ status: "tailored", parsedJdJson: JSON.stringify(parsedJd) })
      .where(eq(schema.jobs.id, opts.jobId));
  }

  return {
    tailoredResume: saved,
    tailoredData,
    parsedJd,
    ats,
    factCheck,
  };
}
