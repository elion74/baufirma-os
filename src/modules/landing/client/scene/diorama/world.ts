import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GeoBuilder, trs } from "../engine/builder";
import { mulberry32, smooth } from "../engine/math";
import { D } from "./palette";
import { BRIDGE, BLD, CRANE, PLATE, RAIL, RIVER, ROAD, ROADWORK, SHAFT, TRENCH, YARD, riverX, type ZoneDef, ZONES } from "./layout";
import type { ZoneId } from "../diorama";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sm = (a: number, b: number, x: number) => smooth(Math.min(1, Math.max(0, (x - a) / (b - a))));

export type GroundFeatures = { river: boolean; trench: boolean };
const ALL_FEATURES: GroundFeatures = { river: true, trench: true };
let FEATURES: GroundFeatures = ALL_FEATURES;

/**
 * Baut mit eingeschränkten Geländemerkmalen (z. B. Modulplatte ohne Flusstal). Synchron: alle `ground()`-Aufrufe
 * innerhalb von `fn` (Gelände, Bäume, Figuren, Maschinen) sehen dieselben Merkmale.
 */
export function withGround<T>(features: GroundFeatures, fn: () => T): T {
  const prev = FEATURES;
  FEATURES = features;
  try {
    return fn();
  } finally {
    FEATURES = prev;
  }
}

/** Geländehöhe (Flusstal + Graben). */
export function ground(x: number, z: number) {
  let h = 0;
  if (FEATURES.river) {
    const d = Math.abs(x - riverX(z));
    if (d < RIVER.bank) h = RIVER.bed * (1 - sm(RIVER.half, RIVER.bank, d));
  }
  if (FEATURES.trench) {
    if (x > TRENCH.x0 + 0.3 && x < TRENCH.x1 - 0.3 && z > TRENCH.z0 + 0.3 && z < TRENCH.z1 - 0.3) h = Math.min(h, -TRENCH.depth);
    if (Math.hypot(x - SHAFT.x, z - SHAFT.z) < SHAFT.r - 0.2) h = Math.min(h, -TRENCH.depth - 0.6);
  }
  return h;
}

export const inRect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) => x > x0 && x < x1 && z > z0 && z < z1;

/** Vertikalflächen nahe am Boden abdunkeln (gebackene Kontakt-Okklusion). */
export function bakeAO(g: THREE.BufferGeometry, strength = 0.2, height = 1.8) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const c = g.attributes.color as THREE.BufferAttribute | undefined;
  if (!c || !n) return g;
  for (let i = 0; i < p.count; i++) {
    if (n.getY(i) > 0.7) continue;
    const y = p.getY(i) - ground(p.getX(i), p.getZ(i));
    if (y > height || y < -0.5) continue;
    const f = 1 - strength * (1 - sm(0, height, y));
    c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f);
  }
  return g;
}

/* ────────────────────────── Gelände + Sockel ────────────────────────── */

export type Rect = { x0: number; x1: number; z0: number; z1: number };
/** Baufeld-Flächen (Kies/Schotter-Ton) im Gelände; k = Mischanteil */
export type SiteRect = Rect & { k?: number };

export const PLATE_RECT: Rect = { x0: PLATE.x0, x1: PLATE.x1, z0: PLATE.z0, z1: PLATE.z1 };
export const SITES: Record<ZoneId, SiteRect[]> = {
  hochbau: [
    { x0: -20, x1: 36, z0: -31, z1: -5 },
    { x0: 16, x1: 24, z0: -6, z1: 9 },
  ],
  strassenbau: [],
  brueckenbau: [],
  gleisbau: [{ x0: 16, x1: 75, z0: -44, z1: -34, k: 0.55 }],
  tiefbau: [{ x0: 26, x1: 71, z0: 20, z1: 36 }],
};
const ALL_SITES = Object.values(SITES).flat();

