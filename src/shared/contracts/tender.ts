import { z } from "zod";

export const tenderSchema = z.object({
  id: z.string().uuid(),
  publicationNumber: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  buyerName: z.string().nullable(),
  cpvCodes: z.array(z.string()),
  nutsCodes: z.array(z.string()),
  countryCode: z.string().length(2),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  deadline: z.string().datetime({ offset: true }).nullable(),
  publishedAt: z.string().datetime({ offset: true }).nullable(),
  sourceUrl: z.string().url(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
});

export const tenderListInputSchema = z.object({
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
  onlyOpen: z.boolean().default(true),
});

export const tedImportInputSchema = z.object({
  limit: z.number().int().min(1).max(100).optional(),
});

export const tedImportResultSchema = z.object({
  runId: z.string().uuid(),
  fetchedCount: z.number().int().min(0),
  insertedCount: z.number().int().min(0),
  updatedCount: z.number().int().min(0),
});

export type TenderContract = z.infer<typeof tenderSchema>;
