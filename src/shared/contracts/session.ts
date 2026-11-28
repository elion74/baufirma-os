import { z } from "zod";

export const sessionSchema = z.object({
  authenticated: z.literal(true),
  userId: z.string().uuid(),
  expiresAt: z.string().datetime({ offset: true }),
});

export const anonymousSessionSchema = z.object({
  authenticated: z.literal(false),
});

export const sessionStatusSchema = z.discriminatedUnion("authenticated", [
  sessionSchema,
  anonymousSessionSchema,
]);

export type SessionStatus = z.infer<typeof sessionStatusSchema>;
