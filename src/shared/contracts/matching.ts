import { z } from "zod";

export const matchAnalysisSchema = z.object({
  score: z.number().int().min(0).max(100),
  reason: z.string().min(1).max(2_000),
  matchingServices: z.array(z.string().min(1)).max(20),
  risks: z.array(z.string().min(1)).max(20),
  recommendation: z.string().min(1).max(2_000),
});

export const matchSchema = matchAnalysisSchema.extend({
  id: z.string().uuid(),
  tenderId: z.string().uuid(),
  companyId: z.string().uuid(),
  model: z.string(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
});

export const runMatchingInputSchema = z.object({
  tenderIds: z.array(z.string().uuid()).max(20).optional(),
  limit: z.number().int().min(1).max(20).default(10),
});

export const runMatchingResultSchema = z.object({
  evaluated: z.number().int().min(0).max(20),
  matches: z.array(matchSchema),
});

export type MatchAnalysis = z.infer<typeof matchAnalysisSchema>;
