import { and, desc, eq } from "drizzle-orm";
import type { z } from "zod";
import type {
  contactInputSchema,
  messageKindSchema,
  updateMessageInputSchema,
} from "@/shared/contracts";
import { getDatabase } from "@/shared/db/client";
import {
  companies,
  contacts,
  messages,
  opportunities,
  tenders,
} from "@/shared/db/schema";

type ContactInput = z.infer<typeof contactInputSchema>;
type MessageKind = z.infer<typeof messageKindSchema>;
type UpdateMessageInput = z.infer<typeof updateMessageInputSchema>;

export async function findOpportunityContext(companyId: string, opportunityId: string) {
  const [record] = await getDatabase()
    .select({ opportunity: opportunities, company: companies, tender: tenders })
    .from(opportunities)
    .innerJoin(companies, eq(opportunities.companyId, companies.id))
    .innerJoin(tenders, eq(opportunities.tenderId, tenders.id))
    .where(and(eq(opportunities.id, opportunityId), eq(opportunities.companyId, companyId)))
    .limit(1);

  return record ?? null;
}

export async function listContacts(companyId: string, opportunityId: string) {
  return getDatabase()
    .select({ contact: contacts })
    .from(contacts)
    .innerJoin(opportunities, eq(contacts.opportunityId, opportunities.id))
    .where(
      and(
        eq(opportunities.companyId, companyId),
        eq(opportunities.id, opportunityId),
      ),
    )
    .orderBy(desc(contacts.updatedAt));
}

export async function createContact(input: ContactInput) {
  const [contact] = await getDatabase().insert(contacts).values(input).returning();
  if (!contact) {
    throw new Error("Kontakt konnte nicht gespeichert werden.");
  }
  return contact;
}

export async function listMessages(companyId: string, opportunityId: string) {
  return getDatabase()
    .select({ message: messages })
    .from(messages)
    .innerJoin(opportunities, eq(messages.opportunityId, opportunities.id))
    .where(
      and(
        eq(opportunities.companyId, companyId),
        eq(opportunities.id, opportunityId),
      ),
    )
    .orderBy(desc(messages.updatedAt));
}

export async function createGeneratedMessage(input: {
  opportunityId: string;
  kind: MessageKind;
  subject: string | null;
  body: string;
  model: string;
}) {
  const [message] = await getDatabase().insert(messages).values(input).returning();
  if (!message) {
    throw new Error("Nachricht konnte nicht gespeichert werden.");
  }
  return message;
}

export async function updateMessage(companyId: string, input: UpdateMessageInput) {
  const [message] = await getDatabase()
    .update(messages)
    .set({ subject: input.subject, body: input.body, updatedAt: new Date() })
    .from(opportunities)
    .where(
      and(
        eq(messages.id, input.id),
        eq(messages.opportunityId, opportunities.id),
        eq(opportunities.companyId, companyId),
      ),
    )
    .returning({ message: messages });

  return message?.message ?? null;
}
