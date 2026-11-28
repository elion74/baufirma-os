import type { TenderContract } from "@/shared/contracts";
import type { Tender } from "@/shared/db/schema";

export function toTenderContract(tender: Tender): TenderContract {
  return {
    id: tender.id,
    publicationNumber: tender.publicationNumber,
    title: tender.title,
    description: tender.description,
    buyerName: tender.buyerName,
    cpvCodes: tender.cpvCodes,
    nutsCodes: tender.nutsCodes,
    countryCode: tender.countryCode,
    latitude: tender.latitude,
    longitude: tender.longitude,
    deadline: tender.deadline?.toISOString() ?? null,
    publishedAt: tender.publishedAt?.toISOString() ?? null,
    sourceUrl: tender.sourceUrl,
    createdAt: tender.createdAt.toISOString(),
    updatedAt: tender.updatedAt.toISOString(),
  };
}