/** Gelände mit Schnittkanten und Sockel für einen rechteckigen Ausschnitt (volle Welt oder Modulplatte). */
export function terrain(b: GeoBuilder, res: number, R: Rect = PLATE_RECT, sites: readonly SiteRect[] = ALL_SITES) {
  const W = R.x1 - R.x0;
  const Dd = R.z1 - R.z0;
  const cx = (R.x0 + R.x1) / 2;
  const cz = (R.z0 + R.z1) / 2;
  const g = new THREE.PlaneGeometry(W, Dd, Math.round(W * res), Math.round(Dd * res));
  g.rotateX(-Math.PI / 2);
  g.translate(cx, 0, cz);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const geo = b.add(g, D.terrain);
  const col = geo.attributes.color as THREE.BufferAttribute;
  const pos = geo.attributes.position;
  const c = new THREE.Color();
  const base = new THREE.Color(D.terrain);
  const dim = new THREE.Color(D.terrainDim);
  const soil = new THREE.Color(D.soil);
  const site = new THREE.Color(D.site);
  const light = new THREE.Color(D.grassLight);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    c.copy(base);
    // ruhige Flock-Variation (zwei Töne, großflächig) – kein Rauschen
    const n = Math.sin(x * 0.09 + Math.sin(z * 0.07) * 1.7) * Math.cos(z * 0.11 - x * 0.03);
    c.lerp(light, smooth(Math.min(1, Math.max(0, n * 0.9 + 0.35))) * 0.75);
    if (y < -0.05) c.lerp(dim, Math.min(1, -y / 1.2));
    // Ufer: Kiesstreifen am Wasser
    if (y < RIVER.water + 0.35 && y > RIVER.water - 0.6) c.lerp(soil, 0.35);
    for (const r of sites) if (inRect(x, z, r.x0, r.x1, r.z0, r.z1)) c.lerp(site, r.k ?? 1);
    if (y < -TRENCH.depth + 0.4 && x > 0) c.copy(soil);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  // Schnittkanten der Platte (Geländeschnitt wie beim Modellbau)
  const edge = (pts: [number, number][]) => {
    const v: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const y0 = ground(x0, z0);
      const y1 = ground(x1, z1);
      v.push(x0, y0, z0, x1, PLATE.base, z1, x1, y1, z1, x0, y0, z0, x0, PLATE.base, z0, x1, PLATE.base, z1);
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v), 3));
    q.computeVertexNormals();
    b.add(q, D.section);
  };
  const N = Math.max(80, Math.round((W + Dd) * 1.2));
  const side = (fx: (u: number) => number, fz: (u: number) => number) =>
    edge(Array.from({ length: N + 1 }, (_, i) => [fx(i / N), fz(i / N)] as [number, number]));
  side((u) => R.x0 + u * W, () => R.z1);
  side((u) => R.x1 - u * W, () => R.z0);
  side(() => R.x1, (u) => R.z1 - u * Dd);
  side(() => R.x0, (u) => R.z0 + u * Dd);
  // Sockel (weiß, leicht überstehend, mit Schattenfuge)
  // schmale Schattenfuge + dünne, helle Sockelplatte mit Fase
  b.box(cx, PLATE.base - 0.22, cz, W - 0.5, 0.22, Dd - 0.5, "#8E8C87");
  b.box(cx, PLATE.base - 1.6, cz, W + 1.6, 1.1, Dd + 1.6, D.white);
  b.box(cx, PLATE.base - 0.5, cz, W + 1.2, 0.28, Dd + 1.2, "#F6F4EF");
}

/* ────────────────────────── Kontext ────────────────────────── */

export function house(b: GeoBuilder, x: number, z: number, w: number, d: number, h: number, ry = 0, roof = true, wall: string = D.white, roofCol: string = D.roof) {
  const m = trs(x, 0, z, { ry });
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2 - 0.3, 0);
  b.add(g, wall, m);
  // Sockel + Fensterreihe (Lochfassade) auf beiden Traufseiten
  const sk = new THREE.BoxGeometry(w + 0.08, 0.5, d + 0.08);
  sk.translate(0, -0.05, 0);
  b.add(sk, D.concrete, m);
  const floors = Math.max(1, Math.floor((h - 0.6) / 2.6));
  const nx = Math.max(2, Math.round(w / 2.2));
  for (let f = 0; f < floors; f++)
    for (let i = 0; i < nx; i++) {
      const wx = -w / 2 + (w / nx) * (i + 0.5);
      const wy = 1.2 + f * 2.6;
      for (const s of [-1, 1]) {
        const win = new THREE.BoxGeometry(0.85, 1.15, 0.06);
        win.translate(wx, wy, s * (d / 2 + 0.01));
        b.add(win, D.glass, m);
      }
    }
  if (roof) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2 - 0.4, 0);
    s.lineTo(w / 2 + 0.4, 0);
    s.lineTo(0, w * 0.36);
    s.closePath();
    const r = new THREE.ExtrudeGeometry(s, { depth: d + 0.7, bevelEnabled: false });
    r.translate(0, h - 0.3, -d / 2 - 0.35);
    b.add(r, roofCol, m);
  } else {
    const p = new THREE.BoxGeometry(w + 0.1, 0.5, d + 0.1);
    p.translate(0, h - 0.05, 0);
    b.add(p, D.paper, m);
  }
}

