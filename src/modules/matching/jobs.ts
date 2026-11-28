/**
 * Hintergrund-Jobs der Teilnehmer-Pipeline (eine App-Instanz, Zustand im Prozess + Status in der DB).
 *
 *  KI-Profil:  running → done | error            (company.generateAiProfile, interaktiv, hohe Priorität)
 *  Matching:   queued → running → done | error   (matching.autoStart, Hintergrund, begrenzte Parallelität)
 *
 * Gemini-Aufrufe laufen zusätzlich durch die globale Warteschlange in src/shared/ai/gemini.ts.
 */
import { describeAiError } from "@/shared/ai/gemini";
import { TaskQueue } from "@/shared/ai/queue";
import type { CompanyAiProfile, PipelineStatus } from "@/shared/contracts";
import { getServerEnv } from "@/shared/config/env";
import type { Company } from "@/shared/db/schema";
import { generateCompanyProfile } from "@/modules/company/ai-profile-service";
import { findCompanyByUserId, updateCompanyAiProfile } from "@/modules/company/repository";
import { ensureTenders, NoTendersError } from "@/modules/tenders/integrations/ted/import-service";
import {
  findPipeline,
  recordActivityForUser,
  setMatchingState,
  setProfileState,
  toPipelineStatus,
} from "./pipeline";
import { countStrongMatches, runMatching } from "./service";

type JobState = {
  profiles: Map<string, Promise<CompanyAiProfile>>;
  matchings: Map<string, Promise<void>>;
  queue?: TaskQueue;
};

const globalJobs = globalThis as typeof globalThis & { foresightJobs?: JobState };

function jobs(): JobState {
  globalJobs.foresightJobs ??= { profiles: new Map(), matchings: new Map() };
  return globalJobs.foresightJobs;
}

function matchingQueue(): TaskQueue {
  const state = jobs();
  state.queue ??= new TaskQueue(getServerEnv().MATCHING_CONCURRENCY);
  return state.queue;
}

/** wartende Matching-Jobs (für team.system) */
export function matchingQueueLength(): number {
  return jobs().queue?.pending ?? 0;
}

function safeActivity(userId: string, kind: Parameters<typeof recordActivityForUser>[1], count: number | null = null) {
  return recordActivityForUser(userId, kind, count).catch(() => {
    console.warn("[pipeline] Aktivität konnte nicht gespeichert werden");
  });
}

/**
 * KI-Profil erzeugen (synchron für den Aufrufer) und Status persistieren.
 * Parallele Aufrufe für dasselbe Unternehmen teilen sich einen Lauf.
 */
export function runProfileJob(company: Company): Promise<CompanyAiProfile> {
  const state = jobs();
  const running = state.profiles.get(company.id);
  if (running) return running;

  const job = (async () => {
    await setProfileState(company.id, "running");
    try {
      const profile = await generateCompanyProfile(company);
      await updateCompanyAiProfile(company.id, profile);
      await setProfileState(company.id, "done");
      await safeActivity(company.userId, "profiled");
      return profile;
    } catch (error) {
      await setProfileState(company.id, "error", describeAiError(error)).catch(() => undefined);
      await safeActivity(company.userId, "error");
      throw error;
    }
  })().finally(() => state.profiles.delete(company.id));

  state.profiles.set(company.id, job);
  return job;
}

export type AutoStartResult = { started: boolean; status: PipelineStatus };

/**
 * Startet das Matching im Hintergrund (idempotent: läuft schon ein Job, wird kein zweiter gestartet).
 * Stellt vorher sicher, dass Ausschreibungen vorhanden sind (global serialisierter TED-Import).
 */
export async function startMatchingJob(company: Company, options: { limit: number }): Promise<AutoStartResult> {
  const state = jobs();
  if (state.matchings.has(company.id)) {
    return { started: false, status: toPipelineStatus(company, await findPipeline(company.id)) };
  }

  // Platz sofort reservieren (synchron), damit Doppelklicks keinen zweiten Job erzeugen
  let release!: () => void;
  const placeholder = new Promise<void>((resolve) => (release = resolve));
  state.matchings.set(company.id, placeholder);

  try {
    await setMatchingState(company.id, "queued");
  } catch (error) {
    state.matchings.delete(company.id);
    release();
    throw error;
  }

  const job = matchingQueue()
    .run(async () => {
      // Läuft das KI-Profil noch, auf das Ergebnis warten (bessere Bewertung); Fehler dort blockieren nicht
      await state.profiles.get(company.id)?.catch(() => undefined);
      await setMatchingState(company.id, "running");
      await ensureTenders(company.userId);
      const fresh = (await findCompanyByUserId(company.userId)) ?? company;
      const run = await runMatching({ company: fresh, limit: options.limit, priority: "low" });
      const matchCount = await countStrongMatches(company.id);
      await setMatchingState(company.id, "done", { evaluated: run.evaluated, matchCount });
      await safeActivity(company.userId, "matched", matchCount);
    })
    .catch(async (error: unknown) => {
      const message = error instanceof NoTendersError ? error.message : describeAiError(error);
      await setMatchingState(company.id, "error", { error: message }).catch(() => undefined);
      await safeActivity(company.userId, "error");
    })
    .finally(() => {
      state.matchings.delete(company.id);
      release();
    });

  state.matchings.set(company.id, job);
  return { started: true, status: toPipelineStatus(company, await findPipeline(company.id)) };
}

/** Synchrones Matching (bestehende Prozedur matching.run) mit Status-Pflege */
export async function runMatchingNow(company: Company, options: { limit: number; tenderIds?: string[] }) {
  await setMatchingState(company.id, "running");
  try {
    const run = await runMatching({ company, ...options, priority: "high" });
    const matchCount = await countStrongMatches(company.id);
    await setMatchingState(company.id, "done", { evaluated: run.evaluated, matchCount });
    await safeActivity(company.userId, "matched", matchCount);
    return run;
  } catch (error) {
    await setMatchingState(company.id, "error", { error: describeAiError(error) }).catch(() => undefined);
    await safeActivity(company.userId, "error");
    throw error;
  }
}
