/**
 * Kategorie einer Ausschreibung (= Zone der 3D-Welt), serverseitig nutzbar.
 *
 * Gleiche Logik wie `src/modules/overview/client/zones.ts` (zoneOfMatch), aber ohne View-Model-Abhängigkeit,
 * damit Backend (Beamer, Prefilter) und Frontend dieselbe Zuordnung verwenden. Die Frontend-Datei soll künftig
 * hierauf umgestellt werden.
 *
 * Reihenfolge der Auswertung:
 *  1. spezifische CPV-Codes in der Reihenfolge der Bekanntmachung (Haupt-CPV zuerst)
 *  2. Schlüsselwörter im Titel
 *  3. allgemeine Gebäude-CPV (4521x, 4526x) → Hochbau
 */
import type { CategoryId } from "./categories";

/** Spezifische CPV-Präfixe → Kategorie */
const CPV_SPECIFIC: ReadonlyArray<readonly [prefix: string, category: CategoryId]> = [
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
const KEYWORDS: ReadonlyArray<readonly [CategoryId, RegExp]> = [
  ["brueckenbau", /br[üu]cke|überführung|viadukt/i],
  ["gleisbau", /gleis|weiche|bahnsteig|eisenbahn|schiene|stra[ßs]enbahn|\bbahn(strecke|linie|übergang)?\b/i],
  ["strassenbau", /stra[ßs]e|\broad\b|radweg|radschnell|ortsdurchfahrt|fahrbahn|asphalt|kreisverkehr|gehweg/i],
  ["tiefbau", /kanal|abwasser|klär|erdarbeit|deich|hochwasser|leitungsbau|wasserleitung|regenrückhalt|pipeline/i],
  [
    "hochbau",
    /schule|kita|kindergarten|kindertages|feuerwehr|halle|gebäude|rettungswache|rathaus|parkhaus|wohnbau|neubau.*haus/i,
  ],
];

export function categoryOfTender(tender: { cpvCodes: readonly string[]; title: string }): CategoryId | null {
  for (const code of tender.cpvCodes) {
    const hit = CPV_SPECIFIC.find(([prefix]) => code.startsWith(prefix));
    if (hit) return hit[1];
  }

  for (const [category, re] of KEYWORDS) {
    if (re.test(tender.title)) return category;
  }

  if (tender.cpvCodes.some((code) => CPV_BUILDING.some((prefix) => code.startsWith(prefix)))) return "hochbau";

  return null;
}