/** Fertige Bürogebäude: Fensterbänder mit Pfostenraster, Attika, Dachaufbau, optional Balkone. */
export function block(b: GeoBuilder, x0: number, z0: number, w: number, d: number, floors: number, balconies = false, mat: string = D.white) {
  const fh = 3.1;
  const cx = x0 + w / 2;
  const cz = z0 + d / 2;
  b.box(cx, -0.2, cz, w, 0.5, d, D.concrete);
  for (let f = 0; f < floors; f++) {
    const y = 0.3 + f * fh;
    b.box(cx, y, cz, w - 0.6, fh, d - 0.6, D.glass);
    b.box(cx, y, cz, w, 1.0, d, mat);
    b.box(cx, y + fh - 0.3, cz, w, 0.3, d, mat);
    // Pfostenraster (Fensterrhythmus)
    for (let x = x0 + 1.4; x < x0 + w - 0.5; x += 1.4)
      for (const zz of [z0 + 0.32, z0 + d - 0.32]) b.box(x, y + 1.0, zz, 0.14, fh - 1.3, 0.12, mat);
    for (let z = z0 + 1.4; z < z0 + d - 0.5; z += 1.4)
      for (const xx of [x0 + 0.32, x0 + w - 0.32]) b.box(xx, y + 1.0, z, 0.12, fh - 1.3, 0.14, mat);
    if (balconies && f > 0)
      for (let x = x0 + 2.2; x < x0 + w - 1.5; x += 4.2) {
        b.box(x, y, z0 + d + 0.6, 2.6, 0.16, 1.2, D.concrete);
        b.box(x, y + 0.16, z0 + d + 1.15, 2.6, 0.9, 0.06, D.glass);
      }
  }
  const top = 0.3 + floors * fh;
  b.box(cx, top, cz, w, 0.25, d, D.paper);
  // Attika
  for (const zz of [z0 + 0.15, z0 + d - 0.15]) b.box(cx, top, zz, w, 0.75, 0.3, mat);
  for (const xx of [x0 + 0.15, x0 + w - 0.15]) b.box(xx, top, cz, 0.3, 0.75, d, mat);
  b.box(cx + w * 0.15, top + 0.25, cz, w * 0.3, 1.5, d * 0.4, D.concrete);
  b.box(cx - w * 0.22, top + 0.25, cz - d * 0.1, 1.2, 0.8, 1.2, D.steel);
}

/** Laubbaum: Stamm + zwei überlagerte Kronen (weniger „Lollipop“). */
export function tree(b: GeoBuilder, x: number, z: number, s: number, tone: string, rnd: () => number) {
  const y = ground(x, z);
  const h = 1.5 * s + 0.6;
  b.cyl(x, y, z, 0.1 * s, 0.17 * s, h + 0.8 * s, 6, D.trunk);
  const r = 1.35 * s;
  const g = new THREE.IcosahedronGeometry(r, 1);
  g.scale(1, 0.95 + rnd() * 0.2, 1);
  b.geo(g, tone, x, y + h + r * 0.8, z);
  const r2 = r * (0.55 + rnd() * 0.15);
  const a = rnd() * Math.PI * 2;
  b.geo(new THREE.IcosahedronGeometry(r2, 1), tone, x + Math.cos(a) * r * 0.55, y + h + r * 0.55, z + Math.sin(a) * r * 0.55);
}

/** Nadelbaum: zwei gestaffelte Kegel. */
export function conifer(b: GeoBuilder, x: number, z: number, s: number) {
  const y = ground(x, z);
  b.cyl(x, y, z, 0.1, 0.14, 1.0, 6, D.trunk);
  const g1 = new THREE.ConeGeometry(1.35 * s, 3.6 * s, 9);
  g1.translate(0, 0.8 + 1.8 * s, 0);
  b.geo(g1, D.conifer, x, y, z);
  const g2 = new THREE.ConeGeometry(1.0 * s, 2.8 * s, 9);
  g2.translate(0, 0.8 + 2.4 * s + 1.4 * s, 0);
  b.geo(g2, D.conifer, x, y, z);
}

/** Niedriger Strauch. */
export function shrub(b: GeoBuilder, x: number, z: number, s: number, tone: string) {
  const g = new THREE.IcosahedronGeometry(0.9 * s, 0);
  g.scale(1.2, 0.7, 1);
  b.geo(g, tone, x, ground(x, z) + 0.45 * s, z);
}

/** Hecke entlang einer Linie. */
export function hedge(b: GeoBuilder, x0: number, z0: number, x1: number, z1: number, h = 1.1, t = 1.0) {
  const L = Math.hypot(x1 - x0, z1 - z0);
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  b.box((x0 + x1) / 2, Math.max(0, ground((x0 + x1) / 2, (z0 + z1) / 2)) - 0.05, (z0 + z1) / 2, L, h, t, D.hedge, { ry });
}

export function fence(b: GeoBuilder, pts: [number, number][]) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const L = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(L / 3.5));
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n;
      const z = z0 + ((z1 - z0) * k) / n;
      b.box(x, 0, z, 0.1, 1.9, 0.1, D.steel);
    }
    b.strut(V(x0, 1.85, z0), V(x1, 1.85, z1), 0.05, D.steel);
    const ry = -Math.atan2(z1 - z0, x1 - x0);
    b.box((x0 + x1) / 2, 0.15, (z0 + z1) / 2, L, 1.65, 0.02, "#DADBD8", { ry });
  }
}

