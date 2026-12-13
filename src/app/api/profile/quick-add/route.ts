import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export async function POST(req: Request) {
  try {
    const { text } = (await req.json()) as { text?: string };
    if (!text?.trim()) {
      return NextResponse.json({ error: "Describe what you want to add" }, { status: 400 });
    }
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEY not configured" }, { status: 400 });
    }
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

    const prompt = `Convert this natural-language resume update into structured JSON.
Return ONLY valid JSON with any subset of these optional arrays:
{
  "skills": [{ "name": string, "category": "Cloud|IaC|CI/CD|Containers|Observability|Languages|Frameworks|Databases|Tools", "level": "Expert|Proficient|Familiar", "years": number }],
  "certifications": [{ "name": string, "issuer": string, "issueDate": string, "expiryDate": "", "credentialUrl": "" }],
  "projects": [{ "name": string, "role": string, "techStack": string[], "liveUrl": "", "githubUrl": "", "description": string, "bullets": string[] }],
  "experiences": [{ "company": string, "title": string, "location": string, "startDate": string, "endDate": string, "isCurrent": boolean, "bullets": [{ "content": string, "tags": string[] }] }]
}
Only include fields mentioned by the user. Do not invent facts.

User note:
${text}`;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: { responseMimeType: "application/json" },
    });

    const cleaned = (response.text || "{}")
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const parsed = JSON.parse(cleaned);
    return NextResponse.json({ parsed });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Quick add failed" },
      { status: 500 }
    );
  }
}
