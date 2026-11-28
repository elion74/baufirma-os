"use client";

/**
 * Erststart-Pipeline (Import + Matching) nach der Profilbestätigung.
 *
 * Bevorzugt der Server: `matching.autoStart()` startet asynchron, `company.pipelineStatus()` meldet den Stand
 * (Verträge in src/shared/contracts/presentation.ts). Solange das Backend diese Prozeduren nicht kennt
 * (tRPC NOT_FOUND) oder Mocks aktiv sind, läuft der heutige manuelle Ablauf im Browser:
 * `imports.trigger` (TED, nur wenn noch keine offenen Ausschreibungen da sind) → `opportunities.runMatching`.
 * Es wird nichts simuliert: Fortschritt und Fehler stammen aus den echten Aufrufen.
 */
import { TRPCClientError } from "@trpc/client";
import { pipelineStatusSchema, type PipelineStatus } from "@/shared/contracts/presentation";
import { ApiError, callProcedure, shouldMock } from "../transport";
import { backend } from "./client";
import { keys, readJson, writeJson } from "./storage";

export type StepState = "idle" | "queued" | "running" | "done" | "error";

export type PipelineView = {
  /** server = Backend steuert; client = Fallback im Browser */
  source: "server" | "client";
  /** läuft gerade etwas (Import oder Bewertung)? */
  active: boolean;
  /** Import-Schritt; null, wenn der Server Import und Bewertung gemeinsam meldet */
  import: StepState | null;
  matching: StepState;
  /** bewertete Ausschreibungen im letzten Lauf (falls bekannt) */
  evaluated: number | null;
  /** passende Treffer (falls bekannt) */
  matchCount: number | null;
  /** verständliche deutsche Fehlermeldung */
  error: string | null;
  startedAt: string | null;
  updatedAt: string | null;
};

const IDLE: PipelineView = {
  source: "client",
  active: false,
  import: "idle",
  matching: "idle",
  evaluated: null,
  matchCount: null,
  error: null,
  startedAt: null,
  updatedAt: null,
};

/** Bewertet höchstens so viele Kandidaten je Lauf (wie opportunities.runMatching im Live-Adapter) */
export const MATCHING_LIMIT = 10;
/** Nach einem Reload gilt ein laufender Browser-Lauf so lange noch als aktiv (der Server arbeitet weiter). */
const CLIENT_GRACE_MS = 4 * 60_000;

/* ───────────────────────── Server-Prozeduren (optional) ───────────────────────── */

type Untyped = Record<string, Record<string, { query: () => Promise<unknown>; mutate: () => Promise<unknown> }>>;
const untyped = () => backend() as unknown as Untyped;

/** null = unbekannt, false = Backend kennt die Prozeduren nicht (Fallback) */
let serverSupport: boolean | null = null;

export function isMissingProcedure(e: unknown): boolean {
  if (!(e instanceof TRPCClientError)) return false;
  const data = e.data as { code?: string; httpStatus?: number } | undefined;
  return data?.code === "NOT_FOUND" || /no procedure found/i.test(e.message);
}

function serverEnabled() {
  return serverSupport !== false && !shouldMock("opportunities.runMatching");
}

function fromServer(s: PipelineStatus): PipelineView {
  const matching: StepState =
    s.matching === "error" || s.status === "error" ? "error" : s.matching;
  return {
    source: "server",
    active: s.matching === "queued" || s.matching === "running" || s.status === "analyzing" || s.status === "matching",
    import: null,
    matching,
    evaluated: s.evaluated,
    matchCount: s.matchCount,
    error: s.error,
    startedAt: null,
    updatedAt: s.updatedAt,
  };
}

async function serverStatus(): Promise<PipelineView | null> {
  if (!serverEnabled()) return null;
  try {
    const raw = await untyped().company.pipelineStatus.query();
    const parsed = pipelineStatusSchema.safeParse(raw);
    if (!parsed.success) throw new ApiError("Unerwarteter Pipeline-Status vom Server", "CONTRACT_MISMATCH", parsed.error);
    serverSupport = true;
    return fromServer(parsed.data);
  } catch (e) {
    if (isMissingProcedure(e)) {
      serverSupport = false;
      return null;
    }
    throw e;
  }
}

/* ───────────────────────── Fallback im Browser ───────────────────────── */

type ClientJob = {
  status: "running" | "done" | "failed";
  step: "import" | "matching";
  importState: StepState;
  startedAt: string;
  finishedAt: string | null;
  evaluated: number | null;
  matchCount: number | null;
  error: string | null;
};

const jobs = new Map<string, Promise<void>>();

function readJob(companyId: string) {
  return readJson<ClientJob | null>(keys.pipeline(companyId), null);
}
function writeJob(companyId: string, job: ClientJob) {
  writeJson(keys.pipeline(companyId), job);
}

