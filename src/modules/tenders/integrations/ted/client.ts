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

export function buildGermanConstructionQuery(now = new Date()): string {
  const publishedAfter = new Date(now);
  publishedAfter.setUTCFullYear(publishedAfter.getUTCFullYear() - 1);

  return [
    "place-of-performance = DEU",
    "classification-cpv = 45*",
    `publication-date = (>=${tedDate(publishedAfter)})`,
    `deadline-receipt-tender-date-lot = (>=${tedDate(now)})`,
  ].join(" AND ");
}

export async function searchTedNotices(options?: {
  limit?: number;
  now?: Date;
  query?: string;
}) {
  const env = getServerEnv();
  const query = options?.query ?? buildGermanConstructionQuery(options?.now);
  const response = await fetch(env.TED_API_URL, {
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

  if (!response.ok) {
    const details = (await response.text()).slice(0, 1_000);
    throw new Error(`TED Search API antwortete mit ${response.status}: ${details}`);
  }

  return {
    query,
    response: tedSearchResponseSchema.parse(await response.json()),
  };
}
