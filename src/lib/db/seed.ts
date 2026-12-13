import { db, rawClient, schema } from "./index";
import { eq } from "drizzle-orm";

let schemaInitialized = false;

const DDL_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS profiles (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    full_name text DEFAULT '' NOT NULL,
    email text DEFAULT '' NOT NULL,
    phone text DEFAULT '' NOT NULL,
    location text DEFAULT '' NOT NULL,
    linkedin_url text DEFAULT '' NOT NULL,
    github_url text DEFAULT '' NOT NULL,
    portfolio_url text DEFAULT '' NOT NULL,
    headline text DEFAULT '' NOT NULL,
    summary text DEFAULT '' NOT NULL,
    updated_at text DEFAULT '' NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS experiences (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    profile_id integer DEFAULT 1 NOT NULL,
    company text NOT NULL,
    title text NOT NULL,
    location text DEFAULT '' NOT NULL,
    start_date text DEFAULT '' NOT NULL,
    end_date text DEFAULT '' NOT NULL,
    is_current integer DEFAULT 0 NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS bullets (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    experience_id integer NOT NULL REFERENCES experiences(id) ON DELETE CASCADE,
    content text NOT NULL,
    tags_json text DEFAULT '[]' NOT NULL,
    metrics text DEFAULT '' NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS projects (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    profile_id integer DEFAULT 1 NOT NULL,
    name text NOT NULL,
    role text DEFAULT '' NOT NULL,
    tech_stack_json text DEFAULT '[]' NOT NULL,
    live_url text DEFAULT '' NOT NULL,
    github_url text DEFAULT '' NOT NULL,
    description text DEFAULT '' NOT NULL,
    bullets_json text DEFAULT '[]' NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS skills (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    profile_id integer DEFAULT 1 NOT NULL,
    name text NOT NULL,
    category text DEFAULT 'Tools' NOT NULL,
    level text DEFAULT 'Proficient' NOT NULL,
    years integer DEFAULT 1 NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS educations (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    profile_id integer DEFAULT 1 NOT NULL,
    institution text NOT NULL,
    degree text NOT NULL,
    field text DEFAULT '' NOT NULL,
    start_date text DEFAULT '' NOT NULL,
    end_date text DEFAULT '' NOT NULL,
    gpa text DEFAULT '' NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS certifications (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    profile_id integer DEFAULT 1 NOT NULL,
    name text NOT NULL,
    issuer text DEFAULT '' NOT NULL,
    issue_date text DEFAULT '' NOT NULL,
    expiry_date text DEFAULT '' NOT NULL,
    credential_url text DEFAULT '' NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS answer_bank (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    profile_id integer DEFAULT 1 NOT NULL,
    key text NOT NULL,
    question_pattern text NOT NULL,
    answer text NOT NULL,
    category text DEFAULT 'general' NOT NULL,
    updated_at text DEFAULT '' NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS base_resumes (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    profile_id integer DEFAULT 1 NOT NULL,
    name text NOT NULL,
    role_tag text NOT NULL,
    template_id text DEFAULT 'jakes' NOT NULL,
    headline text DEFAULT '' NOT NULL,
    summary text DEFAULT '' NOT NULL,
    selected_bullet_ids_json text DEFAULT '[]' NOT NULL,
    selected_project_ids_json text DEFAULT '[]' NOT NULL,
    skill_order_json text DEFAULT '[]' NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    use_count integer DEFAULT 0 NOT NULL,
    last_used_at text DEFAULT '' NOT NULL,
    updated_at text DEFAULT '' NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS base_resume_versions (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    base_resume_id integer NOT NULL REFERENCES base_resumes(id) ON DELETE CASCADE,
    version integer NOT NULL,
    snapshot_json text NOT NULL,
    note text DEFAULT '' NOT NULL,
    created_at text NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS jobs (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    external_id text DEFAULT '' NOT NULL,
    source text DEFAULT 'manual' NOT NULL,
    company text NOT NULL,
    title text NOT NULL,
    location text DEFAULT '' NOT NULL,
    remote_type text DEFAULT 'unknown' NOT NULL,
    salary_text text DEFAULT '' NOT NULL,
    url text DEFAULT '' NOT NULL,
    apply_url text DEFAULT '' NOT NULL,
    ats_type text DEFAULT 'unknown' NOT NULL,
    description text NOT NULL,
    parsed_jd_json text DEFAULT '{}' NOT NULL,
    match_score integer DEFAULT 0 NOT NULL,
    match_reason text DEFAULT '' NOT NULL,
    status text DEFAULT 'found' NOT NULL,
    discovered_at text NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS tailored_resumes (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    job_id integer REFERENCES jobs(id) ON DELETE SET NULL,
    base_resume_id integer REFERENCES base_resumes(id) ON DELETE SET NULL,
    template_id text DEFAULT 'jakes' NOT NULL,
    title text NOT NULL,
    summary text DEFAULT '' NOT NULL,
    tailored_data_json text NOT NULL,
    cover_letter text DEFAULT '' NOT NULL,
    ats_score integer DEFAULT 0 NOT NULL,
    matched_keywords_json text DEFAULT '[]' NOT NULL,
    missing_keywords_json text DEFAULT '[]' NOT NULL,
    fact_check_warnings_json text DEFAULT '[]' NOT NULL,
    pdf_path text DEFAULT '' NOT NULL,
    docx_path text DEFAULT '' NOT NULL,
    created_at text NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS applications (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    job_id integer NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    tailored_resume_id integer REFERENCES tailored_resumes(id) ON DELETE SET NULL,
    status text DEFAULT 'ready' NOT NULL,
    mode text DEFAULT 'review' NOT NULL,
    ats_type text DEFAULT 'unknown' NOT NULL,
    answers_used_json text DEFAULT '{}' NOT NULL,
    screenshot_path text DEFAULT '' NOT NULL,
    error_message text DEFAULT '' NOT NULL,
    applied_at text DEFAULT '' NOT NULL,
    updated_at text NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS saved_searches (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    name text NOT NULL,
    query text NOT NULL,
    location text DEFAULT '' NOT NULL,
    remote_only integer DEFAULT 0 NOT NULL,
    role_tag text DEFAULT 'fullstack' NOT NULL,
    sources_json text DEFAULT '["remotive","remoteok","arbeitnow"]' NOT NULL,
    enabled integer DEFAULT 1 NOT NULL,
    last_run_at text DEFAULT '' NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS target_companies (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    name text NOT NULL,
    ats_type text NOT NULL,
    board_token text NOT NULL,
    enabled integer DEFAULT 1 NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS task_queue (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    type text NOT NULL,
    payload_json text DEFAULT '{}' NOT NULL,
    status text DEFAULT 'pending' NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    last_error text DEFAULT '' NOT NULL,
    run_after text NOT NULL,
    created_at text NOT NULL,
    updated_at text NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    key text PRIMARY KEY NOT NULL,
    value text NOT NULL
  )`,
];

export async function ensureSchema() {
  if (schemaInitialized) return;
  for (const sql of DDL_STATEMENTS) {
    await rawClient.execute(sql);
  }
  // Safe additive migrations for existing SQLite / Turso databases
  for (const alter of [
    `ALTER TABLE base_resumes ADD COLUMN use_count integer DEFAULT 0 NOT NULL`,
    `ALTER TABLE base_resumes ADD COLUMN last_used_at text DEFAULT '' NOT NULL`,
  ]) {
    try {
      await rawClient.execute(alter);
    } catch {
      // Column already exists
    }
  }
  schemaInitialized = true;
}

export async function ensureSeeded() {
  await ensureSchema();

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
