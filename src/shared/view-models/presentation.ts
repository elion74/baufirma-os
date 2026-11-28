import { z } from "zod";
import { GeoPoint, Id, IsoDateTime } from "./common";

/**
 * REQUEST R1 an Elion: öffentliche, anonymisierte Aggregate für den Beamer.
 * Keine Namen, keine Websites, keine Session-IDs, keine Scores pro Firma.
 */
export const PublicStats = z.object({
  activeSessions: z.number().int(),
  maxActiveSessions: z.number().int(),
  companies: z.number().int(),
  tenders: z.number().int(),
  scoredMatches: z.number().int(),
  opportunities: z.number().int(),
  companyNodes: z.array(
    z.object({
      anonId: Id,
      bundesland: z.string().nullable(),
      serviceClass: z.string().nullable(),
      createdAt: IsoDateTime,
    }),
  ),
  tenderNodes: z.array(
    z.object({ id: Id, title: z.string(), region: z.string().nullable(), point: GeoPoint.nullable() }),
  ),
  /** Kanten ohne Score-Zahl (Privatsphäre); strong = Top-Match */
  edges: z.array(z.object({ companyAnonId: Id, tenderId: Id, strong: z.boolean() })),
  generatedAt: IsoDateTime,
});
export type PublicStats = z.infer<typeof PublicStats>;
