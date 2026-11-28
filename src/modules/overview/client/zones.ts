/**
 * Ordnet Ausschreibungen den fünf Leistungsbereichen der illustrativen 3D-Welt zu.
 * Reine Funktionen ohne React – unit-getestet in zones.test.ts.
 *
 * Reihenfolge der Auswertung:
 *  1. spezifische CPV-Codes in der Reihenfolge der Bekanntmachung (Haupt-CPV zuerst)
 *  2. Schlüsselwörter im Titel
 *  3. allgemeine Gebäude-CPV (4521x, 4526x) → Hochbau
 * So gewinnt z. B. „Bahnsteigerneuerung“ (CPV 45213321 Bahnhöfe) gegen den Gebäude-Code.
 */
import { CATEGORY_IDS, type CategoryId } from "@/shared/categories";
import type { Match } from "@/shared/view-models";
import type { ZoneHighlight, ZoneId } from "../../landing/client/scene/diorama";

/** Reihenfolge der Bereiche = zentrale Kategorienliste (`src/shared/categories.ts`) */
export const ZONE_ORDER: readonly ZoneId[] = CATEGORY_IDS;

/** Spezifische CPV-Präfixe → Zone (längster Präfix zuerst geprüft) */
const CPV_SPECIFIC: ReadonlyArray<readonly [prefix: string, zone: ZoneId]> = [
  ["45221", "brueckenbau"],
  ["45233", "strassenbau"],
  ["45234", "gleisbau"],
  ["45231", "tiefbau"],
  ["45232", "tiefbau"],
  ["45246", "tiefbau"],
  ["45247", "tiefbau"],
  ["45252", "tiefbau"],
  ["45111", "tiefbau"],
];

const CPV_BUILDING = ["4521", "4526"];

/** Titel-Schlüsselwörter, in Prioritätsreihenfolge */
const KEYWORDS: ReadonlyArray<readonly [ZoneId, RegExp]> = [
  ["brueckenbau", /br[üu]cke|überführung|viadukt/i],
  [
    "gleisbau",
    /gleis|weiche|bahnsteig|eisenbahn|schiene|stra[ßs]enbahn|\bbahn(strecke|linie|übergang)?\b/i,
  ],
  [
    "strassenbau",
    /stra[ßs]e|\broad\b|radweg|radschnell|ortsdurchfahrt|fahrbahn|asphalt|kreisverkehr|gehweg/i,
  ],
  [
    "tiefbau",
    /kanal|abwasser|klär|erdarbeit|deich|hochwasser|leitungsbau|wasserleitung|regenrückhalt|pipeline/i,
  ],
  [
    "hochbau",
    /schule|kita|kindergarten|kindertages|feuerwehr|halle|gebäude|rettungswache|rathaus|parkhaus|wohnbau|neubau.*haus/i,
  ],
];

export function zoneOfMatch(match: Pick<Match, "tender">): ZoneId | null {
  const { cpvCodes, title } = match.tender;

  for (const { code } of cpvCodes) {
    const hit = CPV_SPECIFIC.find(([prefix]) => code.startsWith(prefix));
    if (hit) return hit[1];
  }

  for (const [zone, re] of KEYWORDS) {
    if (re.test(title)) return zone;
  }

  if (cpvCodes.some(({ code }) => CPV_BUILDING.some((p) => code.startsWith(p))))
    return "hochbau";

  return null;
}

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
