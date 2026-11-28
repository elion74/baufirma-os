/**
 * DEMO-FIXTURES – fiktive, aber plausible Ausschreibungen im TED-Format.
 * Keine echten TED-Publikationsnummern (Präfix "DEMO-"), keine echten Kontakte,
 * keine erfundenen Auftragswerte (estimatedValue nur dort, wo als "TED-Angabe" simuliert).
 * Werden durch Elions TED-Seed ersetzt (R6).
 */
import type { Tender } from "@/shared/view-models";

const d = (daysFromNow: number) => {
  const t = new Date();
  t.setUTCHours(10, 0, 0, 0);
  t.setUTCDate(t.getUTCDate() + daysFromNow);
  return t.toISOString();
};

type Seed = Omit<Tender, "source" | "sourceUrl" | "publicationDate" | "deadline"> & {
  pub: number;
  due: number | null;
};

const seeds: Seed[] = [
  {
    id: "t-001",
    externalId: "DEMO-000142-2026",
    title: "Ersatzneubau Brücke über die Naab im Zuge der Kreisstraße",
    description:
      "Rückbau des bestehenden Stahlbetonbauwerks und Neubau einer zweifeldrigen Spannbetonbrücke (ca. 68 m) inkl. Behelfsumfahrung, Verkehrssicherung und Anpassung der Anschlussstrecken.",
    buyer: "Landkreis Schwandorf – Tiefbauverwaltung",
    cpvCodes: [
      { code: "45221111", label: "Bauarbeiten für Straßenbrücken" },
      { code: "45233120", label: "Straßenbauarbeiten" },
    ],
    locationLabel: "Burglengenfeld, Bayern",
    point: { lat: 49.2049, lng: 12.0396 },
    estimatedValue: null,
    pub: -6,
    due: 19,
  },
  {
    id: "t-002",
    externalId: "DEMO-000187-2026",
    title: "Generalsanierung Grundschule am Stadtpark – Rohbau- und Betonarbeiten",
    description:
      "Teilrückbau, Ertüchtigung Tragwerk, neue Stahlbetondecken im Bestand, Anbau Mensa (2 Geschosse). Ausführung in drei Bauabschnitten bei laufendem Schulbetrieb.",
    buyer: "Stadt Regensburg – Amt für Hochbau und Gebäudeservice",
    cpvCodes: [
      { code: "45214200", label: "Bauarbeiten für Schulgebäude" },
      { code: "45262311", label: "Betonarbeiten" },
    ],
    locationLabel: "Regensburg, Bayern",
    point: { lat: 49.0134, lng: 12.1016 },
    estimatedValue: null,
    pub: -3,
    due: 12,
  },
  {
    id: "t-003",
    externalId: "DEMO-000203-2026",
    title: "Kanalsanierung Altstadt – Los 2: offene Bauweise",
    description:
      "Erneuerung von ca. 1,2 km Mischwasserkanal DN 300–DN 800 in offener Bauweise einschl. Hausanschlüsse, Wasserhaltung und Oberflächenwiederherstellung.",
    buyer: "Stadtwerke Amberg – Entwässerung",
    cpvCodes: [
      { code: "45232410", label: "Bauarbeiten für Abwasserkanäle" },
      { code: "45111200", label: "Baustellenvorbereitung und Erdarbeiten" },
    ],
    locationLabel: "Amberg, Bayern",
    point: { lat: 49.4448, lng: 11.8583 },
    estimatedValue: null,
    pub: -10,
    due: 5,
  },
  {
    id: "t-004",
    externalId: "DEMO-000221-2026",
    title: "Ausbau Gleisanlage Güterverkehrszentrum – Oberbau und Weichen",
    description:
      "Neubau von zwei Ladegleisen (ca. 900 m), Einbau von vier Weichen EW 49-300, Bahnübergangssicherung und Entwässerung.",
    buyer: "Bayernhafen GmbH & Co. KG",
    cpvCodes: [
      { code: "45234100", label: "Bauarbeiten für Eisenbahnlinien" },
      { code: "45234115", label: "Bauarbeiten für Eisenbahnsignalanlagen" },
    ],
    locationLabel: "Regensburg-Ost, Bayern",
    point: { lat: 49.0225, lng: 12.1452 },
    estimatedValue: null,
    pub: -14,
    due: 26,
  },
  {
    id: "t-005",
    externalId: "DEMO-000256-2026",
    title: "Neubau Feuerwehrgerätehaus mit Fahrzeughalle (6 Stellplätze)",
    description:
      "Massivbau, zweigeschossiger Sozialtrakt, Fahrzeughalle in Stahlbeton-Fertigteilbauweise, Außenanlagen und Übungshof.",
    buyer: "Markt Nittendorf",
    cpvCodes: [{ code: "45216121", label: "Bauarbeiten für Feuerwehrwachen" }],
    locationLabel: "Nittendorf, Bayern",
    point: { lat: 49.0255, lng: 11.9605 },
    estimatedValue: null,
    pub: -2,
    due: 33,
  },
  {
    id: "t-006",
    externalId: "DEMO-000274-2026",
    title: "Grundhafte Erneuerung Ortsdurchfahrt B 16 – Straßen- und Leitungsbau",
    description:
      "Vollausbau auf ca. 850 m mit Geh- und Radwegen, Bushaltestellen, Erneuerung Straßenentwässerung und Leerrohrtrassen.",
    buyer: "Staatliches Bauamt Regensburg",
    cpvCodes: [
      { code: "45233120", label: "Straßenbauarbeiten" },
      { code: "45233162", label: "Bauarbeiten für Radwege" },
    ],
    locationLabel: "Kelheim, Bayern",
    point: { lat: 48.9171, lng: 11.8735 },
    estimatedValue: null,
    pub: -8,
    due: 9,
  },
  {
    id: "t-007",
    externalId: "DEMO-000301-2026",
    title: "Hochwasserschutz Donau – Deichertüchtigung Abschnitt III",
    description:
      "Deichrückverlegung und -erhöhung auf 1,6 km, Spundwandeinbau, Deichverteidigungsweg und Schöpfwerksanbindung.",
    buyer: "Wasserwirtschaftsamt Deggendorf",
    cpvCodes: [{ code: "45246400", label: "Hochwasserschutzarbeiten" }],
    locationLabel: "Straubing, Bayern",
    point: { lat: 48.8817, lng: 12.5735 },
    estimatedValue: null,
    pub: -20,
    due: 3,
  },
  {
    id: "t-008",
    externalId: "DEMO-000318-2026",
    title: "Neubau Kindertagesstätte in Holzhybridbauweise (5 Gruppen)",
    description:
      "Zweigeschossiger Neubau, Stahlbeton-UG und -Treppenhauskern, Obergeschosse in Holzrahmenbauweise.",
    buyer: "Stadt Neumarkt i.d.OPf.",
    cpvCodes: [
      { code: "45214100", label: "Bauarbeiten für Kindergärten" },
      { code: "45422000", label: "Zimmerei- und Tischlerarbeiten" },
    ],
    locationLabel: "Neumarkt i.d.OPf., Bayern",
    point: { lat: 49.2797, lng: 11.4625 },
    estimatedValue: null,
    pub: -1,
    due: 41,
  },
  {
    id: "t-009",
    externalId: "DEMO-000344-2026",
    title: "Erweiterung Klärwerk – Neubau Nachklärbecken",
    description: "Rundbecken Ø 32 m in Stahlbeton (WU), Räumerbrücke bauseits, Verbindungsleitungen DN 600.",
    buyer: "Zweckverband Abwasser Vilstal",
    cpvCodes: [{ code: "45252127", label: "Bauarbeiten für Abwasserkläranlagen" }],
    locationLabel: null,
    point: null,
    estimatedValue: null,
    pub: -5,
    due: 22,
  },
  {
    id: "t-010",
    externalId: "DEMO-000362-2026",
    title: "Instandsetzung Parkhaus Bahnhof – Betoninstandsetzung und Beschichtung",
    description: "Betoninstandsetzung nach RL-SIB, Oberflächenschutzsystem OS 8 auf ca. 9.400 m², Fugensanierung.",
    buyer: "Stadt Ingolstadt – Hochbauamt",
    cpvCodes: [{ code: "45453000", label: "Überholungs- und Sanierungsarbeiten" }],
    locationLabel: "Ingolstadt, Bayern",
    point: { lat: 48.7446, lng: 11.4372 },
    estimatedValue: null,
    pub: -12,
    due: -1,
  },
  {
    id: "t-011",
    externalId: "DEMO-000377-2026",
    title: "Neubau Radschnellverbindung – Abschnitt Nord, Erd- und Asphaltarbeiten",
    description: "4,0 m breiter Radweg auf 3,2 km inkl. zwei Durchlässe, Beleuchtungstrasse und Beschilderung.",
    buyer: "Landeshauptstadt München – Mobilitätsreferat",
    cpvCodes: [
      { code: "45233162", label: "Bauarbeiten für Radwege" },
      { code: "45233222", label: "Pflaster- und Asphaltarbeiten" },
    ],
    locationLabel: "München, Bayern",
    point: { lat: 48.2003, lng: 11.5753 },
    estimatedValue: null,
    pub: -4,
    due: 28,
  },
  {
    id: "t-012",
    externalId: "DEMO-000391-2026",
    title: "Sanierung Stadthalle – Dachtragwerk und Flachdachabdichtung",
    description: null,
    buyer: "Stadt Weiden i.d.OPf.",
    cpvCodes: [{ code: "45261000", label: "Dachdeckerarbeiten" }],
    locationLabel: "Weiden i.d.OPf., Bayern",
    point: { lat: 49.6768, lng: 12.1561 },
    estimatedValue: null,
    pub: -7,
    due: null,
  },
  {
    id: "t-013",
    externalId: "DEMO-000405-2026",
    title: "Bahnsteigerneuerung und barrierefreier Ausbau Haltepunkt",
    description: "Erneuerung Außenbahnsteig (L = 140 m, H = 76 cm), Rampenanlage, Wetterschutz, Blindenleitsystem.",
    buyer: "Verkehrsverbund – Infrastrukturgesellschaft (Demo)",
    cpvCodes: [{ code: "45213321", label: "Bauarbeiten für Bahnhöfe" }],
    locationLabel: "Landshut, Bayern",
    point: { lat: 48.5442, lng: 12.1469 },
    estimatedValue: null,
    pub: -9,
    due: 15,
  },
  {
    id: "t-014",
    externalId: "DEMO-000419-2026",
    title: "Erschließung Gewerbegebiet „Am Kreuzfeld“ – Straßen- und Kanalbau",
    description: "Erschließungsstraße 620 m, Trennsystem Kanal, Regenrückhaltebecken, Trinkwasser- und Leerrohrtrassen.",
    buyer: "Gemeinde Wenzenbach",
    cpvCodes: [
      { code: "45112700", label: "Landschaftsgärtnerische Arbeiten" },
      { code: "45232400", label: "Bauarbeiten für Abwasserleitungen" },
      { code: "45233120", label: "Straßenbauarbeiten" },
    ],
    locationLabel: "Wenzenbach, Bayern",
    point: { lat: 49.0756, lng: 12.1953 },
    estimatedValue: null,
    pub: -2,
    due: 24,
  },
  {
    id: "t-015",
    externalId: "DEMO-000433-2026",
    title: "Neubau Rettungswache mit Fahrzeughalle",
    description: "Eingeschossiger Massivbau mit Fahrzeughalle (4 RTW), Ruheräume, Desinfektionsbereich.",
    buyer: "Zweckverband für Rettungsdienst und Feuerwehralarmierung (Demo)",
    cpvCodes: [{ code: "45216100", label: "Bauarbeiten für Gebäude der öffentlichen Sicherheit" }],
    locationLabel: "Cham, Bayern",
    point: { lat: 49.2257, lng: 12.6559 },
    estimatedValue: null,
    pub: -11,
    due: 7,
  },
  {
    id: "t-016",
    externalId: "DEMO-000448-2026",
    title: "Lärmschutzwand A 93 – Gründung und Wandelemente",
    description: "Bohrpfahlgründung, Stahlpfosten und hochabsorbierende Aluminiumelemente auf 1,4 km.",
    buyer: "Die Autobahn GmbH des Bundes – Niederlassung Südbayern",
    cpvCodes: [{ code: "45234310", label: "Bau von Lärmschutzwänden" }],
    locationLabel: "Regenstauf, Bayern",
    point: { lat: 49.1271, lng: 12.1316 },
    estimatedValue: null,
    pub: -15,
    due: 17,
  },
];

