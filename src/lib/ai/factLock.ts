import type { ParsedJD } from "../types";

export interface FactCheckWarning {
  bulletId: number;
  issue: string;
  rewritten: string;
  source: string;
}

function extractNumbers(text: string): string[] {
  const matches = text.match(/\b\d+(?:\.\d+)?%?\b/g);
  return matches ? Array.from(new Set(matches)) : [];
}

/**
 * Validates that rewritten bullets do not invent new metrics or unknown technologies
 * that are absent from the source bullet and the user's known skills.
 */
export function validateFactLock(
  rewrittenBullets: { sourceBulletId: number; rewritten: string }[],
  sourceBullets: { id: number; content: string }[],
  knownSkills: string[]
): { valid: boolean; warnings: FactCheckWarning[] } {
  const sourceMap = new Map(sourceBullets.map((b) => [b.id, b.content]));
  const normalizedSkills = new Set(knownSkills.map((s) => s.toLowerCase().trim()));
  const warnings: FactCheckWarning[] = [];

  for (const item of rewrittenBullets) {
    const sourceText = sourceMap.get(item.sourceBulletId);
    if (!sourceText) {
      warnings.push({
        bulletId: item.sourceBulletId,
        issue: "Missing source bullet reference (possible fabricated bullet)",
        rewritten: item.rewritten,
        source: "",
      });
      continue;
    }

    const sourceNums = new Set(extractNumbers(sourceText));
    const rewrittenNums = extractNumbers(item.rewritten);
    const inventedNums = rewrittenNums.filter((n) => !sourceNums.has(n));

    if (inventedNums.length > 0) {
      warnings.push({
        bulletId: item.sourceBulletId,
        issue: `New numeric claims not found in source bullet: ${inventedNums.join(", ")}`,
        rewritten: item.rewritten,
        source: sourceText,
      });
    }

    // Check for multi-char uppercase acronyms (e.g., AWS, EKS, GCP) introduced without being in source or knownSkills
    const sourceLower = sourceText.toLowerCase();
    const acronyms = item.rewritten.match(/\b[A-Z]{2,}[A-Z0-9]*\b/g) || [];
    const commonNonTechAcronyms = new Set(["API", "CI", "CD", "UI", "UX", "SLA", "SLO", "KPI", "ROI", "PDF", "USA", "UK", "IT"]);
    const inventedTech = acronyms.filter((acr) => {
      if (commonNonTechAcronyms.has(acr)) return false;
      const lower = acr.toLowerCase();
      return !sourceLower.includes(lower) && !normalizedSkills.has(lower);
    });

    if (inventedTech.length > 0) {
      warnings.push({
        bulletId: item.sourceBulletId,
        issue: `Unverified acronyms not in source bullet or profile skills: ${Array.from(new Set(inventedTech)).join(", ")}`,
        rewritten: item.rewritten,
        source: sourceText,
      });
    }
  }

  return {
    valid: warnings.length === 0,
    warnings,
  };
}

/**
 * Computes an ATS keyword match score (0-100) comparing resume text against parsed JD terms.
 */
export function computeAtsScore(
  resumeText: string,
  parsedJd: ParsedJD
): {
  atsScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
} {
  const lowerResume = resumeText.toLowerCase();
  const mustHave = parsedJd.mustHaveSkills || [];
  const otherTerms = Array.from(
    new Set([...(parsedJd.niceToHaveSkills || []), ...(parsedJd.keywords || [])])
  ).filter((k) => !mustHave.some((m) => m.toLowerCase() === k.toLowerCase()));

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  let earned = 0;
  let total = 0;

  for (const kw of mustHave) {
    total += 2;
    if (lowerResume.includes(kw.toLowerCase())) {
      earned += 2;
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  for (const kw of otherTerms) {
    total += 1;
    if (lowerResume.includes(kw.toLowerCase())) {
      earned += 1;
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const atsScore = total === 0 ? 100 : Math.round((earned / total) * 100);
  return { atsScore, matchedKeywords, missingKeywords };
}
