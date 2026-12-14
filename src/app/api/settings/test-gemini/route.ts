import { NextResponse } from "next/server";
import { generateContentWithRetry } from "@/lib/ai/gemini";

export async function GET() {
  return NextResponse.json({
    hasKey: Boolean(process.env.GEMINI_API_KEY),
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  });
}

export async function POST() {
  try {
    const res = await generateContentWithRetry("Reply with just the word OK.");
    return NextResponse.json({
      ok: true,
      model: res.modelUsed,
      reply: res.text.trim(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        error: err instanceof Error ? err.message : "Gemini request failed",
      },
      { status: 500 }
    );
  }
}
