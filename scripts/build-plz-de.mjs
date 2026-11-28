#!/usr/bin/env node
/**
 * Erzeugt src/shared/geo/plz-de.data.ts aus dem GeoNames-Postleitzahlen-Export für Deutschland.
 *
 * Quelle: https://download.geonames.org/export/zip/DE.zip (Datei DE.txt, tab-getrennt)
 * Lizenz: GeoNames, Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/)
 *
 * Aufruf: node scripts/build-plz-de.mjs /pfad/zu/DE.txt
 *
 * Ausgabe (kompakt, nur nötige Spalten, Koordinaten auf 0,01° ≈ 1 km):
 *  - PLZ  → Mittelwert aller Orte dieser Postleitzahl
 *  - Ort  → Mittelwert aller Postleitzahlen des Ortsnamens, nur wenn eindeutig
 *           (alle Punkte liegen innerhalb von 25 km um den Mittelwert; sonst weggelassen,
 *           z. B. „Neustadt“ – dann bleibt der Standort ohne PLZ unbekannt).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const source = process.argv[2];
if (!source) {
  console.error("Aufruf: node scripts/build-plz-de.mjs /pfad/zu/DE.txt");
  process.exit(1);
}

export function normalizePlace(value) {
  return value
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function km(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Großkunden-Postleitzahlen (Firmen, Behörden) sind keine Orte und werden für die Ortssuche ignoriert. */
const NOT_A_PLACE =
  /^\d|\b(gmbh|mbh|ag|kg|kgaa|ohg|se|e v|co|bank|sparkasse|versicherung\w*|verlag|postfach|finanzamt|amt|ministerium|universitat|hochschule|klinik\w*|krankenkasse|deutsche|deutschland|telekom|bundes\w*|landes\w*|zentrale|service|direkt|gruppe|holding|international)\b/;

const byPlz = new Map();
const byPlace = new Map();

for (const line of readFileSync(source, "utf8").split("\n")) {
  const cols = line.split("\t");
  if (cols.length < 11 || cols[0] !== "DE") continue;
  const plz = cols[1].trim();
  const place = normalizePlace(cols[2]);
  const lat = Number(cols[9]);
  const lng = Number(cols[10]);
  if (!/^\d{5}$/.test(plz) || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
  if (lat < 47 || lat > 55.2 || lng < 5.8 || lng > 15.1) continue;
  (byPlz.get(plz) ?? byPlz.set(plz, []).get(plz)).push([lat, lng]);
  if (place && !NOT_A_PLACE.test(place)) (byPlace.get(place) ?? byPlace.set(place, []).get(place)).push([lat, lng]);
}

const mean = (points) => [
  points.reduce((s, p) => s + p[0], 0) / points.length,
  points.reduce((s, p) => s + p[1], 0) / points.length,
];
/** Koordinate als 4 Zeichen Base36: (lat − 47,00°) und (lng − 5,80°) in 0,01°-Schritten, je 2 Zeichen */
const enc = ([lat, lng]) =>
  Math.round((lat - 47) * 100).toString(36).padStart(2, "0") +
  Math.round((lng - 5.8) * 100).toString(36).padStart(2, "0");

const plzEntries = [...byPlz.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([plz, pts]) => `${plz}${enc(mean(pts))}`);

let ambiguous = 0;
const placeEntries = [];
for (const [place, pts] of [...byPlace.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const center = mean(pts);
  if (pts.some((p) => km(p, center) > 25)) {
    ambiguous += 1;
    continue;
  }
  placeEntries.push([place, enc(center)]);
}

/** Front-Coding: je Eintrag Länge des gemeinsamen Präfixes mit dem Vorgänger (1 Zeichen Base36), Rest, Koordinate */
let previous = "";
const placeEncoded = placeEntries.map(([place, coord]) => {
  let common = 0;
  while (common < 35 && common < place.length && common < previous.length && place[common] === previous[common]) common += 1;
  previous = place;
  return `${common.toString(36)}${place.slice(common)}${coord}`;
});

const out = `/**
 * Postleitzahlen und Orte in Deutschland → Koordinaten (0,01°). Generiert von scripts/build-plz-de.mjs – nicht von Hand bearbeiten.
 *
 * Quelle: GeoNames Postal Codes, https://download.geonames.org/export/zip/DE.zip (Stand ${new Date().toISOString().slice(0, 10)})
 * Lizenz: Creative Commons Attribution 4.0 – © GeoNames (https://www.geonames.org/), siehe docs/GEODATA.md
 *
 * Format: Koordinate = 4 Zeichen Base36 (2 × (lat − 47,00°)·100, 2 × (lng − 5,80°)·100).
 *  - PLZ_DE: feste Breite 9 Zeichen je Eintrag (5 Ziffern PLZ + 4 Zeichen Koordinate), sortiert.
 *  - PLACE_DE: alphabetisch sortiert, durch „;“ getrennt, front-codiert: 1 Zeichen Base36 = Länge des gemeinsamen
 *    Präfixes mit dem vorherigen Ortsnamen, dann der Rest des normalisierten Ortsnamens, dann 4 Zeichen Koordinate.
 * ${plzEntries.length} Postleitzahlen, ${placeEntries.length} eindeutige Ortsnamen (${ambiguous} mehrdeutige weggelassen).
 */
export const PLZ_DE = "${plzEntries.join("")}";

export const PLACE_DE = "${placeEncoded.join(";")}";
`;

const target = fileURLToPath(new URL("../src/shared/geo/plz-de.data.ts", import.meta.url));
writeFileSync(target, out);
console.log(`${target}: ${plzEntries.length} PLZ, ${placeEntries.length} Orte, ${ambiguous} mehrdeutig, ${out.length} Bytes`);
