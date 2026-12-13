import { NextResponse } from "next/server";
import { parseResumeText } from "@/lib/ai/gemini";
import { saveFullProfile } from "@/lib/profile";

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let rawText = "";
    let autoSave = false;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      autoSave = formData.get("autoSave") === "true";

      if (!file) {
        return NextResponse.json({ error: "No file provided" }, { status: 400 });
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const name = file.name.toLowerCase();

      if (name.endsWith(".pdf")) {
        const { extractText } = await import("unpdf");
        const result = await extractText(new Uint8Array(buffer));
        rawText = Array.isArray(result.text) ? result.text.join("\n") : result.text;
      } else if (name.endsWith(".docx")) {
        const mammoth = await import("mammoth");
        const result = await mammoth.extractRawText({ buffer });
        rawText = result.value;
      } else {
        rawText = buffer.toString("utf-8");
      }
    } else {
      const body = await req.json();
      rawText = body.rawText || "";
      autoSave = Boolean(body.autoSave);
    }

    if (!rawText.trim()) {
      return NextResponse.json(
        { error: "Could not extract text from resume" },
        { status: 400 }
      );
    }

    const parsed = await parseResumeText(rawText);
    if (autoSave) {
      await saveFullProfile(parsed);
    }

    return NextResponse.json({ parsed, rawTextLength: rawText.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to import resume" },
      { status: 500 }
    );
  }
}
