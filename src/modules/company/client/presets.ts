/**
 * Demo-Unternehmen für den Live-Pitch. Sie befüllen NUR das Formular –
 * danach läuft der normale `company.create`. Namen müssen mit den Seed-/Mock-Presets
 * übereinstimmen, damit das Mock-Backend passende Spezialisierungen liefert.
 */
export type CompanyPreset = {
  key: string;
  short: string;
  name: string;
  website: string | null;
  location: string;
  services: string[];
  searchRadiusKm: number;
};

export const COMPANY_PRESETS: readonly CompanyPreset[] = [
  {
    key: "tiefbau",
    short: "Tief- & Straßenbau",
    name: "Oberpfälzer Tief- und Straßenbau GmbH (Demo)",
    website: null,
    location: "Regensburg",
    services: ["Straßenbau", "Kanalbau", "Erdarbeiten", "Brückenbau"],
    searchRadiusKm: 80,
  },
  {
    key: "hochbau",
    short: "Hochbau & Sanierung",
    name: "Donau Hochbau & Sanierung KG (Demo)",
    website: null,
    location: "Straubing",
    services: ["Hochbau", "Betonsanierung", "Schulbau", "Rohbau"],
    searchRadiusKm: 100,
  },
  {
    key: "bahn",
    short: "Gleis- & Ingenieurbau",
    name: "Gleis- und Ingenieurbau Süd GmbH (Demo)",
    website: null,
    location: "Landshut",
    services: ["Gleisbau", "Bahnsteigbau", "Ingenieurbau", "Lärmschutz"],
    searchRadiusKm: 150,
  },
];

export const SERVICE_SUGGESTIONS = [
  "Straßenbau",
  "Tiefbau",
  "Kanalbau",
  "Hochbau",
  "Brückenbau",
  "Gleisbau",
  "Ingenieurbau",
  "Betonsanierung",
  "Rohbau",
  "Erdarbeiten",
  "Lärmschutz",
  "Holzbau",
  "Schulbau",
  "Bahnsteigbau",
  "Leitungsbau",
  "Abbruch",
  "Spezialtiefbau",
  "Garten- und Landschaftsbau",
] as const;

export const RADIUS_MIN = 10;
export const RADIUS_MAX = 300;
export const RADIUS_DEFAULT = 80;
