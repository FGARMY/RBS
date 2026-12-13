import { db, schema } from "./db";
import { ensureSeeded } from "./db/seed";
import { asc, eq } from "drizzle-orm";
import type { ResumeData } from "./types";

export async function getFullProfile(): Promise<{
  profile: typeof schema.profiles.$inferSelect;
  data: ResumeData;
  answerBank: (typeof schema.answerBank.$inferSelect)[];
}> {
  await ensureSeeded();

  const [profile] = await db
    .select()
    .from(schema.profiles)
    .where(eq(schema.profiles.id, 1));

  const exps = await db
    .select()
    .from(schema.experiences)
    .where(eq(schema.experiences.profileId, 1))
    .orderBy(asc(schema.experiences.sortOrder));

  const allBullets = await db
    .select()
    .from(schema.bullets)
    .orderBy(asc(schema.bullets.sortOrder));

  const projs = await db
    .select()
    .from(schema.projects)
    .where(eq(schema.projects.profileId, 1))
    .orderBy(asc(schema.projects.sortOrder));

  const sks = await db
    .select()
    .from(schema.skills)
    .where(eq(schema.skills.profileId, 1));

  const edus = await db
    .select()
    .from(schema.educations)
    .where(eq(schema.educations.profileId, 1))
    .orderBy(asc(schema.educations.sortOrder));

  const certs = await db
    .select()
    .from(schema.certifications)
    .where(eq(schema.certifications.profileId, 1));

  const answers = await db
    .select()
    .from(schema.answerBank)
    .where(eq(schema.answerBank.profileId, 1));

  const data: ResumeData = {
    fullName: profile.fullName,
    email: profile.email,
    phone: profile.phone,
    location: profile.location,
    linkedinUrl: profile.linkedinUrl,
    githubUrl: profile.githubUrl,
    portfolioUrl: profile.portfolioUrl,
    headline: profile.headline,
    summary: profile.summary,
    experiences: exps.map((e) => ({
      id: e.id,
      company: e.company,
      title: e.title,
      location: e.location,
      startDate: e.startDate,
      endDate: e.endDate,
      isCurrent: e.isCurrent,
      bullets: allBullets
        .filter((b) => b.experienceId === e.id)
        .map((b) => ({
          id: b.id,
          content: b.content,
          tags: safeParseArray(b.tagsJson),
          metrics: b.metrics,
          sourceBulletId: b.id,
        })),
    })),
    projects: projs.map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      techStack: safeParseArray(p.techStackJson),
      liveUrl: p.liveUrl,
      githubUrl: p.githubUrl,
      description: p.description,
      bullets: safeParseArray(p.bulletsJson),
    })),
    skills: sks.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      level: s.level,
      years: s.years,
    })),
    educations: edus.map((ed) => ({
      id: ed.id,
      institution: ed.institution,
      degree: ed.degree,
      field: ed.field,
      startDate: ed.startDate,
      endDate: ed.endDate,
      gpa: ed.gpa,
    })),
    certifications: certs.map((c) => ({
      id: c.id,
      name: c.name,
      issuer: c.issuer,
      issueDate: c.issueDate,
      expiryDate: c.expiryDate,
      credentialUrl: c.credentialUrl,
    })),
  };

  return { profile, data, answerBank: answers };
}

export async function saveFullProfile(data: ResumeData) {
  await ensureSeeded();
  const now = new Date().toISOString();

  await db
    .update(schema.profiles)
    .set({
      fullName: data.fullName || "",
      email: data.email || "",
      phone: data.phone || "",
      location: data.location || "",
      linkedinUrl: data.linkedinUrl || "",
      githubUrl: data.githubUrl || "",
      portfolioUrl: data.portfolioUrl || "",
      headline: data.headline || "",
      summary: data.summary || "",
      updatedAt: now,
    })
    .where(eq(schema.profiles.id, 1));

  // Replace experiences & bullets cleanly
  await db.delete(schema.experiences).where(eq(schema.experiences.profileId, 1));
  for (let i = 0; i < (data.experiences || []).length; i++) {
    const exp = data.experiences[i];
    const [insertedExp] = await db
      .insert(schema.experiences)
      .values({
        profileId: 1,
        company: exp.company,
        title: exp.title,
        location: exp.location || "",
        startDate: exp.startDate || "",
        endDate: exp.endDate || "",
        isCurrent: Boolean(exp.isCurrent),
        sortOrder: i,
      })
      .returning();

    for (let j = 0; j < (exp.bullets || []).length; j++) {
      const b = exp.bullets[j];
      await db.insert(schema.bullets).values({
        experienceId: insertedExp.id,
        content: b.content,
        tagsJson: JSON.stringify(b.tags || []),
        metrics: b.metrics || "",
        sortOrder: j,
      });
    }
  }

  // Replace projects
  await db.delete(schema.projects).where(eq(schema.projects.profileId, 1));
  for (let i = 0; i < (data.projects || []).length; i++) {
    const p = data.projects[i];
    await db.insert(schema.projects).values({
      profileId: 1,
      name: p.name,
      role: p.role || "",
      techStackJson: JSON.stringify(p.techStack || []),
      liveUrl: p.liveUrl || "",
      githubUrl: p.githubUrl || "",
      description: p.description || "",
      bulletsJson: JSON.stringify(p.bullets || []),
      sortOrder: i,
    });
  }

  // Replace skills
  await db.delete(schema.skills).where(eq(schema.skills.profileId, 1));
  for (const s of data.skills || []) {
    await db.insert(schema.skills).values({
      profileId: 1,
      name: s.name,
      category: s.category || "Tools",
      level: s.level || "Proficient",
      years: Number(s.years) || 1,
    });
  }

  // Replace educations
  await db.delete(schema.educations).where(eq(schema.educations.profileId, 1));
  for (let i = 0; i < (data.educations || []).length; i++) {
    const ed = data.educations[i];
    await db.insert(schema.educations).values({
      profileId: 1,
      institution: ed.institution,
      degree: ed.degree,
      field: ed.field || "",
      startDate: ed.startDate || "",
      endDate: ed.endDate || "",
      gpa: ed.gpa || "",
      sortOrder: i,
    });
  }

  // Replace certifications
  await db.delete(schema.certifications).where(eq(schema.certifications.profileId, 1));
  for (const c of data.certifications || []) {
    await db.insert(schema.certifications).values({
      profileId: 1,
      name: c.name,
      issuer: c.issuer || "",
      issueDate: c.issueDate || "",
      expiryDate: c.expiryDate || "",
      credentialUrl: c.credentialUrl || "",
    });
  }
}

export function safeParseArray(json: string): string[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
