import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { eq } from "drizzle-orm";

export async function GET() {
  await ensureSeeded();
  const searches = await db.select().from(schema.savedSearches);
  const companies = await db.select().from(schema.targetCompanies);
  return NextResponse.json({ searches, companies });
}

export async function POST(req: Request) {
  const body = await req.json();
  if (body.kind === "company") {
    const [created] = await db
      .insert(schema.targetCompanies)
      .values({
        name: body.name,
        atsType: body.atsType,
        boardToken: body.boardToken,
        enabled: true,
      })
      .returning();
    return NextResponse.json({ company: created });
  }

  const [created] = await db
    .insert(schema.savedSearches)
    .values({
      name: body.name || body.query,
      query: body.query,
      location: body.location || "",
      remoteOnly: Boolean(body.remoteOnly),
      roleTag: body.roleTag || "fullstack",
      sourcesJson: JSON.stringify(body.sources || ["remotive", "remoteok", "arbeitnow"]),
      enabled: true,
    })
    .returning();
  return NextResponse.json({ search: created });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  const kind = searchParams.get("kind") || "search";
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  if (kind === "company") {
    await db.delete(schema.targetCompanies).where(eq(schema.targetCompanies.id, id));
  } else {
    await db.delete(schema.savedSearches).where(eq(schema.savedSearches.id, id));
  }
  return NextResponse.json({ ok: true });
}
