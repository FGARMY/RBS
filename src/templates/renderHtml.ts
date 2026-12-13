import type { ResumeData, TemplateId } from "@/lib/types";

function esc(str: string | undefined | null): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function groupSkillsByCategory(skills: ResumeData["skills"]): Record<string, string[]> {
  const groups: Record<string, string[]> = {};
  for (const s of skills) {
    const cat = s.category || "Tools";
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(s.name);
  }
  return groups;
}

function renderContactLine(data: ResumeData): string {
  const parts = [
    data.email ? `<a href="mailto:${esc(data.email)}">${esc(data.email)}</a>` : "",
    data.phone ? esc(data.phone) : "",
    data.location ? esc(data.location) : "",
    data.linkedinUrl ? `<a href="${esc(data.linkedinUrl)}">LinkedIn</a>` : "",
    data.githubUrl ? `<a href="${esc(data.githubUrl)}">GitHub</a>` : "",
    data.portfolioUrl ? `<a href="${esc(data.portfolioUrl)}">Portfolio</a>` : "",
  ].filter(Boolean);
  return parts.join(" &nbsp;|&nbsp; ");
}

function renderSummarySection(data: ResumeData): string {
  if (!data.summary?.trim()) return "";
  return `
    <section class="sec">
      <h2>Summary</h2>
      <p class="summary">${esc(data.summary)}</p>
    </section>`;
}

function renderSkillsSection(data: ResumeData): string {
  if (!data.skills?.length) return "";
  const groups = groupSkillsByCategory(data.skills);
  const rows = Object.entries(groups)
    .map(
      ([cat, items]) =>
        `<div class="skill-row"><strong>${esc(cat)}:</strong> ${items.map(esc).join(", ")}</div>`
    )
    .join("");
  return `
    <section class="sec">
      <h2>Technical Skills</h2>
      ${rows}
    </section>`;
}

function renderExperienceSection(data: ResumeData): string {
  if (!data.experiences?.length) return "";
  const items = data.experiences
    .map((exp) => {
      const dates = `${esc(exp.startDate)} – ${exp.isCurrent ? "Present" : esc(exp.endDate)}`;
      const bulletHtml = exp.bullets
        .map((b) => `<li>${esc(b.content)}</li>`)
        .join("");
      return `
        <div class="item">
          <div class="row-top">
            <span class="role">${esc(exp.title)}</span>
            <span class="dates">${dates}</span>
          </div>
          <div class="row-sub">
            <span class="company">${esc(exp.company)}</span>
            <span class="loc">${esc(exp.location)}</span>
          </div>
          <ul>${bulletHtml}</ul>
        </div>`;
    })
    .join("");
  return `
    <section class="sec">
      <h2>Experience</h2>
      ${items}
    </section>`;
}

