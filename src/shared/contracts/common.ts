/**
 * Foresight – gemeinsamer API-Vertrag (ENTWURF v0.1, Frontend-Vorschlag).
 * Abstimmung mit Elion (Backend) ausstehend. Nicht still ändern – siehe
 * docs/frontend/INTEGRATION_REQUIREMENTS.md.
 *
 * Konvention: `null` = unbekannt. Niemals Werte erfinden.
 * Datumswerte sind ISO-8601-Strings (kein Transformer nötig).
 */
import { z } from "zod";

export const IsoDateTime = z.string().datetime({ offset: true });
export type IsoDateTime = z.infer<typeof IsoDateTime>;

export const GeoPoint = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type GeoPoint = z.infer<typeof GeoPoint>;

export const Id = z.string().min(1);
