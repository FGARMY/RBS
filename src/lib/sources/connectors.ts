export interface RawJobListing {
  externalId: string;
  source: string;
  company: string;
  title: string;
  location: string;
  remoteType: "remote" | "hybrid" | "onsite" | "unknown";
  salaryText: string;
  url: string;
  applyUrl: string;
  atsType: string;
  description: string;
}

export function detectAtsType(url: string): string {
  const u = (url || "").toLowerCase();
  if (u.includes("greenhouse.io")) return "greenhouse";
  if (u.includes("lever.co")) return "lever";
  if (u.includes("ashbyhq.com")) return "ashby";
  if (u.includes("workable.com")) return "workable";
  return "unknown";
}

function stripHtml(html: string): string {
  return (html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchRemotiveJobs(query: string): Promise<RawJobListing[]> {
  const url = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=25`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    jobs?: Array<{
      id: number;
      title: string;
      company_name: string;
      candidate_required_location: string;
      salary: string;
      url: string;
      description: string;
    }>;
  };
  return (data.jobs || []).map((j) => ({
    externalId: String(j.id),
    source: "remotive",
    company: j.company_name || "Unknown",
    title: j.title,
    location: j.candidate_required_location || "Remote",
    remoteType: "remote",
    salaryText: j.salary || "",
    url: j.url,
    applyUrl: j.url,
    atsType: detectAtsType(j.url),
    description: stripHtml(j.description),
  }));
}

export async function fetchRemoteOkJobs(query: string): Promise<RawJobListing[]> {
  const res = await fetch("https://remoteok.com/api", {
    headers: { "User-Agent": "RBS-Personal-JobFinder/1.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as Array<{
    id?: string;
    position?: string;
    company?: string;
    location?: string;
    salary_min?: number;
    salary_max?: number;
    url?: string;
    apply_url?: string;
    description?: string;
    tags?: string[];
  }>;

  const qLower = query.toLowerCase();
  const terms = qLower.split(/\s+/).filter(Boolean);

  return data
    .filter((j) => j.position && j.company)
    .filter((j) => {
      if (terms.length === 0) return true;
      const hay = `${j.position} ${(j.tags || []).join(" ")} ${j.description || ""}`.toLowerCase();
      return terms.some((t) => hay.includes(t));
    })
    .slice(0, 25)
    .map((j) => ({
      externalId: String(j.id || j.url),
      source: "remoteok",
      company: j.company || "Unknown",
      title: j.position || "",
      location: j.location || "Remote",
      remoteType: "remote",
      salaryText:
        j.salary_min && j.salary_max ? `$${j.salary_min}-${j.salary_max}` : "",
      url: j.url || "",
      applyUrl: j.apply_url || j.url || "",
      atsType: detectAtsType(j.apply_url || j.url || ""),
      description: stripHtml(j.description || ""),
    }));
}

export async function fetchArbeitnowJobs(query: string): Promise<RawJobListing[]> {
  const res = await fetch("https://www.arbeitnow.com/api/job-board-api", {
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    data?: Array<{
      slug: string;
      company_name: string;
      title: string;
      location: string;
      remote: boolean;
      url: string;
      description: string;
      tags?: string[];
    }>;
  };
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return (data.data || [])
    .filter((j) => {
      if (terms.length === 0) return true;
      const hay = `${j.title} ${(j.tags || []).join(" ")} ${j.description}`.toLowerCase();
      return terms.some((t) => hay.includes(t));
    })
    .slice(0, 25)
    .map((j) => ({
      externalId: j.slug,
      source: "arbeitnow",
      company: j.company_name,
      title: j.title,
      location: j.location || (j.remote ? "Remote" : ""),
      remoteType: j.remote ? "remote" : "unknown",
      salaryText: "",
      url: j.url,
      applyUrl: j.url,
      atsType: detectAtsType(j.url),
      description: stripHtml(j.description),
    }));
}

export async function fetchGreenhouseBoard(
  companyName: string,
  boardToken: string,
  query = ""
): Promise<RawJobListing[]> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(boardToken)}/jobs?content=true`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    jobs?: Array<{
      id: number;
      title: string;
      location?: { name: string };
      absolute_url: string;
      content?: string;
    }>;
  };
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return (data.jobs || [])
    .filter((j) => {
      if (terms.length === 0) return true;
      const hay = `${j.title} ${j.content || ""}`.toLowerCase();
      return terms.some((t) => hay.includes(t));
    })
    .slice(0, 30)
    .map((j) => ({
      externalId: String(j.id),
      source: "greenhouse",
      company: companyName,
      title: j.title,
      location: j.location?.name || "",
      remoteType: /remote/i.test(j.location?.name || "") ? "remote" : "unknown",
      salaryText: "",
      url: j.absolute_url,
      applyUrl: j.absolute_url,
      atsType: "greenhouse",
      description: stripHtml(j.content || ""),
    }));
}

export async function fetchLeverBoard(
  companyName: string,
  boardToken: string,
  query = ""
): Promise<RawJobListing[]> {
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(boardToken)}?mode=json`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) return [];
  const data = (await res.json()) as Array<{
    id: string;
    text: string;
    categories?: { location?: string; commitment?: string };
    hostedUrl: string;
    applyUrl: string;
    descriptionPlain?: string;
  }>;
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return (data || [])
    .filter((j) => {
      if (terms.length === 0) return true;
      const hay = `${j.text} ${j.descriptionPlain || ""}`.toLowerCase();
      return terms.some((t) => hay.includes(t));
    })
    .slice(0, 30)
    .map((j) => ({
      externalId: j.id,
      source: "lever",
      company: companyName,
      title: j.text,
      location: j.categories?.location || "",
      remoteType: /remote/i.test(j.categories?.location || "") ? "remote" : "unknown",
      salaryText: "",
      url: j.hostedUrl,
      applyUrl: j.applyUrl || j.hostedUrl,
      atsType: "lever",
      description: j.descriptionPlain || "",
    }));
}

export async function fetchAshbyBoard(
  companyName: string,
  boardToken: string,
  query = ""
): Promise<RawJobListing[]> {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(boardToken)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    jobs?: Array<{
      id: string;
      title: string;
      location?: string;
      isRemote?: boolean;
      jobUrl: string;
      applyUrl?: string;
      descriptionPlain?: string;
    }>;
  };
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return (data.jobs || [])
    .filter((j) => {
      if (terms.length === 0) return true;
      const hay = `${j.title} ${j.descriptionPlain || ""}`.toLowerCase();
      return terms.some((t) => hay.includes(t));
    })
    .slice(0, 30)
    .map((j) => ({
      externalId: j.id,
      source: "ashby",
      company: companyName,
      title: j.title,
      location: j.location || (j.isRemote ? "Remote" : ""),
      remoteType: j.isRemote ? "remote" : "unknown",
      salaryText: "",
      url: j.jobUrl,
      applyUrl: j.applyUrl || j.jobUrl,
      atsType: "ashby",
      description: j.descriptionPlain || "",
    }));
}
