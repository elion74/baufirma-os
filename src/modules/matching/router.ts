import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  matchSchema,
  runMatchingInputSchema,
  runMatchingResultSchema,
} from "@/shared/contracts";
import { MissingGeminiKeyError } from "@/shared/ai/gemini";
import { createTRPCRouter, limitedProcedure, protectedProcedure } from "@/shared/api/trpc";
import { findCompanyByUserId } from "@/modules/company/repository";
import { toMatchContract } from "./mapper";
import { listMatches, runMatching } from "./service";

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

export const matchingRouter = createTRPCRouter({
  list: protectedProcedure.output(z.array(matchSchema)).query(async ({ ctx }) => {
    const company = await requireCompany(ctx.session.userId);
    return (await listMatches(company.id)).map(toMatchContract);
  }),

  run: limitedProcedure({ max: 3, windowMinutes: 10 })
    .input(runMatchingInputSchema)
    .output(runMatchingResultSchema)
    .mutation(async ({ ctx, input }) => {
      const company = await requireCompany(ctx.session.userId);
      try {
        const records = await runMatching({ company, ...input });
        return { evaluated: records.length, matches: records.map(toMatchContract) };
      } catch (error) {
        if (error instanceof MissingGeminiKeyError) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: error.message });
        }
        throw error;
      }
    }),
});
