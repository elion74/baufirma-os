/**
 * Prozedur-Katalog: die einzige Stelle, die Pfad → (Typ, Input, Output) festlegt.
 * Elion kann die tRPC-Router exakt daraus bauen: `.input(p.input).output(p.output)`.
 * Das Frontend typisiert Hooks und Mock-Handler gegen diesen Katalog.
 * Pfade entsprechen tRPC-Pfaden ("router.procedure").
 */
import { z } from "zod";
import { Id } from "./common";
import { SessionState } from "./session";
import { CompanyInput, CompanyProfile, CompanyUpdate } from "./company";
import { CoverLetter, ImportRun, Match, MatchFilters, MatchList, MatchingState } from "./opportunities";
import { ChecklistItem, Contact, Deadline, Note, Opportunity, OpportunityStatus } from "./acquisition";
import { PublicStats } from "./presentation";

const q = <I extends z.ZodType, O extends z.ZodType>(input: I, output: O) => ({
  type: "query" as const,
  input,
  output,
});
const m = <I extends z.ZodType, O extends z.ZodType>(input: I, output: O) => ({
  type: "mutation" as const,
  input,
  output,
});
const none = z.void();
const byId = z.object({ id: Id });

export const procedures = {
  "session.get": q(none, SessionState),
  "session.create": m(none, SessionState),

  "company.create": m(CompanyInput, z.object({ companyId: Id })),
  "company.get": q(none, CompanyProfile.nullable()),
  "company.update": m(CompanyUpdate, CompanyProfile),

  "opportunities.listMatches": q(MatchFilters, MatchList),
  "opportunities.getMatch": q(byId, Match),
  "opportunities.runMatching": m(none, MatchingState),

  "imports.latest": q(none, ImportRun.nullable()),
  "imports.trigger": m(none, ImportRun),

  "coverLetter.get": q(z.object({ matchId: Id }), CoverLetter.nullable()),
  "coverLetter.generate": m(z.object({ matchId: Id }), CoverLetter),
  "coverLetter.save": m(z.object({ id: Id, body: z.string().max(20000) }), CoverLetter),

  "acquisition.list": q(none, z.array(Opportunity)),
  "acquisition.get": q(byId, Opportunity),
  "acquisition.createFromMatch": m(z.object({ matchId: Id }), Opportunity),
  "acquisition.move": m(z.object({ id: Id, status: OpportunityStatus, position: z.number() }), Opportunity),
  "acquisition.setOutcome": m(z.object({ id: Id, outcome: z.enum(["won", "lost"]).nullable() }), Opportunity),
  "acquisition.addNote": m(z.object({ id: Id, body: z.string().min(1).max(4000) }), Note),
  "acquisition.addContact": m(Contact.omit({ id: true }).extend({ opportunityId: Id }), Contact),
  "acquisition.addDeadline": m(Deadline.omit({ id: true, source: true }).extend({ opportunityId: Id }), Deadline),
  "acquisition.generateChecklist": m(byId, z.array(ChecklistItem)),
  "acquisition.toggleChecklistItem": m(z.object({ id: Id, itemId: Id, done: z.boolean() }), ChecklistItem),

  "presentation.stats": q(none, PublicStats),
} as const;

export type Procedures = typeof procedures;
export type ProcedurePath = keyof Procedures;
export type QueryPath = {
  [K in ProcedurePath]: Procedures[K]["type"] extends "query" ? K : never;
}[ProcedurePath];
export type MutationPath = {
  [K in ProcedurePath]: Procedures[K]["type"] extends "mutation" ? K : never;
}[ProcedurePath];
export type ProcInput<P extends ProcedurePath> = z.input<Procedures[P]["input"]>;
export type ProcOutput<P extends ProcedurePath> = z.output<Procedures[P]["output"]>;
