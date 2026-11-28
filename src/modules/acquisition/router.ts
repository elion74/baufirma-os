import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  contactInputSchema,
  contactSchema,
  generateMessageInputSchema,
  messageSchema,
  updateMessageInputSchema,
} from "@/shared/contracts";
import { MissingGeminiKeyError } from "@/shared/ai/gemini";
import { createTRPCRouter, limitedProcedure, protectedProcedure } from "@/shared/api/trpc";
import { getServerEnv } from "@/shared/config/env";
import { findCompanyByUserId } from "@/modules/company/repository";
import { generateAcquisitionMessage } from "./generation-service";
import { toContactContract, toMessageContract } from "./mapper";
import {
  createContact,
  createGeneratedMessage,
  findOpportunityContext,
  listContacts,
  listMessages,
  updateMessage,
} from "./repository";

async function requireCompany(userId: string) {
  const company = await findCompanyByUserId(userId);
  if (!company) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Unternehmen fehlt." });
  }
  return company;
}

async function requireOpportunity(companyId: string, opportunityId: string) {
  const context = await findOpportunityContext(companyId, opportunityId);
  if (!context) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Chance nicht gefunden." });
  }
  return context;
}

export const acquisitionRouter = createTRPCRouter({
  contacts: protectedProcedure
    .input(z.object({ opportunityId: z.string().uuid() }))
    .output(z.array(contactSchema))
    .query(async ({ ctx, input }) => {
      const company = await requireCompany(ctx.session.userId);
      await requireOpportunity(company.id, input.opportunityId);
      return (await listContacts(company.id, input.opportunityId)).map(({ contact }) =>
        toContactContract(contact),
      );
    }),

  createContact: protectedProcedure
    .input(contactInputSchema)
    .output(contactSchema)
    .mutation(async ({ ctx, input }) => {
      const company = await requireCompany(ctx.session.userId);
      await requireOpportunity(company.id, input.opportunityId);
      return toContactContract(await createContact(input));
    }),

  messages: protectedProcedure
    .input(z.object({ opportunityId: z.string().uuid() }))
    .output(z.array(messageSchema))
    .query(async ({ ctx, input }) => {
      const company = await requireCompany(ctx.session.userId);
      await requireOpportunity(company.id, input.opportunityId);
      return (await listMessages(company.id, input.opportunityId)).map(({ message }) =>
        toMessageContract(message),
      );
    }),

  generateMessage: limitedProcedure({ max: 10, windowMinutes: 10 })
    .input(generateMessageInputSchema)
    .output(messageSchema)
    .mutation(async ({ ctx, input }) => {
      const company = await requireCompany(ctx.session.userId);
      const context = await requireOpportunity(company.id, input.opportunityId);
      try {
        const generated = await generateAcquisitionMessage({
          company: context.company,
          tender: context.tender,
          kind: input.kind,
        });
        return toMessageContract(
          await createGeneratedMessage({
            opportunityId: input.opportunityId,
            kind: input.kind,
            ...generated,
            model: getServerEnv().GEMINI_MODEL,
          }),
        );
      } catch (error) {
        if (error instanceof MissingGeminiKeyError) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: error.message });
        }
        throw error;
      }
    }),

  updateMessage: protectedProcedure
    .input(updateMessageInputSchema)
    .output(messageSchema)
    .mutation(async ({ ctx, input }) => {
      const company = await requireCompany(ctx.session.userId);
      const message = await updateMessage(company.id, input);
      if (!message) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Nachricht nicht gefunden." });
      }
      return toMessageContract(message);
    }),
});
