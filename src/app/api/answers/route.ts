import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { eq } from "drizzle-orm";

export async function GET() {
  await ensureSeeded();
  const rows = await db.select().from(schema.answerBank);
  return NextResponse.json({ answers: rows });
}

export async function POST(req: Request) {
  await ensureSeeded();
  const body = await req.json();
  const now = new Date().toISOString();
  const [created] = await db
    .insert(schema.answerBank)
    .values({
      profileId: 1,
      key: body.key,
      questionPattern: body.questionPattern,
      answer: body.answer || "",
      category: body.category || "general",
      updatedAt: now,
    })
    .returning();
  return NextResponse.json({ answer: created });
}

export async function PUT(req: Request) {
  const body = await req.json();
  const now = new Date().toISOString();
  const [updated] = await db
    .update(schema.answerBank)
    .set({
      key: body.key,
      questionPattern: body.questionPattern,
      answer: body.answer,
      category: body.category,
      updatedAt: now,
    })
    .where(eq(schema.answerBank.id, Number(body.id)))
    .returning();
  return NextResponse.json({ answer: updated });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  await db.delete(schema.answerBank).where(eq(schema.answerBank.id, id));
  return NextResponse.json({ ok: true });
}
