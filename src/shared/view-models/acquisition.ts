import { z } from "zod";
import { Id, IsoDateTime } from "./common";
import { Match } from "./opportunities";

/** = Backend-Vertrag (src/shared/contracts/opportunity.ts) */
export const OpportunityStatus = z.enum(["interesting", "reviewing", "contacted", "offer_created", "won", "lost"]);
export type OpportunityStatus = z.infer<typeof OpportunityStatus>;

export const Note = z.object({ id: Id, body: z.string().min(1), createdAt: IsoDateTime });
export type Note = z.infer<typeof Note>;

/** Kontakte stammen ausschließlich aus Nutzereingaben */
export const Contact = z.object({
  id: Id,
  name: z.string().min(1),
  role: z.string().nullable(),
  email: z.string().email().nullable(),
  phone: z.string().nullable(),
  /** Organisation des Kontakts (Backend-Feld `organisation`). Optional. */
  organisation: z.string().nullable().optional(),
});
export type Contact = z.infer<typeof Contact>;

export const Deadline = z.object({
  id: Id,
  label: z.string(),
  dueAt: IsoDateTime,
  source: z.enum(["tender", "user"]),
});
export type Deadline = z.infer<typeof Deadline>;

export const ChecklistItem = z.object({ id: Id, label: z.string(), done: z.boolean() });
export type ChecklistItem = z.infer<typeof ChecklistItem>;

export const Opportunity = z.object({
  id: Id,
  matchId: Id,
  match: Match,
  status: OpportunityStatus,
  position: z.number(),
  notes: z.array(Note),
  contacts: z.array(Contact),
  deadlines: z.array(Deadline),
  checklist: z.array(ChecklistItem).nullable(),
  coverLetterId: Id.nullable(),
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
});
export type Opportunity = z.infer<typeof Opportunity>;
