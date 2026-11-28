import { CATEGORY_IDS, type CategoryId } from "@/shared/categories";
import { PLATE } from "./layout";

/**
 * Dynamische Zusammensetzung der Miniaturwelt aus Modulplatten – reine Funktionen ohne three.js
 * (unit-getestet in composition.test.ts).
 *
 *  - keine Kategorien  → eine neutrale, leere Platte
 *  - 1 bis 4 Kategorien → je Kategorie eine eigene Modulplatte (Detailszene), lückenlos angeordnet
 *  - alle 5            → das vollständige, zusammenhängende Diorama
 *  - ohne Vorgabe      → vollständiges Diorama (Landing, Pitch)
 *
 * Anordnung (Nord = oben): Hochbau und Gleisbau liegen bevorzugt im Norden, Brücke, Straße und Kanal im Süden –
 * wie im vollständigen Modell. Brückenbau liegt immer direkt westlich vom Straßenbau, damit die Straße über die
 * Plattenfuge hinweg weiterläuft.
 */

export type BlockId = CategoryId | "full" | "empty";

/** Modulplatte (Einheiten ≈ m) und Fuge zwischen den Platten */
export const TILE = { w: 64, d: 48 } as const;
export const GAP = 2.4;

export type Placement = {
  id: BlockId;
  /** Mittelpunkt der Platte in Weltkoordinaten */
  x: number;
  z: number;
  w: number;
  d: number;
};

export type Bounds = { x0: number; x1: number; z0: number; z1: number };

const NORTH: readonly CategoryId[] = ["hochbau", "gleisbau"];
const SOUTH: readonly CategoryId[] = ["brueckenbau", "strassenbau", "tiefbau"];

/** Eindeutige, gültige Kategorien in fester Reihenfolge. */
export function normalizeCategories(categories: readonly string[]): CategoryId[] {
  const set = new Set(categories);
  return CATEGORY_IDS.filter((id) => set.has(id));
}

/** Reihen (Nord → Süd), je Reihe West → Ost. Nur für 1–4 Kategorien. */
export function layoutRows(categories: readonly CategoryId[]): CategoryId[][] {
  const cats = normalizeCategories(categories);
  if (cats.length === 0) return [];
  const north = NORTH.filter((c) => cats.includes(c));
  const south = SOUTH.filter((c) => cats.includes(c));
  if (cats.length <= 2) return [[...north, ...south]];

  const pair = south.includes("brueckenbau") && south.includes("strassenbau");
  const movable = (row: CategoryId[]) =>
    [...row].reverse().find((c) => !(pair && (c === "brueckenbau" || c === "strassenbau")));

  let rows: CategoryId[][] = [north, south].filter((r) => r.length > 0);
  if (rows.length === 1) {
    // alles in einer Himmelsrichtung (z. B. Brücke, Straße, Kanal): östlichstes freies Modul nach Norden
    const only = rows[0];
    const m = movable(only) ?? only[only.length - 1];
    rows = [[m], only.filter((c) => c !== m)];
  } else {
    // ausbalancieren: höchstens zwei Platten Unterschied vermeiden (3 + 1 → 2 + 2)
    const [n, s] = rows;
    if (s.length - n.length >= 2) {
      const m = movable(s)!;
      rows = [[...n, m], s.filter((c) => c !== m)];
    }
  }
  return rows;
}

/** Platzierung aller Platten; die Gesamtanlage ist um den Ursprung zentriert. */
export function composeScene(categories?: readonly string[] | null): Placement[] {
  if (categories == null) return [fullPlacement()];
  const cats = normalizeCategories(categories);
  if (cats.length === 0) return [{ id: "empty", x: 0, z: 0, w: TILE.w, d: TILE.d }];
  if (cats.length === CATEGORY_IDS.length) return [fullPlacement()];

  const rows = layoutRows(cats);
  const out: Placement[] = [];
  const stepX = TILE.w + GAP;
  const stepZ = TILE.d + GAP;
  rows.forEach((row, r) => {
    const z = (r - (rows.length - 1) / 2) * stepZ;
    row.forEach((id, i) => {
      out.push({ id, x: (i - (row.length - 1) / 2) * stepX, z, w: TILE.w, d: TILE.d });
    });
  });
  return out;
}

function fullPlacement(): Placement {
  return { id: "full", x: 0, z: 0, w: PLATE.w, d: PLATE.d };
}

export function placementBounds(list: readonly Placement[]): Bounds {
  if (list.length === 0) return { x0: 0, x1: 0, z0: 0, z1: 0 };
  return {
    x0: Math.min(...list.map((p) => p.x - p.w / 2)),
    x1: Math.max(...list.map((p) => p.x + p.w / 2)),
    z0: Math.min(...list.map((p) => p.z - p.d / 2)),
    z1: Math.max(...list.map((p) => p.z + p.d / 2)),
  };
}

/** Kategorien, die die Szene tatsächlich zeigt (für Chips, Panels, Tests). */
export function visibleCategories(list: readonly Placement[]): CategoryId[] {
  const ids = new Set<CategoryId>();
  for (const p of list) {
    if (p.id === "full") CATEGORY_IDS.forEach((c) => ids.add(c));
    else if (p.id !== "empty") ids.add(p.id);
  }
  return CATEGORY_IDS.filter((c) => ids.has(c));
}

/** Stabiler Schlüssel einer Komposition (für Neuaufbau von Kontaktschatten o. Ä.). */
export function compositionKey(list: readonly Placement[]): string {
  return list.map((p) => `${p.id}@${p.x.toFixed(1)},${p.z.toFixed(1)}`).join("|");
}
