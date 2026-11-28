import { eq } from "drizzle-orm";
import type { CompanyAiProfile, CompanyInput } from "@/shared/contracts";
import { getDatabase } from "@/shared/db/client";
import { companies, type Company } from "@/shared/db/schema";

export async function findCompanyByUserId(userId: string): Promise<Company | null> {
  const [company] = await getDatabase()
    .select()
    .from(companies)
    .where(eq(companies.userId, userId))
    .limit(1);

  return company ?? null;
}

export async function updateCompanyAiProfile(
  companyId: string,
  profile: CompanyAiProfile,
): Promise<Company> {
  const [company] = await getDatabase()
    .update(companies)
    .set({ aiProfile: profile, updatedAt: new Date() })
    .where(eq(companies.id, companyId))
    .returning();

  if (!company) {
    throw new Error("Unternehmensprofil wurde nicht gefunden.");
  }

  return company;
}

export async function upsertCompanyForUser(
  userId: string,
  input: CompanyInput,
): Promise<Company> {
  const now = new Date();
  const values = {
    userId,
    name: input.name,
    website: input.website,
    street: input.street,
    postalCode: input.postalCode,
    city: input.city,
    countryCode: input.countryCode,
    latitude: input.latitude,
    longitude: input.longitude,
    services: input.services,
    capacity: input.capacity,
    updatedAt: now,
  };

  const [company] = await getDatabase()
    .insert(companies)
    .values(values)
    .onConflictDoUpdate({
      target: companies.userId,
      set: values,
    })
    .returning();

  if (!company) {
    throw new Error("Unternehmensprofil konnte nicht gespeichert werden.");
  }

  return company;
}
