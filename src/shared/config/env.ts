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
  TED_IMPORT_LIMIT: z.coerce.number().int().min(1).max(100).default(20),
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
