/**
 * Zentrale Baukategorien von Foresight.
 *
 * Eine Quelle für Unternehmensprofil, Matching-Anzeige, Ausschreibungsliste, 3D-Übersicht und Live-Präsentation.
 * Die IDs entsprechen den Zonen der 3D-Miniaturwelt (`ZoneId`).
 *
 * Unternehmen: Kategorien ergeben sich ausschließlich aus den ausgewählten Leistungen (`services`).
 * Leistungen ohne eindeutige Zuordnung (z. B. „Lärmschutz“, „Abbruch“) ergeben keine Kategorie –
 * es wird nichts geraten.
 */

export const CATEGORY_IDS = ["hochbau", "strassenbau", "brueckenbau", "gleisbau", "tiefbau"] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CATEGORY_LABEL: Record<CategoryId, string> = {
  hochbau: "Hochbau",
  strassenbau: "Straßenbau",
  brueckenbau: "Brückenbau",
  gleisbau: "Gleisbau",
  tiefbau: "Tiefbau & Kanal",
};

/** Leistung (klein geschrieben, ohne Umlaut-Varianten) → Kategorie */
const SERVICE_CATEGORY: ReadonlyArray<readonly [RegExp, CategoryId]> = [
  [/hochbau|rohbau|schulbau|wohnbau|gebäude|betonsanierung|innenausbau/, "hochbau"],
  [/stra(ß|ss)enbau|asphalt|radweg|verkehrswegebau/, "strassenbau"],
  [/br(ü|ue)ckenbau|ingenieurbau|brücke/, "brueckenbau"],
  [/gleisbau|bahnsteig|bahnbau|schienen/, "gleisbau"],
  [/tiefbau|kanalbau|kanal|erdarbeit|leitungsbau|spezialtiefbau|wasserbau/, "tiefbau"],
];

export function categoryOfService(service: string): CategoryId | null {
  const s = service.trim().toLowerCase();
  for (const [re, id] of SERVICE_CATEGORY) {
    if (re.test(s)) return id;
  }
  return null;
}

/** Kategorien eines Unternehmens in fester Reihenfolge (CATEGORY_IDS), ohne Duplikate. */
export function categoriesOfServices(services: readonly string[]): CategoryId[] {
  const found = new Set(services.map(categoryOfService).filter((c): c is CategoryId => c !== null));
  return CATEGORY_IDS.filter((id) => found.has(id));
}
