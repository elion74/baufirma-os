import { TRPCError } from "@trpc/server";
import {
  companyAiProfileSchema,
  companyInputSchema,
  companySchema,
} from "@/shared/contracts";
import { createTRPCRouter, limitedProcedure, protectedProcedure } from "@/shared/api/trpc";
import { MissingGeminiKeyError } from "@/shared/ai/gemini";
import { generateCompanyProfile } from "./ai-profile-service";
import { toCompanyContract } from "./mapper";
import {
  findCompanyByUserId,
  updateCompanyAiProfile,
  upsertCompanyForUser,
} from "./repository";

export const companyRouter = createTRPCRouter({
  get: protectedProcedure.output(companySchema.nullable()).query(async ({ ctx }) => {
    const company = await findCompanyByUserId(ctx.session.userId);
    return company ? toCompanyContract(company) : null;
  }),

  upsert: protectedProcedure
    .input(companyInputSchema)
    .output(companySchema)
    .mutation(async ({ ctx, input }) => {
      const company = await upsertCompanyForUser(ctx.session.userId, input);
      return toCompanyContract(company);
    }),

  generateAiProfile: limitedProcedure({ max: 5, windowMinutes: 10 })
    .output(companyAiProfileSchema)
    .mutation(async ({ ctx }) => {
      const company = await findCompanyByUserId(ctx.session.userId);
      if (!company) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Zuerst muss ein Unternehmensprofil angelegt werden.",
        });
      }

      try {
        const profile = await generateCompanyProfile(company);
        await updateCompanyAiProfile(company.id, profile);
        return profile;
      } catch (error) {
        if (error instanceof MissingGeminiKeyError) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: error.message });
        }
        throw error;
      }
    }),
});
