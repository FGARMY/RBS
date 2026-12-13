import { chromium, type Page } from "playwright";
import fs from "node:fs";
import path from "node:path";
import type { ResumeData } from "../types";
import { answerScreeningQuestion } from "../ai/gemini";

export interface ApplyResult {
  status: "applied" | "ready" | "needs_you" | "failed";
  screenshotPath: string;
  answersUsed: Record<string, { answer: string; confidence: string; source: string }>;
  errorMessage: string;
}

async function hasBotChallengeOrLogin(page: Page): Promise<string | null> {
  const captchaCount = await page
    .locator(
      'iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="turnstile"], [data-sitekey], .g-recaptcha, .h-captcha'
    )
    .count();
  if (captchaCount > 0) {
    return "CAPTCHA / anti-bot verification detected — moved to Needs You queue.";
  }
  const passwordInputs = await page.locator('input[type="password"]').count();
  if (passwordInputs > 0) {
    return "Login wall detected — moved to Needs You queue.";
  }
  return null;
}

async function fillFirstMatching(
  page: Page,
  selectors: string[],
  value: string
): Promise<boolean> {
  if (!value) return false;
  for (const sel of selectors) {
    const loc = page.locator(sel).first();
    if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
      await loc.fill(value).catch(() => {});
      return true;
    }
  }
  return false;
}

export async function applyToJobWithPlaywright(opts: {
  applyUrl: string;
  atsType: string;
  profile: ResumeData;
  answerBank: { key: string; questionPattern: string; answer: string }[];
  resumePdfPath: string;
  coverLetter: string;
  dryRun: boolean;
  jobId: number;
}): Promise<ApplyResult> {
  const answersUsed: Record<
    string,
    { answer: string; confidence: string; source: string }
  > = {};

  const shotsDir = path.resolve(process.cwd(), "data", "screenshots");
  if (!fs.existsSync(shotsDir)) fs.mkdirSync(shotsDir, { recursive: true });
  const shotName = `job_${opts.jobId}_${Date.now()}.png`;
  const shotFullPath = path.join(shotsDir, shotName);

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(opts.applyUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(1500);

    // For Lever hosted job pages, click "Apply for this job" if present
    if (opts.atsType === "lever") {
      const applyBtn = page.locator('a:has-text("Apply for this job")').first();
      if ((await applyBtn.count()) > 0) {
        await applyBtn.click().catch(() => {});
        await page.waitForTimeout(1200);
      }
    }

    const challenge = await hasBotChallengeOrLogin(page);
    if (challenge) {
      await page.screenshot({ path: shotFullPath, fullPage: true }).catch(() => {});
      return {
        status: "needs_you",
        screenshotPath: `/api/screenshots/${shotName}`,
        answersUsed,
        errorMessage: challenge,
      };
    }

    const nameParts = (opts.profile.fullName || "").trim().split(/\s+/);
    const firstName = nameParts[0] || "";
    const lastName = nameParts.slice(1).join(" ") || "";

    // Standard fields across Greenhouse / Lever / Ashby / Workable
    await fillFirstMatching(
      page,
      ['input[name="first_name"]', 'input[id*="first_name"]', 'input[placeholder*="First"]'],
      firstName
    );
    await fillFirstMatching(
      page,
      ['input[name="last_name"]', 'input[id*="last_name"]', 'input[placeholder*="Last"]'],
      lastName
    );
    await fillFirstMatching(
      page,
      ['input[name="name"]', 'input[placeholder*="Full name"]', 'input[aria-label*="Full name"]'],
      opts.profile.fullName
    );
    await fillFirstMatching(
      page,
      ['input[type="email"]', 'input[name*="email"]', 'input[id*="email"]'],
      opts.profile.email
    );
    await fillFirstMatching(
      page,
      ['input[type="tel"]', 'input[name*="phone"]', 'input[id*="phone"]'],
      opts.profile.phone
    );
    await fillFirstMatching(
      page,
      ['input[name*="linkedin"]', 'input[placeholder*="LinkedIn"]', 'input[aria-label*="LinkedIn"]'],
      opts.profile.linkedinUrl
    );
    await fillFirstMatching(
      page,
      ['input[name*="github"]', 'input[placeholder*="GitHub"]', 'input[aria-label*="GitHub"]'],
      opts.profile.githubUrl
    );
    await fillFirstMatching(
      page,
      ['input[name*="portfolio"]', 'input[name*="website"]', 'input[placeholder*="Website"]'],
      opts.profile.portfolioUrl
    );

    // Upload resume PDF
    if (opts.resumePdfPath && fs.existsSync(opts.resumePdfPath)) {
      const fileInput = page.locator('input[type="file"]').first();
      if ((await fileInput.count()) > 0) {
        await fileInput.setInputFiles(opts.resumePdfPath).catch(() => {});
      }
    }

    // Answer custom visible textareas or unlabeled custom inputs
    const labels = await page.locator("label").all();
    let hasLowConfidence = false;

    for (const label of labels.slice(0, 20)) {
      const labelText = (await label.innerText().catch(() => "")).trim();
      if (!labelText || labelText.length < 4) continue;
      if (/first name|last name|email|phone|resume|cv|linkedin|github/i.test(labelText)) {
        continue;
      }

      const forId = await label.getAttribute("for");
      if (!forId) continue;
      const input = page.locator(`#${CSS.escape(forId)}`).first();
      if ((await input.count()) === 0) continue;

      const tag = await input.evaluate((el) => el.tagName.toLowerCase()).catch(() => "");
      if (tag !== "input" && tag !== "textarea") continue;
      const type = (await input.getAttribute("type")) || "text";
      if (["hidden", "file", "checkbox", "radio", "submit"].includes(type)) continue;

      const currentVal = await input.inputValue().catch(() => "");
      if (currentVal.trim()) continue;

      try {
        const res = await answerScreeningQuestion(
          labelText,
          opts.profile,
          opts.answerBank
        );
        answersUsed[labelText] = res;
        if (res.confidence === "low") {
          hasLowConfidence = true;
        } else if (res.answer) {
          await input.fill(res.answer).catch(() => {});
        }
      } catch {
        hasLowConfidence = true;
      }
    }

    await page.screenshot({ path: shotFullPath, fullPage: true }).catch(() => {});

    if (hasLowConfidence) {
      return {
        status: "needs_you",
        screenshotPath: `/api/screenshots/${shotName}`,
        answersUsed,
        errorMessage: "One or more custom questions had low confidence — review needed.",
      };
    }

    if (opts.dryRun) {
      return {
        status: "ready",
        screenshotPath: `/api/screenshots/${shotName}`,
        answersUsed,
        errorMessage: "Dry-run completed (form filled & screenshot saved, not submitted).",
      };
    }

    const submitBtn = page
      .locator('button[type="submit"], input[type="submit"], button:has-text("Submit Application")')
      .first();
    if ((await submitBtn.count()) > 0) {
      await submitBtn.click();
      await page.waitForTimeout(2500);
      await page.screenshot({ path: shotFullPath, fullPage: true }).catch(() => {});
      return {
        status: "applied",
        screenshotPath: `/api/screenshots/${shotName}`,
        answersUsed,
        errorMessage: "",
      };
    }

    return {
      status: "needs_you",
      screenshotPath: `/api/screenshots/${shotName}`,
      answersUsed,
      errorMessage: "Could not locate submit button automatically.",
    };
  } catch (err) {
    return {
      status: "failed",
      screenshotPath: "",
      answersUsed,
      errorMessage: err instanceof Error ? err.message : "Playwright apply error",
    };
  } finally {
    await browser.close();
  }
}
