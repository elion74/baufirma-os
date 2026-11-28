import { acquisitionRouter } from "@/modules/acquisition/router";
import { companyRouter } from "@/modules/company/router";
import { eventRouter } from "@/modules/events/router";
import { matchingRouter } from "@/modules/matching/router";
import { opportunityRouter } from "@/modules/opportunities/router";
import { teamRouter } from "@/modules/team/router";
import { tenderRouter } from "@/modules/tenders/router";
import { createTRPCRouter } from "./trpc";

export const appRouter = createTRPCRouter({
  acquisition: acquisitionRouter,
  company: companyRouter,
  event: eventRouter,
  matching: matchingRouter,
  opportunity: opportunityRouter,
  team: teamRouter,
  tender: tenderRouter,
});

export type AppRouter = typeof appRouter;
