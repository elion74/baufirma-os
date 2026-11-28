/**
 * Lageplan der Miniaturwelt (1 Einheit = 1 m, x = Ost, z = Süd, y = oben).
 * Der Messpunkt liegt im Ursprung.
 */
export const PLATE = { w: 360, d: 260 };
export const SITE = { x0: -44, x1: 44, z0: -30, z1: 30 };

export const CRANE = { x: -2, z: 8, mast: 40, jib: 40, counter: 13 };
export const YARD = { x0: 8, x1: 32, z0: 10, z1: 26, pick: { x: 16, z: 17 } };

/** Gebäude A: Rohbau, wächst geschossweise. */
export const BLD_A = { x0: -28, x1: -6, z0: -20, z1: -7, floorH: 3.3, floors: 7 };
/** Gebäude B: Baugrube mit Bewehrung. */
export const PIT = { x0: 6, x1: 30, z0: -27, z1: -10, depth: 4.2, slope: 3 };
/** Gebäude C: fast fertig. */
export const BLD_C = { x0: -36, x1: -18, z0: 10, z1: 24, floorH: 3.3, floors: 7 };

export const EXCAVATOR = { x: 28, z: -6.8 };
/** Baustraße: Einfahrt Ost, Wendeschleife West. */
export const HAUL_Z = 2.2;
export const ROAD_EAST_Z = 1.6;
export const TRUCK_STOP_DUMP = { x: 33, z: -HAUL_Z };
export const TRUCK_STOP_MIXER = { x: -2, z: -HAUL_Z };

/** Fluss (Nord–Süd) mit Brückenneubau, Straße im Bau verbindet Baustelle und Brücke. */
export const RIVER_X = -112;
export const RIVER_W = 20;
export const NEW_ROAD = { z: -2, x0: -44, x1: RIVER_X + 14 };
export const BRIDGE = { x0: RIVER_X - 16, x1: RIVER_X + 16, z: -2 };

/** Bahnstrecke im Bau (Nord). */
export const RAIL_Z = -78;

export const SITE_OFFICE = { x: 36, z: 20 };

export const COMPANIES: { x: number; z: number; score: number; label: string }[] = [
  { x: 92, z: -64, score: 94, label: "Brückenbau · Oberpfalz · 94" },
  { x: -70, z: 78, score: 87, label: "Tiefbau · Regensburg · 87" },
  { x: 140, z: 46, score: 78, label: "Straßenbau · Amberg · 78" },
  { x: -150, z: -40, score: 66, label: "Spezialtiefbau · Cham · 66" },
  { x: 40, z: 100, score: 41, label: "Hochbau · Weiden" },
  { x: -120, z: 104, score: 33, label: "Elektro · Neumarkt" },
  { x: 150, z: -100, score: 28, label: "Dachdecker · Kelheim" },
];
