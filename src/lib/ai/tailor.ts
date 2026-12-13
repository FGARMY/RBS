import { db, schema } from "../db";
import { getFullProfile, safeParseArray } from "../profile";
import {
  parseJobDescription,
  rewriteBulletsForJD,
  generateTailoredSummaryAndCoverLetter,
} from "./gemini";
import { computeAtsScore, validateFactLock } from "./factLock";
import { defaultTemplateForRole } from "@/templates/catalog";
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

  const selectedBulletIds = chosenBase
    ? new Set(
        safeParseArray(chosenBase.selectedBulletIdsJson).map((x) => Number(x))
      )
    : null;
  const selectedProjectIds = chosenBase
    ? new Set(
        safeParseArray(chosenBase.selectedProjectIdsJson).map((x) => Number(x))
      )
    : null;

  // Gather candidate bullets from master profile (filtered by base resume if selected)
  const jdTerms = new Set(
    [
      ...parsedJd.mustHaveSkills,
      ...parsedJd.niceToHaveSkills,
      ...parsedJd.keywords,
    ].map((t) => t.toLowerCase())
  );

  const sourceBullets: { id: number; content: string; tags: string[]; score: number }[] =
    [];
  for (const exp of master.experiences) {
    for (const b of exp.bullets) {
      if (!b.id) continue;
      if (selectedBulletIds && selectedBulletIds.size > 0 && !selectedBulletIds.has(b.id)) {
        continue;
      }
      const lower = b.content.toLowerCase();
      let relevance = 0;
      for (const term of jdTerms) {
        if (lower.includes(term)) relevance += 2;
      }
      for (const tag of b.tags) {
        if (jdTerms.has(tag.toLowerCase())) relevance += 3;
      }
      sourceBullets.push({
        id: b.id,
        content: b.content,
        tags: b.tags,
        score: relevance,
      });
    }
  }

  // Sort by relevance and take top 14 bullets
  const topBullets = [...sourceBullets]
    .sort((a, b) => b.score - a.score)
    .slice(0, 14);

  const rewritten = await rewriteBulletsForJD(
    topBullets.map((b) => ({ id: b.id, content: b.content, tags: b.tags })),
    parsedJd
  );
  const rewrittenMap = new Map(
    rewritten.map((r) => [r.sourceBulletId, r.rewritten])
  );

  const factCheck = validateFactLock(
    rewritten,
    topBullets.map((b) => ({ id: b.id, content: b.content })),
    master.skills.map((s) => s.name)
  );

  const { summary, coverLetter } = await generateTailoredSummaryAndCoverLetter(
    master,
    parsedJd,
    opts.company || ""
  );

  const topBulletIds = new Set(topBullets.map((b) => b.id));

  // Build tailored ResumeData
  const tailoredData: ResumeData = {
    ...master,
    headline: chosenBase?.headline || parsedJd.roleTitle || master.headline,
    summary: summary || chosenBase?.summary || master.summary,
    experiences: master.experiences
      .map((exp) => ({
        ...exp,
        bullets: exp.bullets
          .filter((b) => b.id && topBulletIds.has(b.id))
          .map((b) => ({
            ...b,
            content: (b.id && rewrittenMap.get(b.id)) || b.content,
            sourceBulletId: b.id,
          })),
      }))
      .filter((exp) => exp.bullets.length > 0),
    projects: master.projects.filter((p) => {
      if (!selectedProjectIds || selectedProjectIds.size === 0) return true;
      return p.id ? selectedProjectIds.has(p.id) : true;
    }),
    skills: [...master.skills].sort((a, b) => {
      const aMatch = jdTerms.has(a.name.toLowerCase()) ? 1 : 0;
      const bMatch = jdTerms.has(b.name.toLowerCase()) ? 1 : 0;
      return bMatch - aMatch;
    }),
  };

  // Compute ATS keyword score on plain text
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
