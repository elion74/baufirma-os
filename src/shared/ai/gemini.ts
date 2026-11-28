import { ApiError as GoogleApiError, GoogleGenAI } from "@google/genai";
import { TRPCError } from "@trpc/server";
import { formatWait, RateLimiter } from "@/shared/api/rate-limit";
import { getServerEnv } from "@/shared/config/env";
import { recordGeminiCall, recordGeminiResult } from "./metrics";
import { TaskQueue, type QueuePriority } from "./queue";

/**
 * Gemini-Zugriff für alle KI-Funktionen.
 *
 *  - globale Warteschlange (GEMINI_CONCURRENCY gleichzeitige Aufrufe, interaktive Aufrufe vor Hintergrund-Matching)
 *  - globales Kostenlimit GEMINI_MAX_CALLS_PER_HOUR (jeder Versuch zählt)
 *  - Zeitlimit je Aufruf (GEMINI_TIMEOUT_MS) und genau 1 Wiederholung bei transienten Fehlern (429/5xx/Timeout/Netz)
 *  - SDK-eigene Wiederholungen sind abgeschaltet (sonst bis zu 5 Versuche mit langen Pausen, unsichtbare Kosten)
 *  - verständliche deutsche Fehlermeldungen; geloggt werden nur Fehlerart und Versuch, nie Prompt oder Schlüssel
 */

type GeminiState = { client?: GoogleGenAI; budget?: RateLimiter; queue?: TaskQueue };
const globalGemini = globalThis as typeof globalThis & { foresightGemini?: GeminiState };

function state(): GeminiState {
  globalGemini.foresightGemini ??= {};
  return globalGemini.foresightGemini;
}

export class MissingGeminiKeyError extends Error {
  constructor() {
    super("Die KI-Analyse ist nicht verfügbar: Es ist kein Gemini-Schlüssel konfiguriert.");
    this.name = "MissingGeminiKeyError";
  }
}

export type GeminiErrorKind = "quota" | "rate_limited" | "timeout" | "unavailable" | "rejected" | "invalid_response";

const KIND_CODE: Record<GeminiErrorKind, TRPCError["code"]> = {
  quota: "TOO_MANY_REQUESTS",
  rate_limited: "TOO_MANY_REQUESTS",
  timeout: "TIMEOUT",
  unavailable: "INTERNAL_SERVER_ERROR",
  rejected: "PRECONDITION_FAILED",
  invalid_response: "INTERNAL_SERVER_ERROR",
};

export class GeminiError extends TRPCError {
  readonly kind: GeminiErrorKind;

  constructor(kind: GeminiErrorKind, message: string) {
    super({ code: KIND_CODE[kind], message });
    this.name = "GeminiError";
    this.kind = kind;
  }

  get transient(): boolean {
    return this.kind === "rate_limited" || this.kind === "timeout" || this.kind === "unavailable";
  }
}

/** Verständliche Meldung für jeden Fehler aus einem KI-Schritt (für Pipeline-Status und Control Room). */
export function describeAiError(error: unknown): string {
  if (error instanceof MissingGeminiKeyError || error instanceof TRPCError) return error.message;
  return "Die KI-Analyse ist unerwartet fehlgeschlagen. Bitte erneut starten.";
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = getServerEnv().GEMINI_API_KEY;
  if (!apiKey) {
    throw new MissingGeminiKeyError();
  }

  const current = state();
  current.client ??= new GoogleGenAI({ apiKey, httpOptions: { retryOptions: { attempts: 1 } } });
  return current.client;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getServerEnv().GEMINI_API_KEY);
}

export function geminiQueue(): TaskQueue {
  const current = state();
  current.queue ??= new TaskQueue(getServerEnv().GEMINI_CONCURRENCY);
  return current.queue;
}

function takeBudget(): void {
  const current = state();
  current.budget ??= new RateLimiter(getServerEnv().GEMINI_MAX_CALLS_PER_HOUR, 60 * 60_000);
  const waitMs = current.budget.take("global");
  if (waitMs > 0) {
    throw new GeminiError("quota", `Das KI-Kontingent ist ausgeschöpft. Bitte in ${formatWait(waitMs)} erneut versuchen.`);
  }
}

