import { describe, it, expect } from "vitest";
import { validateFactLock, computeAtsScore } from "../ai/factLock";
import { renderResumeHtml } from "../../templates/renderHtml";
import { TEMPLATE_CATALOG } from "../../templates/catalog";
import { detectAtsType } from "../sources/connectors";
import { computeQuickMatchScore } from "../sources/discover";
import { selectTopFallbackItems } from "../ai/tailor";
import type { ResumeData } from "../types";

const sampleResume: ResumeData = {
  fullName: "Aarav Sharma",
  email: "aarav@example.com",
  phone: "+91-9876543210",
  location: "Bengaluru, India",
  linkedinUrl: "https://linkedin.com/in/aarav",
  githubUrl: "https://github.com/aarav",
  portfolioUrl: "",
  headline: "DevOps & Full Stack Engineer",
  summary: "Built scalable cloud infrastructure and web apps.",
  experiences: [
    {
      company: "Acme Cloud",
      title: "DevOps Engineer",
      location: "Remote",
      startDate: "2023-01",
      endDate: "",
      isCurrent: true,
      bullets: [
        {
          id: 1,
          content: "Reduced deployment time by 40% using Terraform and GitHub Actions on AWS EKS.",
          tags: ["Terraform", "AWS", "EKS"],
        },
      ],
    },
  ],
  projects: [
    {
      name: "KubeWatch",
      role: "Creator",
      techStack: ["Go", "Kubernetes", "Prometheus"],
      liveUrl: "",
      githubUrl: "https://github.com/aarav/kubewatch",
      description: "Lightweight Kubernetes pod monitor.",
      bullets: ["Monitored 200+ pods with sub-second alerting."],
    },
  ],
  skills: [
    { name: "Terraform", category: "IaC", level: "Expert", years: 3 },
    { name: "Kubernetes", category: "Containers", level: "Expert", years: 3 },
    { name: "AWS", category: "Cloud", level: "Expert", years: 4 },
  ],
  educations: [
    {
      institution: "NIT Surathkal",
      degree: "B.Tech",
      field: "Computer Science",
      startDate: "2018",
      endDate: "2022",
      gpa: "8.7",
    },
  ],
  certifications: [
    {
      name: "CKA (Certified Kubernetes Administrator)",
      issuer: "CNCF",
      issueDate: "2024",
      expiryDate: "",
      credentialUrl: "",
    },
  ],
};

describe("Fact-Lock Validator", () => {
  it("passes when metrics and skills match the source bullet", () => {
    const res = validateFactLock(
      [
        {
          sourceBulletId: 1,
          rewritten:
            "Cut deployment time by 40% by automating AWS EKS provisioning with Terraform.",
        },
      ],
      [
        {
          id: 1,
          content: "Reduced deployment time by 40% using Terraform and GitHub Actions on AWS EKS.",
        },
      ],
      ["Terraform", "AWS", "EKS"]
    );
    expect(res.valid).toBe(true);
    expect(res.warnings).toHaveLength(0);
  });

  it("flags invented numbers and unverified acronyms", () => {
    const res = validateFactLock(
      [
        {
          sourceBulletId: 1,
          rewritten:
            "Cut deployment time by 90% across 500 clusters using GCP GKE.",
        },
      ],
      [
        {
          id: 1,
          content: "Reduced deployment time by 40% using Terraform on AWS.",
        },
      ],
      ["Terraform", "AWS"]
    );
    expect(res.valid).toBe(false);
    expect(res.warnings.length).toBeGreaterThanOrEqual(2);
  });
});

describe("ATS Keyword Scoring", () => {
  it("weights must-have skills and reports missing keywords", () => {
    const ats = computeAtsScore("Built Terraform modules on AWS with Docker", {
      roleTitle: "DevOps Engineer",
      seniority: "Mid",
      roleCategory: "devops",
      mustHaveSkills: ["Terraform", "Kubernetes"],
      niceToHaveSkills: ["Docker"],
      keywords: ["AWS"],
      responsibilities: [],
    });
    expect(ats.matchedKeywords).toContain("Terraform");
    expect(ats.missingKeywords).toContain("Kubernetes");
    expect(ats.atsScore).toBe(67);
  });
});

describe("Resume Templates", () => {
  it("renders all 7 trending IT templates with candidate data", () => {
    expect(TEMPLATE_CATALOG).toHaveLength(7);
    for (const tpl of TEMPLATE_CATALOG) {
      const html = renderResumeHtml(sampleResume, tpl.id);
      expect(html).toContain("Aarav Sharma");
      expect(html).toContain("Terraform");
    }
  });

  it("places Technical Skills before Experience in devops_skills_first", () => {
    const html = renderResumeHtml(sampleResume, "devops_skills_first");
    expect(html.indexOf("Technical Skills")).toBeLessThan(html.indexOf("Experience"));
  });

  it("places Projects before Experience in project_first", () => {
    const html = renderResumeHtml(sampleResume, "project_first");
    expect(html.indexOf("Projects")).toBeLessThan(html.indexOf("Experience"));
  });
});

describe("Job Sources & Matching", () => {
  it("detects ATS types from URLs", () => {
    expect(detectAtsType("https://boards.greenhouse.io/stripe/jobs/123")).toBe("greenhouse");
    expect(detectAtsType("https://jobs.lever.co/netlify/abc")).toBe("lever");
    expect(detectAtsType("https://jobs.ashbyhq.com/linear/xyz")).toBe("ashby");
  });

  it("computes quick match score from profile skills", () => {
    const m = computeQuickMatchScore(
      "Senior DevOps Engineer",
      "Looking for Terraform, AWS, and Kubernetes expertise.",
      ["Terraform", "AWS", "Kubernetes", "React"],
      "devops"
    );
    expect(m.score).toBeGreaterThan(70);
  });
});

describe("Selective JD Tailoring", () => {
  it("caps projects to top 4 and skills to top 12 relevant to the JD", () => {
    const bloatedProfile: ResumeData = {
      ...sampleResume,
      projects: Array.from({ length: 10 }, (_, i) => ({
        name: i === 7 ? "React CRM Dashboard" : `Unrelated Project ${i}`,
        role: "Dev",
        techStack: i === 7 ? ["React", "Next.js", "TypeScript"] : ["COBOL"],
        liveUrl: "",
        githubUrl: "",
        description: i === 7 ? "Full stack React Next.js CRM" : "Legacy tool",
        bullets: [],
      })),
      skills: Array.from({ length: 20 }, (_, i) => ({
        name: i === 15 ? "Next.js" : `Skill-${i}`,
        category: "Tools",
        level: "Proficient",
        years: 1,
      })),
    };

    const selected = selectTopFallbackItems(bloatedProfile, {
      roleTitle: "Full Stack Developer",
      seniority: "Mid",
      roleCategory: "fullstack",
      mustHaveSkills: ["React", "Next.js", "TypeScript"],
      niceToHaveSkills: [],
      keywords: ["CRM"],
      responsibilities: [],
    });

    expect(selected.projects.length).toBeLessThanOrEqual(4);
    expect(selected.projects[0].name).toBe("React CRM Dashboard");
    expect(selected.skills.length).toBeLessThanOrEqual(12);
    expect(selected.skills[0].name).toBe("Next.js");
  });
});
