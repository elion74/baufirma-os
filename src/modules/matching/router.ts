import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  matchSchema,
  pipelineStatusSchema,
  runMatchingInputSchema,
  runMatchingResultSchema,
} from "@/shared/contracts";
import { getGeminiClient, MissingGeminiKeyError } from "@/shared/ai/gemini";
import { createTRPCRouter, limitedProcedure, protectedProcedure } from "@/shared/api/trpc";
import { findCompanyByUserId } from "@/modules/company/repository";
import { runMatchingNow, startMatchingJob } from "./jobs";
import { toMatchContract } from "./mapper";
import { listMatches } from "./service";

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

function requireGemini() {
  try {
    getGeminiClient();
  } catch (error) {
    if (error instanceof MissingGeminiKeyError) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: error.message });
    }
    throw error;
  }
}

export const matchingRouter = createTRPCRouter({
  list: protectedProcedure.output(z.array(matchSchema)).query(async ({ ctx }) => {
    const company = await requireCompany(ctx.session.userId);
    return (await listMatches(company.id)).map(toMatchContract);
  }),

  /** Synchrones Matching (bestehender Ablauf). Für die Live-Präsentation besser `autoStart`. */
  run: limitedProcedure({ max: 3, windowMinutes: 10 })
    .input(runMatchingInputSchema)
    .output(runMatchingResultSchema)
    .mutation(async ({ ctx, input }) => {
      const company = await requireCompany(ctx.session.userId);
      requireGemini();
      const run = await runMatchingNow(company, input);
      return { evaluated: run.evaluated, matches: run.stored.map(toMatchContract) };
    }),

  /**
   * Startet asynchron TED-Import (falls nötig) und Matching. Antwortet sofort mit dem Pipeline-Status;
   * Fortschritt über `company.pipelineStatus`. Läuft bereits ein Job, wird kein zweiter gestartet.
   */
  autoStart: limitedProcedure({ max: 5, windowMinutes: 10 })
    .input(z.object({ limit: z.number().int().min(1).max(20).default(10) }).default({ limit: 10 }))
    .output(pipelineStatusSchema)
    .mutation(async ({ ctx, input }) => {
      const company = await requireCompany(ctx.session.userId);
      requireGemini();
      return (await startMatchingJob(company, { limit: input.limit })).status;
    }),
});