class TimeoutSignal extends Error {}

const MESSAGES = {
  timeout: "Zeitüberschreitung bei der KI-Analyse. Bitte erneut starten.",
  rateLimited: "Gemini ist gerade ausgelastet (Kontingent beim Anbieter). Bitte gleich erneut versuchen.",
  unavailable: "Gemini ist gerade nicht erreichbar. Bitte in einem Moment erneut versuchen.",
  rejected: "Gemini hat die Anfrage abgelehnt. Bitte Schlüssel und Modell in der Konfiguration prüfen.",
  invalid: "Die KI hat eine unlesbare Antwort geliefert. Bitte erneut starten.",
} as const;

export function classifyGeminiError(error: unknown): GeminiError {
  if (error instanceof GeminiError) return error;
  if (error instanceof TimeoutSignal || (error instanceof Error && error.name === "AbortError")) {
    return new GeminiError("timeout", MESSAGES.timeout);
  }
  const rawStatus = error instanceof GoogleApiError ? error.status : (error as { status?: unknown } | null)?.status;
  const status = typeof rawStatus === "number" ? rawStatus : null;
  if (status === 429) return new GeminiError("rate_limited", MESSAGES.rateLimited);
  if (status === 408 || status === 504) return new GeminiError("timeout", MESSAGES.timeout);
  if (status !== null && status >= 500) return new GeminiError("unavailable", MESSAGES.unavailable);
  if (status !== null && status >= 400) return new GeminiError("rejected", MESSAGES.rejected);
  if (error instanceof SyntaxError) return new GeminiError("invalid_response", MESSAGES.invalid);
  // fetch-/Netzwerkfehler (DNS, Verbindungsabbruch)
  return new GeminiError("unavailable", MESSAGES.unavailable);
}

async function callOnce(options: { prompt: string; schema: Record<string, unknown> }): Promise<unknown> {
  const env = getServerEnv();
  const gemini = getGeminiClient();
  takeBudget();
  recordGeminiCall();

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new TimeoutSignal());
    }, env.GEMINI_TIMEOUT_MS);
  });

  try {
    const response = await Promise.race([
      gemini.models.generateContent({
        model: env.GEMINI_MODEL,
        contents: options.prompt,
        config: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseJsonSchema: options.schema,
          abortSignal: controller.signal,
        },
      }),
      timeout,
    ]);

    if (!response.text) {
      throw new GeminiError("invalid_response", MESSAGES.invalid);
    }
    return JSON.parse(response.text) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Strukturierte JSON-Antwort von Gemini. Läuft über die globale Warteschlange.
 * @param priority `high` für interaktive Aufrufe (Profil, Anschreiben), `low` für Hintergrund-Matching
 */
export async function generateStructuredJson(options: {
  prompt: string;
  schema: Record<string, unknown>;
  priority?: QueuePriority;
}): Promise<unknown> {
  // Schlüssel sofort prüfen, nicht erst nach der Wartezeit in der Schlange
  getGeminiClient();

  return geminiQueue().run(async () => {
    let lastError: GeminiError | undefined;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const result = await callOnce(options);
        recordGeminiResult(null);
        return result;
      } catch (error) {
        if (error instanceof MissingGeminiKeyError) throw error;
        lastError = classifyGeminiError(error);
        console.warn(`[gemini] Aufruf fehlgeschlagen: ${lastError.kind} (Versuch ${attempt}/2)`);
        if (!lastError.transient || attempt === 2) break;
        await new Promise((resolve) => setTimeout(resolve, lastError?.kind === "rate_limited" ? 2_000 : 750));
      }
    }
    const failure = lastError ?? new GeminiError("unavailable", MESSAGES.unavailable);
    recordGeminiResult(failure.message);
    throw failure;
  }, options.priority ?? "high");
}
