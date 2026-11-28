import { TRPCError } from "@trpc/server";
import {
  companyAiProfileSchema,
  companyInputSchema,
  companySchema,
  pipelineStatusSchema,
} from "@/shared/contracts";
import { createTRPCRouter, limitedProcedure, protectedProcedure } from "@/shared/api/trpc";
import { MissingGeminiKeyError } from "@/shared/ai/gemini";
import { geocodeGermanLocation } from "@/shared/geo";
import { runProfileJob } from "@/modules/matching/jobs";
import { findPipeline, toPipelineStatus } from "@/modules/matching/pipeline";
import { toCompanyContract } from "./mapper";
import { findCompanyByUserId, upsertCompanyForUser } from "./repository";

export const companyRouter = createTRPCRouter({
  get: protectedProcedure.output(companySchema.nullable()).query(async ({ ctx }) => {
    const company = await findCompanyByUserId(ctx.session.userId);
    return company ? toCompanyContract(company) : null;
  }),

  upsert: protectedProcedure
    .input(companyInputSchema)
    .output(companySchema)
    .mutation(async ({ ctx, input }) => {
      // Ohne Koordinaten offline über PLZ/Ort geokodieren (GeoNames); unbekannt bleibt null
      const point =
        input.latitude === null || input.longitude === null
          ? geocodeGermanLocation({ postalCode: input.postalCode, city: input.city })
          : null;
      const company = await upsertCompanyForUser(
        ctx.session.userId,
        point ? { ...input, latitude: point.lat, longitude: point.lng } : input,
      );
      return toCompanyContract(company);
    }),

  /** Status von KI-Profil und Matching des eigenen Unternehmens (Polling durch das Frontend) */
  pipelineStatus: protectedProcedure.output(pipelineStatusSchema).query(async ({ ctx }) => {
    const company = await findCompanyByUserId(ctx.session.userId);
    return toPipelineStatus(company, company ? await findPipeline(company.id) : null);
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
        return await runProfileJob(company);
      } catch (error) {
        if (error instanceof MissingGeminiKeyError) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: error.message });
        }
        throw error;
      }
    }),
});
