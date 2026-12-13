import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { runApplicationForJob } from "@/lib/ats/runner";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  await ensureSeeded();
  const apps = await db
    .select()
    .from(schema.applications)
    .orderBy(desc(schema.applications.updatedAt));

  const jobs = await db.select().from(schema.jobs);
  const jobMap = new Map(jobs.map((j) => [j.id, j]));

  const tailored = await db.select().from(schema.tailoredResumes);
  const tailoredMap = new Map(tailored.map((t) => [t.id, t]));

  const enriched = apps.map((a) => ({
    ...a,
    job: jobMap.get(a.jobId) || null,
    tailoredResume: a.tailoredResumeId ? tailoredMap.get(a.tailoredResumeId) || null : null,
  }));

  return NextResponse.json({ applications: enriched });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const jobId = Number(body.jobId);
    if (!jobId) {
      return NextResponse.json({ error: "Missing jobId" }, { status: 400 });
    }
    const result = await runApplicationForJob(jobId, {
      forceDryRun: body.dryRun,
      mode: body.mode,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Application failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const body = await req.json();
  const id = Number(body.id);
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const [updated] = await db
    .update(schema.applications)
    .set({
      status: body.status,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.applications.id, id))
    .returning();

  return NextResponse.json({ application: updated });
}