export function container(b: GeoBuilder, x: number, y: number, z: number, ry = 0) {
  const m = trs(x, y, z, { ry });
  const g = new THREE.BoxGeometry(6, 2.6, 2.45);
  g.translate(0, 1.3, 0);
  b.add(g, D.white, m);
  const w = new THREE.BoxGeometry(4.6, 0.8, 2.5);
  w.translate(0, 1.5, 0);
  b.add(w, D.glass, m);
  const r = new THREE.BoxGeometry(6.05, 0.12, 2.5);
  r.translate(0, 2.6, 0);
  b.add(r, D.paper, m);
}

/* ────────────────────────── Zonen-Schlüsselobjekte ────────────────────────── */

export const BLD_TOP = 0.3 + 5 * BLD.floorH;

export function buildingKey(b: GeoBuilder) {
  const { x0, x1, z0, z1, floorH } = BLD;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  b.box(cx, -0.3, cz, w + 0.8, 0.6, d + 0.8, D.concrete);
  const done = 3;
  for (let f = 0; f < 5; f++) {
    const y = 0.3 + f * floorH;
    if (f < done) {
      b.box(cx, y, cz, w - 0.7, floorH, d - 0.7, D.glass);
      b.box(cx, y, cz, w, 0.95, d, D.white);
      const xs: number[] = [];
      for (let x = x0 + 0.2; x <= x1 - 0.19; x += (w - 0.4) / 8) xs.push(x);
      for (const x of xs) {
        b.box(x, y, z1 - 0.2, 0.3, floorH, 0.4, D.white);
        b.box(x, y, z0 + 0.2, 0.3, floorH, 0.4, D.white);
      }
      for (let z = z0 + 0.2; z <= z1 - 0.19; z += (d - 0.4) / 5) {
        b.box(x0 + 0.2, y, z, 0.4, floorH, 0.3, D.white);
        b.box(x1 - 0.2, y, z, 0.4, floorH, 0.3, D.white);
      }
    } else {
      for (let x = x0 + 0.4; x <= x1 - 0.39; x += (w - 0.8) / 5)
        for (let z = z0 + 0.4; z <= z1 - 0.39; z += (d - 0.8) / 3) b.box(x, y, z, 0.45, floorH, 0.45, D.concrete);
    }
    b.box(cx, y + floorH - 0.35, cz, w, 0.35, d, D.white);
  }
  const top = BLD_TOP;
  // Kern ragt heraus, Schalung auf der Arbeitsebene
  b.box(cx - 5, 0.3 + 3 * floorH, cz - 2, 4.5, top - 0.3 - 3 * floorH + 3.2, 5, D.concrete);
  b.box(cx - 5, top + 3.2, cz - 2, 4.7, 0.15, 5.2, D.paper);
  for (let i = 0; i < 6; i++) b.box(x0 + 9 + i * 1.3, top, z1 - 3.6, 1.2, 0.15 + (i % 2) * 0.15, 2.4, "#D9D6CE");
  for (let x = x0 + 0.4; x <= x1 - 0.39; x += (w - 0.8) / 5) b.box(x, top, z0 + 0.4, 0.45, 1.4, 0.45, D.concrete);
  // Seitenschutz
  for (const z of [z0 + 0.05, z1 - 0.05]) b.box(cx, top + 1.0, z, w, 0.06, 0.06, D.anthracite);
  for (const x of [x0 + 0.05, x1 - 0.05]) b.box(x, top + 1.0, cz, 0.06, 0.06, d, D.anthracite);
  // Gerüst an der Südseite (nur obere Geschosse, untere Fassade fertig)
  const sz = z1 + 1.1;
  const sy = 0.3 + 2 * floorH;
  for (let x = x0 - 0.6; x <= x1 + 0.61; x += (w + 1.2) / 10) {
    b.box(x, sy, sz, 0.08, top + 1.2 - sy, 0.08, D.steel);
    b.box(x, sy, sz + 0.9, 0.08, top + 1.2 - sy, 0.08, D.steel);
  }
  for (let f = 2; f <= 5; f++) {
    const y = 0.3 + f * floorH - 0.1;
    b.box(cx, y, sz + 0.45, w + 1.4, 0.08, 1.0, "#D6D6D2");
    b.box(cx, y + 1.0, sz + 0.95, w + 1.4, 0.05, 0.05, D.steel);
  }
  b.box(x0 - 0.6, sy - 0.4, sz + 0.45, 0.6, 0.4, 1.3, D.steel);
  b.box(x1 + 0.6, sy - 0.4, sz + 0.45, 0.6, 0.4, 1.3, D.steel);
}

export function roadworkKey(b: GeoBuilder) {
  const { x0, x1, fresh } = ROADWORK;
  const z = ROAD.z;
  const hw = ROAD.half;
  b.box((x0 + fresh) / 2, -0.05, z, fresh - x0, 0.18, hw * 2 + 1.0, D.gravel);
  b.box((fresh + x1) / 2, -0.05, z, x1 - fresh, 0.27, hw * 2, D.asphalt);
  for (const s of [-1, 1]) b.box((x0 + x1) / 2, -0.05, z + s * (hw + 0.25), x1 - x0, 0.36, 0.3, D.curb);
}

