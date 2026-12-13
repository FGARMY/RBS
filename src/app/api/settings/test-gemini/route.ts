import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export async function GET() {
  return NextResponse.json({
    hasKey: Boolean(process.env.GEMINI_API_KEY),
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  });
}

export async function POST() {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "GEMINI_API_KEY is not set in .env" },
      { status: 400 }
    );
  }
  try {
    const ai = new GoogleGenAI({ apiKey });
    const res = await ai.models.generateContent({
      model,
      contents: "Reply with just the word OK.",
    });
    return NextResponse.json({
      ok: true,
      model,
      reply: (res.text || "").trim(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        model,
        error: err instanceof Error ? err.message : "Gemini request failed",
      },
      { status: 500 }
    );
  }
}
