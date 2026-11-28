import * as THREE from "three";
import { mulberry32 } from "./math";
import { BLD_A, BLD_C, CRANE, NEW_ROAD, PIT, PLATE, RAIL_Z, RIVER_W, SITE, BRIDGE } from "./layout";
import { riverX, type CityBlock } from "./world";

type LineOpts = { dash?: number; w?: number; start: number; dur: number };

class LineSet {
  pos: number[] = [];
  t: number[] = [];
  d: number[] = [];
  dash: number[] = [];
  w: number[] = [];
  add(pts: THREE.Vector3[], o: LineOpts) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += pts[i].distanceTo(pts[i - 1]);
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const l = a.distanceTo(b);
      const ta = o.start + (acc / total) * o.dur;
      const tb = o.start + ((acc + l) / total) * o.dur;
      this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      this.t.push(ta, tb);
      this.d.push(acc, acc + l);
      this.dash.push(o.dash ?? 0, o.dash ?? 0);
      this.w.push(o.w ?? 1, o.w ?? 1);
      acc += l;
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("aT", new THREE.Float32BufferAttribute(this.t, 1));
    g.setAttribute("aD", new THREE.Float32BufferAttribute(this.d, 1));
    g.setAttribute("aDash", new THREE.Float32BufferAttribute(this.dash, 1));
    g.setAttribute("aW", new THREE.Float32BufferAttribute(this.w, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const Y = 0.18;
const v = (x: number, z: number, y = Y) => new THREE.Vector3(x, y, z);
const rectPts = (x0: number, z0: number, x1: number, z1: number) => [v(x0, z0), v(x1, z0), v(x1, z1), v(x0, z1), v(x0, z0)];
const startFor = (x: number, z: number) => Math.min(0.78, (Math.hypot(x, z) / 210) * 0.72);

/** Absteckplan: Höhenlinien, Achsen, Baufelder, Kranradius, Koordinatenkreuze. */
export function buildPlanLines(blocks: CityBlock[]) {
  const rnd = mulberry32(3);
  const L = new LineSet();
  const hx = PLATE.w / 2;
  const hz = PLATE.d / 2;

  // Höhenlinien (verzerrte Ringe um eine Kuppe nordöstlich)
  for (let k = 0; k < 9; k++) {
    const r0 = 26 + k * 21;
    const pts: THREE.Vector3[] = [];
    const ph = rnd() * 6;
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      const r = r0 * (1 + 0.12 * Math.sin(a * 2 + ph) + 0.06 * Math.sin(a * 5 + k));
      const x = 60 + Math.cos(a) * r * 1.25;
      const z = -40 + Math.sin(a) * r;
      if (Math.abs(x) > hx - 2 || Math.abs(z) > hz - 2) {
        if (pts.length > 1) L.add(pts.splice(0), { start: 0.05 + k * 0.03, dur: 0.35, w: k % 4 === 0 ? 0.55 : 0.3 });
        pts.length = 0;
        continue;
      }
      pts.push(v(x, z, 0.12));
    }
    if (pts.length > 1) L.add(pts, { start: 0.05 + k * 0.03, dur: 0.35, w: k % 4 === 0 ? 0.55 : 0.3 });
  }

  // Flussufer
  for (const side of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let z = -hz + 2; z <= hz - 2; z += 4) pts.push(v(riverX(z) + (side * RIVER_W) / 2, z));
    L.add(pts, { start: 0.12, dur: 0.4, w: 0.8 });
  }
  // Straßenachse Ost (Bestand) + Straße im Bau (gestrichelt) + Brücke
  L.add([v(SITE.x1, 0), v(hx - 2, 0)], { start: 0.18, dur: 0.3, w: 0.9 });
  for (const s of [-4.5, 4.5]) L.add([v(SITE.x1, s), v(hx - 2, s)], { start: 0.22, dur: 0.3, w: 0.45 });
  L.add([v(SITE.x0, NEW_ROAD.z), v(BRIDGE.x0 - 8, NEW_ROAD.z)], { start: 0.2, dur: 0.3, dash: 3, w: 1 });
  for (const s of [-5.5, 5.5]) L.add([v(SITE.x0, NEW_ROAD.z + s), v(BRIDGE.x1, NEW_ROAD.z + s)], { start: 0.26, dur: 0.3, dash: 1.4, w: 0.5 });
  L.add(rectPts(BRIDGE.x0, NEW_ROAD.z - 5, BRIDGE.x1, NEW_ROAD.z + 5), { start: 0.4, dur: 0.15, w: 0.9 });
  // Bahnachse mit Schwellen-Ticks
  L.add([v(-hx + 2, RAIL_Z), v(hx - 2, RAIL_Z)], { start: 0.15, dur: 0.35, w: 0.9, dash: 8 });
  for (let x = -hx + 6; x < hx - 4; x += 12) L.add([v(x, RAIL_Z - 2), v(x, RAIL_Z + 2)], { start: startFor(x, RAIL_Z) * 0.8 + 0.1, dur: 0.05, w: 0.5 });

  // Baufeld + Baukörper
  L.add(rectPts(SITE.x0, SITE.z0, SITE.x1, SITE.z1), { start: 0.02, dur: 0.22, dash: 2.2, w: 1 });
  for (const B of [BLD_A, BLD_C, PIT]) {
    L.add(rectPts(B.x0, B.z0, B.x1, B.z1), { start: 0.08, dur: 0.16, w: 1 });
    L.add([v(B.x0, B.z0), v(B.x1, B.z1)], { start: 0.2, dur: 0.1, w: 0.45 });
    L.add([v(B.x1, B.z0), v(B.x0, B.z1)], { start: 0.22, dur: 0.1, w: 0.45 });
  }
  // Kran-Schwenkradius
  {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      pts.push(v(CRANE.x + Math.cos(a) * CRANE.jib, CRANE.z + Math.sin(a) * CRANE.jib));
    }
    L.add(pts, { start: 0.14, dur: 0.3, dash: 2.5, w: 0.6 });
    L.add([v(CRANE.x - 3, CRANE.z), v(CRANE.x + 3, CRANE.z)], { start: 0.1, dur: 0.05, w: 1 });
    L.add([v(CRANE.x, CRANE.z - 3), v(CRANE.x, CRANE.z + 3)], { start: 0.1, dur: 0.05, w: 1 });
  }
  // Messpunkt-Strahlen
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    L.add([v(Math.cos(a) * 5, Math.sin(a) * 5), v(Math.cos(a) * 60, Math.sin(a) * 60)], { start: 0.0, dur: 0.25, w: 0.35, dash: 1.2 });
  }
  // Stadt-Grundrisse
  for (const b of blocks) {
    const s = startFor(b.x, b.z) + 0.1 + rnd() * 0.06;
    L.add(rectPts(b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2), { start: s, dur: 0.12, w: 0.42 });
  }
  // Punktraster (10 m) als Planblatt
  for (let x = -170; x <= 170; x += 10) L.add([v(x, -130, 0.1), v(x, 130, 0.1)], { start: (Math.abs(x) / hx) * 0.3, dur: 0.25, w: 0.32, dash: -10 });
  for (let z = -120; z <= 120; z += 10) L.add([v(-180, z, 0.1), v(180, z, 0.1)], { start: (Math.abs(z) / hz) * 0.3, dur: 0.25, w: 0.32, dash: -10 });
  // Koordinatenkreuze (20-m-Raster)
  for (let x = -hx + 20; x < hx; x += 40)
    for (let z = -hz + 10; z < hz; z += 40) {
      const s = startFor(x, z) + 0.05;
      L.add([v(x - 1.5, z), v(x + 1.5, z)], { start: s, dur: 0.04, w: 0.6 });
      L.add([v(x, z - 1.5), v(x, z + 1.5)], { start: s, dur: 0.04, w: 0.6 });
    }
  return L.build();
}

/** Gestrichelte graue Bögen zu unpassenden Firmen. */
export function buildDashedArcs(targets: { x: number; z: number }[], origin: THREE.Vector3) {
  const L = new LineSet();
  targets.forEach((t, i) => {
    const end = new THREE.Vector3(t.x, 0.5, t.z);
    const mid = origin.clone().lerp(end, 0.5);
    mid.y = origin.distanceTo(end) * 0.22;
    const c = new THREE.QuadraticBezierCurve3(origin, mid, end);
    L.add(c.getPoints(60), { start: 0.25 + i * 0.12, dur: 0.45, dash: 4, w: 0.8 });
  });
  return L.build();
}
