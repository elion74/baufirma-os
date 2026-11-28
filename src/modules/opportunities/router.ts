import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  createOpportunityInputSchema,
  opportunitySchema,
  updateOpportunityInputSchema,
} from "@/shared/contracts";
import { createTRPCRouter, protectedProcedure } from "@/shared/api/trpc";
import { findCompanyByUserId } from "@/modules/company/repository";
import { findTenderById } from "@/modules/tenders/repository";
import { toOpportunityContract } from "./mapper";
import {
  createOpportunity,
  listOpportunities,
  updateOpportunity,
} from "./repository";

async function requireCompany(userId: string) {
  const company = await findCompanyByUserId(userId);
  if (!company) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Zuerst muss ein Unternehmensprofil angelegt werden.",
    });
  }
  return company;
}

export const opportunityRouter = createTRPCRouter({
  list: protectedProcedure
    .output(z.array(opportunitySchema))
    .query(async ({ ctx }) => {
      const company = await requireCompany(ctx.session.userId);
      const records = await listOpportunities(company.id);
      return records.map(({ opportunity, tender }) =>
        toOpportunityContract(opportunity, tender),
      );
    }),

  create: protectedProcedure
    .input(createOpportunityInputSchema)
    .output(opportunitySchema)
    .mutation(async ({ ctx, input }) => {
      const company = await requireCompany(ctx.session.userId);
      if (!(await findTenderById(input.tenderId))) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Ausschreibung nicht gefunden.",
        });
      }
      const opportunity = await createOpportunity(company.id, input);
      return toOpportunityContract(opportunity);
    }),

  update: protectedProcedure
    .input(updateOpportunityInputSchema)
    .output(opportunitySchema)
    .mutation(async ({ ctx, input }) => {
      const company = await requireCompany(ctx.session.userId);
      const opportunity = await updateOpportunity(company.id, input);
      if (!opportunity) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Chance nicht gefunden." });
      }
      return toOpportunityContract(opportunity);
    }),
});
