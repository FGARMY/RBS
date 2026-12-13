export type TemplateId =
  | "jakes"
  | "google_xyz"
  | "devops_skills_first"
  | "project_first"
  | "modern_accent"
  | "senior_impact"
  | "two_column_visual";

export interface ResumeBullet {
  id?: number;
  content: string;
  tags: string[];
  metrics?: string;
  sourceBulletId?: number;
}

export interface ResumeExperience {
  id?: number;
  company: string;
  title: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  bullets: ResumeBullet[];
}

export interface ResumeProject {
  id?: number;
  name: string;
  role: string;
  techStack: string[];
  liveUrl: string;
  githubUrl: string;
  description: string;
  bullets: string[];
}

export interface ResumeSkill {
  id?: number;
  name: string;
  category: string;
  level: string;
  years: number;
}

export interface ResumeEducation {
  id?: number;
  institution: string;
  degree: string;
  field: string;
  startDate: string;
  endDate: string;
  gpa: string;
}

export interface ResumeCertification {
  id?: number;
  name: string;
  issuer: string;
  issueDate: string;
  expiryDate: string;
  credentialUrl: string;
}

export interface ResumeData {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  headline: string;
  summary: string;
  experiences: ResumeExperience[];
  projects: ResumeProject[];
  skills: ResumeSkill[];
  educations: ResumeEducation[];
  certifications: ResumeCertification[];
}

export interface ParsedJD {
  roleTitle: string;
  seniority: string;
  roleCategory: string; // devops | fullstack | backend | frontend | cloud | sre | other
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  keywords: string[];
  responsibilities: string[];
}
