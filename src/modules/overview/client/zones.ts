/**
 * Ordnet Ausschreibungen den Baukategorien (= Zonen der 3D-Welt) zu und zählt Treffer.
 * Reine Funktionen ohne React – unit-getestet in zones.test.ts.
 */
import { CATEGORY_IDS, type CategoryId } from "@/shared/categories";
import { categoryOfTender } from "@/shared/tender-categories";
import type { Match } from "@/shared/view-models";
import type { ZoneHighlight, ZoneId } from "../../landing/client/scene/diorama";

/** Reihenfolge der Bereiche = zentrale Kategorienliste (`src/shared/categories.ts`) */
export const ZONE_ORDER: readonly ZoneId[] = CATEGORY_IDS;

/**
 * Kategorie einer Ausschreibung – zentrale Logik aus `src/shared/tender-categories.ts`,
 * damit Übersicht, Liste, Filter, 3D-Welt und Backend (Beamer) identisch zählen.
 */
export function zoneOfMatch(match: Pick<Match, "tender">): ZoneId | null {
  return categoryOfTender({ cpvCodes: match.tender.cpvCodes.map((c) => c.code), title: match.tender.title });
}

/** „sehr passend“ */
export const TOP_SCORE = 80;

export function isTopMatch(m: Pick<Match, "score">): boolean {
  return m.score !== null && m.score >= TOP_SCORE;
}

/** Anzahl und Top-Kennzeichen je Zone. Enthält immer alle fünf Zonen (count 0 = nicht hervorgehoben). */
export function highlightsFromMatches(
  matches: ReadonlyArray<Pick<Match, "tender" | "score">>,
): Record<ZoneId, ZoneHighlight> {
  const out = Object.fromEntries(
    ZONE_ORDER.map((z) => [z, { count: 0, top: false }]),
  ) as Record<ZoneId, ZoneHighlight>;
  for (const m of matches) {
    const zone = zoneOfMatch(m);
    if (!zone) continue;
    out[zone].count += 1;
    if (isTopMatch(m)) out[zone].top = true;
  }
  return out;
}

/** Score absteigend, unbewertete zuletzt. Stabil. */
export function byScoreDesc<T extends Pick<Match, "score">>(
  a: T,
  b: T,
): number {
  return (b.score ?? -1) - (a.score ?? -1);
}

export function matchesInZone<T extends Pick<Match, "tender" | "score">>(
  matches: readonly T[],
  zone: ZoneId,
): T[] {
  return matches.filter((m) => zoneOfMatch(m) === zone).sort(byScoreDesc);
}

export type CategoryStats = {
  /** Treffer je gewählter Kategorie (immer alle gewählten, auch mit 0) */
  highlights: Partial<Record<CategoryId, ZoneHighlight>>;
  /** Treffer, die keiner gewählten Kategorie zugeordnet werden können */
  outside: number;
};

/** Trefferzahlen nur für die Kategorien des Unternehmens; der Rest wird ehrlich als „außerhalb“ gezählt. */
export function categoryStats(
  matches: ReadonlyArray<Pick<Match, "tender" | "score">>,
  categories: readonly CategoryId[],
): CategoryStats {
  const all = highlightsFromMatches(matches);
  const highlights: Partial<Record<CategoryId, ZoneHighlight>> = {};
  for (const c of categories) highlights[c] = all[c];
  let outside = 0;
  for (const m of matches) {
    const z = zoneOfMatch(m);
    if (!z || !categories.includes(z)) outside++;
  }
  return { highlights, outside };
}
