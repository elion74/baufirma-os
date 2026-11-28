import { z } from "zod";
import { Id, IsoDateTime } from "./common";

export const SessionState = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("active"),
    sessionId: Id,
    expiresAt: IsoDateTime,
    hasCompany: z.boolean(),
    companyId: Id.nullable(),
  }),
  z.object({
    status: z.literal("limit_reached"),
    maxActiveSessions: z.number().int().positive(),
  }),
  z.object({ status: z.literal("none") }),
]);
export type SessionState = z.infer<typeof SessionState>;
