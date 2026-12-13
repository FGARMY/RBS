import { NextResponse } from "next/server";
import type { ResumeData, TemplateId } from "@/lib/types";
import { renderResumeHtml } from "@/templates/renderHtml";
import { renderResumePdfBuffer } from "@/templates/exportPdf";
import { renderResumeDocxBuffer } from "@/templates/exportDocx";
import { getFullProfile } from "@/lib/profile";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";

async function buildExportResponse(
  data: ResumeData,
  templateId: TemplateId,
  format: "html" | "pdf" | "docx",
  filename?: string
) {
  const baseName = (filename || `${data.fullName || "Resume"}_${templateId}`)
    .replace(/\.(pdf|docx|html)$/i, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_");

  if (format === "html") {
    const html = renderResumeHtml(data, templateId);
    return new NextResponse(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  if (format === "pdf") {
    const pdf = await renderResumePdfBuffer(data, templateId);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${baseName}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (format === "docx") {
    const docx = await renderResumeDocxBuffer(data);
    return new NextResponse(new Uint8Array(docx), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${baseName}.docx"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return NextResponse.json({ error: "Unsupported format" }, { status: 400 });
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const format = (searchParams.get("format") || "pdf") as "html" | "pdf" | "docx";
    const tailoredId = searchParams.get("tailoredId");
    const baseId = searchParams.get("baseId");
    const templateParam = searchParams.get("templateId") as TemplateId | null;

    if (baseId) {
      await db
        .update(schema.baseResumes)
        .set({
          useCount: sql`${schema.baseResumes.useCount} + 1`,
          lastUsedAt: new Date().toISOString(),
        })
        .where(eq(schema.baseResumes.id, Number(baseId)))
        .catch(() => {});
    }

    if (tailoredId) {
      const [row] = await db
        .select()
        .from(schema.tailoredResumes)
        .where(eq(schema.tailoredResumes.id, Number(tailoredId)));
      if (!row) {
        return NextResponse.json({ error: "Tailored resume not found" }, { status: 404 });
      }
      const data = JSON.parse(row.tailoredDataJson) as ResumeData;
      const tpl = templateParam || (row.templateId as TemplateId) || "jakes";
      return await buildExportResponse(data, tpl, format, row.title);
    }

    const { data } = await getFullProfile();
    const tpl = templateParam || "jakes";
    return await buildExportResponse(data, tpl, format);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Export failed" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      data: ResumeData;
      templateId?: TemplateId;
      format?: "html" | "pdf" | "docx";
      filename?: string;
    };

    const templateId: TemplateId = body.templateId || "jakes";
    const format = body.format || "html";
    return await buildExportResponse(body.data, templateId, format, body.filename);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Export failed" },
      { status: 500 }
    );
  }
}
