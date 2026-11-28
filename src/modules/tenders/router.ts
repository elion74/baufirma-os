import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  tedImportInputSchema,
  tedImportResultSchema,
  tenderListInputSchema,
  tenderSchema,
} from "@/shared/contracts";
import { createTRPCRouter, limitedProcedure, protectedProcedure } from "@/shared/api/trpc";
import { importTedNotices } from "./integrations/ted/import-service";
import { toTenderContract } from "./mapper";
import { findTenderById, listTenders } from "./repository";

export const tenderRouter = createTRPCRouter({
  importFromTed: limitedProcedure({ max: 3, windowMinutes: 10 })
    .input(tedImportInputSchema)
    .output(tedImportResultSchema)
    .mutation(({ ctx, input }) =>
      importTedNotices({ userId: ctx.session.userId, limit: input.limit }),
    ),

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
