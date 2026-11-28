import * as THREE from "three";
import { GeoBuilder } from "./builder";
import { C } from "./palette";
import { BLD_A, BRIDGE, NEW_ROAD, PIT, PLATE, RAIL_Z, SITE } from "./layout";

/** Rohbau Gebäude A: alle Geschosse als eine Geometrie, Wachstum per Clip-Ebene (y). */
export function buildTowerA() {
  const b = new GeoBuilder();
  const { x0, x1, z0, z1, floorH, floors } = BLD_A;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const colsX = [x0 + 0.6, x0 + w * 0.25, cx, x0 + w * 0.75, x1 - 0.6];
  const colsZ = [z0 + 0.6, cz, z1 - 0.6];
  for (let f = 0; f < floors; f++) {
    const y = 0.35 + f * floorH;
    for (const x of colsX) for (const z of colsZ) b.box(x, y, z, 0.45, floorH - 0.3, 0.45, C.rule, { edges: true });
    // Kern (Treppenhaus) aus Wandscheiben
    b.box(cx - 2.8, y, cz, 0.3, floorH - 0.3, 5, C.rule, { edges: true });
    b.box(cx + 2.8, y, cz, 0.3, floorH - 0.3, 5, C.rule, { edges: true });
    b.box(cx, y, cz - 2.5, 5.6, floorH - 0.3, 0.3, C.rule, { edges: true });
    b.box(cx, y + floorH - 0.3, cz, w, 0.3, d, C.concrete, { edges: true });
  }
  return { geometry: b.build(), edges: b.buildEdges()! };
}

/** Schalungskörbe um die Stützen des aktuellen Geschosses (wird in y verschoben). */
export function buildFormwork() {
  const b = new GeoBuilder();
  const { x0, x1, z0, z1, floorH } = BLD_A;
  const w = x1 - x0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const colsX = [x0 + 0.6, x0 + w * 0.25, cx, x0 + w * 0.75, x1 - 0.6];
  const colsZ = [z0 + 0.6, cz, z1 - 0.6];
  for (const x of colsX) for (const z of colsZ) b.box(x, 0, z, 0.7, floorH - 0.9, 0.7, C.steel, { edges: true });
  // Randschalung / Seitenschutz an der Deckenkante
  const hx = w / 2 + 0.2;
  const hz = (z1 - z0) / 2 + 0.2;
  b.box(cx, 0, z0 - 0.2, w + 0.4, 1.1, 0.06, C.safety);
  b.box(cx, 0, z1 + 0.2, w + 0.4, 1.1, 0.06, C.safety);
  b.box(cx - hx, 0, cz, 0.06, 1.1, hz * 2, C.safety);
  b.box(cx + hx, 0, cz, 0.06, 1.1, hz * 2, C.safety);
  return b.build();
}

function lineGeo(segs: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(segs), 3));
  return g;
}

/** Gerüst an Süd- und Ostseite von Gebäude A als Linien (eine Etage voraus, per Clip). */
export function buildScaffold() {
  const s: number[] = [];
  const { x0, x1, z1, floorH, floors } = BLD_A;
  const H = floors * floorH + 2;
  const off = [1.0, 2.1];
  const L = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => s.push(ax, ay, az, bx, by, bz);
  // Südseite (z = z1)
  for (let x = x0 - 1.5; x <= x1 + 1.5 + 0.01; x += 2.5) for (const o of off) L(x, 0, z1 + o, x, H, z1 + o);
  for (let y = 1; y <= H; y += 2) for (const o of off) L(x0 - 1.5, y, z1 + o, x1 + 1.5, y, z1 + o);
  for (let x = x0 - 1.5, k = 0; x < x1 + 1.5; x += 2.5, k++)
    for (let y = 1; y < H - 2; y += 4) L(x, y, z1 + off[1], x + 2.5, y + 2, z1 + off[1]);
  // Ostseite (x = x1)
  const { z0 } = BLD_A;
  for (let z = z0 - 1.5; z <= z1 + 1.5 + 0.01; z += 2.5) for (const o of off) L(x1 + o, 0, z, x1 + o, H, z);
  for (let y = 1; y <= H; y += 2) for (const o of off) L(x1 + o, y, z0 - 1.5, x1 + o, y, z1 + 1.5);
  for (let z = z0 - 1.5; z < z1 + 1.5; z += 2.5) for (let y = 3; y < H - 2; y += 4) L(x1 + off[1], y, z, x1 + off[1], y + 2, z + 2.5);
  return lineGeo(s);
}

/** Gerüstbeläge (helle Bohlen) als Flächen. */
export function buildScaffoldDecks() {
  const b = new GeoBuilder();
  const { x0, x1, z0, z1, floorH, floors } = BLD_A;
  for (let f = 1; f <= floors + 1; f++) {
    const y = 0.35 + f * floorH - 0.3;
    b.box((x0 + x1) / 2, y, z1 + 1.55, x1 - x0 + 3, 0.06, 1.0, C.rule);
    b.box(x1 + 1.55, y, (z0 + z1) / 2, 1.0, 0.06, z1 - z0 + 3, C.rule);
  }
  return b.build();
}

