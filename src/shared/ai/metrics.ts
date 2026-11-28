/**
 * Systemmetriken im Speicher (eine App-Instanz) für `team.system`.
 * Keine Secrets, keine Prompts, nur Zeitpunkte und verständliche Fehlermeldungen.
 */
type CallMetrics = {
  lastSuccessAt: Date | null;
  lastErrorAt: Date | null;
  lastError: string | null;
};

type Metrics = {
  gemini: CallMetrics & { calls: number[] };
  ted: CallMetrics;
};

const globalMetrics = globalThis as typeof globalThis & { foresightMetrics?: Metrics };

function metrics(): Metrics {
  globalMetrics.foresightMetrics ??= {
    gemini: { lastSuccessAt: null, lastErrorAt: null, lastError: null, calls: [] },
    ted: { lastSuccessAt: null, lastErrorAt: null, lastError: null },
  };
  return globalMetrics.foresightMetrics;
}

const HOUR_MS = 60 * 60_000;

export function recordGeminiCall(now = Date.now()): void {
  const gemini = metrics().gemini;
  gemini.calls.push(now);
  if (gemini.calls.length > 5_000 || (gemini.calls[0] ?? now) < now - HOUR_MS) {
    gemini.calls = gemini.calls.filter((at) => at > now - HOUR_MS);
  }
}

export function recordGeminiResult(error: string | null, now = new Date()): void {
  const gemini = metrics().gemini;
  if (error) {
    gemini.lastErrorAt = now;
    gemini.lastError = error;
  } else {
    gemini.lastSuccessAt = now;
  }
}

export function recordTedResult(error: string | null, now = new Date()): void {
  const ted = metrics().ted;
  if (error) {
    ted.lastErrorAt = now;
    ted.lastError = error;
  } else {
    ted.lastSuccessAt = now;
  }
}

export function geminiSnapshot(now = Date.now()) {
  const gemini = metrics().gemini;
  return {
    lastSuccessAt: gemini.lastSuccessAt,
    lastErrorAt: gemini.lastErrorAt,
    lastError: gemini.lastError,
    callsLastHour: gemini.calls.filter((at) => at > now - HOUR_MS).length,
  };
}

export function tedSnapshot() {
  const { lastSuccessAt, lastErrorAt, lastError } = metrics().ted;
  return { lastSuccessAt, lastErrorAt, lastError };
}