export function bridgeKey(b: GeoBuilder) {
  const { x0, x1, z, deck } = BRIDGE;
  const rx = riverX(z);
  const hw = ROAD.half + 0.6;
  const pierA = rx - 7.2;
  const pierB = rx + 7.2;
  for (const x of [x0, x1]) b.box(x, -3.0, z, 2.2, 3.0 + deck - 0.3, hw * 2 + 1.2, D.concrete);
  for (const x of [pierA, pierB]) {
    const gy = ground(x, z);
    b.box(x, gy - 0.3, z, 1.1, deck - 1.4 - gy + 0.3, 3.4, D.white);
    b.box(x, deck - 1.6, z, 1.7, 0.3, hw * 2 - 1.5, D.white);
  }
  // Randfelder fertig, Mittelfeld über dem Wasser in Schalung auf Lehrgerüst
  const spans: [number, number][] = [
    [x0, pierA + 0.6],
    [pierB - 0.6, x1],
  ];
  for (const [a0, a1] of spans) {
    const L = a1 - a0;
    const cxs = a0 + L / 2;
    b.box(cxs, deck - 1.3, z, L, 1.0, hw * 2 - 2.2, D.white);
    b.box(cxs, deck - 0.3, z, L, 0.3, hw * 2, D.white);
    for (const s2 of [-1, 1]) {
      b.box(cxs, deck, z + s2 * (hw - 0.25), L, 0.55, 0.5, D.white);
      b.box(cxs, deck + 1.0, z + s2 * (hw - 0.2), L, 0.06, 0.06, D.anthracite);
      for (let x = a0 + 1; x < a1; x += 2) b.box(x, deck + 0.55, z + s2 * (hw - 0.2), 0.05, 0.45, 0.05, D.anthracite);
    }
    b.box(cxs, deck, z, L, 0.04, hw * 2 - 1.0, D.road);
  }
  const e0 = pierA + 0.6;
  const e1 = pierB - 0.6;
  b.box((e0 + e1) / 2, deck - 1.45, z, e1 - e0, 0.2, hw * 2 + 0.6, "#D9D6CE");
  b.box((e0 + e1) / 2, deck - 1.25, z, e1 - e0, 0.55, hw * 2 - 2.2, D.concrete);
  for (let k = -3; k <= 3; k++) b.box((e0 + e1) / 2, deck - 0.72, z + k * 0.65, e1 - e0, 0.05, 0.05, D.anthracite);
  for (let x = e0 + 0.9; x < e1; x += 1.8)
    for (const s2 of [-1, 0, 1]) {
      const gy = ground(x, z + s2 * 2.7);
      b.box(x, gy, z + s2 * 2.7, 0.12, deck - 1.45 - gy, 0.12, D.steel);
    }
  for (let x = e0 + 0.9; x < e1 - 1.8; x += 1.8)
    for (const s2 of [-1, 1]) b.strut(V(x, ground(x, z) + 0.2, z + s2 * 2.7), V(x + 1.8, deck - 1.6, z + s2 * 2.7), 0.05, D.steel);
  for (const s2 of [-1, 1]) b.box((e0 + e1) / 2, (ground(e0, z) + deck - 1.45) / 2, z + s2 * 2.7, e1 - e0, 0.08, 0.08, D.steel);
}

export function railKey(b: GeoBuilder, x0: number = RAIL.x0, x1: number = RAIL.x1) {
  const { z, sleepersTo, railsTo } = RAIL;
  const s = new THREE.Shape();
  s.moveTo(-3.0, 0);
  s.lineTo(3.0, 0);
  s.lineTo(2.0, 0.7);
  s.lineTo(-2.0, 0.7);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  b.geo(g, D.gravel, x0, -0.05, z);
  for (let x = sleepersTo; x < x1 - 0.2; x += 0.8) b.box(x, 0.65, z, 0.28, 0.18, 2.6, D.concrete);
  for (const o of [-0.72, 0.72]) b.box((railsTo + x1) / 2, 0.83, z + o, x1 - railsTo, 0.15, 0.09, D.anthracite);
  for (const o of [3.7, 4.1]) b.box((sleepersTo + railsTo) / 2, 0.0, z + o, railsTo - sleepersTo - 2, 0.15, 0.09, D.anthracite);
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 5; i++) b.box(x0 + 5 + k * 3.6, 0.21 * i, z + 4.8, 0.28 * 8, 0.18, 2.6, D.concrete, { ry: 0 });
  for (let x = railsTo + 3; x < x1; x += 12) {
    b.box(x, 0, z - 2.8, 0.28, 7.0, 0.28, D.steel);
    b.box(x, 6.5, z - 1.5, 0.1, 0.1, 2.7, D.steel);
  }
  b.box((railsTo + 3 + x1) / 2, 6.1, z, x1 - railsTo - 3, 0.035, 0.035, D.anthracite);
}

