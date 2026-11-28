/**
 * Inhalte der Landing-Story. Alle Ausschreibungen hier sind BEISPIELE
 * (fiktiv, an typische TED-Bekanntmachungen angelehnt) und werden so gekennzeichnet.
 */

export type ExampleTender = {
  ref: string;
  title: string;
  buyer: string;
  place: string;
  deadline: string;
  cpv: string;
  cpvLabel: string;
};

export const EXAMPLE_TENDERS: readonly ExampleTender[] = [
  {
    ref: "2026/S 231-0000",
    title: "Ersatzneubau Brücke über den Regen",
    buyer: "Stadt Regensburg, Tiefbauamt",
    place: "Regensburg",
    deadline: "14.01.2027",
    cpv: "45221111",
    cpvLabel: "Bauarbeiten für Straßenbrücken",
  },
  {
    ref: "2026/S 229-0000",
    title: "Kanalsanierung Ortsdurchfahrt B 16",
    buyer: "Markt Regenstauf",
    place: "Regenstauf",
    deadline: "22.12.2026",
    cpv: "45232410",
    cpvLabel: "Bauarbeiten für Abwasserkanäle",
  },
  {
    ref: "2026/S 230-0000",
    title: "Generalsanierung Grundschule Nord",
    buyer: "Stadt Straubing",
    place: "Straubing",
    deadline: "09.01.2027",
    cpv: "45214200",
    cpvLabel: "Bauarbeiten für Schulgebäude",
  },
  {
    ref: "2026/S 228-0000",
    title: "Erneuerung Weichen Bf Landshut",
    buyer: "Eisenbahninfrastruktur (Beispiel)",
    place: "Landshut",
    deadline: "30.12.2026",
    cpv: "45234116",
    cpvLabel: "Bau von Gleisanlagen",
  },
  {
    ref: "2026/S 232-0000",
    title: "Lärmschutzwand A 93, Abschnitt Süd",
    buyer: "Autobahn-Niederlassung (Beispiel)",
    place: "Kelheim",
    deadline: "19.01.2027",
    cpv: "45233140",
    cpvLabel: "Straßenbauarbeiten",
  },
];

/** Vorläufige Gewichtung des Matchings (README: nicht validiert). */
export const WEIGHTS = [
  { key: "services", label: "Leistungen", value: 40 },
  { key: "distance", label: "Entfernung", value: 25 },
  { key: "technical", label: "Technik", value: 20 },
  { key: "capacity", label: "Kapazität", value: 10 },
  { key: "deadline", label: "Frist", value: 5 },
] as const;

export const CHAPTERS = [
  { id: "kapitel-01", code: "01", short: "Signal" },
  { id: "kapitel-02", code: "02", short: "Baustelle" },
  { id: "kapitel-03", code: "03", short: "Matching" },
  { id: "kapitel-04", code: "04", short: "Projekt" },
] as const;

/** Kapitelgrenzen im Gesamtfortschritt 0..1 (Szene + Platzhalter nutzen dieselben Werte). */
export const CHAPTER_RANGES = [
  [0, 0.25],
  [0.25, 0.55],
  [0.55, 0.8],
  [0.8, 1],
] as const;
