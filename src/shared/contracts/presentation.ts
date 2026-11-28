import { z } from "zod";
import { CATEGORY_IDS } from "../categories";

/**
 * Verträge für Live-Präsentation, Control Room und Pipeline-Status.
 *
 * Zugriff:
 *  - `team.*`         nur mit Team-Cookie (teamProcedure). Beamer und Control Room.
 *  - `event.resolve`  öffentlich, verrät nur, ob ein Join-Token gerade Teilnehmer annimmt.
 *  - `company.pipelineStatus` normale Session (eigenes Unternehmen).
 *
 * Datenschutz: Der Beamer (`team.beamer`) enthält keine Firmennamen, Websites, Adressen oder Session-IDs.
 * Teilnehmer erscheinen dort nur als anonymes Label („Teilnehmer 7“) mit Kategorien und gerundetem Ort.
 * Firmenname und Stadt sieht nur der Control Room (`team.participants`).
 */

export const categoryIdSchema = z.enum(CATEGORY_IDS);

export const geoPointSchema = z.object({ lat: z.number(), lng: z.number() });

/* ───────── Präsentationssession (Event) ───────── */

export const presentationEventStatusSchema = z.enum(["open", "closed", "archived"]);

export const presentationEventSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  status: presentationEventStatusSchema,
  /** öffentlicher, zufälliger Join-Token (nicht die ID); Teil des QR-Codes */
  joinToken: z.string(),
  /** vollständige Join-URL, z. B. https://foresight.maximwerner.de/join?event=<token> */
  joinUrl: z.string().url(),
  createdAt: z.string().datetime(),
  closedAt: z.string().datetime().nullable(),
});
export type PresentationEvent = z.infer<typeof presentationEventSchema>;

/** Antwort von `event.resolve` (öffentlich) */
export const eventResolveSchema = z.object({
  accepting: z.boolean(),
  title: z.string().nullable(),
});

/* ───────── Präsentationszustand (Beamer folgt, Control Room steuert) ───────── */

export const presentationModeSchema = z.enum(["pitch", "invite", "map", "closing"]);
export type PresentationMode = z.infer<typeof presentationModeSchema>;

export const presentationStateSchema = z.object({
  eventId: z.string().uuid().nullable(),
  mode: presentationModeSchema,
  /** aktuelle Pitch-Folie (0-basiert) */
  slide: z.number().int().min(0),
  /** Demo-Modus: simulierte Teilnehmer, auf dem Beamer sichtbar gekennzeichnet */
  demo: z.boolean(),
  /** steigt bei jeder Änderung; Beamer übernimmt nur neuere Versionen */
  version: z.number().int(),
  updatedAt: z.string().datetime(),
});
export type PresentationState = z.infer<typeof presentationStateSchema>;

export const presentationStatePatchSchema = presentationStateSchema
  .pick({ mode: true, slide: true, demo: true })
  .partial();

/* ───────── Pipeline eines Teilnehmers ───────── */

export const participantStatusSchema = z.enum([
  "joined", // Session da, noch kein Unternehmen
  "profiling", // Unternehmen angelegt, KI-Profil läuft bzw. steht aus
  "analyzing", // KI-Profil fertig, Matching wartet in der Warteschlange
  "matching", // Bewertung der Ausschreibungen läuft
  "done", // Ergebnisse verfügbar (auch 0 Treffer)
  "error", // letzter Schritt fehlgeschlagen
]);
export type ParticipantStatus = z.infer<typeof participantStatusSchema>;

export const pipelineStatusSchema = z.object({
  status: participantStatusSchema,
  profile: z.enum(["idle", "running", "done", "error"]),
  matching: z.enum(["idle", "queued", "running", "done", "error"]),
  /** bewertete Ausschreibungen im letzten Lauf */
  evaluated: z.number().int(),
  /** Treffer mit Score >= MATCH_THRESHOLD */
  matchCount: z.number().int(),
  /** verständliche deutsche Fehlermeldung, sonst null */
  error: z.string().nullable(),
  updatedAt: z.string().datetime().nullable(),
});
export type PipelineStatus = z.infer<typeof pipelineStatusSchema>;

