import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import type { ResumeData, TemplateId } from "@/lib/types";
import { renderResumeHtml } from "./renderHtml";

export async function renderResumePdfBuffer(
  data: ResumeData,
  templateId: TemplateId
): Promise<Buffer> {
  const html = renderResumeHtml(data, templateId);
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "0.4in", right: "0.45in", bottom: "0.4in", left: "0.45in" },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}

export async function saveResumePdfFile(
  data: ResumeData,
  templateId: TemplateId,
  filename: string
): Promise<string> {
  const outDir = path.resolve(process.cwd(), "data", "exports");
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fullPath = path.join(outDir, safeName.endsWith(".pdf") ? safeName : `${safeName}.pdf`);
  const buffer = await renderResumePdfBuffer(data, templateId);
  fs.writeFileSync(fullPath, buffer);
  return fullPath;
}
