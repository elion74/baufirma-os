import { and, count, desc, eq, gt, gte, inArray, isNull, or } from "drizzle-orm";
import { MATCH_THRESHOLD, matchAnalysisSchema, type MatchAnalysis } from "@/shared/contracts";
import { generateStructuredJson } from "@/shared/ai/gemini";
import type { QueuePriority } from "@/shared/ai/queue";
import { getServerEnv } from "@/shared/config/env";
import { getDatabase } from "@/shared/db/client";
import { matches, tenders, type Company, type Tender } from "@/shared/db/schema";
import { distanceKm, nutsName, pointOfTenderNuts, primaryNuts } from "@/shared/geo";
import { companyPoint, rankTenderCandidates } from "./prefilter";

/**
 * KI-Matching: Vorauswahl (prefilter.ts) → Bewertung durch Gemini in kleinen Paketen → Speichern.
 *
 * Je Gemini-Aufruf werden bis zu BATCH_SIZE Ausschreibungen einzeln bewertet (ein Ergebnis je Ausschreibung).
 * Das spart bei 100 Teilnehmern ein Vielfaches an Aufrufen, Wartezeit und Kontingent gegenüber einem Aufruf
 * je Ausschreibung. Schlägt ein Paket fehl, bleiben die übrigen Ergebnisse erhalten.
 */
const BATCH_SIZE = 5;
const CANDIDATE_POOL = 200;
const DESCRIPTION_MAX = 1_200;

const ANALYSIS_PROPERTIES = {
  score: { type: "integer", minimum: 0, maximum: 100 },
  reason: { type: "string" },
  matchingServices: { type: "array", items: { type: "string" } },
  risks: { type: "array", items: { type: "string" } },
  recommendation: { type: "string" },
} as const;

const BATCH_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    evaluations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: { ref: { type: "string" }, ...ANALYSIS_PROPERTIES },
        required: ["ref", "score", "reason", "matchingServices", "risks", "recommendation"],
      },
    },
  },
  required: ["evaluations"],
} satisfies Record<string, unknown>;

export async function loadCandidates(tenderIds?: string[]): Promise<Tender[]> {
  const openCondition = or(isNull(tenders.deadline), gt(tenders.deadline, new Date()));
  const condition = tenderIds?.length ? and(openCondition, inArray(tenders.id, tenderIds)) : openCondition;

  return getDatabase()
    .select()
    .from(tenders)
    .where(condition)
    .orderBy(desc(tenders.publishedAt))
    .limit(CANDIDATE_POOL);
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function cleanList(value: unknown, maxItems = 20): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => truncate(item.trim(), 300))
    .filter(Boolean)
    .slice(0, maxItems);
}

/** Robuste Übernahme einer KI-Bewertung: zu lange Texte/Listen werden gekürzt statt den ganzen Lauf abzubrechen. */
export function sanitizeAnalysis(raw: unknown): MatchAnalysis | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const score = typeof value.score === "number" && Number.isFinite(value.score) ? Math.round(value.score) : null;
  const reason = typeof value.reason === "string" ? truncate(value.reason.trim(), 2_000) : "";
  const recommendation = typeof value.recommendation === "string" ? truncate(value.recommendation.trim(), 2_000) : "";
  if (score === null || !reason || !recommendation) return null;
  const parsed = matchAnalysisSchema.safeParse({
    score: Math.min(100, Math.max(0, score)),
    reason,
    matchingServices: cleanList(value.matchingServices),
    risks: cleanList(value.risks),
    recommendation,
  });
  return parsed.success ? parsed.data : null;
}

function companyForPrompt(company: Company) {
  const profile = company.aiProfile as Record<string, unknown> | null;
  return {
    standort: {
      plz: company.postalCode,
      ort: company.city,
      land: company.countryCode,
      koordinatenBekannt: companyPoint(company) !== null,
    },
    leistungen: company.services,
    kapazitaet: company.capacity ?? "unbekannt",
    kiProfil: profile
      ? {
          zusammenfassung: profile.summary,
          leistungen: profile.services,
          spezialisierungen: profile.specializations,
          regionen: profile.regions,
          kapazitaet: profile.capacityNotes,
          unbekannt: profile.unknowns,
        }
      : null,
  };
}

function tenderForPrompt(company: Company, tender: Tender, now: Date) {
  const origin = companyPoint(company);
  const target = pointOfTenderNuts(tender.nutsCodes);
  const nuts = primaryNuts(tender.nutsCodes);
  return {
    ref: tender.publicationNumber,
    titel: tender.title,
    beschreibung: tender.description ? truncate(tender.description, DESCRIPTION_MAX) : null,
    cpv: tender.cpvCodes,
    ausfuehrungsort: {
      nuts: tender.nutsCodes,
      region: nutsName(nuts),
      entfernungKmCa: origin && target ? Math.round(distanceKm(origin, target)) : null,
    },
    angebotsfrist: tender.deadline?.toISOString() ?? null,
    tageBisFrist: tender.deadline ? Math.floor((tender.deadline.getTime() - now.getTime()) / 86_400_000) : null,
  };
}