/** Ab diesem Score gilt eine Ausschreibung als „passend“ (Kennzahlen, Beamer, Control Room) */
export const MATCH_THRESHOLD = 60;

/* ───────── Control Room (privat) ───────── */

export const teamParticipantSchema = z.object({
  participantId: z.string().uuid(),
  anonLabel: z.string(),
  companyName: z.string().nullable(),
  city: z.string().nullable(),
  categories: z.array(categoryIdSchema),
  status: participantStatusSchema,
  matchCount: z.number().int(),
  error: z.string().nullable(),
  joinedAt: z.string().datetime(),
  lastSeenAt: z.string().datetime().nullable(),
  /** letzte Aktivität der Session < 60 s */
  connected: z.boolean(),
  excluded: z.boolean(),
});
export type TeamParticipant = z.infer<typeof teamParticipantSchema>;

/* ───────── Beamer (Team-geschützt, ohne private Daten) ───────── */

export const beamerParticipantSchema = z.object({
  anonLabel: z.string(),
  categories: z.array(categoryIdSchema),
  /** Ort auf 0,1° gerundet; null, wenn kein echter Standort bekannt ist (dann kein Marker) */
  point: geoPointSchema.nullable(),
  status: participantStatusSchema,
  matchCount: z.number().int(),
  joinedAt: z.string().datetime(),
});

export const beamerTenderSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  category: categoryIdSchema.nullable(),
  /** NUTS-Code der Ausschreibung (Region), z. B. DE212 */
  nuts: z.string().nullable(),
  /** Mittelpunkt der NUTS-Region; null, wenn unbekannt */
  point: geoPointSchema.nullable(),
});

export const beamerActivitySchema = z.object({
  id: z.string(),
  at: z.string().datetime(),
  kind: z.enum(["joined", "profiled", "matched", "error"]),
  anonLabel: z.string(),
  /** bei „matched“: Anzahl passender Ausschreibungen */
  count: z.number().int().nullable(),
});

export const beamerStatsSchema = z.object({
  event: presentationEventSchema.pick({ id: true, title: true, status: true, joinUrl: true }).nullable(),
  counts: z.object({
    joined: z.number().int(),
    analyzed: z.number().int(),
    matches: z.number().int(),
  }),
  participants: z.array(beamerParticipantSchema),
  /** nur passende Treffer (Score >= MATCH_THRESHOLD), höchstens die 3 besten je Teilnehmer */
  edges: z.array(z.object({ anonLabel: z.string(), tenderId: z.string().uuid(), strong: z.boolean() })),
  tenders: z.array(beamerTenderSchema),
  /** neueste zuerst, höchstens 30 */
  activity: z.array(beamerActivitySchema),
  generatedAt: z.string().datetime(),
});
export type BeamerStats = z.infer<typeof beamerStatsSchema>;

/* ───────── Systemstatus (Control Room) ───────── */

const lastCallSchema = z.object({
  lastSuccessAt: z.string().datetime().nullable(),
  lastErrorAt: z.string().datetime().nullable(),
  lastError: z.string().nullable(),
});

export const systemStatusSchema = z.object({
  database: z.boolean(),
  gemini: lastCallSchema.extend({
    configured: z.boolean(),
    model: z.string(),
    callsLastHour: z.number().int(),
    maxCallsPerHour: z.number().int(),
    queueLength: z.number().int(),
  }),
  ted: lastCallSchema.extend({ tenders: z.number().int(), lastImportAt: z.string().datetime().nullable() }),
  sessions: z.object({ active: z.number().int(), max: z.number().int() }),
  generatedAt: z.string().datetime(),
});
export type SystemStatus = z.infer<typeof systemStatusSchema>;
