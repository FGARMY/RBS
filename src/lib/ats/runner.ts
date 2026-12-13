import { db, schema } from "../db";
import { getFullProfile } from "../profile";
import { generateTailoredResume } from "../ai/tailor";
import { saveResumePdfFile } from "@/templates/exportPdf";
import { applyToJobWithPlaywright } from "./apply";
import type { ResumeData, TemplateId } from "../types";
import { and, desc, eq, gte } from "drizzle-orm";

export async function getAppSettings() {
  const rows = await db.select().from(schema.appSettings);
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  return {
    autoApplyEnabled: map.autoApplyEnabled === "true",
    autoApplyMode: (map.autoApplyMode || "review") as "review" | "auto",
    dailyCap: Number(map.dailyCap || "10"),
    minMatchScore: Number(map.minMatchScore || "75"),
    companyBlocklist: JSON.parse(map.companyBlocklist || "[]") as string[],
    cooldownDays: Number(map.cooldownDays || "30"),
    dryRun: map.dryRun !== "false",
  };
}

export async function runApplicationForJob(
  jobId: number,
  options?: { forceDryRun?: boolean; mode?: "review" | "auto" }
) {
  const settings = await getAppSettings();
  const dryRun =
    options?.forceDryRun !== undefined ? options.forceDryRun : settings.dryRun;
  const mode = options?.mode || settings.autoApplyMode;

  const [job] = await db
    .select()
    .from(schema.jobs)
    .where(eq(schema.jobs.id, jobId));
  if (!job) throw new Error("Job not found");

  // Guardrail: Company blocklist
  if (
    settings.companyBlocklist.some(
      (c) => c.toLowerCase() === job.company.toLowerCase()
    )
  ) {
    throw new Error(`Company "${job.company}" is on your blocklist.`);
  }

  // Guardrail: Daily cap
  const todayPrefix = new Date().toISOString().slice(0, 10);
  const todaysApps = await db
    .select()
    .from(schema.applications)
    .where(
      and(
        eq(schema.applications.status, "applied"),
        gte(schema.applications.appliedAt, todayPrefix)
      )
    );
  if (!dryRun && todaysApps.length >= settings.dailyCap) {
    throw new Error(`Daily application cap (${settings.dailyCap}) reached.`);
  }

  // Ensure tailored resume exists for this job
  let [tailored] = await db
    .select()
    .from(schema.tailoredResumes)
    .where(eq(schema.tailoredResumes.jobId, jobId))
    .orderBy(desc(schema.tailoredResumes.createdAt));

  if (!tailored) {
    const generated = await generateTailoredResume({
      jdText: job.description,
      company: job.company,
      title: `${job.title} @ ${job.company}`,
      jobId: job.id,
    });
    tailored = generated.tailoredResume;
  }

  const tailoredData = JSON.parse(tailored.tailoredDataJson) as ResumeData;
  const pdfPath = await saveResumePdfFile(
    tailoredData,
    tailored.templateId as TemplateId,
    `${tailoredData.fullName || "Candidate"}_${job.company}_${job.id}.pdf`
  );

  await db
    .update(schema.tailoredResumes)
    .set({ pdfPath })
    .where(eq(schema.tailoredResumes.id, tailored.id));

  const { data: profile, answerBank } = await getFullProfile();

  const result = await applyToJobWithPlaywright({
    applyUrl: job.applyUrl || job.url,
    atsType: job.atsType,
    profile: tailoredData || profile,
    answerBank,
    resumePdfPath: pdfPath,
    coverLetter: tailored.coverLetter,
    dryRun: mode === "review" ? true : dryRun,
    jobId: job.id,
  });

  const now = new Date().toISOString();
  const [appRecord] = await db
    .insert(schema.applications)
    .values({
      jobId: job.id,
      tailoredResumeId: tailored.id,
      status: result.status,
      mode,
      atsType: job.atsType,
      answersUsedJson: JSON.stringify(result.answersUsed),
      screenshotPath: result.screenshotPath,
      errorMessage: result.errorMessage,
      appliedAt: result.status === "applied" ? now : "",
      updatedAt: now,
    })
    .returning();

  await db
    .update(schema.jobs)
    .set({ status: result.status })
    .where(eq(schema.jobs.id, job.id));

  return { application: appRecord, result };
}
