import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { ensureSeeded } from "@/lib/db/seed";
import { getAppSettings } from "@/lib/ats/runner";
import { eq } from "drizzle-orm";

export async function GET() {
  await ensureSeeded();
  const settings = await getAppSettings();
  return NextResponse.json({ settings });
}

export async function PUT(req: Request) {
  await ensureSeeded();
  const body = await req.json();
  const entries: [string, string][] = [
    ["autoApplyEnabled", String(Boolean(body.autoApplyEnabled))],
    ["autoApplyMode", String(body.autoApplyMode || "review")],
    ["dailyCap", String(Number(body.dailyCap || 10))],
    ["minMatchScore", String(Number(body.minMatchScore || 75))],
    ["companyBlocklist", JSON.stringify(body.companyBlocklist || [])],
    ["cooldownDays", String(Number(body.cooldownDays || 30))],
    ["dryRun", String(body.dryRun !== false)],
  ];

  for (const [key, value] of entries) {
    const existing = await db
      .select()
      .from(schema.appSettings)
      .where(eq(schema.appSettings.key, key));
    if (existing.length > 0) {
      await db
        .update(schema.appSettings)
        .set({ value })
        .where(eq(schema.appSettings.key, key));
    } else {
      await db.insert(schema.appSettings).values({ key, value });
    }
  }

  const updated = await getAppSettings();
  return NextResponse.json({ settings: updated });
}
