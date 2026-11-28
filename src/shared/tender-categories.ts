/**
 * Kategorie einer Ausschreibung (= Zone der 3D-Welt), serverseitig nutzbar.
 *
 * Gleiche Logik wie `src/modules/overview/client/zones.ts` (zoneOfMatch), aber ohne View-Model-Abhängigkeit,
 * damit Backend (Beamer, Prefilter) und Frontend dieselbe Zuordnung verwenden. Die Frontend-Datei soll künftig
 * hierauf umgestellt werden.
 *
 * Reihenfolge der Auswertung:
 *  1. spezifischer Haupt-CPV-Code (erster Code der Bekanntmachung)
 *  2. Schlüsselwörter im Titel
 *  3. allgemeine Gebäude-CPV (4521x, 4526x) → Hochbau
 *
 * Abweichungen von der Frontend-Version (an echten TED-Daten vom 28.11.2026 gefunden):
 *  - Nur der Haupt-CPV zählt als „spezifisch“. Viele Bekanntmachungen listen Dutzende Neben-Codes; ein
 *    Neben-Code 45233… machte z. B. „Malerarbeiten“ zum Straßenbau.
 *  - 4523246 (Sanitärarbeiten) und 4523214 (Heizungsanlagen) gehören nicht zum Tiefbau, obwohl sie in CPV
 *    unter 45232 (Rohrleitungen) stehen.
 *  - „…straße 43“ im Titel ist eine Adresse, kein Straßenbau („Triftstraße 43 – Lüftung“).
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

/** Haustechnik unter 45232: kein Tiefbau */
const CPV_NOT_SPECIFIC = ["4523246", "4523214"];

const CPV_BUILDING = ["4521", "4526"];

/** Titel-Schlüsselwörter, in Prioritätsreihenfolge */
const KEYWORDS: ReadonlyArray<readonly [CategoryId, RegExp]> = [
  ["brueckenbau", /br[üu]cke|überführung|viadukt/i],
  ["gleisbau", /gleis|weiche|bahnsteig|eisenbahn|schiene|stra[ßs]enbahn|\bbahn(strecke|linie|übergang)?\b/i],
  ["strassenbau", /stra[ßs]e(?!\s*\d)|\broad\b|radweg|radschnell|ortsdurchfahrt|fahrbahn|asphalt|kreisverkehr|gehweg/i],
  ["tiefbau", /kanal|abwasser|klär|erdarbeit|deich|hochwasser|leitungsbau|wasserleitung|regenrückhalt|pipeline/i],
  [
    "hochbau",
    /schule|kita|kindergarten|kindertages|feuerwehr|halle|gebäude|rettungswache|rathaus|parkhaus|wohnbau|neubau.*haus/i,
  ],
];

export function categoryOfTender(tender: { cpvCodes: readonly string[]; title: string }): CategoryId | null {
  const main = tender.cpvCodes[0];
  if (main && !CPV_NOT_SPECIFIC.some((prefix) => main.startsWith(prefix))) {
    const hit = CPV_SPECIFIC.find(([prefix]) => main.startsWith(prefix));
    if (hit) return hit[1];
  }

  for (const [category, re] of KEYWORDS) {
    if (re.test(tender.title)) return category;
  }

  if (tender.cpvCodes.some((code) => CPV_BUILDING.some((prefix) => code.startsWith(prefix)))) return "hochbau";

  return null;
}
