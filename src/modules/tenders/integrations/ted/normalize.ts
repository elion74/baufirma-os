import type { TedNotice } from "./schemas";

type LocalizedValue = Record<string, string | string[]> | undefined;

export type NormalizedTender = {
  publicationNumber: string;
  title: string;
  description: string | null;
  buyerName: string | null;
  cpvCodes: string[];
  nutsCodes: string[];
  countryCode: string;
  deadline: Date | null;
  publishedAt: Date | null;
  sourceUrl: string;
  rawData: Record<string, unknown>;
};

function firstText(value: LocalizedValue): string | null {
  if (!value) {
    return null;
  }

  for (const language of ["deu", "eng"]) {
    const candidate = value[language];
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
    if (Array.isArray(candidate)) {
      const first = candidate.find((item) => item.trim());
      if (first) {
        return first.trim();
      }
    }
  }

  for (const candidate of Object.values(value)) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
    if (Array.isArray(candidate)) {
      const first = candidate.find((item) => item.trim());
      if (first) {
        return first.trim();
      }
    }
  }

  return null;
}

function parseDate(value: string | undefined): Date | null {
  if (!value) {
    return null;
  }

  const dateOnlyWithOffset = value.match(
    /^(\d{4}-\d{2}-\d{2})(Z|[+-]\d{2}:\d{2})$/,
  );
  const normalized = dateOnlyWithOffset
    ? `${dateOnlyWithOffset[1]}T00:00:00${dateOnlyWithOffset[2]}`
    : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function earliestDate(values: string[] | undefined): Date | null {
  const dates = (values ?? [])
    .map((value) => parseDate(value))
    .filter((date): date is Date => date !== null)
    .sort((left, right) => left.getTime() - right.getTime());

  return dates[0] ?? null;
}

export function normalizeTedNotice(notice: TedNotice): NormalizedTender {
  const publicationNumber = notice["publication-number"];
  const title =
    firstText(notice["title-proc"]) ??
    firstText(notice["title-lot"]) ??
    firstText(notice["notice-title"]) ??
    `TED ${publicationNumber}`;

  return {
    publicationNumber,
    title,
    description:
      firstText(notice["description-proc"]) ??
      firstText(notice["description-lot"]),
    buyerName: firstText(notice["buyer-name"]),
    cpvCodes: [...new Set(notice["classification-cpv"] ?? [])],
    nutsCodes: [...new Set(notice["place-of-performance"] ?? [])],
    countryCode: "DE",
    deadline: earliestDate(notice["deadline-receipt-tender-date-lot"]),
    publishedAt: parseDate(notice["publication-date"]),
    sourceUrl: `https://ted.europa.eu/de/notice/${publicationNumber}/html`,
    rawData: notice,
  };
}