function renderProjectsSection(data: ResumeData): string {
  if (!data.projects?.length) return "";
  const items = data.projects
    .map((p) => {
      const links = [
        p.liveUrl ? `<a href="${esc(p.liveUrl)}">Live</a>` : "",
        p.githubUrl ? `<a href="${esc(p.githubUrl)}">GitHub</a>` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      const stack = p.techStack?.length ? `<span class="stack">${p.techStack.map(esc).join(", ")}</span>` : "";
      const bullets = p.bullets?.length
        ? `<ul>${p.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`
        : p.description
        ? `<p class="desc">${esc(p.description)}</p>`
        : "";
      return `
        <div class="item">
          <div class="row-top">
            <span class="role">${esc(p.name)} ${stack ? `— <span class="muted">${stack}</span>` : ""}</span>
            <span class="dates">${links}</span>
          </div>
          ${bullets}
        </div>`;
    })
    .join("");
  return `
    <section class="sec">
      <h2>Projects</h2>
      ${items}
    </section>`;
}

function renderEducationSection(data: ResumeData): string {
  if (!data.educations?.length) return "";
  const items = data.educations
    .map((ed) => {
      const dates = [ed.startDate, ed.endDate].filter(Boolean).map(esc).join(" – ");
      return `
        <div class="item compact">
          <div class="row-top">
            <span class="role">${esc(ed.institution)}</span>
            <span class="dates">${dates}</span>
          </div>
          <div class="row-sub">
            <span>${esc(ed.degree)}${ed.field ? ` in ${esc(ed.field)}` : ""}</span>
            ${ed.gpa ? `<span>GPA: ${esc(ed.gpa)}</span>` : ""}
          </div>
        </div>`;
    })
    .join("");
  return `
    <section class="sec">
      <h2>Education</h2>
      ${items}
    </section>`;
}

function renderCertificationsSection(data: ResumeData): string {
  if (!data.certifications?.length) return "";
  const items = data.certifications
    .map(
      (c) =>
        `<li><strong>${esc(c.name)}</strong>${c.issuer ? ` — ${esc(c.issuer)}` : ""}${
          c.issueDate ? ` (${esc(c.issueDate)})` : ""
        }</li>`
    )
    .join("");
  return `
    <section class="sec">
      <h2>Certifications</h2>
      <ul>${items}</ul>
    </section>`;
}

function getCss(templateId: TemplateId): string {
  const base = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    @page { size: A4; margin: 0.45in 0.5in; }
    body { color: #111827; font-size: 10pt; line-height: 1.42; background: #fff; }
    a { color: inherit; text-decoration: none; }
    .page { max-width: 8.27in; margin: 0 auto; padding: 34px 40px; }
    @media print { .page { padding: 0; max-width: 100%; } }
    @media (max-width: 600px) { .page { padding: 18px 16px; } }
    header { margin-bottom: 10px; }
    h1 { font-size: 20pt; font-weight: 700; letter-spacing: -0.02em; }
    .headline { font-size: 10.5pt; color: #374151; margin-top: 2px; }
    .contact { font-size: 9pt; color: #4b5563; margin-top: 4px; }
    .sec { margin-top: 10px; }
    h2 { font-size: 10.5pt; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 5px; padding-bottom: 2px; border-bottom: 1px solid #d1d5db; }
    .item { margin-bottom: 7px; }
    .item.compact { margin-bottom: 4px; }
    .row-top, .row-sub { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .role { font-weight: 700; }
    .company { font-style: italic; color: #374151; }
    .dates, .loc, .muted { font-size: 9pt; color: #4b5563; font-weight: 400; }
    ul { padding-left: 16px; margin-top: 3px; }
    li { margin-bottom: 2px; }
    .skill-row { margin-bottom: 2px; }
    .summary, .desc { margin-top: 2px; color: #1f2937; }
  `;

  switch (templateId) {
    case "jakes":
      return (
        base +
        `
        body { font-family: Georgia, "Times New Roman", serif; }
        header { text-align: center; }
        h2 { border-bottom: 1.2px solid #111827; font-weight: 700; }
      `
      );
    case "google_xyz":
      return (
        base +
        `
        body { font-family: "Inter", "Segoe UI", Arial, sans-serif; }
        h1 { color: #0f172a; }
        h2 { color: #1d4ed8; border-bottom: 1.5px solid #bfdbfe; }
      `
      );
    case "devops_skills_first":
      return (
        base +
        `
        body { font-family: "Inter", "Segoe UI", Arial, sans-serif; }
        header { border-left: 4px solid #0f766e; padding-left: 10px; }
        h2 { color: #0f766e; border-bottom: 1.5px solid #99f6e4; }
      `
      );
    case "project_first":
      return (
        base +
        `
        body { font-family: "Inter", "Segoe UI", Arial, sans-serif; }
        h2 { color: #4338ca; border-bottom: 1px solid #c7d2fe; }
      `
      );
    case "modern_accent":
      return (
        base +
        `
        body { font-family: "Inter", "Segoe UI", Arial, sans-serif; }
        header { background: #1e293b; color: #f8fafc; padding: 14px 16px; border-radius: 4px; }
        header .headline, header .contact { color: #cbd5e1; }
        h2 { color: #1e293b; border-bottom: 2px solid #38bdf8; }
      `
      );
    case "senior_impact":
      return (
        base +
        `
        body { font-family: "Inter", "Segoe UI", Arial, sans-serif; }
        .summary { background: #f8fafc; border-left: 3px solid #334155; padding: 6px 10px; }
        h2 { color: #0f172a; border-bottom: 1.5px solid #334155; }
      `
      );
    case "two_column_visual":
      return (
        base +
        `
        body { font-family: "Inter", "Segoe UI", Arial, sans-serif; }
        .two-col { display: grid; grid-template-columns: 31% 1fr; gap: 18px; margin-top: 10px; }
        .sidebar { background: #f8fafc; padding: 10px; border-radius: 4px; }
        h2 { color: #1e40af; border-bottom: 1px solid #bfdbfe; }
      `
      );
  }
}

export function renderResumeHtml(data: ResumeData, templateId: TemplateId): string {
  const header = `
    <header>
      <h1>${esc(data.fullName || "Your Name")}</h1>
      ${data.headline ? `<div class="headline">${esc(data.headline)}</div>` : ""}
      <div class="contact">${renderContactLine(data)}</div>
    </header>
  `;

  let bodyContent = "";

  if (templateId === "devops_skills_first") {
    bodyContent = [
      renderSummarySection(data),
      renderSkillsSection(data),
      renderCertificationsSection(data),
      renderExperienceSection(data),
      renderProjectsSection(data),
      renderEducationSection(data),
    ].join("");
  } else if (templateId === "project_first") {
    bodyContent = [
      renderSummarySection(data),
      renderSkillsSection(data),
      renderProjectsSection(data),
      renderExperienceSection(data),
      renderEducationSection(data),
      renderCertificationsSection(data),
    ].join("");
  } else if (templateId === "senior_impact") {
    bodyContent = [
      renderSummarySection(data),
      renderExperienceSection(data),
      renderSkillsSection(data),
      renderProjectsSection(data),
      renderCertificationsSection(data),
      renderEducationSection(data),
    ].join("");
  } else if (templateId === "two_column_visual") {
    bodyContent = `
      <div class="two-col">
        <aside class="sidebar">
          ${renderSkillsSection(data)}
          ${renderEducationSection(data)}
          ${renderCertificationsSection(data)}
        </aside>
        <main>
          ${renderSummarySection(data)}
          ${renderExperienceSection(data)}
          ${renderProjectsSection(data)}
        </main>
      </div>
    `;
  } else {
    // jakes, google_xyz, modern_accent
    bodyContent = [
      renderSummarySection(data),
      renderExperienceSection(data),
      renderProjectsSection(data),
      renderSkillsSection(data),
      renderEducationSection(data),
      renderCertificationsSection(data),
    ].join("");
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${esc(data.fullName || "Resume")}</title>
  <style>${getCss(templateId)}</style>
</head>
<body>
  <div class="page">
    ${header}
    ${bodyContent}
  </div>
</body>
</html>`;
}