export const TENDERS: Tender[] = seeds.map(({ pub, due, ...t }) => ({
  ...t,
  source: "TED",
  sourceUrl: null,
  publicationDate: d(pub),
  deadline: due === null ? null : d(due),
}));

/** Demo-Presets für das Onboarding – fiktive Unternehmen, befüllen NUR das Formular. */
export const COMPANY_PRESETS = [
  {
    key: "tiefbau",
    name: "Oberpfälzer Tief- und Straßenbau GmbH (Demo)",
    website: null,
    location: "Regensburg",
    services: ["Straßenbau", "Kanalbau", "Erdarbeiten", "Brückenbau"],
    searchRadiusKm: 80,
    point: { lat: 49.0134, lng: 12.1016 },
  },
  {
    key: "hochbau",
    name: "Donau Hochbau & Sanierung KG (Demo)",
    website: null,
    location: "Straubing",
    services: ["Hochbau", "Betonsanierung", "Schulbau", "Rohbau"],
    searchRadiusKm: 100,
    point: { lat: 48.8817, lng: 12.5735 },
  },
  {
    key: "bahn",
    name: "Gleis- und Ingenieurbau Süd GmbH (Demo)",
    website: null,
    location: "Landshut",
    services: ["Gleisbau", "Bahnsteigbau", "Ingenieurbau", "Lärmschutz"],
    searchRadiusKm: 150,
    point: { lat: 48.5442, lng: 12.1469 },
  },
] as const;

/** Grober Geocoder nur für Mocks (bekannte Orte der Demo-Region). */
export const MOCK_PLACES: Record<string, { lat: number; lng: number }> = {
  regensburg: { lat: 49.0134, lng: 12.1016 },
  straubing: { lat: 48.8817, lng: 12.5735 },
  landshut: { lat: 48.5442, lng: 12.1469 },
  amberg: { lat: 49.4448, lng: 11.8583 },
  ingolstadt: { lat: 48.7665, lng: 11.4258 },
  münchen: { lat: 48.1374, lng: 11.5755 },
  muenchen: { lat: 48.1374, lng: 11.5755 },
  nürnberg: { lat: 49.4521, lng: 11.0767 },
  nuernberg: { lat: 49.4521, lng: 11.0767 },
  cham: { lat: 49.2257, lng: 12.6559 },
  weiden: { lat: 49.6768, lng: 12.1561 },
  kelheim: { lat: 48.9171, lng: 11.8735 },
  passau: { lat: 48.5667, lng: 13.4319 },
  deggendorf: { lat: 48.8406, lng: 12.9606 },
};
