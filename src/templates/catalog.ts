import type { TemplateId } from "@/lib/types";

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  tagline: string;
  bestFor: string[];
  atsSafe: boolean;
  badge: string;
}

export const TEMPLATE_CATALOG: TemplateMeta[] = [
  {
    id: "jakes",
    name: "Jake's Resume (Classic SWE)",
    tagline: "Single-column serif with thin section rules, dense 1-page layout.",
    bestFor: ["Full Stack", "Backend", "SDE"],
    atsSafe: true,
    badge: "ATS Gold Standard",
  },
  {
    id: "google_xyz",
    name: "Google XYZ / FAANG",
    tagline: "Clean sans-serif built around Accomplished X, measured by Y, by doing Z.",
    bestFor: ["Product Companies", "FAANG", "Backend"],
    atsSafe: true,
    badge: "Metrics-First",
  },
  {
    id: "devops_skills_first",
    name: "DevOps / Cloud Skills-First",
    tagline: "Grouped tool stack & certifications right at the top for fast screening.",
    bestFor: ["DevOps", "SRE", "Cloud", "Platform"],
    atsSafe: true,
    badge: "DevOps Default",
  },
  {
    id: "project_first",
    name: "Project-First (Full Stack)",
    tagline: "Projects with tech stack, live links & GitHub placed above experience.",
    bestFor: ["Full Stack", "Frontend", "Fresher"],
    atsSafe: true,
    badge: "Proof-of-Work",
  },
  {
    id: "modern_accent",
    name: "Modern Accent",
    tagline: "Single-column ATS-safe body with a crisp navy/indigo header bar.",
    bestFor: ["Startups", "Product", "Full Stack"],
    atsSafe: true,
    badge: "Modern ATS-Safe",
  },
  {
    id: "senior_impact",
    name: "Senior / Impact Summary",
    tagline: "Executive summary + key achievements block before work history.",
    bestFor: ["Senior", "Lead", "Architect"],
    atsSafe: true,
    badge: "6+ Years",
  },
  {
    id: "two_column_visual",
    name: "Two-Column Visual (Deedy)",
    tagline: "Sidebar for skills & education, main column for experience.",
    bestFor: ["Referrals", "Direct Emails"],
    atsSafe: false,
    badge: "Referrals Only",
  },
];

export function defaultTemplateForRole(roleTag: string): TemplateId {
  const r = roleTag.toLowerCase();
  if (r.includes("devops") || r.includes("sre") || r.includes("cloud")) {
    return "devops_skills_first";
  }
  if (r.includes("senior") || r.includes("lead") || r.includes("architect")) {
    return "senior_impact";
  }
  if (r.includes("frontend")) {
    return "project_first";
  }
  return "jakes";
}