export function trenchKey(b: GeoBuilder) {
  const { x0, x1, z0, z1, depth } = TRENCH;
  for (let x = x0; x < x1 - 0.1; x += 3.4) {
    for (const zz of [z0 + 0.15, z1 - 0.15]) b.box(x + 1.7, -depth, zz, 3.3, depth + 0.35, 0.18, D.steel);
    b.box(x + 1.7, -0.7, (z0 + z1) / 2, 0.12, 0.12, z1 - z0, D.anthracite);
  }
  for (const xx of [x0 + 0.1, x1 - 0.1]) b.box(xx, -depth, (z0 + z1) / 2, 0.18, depth + 0.35, z1 - z0, D.steel);
  const pg = new THREE.CylinderGeometry(0.55, 0.55, x1 - x0 - 12, 18);
  pg.rotateZ(Math.PI / 2);
  b.geo(pg, D.concrete, x0 + (x1 - x0 - 12) / 2, -depth + 0.55, (z0 + z1) / 2);
  const sh = new THREE.CylinderGeometry(SHAFT.r, SHAFT.r, depth + 0.95, 24, 1, true);
  sh.translate(0, (depth + 0.95) / 2 - depth - 0.6, 0);
  b.geo(sh, D.concrete, SHAFT.x, 0, SHAFT.z);
  const ring = new THREE.TorusGeometry(SHAFT.r, 0.16, 6, 28);
  ring.rotateX(Math.PI / 2);
  b.geo(ring, D.white, SHAFT.x, 0.35, SHAFT.z);
  for (let i = 0; i < 5; i++) {
    const g = new THREE.CylinderGeometry(0.55, 0.55, 4.5, 16);
    g.rotateZ(Math.PI / 2);
    b.geo(g, D.concrete, 56, 0.55 + (i >= 3 ? 0.95 : 0), 31.6 + (i % 3) * 1.15 + (i >= 3 ? 0.55 : 0));
  }
  for (let i = 0; i < 6; i++) {
    const g = new THREE.SphereGeometry(2.0, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(1.6, 0.5, 0.9);
    b.geo(g, D.soil, x0 + 5 + i * 4.6, 0, z0 - 2.4);
  }
}

export type ZoneKey = { id: ZoneId; geometry: THREE.BufferGeometry; edges: THREE.BufferGeometry; outline: THREE.BufferGeometry; def: ZoneDef };

/** Abgerundeter Zonenrahmen, auf das Gelände gelegt (Linienzug als Segmente). */
export function zoneOutline(d: ZoneDef) {
  const r = 3;
  const pts: [number, number][] = [];
  const corner = (cx: number, cz: number, a0: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  };
  corner(d.x1 - r, d.z1 - r, 0);
  corner(d.x0 + r, d.z1 - r, Math.PI / 2);
  corner(d.x0 + r, d.z0 + r, Math.PI);
  corner(d.x1 - r, d.z0 + r, Math.PI * 1.5);
  pts.push(pts[0]);
  const v: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.2));
    for (let k = 0; k < n; k++) {
      const x0 = ax + ((bx - ax) * k) / n;
      const z0 = az + ((bz - az) * k) / n;
      const x1 = ax + ((bx - ax) * (k + 1)) / n;
      const z1 = az + ((bz - az) * (k + 1)) / n;
      v.push(x0, Math.max(0, ground(x0, z0)) + 0.35, z0, x1, Math.max(0, ground(x1, z1)) + 0.35, z1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v), 3));
  return g;
}

/** Fertige Straße mit Bord, Gehweg und Markierung zwischen xa und xb. */
export function roadSeg(b: GeoBuilder, xa: number, xb: number) {
  b.box((xa + xb) / 2, -0.05, ROAD.z, xb - xa, 0.25, ROAD.half * 2, D.road);
  for (const s of [-1, 1]) {
    // Bord + Gehweg
    b.box((xa + xb) / 2, -0.05, ROAD.z + s * (ROAD.half + 0.12), xb - xa, 0.36, 0.24, D.curb);
    b.box((xa + xb) / 2, -0.05, ROAD.z + s * (ROAD.half + 1.0), xb - xa, 0.3, 1.5, D.sidewalk);
    // Randlinie
    b.box((xa + xb) / 2, 0.2, ROAD.z + s * (ROAD.half - 0.35), xb - xa, 0.02, 0.12, D.marking);
  }
  for (let x = xa + 1.5; x < xb - 3; x += 6) b.box(x + 1.5, 0.2, ROAD.z, 3, 0.02, 0.16, D.marking);
}

