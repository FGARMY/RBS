import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const profiles = sqliteTable("profiles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  fullName: text("full_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  location: text("location").notNull().default(""),
  linkedinUrl: text("linkedin_url").notNull().default(""),
  githubUrl: text("github_url").notNull().default(""),
  portfolioUrl: text("portfolio_url").notNull().default(""),
  headline: text("headline").notNull().default(""),
  summary: text("summary").notNull().default(""),
  updatedAt: text("updated_at").notNull().default(""),
});

export const experiences = sqliteTable("experiences", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  profileId: integer("profile_id").notNull().default(1),
  company: text("company").notNull(),
  title: text("title").notNull(),
  location: text("location").notNull().default(""),
  startDate: text("start_date").notNull().default(""),
  endDate: text("end_date").notNull().default(""),
  isCurrent: integer("is_current", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const bullets = sqliteTable("bullets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  experienceId: integer("experience_id")
    .notNull()
    .references(() => experiences.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  tagsJson: text("tags_json").notNull().default("[]"),
  metrics: text("metrics").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  profileId: integer("profile_id").notNull().default(1),
  name: text("name").notNull(),
  role: text("role").notNull().default(""),
  techStackJson: text("tech_stack_json").notNull().default("[]"),
  liveUrl: text("live_url").notNull().default(""),
  githubUrl: text("github_url").notNull().default(""),
  description: text("description").notNull().default(""),
  bulletsJson: text("bullets_json").notNull().default("[]"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const skills = sqliteTable("skills", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  profileId: integer("profile_id").notNull().default(1),
  name: text("name").notNull(),
  category: text("category").notNull().default("Tools"),
  level: text("level").notNull().default("Proficient"),
  years: integer("years").notNull().default(1),
});

export const educations = sqliteTable("educations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  profileId: integer("profile_id").notNull().default(1),
  institution: text("institution").notNull(),
  degree: text("degree").notNull(),
  field: text("field").notNull().default(""),
  startDate: text("start_date").notNull().default(""),
  endDate: text("end_date").notNull().default(""),
  gpa: text("gpa").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const certifications = sqliteTable("certifications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  profileId: integer("profile_id").notNull().default(1),
  name: text("name").notNull(),
  issuer: text("issuer").notNull().default(""),
  issueDate: text("issue_date").notNull().default(""),
  expiryDate: text("expiry_date").notNull().default(""),
  credentialUrl: text("credential_url").notNull().default(""),
});

export const answerBank = sqliteTable("answer_bank", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  profileId: integer("profile_id").notNull().default(1),
  key: text("key").notNull(),
  questionPattern: text("question_pattern").notNull(),
  answer: text("answer").notNull(),
  category: text("category").notNull().default("general"),
  updatedAt: text("updated_at").notNull().default(""),
});

export const baseResumes = sqliteTable("base_resumes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  profileId: integer("profile_id").notNull().default(1),
  name: text("name").notNull(),
  roleTag: text("role_tag").notNull(),
  templateId: text("template_id").notNull().default("jakes"),
  headline: text("headline").notNull().default(""),
  summary: text("summary").notNull().default(""),
  selectedBulletIdsJson: text("selected_bullet_ids_json").notNull().default("[]"),
  selectedProjectIdsJson: text("selected_project_ids_json").notNull().default("[]"),
  skillOrderJson: text("skill_order_json").notNull().default("[]"),
  version: integer("version").notNull().default(1),
  useCount: integer("use_count").notNull().default(0),
  lastUsedAt: text("last_used_at").notNull().default(""),
  updatedAt: text("updated_at").notNull().default(""),
});

export const baseResumeVersions = sqliteTable("base_resume_versions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  baseResumeId: integer("base_resume_id")
    .notNull()
    .references(() => baseResumes.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  snapshotJson: text("snapshot_json").notNull(),
  note: text("note").notNull().default(""),
  createdAt: text("created_at").notNull(),
});

export const jobs = sqliteTable("jobs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  externalId: text("external_id").notNull().default(""),
  source: text("source").notNull().default("manual"),
  company: text("company").notNull(),
  title: text("title").notNull(),
  location: text("location").notNull().default(""),
  remoteType: text("remote_type").notNull().default("unknown"),
  salaryText: text("salary_text").notNull().default(""),
  url: text("url").notNull().default(""),
  applyUrl: text("apply_url").notNull().default(""),
  atsType: text("ats_type").notNull().default("unknown"),
  description: text("description").notNull(),
  parsedJdJson: text("parsed_jd_json").notNull().default("{}"),
  matchScore: integer("match_score").notNull().default(0),
  matchReason: text("match_reason").notNull().default(""),
  status: text("status").notNull().default("found"),
  discoveredAt: text("discovered_at").notNull(),
});

export const tailoredResumes = sqliteTable("tailored_resumes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  jobId: integer("job_id").references(() => jobs.id, { onDelete: "set null" }),
  baseResumeId: integer("base_resume_id").references(() => baseResumes.id, {
    onDelete: "set null",
  }),
  templateId: text("template_id").notNull().default("jakes"),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  tailoredDataJson: text("tailored_data_json").notNull(),
  coverLetter: text("cover_letter").notNull().default(""),
  atsScore: integer("ats_score").notNull().default(0),
  matchedKeywordsJson: text("matched_keywords_json").notNull().default("[]"),
  missingKeywordsJson: text("missing_keywords_json").notNull().default("[]"),
  factCheckWarningsJson: text("fact_check_warnings_json").notNull().default("[]"),
  pdfPath: text("pdf_path").notNull().default(""),
  docxPath: text("docx_path").notNull().default(""),
  createdAt: text("created_at").notNull(),
});

export const applications = sqliteTable("applications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  jobId: integer("job_id")
    .notNull()
    .references(() => jobs.id, { onDelete: "cascade" }),
  tailoredResumeId: integer("tailored_resume_id").references(() => tailoredResumes.id, {
    onDelete: "set null",
  }),
  status: text("status").notNull().default("ready"),
  mode: text("mode").notNull().default("review"),
  atsType: text("ats_type").notNull().default("unknown"),
  answersUsedJson: text("answers_used_json").notNull().default("{}"),
  screenshotPath: text("screenshot_path").notNull().default(""),
  errorMessage: text("error_message").notNull().default(""),
  appliedAt: text("applied_at").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const savedSearches = sqliteTable("saved_searches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  query: text("query").notNull(),
  location: text("location").notNull().default(""),
  remoteOnly: integer("remote_only", { mode: "boolean" }).notNull().default(false),
  roleTag: text("role_tag").notNull().default("fullstack"),
  sourcesJson: text("sources_json").notNull().default('["remotive","remoteok","arbeitnow"]'),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  lastRunAt: text("last_run_at").notNull().default(""),
});

export const targetCompanies = sqliteTable("target_companies", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  atsType: text("ats_type").notNull(), // greenhouse | lever | ashby | workable
  boardToken: text("board_token").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
});

export const taskQueue = sqliteTable("task_queue", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type").notNull(), // fetch_jobs | auto_apply
  payloadJson: text("payload_json").notNull().default("{}"),
  status: text("status").notNull().default("pending"), // pending | running | done | failed
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error").notNull().default(""),
  runAfter: text("run_after").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
