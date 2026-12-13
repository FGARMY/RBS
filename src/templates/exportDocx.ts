import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  BorderStyle,
} from "docx";
import fs from "node:fs";
import path from "node:path";
import type { ResumeData } from "@/lib/types";

function sectionHeading(title: string): Paragraph {
  return new Paragraph({
    text: title.toUpperCase(),
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 180, after: 80 },
    border: {
      bottom: { color: "333333", space: 2, style: BorderStyle.SINGLE, size: 6 },
    },
  });
}

export async function renderResumeDocxBuffer(data: ResumeData): Promise<Buffer> {
  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      children: [
        new TextRun({ text: data.fullName || "Your Name", bold: true, size: 32 }),
      ],
      spacing: { after: 40 },
    })
  );

  if (data.headline) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: data.headline, size: 22, color: "444444" })],
        spacing: { after: 40 },
      })
    );
  }

  const contactParts = [
    data.email,
    data.phone,
    data.location,
    data.linkedinUrl,
    data.githubUrl,
  ].filter(Boolean);
  if (contactParts.length > 0) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: contactParts.join(" | "), size: 18, color: "555555" })],
        spacing: { after: 120 },
      })
    );
  }

  if (data.summary) {
    children.push(sectionHeading("Summary"));
    children.push(
      new Paragraph({
        children: [new TextRun({ text: data.summary, size: 20 })],
        spacing: { after: 80 },
      })
    );
  }

  if (data.skills?.length) {
    children.push(sectionHeading("Technical Skills"));
    const byCat: Record<string, string[]> = {};
    for (const s of data.skills) {
      const cat = s.category || "Tools";
      if (!byCat[cat]) byCat[cat] = [];
      byCat[cat].push(s.name);
    }
    for (const [cat, items] of Object.entries(byCat)) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${cat}: `, bold: true, size: 20 }),
            new TextRun({ text: items.join(", "), size: 20 }),
          ],
          spacing: { after: 40 },
        })
      );
    }
  }

  if (data.experiences?.length) {
    children.push(sectionHeading("Experience"));
    for (const exp of data.experiences) {
      const dates = `${exp.startDate} – ${exp.isCurrent ? "Present" : exp.endDate}`;
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${exp.title} — ${exp.company}`, bold: true, size: 21 }),
            new TextRun({ text: `  (${dates})`, size: 19, color: "555555" }),
          ],
          spacing: { before: 80, after: 40 },
        })
      );
      for (const b of exp.bullets) {
        children.push(
          new Paragraph({
            text: b.content,
            bullet: { level: 0 },
            spacing: { after: 30 },
          })
        );
      }
    }
  }

  if (data.projects?.length) {
    children.push(sectionHeading("Projects"));
    for (const p of data.projects) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: p.name, bold: true, size: 21 }),
            p.techStack?.length
              ? new TextRun({ text: ` (${p.techStack.join(", ")})`, size: 19, color: "555555" })
              : new TextRun({ text: "" }),
          ],
          spacing: { before: 80, after: 40 },
        })
      );
      for (const b of p.bullets || []) {
        children.push(
          new Paragraph({
            text: b,
            bullet: { level: 0 },
            spacing: { after: 30 },
          })
        );
      }
    }
  }

  if (data.educations?.length) {
    children.push(sectionHeading("Education"));
    for (const ed of data.educations) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${ed.institution} — `, bold: true, size: 20 }),
            new TextRun({
              text: `${ed.degree}${ed.field ? ` in ${ed.field}` : ""} (${ed.endDate})`,
              size: 20,
            }),
          ],
          spacing: { after: 40 },
        })
      );
    }
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

export async function saveResumeDocxFile(
  data: ResumeData,
  filename: string
): Promise<string> {
  const outDir = path.resolve(process.cwd(), "data", "exports");
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fullPath = path.join(outDir, safeName.endsWith(".docx") ? safeName : `${safeName}.docx`);
  const buffer = await renderResumeDocxBuffer(data);
  fs.writeFileSync(fullPath, buffer);
  return fullPath;
}
