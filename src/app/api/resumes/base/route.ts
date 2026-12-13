import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  await ensureSeeded();
  const bases = await db
    .select()
    .from(schema.baseResumes)
    .orderBy(desc(schema.baseResumes.updatedAt));

  const versions = await db
    .select()
    .from(schema.baseResumeVersions)
    .orderBy(desc(schema.baseResumeVersions.createdAt));

  return NextResponse.json({ baseResumes: bases, versions });
}

export async function POST(req: Request) {
  await ensureSeeded();
  const body = await req.json();
  const now = new Date().toISOString();

  const [created] = await db
    .insert(schema.baseResumes)
    .values({
      profileId: 1,
      name: body.name || "New Base Resume",
      roleTag: body.roleTag || "fullstack",
      templateId: body.templateId || "jakes",
      headline: body.headline || "",
      summary: body.summary || "",
      selectedBulletIdsJson: JSON.stringify(body.selectedBulletIds || []),
      selectedProjectIdsJson: JSON.stringify(body.selectedProjectIds || []),
      skillOrderJson: JSON.stringify(body.skillOrder || []),
      version: 1,
      updatedAt: now,
    })
    .returning();

  await db.insert(schema.baseResumeVersions).values({
    baseResumeId: created.id,
    version: 1,
    snapshotJson: JSON.stringify(created),
    note: body.note || "Initial version",
    createdAt: now,
  });

  return NextResponse.json({ baseResume: created });
}

export async function PUT(req: Request) {
  const body = await req.json();
  const id = Number(body.id);
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const [existing] = await db
    .select()
    .from(schema.baseResumes)
    .where(eq(schema.baseResumes.id, id));
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const nextVersion = existing.version + 1;
  const now = new Date().toISOString();

  const [updated] = await db
    .update(schema.baseResumes)
    .set({
      name: body.name ?? existing.name,
      roleTag: body.roleTag ?? existing.roleTag,
      templateId: body.templateId ?? existing.templateId,
      headline: body.headline ?? existing.headline,
      summary: body.summary ?? existing.summary,
      selectedBulletIdsJson: body.selectedBulletIds
        ? JSON.stringify(body.selectedBulletIds)
        : existing.selectedBulletIdsJson,
      selectedProjectIdsJson: body.selectedProjectIds
        ? JSON.stringify(body.selectedProjectIds)
        : existing.selectedProjectIdsJson,
      skillOrderJson: body.skillOrder
        ? JSON.stringify(body.skillOrder)
        : existing.skillOrderJson,
      version: nextVersion,
      updatedAt: now,
    })
    .where(eq(schema.baseResumes.id, id))
    .returning();

  await db.insert(schema.baseResumeVersions).values({
    baseResumeId: id,
    version: nextVersion,
    snapshotJson: JSON.stringify(updated),
    note: body.note || `Updated v${nextVersion}`,
    createdAt: now,
  });

  return NextResponse.json({ baseResume: updated });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  await db.delete(schema.baseResumes).where(eq(schema.baseResumes.id, id));
  return NextResponse.json({ ok: true });
}
