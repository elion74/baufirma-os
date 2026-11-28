import { eq, inArray } from "drizzle-orm";
import { getDatabase } from "@/shared/db/client";
import { importRuns, tenders } from "@/shared/db/schema";
import { buildGermanConstructionQuery, searchTedNotices } from "./client";
import { normalizeTedNotice } from "./normalize";

export type TedImportResult = {
  runId: string;
  fetchedCount: number;
  insertedCount: number;
  updatedCount: number;
};

export async function importTedNotices(options: {
  userId: string;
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
    const normalized = response.notices.map(normalizeTedNotice);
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

    return result;
  } catch (error) {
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
