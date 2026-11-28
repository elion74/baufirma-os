import { z } from "zod";

const localizedValueSchema = z.record(
  z.string(),
  z.union([z.string(), z.array(z.string())]),
);

export const tedNoticeSchema = z
  .object({
    "publication-number": z.string().min(1),
    "notice-title": localizedValueSchema.optional(),
    "title-proc": localizedValueSchema.optional(),
    "title-lot": localizedValueSchema.optional(),
    "description-proc": localizedValueSchema.optional(),
    "description-lot": localizedValueSchema.optional(),
    "buyer-name": localizedValueSchema.optional(),
    "classification-cpv": z.array(z.string()).optional(),
    "place-of-performance": z.array(z.string()).optional(),
    "deadline-receipt-tender-date-lot": z.array(z.string()).optional(),
    "publication-date": z.string().optional(),
  })
  .passthrough();

export const tedSearchResponseSchema = z.object({
  notices: z.array(tedNoticeSchema),
  totalNoticeCount: z.number().nullable(),
  iterationNextToken: z.string().nullable(),
  timedOut: z.boolean(),
});

export type TedNotice = z.infer<typeof tedNoticeSchema>;