/** Bewehrungskorb in der Baugrube (Gebäude B). */
export function buildRebar() {
  const s: number[] = [];
  const y = -PIT.depth + 0.25;
  const xa = PIT.x0 + PIT.slope + 0.6;
  const xb = PIT.x1 - PIT.slope - 6;
  const za = PIT.z0 + PIT.slope + 0.6;
  const zb = PIT.z1 - PIT.slope - 0.6;
  for (let x = xa; x <= xb; x += 0.75) s.push(x, y, za, x, y, zb);
  for (let z = za; z <= zb; z += 0.75) s.push(xa, y, z, xb, y, z);
  // Anschlusseisen
  for (let x = xa; x <= xb; x += 1.5) {
    s.push(x, y, za, x, y + 1.6, za);
    s.push(x, y, zb, x, y + 1.6, zb);
  }
  for (let z = za; z <= zb; z += 1.5) s.push(xa, y, z, xa, y + 1.6, z);
  return lineGeo(s);
}

/** Neue Straße (Asphalt, Bordsteine) und Brückenüberbau – wachsen von der Baustelle Richtung Fluss. */
export function buildNewRoad() {
  const b = new GeoBuilder();
  const z = NEW_ROAD.z;
  const bx0 = BRIDGE.x0;
  const bx1 = BRIDGE.x1;
  const deckTop = 1.75;
  const ramp = 16;
  const strip = (xa: number, xb: number) => {
    b.box((xa + xb) / 2, 0, z, xb - xa, 0.25, 11, C.gravel);
    b.box((xa + xb) / 2, 0.25, z, xb - xa, 0.12, 8, C.asphalt);
    b.box((xa + xb) / 2, 0.25, z - 4.6, xb - xa, 0.22, 1.4, C.paper);
    b.box((xa + xb) / 2, 0.25, z + 4.6, xb - xa, 0.22, 1.4, C.paper);
    for (let x = xa + 2; x < xb - 2; x += 6) b.box(x, 0.375, z, 3, 0.02, 0.16, C.chalk);
  };
  strip(bx1 + ramp, SITE.x0);
  strip(-PLATE.w / 2 + 0.5, bx0 - ramp);
  // Rampen (geneigte Dammkörper)
  const rampBox = (xa: number, xb: number, ya: number, yb: number, w: number, col: string) => {
    const g = new THREE.BoxGeometry(xb - xa, 1, w).toNonIndexed();
    g.translate((xa + xb) / 2, 0.5, z);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getX(i) - xa) / (xb - xa);
      p.setY(i, p.getY(i) > 0.5 ? ya + (yb - ya) * t : 0);
    }
    g.computeVertexNormals();
    b.add(g, col, undefined, { edges: true });
  };
  rampBox(bx1, bx1 + ramp, deckTop, 0.37, 11, C.rule);
  rampBox(bx1, bx1 + ramp, deckTop + 0.02, 0.39, 8, C.asphalt);
  rampBox(bx0 - ramp, bx0, 0.37, deckTop, 11, C.rule);
  rampBox(bx0 - ramp, bx0, 0.39, deckTop + 0.02, 8, C.asphalt);
  // Brückenüberbau (Hohlkasten) + Kappen + Geländer
  const L = bx1 - bx0;
  const cx = (bx0 + bx1) / 2;
  b.box(cx, 0.75, z, L, 0.9, 9, C.concrete, { edges: true });
  b.box(cx, 1.65, z, L, 0.12, 8, C.asphalt);
  b.box(cx, 1.65, z - 4.3, L, 0.3, 0.8, C.paper);
  b.box(cx, 1.65, z + 4.3, L, 0.3, 0.8, C.paper);
  b.box(cx, 2.85, z - 4.55, L, 0.05, 0.05, C.steel);
  b.box(cx, 2.85, z + 4.55, L, 0.05, 0.05, C.steel);
  for (let x = bx0; x <= bx1; x += 2) {
    b.box(x, 1.95, z - 4.55, 0.05, 0.9, 0.05, C.steel);
    b.box(x, 1.95, z + 4.55, 0.05, 0.9, 0.05, C.steel);
  }
  return { geometry: b.build(), edges: b.buildEdges() };
}

/** Gleis: Schwellen (instanziert) + Schienen; Bau per Clip-Ebene in x. */
export function buildRail() {
  const b = new GeoBuilder();
  const hx = PLATE.w / 2 - 1;
  b.box(0, 0.85, RAIL_Z - 0.75, hx * 2, 0.16, 0.08, C.ink2);
  b.box(0, 0.85, RAIL_Z + 0.75, hx * 2, 0.16, 0.08, C.ink2);
  // Oberleitungsmasten
  for (let x = -hx + 10; x < hx; x += 36) {
    b.box(x, 0.85, RAIL_Z - 3, 0.25, 7, 0.25, C.steel);
    b.box(x + 0, 7.2, RAIL_Z - 1.6, 0.12, 0.12, 3, C.steel);
  }
  const rails = b.build();
  const sb = new GeoBuilder();
  sb.box(0, 0, 0, 0.26, 0.14, 2.5, C.rule);
  const sleeperGeo = sb.build();
  const n = Math.floor((hx * 2) / 1.2);
  const sleepers = new THREE.InstancedMesh(sleeperGeo, undefined, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    m.makeTranslation(-hx + i * 1.2 + 0.6, 0.85, RAIL_Z);
    sleepers.setMatrixAt(i, m);
  }
  return { rails, sleepers };
}
