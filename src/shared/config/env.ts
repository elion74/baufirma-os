import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url(),
  MAX_ACTIVE_SESSIONS: z.coerce.number().int().min(1).max(1_000).default(10),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  SESSION_COOKIE_NAME: z.string().min(1).default("baufirma_session"),
  GEMINI_API_KEY: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().min(1).optional(),
  ),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  GEMINI_MAX_CALLS_PER_HOUR: z.coerce.number().int().min(1).max(100_000).default(1_000),
  TED_API_URL: z
    .string()
    .url()
    .default("https://api.ted.europa.eu/v3/notices/search"),
  /** Ausschreibungen je TED-Import (eine Seite der Search API, ~0,9 MB bei 100). 100 statt 20: Die neuesten
   *  Bekanntmachungen sind überwiegend Hochbau-Lose, bei 20–50 bleiben für Tief-/Straßenbau kaum Kandidaten. */
  TED_IMPORT_LIMIT: z.coerce.number().int().min(1).max(250).default(100),
  /** Automatischer TED-Import über matching.autoStart, wenn der Bestand älter als so viele Stunden ist */
  TED_REFRESH_HOURS: z.coerce.number().min(0.25).max(168).default(6),
  /** gleichzeitige Gemini-Aufrufe (global, alle Sessions) */
  GEMINI_CONCURRENCY: z.coerce.number().int().min(1).max(32).default(4),
  /** Zeitlimit je Gemini-Aufruf in Millisekunden */
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(2_000).max(120_000).default(25_000),
  /** gleichzeitig laufende Matching-Jobs (je Job bis zu 2 Gemini-Aufrufe parallel) */
  MATCHING_CONCURRENCY: z.coerce.number().int().min(1).max(32).default(4),
  /** Basis-URL für Join-Links/QR-Codes der Präsentationssessions */
  PUBLIC_BASE_URL: z
    .string()
    .url()
    .default("https://foresight.maximwerner.de")
    .transform((value) => value.replace(/\/+$/, "")),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  cachedEnv ??= serverEnvSchema.parse(process.env);
  return cachedEnv;
}

export function resetServerEnvForTests(): void {
  cachedEnv = undefined;
}
