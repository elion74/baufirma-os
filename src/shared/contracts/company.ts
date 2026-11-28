import { z } from "zod";

export const companyInputSchema = z.object({
  name: z.string().trim().min(2).max(200),
  website: z.string().url().nullable().default(null),
  street: z.string().trim().max(200).nullable().default(null),
  postalCode: z.string().trim().max(20).nullable().default(null),
  city: z.string().trim().min(2).max(120),
  countryCode: z.string().trim().length(2).toUpperCase().default("DE"),
  latitude: z.number().min(-90).max(90).nullable().default(null),
  longitude: z.number().min(-180).max(180).nullable().default(null),
  services: z.array(z.string().trim().min(2).max(120)).min(1).max(50),
  capacity: z.string().trim().max(2_000).nullable().default(null),
});

export const companySchema = companyInputSchema.extend({
  id: z.string().uuid(),
  aiProfile: z.record(z.string(), z.unknown()).nullable(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
});

export const companyAiProfileSchema = z.object({
  summary: z.string().min(1).max(2_000),
  services: z.array(z.string().min(1)).max(50),
  specializations: z.array(z.string().min(1)).max(50),
  regions: z.array(z.string().min(1)).max(30),
  capacityNotes: z.array(z.string().min(1)).max(30),
  unknowns: z.array(z.string().min(1)).max(30),
});

export type CompanyInput = z.infer<typeof companyInputSchema>;
export type CompanyContract = z.infer<typeof companySchema>;
export type CompanyAiProfile = z.infer<typeof companyAiProfileSchema>;
