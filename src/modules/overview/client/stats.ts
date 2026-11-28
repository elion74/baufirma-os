/** Kennzahlen und Zusammenfassung der Übersicht – reine Funktionen, unit-getestet. */
import type { Match, Opportunity } from "@/shared/view-models";
import { daysUntil } from "../../../shared/lib/format";
import { isTopMatch } from "./zones";

export type OverviewStats = {
  matches: number;
  top: number;
  dueSoon: number;
};

/** Fristen innerhalb der nächsten `days` Tage (heute eingeschlossen, abgelaufene nicht). */
export function countDueWithin(
  matches: ReadonlyArray<Pick<Match, "tender">>,
  days = 7,
  now = Date.now(),
): number {
  return matches.filter((m) => {
    const d = daysUntil(m.tender.deadline, now);
    return d !== null && d >= 0 && d <= days;
  }).length;
}

export function overviewStats(
  matches: ReadonlyArray<Pick<Match, "tender" | "score">>,
  now = Date.now(),
): OverviewStats {
  return {
    matches: matches.length,
    top: matches.filter(isTopMatch).length,
    dueSoon: countDueWithin(matches, 7, now),
  };
}

/** Laufende Akquise: alles außer gewonnen/verloren. */
export function activeAcquisitionCount(
  opps: ReadonlyArray<Pick<Opportunity, "status">>,
): number {
  return opps.filter((o) => o.status !== "won" && o.status !== "lost").length;
}

/** Ein Satz aus echten Daten. Keine erfundenen Zahlen. */
export function summarySentence(input: {
  matches: number;
  top: number;
  radiusKm: number | null;
  location: string | null;
}): string {
  const { matches, top, radiusKm, location } = input;
  if (matches === 0)
    return "Noch keine passenden Ausschreibungen – die Bewertung wurde noch nicht ausgeführt.";

  const noun =
    matches === 1 ? "passende Ausschreibung" : "passende Ausschreibungen";
  let where = "";
  if (radiusKm && location) where = ` in ${radiusKm} km um ${location}`;
  else if (radiusKm) where = ` im Suchradius von ${radiusKm} km`;
  else if (location) where = ` rund um ${location}`;

  const tail =
    top === 0
      ? ", noch keine mit hoher Relevanz."
      : matches === top
        ? top === 1
          ? ", mit hoher Relevanz."
          : ", alle mit hoher Relevanz."
        : ` – ${top} davon mit hoher Relevanz.`;

  return `${matches} ${noun}${where}${tail}`;
}
