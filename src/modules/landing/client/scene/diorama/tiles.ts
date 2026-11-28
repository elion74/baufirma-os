import * as THREE from "three";
import { GeoBuilder } from "../engine/builder";
import { mulberry32 } from "../engine/math";
import type { ZoneId } from "../diorama";
import { TILE, type BlockId } from "./composition";
import { BLD, BRIDGE, CRANE, RAIL, RIVER, ROAD, ROADWORK, riverX } from "./layout";
import { D } from "./palette";
import {
  SITES,
  ZONE_KEY_BUILDERS,
  BLD_TOP,
  bakeAO,
  buildingSite,
  conifer,
  container,
  ground,
  hedge,
  inRect,
  makeZoneKey,
  railKey,
  roadBarriers,
  roadSeg,
  shrub,
  terrain,
  tree,
  trenchFence,
  waterGeometry,
  withGround,
  type GroundFeatures,
  type Rect,
  type SiteRect,
  type ZoneKey,
} from "./world";

/**
 * Modulplatten der dynamischen Übersicht: je Baukategorie ein eigenständiger Ausschnitt mit eigenem Gelände,
 * Sockel, Schlüsselobjekt und neutraler Umgebung (Bäume, Hecken, Wiese). Gebaut wird in den Koordinaten der
 * vollständigen Welt; die Szene verschiebt die Platte dann an ihren Platz (Mittelpunkt `center`).
 * Auf einer Platte erscheint nichts, was eine andere Baukategorie andeutet (keine Häuser, fremden Baustellen o. Ä.).
 */

export type TileId = ZoneId | "empty";

/** Mittelpunkt der Platte im Koordinatensystem der vollständigen Welt */
export const TILE_CENTER: Record<TileId, [number, number]> = {
  hochbau: [8.5, -12],
  strassenbau: [2, ROAD.z],
  brueckenbau: [Math.round(riverX(ROAD.z) * 100) / 100, ROAD.z],
  gleisbau: [46.5, -36],
  tiefbau: [49, 26],
  empty: [10, 0],
};

export function tileRect(id: TileId): Rect {
  const [cx, cz] = TILE_CENTER[id];
  return { x0: cx - TILE.w / 2, x1: cx + TILE.w / 2, z0: cz - TILE.d / 2, z1: cz + TILE.d / 2 };
}

/** Zusätzliche Punkte für die Kameraeinpassung (hohe Objekte), in Weltkoordinaten der vollen Welt */
export function tileFitExtras(id: BlockId): [number, number, number][] {
  if (id === "full") return [[CRANE.x, CRANE.mast * 0.8, CRANE.z]];
  // Einzelplatte Hochbau: Rohbau und Kran vollständig im Bild (sonst wird oben abgeschnitten)
  if (id === "hochbau")
    return [
      [CRANE.x, CRANE.mast + 2.5, CRANE.z],
      [BLD.x0, BLD_TOP + 4, BLD.z0],
      [BLD.x1, BLD_TOP + 4, BLD.z0],
    ];
  return [];
}

type Blocker = (x: number, z: number) => boolean;

/** Bäume locker streuen: Mindestabstand, freie Flächen, Rand frei. */
function scatter(
  b: GeoBuilder,
  R: Rect,
  blocked: Blocker,
  rnd: () => number,
  opts: { n: number; gap?: number; density?: (x: number, z: number) => number; conifer?: (x: number, z: number) => number; seed?: [number, number][] },
) {
  const trees: [number, number][] = [];
  const gap = opts.gap ?? 4.4;
  const free = (x: number, z: number) =>
    x > R.x0 + 2.4 && x < R.x1 - 2.4 && z > R.z0 + 2.4 && z < R.z1 - 2.4 && !blocked(x, z);
  const tryTree = (x: number, z: number, g = gap) => {
    if (!free(x, z)) return;
    for (const [tx, tz] of trees) if (Math.hypot(tx - x, tz - z) < g) return;
    trees.push([x, z]);
  };
  for (const [x, z] of opts.seed ?? []) tryTree(x, z);
  const W = R.x1 - R.x0;
  const Dd = R.z1 - R.z0;
  for (let i = 0; i < opts.n; i++) {
    const x = R.x0 + rnd() * W;
    const z = R.z0 + rnd() * Dd;
    if (rnd() < (opts.density?.(x, z) ?? 0.35)) tryTree(x, z);
  }
  const tones = [D.tree, D.treeLight, D.treeDark];
  for (const [x, z] of trees) {
    const r = rnd();
    if (r < (opts.conifer?.(x, z) ?? 0.14)) conifer(b, x, z, 0.85 + rnd() * 0.35);
    else if (r > 0.9) shrub(b, x, z, 1 + rnd() * 0.5, tones[(rnd() * 3) | 0]);
    else tree(b, x, z, 0.8 + rnd() * 0.5, tones[(rnd() * 3) | 0], rnd);
  }
  return trees.length;
}

