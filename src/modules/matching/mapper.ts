import type { z } from "zod";
import type { matchSchema } from "@/shared/contracts";
import type { matches } from "@/shared/db/schema";

type MatchRecord = typeof matches.$inferSelect;
type MatchContract = z.infer<typeof matchSchema>;

export function toMatchContract(match: MatchRecord): MatchContract {
  return {
    id: match.id,
    tenderId: match.tenderId,
    companyId: match.companyId,
    score: match.score,
    reason: match.reason,
    matchingServices: match.matchingServices,
    risks: match.risks,
    recommendation: match.recommendation,
    model: match.model,
    createdAt: match.createdAt.toISOString(),
    updatedAt: match.updatedAt.toISOString(),
  };
}
