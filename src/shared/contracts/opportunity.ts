import { z } from "zod";
import { tenderSchema } from "./tender";

export const opportunityStatusSchema = z.enum([
  "interesting",
  "reviewing",
  "contacted",
  "offer_created",
  "won",
  "lost",
]);

export const opportunitySchema = z.object({
  id: z.string().uuid(),
  companyId: z.string().uuid(),
  tenderId: z.string().uuid(),
  status: opportunityStatusSchema,
  notes: z.string().nullable(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
  tender: tenderSchema.optional(),
});

export const createOpportunityInputSchema = z.object({
  tenderId: z.string().uuid(),
  notes: z.string().trim().max(5_000).nullable().default(null),
});

export const updateOpportunityInputSchema = z.object({
  id: z.string().uuid(),
  status: opportunityStatusSchema.optional(),
  notes: z.string().trim().max(5_000).nullable().optional(),
});
