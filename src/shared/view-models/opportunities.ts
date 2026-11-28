import { z } from "zod";
import { GeoPoint, Id, IsoDateTime } from "./common";

export const CpvCode = z.object({ code: z.string(), label: z.string().nullable() });
export type CpvCode = z.infer<typeof CpvCode>;

export const Tender = z.object({
  id: Id,
  source: z.literal("TED"),
  /** TED-Publikationsnummer, z. B. "712345-2026" */
  externalId: z.string().nullable(),
  sourceUrl: z.string().url().nullable(),
  title: z.string(),
  description: z.string().nullable(),
  buyer: z.string().nullable(),
  cpvCodes: z.array(CpvCode),
  locationLabel: z.string().nullable(),
  point: GeoPoint.nullable(),
  publicationDate: IsoDateTime.nullable(),
  deadline: IsoDateTime.nullable(),
  /** Nur aus TED, niemals aus dem LLM */
  estimatedValue: z.object({ amount: z.number(), currency: z.string() }).nullable(),
});
export type Tender = z.infer<typeof Tender>;

export const ScoreBreakdown = z.object({
  services: z.number().min(0).max(100).nullable(),
  distance: z.number().min(0).max(100).nullable(),
  technical: z.number().min(0).max(100).nullable(),
  capacity: z.number().min(0).max(100).nullable(),
  deadline: z.number().min(0).max(100).nullable(),
});
export type ScoreBreakdown = z.infer<typeof ScoreBreakdown>;

export const Recommendation = z.enum(["pursue", "review", "skip"]);
export type Recommendation = z.infer<typeof Recommendation>;

export const MatchStatus = z.enum(["rule_filtered", "scored", "failed"]);
export type MatchStatus = z.infer<typeof MatchStatus>;

export const Match = z.object({
  id: Id,
  tenderId: Id,
  tender: Tender,
  score: z.number().min(0).max(100).nullable(),
  scoreBreakdown: ScoreBreakdown.nullable(),
  reasoning: z.string().nullable(),
  risks: z.array(z.string()),
  recommendation: Recommendation.nullable(),
  /** Freitext-Empfehlung des Backends (LLM). Optional, `null` = unbekannt. */
  recommendationText: z.string().nullable().optional(),
  /** Vom Backend erkannte passende Leistungen. Optional. */
  matchingServices: z.array(z.string()).optional(),
  distanceKm: z.number().nonnegative().nullable(),
  status: MatchStatus,
  /** Id der Akquise-Opportunity, falls bereits übernommen */
  opportunityId: Id.nullable(),
});
export type Match = z.infer<typeof Match>;

export const MatchSort = z.enum(["score", "deadline", "distance"]);
export type MatchSort = z.infer<typeof MatchSort>;

export const MatchFilters = z.object({
  minScore: z.number().min(0).max(100).optional(),
  maxDistanceKm: z.number().positive().optional(),
  deadlineFrom: IsoDateTime.optional(),
  cpv: z.array(z.string()).optional(),
  recommendation: z.array(Recommendation).optional(),
  query: z.string().max(120).optional(),
  sort: MatchSort.optional(),
});
export type MatchFilters = z.infer<typeof MatchFilters>;

export const ImportRun = z.object({
  id: Id,
  status: z.enum(["running", "succeeded", "failed"]),
  startedAt: IsoDateTime,
  finishedAt: IsoDateTime.nullable(),
  fetched: z.number().int(),
  inserted: z.number().int(),
  duplicates: z.number().int(),
  error: z.string().nullable(),
});
export type ImportRun = z.infer<typeof ImportRun>;

export const MatchingState = z.object({
  status: z.enum(["idle", "running", "done", "failed"]),
  candidates: z.number().int().nullable(),
  scored: z.number().int().nullable(),
  updatedAt: IsoDateTime.nullable(),
});
export type MatchingState = z.infer<typeof MatchingState>;

export const MatchList = z.object({
  items: z.array(Match),
  total: z.number().int(),
  lastImport: ImportRun.nullable(),
  matching: MatchingState,
});
export type MatchList = z.infer<typeof MatchList>;

export const CoverLetter = z.object({
  id: Id,
  matchId: Id,
  body: z.string(),
  generatedAt: IsoDateTime,
  updatedAt: IsoDateTime,
  isEdited: z.boolean(),
});
export type CoverLetter = z.infer<typeof CoverLetter>;