function errorMessage(e: unknown, step: "import" | "matching"): string {
  const err = e instanceof ApiError ? e : null;
  if (err?.code === "NETWORK") return "Der Server ist nicht erreichbar. Bitte versuchen Sie es erneut.";
  if (err?.code === "TOO_MANY_REQUESTS")
    return step === "import"
      ? "Zu viele Importe in kurzer Zeit. Bitte warten Sie einige Minuten."
      : "Zu viele Bewertungen in kurzer Zeit. Bitte warten Sie einige Minuten.";
  if (step === "matching" && err?.code === "PRECONDITION_FAILED" && /gemini|api[_ ]?key|schlüssel/i.test(err.message))
    return "Die KI-Bewertung ist auf dem Server gerade nicht verfügbar.";
  const base = step === "import" ? "Ausschreibungen konnten nicht geladen werden" : "Die Bewertung ist fehlgeschlagen";
  return err?.message ? `${base}: ${err.message}` : `${base}.`;
}

function clientView(companyId: string): PipelineView {
  const job = readJob(companyId);
  if (!job) return IDLE;
  const inFlight = jobs.has(companyId);
  const stale = job.status === "running" && !inFlight && Date.now() - Date.parse(job.startedAt) > CLIENT_GRACE_MS;
  if (stale) {
    // Lauf aus einer früheren Seite: Ergebnis unbekannt, Treffer zeigt die Liste
    return { ...IDLE, import: job.importState === "running" ? "idle" : job.importState, startedAt: job.startedAt };
  }
  const running = job.status === "running";
  return {
    source: "client",
    active: running,
    import: job.importState,
    matching: job.status === "failed" && job.step === "matching" ? "error" : job.status === "done" ? "done" : running && job.step === "matching" ? "running" : running ? "queued" : "idle",
    evaluated: job.evaluated,
    matchCount: job.matchCount,
    error: job.error,
    startedAt: job.startedAt,
    updatedAt: job.finishedAt ?? job.startedAt,
  };
}

async function runClientPipeline(companyId: string, opts: { forceImport?: boolean }): Promise<void> {
  const job: ClientJob = {
    status: "running",
    step: "import",
    importState: "running",
    startedAt: new Date().toISOString(),
    finishedAt: null,
    evaluated: null,
    matchCount: null,
    error: null,
  };
  writeJob(companyId, job);
  try {
    // 1. Import nur, wenn noch keine offenen Ausschreibungen im Bestand sind
    const list = await callProcedure("opportunities.listMatches", { sort: "score" });
    if (opts.forceImport || !list.matching.candidates) {
      await callProcedure("imports.trigger", undefined);
    }
    job.importState = "done";
    job.step = "matching";
    writeJob(companyId, job);
  } catch (e) {
    Object.assign(job, { status: "failed", importState: "error", error: errorMessage(e, "import"), finishedAt: new Date().toISOString() });
    writeJob(companyId, job);
    return;
  }
  try {
    const r = await callProcedure("opportunities.runMatching", undefined);
    Object.assign(job, { status: "done", evaluated: r.candidates, matchCount: r.scored, finishedAt: new Date().toISOString() });
  } catch (e) {
    Object.assign(job, { status: "failed", error: errorMessage(e, "matching"), finishedAt: new Date().toISOString() });
  }
  writeJob(companyId, job);
}

/* ───────────────────────── Öffentliche Funktionen ───────────────────────── */

/** Aktueller Stand der Erststart-Pipeline des eigenen Unternehmens. */
export async function getPipeline(companyId: string): Promise<PipelineView> {
  const server = await serverStatus();
  return server ?? clientView(companyId);
}

/** Wurde für dieses Unternehmen in diesem Browser schon einmal gestartet? */
export function pipelineStarted(companyId: string): boolean {
  return readJob(companyId) !== null || readJson<boolean>(keys.pipelineServerStarted(companyId), false);
}

/**
 * Startet Import + Matching. Idempotent: läuft bereits ein Lauf, passiert nichts.
 * Server zuerst (`matching.autoStart`), bei fehlender Prozedur der manuelle Ablauf im Browser.
 */
export async function startPipeline(companyId: string, opts: { forceImport?: boolean } = {}): Promise<PipelineView> {
  if (serverEnabled()) {
    try {
      await untyped().matching.autoStart.mutate();
      serverSupport = true;
      writeJson(keys.pipelineServerStarted(companyId), true);
      return (await serverStatus()) ?? clientView(companyId);
    } catch (e) {
      if (!isMissingProcedure(e)) throw e instanceof ApiError ? e : new ApiError(errorMessage(e, "matching"), "INTERNAL_SERVER_ERROR", e);
      serverSupport = false;
    }
  }
  if (!jobs.has(companyId)) {
    const p = runClientPipeline(companyId, opts).finally(() => jobs.delete(companyId));
    jobs.set(companyId, p);
  }
  return clientView(companyId);
}

/** Nur für Tests: Serverunterstützung zurücksetzen. */
export function __resetPipelineForTests() {
  serverSupport = null;
  jobs.clear();
}
