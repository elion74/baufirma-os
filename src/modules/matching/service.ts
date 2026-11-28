import { and, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { matchAnalysisSchema, type MatchAnalysis } from "@/shared/contracts";
import { generateStructuredJson } from "@/shared/ai/gemini";
import { getServerEnv } from "@/shared/config/env";
import { getDatabase } from "@/shared/db/client";
import { matches, tenders, type Company, type Tender } from "@/shared/db/schema";
import { rankTenderCandidates } from "./prefilter";

const MATCH_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    score: { type: "integer", minimum: 0, maximum: 100 },
    reason: { type: "string" },
    matchingServices: { type: "array", items: { type: "string" } },
    risks: { type: "array", items: { type: "string" } },
    recommendation: { type: "string" },
  },
  required: ["score", "reason", "matchingServices", "risks", "recommendation"],
} satisfies Record<string, unknown>;

async function loadCandidates(tenderIds?: string[]): Promise<Tender[]> {
  const openCondition = or(isNull(tenders.deadline), gt(tenders.deadline, new Date()));
  const condition = tenderIds?.length
    ? and(openCondition, inArray(tenders.id, tenderIds))
    : openCondition;

  return getDatabase()
    .select()
    .from(tenders)
    .where(condition)
    .orderBy(desc(tenders.publishedAt))
    .limit(100);
}

async function evaluateTender(company: Company, tender: Tender): Promise<MatchAnalysis> {
  const profile = company.aiProfile ?? {
    services: company.services,
    capacity: company.capacity,
  };

  const response = await generateStructuredJson({
    schema: MATCH_JSON_SCHEMA,
    prompt: `Bewerte die fachliche Eignung eines Bauunternehmens für eine öffentliche Ausschreibung.
Gewichtung: Leistungen 40 %, geografische Entfernung 25 %, technische Anforderungen 20 %, Kapazität 10 %, Frist 5 %.
Fehlende Angaben sind unbekannt und dürfen nicht erfunden oder automatisch mit null Punkten bewertet werden.
Gib nur belegbare Übereinstimmungen an. Nenne fehlende Informationen als Risiko.

Unternehmen:
${JSON.stringify({
  name: company.name,
  location: { city: company.city, countryCode: company.countryCode },
  services: company.services,
  capacity: company.capacity,
  profile,
})}

Ausschreibung:
${JSON.stringify({
  publicationNumber: tender.publicationNumber,
  title: tender.title,
  description: tender.description,
  cpvCodes: tender.cpvCodes,
  nutsCodes: tender.nutsCodes,
  deadline: tender.deadline?.toISOString() ?? null,
})}`,
  });

  return matchAnalysisSchema.parse(response);
}

export async function runMatching(options: {
  company: Company;
  tenderIds?: string[];
  limit: number;
}) {
  const candidates = rankTenderCandidates(
    options.company,
    await loadCandidates(options.tenderIds),
    options.limit,
  );
  const model = getServerEnv().GEMINI_MODEL;
  const stored = [];

  for (const tender of candidates) {
    const analysis = await evaluateTender(options.company, tender);
    const now = new Date();
    const [match] = await getDatabase()
      .insert(matches)
      .values({
        companyId: options.company.id,
        tenderId: tender.id,
        ...analysis,
        model,
        rawAnalysis: analysis,
      })
      .onConflictDoUpdate({
        target: [matches.companyId, matches.tenderId],
        set: {
          ...analysis,
          model,
          rawAnalysis: analysis,
          updatedAt: now,
        },
      })
      .returning();

    if (match) {
      stored.push(match);
    }
  }

  return stored;
}

export async function listMatches(companyId: string) {
  return getDatabase()
    .select()
    .from(matches)
    .where(eq(matches.companyId, companyId))
    .orderBy(desc(matches.score));
}
