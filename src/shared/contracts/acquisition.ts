import { z } from "zod";

export const contactInputSchema = z.object({
  opportunityId: z.string().uuid(),
  name: z.string().trim().min(1).max(160),
  email: z.string().email().nullable().default(null),
  phone: z.string().trim().max(80).nullable().default(null),
  organisation: z.string().trim().max(200).nullable().default(null),
});

export const contactSchema = contactInputSchema.extend({
  id: z.string().uuid(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
});

export const messageKindSchema = z.enum(["cover_letter", "checklist"]);

export const messageSchema = z.object({
  id: z.string().uuid(),
  opportunityId: z.string().uuid(),
  kind: messageKindSchema,
  subject: z.string().nullable(),
  body: z.string(),
  model: z.string().nullable(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
});

export const generateMessageInputSchema = z.object({
  opportunityId: z.string().uuid(),
  kind: messageKindSchema,
});

export const updateMessageInputSchema = z.object({
  id: z.string().uuid(),
  subject: z.string().trim().max(300).nullable().optional(),
  body: z.string().trim().min(1).max(20_000),
});
