import { NextResponse } from "next/server";
import type { ResumeData, TemplateId } from "@/lib/types";
import { renderResumeHtml } from "@/templates/renderHtml";
import { renderResumePdfBuffer } from "@/templates/exportPdf";
import { renderResumeDocxBuffer } from "@/templates/exportDocx";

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
    const baseName = (body.filename || `${body.data.fullName || "Resume"}_Resume`)
      .replace(/\.(pdf|docx|html)$/i, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_");

    if (format === "html") {
      const html = renderResumeHtml(body.data, templateId);
      return new NextResponse(html, {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    if (format === "pdf") {
      const pdf = await renderResumePdfBuffer(body.data, templateId);
      return new NextResponse(new Uint8Array(pdf), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${baseName}.pdf"`,
        },
      });
    }

    if (format === "docx") {
      const docx = await renderResumeDocxBuffer(body.data);
      return new NextResponse(new Uint8Array(docx), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="${baseName}.docx"`,
        },
      });
    }

    return NextResponse.json({ error: "Unsupported format" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Export failed" },
      { status: 500 }
    );
  }
}
