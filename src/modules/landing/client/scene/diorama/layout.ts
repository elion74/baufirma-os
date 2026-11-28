import type { ZoneId } from "../diorama";

/**
 * Lageplan des Modells (1 Einheit ≈ 1 m, x = Ost, z = Süd/vorn, y = oben).
 * Platte 150 × 96, Geländeoberkante y = 0.
 */
export const PLATE = { w: 150, d: 96, x0: -75, x1: 75, z0: -48, z1: 48, base: -6.4 };

/** Flusslauf (Nord → Süd), Mittellinie x(z). */
export const riverX = (z: number) => -46 + Math.sin(z * 0.045 + 0.4) * 5 + z * 0.12;
export const RIVER = { half: 4.6, bank: 11, bed: -4.6, water: -3.5 };

export const ROAD = { z: 12, half: 3.6 };
/** Brücke: Straße quert den Fluss. */
export const BRIDGE = { x0: riverX(12) - 15, x1: riverX(12) + 15, z: ROAD.z, deck: 0.35 };
/** Straßenbaulos zwischen Brückenkopf und fertiger Strecke. */
export const ROADWORK = { x0: BRIDGE.x1 + 1, x1: 22, fresh: 4 };

/** Hochbau: Rohbau + Kran */
export const BLD = { x0: -16, x1: 8, z0: -27, z1: -12, floorH: 3.1, floors: 6 };
export const CRANE = { x: 13.5, z: -15, mast: 30, jib: 30, counter: 10 };
export const YARD = { x: 26, z: -10 };

/** Gleisbau: Strecke im Norden */
export const RAIL = { z: -39, x0: -22, x1: 75, ballastTo: -22, sleepersTo: -6, railsTo: 14 };

/** Tiefbau: Kanalgraben im Südosten */
export const TRENCH = { x0: 34, x1: 68, z0: 25.6, z1: 28.6, depth: 2.4 };
export const SHAFT = { x: 31, z: 27.1, r: 2.2 };

export type ZoneDef = {
  id: ZoneId;
  /** Grundfläche für Trefferfläche/Markierung */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Höhe der Trefferfläche */
  h: number;
  /** Markeranker (Chip) */
  anchor: [number, number, number];
  /** Kamera bei Auswahl: Ziel + Abstand */
  target: [number, number, number];
  dist: number;
};

export const ZONES: ZoneDef[] = [
  { id: "hochbau", x0: -19, x1: 20, z0: -30, z1: -8, h: 24, anchor: [-4, 25, -19], target: [0, 6, -18], dist: 115 },
  { id: "strassenbau", x0: ROADWORK.x0 - 1, x1: ROADWORK.x1 + 6, z0: 6, z1: 18, h: 5, anchor: [4, 6, 12], target: [-2, 0, 12], dist: 105 },
  { id: "brueckenbau", x0: BRIDGE.x0 - 2, x1: BRIDGE.x1 + 1, z0: 3, z1: 21, h: 9, anchor: [riverX(12), 9, 12], target: [riverX(12), -1, 12], dist: 100 },
  { id: "gleisbau", x0: -24, x1: 74, z0: -45, z1: -33, h: 6, anchor: [10, 7, -39], target: [16, 0, -39], dist: 120 },
  { id: "tiefbau", x0: 27, x1: 70, z0: 20, z1: 35, h: 6, anchor: [50, 7, 27], target: [49, -1, 27], dist: 100 },
];

export const OVERVIEW = { target: [2, -2, 8] as [number, number, number], dist: 240, polar: 0.98, azimuth: 0.18 };
