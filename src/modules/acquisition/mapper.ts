import type { z } from "zod";
import type { contactSchema, messageSchema } from "@/shared/contracts";
import type { contacts, messages } from "@/shared/db/schema";

type Contact = typeof contacts.$inferSelect;
type Message = typeof messages.$inferSelect;
type ContactContract = z.infer<typeof contactSchema>;
type MessageContract = z.infer<typeof messageSchema>;

export function toContactContract(contact: Contact): ContactContract {
  return {
    id: contact.id,
    opportunityId: contact.opportunityId,
    name: contact.name,
    email: contact.email,
    phone: contact.phone,
    organisation: contact.organisation,
    createdAt: contact.createdAt.toISOString(),
    updatedAt: contact.updatedAt.toISOString(),
  };
}

export function toMessageContract(message: Message): MessageContract {
  return {
    id: message.id,
    opportunityId: message.opportunityId,
    kind: message.kind as MessageContract["kind"],
    subject: message.subject,
    body: message.body,
    model: message.model,
    createdAt: message.createdAt.toISOString(),
    updatedAt: message.updatedAt.toISOString(),
  };
}
