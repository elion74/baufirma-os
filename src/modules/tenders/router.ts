import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  tedImportInputSchema,
  tedImportResultSchema,
  tenderListInputSchema,
  tenderSchema,
} from "@/shared/contracts";
import { createTRPCRouter, limitedProcedure, protectedProcedure } from "@/shared/api/trpc";
import { TedUnavailableError } from "./integrations/ted/client";
import { findRecentImport, importTedNoticesSerialized } from "./integrations/ted/import-service";
import { toTenderContract } from "./mapper";
import { findTenderById, listTenders } from "./repository";

export const tenderRouter = createTRPCRouter({
  importFromTed: limitedProcedure({ max: 3, windowMinutes: 10 })
    .input(tedImportInputSchema)
    .output(tedImportResultSchema)
    .mutation(async ({ ctx, input }) => {
      // Viele Teilnehmer gleichzeitig: ein frischer Import (< 10 min) wird geteilt, laufende Importe ebenfalls
      const recent = await findRecentImport(10 * 60_000);
      if (recent) return recent;
      try {
        return await importTedNoticesSerialized({ userId: ctx.session.userId, limit: input.limit });
      } catch (error) {
        if (error instanceof TedUnavailableError) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: error.message });
        }
        throw error;
      }
    }),

  list: protectedProcedure
    .input(tenderListInputSchema)
    .output(z.array(tenderSchema))
    .query(async ({ input }) => {
      const records = await listTenders(input);
      return records.map(toTenderContract);
    }),

  byId: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .output(tenderSchema)
    .query(async ({ input }) => {
      const tender = await findTenderById(input.id);
      if (!tender) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Ausschreibung nicht gefunden." });
      }
      return toTenderContract(tender);
    }),
});
