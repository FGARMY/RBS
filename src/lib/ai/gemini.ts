import { GoogleGenAI } from "@google/genai";
import type { ParsedJD, ResumeData } from "../types";

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add your free Gemini API key to .env to use AI features."
    );
  }
  return new GoogleGenAI({ apiKey });
}

function getModelCandidates(): string[] {
  const primary = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const fallbacks = [
    primary,
    "gemini-3.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash-lite",
  ];
  return Array.from(new Set(fallbacks));
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|429|UNAVAILABLE|high demand|overloaded|RESOURCE_EXHAUSTED|temporarily/i.test(
    msg
  );
}

function isNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /404|NOT_FOUND|no longer available/i.test(msg);
}

export async function generateContentWithRetry(
  prompt: string,
  options?: { json?: boolean }
): Promise<{ text: string; modelUsed: string }> {
  const ai = getClient();
  const models = getModelCandidates();
  let lastError: unknown;

  for (const model of models) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: options?.json ? { responseMimeType: "application/json" } : undefined,
        });
        return { text: response.text || "", modelUsed: model };
      } catch (err) {
        lastError = err;
        if (isNotFoundError(err)) break;
        if (isTransientError(err) && attempt < 3) {
          await new Promise((r) => setTimeout(r, attempt * 1200));
          continue;
        }
        if (isTransientError(err)) break;
        throw err;
      }
    }
  }

  if (isTransientError(lastError)) {
    throw new Error(
      "Gemini is temporarily busy (503 high demand). Retried across fallback models — please try again in a few seconds."
    );
  }
  throw lastError instanceof Error ? lastError : new Error("Gemini request failed");
}

