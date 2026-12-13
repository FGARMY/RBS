import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { generateTailoredResume } from "@/lib/ai/tailor";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(schema.tailoredResumes)
    .orderBy(desc(schema.tailoredResumes.createdAt));
  return NextResponse.json({ tailoredResumes: rows });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.jdText?.trim()) {
      return NextResponse.json(
        { error: "Job description text is required" },
        { status: 400 }
      );
    }

    const result = await generateTailoredResume({
      jdText: body.jdText,
      company: body.company,
      title: body.title,
      baseResumeId: body.baseResumeId ? Number(body.baseResumeId) : null,
      templateId: body.templateId,
      jobId: body.jobId ? Number(body.jobId) : null,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to tailor resume" },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const [updated] = await db
      .update(schema.tailoredResumes)
      .set({
        templateId: body.templateId,
        title: body.title,
        summary: body.summary,
        tailoredDataJson: body.tailoredData
          ? JSON.stringify(body.tailoredData)
          : undefined,
        coverLetter: body.coverLetter,
      })
      .where(eq(schema.tailoredResumes.id, id))
      .returning();

    return NextResponse.json({ tailoredResume: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update resume" },
      { status: 500 }
    );
  }
}
