import { NextResponse } from "next/server";
import { getFullProfile, saveFullProfile } from "@/lib/profile";
import type { ResumeData } from "@/lib/types";

export async function GET() {
  try {
    const result = await getFullProfile();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load profile" },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const body = (await req.json()) as ResumeData;
    await saveFullProfile(body);
    const updated = await getFullProfile();
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save profile" },
      { status: 500 }
    );
  }
}
