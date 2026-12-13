import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getFullProfile } from "@/lib/profile";

interface GitHubRepo {
  name: string;
  html_url: string;
  homepage: string | null;
  description: string | null;
  language: string | null;
  topics?: string[];
  fork: boolean;
  stargazers_count: number;
  updated_at: string;
}

function extractUsername(input: string): string {
  const cleaned = input.trim().replace(/\/+$/, "");
  const match = cleaned.match(/github\.com\/([^/]+)/i);
  return match ? match[1] : cleaned;
}

async function fetchReadme(username: string, repo: string): Promise<string> {
  for (const branch of ["main", "master"]) {
    try {
      const res = await fetch(
        `https://raw.githubusercontent.com/${username}/${repo}/${branch}/README.md`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const text = await res.text();
        return text.slice(0, 2500);
      }
    } catch {
      // ignore
    }
  }
  return "";
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: string;
      includeExisting?: boolean;
    };

    const { data: profile } = await getFullProfile();
    const rawInput = body.username || profile.githubUrl || "";
    const username = extractUsername(rawInput);

    if (!username) {
      return NextResponse.json(
        { error: "Add your GitHub URL in Personal details or enter a GitHub username." },
        { status: 400 }
      );
    }

    const reposRes = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=25`,
      {
        headers: {
          "User-Agent": "RBS-Studio-Resume-Builder",
          Accept: "application/vnd.github+json",
        },
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!reposRes.ok) {
      return NextResponse.json(
        { error: `GitHub API returned ${reposRes.status} for user "${username}"` },
        { status: 400 }
      );
    }

    const allRepos = (await reposRes.json()) as GitHubRepo[];
    const existingUrls = new Set(
      profile.projects.map((p) => p.githubUrl.toLowerCase().replace(/\/+$/, ""))
    );
    const existingNames = new Set(
      profile.projects.map((p) => p.name.toLowerCase())
    );

    const candidates = allRepos
      .filter((r) => !r.fork && r.name.toLowerCase() !== username.toLowerCase())
      .filter((r) => {
        if (body.includeExisting) return true;
        const url = r.html_url.toLowerCase().replace(/\/+$/, "");
        return !existingUrls.has(url) && !existingNames.has(r.name.toLowerCase());
      })
      .slice(0, 8);

    if (candidates.length === 0) {
      return NextResponse.json({
        projects: [],
        skills: [],
        message: "All public non-fork GitHub repos are already in your profile.",
      });
    }

    // Fetch READMEs in parallel
    const enriched = await Promise.all(
      candidates.map(async (r) => ({
        name: r.name,
        url: r.html_url,
        homepage: r.homepage || "",
        description: r.description || "",
        language: r.language || "",
        topics: r.topics || [],
        readmeExcerpt: await fetchReadme(username, r.name),
      }))
    );

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured" },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

    const existingSkillNames = profile.skills.map((s) => s.name);

    const prompt = `Turn these GitHub repositories into polished, ATS-ready resume projects and extract any NEW technical skills not already listed in existingSkills.
STRICT RULES:
1. Only use facts from the repo name, description, topics, language, and README excerpt. NEVER invent fake metrics or users.
2. Write 2 concise, action-verb bullets per project.
3. Skip trivial/empty/test repos that don't belong on a software/DevOps resume.
4. Return ONLY valid JSON matching:
{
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
  "skills": [
    { "name": string, "category": "Cloud|IaC|CI/CD|Containers|Observability|Languages|Frameworks|Databases|Tools", "level": "Proficient", "years": 1 }
  ]
}

existingSkills: ${JSON.stringify(existingSkillNames)}

Repositories:
${JSON.stringify(enriched)}`;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: { responseMimeType: "application/json" },
    });

    const cleaned = (response.text || "{}")
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const parsed = JSON.parse(cleaned) as {
      projects?: Array<{
        name: string;
        role: string;
        techStack: string[];
        liveUrl: string;
        githubUrl: string;
        description: string;
        bullets: string[];
      }>;
      skills?: Array<{ name: string; category: string; level: string; years: number }>;
    };

    return NextResponse.json({
      projects: parsed.projects || [],
      skills: parsed.skills || [],
      scannedCount: candidates.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "GitHub import failed" },
      { status: 500 }
    );
  }
}
