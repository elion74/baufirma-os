import type { Company, Tender } from "@/shared/db/schema";

const STOP_WORDS = new Set([
  "aber",
  "auch",
  "eine",
  "einer",
  "eines",
  "fuer",
  "mit",
  "oder",
  "sowie",
  "und",
  "von",
  "zum",
  "zur",
]);

function tokens(value: string): Set<string> {
  return new Set(
    value
      .normalize("NFKD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .split(/[^\p{Letter}\p{Number}]+/u)
      .filter((token) => token.length >= 3 && !STOP_WORDS.has(token)),
  );
}

export function prefilterScore(company: Company, tender: Tender): number {
  const companyTokens = tokens(`${company.services.join(" ")} ${company.capacity ?? ""}`);
  const tenderTokens = tokens(`${tender.title} ${tender.description ?? ""}`);
  let overlap = 0;

  for (const token of companyTokens) {
    if (tenderTokens.has(token)) {
      overlap += 1;
    }
  }

  const constructionBonus = tender.cpvCodes.some((code) => code.startsWith("45")) ? 5 : 0;
  return overlap * 10 + constructionBonus;
}

export function rankTenderCandidates(
  company: Company,
  tenders: Tender[],
  limit: number,
): Tender[] {
  return [...tenders]
    .map((tender) => ({ tender, score: prefilterScore(company, tender) }))
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(({ tender }) => tender);
}
