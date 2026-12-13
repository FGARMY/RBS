import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { computeQuickMatchScore, runJobDiscovery } from "@/lib/sources/discover";
import { detectAtsType } from "@/lib/sources/connectors";
import { getFullProfile } from "@/lib/profile";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(schema.jobs)
    .orderBy(desc(schema.jobs.matchScore), desc(schema.jobs.discoveredAt));
  return NextResponse.json({ jobs: rows });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (body.action === "discover") {
      const result = await runJobDiscovery();
      return NextResponse.json(result);
    }

    // Manual job add (paste URL + JD)
    const { data: profile } = await getFullProfile();
    const { score, reason } = computeQuickMatchScore(
      body.title || "",
      body.description || "",
      profile.skills.map((s) => s.name)
    );

    const [created] = await db
      .insert(schema.jobs)
      .values({
        externalId: "",
        source: "manual",
        company: body.company || "Unknown Company",
        title: body.title || "Software Engineer",
        location: body.location || "",
        remoteType: body.remoteType || "unknown",
        salaryText: body.salaryText || "",
        url: body.url || "",
        applyUrl: body.applyUrl || body.url || "",
        atsType: detectAtsType(body.applyUrl || body.url || ""),
        description: body.description || "",
        parsedJdJson: "{}",
        matchScore: score,
        matchReason: reason,
        status: "found",
        discoveredAt: new Date().toISOString(),
      })
      .returning();

    return NextResponse.json({ job: created });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed job operation" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const body = await req.json();
  const id = Number(body.id);
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const [updated] = await db
    .update(schema.jobs)
    .set({ status: body.status })
    .where(eq(schema.jobs.id, id))
    .returning();
  return NextResponse.json({ job: updated });
}
