import { and, count, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { recordTedResult } from "@/shared/ai/metrics";
import { getServerEnv } from "@/shared/config/env";
import { getDatabase } from "@/shared/db/client";
import { importRuns, tenders } from "@/shared/db/schema";
import { pointOfTenderNuts } from "@/shared/geo";
import { buildGermanConstructionQuery, searchTedNotices, TedUnavailableError } from "./client";
import { normalizeTedNotice } from "./normalize";

export type TedImportResult = {
  runId: string;
  fetchedCount: number;
  insertedCount: number;
  updatedCount: number;
};

export async function importTedNotices(options: {
  userId: string | null;
  limit?: number;
}): Promise<TedImportResult> {
  const query = buildGermanConstructionQuery();
  const [run] = await getDatabase()
    .insert(importRuns)
    .values({ requestedByUserId: options.userId, status: "running", query })
    .returning();

  if (!run) {
    throw new Error("Importlauf konnte nicht angelegt werden.");
  }

  try {
    const { response } = await searchTedNotices({ limit: options.limit, query });
    // Kartenpunkt = Mittelpunkt der NUTS-Region (TED liefert keinen genaueren Ort)
    // TED liefert dieselbe Bekanntmachung gelegentlich doppelt in einer Seite → nach Nummer zusammenfassen
    const unique = new Map(response.notices.map((notice) => [notice["publication-number"], notice]));
    const normalized = [...unique.values()].map((notice) => {
      const tender = normalizeTedNotice(notice);
      const point = pointOfTenderNuts(tender.nutsCodes);
      return { ...tender, latitude: point?.lat ?? null, longitude: point?.lng ?? null };
    });
    const publicationNumbers = normalized.map((notice) => notice.publicationNumber);
    const existing = publicationNumbers.length
      ? await getDatabase()
          .select({ publicationNumber: tenders.publicationNumber })
          .from(tenders)
          .where(inArray(tenders.publicationNumber, publicationNumbers))
      : [];
    const existingNumbers = new Set(existing.map((item) => item.publicationNumber));
    const now = new Date();

    await getDatabase().transaction(async (transaction) => {
      for (const tender of normalized) {
        await transaction
          .insert(tenders)
          .values(tender)
          .onConflictDoUpdate({
            target: tenders.publicationNumber,
            set: {
              title: tender.title,
              description: tender.description,
              buyerName: tender.buyerName,
              cpvCodes: tender.cpvCodes,
              nutsCodes: tender.nutsCodes,
              latitude: tender.latitude,
              longitude: tender.longitude,
              countryCode: tender.countryCode,
              deadline: tender.deadline,
              publishedAt: tender.publishedAt,
              sourceUrl: tender.sourceUrl,
              rawData: tender.rawData,
              updatedAt: now,
            },
          });
      }
    });

    const updatedCount = normalized.filter((notice) =>
      existingNumbers.has(notice.publicationNumber),
    ).length;
    const result = {
      runId: run.id,
      fetchedCount: normalized.length,
      insertedCount: normalized.length - updatedCount,
      updatedCount,
    };

    await getDatabase()
      .update(importRuns)
      .set({
        status: "completed",
        fetchedCount: result.fetchedCount,
        insertedCount: result.insertedCount,
        updatedCount: result.updatedCount,
        finishedAt: new Date(),
      })
      .where(eq(importRuns.id, run.id));

    recordTedResult(null);
    return result;
  } catch (error) {
    recordTedResult(error instanceof TedUnavailableError ? error.message : "TED-Import fehlgeschlagen.");
    await getDatabase()
      .update(importRuns)
      .set({
        status: "failed",
        errorMessage: error instanceof Error ? error.message.slice(0, 2_000) : "Unbekannter Fehler",
        finishedAt: new Date(),
      })
      .where(eq(importRuns.id, run.id));
    throw error;
  }
}

/* ───────── Serialisierung (eine App-Instanz) ───────── */

type ImportState = { inFlight?: Promise<TedImportResult> };
const globalImport = globalThis as typeof globalThis & { foresightTedImport?: ImportState };

function importState(): ImportState {
  globalImport.foresightTedImport ??= {};
  return globalImport.foresightTedImport;
}

/** Läuft gerade ein Import, warten alle Aufrufer auf denselben – TED wird nie parallel abgefragt. */
export function importTedNoticesSerialized(options: { userId: string | null; limit?: number }): Promise<TedImportResult> {
  const state = importState();
  state.inFlight ??= importTedNotices({ userId: options.userId, limit: options.limit }).finally(() => {
    state.inFlight = undefined;
  });
  return state.inFlight;
}

export function isTedImportRunning(): boolean {
  return Boolean(importState().inFlight);
}

/** Letzter erfolgreicher Import innerhalb von `withinMs` (für manuelle Imports: kein erneuter Abruf nötig) */
export async function findRecentImport(withinMs: number): Promise<TedImportResult | null> {
  const [run] = await getDatabase()
    .select()
    .from(importRuns)
    .where(and(eq(importRuns.status, "completed"), gt(importRuns.finishedAt, new Date(Date.now() - withinMs))))
    .orderBy(desc(importRuns.finishedAt))
    .limit(1);
  return run
    ? { runId: run.id, fetchedCount: run.fetchedCount, insertedCount: run.insertedCount, updatedCount: run.updatedCount }
    : null;
}

export async function countOpenTenders(): Promise<number> {
  const [row] = await getDatabase()
    .select({ value: count() })
    .from(tenders)
    .where(or(isNull(tenders.deadline), gt(tenders.deadline, new Date())));
  return row?.value ?? 0;
}

export class NoTendersError extends Error {
  constructor() {
    super("Es konnten keine Ausschreibungen von TED geladen werden. Bitte in einem Moment erneut versuchen.");
    this.name = "NoTendersError";
  }
}

/**
 * Stellt sicher, dass offene Ausschreibungen vorhanden sind. Importiert nur, wenn der Bestand leer ist oder der
 * letzte erfolgreiche Import älter als TED_REFRESH_HOURS ist. Global serialisiert: 100 Teilnehmer lösen höchstens
 * einen Import aus. Schlägt ein Auffrischen fehl, wird mit dem vorhandenen Bestand weitergearbeitet.
 */
export async function ensureTenders(userId: string | null): Promise<void> {
  const refreshMs = getServerEnv().TED_REFRESH_HOURS * 60 * 60_000;
  const [openCount, recent] = await Promise.all([countOpenTenders(), findRecentImport(refreshMs)]);
  if (openCount > 0 && recent) return;

  try {
    await importTedNoticesSerialized({ userId });
  } catch (error) {
    console.warn("[ted] Import fehlgeschlagen:", error instanceof TedUnavailableError ? error.message : "unbekannter Fehler");
  }
  if ((await countOpenTenders()) === 0) throw new NoTendersError();
}

/** Nach einem Neustart: abgebrochene Importläufe als fehlgeschlagen markieren */
export async function recoverInterruptedImports(): Promise<number> {
  const rows = await getDatabase()
    .update(importRuns)
    .set({ status: "failed", errorMessage: "Unterbrochen (Server-Neustart).", finishedAt: new Date() })
    .where(eq(importRuns.status, "running"))
    .returning({ id: importRuns.id });
  return rows.length;
}
