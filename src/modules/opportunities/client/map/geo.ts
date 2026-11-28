/** Geometrie-Helfer für die Karte – rein, ohne MapLibre-Abhängigkeit. */
import type * as GeoJSON from "geojson";
import type { GeoPoint, Match } from "@/shared/view-models";
import { scoreTier, type ScoreTier } from "@/shared/lib/format";

type Pos = [number, number];
type Ring = Pos[];

const M_PER_DEG_LAT = 111_320;

function offset(p: GeoPoint, dxM: number, dyM: number): Pos {
  const cos = Math.cos((p.lat * Math.PI) / 180);
  return [p.lng + dxM / (M_PER_DEG_LAT * cos), p.lat + dyM / M_PER_DEG_LAT];
}

/** Kreis als Polygonring (geodätisch genähert) */
export function circleRing(center: GeoPoint, radiusKm: number, steps = 160): Ring {
  const ring: Ring = [];
  const r = radiusKm * 1000;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ring.push(offset(center, Math.sin(a) * r, Math.cos(a) * r));
  }
  return ring;
}

/** Meter pro Bildschirmpixel (512er Kacheln) */
export function metersPerPixel(lat: number, zoom: number): number {
  return (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
}

/** Quadratische Grundfläche, um `rotDeg` gedreht */
function squareRing(center: GeoPoint, sideM: number, rotDeg = 0): Ring {
  const h = sideM / 2;
  const a = (rotDeg * Math.PI) / 180;
  const pts: Pos[] = [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
    [-h, -h],
  ];
  return pts.map(([x, y]) => offset(center, x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)));
}

export const TIER_COLOR: Record<ScoreTier, string> = {
  top: "#1F5FBF",
  good: "#2B2C2F",
  fair: "#A8A8A3",
  low: "#C4C4C0",
  none: "#D4D4D1",
};

/** Mischt eine Farbe Richtung Papier (für abgeblendete Säulen) */
function mix(hex: string, toward = "#F3F3F2", t = 0.62): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = p(hex);
  const b = p(toward);
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

export type Located = Match & { tender: Match["tender"] & { point: GeoPoint } };

export function located(matches: Match[]): Located[] {
  return matches.filter((m): m is Located => m.tender.point !== null);
}

export function pointFeatures(matches: Located[], selectedId: string | null): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: matches.map((m) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [m.tender.point.lng, m.tender.point.lat] },
      properties: {
        id: m.id,
        score: m.score ?? -1,
        tier: scoreTier(m.score),
        label: m.score === null ? "–" : String(Math.round(m.score)),
        sel: m.id === selectedId ? 1 : 0,
      },
    })),
  };
}

/** Bildschirmgrößen der Säulen in Pixeln – unabhängig vom Zoom konstant */
const COL_SIDE_PX = 13;
const COL_MAX_PX = 140;
const COL_MIN_PX = 10;
const CAP_PX = 5;

export function columnFeatures(
  matches: Located[],
  zoom: number,
  bearing: number,
  selectedId: string | null,
): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  const anySel = selectedId !== null && matches.some((m) => m.id === selectedId);
  return {
    type: "FeatureCollection",
    features: matches.map((m) => {
      const mpp = metersPerPixel(m.tender.point.lat, zoom);
      const tier = scoreTier(m.score);
      const sel = m.id === selectedId;
      const s = m.score === null ? 0 : m.score / 100;
      const hPx = m.score === null ? COL_MIN_PX : COL_MIN_PX + (COL_MAX_PX - COL_MIN_PX) * s ** 1.6;
      const side = (sel ? COL_SIDE_PX * 1.25 : COL_SIDE_PX) * mpp;
      const base = TIER_COLOR[tier];
      return {
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [squareRing(m.tender.point, side, -bearing + 45)] },
        properties: {
          id: m.id,
          tier,
          sel: sel ? 1 : 0,
          h: hPx * mpp,
          cap: CAP_PX * mpp,
          // höhere Scores wachsen zuerst
          delay: Math.round((1 - s) * 420),
          color: anySel && !sel ? mix(base) : base,
          capColor: tier === "top" ? "#2B2C2F" : "#1F5FBF",
        },
      };
    }),
  };
}

export function radiusFeatures(center: GeoPoint, radiusKm: number, label: string): GeoJSON.FeatureCollection {
  const ring = circleRing(center, radiusKm);
  const world: Ring = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];
  return {
    type: "FeatureCollection",
    features: [
      { type: "Feature", geometry: { type: "Polygon", coordinates: [world, [...ring].reverse()] }, properties: { kind: "mask" } },
      { type: "Feature", geometry: { type: "Polygon", coordinates: [ring] }, properties: { kind: "area" } },
      { type: "Feature", geometry: { type: "LineString", coordinates: ring }, properties: { kind: "ring" } },
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: offset(center, 0, -radiusKm * 1000) },
        properties: { kind: "label", text: `${radiusKm} km Suchradius` },
      },
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [center.lng, center.lat] },
        properties: { kind: "hq", text: label },
      },
    ],
  };
}

export function boundsOf(points: GeoPoint[]): [[number, number], [number, number]] | null {
  if (points.length === 0) return null;
  let w = Infinity,
    s = Infinity,
    e = -Infinity,
    n = -Infinity;
  for (const p of points) {
    w = Math.min(w, p.lng);
    e = Math.max(e, p.lng);
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
  }
  // Mindestausdehnung, damit ein Einzelpunkt nicht auf Zoom 22 springt
  const pad = 0.05;
  return [
    [w - pad, s - pad],
    [e + pad, n + pad],
  ];
}
