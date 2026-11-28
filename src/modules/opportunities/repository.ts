import { and, desc, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import type {
  createOpportunityInputSchema,
  opportunityStatusSchema,
  updateOpportunityInputSchema,
} from "@/shared/contracts";
import { getDatabase } from "@/shared/db/client";
import { opportunities, tenders } from "@/shared/db/schema";

type CreateOpportunityInput = z.infer<typeof createOpportunityInputSchema>;
type UpdateOpportunityInput = z.infer<typeof updateOpportunityInputSchema>;
type OpportunityStatus = z.infer<typeof opportunityStatusSchema>;

export async function listOpportunities(companyId: string) {
  return getDatabase()
    .select({ opportunity: opportunities, tender: tenders })
    .from(opportunities)
    .innerJoin(tenders, eq(opportunities.tenderId, tenders.id))
    .where(eq(opportunities.companyId, companyId))
    .orderBy(desc(opportunities.updatedAt));
}

export async function createOpportunity(
  companyId: string,
  input: CreateOpportunityInput,
) {
  const now = new Date();
  const [opportunity] = await getDatabase()
    .insert(opportunities)
    .values({
      companyId,
      tenderId: input.tenderId,
      notes: input.notes,
    })
    .onConflictDoUpdate({
      target: [opportunities.companyId, opportunities.tenderId],
      // Bestehende Notizen nie überschreiben: nur übernehmen, wenn neue mitgegeben wurden
      set: { notes: sql`coalesce(excluded.notes, ${opportunities.notes})`, updatedAt: now },
    })
    .returning();

  if (!opportunity) {
    throw new Error("Chance konnte nicht gespeichert werden.");
  }

  return opportunity;
}

export async function updateOpportunity(
  companyId: string,
  input: UpdateOpportunityInput,
) {
  const changes: {
    status?: OpportunityStatus;
    notes?: string | null;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (input.status !== undefined) {
    changes.status = input.status;
  }
  if (input.notes !== undefined) {
    changes.notes = input.notes;
  }

  const [opportunity] = await getDatabase()
    .update(opportunities)
    .set(changes)
    .where(and(eq(opportunities.id, input.id), eq(opportunities.companyId, companyId)))
    .returning();

  return opportunity ?? null;
}
