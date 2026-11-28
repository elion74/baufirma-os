import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { readSessionToken } from "@/modules/auth/cookies";
import { findActiveSession } from "@/modules/auth/session-service";
import type { Session } from "@/shared/db/schema";
import { formatWait, RateLimiter } from "./rate-limit";

export type TRPCContext = {
  session: Session | null;
};

export async function createTRPCContext(request: Request): Promise<TRPCContext> {
  const token = readSessionToken(request);
  return {
    session: token ? await findActiveSession(token) : null,
  };
}

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
});

export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Eine gültige Browser-Session ist erforderlich.",
    });
  }

  return next({
    ctx: {
      ...ctx,
      session: ctx.session,
    },
  });
});

/**
 * Geschützte Prozedur mit Limit pro Session für teure Aktionen (Gemini, TED).
 * Jeder Aufruf von `limitedProcedure` erhält einen eigenen Zähler.
 */
export function limitedProcedure(options: { max: number; windowMinutes: number }) {
  const limiter = new RateLimiter(options.max, options.windowMinutes * 60_000);

  return protectedProcedure.use(({ ctx, next }) => {
    const waitMs = limiter.take(ctx.session.userId);
    if (waitMs > 0) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: `Zu viele Anfragen. Bitte in ${formatWait(waitMs)} erneut versuchen.`,
      });
    }

    return next();
  });
}
