import type { z } from "zod";
import type { opportunitySchema } from "@/shared/contracts";
import type { Opportunity, Tender } from "@/shared/db/schema";
import { toTenderContract } from "@/modules/tenders/mapper";

type OpportunityContract = z.infer<typeof opportunitySchema>;

export function toOpportunityContract(
  opportunity: Opportunity,
  tender?: Tender,
): OpportunityContract {
  return {
    id: opportunity.id,
    companyId: opportunity.companyId,
    tenderId: opportunity.tenderId,
    status: opportunity.status,
    notes: opportunity.notes,
    createdAt: opportunity.createdAt.toISOString(),
    updatedAt: opportunity.updatedAt.toISOString(),
    tender: tender ? toTenderContract(tender) : undefined,
  };
}
