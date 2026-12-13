import "dotenv/config";
import cron from "node-cron";
import { runJobDiscovery } from "../src/lib/sources/discover";
import { db, schema } from "../src/lib/db";
import { getAppSettings, runApplicationForJob } from "../src/lib/ats/runner";
import { and, desc, eq, gte } from "drizzle-orm";

console.log("[RBS Worker] Starting scheduler...");

// Run job discovery every 6 hours
cron.schedule("0 */6 * * *", async () => {
  console.log("[RBS Worker] Running scheduled job discovery...");
  try {
    const res = await runJobDiscovery();
    console.log(`[RBS Worker] Discovery done: fetched=${res.fetched}, inserted=${res.inserted}`);
  } catch (err) {
    console.error("[RBS Worker] Discovery error:", err);
  }
});

// Check for auto-apply candidates every 15 minutes when autoApplyEnabled=true
cron.schedule("*/15 * * * *", async () => {
  try {
    const settings = await getAppSettings();
    if (!settings.autoApplyEnabled || settings.autoApplyMode !== "auto") {
      return;
    }

    const candidates = await db
      .select()
      .from(schema.jobs)
      .where(
        and(
          eq(schema.jobs.status, "found"),
          gte(schema.jobs.matchScore, settings.minMatchScore)
        )
      )
      .orderBy(desc(schema.jobs.matchScore))
      .limit(3);

    for (const job of candidates) {
      if (!["greenhouse", "lever", "ashby", "workable"].includes(job.atsType)) {
        continue;
      }
      console.log(`[RBS Worker] Auto-applying to ${job.title} @ ${job.company}`);
      try {
        await runApplicationForJob(job.id, { mode: "auto" });
      } catch (err) {
        console.error(`[RBS Worker] Skipped job ${job.id}:`, err);
      }
    }
  } catch (err) {
    console.error("[RBS Worker] Auto-apply loop error:", err);
  }
});

console.log("[RBS Worker] Scheduler active. Press Ctrl+C to stop.");
