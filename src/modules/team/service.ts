/**
 * Daten für Control Room (privat) und Beamer (anonymisiert).
 *
 * Wenige Abfragen je Aufruf, unabhängig von der Teilnehmerzahl; Beamer-Antwort ~1,5 s im Speicher gecacht,
 * weil Beamer und Control Room jede Sekunde abfragen.
 */
import { and, count, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { categoriesOfServices, type CategoryId } from "@/shared/categories";
import {
  MATCH_THRESHOLD,
  type BeamerStats,
  type SystemStatus,
  type TeamParticipant,
} from "@/shared/contracts";
import { geminiQueue, isGeminiConfigured } from "@/shared/ai/gemini";
import { geminiSnapshot, tedSnapshot } from "@/shared/ai/metrics";
import { getServerEnv } from "@/shared/config/env";
import { getDatabase } from "@/shared/db/client";
import {
  companies,
  companyPipeline,
  eventActivity,
  eventParticipants,
  importRuns,
  matches,
  sessions,
  tenders,
  type Company,
  type CompanyPipeline,
  type PresentationEventRecord,
} from "@/shared/db/schema";
import { geocodeGermanLocation, pointOfNuts, primaryNuts, roundPoint, type GeoPoint } from "@/shared/geo";
import { categoryOfTender } from "@/shared/tender-categories";
import { anonLabel, findCurrentEvent, joinUrlFor, toEventContract } from "@/modules/events/service";
import { companyServiceTerms } from "@/modules/matching/prefilter";
import { matchingQueueLength } from "@/modules/matching/jobs";
import { toPipelineStatus } from "@/modules/matching/pipeline";

const CONNECTED_MS = 60_000;
const STRONG_SCORE = 80;
const EDGES_PER_PARTICIPANT = 3;
const MAX_ACTIVITY = 30;
const CONTEXT_TENDERS = 40;

type ParticipantRow = {
  participantId: string;
  userId: string;
  anonNumber: number;
  joinedAt: Date;
  excluded: boolean;
  company: Company | null;
  pipeline: CompanyPipeline | null;
  lastSeenAt: Date | null;
};

async function loadParticipants(eventId: string): Promise<ParticipantRow[]> {
  const db = getDatabase();
  const lastSeen = db
    .select({
      userId: sessions.userId,
      lastSeenAt: sql<Date>`max(${sessions.lastSeenAt})`.as("last_seen_at"),
    })
    .from(sessions)
    .where(gt(sessions.expiresAt, new Date()))
    .groupBy(sessions.userId)
    .as("last_seen");

  const rows = await db
    .select({
      participantId: eventParticipants.id,
      userId: eventParticipants.userId,
      anonNumber: eventParticipants.anonNumber,
      joinedAt: eventParticipants.joinedAt,
      excluded: eventParticipants.excluded,
      company: companies,
      pipeline: companyPipeline,
      lastSeenAt: lastSeen.lastSeenAt,
    })
    .from(eventParticipants)
    .leftJoin(companies, eq(companies.userId, eventParticipants.userId))
    .leftJoin(companyPipeline, eq(companyPipeline.companyId, companies.id))
    .leftJoin(lastSeen, eq(lastSeen.userId, eventParticipants.userId))
    .where(eq(eventParticipants.eventId, eventId))
    .orderBy(eventParticipants.anonNumber);

  return rows.map((row) => ({
    ...row,
    // Aggregat aus einer Unterabfrage kommt als String zurück
    lastSeenAt: row.lastSeenAt ? new Date(row.lastSeenAt) : null,
  }));
}

function categoriesOf(company: Company | null): CategoryId[] {
  return company ? categoriesOfServices(companyServiceTerms(company)) : [];
}

function companyPoint(company: Company | null): GeoPoint | null {
  if (!company) return null;
  if (company.latitude != null && company.longitude != null) return { lat: company.latitude, lng: company.longitude };
  // ältere Profile ohne gespeicherte Koordinaten: offline nachschlagen, sonst kein Marker
  const point = geocodeGermanLocation({ postalCode: company.postalCode, city: company.city });
  return point ? { lat: point.lat, lng: point.lng } : null;
}

/* ───────── Control Room ───────── */

export async function listTeamParticipants(now = Date.now()): Promise<TeamParticipant[]> {
  const event = await findCurrentEvent();
  if (!event) return [];
  const rows = await loadParticipants(event.id);
  return rows.map((row) => {
    const pipeline = toPipelineStatus(row.company, row.pipeline);
    return {
      participantId: row.participantId,
      anonLabel: anonLabel(row.anonNumber),
      companyName: row.company?.name ?? null,
      city: row.company?.city ?? null,
      categories: categoriesOf(row.company),
      status: pipeline.status,
      matchCount: pipeline.matchCount,
      error: pipeline.error,
      joinedAt: row.joinedAt.toISOString(),
      lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
      connected: row.lastSeenAt ? now - row.lastSeenAt.getTime() < CONNECTED_MS : false,
      excluded: row.excluded,
    };
  });
}

export async function setParticipantExcluded(participantId: string, excluded: boolean): Promise<boolean> {
  const event = await findCurrentEvent();
  if (!event) return false;
  const updated = await getDatabase()
    .update(eventParticipants)
    .set({ excluded })
    .where(and(eq(eventParticipants.id, participantId), eq(eventParticipants.eventId, event.id)))
    .returning({ id: eventParticipants.id });
  invalidateBeamerCache();
  return updated.length > 0;
}

/* ───────── Beamer ───────── */

type BeamerCache = { at: number; eventKey: string; value: BeamerStats };
const globalBeamer = globalThis as typeof globalThis & { foresightBeamerCache?: BeamerCache };
const BEAMER_CACHE_MS = 1_500;

export function invalidateBeamerCache(): void {
  globalBeamer.foresightBeamerCache = undefined;
}

function tenderPoint(tender: { latitude: number | null; longitude: number | null; nutsCodes: string[] }): GeoPoint | null {
  if (tender.latitude != null && tender.longitude != null) return { lat: tender.latitude, lng: tender.longitude };
  return pointOfNuts(primaryNuts(tender.nutsCodes));
}

export async function buildBeamerStats(): Promise<BeamerStats> {
  const event = await findCurrentEvent();
  const eventKey = event ? `${event.id}:${event.status}` : "none";
  const cached = globalBeamer.foresightBeamerCache;
  if (cached && cached.eventKey === eventKey && Date.now() - cached.at < BEAMER_CACHE_MS) return cached.value;

  const value = event ? await computeBeamerStats(event) : emptyBeamer();
  globalBeamer.foresightBeamerCache = { at: Date.now(), eventKey, value };
  return value;
}

function emptyBeamer(): BeamerStats {
  return {
    event: null,
    counts: { joined: 0, analyzed: 0, matches: 0 },
    participants: [],
    edges: [],
    tenders: [],
    activity: [],
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Anonymisierter Beamer-Eintrag: nur Label, Kategorien, auf 0,1° gerundeter Ort, Status, Trefferzahl, Beitrittszeit.
 * Keine Namen, Websites, Adressen, Städte oder IDs.
 */
export function toBeamerParticipant(
  row: Pick<ParticipantRow, "anonNumber" | "company" | "pipeline" | "joinedAt">,
): BeamerStats["participants"][number] {
  const pipeline = toPipelineStatus(row.company, row.pipeline);
  const point = companyPoint(row.company);
  return {
    anonLabel: anonLabel(row.anonNumber),
    categories: categoriesOf(row.company),
    point: point ? roundPoint(point) : null,
    status: pipeline.status,
    matchCount: pipeline.matchCount,
    joinedAt: row.joinedAt.toISOString(),
  };
}

async function computeBeamerStats(event: PresentationEventRecord): Promise<BeamerStats> {
  const db = getDatabase();
  const rows = (await loadParticipants(event.id)).filter((row) => !row.excluded);
  const labelByCompany = new Map<string, string>();
  const labelByParticipant = new Map<string, string>();

  const participants = rows.map((row) => {
    labelByParticipant.set(row.participantId, anonLabel(row.anonNumber));
    if (row.company) labelByCompany.set(row.company.id, anonLabel(row.anonNumber));
    return toBeamerParticipant(row);
  });

  // Top-3-Treffer je Teilnehmer mit Score >= MATCH_THRESHOLD (eine Abfrage, Fensterfunktion)
  const companyIds = [...labelByCompany.keys()];
  const ranked = companyIds.length
    ? db
        .select({
          companyId: matches.companyId,
          tenderId: matches.tenderId,
          score: matches.score,
          rank: sql<number>`row_number() over (partition by ${matches.companyId} order by ${matches.score} desc, ${matches.updatedAt} desc)`.as(
            "rank",
          ),
        })
        .from(matches)
        .where(and(inArray(matches.companyId, companyIds), sql`${matches.score} >= ${MATCH_THRESHOLD}`))
        .as("ranked")
    : null;
  const edgeRows = ranked
    ? await db
        .select({ companyId: ranked.companyId, tenderId: ranked.tenderId, score: ranked.score })
        .from(ranked)
        .where(sql`${ranked.rank} <= ${EDGES_PER_PARTICIPANT}`)
    : [];

  const edges = edgeRows.flatMap((edge) => {
    const label = labelByCompany.get(edge.companyId);
    return label ? [{ anonLabel: label, tenderId: edge.tenderId, strong: edge.score >= STRONG_SCORE }] : [];
  });

  // Ausschreibungen: alle aus den Kanten + die neuesten offenen als Kontext für die Karte
  const edgeTenderIds = [...new Set(edges.map((edge) => edge.tenderId))];
  const tenderColumns = {
    id: tenders.id,
    title: tenders.title,
    cpvCodes: tenders.cpvCodes,
    nutsCodes: tenders.nutsCodes,
    latitude: tenders.latitude,
    longitude: tenders.longitude,
  };
  const [edgeTenders, contextTenders] = await Promise.all([
    edgeTenderIds.length ? db.select(tenderColumns).from(tenders).where(inArray(tenders.id, edgeTenderIds)) : [],
    db
      .select(tenderColumns)
      .from(tenders)
      .where(or(isNull(tenders.deadline), gt(tenders.deadline, new Date())))
      .orderBy(desc(tenders.publishedAt))
      .limit(CONTEXT_TENDERS),
  ]);
  const tenderMap = new Map([...contextTenders, ...edgeTenders].map((tender) => [tender.id, tender]));
  const beamerTenders = [...tenderMap.values()].map((tender) => {
    const nuts = primaryNuts(tender.nutsCodes);
    return {
      id: tender.id,
      title: tender.title,
      category: categoryOfTender({ cpvCodes: tender.cpvCodes, title: tender.title }),
      nuts,
      point: tenderPoint(tender),
    };
  });

  const participantIds = [...labelByParticipant.keys()];
  const activityRows = participantIds.length
    ? await db
        .select({
          id: eventActivity.id,
          at: eventActivity.at,
          kind: eventActivity.kind,
          participantId: eventActivity.participantId,
          count: eventActivity.count,
        })
        .from(eventActivity)
        .where(and(eq(eventActivity.eventId, event.id), inArray(eventActivity.participantId, participantIds)))
        .orderBy(desc(eventActivity.at))
        .limit(MAX_ACTIVITY)
    : [];

  const activity = activityRows.flatMap((row) => {
    const label = labelByParticipant.get(row.participantId);
    const kind = row.kind === "joined" || row.kind === "profiled" || row.kind === "matched" ? row.kind : "error";
    return label ? [{ id: row.id, at: row.at.toISOString(), kind, anonLabel: label, count: row.count ?? null }] : [];
  }) satisfies BeamerStats["activity"];

  return {
    event: { id: event.id, title: event.title, status: toEventContract(event).status, joinUrl: joinUrlFor(event.joinToken) },
    counts: {
      joined: participants.length,
      analyzed: participants.filter((p) => p.status === "analyzing" || p.status === "matching" || p.status === "done").length,
      matches: participants.reduce((sum, p) => sum + p.matchCount, 0),
    },
    participants,
    edges,
    tenders: beamerTenders,
    activity,
    generatedAt: new Date().toISOString(),
  };
}

/* ───────── Systemstatus ───────── */

export async function buildSystemStatus(): Promise<SystemStatus> {
  const env = getServerEnv();
  const db = getDatabase();
  let database = true;
  let tenderCount = 0;
  let activeSessions = 0;
  let lastImportAt: Date | null = null;
  let lastImportError: { at: Date | null; message: string | null } = { at: null, message: null };

  try {
    const [tenderRow, sessionRow, lastOk, lastFailed] = await Promise.all([
      db.select({ value: count() }).from(tenders).where(or(isNull(tenders.deadline), gt(tenders.deadline, new Date()))),
      db.select({ value: count() }).from(sessions).where(gt(sessions.expiresAt, new Date())),
      db
        .select({ at: importRuns.finishedAt })
        .from(importRuns)
        .where(eq(importRuns.status, "completed"))
        .orderBy(desc(importRuns.finishedAt))
        .limit(1),
      db
        .select({ at: importRuns.finishedAt, message: importRuns.errorMessage })
        .from(importRuns)
        .where(eq(importRuns.status, "failed"))
        .orderBy(desc(importRuns.finishedAt))
        .limit(1),
    ]);
    tenderCount = tenderRow[0]?.value ?? 0;
    activeSessions = sessionRow[0]?.value ?? 0;
    lastImportAt = lastOk[0]?.at ?? null;
    lastImportError = { at: lastFailed[0]?.at ?? null, message: lastFailed[0]?.message ?? null };
  } catch {
    database = false;
  }

  const gemini = geminiSnapshot();
  const ted = tedSnapshot();
  const iso = (date: Date | null) => date?.toISOString() ?? null;
  // TED: Speicherwerte seit Prozessstart, sonst aus den Importläufen in der Datenbank
  const tedSuccess = ted.lastSuccessAt ?? lastImportAt;
  const tedErrorAt = ted.lastErrorAt ?? lastImportError.at;

  return {
    database,
    gemini: {
      configured: isGeminiConfigured(),
      model: env.GEMINI_MODEL,
      lastSuccessAt: iso(gemini.lastSuccessAt),
      lastErrorAt: iso(gemini.lastErrorAt),
      lastError: gemini.lastError,
      callsLastHour: gemini.callsLastHour,
      maxCallsPerHour: env.GEMINI_MAX_CALLS_PER_HOUR,
      queueLength: geminiQueue().pending + matchingQueueLength(),
    },
    ted: {
      lastSuccessAt: iso(tedSuccess),
      lastErrorAt: iso(tedErrorAt),
      lastError: ted.lastError ?? lastImportError.message,
      tenders: tenderCount,
      lastImportAt: iso(lastImportAt),
    },
    sessions: { active: activeSessions, max: env.MAX_ACTIVE_SESSIONS },
    generatedAt: new Date().toISOString(),
  };
}
