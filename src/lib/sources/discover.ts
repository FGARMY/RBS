import { db, schema } from "../db";
import { getFullProfile, safeParseArray } from "../profile";
import {
  fetchArbeitnowJobs,
  fetchAshbyBoard,
  fetchGreenhouseBoard,
  fetchLeverBoard,
  fetchRemoteOkJobs,
  fetchRemotiveJobs,
  type RawJobListing,
} from "./connectors";
import { eq } from "drizzle-orm";

export function computeQuickMatchScore(
  jobTitle: string,
  jobDescription: string,
  profileSkills: string[],
  targetRoleTag = ""
): { score: number; reason: string } {
  if (profileSkills.length === 0) {
    return { score: 50, reason: "Add skills to your Master Profile for accurate matching." };
  }
  const hay = `${jobTitle} ${jobDescription}`.toLowerCase();
  const matched = profileSkills.filter((s) => hay.includes(s.toLowerCase()));
  const ratio = matched.length / Math.min(profileSkills.length, 10);
  let score = Math.min(95, Math.round(ratio * 85));

  if (targetRoleTag && jobTitle.toLowerCase().includes(targetRoleTag.toLowerCase())) {
    score = Math.min(100, score + 15);
  }

  const reason =
    matched.length > 0
      ? `Matches ${matched.length} profile skills: ${matched.slice(0, 6).join(", ")}`
      : "Low keyword overlap with current profile skills";

  return { score, reason };
}

export async function runJobDiscovery(): Promise<{
  fetched: number;
  inserted: number;
}> {
  const { data: profile } = await getFullProfile();
  const profileSkills = profile.skills.map((s) => s.name);

  const searches = await db
    .select()
    .from(schema.savedSearches)
    .where(eq(schema.savedSearches.enabled, true));

  const companies = await db
    .select()
    .from(schema.targetCompanies)
    .where(eq(schema.targetCompanies.enabled, true));

  const listings: RawJobListing[] = [];

  for (const s of searches) {
    const sources = safeParseArray(s.sourcesJson);
    const tasks: Promise<RawJobListing[]>[] = [];
    if (sources.includes("remotive")) tasks.push(fetchRemotiveJobs(s.query).catch(() => []));
    if (sources.includes("remoteok")) tasks.push(fetchRemoteOkJobs(s.query).catch(() => []));
    if (sources.includes("arbeitnow")) tasks.push(fetchArbeitnowJobs(s.query).catch(() => []));
    const results = await Promise.all(tasks);
    for (const r of results) listings.push(...r);

    await db
      .update(schema.savedSearches)
      .set({ lastRunAt: new Date().toISOString() })
      .where(eq(schema.savedSearches.id, s.id));
  }

  for (const c of companies) {
    try {
      if (c.atsType === "greenhouse") {
        listings.push(...(await fetchGreenhouseBoard(c.name, c.boardToken)));
      } else if (c.atsType === "lever") {
        listings.push(...(await fetchLeverBoard(c.name, c.boardToken)));
      } else if (c.atsType === "ashby") {
        listings.push(...(await fetchAshbyBoard(c.name, c.boardToken)));
      }
    } catch {
      // Ignore transient board errors
    }
  }

  const existingJobs = await db
    .select({
      company: schema.jobs.company,
      title: schema.jobs.title,
      url: schema.jobs.url,
    })
    .from(schema.jobs);

  const seenKeys = new Set(
    existingJobs.map(
      (j) => `${j.company.toLowerCase()}::${j.title.toLowerCase()}`
    )
  );
  const seenUrls = new Set(existingJobs.map((j) => j.url).filter(Boolean));

  let inserted = 0;
  const now = new Date().toISOString();

  for (const item of listings) {
    const key = `${item.company.toLowerCase()}::${item.title.toLowerCase()}`;
    if (seenKeys.has(key) || (item.url && seenUrls.has(item.url))) continue;
    seenKeys.add(key);
    if (item.url) seenUrls.add(item.url);

    const { score, reason } = computeQuickMatchScore(
      item.title,
      item.description,
      profileSkills
    );

    await db.insert(schema.jobs).values({
      externalId: item.externalId,
      source: item.source,
      company: item.company,
      title: item.title,
      location: item.location,
      remoteType: item.remoteType,
      salaryText: item.salaryText,
      url: item.url,
      applyUrl: item.applyUrl,
      atsType: item.atsType,
      description: item.description,
      parsedJdJson: "{}",
      matchScore: score,
      matchReason: reason,
      status: "found",
      discoveredAt: now,
    });
    inserted++;
  }

  return { fetched: listings.length, inserted };
}
