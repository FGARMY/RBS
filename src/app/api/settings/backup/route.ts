import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

function getDbPath() {
  const dbUrl = process.env.DATABASE_URL || "file:./data/rbs.db";
  const rel = dbUrl.replace(/^file:/, "");
  return path.resolve(process.cwd(), rel);
}

export async function GET() {
  const dbPath = getDbPath();
  if (!fs.existsSync(dbPath)) {
    return NextResponse.json({ error: "Database file not found" }, { status: 404 });
  }
  const buf = fs.readFileSync(dbPath);
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="rbs-backup-${stamp}.db"`,
    },
  });
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No database file provided" }, { status: 400 });
    }
    const buf = Buffer.from(await file.arrayBuffer());
    // Basic SQLite header check: "SQLite format 3\0"
    if (buf.subarray(0, 15).toString("utf-8") !== "SQLite format 3") {
      return NextResponse.json(
        { error: "Invalid file: not a SQLite 3 database" },
        { status: 400 }
      );
    }
    const dbPath = getDbPath();
    fs.copyFileSync(dbPath, `${dbPath}.bak`);
    fs.writeFileSync(dbPath, buf);
    return NextResponse.json({ ok: true, message: "Database restored (previous copy saved as .bak)" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Restore failed" },
      { status: 500 }
    );
  }
}