export function extractJson<T>(text: string): T {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

export async function parseResumeText(rawText: string): Promise<ResumeData> {
  const prompt = `Extract the candidate's resume into clean structured JSON matching this exact TypeScript shape:
{
  "fullName": string,
  "email": string,
  "phone": string,
  "location": string,
  "linkedinUrl": string,
  "githubUrl": string,
  "portfolioUrl": string,
  "headline": string,
  "summary": string,
  "experiences": [
    {
      "company": string,
      "title": string,
      "location": string,
      "startDate": string,
      "endDate": string,
      "isCurrent": boolean,
      "bullets": [{ "content": string, "tags": string[], "metrics": string }]
    }
  ],
  "projects": [
    {
      "name": string,
      "role": string,
      "techStack": string[],
      "liveUrl": string,
      "githubUrl": string,
      "description": string,
      "bullets": string[]
    }
  ],
  "skills": [{ "name": string, "category": "Cloud|IaC|CI/CD|Containers|Observability|Languages|Frameworks|Databases|Tools", "level": "Expert|Proficient|Familiar", "years": number }],
  "educations": [{ "institution": string, "degree": string, "field": string, "startDate": string, "endDate": string, "gpa": string }],
  "certifications": [{ "name": string, "issuer": string, "issueDate": string, "expiryDate": string, "credentialUrl": string }]
}
Return ONLY valid JSON. Do not invent any facts.

Resume text:
${rawText}`;

  const response = await generateContentWithRetry(prompt, { json: true });

  return extractJson<ResumeData>(response.text || "{}");
}

export async function parseJobDescription(jdText: string): Promise<ParsedJD> {
  const prompt = `Analyze this job description and return ONLY valid JSON:
{
  "roleTitle": string,
  "seniority": "Junior|Mid|Senior|Staff|Lead|Unknown",
  "roleCategory": "devops|fullstack|backend|frontend|cloud|sre|other",
  "mustHaveSkills": string[],
  "niceToHaveSkills": string[],
  "keywords": string[],
  "responsibilities": string[]
}
Keep skill and keyword names exact as written in the JD (e.g., "Kubernetes", "Terraform", "Next.js").

Job Description:
${jdText.slice(0, 12000)}`;

  const response = await generateContentWithRetry(prompt, { json: true });

  return extractJson<ParsedJD>(response.text || "{}");
}

export interface SelectedResumeItems {
  headline: string;
  selectedExperienceIds: number[];
  selectedBulletIds: number[];
  selectedProjectIds: number[];
  selectedSkillIds: number[];
  selectedCertificationIds: number[];
  selectionReason: string;
}

export async function selectRelevantItemsForJD(
  profile: ResumeData,
  parsedJd: ParsedJD
): Promise<SelectedResumeItems> {
  const prompt = `You are a senior technical recruiter tailoring a 1-page resume for a specific job description.
Select ONLY the most relevant experiences, bullets, projects, skills, and certifications for this exact job role. Drop unrelated items so the resume is laser-focused and NOT a generic dump of everything.

STRICT LIMITS:
- selectedExperienceIds: 2 to 4 most relevant roles (drop roles unrelated to this JD)
- selectedBulletIds: 6 to 10 strongest bullets belonging to those selected roles
- selectedProjectIds: 3 to 4 most relevant projects ONLY (NEVER select all projects)
- selectedSkillIds: 8 to 14 most relevant skills ONLY (drop unrelated skills, e.g. drop Office 365/Desktop Support for a Full Stack or DevOps JD)
- selectedCertificationIds: 1 to 4 relevant certifications
- headline: crisp 1-line tailored headline matching the target role

Target JD:
Role: ${parsedJd.roleTitle} (${parsedJd.seniority}, category: ${parsedJd.roleCategory})
Must-have skills: ${parsedJd.mustHaveSkills.join(", ")}
Nice-to-have skills: ${parsedJd.niceToHaveSkills.join(", ")}
Keywords: ${parsedJd.keywords.join(", ")}
Responsibilities: ${parsedJd.responsibilities.slice(0, 6).join("; ")}

Candidate Master Profile:
Experiences: ${JSON.stringify(
    profile.experiences.map((e) => ({
      id: e.id,
      title: e.title,
      company: e.company,
      bullets: e.bullets.map((b) => ({ id: b.id, content: b.content, tags: b.tags })),
    }))
  )}
Projects: ${JSON.stringify(
    profile.projects.map((p) => ({
      id: p.id,
      name: p.name,
      techStack: p.techStack,
      description: p.description,
    }))
  )}
Skills: ${JSON.stringify(
    profile.skills.map((s) => ({ id: s.id, name: s.name, category: s.category }))
  )}
Certifications: ${JSON.stringify(
    profile.certifications.map((c) => ({ id: c.id, name: c.name, issuer: c.issuer }))
  )}

Return ONLY valid JSON:
{
  "headline": string,
  "selectedExperienceIds": number[],
  "selectedBulletIds": number[],
  "selectedProjectIds": number[],
  "selectedSkillIds": number[],
  "selectedCertificationIds": number[],
  "selectionReason": string
}`;

  const response = await generateContentWithRetry(prompt, { json: true });
  return extractJson<SelectedResumeItems>(response.text || "{}");
}

export async function rewriteBulletsForJD(
  sourceBullets: { id: number; content: string; tags: string[] }[],
  parsedJd: ParsedJD
): Promise<{ sourceBulletId: number; rewritten: string }[]> {
  if (sourceBullets.length === 0) return [];
  const prompt = `Rewrite these resume bullets to align with the target job description using Google XYZ style ("Accomplished X, measured by Y, by doing Z") where possible.
STRICT RULES:
1. NEVER invent numbers, percentages, metrics, tools, or achievements not in the original bullet.
2. Keep every "sourceBulletId" exact.
3. Incorporate relevant JD keywords ONLY where truthful to the original bullet.
4. Keep each bullet concise (1-2 lines, starts with a strong past-tense action verb unless current role).

Target Role: ${parsedJd.roleTitle}
Must-have skills: ${parsedJd.mustHaveSkills.join(", ")}
Keywords: ${parsedJd.keywords.join(", ")}

Source Bullets (JSON):
${JSON.stringify(sourceBullets)}

Return ONLY a JSON array of objects: [{ "sourceBulletId": number, "rewritten": string }]`;

  const response = await generateContentWithRetry(prompt, { json: true });

  return extractJson<{ sourceBulletId: number; rewritten: string }[]>(
    response.text || "[]"
  );
}

export async function generateTailoredSummaryAndCoverLetter(
  profile: ResumeData,
  parsedJd: ParsedJD,
  company: string
): Promise<{ summary: string; coverLetter: string }> {
  const prompt = `Write a tailored 2-3 sentence resume summary and a concise 3-paragraph cover letter for ${company || "this company"} (${parsedJd.roleTitle}).
STRICT RULE: Use ONLY facts, skills, companies, and projects present in the candidate profile below. Do NOT fabricate any experience or metric.

Candidate Profile:
Name: ${profile.fullName}
Headline: ${profile.headline}
Summary: ${profile.summary}
Skills: ${profile.skills.map((s) => s.name).join(", ")}
Experience: ${profile.experiences.map((e) => `${e.title} at ${e.company} (${e.startDate}-${e.endDate || "Present"})`).join("; ")}
Projects: ${profile.projects.map((p) => `${p.name}: ${p.description}`).join("; ")}

Target JD Must-Haves: ${parsedJd.mustHaveSkills.join(", ")}
Responsibilities: ${parsedJd.responsibilities.slice(0, 5).join("; ")}

Return ONLY valid JSON: { "summary": string, "coverLetter": string }`;

  const response = await generateContentWithRetry(prompt, { json: true });

  return extractJson<{ summary: string; coverLetter: string }>(
    response.text || '{"summary":"","coverLetter":""}'
  );
}

export async function scoreJobMatchWithAI(
  skills: string[],
  summary: string,
  parsedJd: ParsedJD
): Promise<{ score: number; reason: string }> {
  const prompt = `Score how well this candidate matches the job (0-100) and give a 1-sentence reason.
Candidate skills: ${skills.join(", ")}
Candidate summary: ${summary}
Job: ${parsedJd.roleTitle} (${parsedJd.seniority})
Must-have: ${parsedJd.mustHaveSkills.join(", ")}
Nice-to-have: ${parsedJd.niceToHaveSkills.join(", ")}

Return ONLY valid JSON: { "score": number, "reason": string }`;

  const response = await generateContentWithRetry(prompt, { json: true });

  return extractJson<{ score: number; reason: string }>(
    response.text || '{"score":50,"reason":"Evaluated"}'
  );
}

export async function answerScreeningQuestion(
  question: string,
  profile: ResumeData,
  bank: { key: string; questionPattern: string; answer: string }[]
): Promise<{ answer: string; confidence: "high" | "medium" | "low"; source: string }> {
  // 1. Check answer bank patterns first (free & deterministic)
  const qLower = question.toLowerCase();
  for (const item of bank) {
    if (!item.answer.trim()) continue;
    const regex = new RegExp(item.questionPattern, "i");
    if (regex.test(qLower)) {
      return { answer: item.answer, confidence: "high", source: "answer_bank" };
    }
  }

  // 2. Fallback to Gemini using profile facts
  const prompt = `Answer this job application form question using ONLY the candidate's facts below.
If the question asks for sensitive personal data not present (e.g. exact SSN, DOB, or unknown salary) or requires subjective essay you cannot verify, set confidence to "low".

Question: ${question}

Candidate:
Name: ${profile.fullName}, Location: ${profile.location}, Email: ${profile.email}, Phone: ${profile.phone}
LinkedIn: ${profile.linkedinUrl}, GitHub: ${profile.githubUrl}
Skills: ${profile.skills.map((s) => `${s.name} (${s.years}y)`).join(", ")}
Experience: ${profile.experiences.map((e) => `${e.title} at ${e.company} (${e.startDate}-${e.endDate || "Present"})`).join("; ")}
Answer Bank: ${bank.filter((b) => b.answer).map((b) => `${b.key}: ${b.answer}`).join("; ")}

Return ONLY valid JSON: { "answer": string, "confidence": "high"|"medium"|"low" }`;

  const response = await generateContentWithRetry(prompt, { json: true });

  const parsed = extractJson<{ answer: string; confidence: "high" | "medium" | "low" }>(
    response.text || '{"answer":"","confidence":"low"}'
  );
  return { ...parsed, source: "gemini" };
}
