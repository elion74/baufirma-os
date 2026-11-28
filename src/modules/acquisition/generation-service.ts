import type { z } from "zod";
import type { messageKindSchema } from "@/shared/contracts";
import { generateStructuredJson } from "@/shared/ai/gemini";
import type { Company, Tender } from "@/shared/db/schema";

type MessageKind = z.infer<typeof messageKindSchema>;

const GENERATED_MESSAGE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    subject: { type: ["string", "null"] },
    body: { type: "string" },
  },
  required: ["subject", "body"],
} satisfies Record<string, unknown>;

export async function generateAcquisitionMessage(options: {
  company: Company;
  tender: Tender;
  kind: MessageKind;
}): Promise<{ subject: string | null; body: string }> {
  const task =
    options.kind === "cover_letter"
      ? `Erstelle einen kurzen, sachlichen Entwurf für eine erste Kontaktaufnahme auf Deutsch.
Der Text darf nicht behaupten, bereits ein formelles Angebot zu sein. Keine Referenzen, Zertifikate oder Kapazitäten erfinden.`
      : `Erstelle eine kompakte Angebots-Checkliste auf Deutsch als Markdown-Liste.
Trenne belegte Anforderungen von Punkten, die noch geprüft werden müssen. Erfinde keine Nachweise oder Anforderungen.`;

  const response = await generateStructuredJson({
    schema: GENERATED_MESSAGE_SCHEMA,
    prompt: `${task}

Unternehmen:
${JSON.stringify({
  name: options.company.name,
  city: options.company.city,
  services: options.company.services,
  capacity: options.company.capacity,
  aiProfile: options.company.aiProfile,
})}

Ausschreibung:
${JSON.stringify({
  publicationNumber: options.tender.publicationNumber,
  title: options.tender.title,
  description: options.tender.description,
  buyerName: options.tender.buyerName,
  cpvCodes: options.tender.cpvCodes,
  deadline: options.tender.deadline?.toISOString() ?? null,
  sourceUrl: options.tender.sourceUrl,
})}`,
  });

  const parsed = response as Record<string, unknown>;
  if (
    !(typeof parsed.subject === "string" || parsed.subject === null) ||
    typeof parsed.body !== "string" ||
    !parsed.body.trim()
  ) {
    throw new Error("Gemini-Antwort für die Akquise ist ungültig.");
  }

  return { subject: parsed.subject, body: parsed.body };
}
