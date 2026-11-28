import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "@/shared/api/root";
import { createTRPCContext } from "@/shared/api/trpc";

export const runtime = "nodejs";

function handler(request: Request) {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: request,
    router: appRouter,
    createContext: () => createTRPCContext(request),
  });
}

export { handler as GET, handler as POST };
