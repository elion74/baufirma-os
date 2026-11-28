import { desc, eq, gt, isNull, or } from "drizzle-orm";
import { getDatabase } from "@/shared/db/client";
import { tenders, type Tender } from "@/shared/db/schema";

export async function listTenders(options: {
  limit: number;
  offset: number;
  onlyOpen: boolean;
}): Promise<Tender[]> {
  const query = getDatabase()
    .select()
    .from(tenders)
    .orderBy(desc(tenders.publishedAt), desc(tenders.createdAt))
    .limit(options.limit)
    .offset(options.offset);

  if (!options.onlyOpen) {
    return query;
  }

  return query.where(or(isNull(tenders.deadline), gt(tenders.deadline, new Date())));
}

export async function findTenderById(id: string): Promise<Tender | null> {
  const [tender] = await getDatabase()
    .select()
    .from(tenders)
    .where(eq(tenders.id, id))
    .limit(1);

  return tender ?? null;
}
