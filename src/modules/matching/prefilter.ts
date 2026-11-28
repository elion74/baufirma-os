/**
 * Günstige Vorauswahl ohne KI: Welche offenen Ausschreibungen bekommt Gemini überhaupt zur Bewertung?
 *
 * Kriterien (angelehnt an die Gewichtung im Prompt, aber nur grob):
 *  - Leistungen: gleiche Baukategorie (Leistungen des Unternehmens ↔ CPV/Titel der Ausschreibung) und
 *    Wortübereinstimmungen inkl. Wortstämmen (deutsche Komposita: „Straßenbau“ ↔ „Straßensanierung“)
 *  - Entfernung: Firmenstandort ↔ Mittelpunkt der NUTS-Region der Ausschreibung (falls beide bekannt)
 *  - Bauleistung (CPV 45…) leicht bevorzugt; Fristen in weniger als 3 Tagen leicht abgewertet
 * Unbekannte Angaben ergeben weder Bonus noch Abzug.
 */
import { categoriesOfServices } from "@/shared/categories";
import { distanceKm, pointOfTenderNuts, type GeoPoint } from "@/shared/geo";
import type { Company, Tender } from "@/shared/db/schema";
import { categoryOfTender } from "@/shared/tender-categories";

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
  "der",
  "die",
  "das",
  "den",
  "des",
  "dem",
  "bau",
  "arbeiten",
  "leistungen",
  "massnahme",
  "los",
]);

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "");
}

function tokens(value: string): Set<string> {
  return new Set(
    normalize(value)
      .split(/[^\p{Letter}\p{Number}]+/u)
      .filter((token) => token.length >= 3 && !STOP_WORDS.has(token)),
  );
}

/** Wortstamm für Komposita: die ersten 6 Zeichen langer Wörter */
function stem(token: string): string {
  return token.length >= 8 ? token.slice(0, 6) : token;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** Leistungen des Unternehmens inkl. KI-Profil (Leistungen + Spezialisierungen) */
export function companyServiceTerms(company: Pick<Company, "services" | "aiProfile">): string[] {
  const profile = company.aiProfile ?? {};
  return [...(company.services ?? []), ...stringList(profile.services), ...stringList(profile.specializations)];
}

export function companyPoint(company: Pick<Company, "latitude" | "longitude">): GeoPoint | null {
  return company.latitude != null && company.longitude != null ? { lat: company.latitude, lng: company.longitude } : null;
}

export function prefilterScore(company: Company, tender: Tender, now = new Date()): number {
  const terms = companyServiceTerms(company);
  const companyTokens = tokens(`${terms.join(" ")} ${company.capacity ?? ""}`);
  const tenderTokens = tokens(`${tender.title} ${tender.description ?? ""}`);
  const tenderStems = new Set([...tenderTokens].map(stem));

  let overlap = 0;
  for (const token of companyTokens) {
    if (tenderTokens.has(token)) overlap += 1;
    else if (token.length >= 8 && tenderStems.has(stem(token))) overlap += 0.5;
  }
  const serviceScore = Math.min(overlap * 10, 40);

  const companyCategories = categoriesOfServices(terms);
  const tenderCategory = categoryOfTender({ cpvCodes: tender.cpvCodes ?? [], title: tender.title });
  const categoryScore = tenderCategory && companyCategories.includes(tenderCategory) ? 40 : 0;

  const origin = companyPoint(company);
  const target = pointOfTenderNuts(tender.nutsCodes ?? []);
  let distanceScore = 0;
  if (origin && target) {
    const km = distanceKm(origin, target);
    distanceScore = km <= 50 ? 20 : km <= 150 ? 12 : km <= 300 ? 5 : 0;
  }

  const constructionBonus = (tender.cpvCodes ?? []).some((code) => code.startsWith("45")) ? 5 : 0;
  const daysLeft = tender.deadline ? (tender.deadline.getTime() - now.getTime()) / 86_400_000 : null;
  const deadlinePenalty = daysLeft !== null && daysLeft < 3 ? -10 : 0;

  return serviceScore + categoryScore + distanceScore + constructionBonus + deadlinePenalty;
}

export function rankTenderCandidates(company: Company, tenders: Tender[], limit: number, now = new Date()): Tender[] {
  return [...tenders]
    .map((tender) => ({ tender, score: prefilterScore(company, tender, now) }))
    .sort(
      (left, right) =>
        right.score - left.score ||
        (right.tender.publishedAt?.getTime() ?? 0) - (left.tender.publishedAt?.getTime() ?? 0),
    )
    .slice(0, limit)
    .map(({ tender }) => tender);
}
