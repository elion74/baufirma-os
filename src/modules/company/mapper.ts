import type { CompanyContract } from "@/shared/contracts";
import type { Company } from "@/shared/db/schema";

export function toCompanyContract(company: Company): CompanyContract {
  return {
    id: company.id,
    name: company.name,
    website: company.website,
    street: company.street,
    postalCode: company.postalCode,
    city: company.city,
    countryCode: company.countryCode,
    latitude: company.latitude,
    longitude: company.longitude,
    services: company.services,
    capacity: company.capacity,
    aiProfile: company.aiProfile,
    createdAt: company.createdAt.toISOString(),
    updatedAt: company.updatedAt.toISOString(),
  };
}
