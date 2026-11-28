import { acquisitionRouter } from "@/modules/acquisition/router";
import { companyRouter } from "@/modules/company/router";
import { matchingRouter } from "@/modules/matching/router";
import { opportunityRouter } from "@/modules/opportunities/router";
import { tenderRouter } from "@/modules/tenders/router";
import { createTRPCRouter } from "./trpc";

export const appRouter = createTRPCRouter({
  acquisition: acquisitionRouter,
  company: companyRouter,
  matching: matchingRouter,
  opportunity: opportunityRouter,
  tender: tenderRouter,
});

export type AppRouter = typeof appRouter;
