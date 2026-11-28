/**
 * Persistierter Pipeline-Status je Unternehmen (KI-Profil + Matching) und Aktivitäten für die Live-Präsentation.
 */
import { eq, inArray, sql } from "drizzle-orm";
import type { ParticipantStatus, PipelineStatus } from "@/shared/contracts";
import { getDatabase } from "@/shared/db/client";
import {
  companyPipeline,
  eventActivity,
  eventParticipants,
  presentationEvents,
  type Company,
  type CompanyPipeline,
} from "@/shared/db/schema";

export type ProfileState = PipelineStatus["profile"];
export type MatchingState = PipelineStatus["matching"];
export type ActivityKind = "joined" | "profiled" | "matched" | "error";

export const INTERRUPTED_MESSAGE = "Unterbrochen (Server-Neustart), bitte erneut starten.";

/** Leitet den Teilnehmerstatus aus Unternehmen und Pipeline ab (rein, unit-getestet). */
export function deriveParticipantStatus(input: {
  hasCompany: boolean;
  hasAiProfile: boolean;
  profile: ProfileState;
  matching: MatchingState;
}): ParticipantStatus {
  if (!input.hasCompany) return "joined";
  switch (input.matching) {
    case "done":
      return "done";
    case "error":
      return "error";
    case "running":
      return "matching";
    case "queued":
      return "analyzing";
    case "idle":
      break;
  }
  if (input.profile === "running") return "profiling";
  if (input.profile === "error") return "error";
  if (input.profile === "done" || input.hasAiProfile) return "analyzing";
  return "profiling";
}

function asProfileState(value: string | null | undefined): ProfileState {
  return value === "running" || value === "done" || value === "error" ? value : "idle";
}

function asMatchingState(value: string | null | undefined): MatchingState {
  return value === "queued" || value === "running" || value === "done" || value === "error" ? value : "idle";
}

/** Vertrag `pipelineStatusSchema` aus Unternehmen + Pipeline-Zeile */
export function toPipelineStatus(company: Company | null, row: CompanyPipeline | null): PipelineStatus {
  const profile = row ? asProfileState(row.profileStatus) : company?.aiProfile ? "done" : "idle";
  const matching = asMatchingState(row?.matchingStatus);
  const status = deriveParticipantStatus({
    hasCompany: Boolean(company),
    hasAiProfile: Boolean(company?.aiProfile),
    profile,
    matching,
  });
  // Fehler des Matchings hat Vorrang; ein Profilfehler zählt nur, solange kein Matching gelaufen ist
  const error =
    matching === "error" ? (row?.matchingError ?? null) : profile === "error" && matching === "idle" ? (row?.profileError ?? null) : null;

  return {
    status,
    profile,
    matching,
    evaluated: row?.evaluated ?? 0,
    matchCount: row?.matchCount ?? 0,
    error,
    updatedAt: (row?.updatedAt ?? company?.updatedAt ?? null)?.toISOString() ?? null,
  };
}

export async function findPipeline(companyId: string): Promise<CompanyPipeline | null> {
  const [row] = await getDatabase().select().from(companyPipeline).where(eq(companyPipeline.companyId, companyId)).limit(1);
  return row ?? null;
}

export async function setProfileState(companyId: string, profile: ProfileState, error: string | null = null) {
  const now = new Date();
  const values = { profileStatus: profile, profileError: error, profileUpdatedAt: now, updatedAt: now };
  await getDatabase()
    .insert(companyPipeline)
    .values({ companyId, ...values })
    .onConflictDoUpdate({ target: companyPipeline.companyId, set: values });
}

export async function setMatchingState(
  companyId: string,
  matching: MatchingState,
  extra: { error?: string | null; evaluated?: number; matchCount?: number } = {},
) {
  const now = new Date();
  const values = {
    matchingStatus: matching,
    matchingError: extra.error ?? null,
    matchingUpdatedAt: now,
    updatedAt: now,
    ...(extra.evaluated !== undefined ? { evaluated: extra.evaluated } : {}),
    ...(extra.matchCount !== undefined ? { matchCount: extra.matchCount } : {}),
  };
  await getDatabase()
    .insert(companyPipeline)
    .values({ companyId, ...values })
    .onConflictDoUpdate({ target: companyPipeline.companyId, set: values });
}

/**
 * Nach einem Neustart laufen keine Jobs mehr: hängengebliebene running/queued-Status werden zu Fehlern,
 * damit Teilnehmer neu starten können statt ewig zu warten.
 */
export async function recoverInterruptedPipelines(): Promise<number> {
  const now = new Date();
  const db = getDatabase();
  const profiles = await db
    .update(companyPipeline)
    .set({ profileStatus: "error", profileError: INTERRUPTED_MESSAGE, profileUpdatedAt: now, updatedAt: now })
    .where(eq(companyPipeline.profileStatus, "running"))
    .returning({ id: companyPipeline.companyId });
  const matchings = await db
    .update(companyPipeline)
    .set({ matchingStatus: "error", matchingError: INTERRUPTED_MESSAGE, matchingUpdatedAt: now, updatedAt: now })
    .where(inArray(companyPipeline.matchingStatus, ["running", "queued"]))
    .returning({ id: companyPipeline.companyId });
  return profiles.length + matchings.length;
}

/** Aktivität für alle nicht archivierten Präsentationssessions, denen der Benutzer angehört. */
export async function recordActivityForUser(userId: string, kind: ActivityKind, count: number | null = null) {
  await getDatabase().execute(sql`
    insert into ${eventActivity} (event_id, participant_id, kind, count)
    select ${eventParticipants.eventId}, ${eventParticipants.id}, ${kind}, ${count}::integer
    from ${eventParticipants}
    inner join ${presentationEvents} on ${presentationEvents.id} = ${eventParticipants.eventId}
    where ${eventParticipants.userId} = ${userId} and ${presentationEvents.status} in ('open', 'closed')
  `);
}