export function buildMatchingPrompt(company: Company, batch: Tender[], now = new Date()): string {
  return `Bewerte die fachliche Eignung eines Bauunternehmens für jede der folgenden öffentlichen Ausschreibungen einzeln und unabhängig voneinander.
Heute ist ${now.toISOString().slice(0, 10)}.

Score 0–100 mit dieser Gewichtung:
- Leistungen 40 %: Passen die Leistungen und Spezialisierungen des Unternehmens zum Auftragsgegenstand (Titel, Beschreibung, CPV)?
- Geografische Entfernung 25 %: "entfernungKmCa" ist eine Näherung (Firmenstandort ↔ Mittelpunkt der NUTS-Region). Bis ca. 50 km sehr gut, über 300 km schlecht.
- Technische Anforderungen 20 %: erkennbare technische Anforderungen gegenüber den belegten Fähigkeiten.
- Kapazität 10 %: Umfang des Auftrags gegenüber der angegebenen Kapazität.
- Frist 5 %: genug Zeit bis zur Angebotsfrist ("tageBisFrist")?
Ab 60 gilt eine Ausschreibung als passend, ab 80 als sehr passend.
Fehlende Angaben sind unbekannt: nicht erfinden und nicht automatisch mit null Punkten bewerten, sondern als Risiko nennen.
Gib unter "matchingServices" nur belegbare Übereinstimmungen aus den Leistungen des Unternehmens an.
Antworte auf Deutsch, knapp und sachlich. Gib für jede Ausschreibung genau ein Ergebnis mit ihrer "ref" zurück.

Unternehmen:
${JSON.stringify(companyForPrompt(company))}

Ausschreibungen:
${JSON.stringify(batch.map((tender) => tenderForPrompt(company, tender, now)))}`;
}

async function evaluateBatch(company: Company, batch: Tender[], priority: QueuePriority) {
  const response = (await generateStructuredJson({
    schema: BATCH_JSON_SCHEMA,
    prompt: buildMatchingPrompt(company, batch),
    priority,
  })) as { evaluations?: unknown };

  const byRef = new Map(batch.map((tender) => [tender.publicationNumber, tender]));
  const results = new Map<string, { tender: Tender; analysis: MatchAnalysis }>();
  for (const item of Array.isArray(response?.evaluations) ? response.evaluations : []) {
    const ref = (item as { ref?: unknown })?.ref;
    const tender = typeof ref === "string" ? byRef.get(ref) : undefined;
    const analysis = sanitizeAnalysis(item);
    if (tender && analysis && !results.has(tender.id)) results.set(tender.id, { tender, analysis });
  }
  return [...results.values()];
}

export type MatchingRun = {
  stored: (typeof matches.$inferSelect)[];
  evaluated: number;
  candidates: number;
};

export async function runMatching(options: {
  company: Company;
  tenderIds?: string[];
  limit: number;
  priority?: QueuePriority;
}): Promise<MatchingRun> {
  const candidates = rankTenderCandidates(options.company, await loadCandidates(options.tenderIds), options.limit);
  const model = getServerEnv().GEMINI_MODEL;
  const batches: Tender[][] = [];
  for (let index = 0; index < candidates.length; index += BATCH_SIZE) {
    batches.push(candidates.slice(index, index + BATCH_SIZE));
  }

  const settled = await Promise.allSettled(
    batches.map((batch) => evaluateBatch(options.company, batch, options.priority ?? "low")),
  );
  const failures = settled.filter((result): result is PromiseRejectedResult => result.status === "rejected");
  if (batches.length > 0 && failures.length === batches.length) {
    throw failures[0]!.reason;
  }

  const stored: MatchingRun["stored"] = [];
  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    for (const { tender, analysis } of result.value) {
      const now = new Date();
      const [match] = await getDatabase()
        .insert(matches)
        .values({ companyId: options.company.id, tenderId: tender.id, ...analysis, model, rawAnalysis: analysis })
        .onConflictDoUpdate({
          target: [matches.companyId, matches.tenderId],
          set: { ...analysis, model, rawAnalysis: analysis, updatedAt: now },
        })
        .returning();
      if (match) stored.push(match);
    }
  }

  return { stored, evaluated: stored.length, candidates: candidates.length };
}

export async function listMatches(companyId: string) {
  return getDatabase().select().from(matches).where(eq(matches.companyId, companyId)).orderBy(desc(matches.score));
}

/** Treffer mit Score >= MATCH_THRESHOLD (über alle Läufe des Unternehmens) */
export async function countStrongMatches(companyId: string): Promise<number> {
  const [row] = await getDatabase()
    .select({ value: count() })
    .from(matches)
    .where(and(eq(matches.companyId, companyId), gte(matches.score, MATCH_THRESHOLD)));
  return row?.value ?? 0;
}
