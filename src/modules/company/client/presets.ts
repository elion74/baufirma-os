/**
 * Demo-Unternehmen für den Live-Pitch. Sie befüllen NUR die Eingabe –
 * danach läuft der normale `company.create`. Namen müssen mit den Seed-/Mock-Presets
 * übereinstimmen, damit das Mock-Backend passende Spezialisierungen liefert.
 * `point` wird mitgeschickt, weil das Backend nicht geokodiert.
 */
export type CompanyPreset = {
  key: string;
  short: string;
  name: string;
  website: string | null;
  location: string;
  services: string[];
  searchRadiusKm: number;
  point: { lat: number; lng: number };
};

export const COMPANY_PRESETS: readonly CompanyPreset[] = [
  {
    key: "tiefbau",
    short: "Tief- und Straßenbau",
    name: "Oberpfälzer Tief- und Straßenbau GmbH (Demo)",
    website: null,
    location: "Regensburg",
    services: ["Straßenbau", "Kanalbau", "Erdarbeiten", "Brückenbau"],
    searchRadiusKm: 80,
    point: { lat: 49.0134, lng: 12.1016 },
  },
  {
    key: "hochbau",
    short: "Hochbau und Sanierung",
    name: "Donau Hochbau & Sanierung KG (Demo)",
    website: null,
    location: "Straubing",
    services: ["Hochbau", "Betonsanierung", "Schulbau", "Rohbau"],
    searchRadiusKm: 100,
    point: { lat: 48.8817, lng: 12.5735 },
  },
  {
    key: "bahn",
    short: "Gleis- und Ingenieurbau",
    name: "Gleis- und Ingenieurbau Süd GmbH (Demo)",
    website: null,
    location: "Landshut",
    services: ["Gleisbau", "Bahnsteigbau", "Ingenieurbau", "Lärmschutz"],
    searchRadiusKm: 150,
    point: { lat: 48.5442, lng: 12.1469 },
  },
];

/** Auswahl für die eigene Eingabe (Schritt 1). Kurz halten – ein Klick reicht. */
export const SERVICE_AREAS = [
  "Hochbau",
  "Tiefbau",
  "Straßenbau",
  "Brückenbau",
  "Gleisbau",
  "Kanalbau",
  "Sanierung",
  "Ingenieurbau",
  "Erdarbeiten",
  "Leitungsbau",
] as const;

/** Vorschläge beim Prüfen des Profils (Schritt 3). */
export const SERVICE_SUGGESTIONS = [
  ...SERVICE_AREAS,
  "Rohbau",
  "Betonsanierung",
  "Lärmschutz",
  "Schulbau",
  "Abbruch",
  "Spezialtiefbau",
  "Garten- und Landschaftsbau",
] as const;

export const RADIUS_MIN = 10;
export const RADIUS_MAX = 300;
export const RADIUS_DEFAULT = 80;

export const clampRadius = (km: number) => Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, Math.round(km)));
