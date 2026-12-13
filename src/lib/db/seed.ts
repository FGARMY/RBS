import { db, schema } from "./index";
import { eq } from "drizzle-orm";

export async function ensureSeeded() {
  const existingProfile = await db
    .select()
    .from(schema.profiles)
    .where(eq(schema.profiles.id, 1));

  const now = new Date().toISOString();

  if (existingProfile.length === 0) {
    await db.insert(schema.profiles).values({
      id: 1,
      fullName: "",
      email: "",
      phone: "",
      location: "",
      linkedinUrl: "",
      githubUrl: "",
      portfolioUrl: "",
      headline: "",
      summary: "",
      updatedAt: now,
    });
  }

  const defaultAnswers = [
    { key: "work_authorization", questionPattern: "authorized to work|work authorization|visa sponsorship", answer: "Yes, authorized to work without sponsorship", category: "eligibility" },
    { key: "notice_period", questionPattern: "notice period|how soon can you start|availability", answer: "Immediate / 30 days", category: "availability" },
    { key: "relocation", questionPattern: "willing to relocate|relocation", answer: "Yes, open to remote or relocation", category: "logistics" },
    { key: "current_ctc", questionPattern: "current salary|current ctc|current compensation", answer: "", category: "compensation" },
    { key: "expected_ctc", questionPattern: "expected salary|expected ctc|desired compensation", answer: "", category: "compensation" },
    { key: "how_heard", questionPattern: "how did you hear|referral source", answer: "Company Career Page", category: "general" },
  ];

  const existingAnswers = await db.select().from(schema.answerBank);
  if (existingAnswers.length === 0) {
    for (const item of defaultAnswers) {
      await db.insert(schema.answerBank).values({
        profileId: 1,
        ...item,
        updatedAt: now,
      });
    }
  }

  const defaultSettings: Record<string, string> = {
    autoApplyEnabled: "false",
    autoApplyMode: "review",
    dailyCap: process.env.AUTO_APPLY_DAILY_CAP || "10",
    minMatchScore: process.env.AUTO_APPLY_MIN_SCORE || "75",
    companyBlocklist: "[]",
    cooldownDays: "30",
    dryRun: process.env.AUTO_APPLY_DRY_RUN || "true",
  };

  for (const [key, value] of Object.entries(defaultSettings)) {
    const existing = await db
      .select()
      .from(schema.appSettings)
      .where(eq(schema.appSettings.key, key));
    if (existing.length === 0) {
      await db.insert(schema.appSettings).values({ key, value });
    }
  }
}