/** Absperrbaken am Straßenlos. */
export function roadBarriers(b: GeoBuilder) {
  for (let x = ROADWORK.x0 + 2; x < ROADWORK.x1; x += 4.5)
    for (const s of [-1, 1]) {
      b.box(x, 0, ROAD.z + s * (ROAD.half + 1.4), 0.5, 0.1, 0.5, D.anthracite);
      b.box(x, 0.1, ROAD.z + s * (ROAD.half + 1.4), 0.16, 1.0, 0.16, D.white);
    }
}

/** Baustelleneinrichtung Hochbau: Container, Lagerplatz, Bauzaun. */
export function buildingSite(b: GeoBuilder) {
  container(b, 26, 0, -27);
  container(b, 26, 2.6, -27);
  container(b, 26, 0, -24.3);
  container(b, 33, 0, -25, Math.PI / 2);
  for (let i = 0; i < 4; i++) b.box(YARD.x, 0.25 * i, YARD.z, 5, 0.22, 2.4, D.concrete);
  for (let i = 0; i < 3; i++) b.box(YARD.x + 6, 0.3 * i, YARD.z + 0.5, 4.5, 0.28, 2.2, "#D9D6CE");
  for (let i = 0; i < 10; i++) b.box(YARD.x + 2, 0.08 + (i % 2) * 0.12, YARD.z + 4 + i * 0.16, 6.5, 0.1, 0.1, D.anthracite);
  fence(b, [
    [17, -6],
    [-19, -6],
    [-19, -30],
    [36, -30],
    [36, -6],
    [23, -6],
  ]);
  b.box(CRANE.x, -0.1, CRANE.z, 4.5, 0.5, 4.5, D.concrete);
}

/** Bauzaun am Kanalgraben. */
export function trenchFence(b: GeoBuilder) {
  fence(b, [
    [27, 19],
    [27, 35],
    [71, 35],
  ]);
}

/** Schlüsselobjekt einer Zone als eigene Geometrie (für Hervorhebung/Kanten). */
export function makeZoneKey(id: ZoneId, fn: (b: GeoBuilder) => void): ZoneKey {
  const kb = new GeoBuilder();
  fn(kb);
  const g = bakeAO(kb.build(), 0.2, 1.4);
  const e = new THREE.EdgesGeometry(g, 35);
  const def = ZONES.find((z) => z.id === id)!;
  return { id, geometry: g, edges: e, outline: zoneOutline(def), def };
}

export const ZONE_KEY_BUILDERS: Record<ZoneId, (b: GeoBuilder) => void> = {
  hochbau: buildingKey,
  strassenbau: roadworkKey,
  brueckenbau: bridgeKey,
  gleisbau: (b) => railKey(b),
  tiefbau: trenchKey,
};

/** Wasser: unterteilte Oberfläche (Wellen im Shader) + Schnittflächen an der Plattenkante, z-Bereich z0..z1. */
export function waterGeometry(z0: number, z1: number) {
  const d = z1 - z0 - 0.12;
  const zc = (z0 + z1) / 2;
  const wTop = new THREE.PlaneGeometry(44, d, 44, Math.max(8, Math.round(d * 0.67)));
  wTop.rotateX(-Math.PI / 2);
  wTop.translate(-46, RIVER.water, zc);
  const wBody = new THREE.BoxGeometry(44, RIVER.water - RIVER.bed - 0.03, d);
  wBody.translate(-46, (RIVER.water - 0.03 + RIVER.bed) / 2, zc);
  const water = mergeGeometries([wTop.toNonIndexed(), wBody.toNonIndexed()], false)!;
  wTop.dispose();
  wBody.dispose();
  return water;
}

