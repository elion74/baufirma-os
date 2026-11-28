import { GoogleGenAI } from "@google/genai";
import { TRPCError } from "@trpc/server";
import { formatWait, RateLimiter } from "@/shared/api/rate-limit";
import { getServerEnv } from "@/shared/config/env";

let client: GoogleGenAI | undefined;
let budget: RateLimiter | undefined;

export class MissingGeminiKeyError extends Error {
  constructor() {
    super("GEMINI_API_KEY ist nicht konfiguriert.");
    this.name = "MissingGeminiKeyError";
  }
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = getServerEnv().GEMINI_API_KEY;
  if (!apiKey) {
    throw new MissingGeminiKeyError();
  }

  client ??= new GoogleGenAI({ apiKey });
  return client;
}

export async function generateStructuredJson(options: {
  prompt: string;
  schema: Record<string, unknown>;
}): Promise<unknown> {
  const env = getServerEnv();
  const gemini = getGeminiClient();

  // Globales Kostenlimit über alle Sessions (Schutz vor Missbrauch des öffentlichen Join-Flows)
  budget ??= new RateLimiter(env.GEMINI_MAX_CALLS_PER_HOUR, 60 * 60_000);
  const waitMs = budget.take("global");
  if (waitMs > 0) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: `Das KI-Kontingent ist ausgeschöpft. Bitte in ${formatWait(waitMs)} erneut versuchen.`,
    });
  }

  const response = await gemini.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: options.prompt,
    config: {
      temperature: 0.1,
      responseMimeType: "application/json",
      responseJsonSchema: options.schema,
    },
  });

  if (!response.text) {
    throw new Error("Gemini hat keine Textantwort geliefert.");
  }

  return JSON.parse(response.text) as unknown;
}
