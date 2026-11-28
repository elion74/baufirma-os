import { getServerEnv } from "@/shared/config/env";
import { tedSearchResponseSchema } from "./schemas";

const TED_FIELDS = [
  "publication-number",
  "notice-title",
  "title-proc",
  "title-lot",
  "description-proc",
  "description-lot",
  "buyer-name",
  "classification-cpv",
  "place-of-performance",
  "deadline-receipt-tender-date-lot",
  "publication-date",
] as const;

function tedDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

/** Verständlicher Fehler für TED (Zeitüberschreitung, HTTP-Fehler, unerwartete Antwort) */
export class TedUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TedUnavailableError";
  }
}

/**
 * Bauleistungen (CPV 45…) mit Ausführungsort Deutschland, im letzten Jahr veröffentlicht und mit Angebotsfrist
 * ab heute, neueste zuerst. Ohne „SORT BY“ liefert TED die Treffer in beliebiger Reihenfolge (oft alte zuerst).
 */
export function buildGermanConstructionQuery(now = new Date()): string {
  const publishedAfter = new Date(now);
  publishedAfter.setUTCFullYear(publishedAfter.getUTCFullYear() - 1);

  return `${[
    "place-of-performance = DEU",
    "classification-cpv = 45*",
    `publication-date = (>=${tedDate(publishedAfter)})`,
    `deadline-receipt-tender-date-lot = (>=${tedDate(now)})`,
  ].join(" AND ")} SORT BY publication-date DESC`;
}

export async function searchTedNotices(options?: {
  limit?: number;
  now?: Date;
  query?: string;
}) {
  const env = getServerEnv();
  const query = options?.query ?? buildGermanConstructionQuery(options?.now);
  let response: Response;
  try {
    response = await fetch(env.TED_API_URL, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        query,
        fields: TED_FIELDS,
        page: 1,
        limit: options?.limit ?? env.TED_IMPORT_LIMIT,
        scope: "ACTIVE",
        checkQuerySyntax: false,
        paginationMode: "PAGE_NUMBER",
        onlyLatestVersions: true,
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new TedUnavailableError(
      timedOut ? "Zeitüberschreitung bei der TED-Abfrage (20 s)." : "TED ist gerade nicht erreichbar.",
    );
  }

  if (!response.ok) {
    const details = (await response.text().catch(() => "")).slice(0, 300).replace(/\s+/g, " ");
    console.warn(`[ted] Search API antwortete mit ${response.status}: ${details}`);
    throw new TedUnavailableError(`TED antwortete mit HTTP ${response.status}.`);
  }

  const parsed = tedSearchResponseSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) {
    throw new TedUnavailableError("TED hat eine unerwartete Antwort geliefert.");
  }

  return { query, response: parsed.data };
}