export function buildWorld(quality: "high" | "low") {
  const rnd = mulberry32(7);
  const b = new GeoBuilder();
  terrain(b, quality === "high" ? 1.4 : 1);

  roadSeg(b, PLATE.x0, BRIDGE.x0 - 1.1);
  roadSeg(b, ROADWORK.x1, PLATE.x1);
  // Baustraßen
  b.box(20, -0.06, -0.5, 6, 0.12, 16.5, D.gravel);
  b.box(30, -0.06, 18.5, 6, 0.12, 6.5, D.gravel);

  buildingSite(b);
  trenchFence(b);

  // Kontext
  const houses: [number, number, number, number, number, number][] = [
    [-70, -38, 7, 9, 5.5, 0.1],
    [-63, -26, 8, 10, 6, -0.15],
    [-70, -14, 6, 8, 5, 0.05],
    [-65, 0, 7, 9, 5.5, 0.2],
    [-70, 28, 7, 10, 5, 0],
    [-62, 39, 8, 8, 6, -0.1],
  ];
  houses.forEach(([x, z, w, d, h, ry], i) =>
    house(b, x, z, w, d, h, ry, true, i === 2 ? D.brick : i % 2 ? D.white : "#E9E4DA", i % 3 === 1 ? D.brick : D.roof),
  );
  block(b, -24, 31, 14, 10, 2, true);
  block(b, -4, 34, 11, 8, 2, false, "#E4E1DA");
  block(b, 46, -27, 14, 10, 2, false, "#E4E1DA");
  block(b, 60, -15, 11, 9, 3, true);
  house(b, 62, 2, 9, 7, 4, 0, false);

  const rects = [
    [-22, -6, 28, 39],
    [-2, 10, 31, 40],
    [46, 60, -27, -17],
    [60, 71, -15, -6],
    [57, 67, -2, 6],
    [-19, 36, -30, -6],
  ];
  const free = (x: number, z: number) => {
    if (Math.abs(x - riverX(z)) < RIVER.bank - 1) return false;
    if (Math.abs(z - ROAD.z) < 6.5) return false;
    if (Math.abs(z - RAIL.z) < 6 && x > 14) return false;
    for (const Z of ZONES) if (inRect(x, z, Z.x0 - 2, Z.x1 + 2, Z.z0 - 2, Z.z1 + 2)) return false;
    for (const [hx, hz, w, d] of houses) if (inRect(x, z, hx - w / 2 - 2.5, hx + w / 2 + 2.5, hz - d / 2 - 2.5, hz + d / 2 + 2.5)) return false;
    for (const r of rects) if (inRect(x, z, r[0] - 2.5, r[1] + 2.5, r[2] - 2.5, r[3] + 2.5)) return false;
    return x > PLATE.x0 + 2.5 && x < PLATE.x1 - 2.5 && z > PLATE.z0 + 2.5 && z < PLATE.z1 - 2.5;
  };
  const trees: [number, number][] = [];
  const tryTree = (x: number, z: number, gap = 4.2) => {
    if (!free(x, z)) return;
    for (const [tx, tz] of trees) if (Math.hypot(tx - x, tz - z) < gap) return;
    trees.push([x, z]);
  };
  for (let z = PLATE.z0 + 3; z < PLATE.z1 - 2; z += 4.5) {
    tryTree(riverX(z) - RIVER.bank - 0.5 - rnd() * 3, z + rnd() * 2);
    tryTree(riverX(z) + RIVER.bank + 0.5 + rnd() * 3, z + rnd() * 2);
  }
  for (let x = ROADWORK.x1 + 5; x < PLATE.x1 - 3; x += 7.5) {
    tryTree(x, ROAD.z - 7.2);
    tryTree(x + 3.5, ROAD.z + 7.2);
  }
  const n = quality === "high" ? 420 : 200;
  for (let i = 0; i < n; i++) {
    const x = PLATE.x0 + rnd() * PLATE.w;
    const z = PLATE.z0 + rnd() * PLATE.d;
    const p = z < -42 ? 0.95 : x < -52 ? 0.3 : 0.12;
    if (rnd() < p) tryTree(x, z, z < -42 ? 3.6 : 4.6);
  }
  const tones = [D.tree, D.treeLight, D.treeDark];
  for (const [x, z] of trees) {
    const r = rnd();
    const north = z < -40;
    if (r < (north ? 0.45 : 0.14)) conifer(b, x, z, 0.85 + rnd() * 0.35);
    else if (r > 0.9) shrub(b, x, z, 1 + rnd() * 0.5, tones[(rnd() * 3) | 0]);
    else tree(b, x, z, 0.8 + rnd() * 0.5, tones[(rnd() * 3) | 0], rnd);
  }
  // Hecken / Grünstreifen als Übergänge zwischen Zonen und Kontext
  hedge(b, -19.5, -31.5, 36.5, -31.5);
  hedge(b, -21, -29, -21, -7);
  hedge(b, 26, 36.5, 71, 36.5);
  hedge(b, 4, ROAD.z + 6.2, 21, ROAD.z + 6.2, 0.9, 0.8);
  hedge(b, -26, 26, -8, 26, 0.9, 0.8);
  hedge(b, 44, -16, 58, -16, 0.9, 0.8);
  // Fußweg (Kies) vom Wohngebiet zur Straße
  b.box(-58, -0.04, -8, 1.6, 0.1, 30, D.gravel, { ry: 0.08 });
  b.box(-12, -0.04, 21, 1.6, 0.1, 9, D.gravel);
  // Sträucher entlang des Ufers
  for (let z = PLATE.z0 + 6; z < PLATE.z1 - 4; z += 9) {
    const sx = riverX(z) + (rnd() < 0.5 ? -1 : 1) * (RIVER.half + 2.4 + rnd());
    if (Math.abs(z - ROAD.z) > 7) shrub(b, sx, z, 0.8 + rnd() * 0.4, tones[(rnd() * 3) | 0]);
  }

  roadBarriers(b);

  const geometry = bakeAO(b.build(), 0.22, 1.6);

  const keys = (Object.keys(ZONE_KEY_BUILDERS) as ZoneId[]).map((id) => makeZoneKey(id, ZONE_KEY_BUILDERS[id]));
  const water = waterGeometry(PLATE.z0, PLATE.z1);
  return { geometry, keys, water, trees: trees.length };
}
