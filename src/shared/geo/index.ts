/**
 * Offline-Geokodierung für Deutschland (kein externer Dienst zur Laufzeit).
 *
 *  - Unternehmen: Postleitzahl → Mittelpunkt der PLZ, sonst eindeutiger Ortsname → Mittelpunkt
 *    (GeoNames, CC BY 4.0, siehe docs/GEODATA.md). Unbekannt bleibt `null` – es werden keine Orte erfunden.
 *  - Ausschreibungen: NUTS-Code → repräsentativer Punkt der Region (Eurostat GISCO).
 *
 * Die PLZ-Tabelle ist ~300 KB groß und nur für den Server gedacht (nicht in Client-Komponenten importieren).
 */
import { NUTS_DE } from "./nuts-de";
import { PLACE_DE, PLZ_DE } from "./plz-de.data";

export type GeoPoint = { lat: number; lng: number };
export type GeocodeSource = "postal_code" | "place";

const PLZ_WIDTH = 9;

function decodeCoord(code: string): GeoPoint {
  return {
    lat: Math.round(parseInt(code.slice(0, 2), 36) + 4_700) / 100,
    lng: Math.round(parseInt(code.slice(2, 4), 36) + 580) / 100,
  };
}

export function normalizePlace(value: string): string {
  return value
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Postleitzahl (5 Ziffern) → Punkt. Binäre Suche in der sortierten Tabelle fester Breite. */
export function pointOfPostalCode(postalCode: string | null | undefined): GeoPoint | null {
  const plz = postalCode?.trim() ?? "";
  if (!/^\d{5}$/.test(plz)) return null;

  let low = 0;
  let high = PLZ_DE.length / PLZ_WIDTH - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const key = PLZ_DE.slice(mid * PLZ_WIDTH, mid * PLZ_WIDTH + 5);
    if (key === plz) return decodeCoord(PLZ_DE.slice(mid * PLZ_WIDTH + 5, mid * PLZ_WIDTH + 9));
    if (key < plz) low = mid + 1;
    else high = mid - 1;
  }
  return null;
}

let placeIndex: Map<string, string> | undefined;

function places(): Map<string, string> {
  if (placeIndex) return placeIndex;
  const index = new Map<string, string>();
  let previous = "";
  for (const entry of PLACE_DE.split(";")) {
    if (entry.length < 5) continue;
    const common = parseInt(entry[0]!, 36);
    const name = previous.slice(0, common) + entry.slice(1, -4);
    index.set(name, entry.slice(-4));
    previous = name;
  }
  placeIndex = index;
  return index;
}

/** Eindeutiger Ortsname → Punkt. Mehrdeutige Namen (z. B. „Neustadt“) liefern null. */
export function pointOfPlace(city: string | null | undefined): GeoPoint | null {
  if (!city) return null;
  const index = places();
  const name = normalizePlace(city);
  const candidates = [
    name,
    // „Frankfurt (Oder)“ → „frankfurt oder“ ist schon normalisiert; zusätzlich ohne Zusätze versuchen
    normalizePlace(city.replace(/\(.*?\)/g, "")),
    normalizePlace(city.split(/[,/]/)[0] ?? ""),
  ];
  for (const candidate of candidates) {
    const code = candidate ? index.get(candidate) : undefined;
    if (code) return decodeCoord(code);
  }
  return null;
}

/**
 * Standort eines Unternehmens. Akzeptiert PLZ auch im Ortsfeld („12345 Musterstadt“).
 * Liefert null, wenn weder PLZ noch eindeutiger Ort bekannt sind.
 */
export function geocodeGermanLocation(input: {
  postalCode?: string | null;
  city?: string | null;
}): (GeoPoint & { source: GeocodeSource }) | null {
  const fromCity = input.city?.match(/\b(\d{5})\b/)?.[1];
  const byPostal = pointOfPostalCode(input.postalCode) ?? pointOfPostalCode(fromCity);
  if (byPostal) return { ...byPostal, source: "postal_code" };

  const cityName = input.city?.replace(/\b\d{5}\b/, "").trim();
  const byPlace = pointOfPlace(cityName);
  return byPlace ? { ...byPlace, source: "place" } : null;
}

/** NUTS-Code (DE, Ebene 1–3) → repräsentativer Punkt der Region, sonst null. */
export function pointOfNuts(code: string | null | undefined): GeoPoint | null {
  const entry = code ? NUTS_DE[code.trim().toUpperCase()] : undefined;
  return entry ? { lat: entry[0], lng: entry[1] } : null;
}

export function nutsName(code: string | null | undefined): string | null {
  return code ? (NUTS_DE[code.trim().toUpperCase()]?.[2] ?? null) : null;
}

/** Erster bekannter, möglichst feiner NUTS-Code einer Ausschreibung (Ebene 3 vor 2 vor 1). */
export function primaryNuts(codes: readonly string[]): string | null {
  const known = codes.map((c) => c.trim().toUpperCase()).filter((c) => c in NUTS_DE);
  return known.sort((a, b) => b.length - a.length)[0] ?? null;
}

export function pointOfTenderNuts(codes: readonly string[]): GeoPoint | null {
  return pointOfNuts(primaryNuts(codes));
}

export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371 * Math.asin(Math.sqrt(h));
}

/** Auf 0,1° gerundeter Punkt (Beamer: kein exakter Firmenstandort) */
export function roundPoint(point: GeoPoint, step = 0.1): GeoPoint {
  const factor = 1 / step;
  return { lat: Math.round(point.lat * factor) / factor, lng: Math.round(point.lng * factor) / factor };
}
