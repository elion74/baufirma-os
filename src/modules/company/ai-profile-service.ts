import { companyAiProfileSchema, type CompanyAiProfile } from "@/shared/contracts";
import { generateStructuredJson } from "@/shared/ai/gemini";
import type { Company } from "@/shared/db/schema";

const COMPANY_PROFILE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string" },
    services: { type: "array", items: { type: "string" } },
    specializations: { type: "array", items: { type: "string" } },
    regions: { type: "array", items: { type: "string" } },
    capacityNotes: { type: "array", items: { type: "string" } },
    unknowns: { type: "array", items: { type: "string" } },
  },
  required: [
    "summary",
    "services",
    "specializations",
    "regions",
    "capacityNotes",
    "unknowns",
  ],
} satisfies Record<string, unknown>;

export async function generateCompanyProfile(company: Company): Promise<CompanyAiProfile> {
  const response = await generateStructuredJson({
    schema: COMPANY_PROFILE_JSON_SCHEMA,
    prompt: `Erstelle ein sachliches Unternehmensprofil für das Matching mit Bauausschreibungen.
Nutze ausschließlich die folgenden Angaben. Erfinde keine Referenzen, Zertifikate, Kapazitäten oder Leistungen.
Fehlende Informationen gehören in "unknowns".

Firmenname: ${company.name}
Website (nicht abrufen): ${company.website ?? "unbekannt"}
Standort: ${[company.street, company.postalCode, company.city, company.countryCode].filter(Boolean).join(", ")}
Angegebene Leistungen: ${company.services.join(", ")}
Kapazität: ${company.capacity ?? "unbekannt"}`,
  });

  return companyAiProfileSchema.parse(response);
}
