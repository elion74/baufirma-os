import { z } from "zod";
import { eventResolveSchema } from "@/shared/contracts";
import { createTRPCRouter, publicProcedure } from "@/shared/api/trpc";
import { RateLimiter } from "@/shared/api/rate-limit";
import { TRPCError } from "@trpc/server";
import { resolveEvent } from "./service";

/** gegen Durchprobieren von Tokens: 60 Abfragen je IP und Minute */
const resolveLimiter = new RateLimiter(60, 60_000);

export const eventRouter = createTRPCRouter({
  resolve: publicProcedure
    .input(z.object({ token: z.string().max(128) }))
    .output(eventResolveSchema)
    .query(async ({ ctx, input }) => {
      if (resolveLimiter.take(ctx.ip) > 0) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Zu viele Anfragen. Bitte kurz warten." });
      }
      return resolveEvent(input.token);
    }),
});