const near = (x: number, z: number, r: Rect, m: number) => inRect(x, z, r.x0 - m, r.x1 + m, r.z0 - m, r.z1 + m);

/** Haufen (Schüttgut) */
function heap(b: GeoBuilder, x: number, z: number, s: number, color: string) {
  const g = new THREE.SphereGeometry(2.0, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1.5 * s, 0.55 * s, 1.0 * s);
  b.geo(g, color, x, ground(x, z), z);
}

export type TileBuild = {
  id: TileId;
  geometry: THREE.BufferGeometry;
  water: THREE.BufferGeometry | null;
  keys: ZoneKey[];
  rect: Rect;
  center: [number, number];
  trees: number;
};

/** Geländemerkmale je Platte: Flusstal nur bei der Brücke, Graben nur beim Kanal */
export function tileGround(id: BlockId): GroundFeatures {
  if (id === "full") return { river: true, trench: true };
  return { river: id === "brueckenbau", trench: id === "tiefbau" };
}

export function buildTile(id: TileId, quality: "high" | "low"): TileBuild {
  return withGround(tileGround(id), () => buildTileInner(id, quality));
}

function buildTileInner(id: TileId, quality: "high" | "low"): TileBuild {
  const R = tileRect(id);
  const rnd = mulberry32(id.length * 31 + id.charCodeAt(0));
  const b = new GeoBuilder();
  const res = quality === "high" ? 1.4 : 1;
  const k = quality === "high" ? 1 : 0.55;
  let water: THREE.BufferGeometry | null = null;
  let trees = 0;
  let keyFn: ((b: GeoBuilder) => void) | null = id === "empty" ? null : ZONE_KEY_BUILDERS[id];

  const roadBand = (z: number) => Math.abs(z - ROAD.z) < 6.6;

  switch (id) {
    case "hochbau": {
      terrain(b, res, R, SITES.hochbau);
      buildingSite(b);
      // Baustraße bis an die Plattenkante (LKW fahren von Süden ein)
      b.box(20, -0.06, (-8.75 + R.z1) / 2, 6, 0.12, R.z1 + 8.75, D.gravel);
      hedge(b, -19.5, -31.5, 36.5, -31.5);
      hedge(b, -21, -29, -21, -7);
      hedge(b, -21, 2.5, 12, 2.5, 0.9, 0.8);
      const site: Rect = { x0: -21, x1: 38, z0: -32.5, z1: -4 };
      trees = scatter(b, R, (x, z) => near(x, z, site, 1.6) || inRect(x, z, 15.5, 24.5, -6, 13) || Math.abs(z - 2.5) < 2.2, rnd, {
        n: Math.round(260 * k),
        gap: 4.2,
        density: (x, z) => (z < -33 ? 0.9 : x > 26 ? 0.55 : 0.4),
        conifer: (_, z) => (z < -33 ? 0.45 : 0.1),
      });
      break;
    }
    case "strassenbau": {
      terrain(b, res, R, []);
      roadSeg(b, R.x0, ROADWORK.x0 + 0.02);
      roadSeg(b, ROADWORK.x1, R.x1);
      roadBarriers(b);
      hedge(b, 4, ROAD.z + 6.2, 21, ROAD.z + 6.2, 0.9, 0.8);
      // Baustelleneinrichtung des Straßenloses: Bauleitung, Schotter- und Splitthaufen
      container(b, -20, 0, 23, 0.1);
      heap(b, -13, 3.6, 1, D.gravel);
      heap(b, -6.5, 3.2, 0.8, D.gravel);
      heap(b, 27.5, 21.5, 0.9, D.soil);
      const blocked: Blocker = (x, z) =>
        roadBand(z) ||
        inRect(x, z, -24.5, -15.5, 20, 26) ||
        inRect(x, z, -17, -2.5, 0.5, 6) ||
        inRect(x, z, -14, -5, 16, 23) ||
        inRect(x, z, 23, 32, 18.5, 25) ||
        (Math.abs(z - (ROAD.z + 6.2)) < 1.4 && x > 3 && x < 22);
      const seed: [number, number][] = [];
      for (let x = ROADWORK.x1 + 5; x < R.x1 - 2; x += 7.5) seed.push([x, ROAD.z - 7.2], [x + 3.5, ROAD.z + 7.2]);
      trees = scatter(b, R, blocked, rnd, {
        n: Math.round(240 * k),
        seed,
        density: (_, z) => (z < -5 || z > 29 ? 0.75 : 0.3),
        conifer: (_, z) => (z < -6 ? 0.35 : 0.08),
      });
      break;
    }
    case "brueckenbau": {
      terrain(b, res, R, []);
      roadSeg(b, R.x0, BRIDGE.x0 - 1.1);
      roadSeg(b, BRIDGE.x1 + 1.1, R.x1);
      water = waterGeometry(R.z0, R.z1);
      const seed: [number, number][] = [];
      for (let z = R.z0 + 3; z < R.z1 - 2; z += 4.5) {
        seed.push([riverX(z) - RIVER.bank - 0.5 - rnd() * 3, z + rnd() * 2]);
        seed.push([riverX(z) + RIVER.bank + 0.5 + rnd() * 3, z + rnd() * 2]);
      }
      trees = scatter(b, R, (x, z) => Math.abs(x - riverX(z)) < RIVER.bank - 1 || roadBand(z), rnd, {
        n: Math.round(220 * k),
        seed,
        density: (x) => (x < R.x0 + 12 ? 0.6 : 0.3),
        conifer: () => 0.16,
      });
      for (let z = R.z0 + 4; z < R.z1 - 3; z += 7) {
        const sx = riverX(z) + (rnd() < 0.5 ? -1 : 1) * (RIVER.half + 2.4 + rnd());
        if (Math.abs(z - ROAD.z) > 7) shrub(b, sx, z, 0.8 + rnd() * 0.4, D.treeLight);
      }
      break;
    }
    case "gleisbau": {
      const sites: SiteRect[] = [{ x0: R.x0, x1: R.x1, z0: -44, z1: -34, k: 0.55 }];
      terrain(b, res, R, sites);
      keyFn = (kb) => railKey(kb, R.x0, R.x1);
      // Feldweg und Hecke südlich der Strecke
      b.box((R.x0 + R.x1) / 2, -0.04, -28.5, R.x1 - R.x0, 0.1, 1.8, D.gravel);
      hedge(b, R.x0 + 4, -25.6, R.x1 - 16, -25.6, 0.9, 0.8);
      trees = scatter(
        b,
        R,
        (x, z) => Math.abs(z - RAIL.z) < 6.2 || inRect(x, z, R.x0 + 2, R.x0 + 18, -36, -31) || Math.abs(z + 28.5) < 2 || Math.abs(z + 25.6) < 1.3,
        rnd,
        {
          n: Math.round(320 * k),
          gap: 3.8,
          density: (_, z) => (z < -45 ? 0.95 : 0.22),
          conifer: (_, z) => (z < -45 ? 0.55 : 0.1),
        },
      );
      break;
    }
    case "tiefbau": {
      terrain(b, res, R, SITES.tiefbau);
      trenchFence(b);
      b.box(30, -0.06, (R.z0 + 21.75) / 2, 6, 0.12, 21.75 - R.z0, D.gravel);
      hedge(b, 26, 36.5, 71, 36.5);
      container(b, 21.5, 0, 12, Math.PI / 2);
      const site: Rect = { x0: 26, x1: 72, z0: 18.5, z1: 37.5 };
      trees = scatter(b, R, (x, z) => near(x, z, site, 1.5) || inRect(x, z, 26.5, 33.5, R.z0, 22) || inRect(x, z, 18, 25, 8, 16), rnd, {
        n: Math.round(240 * k),
        density: (x, z) => (z > 40 ? 0.7 : x > 73 ? 0.6 : 0.3),
        conifer: () => 0.12,
      });
      break;
    }
    case "empty": {
      terrain(b, res, R, []);
      // neutrale Wiese mit Feldhecken – bewusst ohne Bauobjekte
      hedge(b, R.x0 + 6, -4, R.x1 - 18, -4, 0.9, 0.8);
      hedge(b, R.x0 + 22, 6, R.x0 + 22, R.z1 - 5, 0.9, 0.8);
      trees = scatter(b, R, (x, z) => Math.abs(z + 4) < 1.6 || Math.abs(x - (R.x0 + 22)) < 1.6, rnd, {
        n: Math.round(220 * k),
        density: (x, z) => (z < -14 || x > R.x1 - 14 ? 0.8 : 0.18),
        conifer: (_, z) => (z < -14 ? 0.5 : 0.1),
      });
      break;
    }
  }

  const geometry = bakeAO(b.build(), 0.22, 1.6);
  const keys = keyFn && id !== "empty" ? [makeZoneKey(id, keyFn)] : [];
  return { id, geometry, water, keys, rect: R, center: TILE_CENTER[id], trees };
}
