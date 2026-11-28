/** Kennzahlen und Zusammenfassung der Übersicht – reine Funktionen, unit-getestet. */
import type { Match, Opportunity } from "@/shared/view-models";
import { daysUntil } from "../../../shared/lib/format";
import { MATCH_THRESHOLD } from "@/shared/contracts/presentation";
import { isTopMatch } from "./zones";

export type OverviewStats = {
  /** passende Ausschreibungen: Score ≥ MATCH_THRESHOLD (60) – wie Beamer und Control Room */
  matches: number;
  top: number;
  /** Fristen in 7 Tagen unter den passenden */
  dueSoon: number;
  /** alle bewerteten (auch unpassende) */
  evaluated: number;
};

export function isRelevant(m: Pick<Match, "score">): boolean {
  return m.score !== null && m.score >= MATCH_THRESHOLD;
}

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
  const relevant = matches.filter(isRelevant);
  return {
    matches: relevant.length,
    top: relevant.filter(isTopMatch).length,
    dueSoon: countDueWithin(relevant, 7, now),
    evaluated: matches.length,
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
  /** bewertete Ausschreibungen insgesamt (optional) */
  evaluated?: number;
}): string {
  const { matches, top, radiusKm, location, evaluated = matches } = input;
  if (matches === 0)
    return evaluated > 0
      ? `Von ${evaluated} bewerteten Ausschreibungen passt derzeit keine gut zu Ihrem Profil (Score ab ${MATCH_THRESHOLD}).`
      : "Noch keine passenden Ausschreibungen – die Bewertung wurde noch nicht ausgeführt.";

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

  const of = evaluated > matches ? ` (von ${evaluated} bewerteten)` : "";
  return `${matches} ${noun}${of}${where}${tail}`;
}

/** Frühste noch offene Frist (heute eingeschlossen). Bei Gleichstand höherer Score zuerst. */
export function nextDeadlineMatch<T extends Pick<Match, "tender" | "score">>(
  matches: readonly T[],
  now = Date.now(),
): T | null {
  let best: T | null = null;
  let bestD = Infinity;
  for (const m of matches) {
    const d = daysUntil(m.tender.deadline, now);
    if (d === null || d < 0) continue;
    if (d < bestD || (d === bestD && (m.score ?? -1) > (best?.score ?? -1))) {
      best = m;
      bestD = d;
    }
  }
  return best;
}

export type Recommendation<T> = { lead: string; match: T } | null;

/**
 * Ein kurzer, datenbasierter Handlungssatz: Was zuerst prüfen?
 * `lead` endet mit „zuerst prüfen:“ – der Titel von `match` wird als Link angehängt.
 */
export function recommendation<T extends Pick<Match, "tender" | "score">>(
  matches: readonly T[],
  now = Date.now(),
  urgentDays = 14,
): Recommendation<T> {
  if (matches.length === 0) return null;
  const open = (m: T) => {
    const d = daysUntil(m.tender.deadline, now);
    return d === null || d >= 0;
  };
  const byScore = [...matches].filter(open).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const urgentTop = byScore
    .filter((m) => isTopMatch(m))
    .filter((m) => {
      const d = daysUntil(m.tender.deadline, now);
      return d !== null && d <= urgentDays;
    });
  if (urgentTop.length > 0) {
    const first = [...urgentTop].sort(
      (a, b) => (daysUntil(a.tender.deadline, now) ?? 0) - (daysUntil(b.tender.deadline, now) ?? 0),
    )[0];
    const n = urgentTop.length;
    return { lead: `${n} Top-Treffer mit Frist unter ${urgentDays} Tagen – zuerst prüfen:`, match: first };
  }
  const tops = byScore.filter((m) => isTopMatch(m));
  if (tops.length > 0)
    return { lead: `${tops.length} Top-Treffer ohne akuten Termindruck – zuerst prüfen:`, match: tops[0] };
  const soon = nextDeadlineMatch(byScore, now);
  if (soon && (daysUntil(soon.tender.deadline, now) ?? Infinity) <= 7)
    return { lead: "Nächste Frist in den kommenden 7 Tagen – zuerst prüfen:", match: soon };
  return byScore[0] ? { lead: "Kein akuter Termindruck – beste Ausschreibung:", match: byScore[0] } : null;
}
