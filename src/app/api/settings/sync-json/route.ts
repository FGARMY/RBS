import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { getFullProfile, saveFullProfile } from "@/lib/profile";
import type { ResumeData } from "@/lib/types";

export async function GET() {
  try {
    await ensureSeeded();
    const { data, answerBank } = await getFullProfile();
    const baseResumes = await db.select().from(schema.baseResumes);
    const savedSearches = await db.select().from(schema.savedSearches);
    const targetCompanies = await db.select().from(schema.targetCompanies);

    const payload = {
      exportedAt: new Date().toISOString(),
      profile: data,
      answerBank,
      baseResumes,
      savedSearches,
      targetCompanies,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="rbs-data-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Export failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = (await req.json()) as {
      profile?: ResumeData;
      answerBank?: Array<{ key: string; questionPattern: string; answer: string; category: string }>;
      baseResumes?: Array<{
        name: string;
        roleTag: string;
        templateId: string;
        headline: string;
        summary: string;
      }>;
      savedSearches?: Array<{
        name: string;
        query: string;
        location: string;
        remoteOnly: boolean;
        roleTag: string;
        sourcesJson: string;
      }>;
      targetCompanies?: Array<{ name: string; atsType: string; boardToken: string }>;
    };

    const now = new Date().toISOString();

    if (body.profile) {
      await saveFullProfile(body.profile);
    }

    if (Array.isArray(body.answerBank) && body.answerBank.length > 0) {
      await db.delete(schema.answerBank);
      for (const a of body.answerBank) {
        await db.insert(schema.answerBank).values({
          profileId: 1,
          key: a.key,
          questionPattern: a.questionPattern,
          answer: a.answer,
          category: a.category || "general",
          updatedAt: now,
        });
      }
    }

    if (Array.isArray(body.baseResumes) && body.baseResumes.length > 0) {
      await db.delete(schema.baseResumes);
      for (const b of body.baseResumes) {
        const [created] = await db
          .insert(schema.baseResumes)
          .values({
            profileId: 1,
            name: b.name,
            roleTag: b.roleTag,
            templateId: b.templateId || "jakes",
            headline: b.headline || "",
            summary: b.summary || "",
            selectedBulletIdsJson: "[]",
            selectedProjectIdsJson: "[]",
            skillOrderJson: "[]",
            version: 1,
            updatedAt: now,
          })
          .returning();
        await db.insert(schema.baseResumeVersions).values({
          baseResumeId: created.id,
          version: 1,
          snapshotJson: JSON.stringify(created),
          note: "Synced via JSON import",
          createdAt: now,
        });
      }
    }

    if (Array.isArray(body.savedSearches) && body.savedSearches.length > 0) {
      await db.delete(schema.savedSearches);
      for (const s of body.savedSearches) {
        await db.insert(schema.savedSearches).values({
          name: s.name,
          query: s.query,
          location: s.location || "",
          remoteOnly: Boolean(s.remoteOnly),
          roleTag: s.roleTag || "devops",
          sourcesJson: s.sourcesJson || '["remotive","remoteok","arbeitnow"]',
          enabled: true,
        });
      }
    }

    if (Array.isArray(body.targetCompanies) && body.targetCompanies.length > 0) {
      await db.delete(schema.targetCompanies);
      for (const c of body.targetCompanies) {
        await db.insert(schema.targetCompanies).values({
          name: c.name,
          atsType: c.atsType,
          boardToken: c.boardToken,
          enabled: true,
        });
      }
    }

    return NextResponse.json({ ok: true, message: "All profile, resumes, and searches synced!" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync import failed" },
      { status: 500 }
    );
  }
}
