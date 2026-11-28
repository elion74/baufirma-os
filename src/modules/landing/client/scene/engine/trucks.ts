import * as THREE from "three";
import { GeoBuilder } from "./builder";
import { C } from "./palette";

const WHEEL_R = 0.55;
const CAB_GLASS = "#8A9399";

function cab(b: GeoBuilder, zFront: number) {
  // Fahrerhaus (ink) mit hellen Scheiben, Front bei zFront
  const z = zFront - 1.0;
  b.box(0, 1.0, z, 2.5, 2.25, 2.0, C.ink, { edges: true });
  b.box(0, 3.25, z - 0.2, 2.3, 0.35, 1.5, C.ink2);
  b.box(0, 2.05, zFront + 0.005, 2.2, 0.95, 0.04, CAB_GLASS);
  b.box(1.255, 2.05, z + 0.35, 0.03, 0.85, 1.0, CAB_GLASS);
  b.box(-1.255, 2.05, z + 0.35, 0.03, 0.85, 1.0, CAB_GLASS);
  b.box(0, 0.55, zFront + 0.05, 2.5, 0.5, 0.25, C.ink2);
  b.box(0, 3.6, z - 0.4, 0.3, 0.18, 0.3, C.safety); // Rundumleuchte
  b.box(0.95, 1.1, zFront + 0.03, 0.35, 0.18, 0.04, C.chalk);
  b.box(-0.95, 1.1, zFront + 0.03, 0.35, 0.18, 0.04, C.chalk);
}

function chassis(b: GeoBuilder, z0: number, z1: number) {
  b.box(0, 0.75, (z0 + z1) / 2, 1.1, 0.35, z1 - z0, C.ink);
  // Kotflügel
  for (const z of [-1.4, -2.8]) {
    b.box(1.2, 1.15, z, 0.3, 0.08, 1.3, C.ink2);
    b.box(-1.2, 1.15, z, 0.3, 0.08, 1.3, C.ink2);
  }
}

export function dumpTruckGeo() {
  const b = new GeoBuilder();
  chassis(b, -4, 3.9);
  cab(b, 4.1);
  // Mulde
  const z0 = -4.0;
  const z1 = 2.2;
  const L = z1 - z0;
  const zc = (z0 + z1) / 2;
  b.box(0, 1.15, zc, 2.45, 0.18, L, C.ink2, { edges: true });
  b.box(1.17, 1.33, zc, 0.12, 1.35, L, C.steel, { edges: true });
  b.box(-1.17, 1.33, zc, 0.12, 1.35, L, C.steel, { edges: true });
  b.box(0, 1.33, z1 - 0.06, 2.45, 1.6, 0.12, C.steel, { edges: true });
  b.box(0, 1.33, z0 + 0.06, 2.45, 1.35, 0.12, C.steel, { edges: true });
  b.box(0, 2.93, z1 + 0.2, 2.45, 0.1, 0.8, C.steel);
  for (let z = z0 + 0.8; z < z1 - 0.3; z += 1.2) {
    b.box(1.25, 1.4, z, 0.04, 1.2, 0.12, C.ink2);
    b.box(-1.25, 1.4, z, 0.04, 1.2, 0.12, C.ink2);
  }
  return { geometry: b.build(), edges: b.buildEdges() };
}

export function dirtGeo() {
  const b = new GeoBuilder();
  const g = new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1.05, 0.7, 2.6);
  b.geo(g, C.soil, 0, 0, 0);
  return b.build();
}

export function mixerTruckGeo() {
  const b = new GeoBuilder();
  chassis(b, -4, 3.9);
  cab(b, 4.1);
  // Wassertank, Trichter, Rutsche
  b.cyl(0, 1.1, 2.0, 0.45, 0.45, 0.5, 10, C.steel, { rx: Math.PI / 2 });
  b.box(0, 1.1, -3.9, 1.6, 1.2, 0.5, C.ink2);
  b.cyl(0, 2.6, -3.95, 0.55, 0.3, 0.9, 10, C.ink2);
  b.box(0, 1.9, -4.5, 0.35, 0.12, 1.4, C.steel, { rx: 0.35 });
  // Drehtrommel-Böcke
  b.box(0, 1.1, 1.3, 1.6, 1.3, 0.3, C.ink2);
  b.box(0, 1.1, -3.4, 1.6, 1.9, 0.3, C.ink2);
  return { geometry: b.build(), edges: b.buildEdges() };
}

export function drumGeo() {
  // Mischtrommel (Lathe) entlang +y, später um x gekippt
  const prof: THREE.Vector2[] = [];
  const pts: [number, number][] = [
    [0.01, -2.9],
    [0.45, -2.8],
    [0.85, -2.2],
    [1.18, -1.0],
    [1.2, 0.4],
    [0.95, 1.7],
    [0.55, 2.6],
    [0.42, 2.85],
    [0.01, 2.9],
  ];
  for (const [r, y] of pts) prof.push(new THREE.Vector2(r, y));
  const lathe = new THREE.LatheGeometry(prof, 22);
  lathe.computeVertexNormals();
  const b = new GeoBuilder();
  const g = b.geo(lathe, C.paper, 0, 0, 0);
  // Spiralstreifen, damit die Rotation lesbar ist
  const pos = g.attributes.position;
  const col = g.attributes.color as THREE.BufferAttribute;
  const ink = new THREE.Color(C.ink2);
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getX(i), pos.getZ(i)) / (Math.PI * 2);
    const s = (((a + pos.getY(i) * 0.16) % 1) + 1) % 1;
    if (s < 0.2) col.setXYZ(i, ink.r, ink.g, ink.b);
  }
  return b.build();
}

export function wheelGeo() {
  const b = new GeoBuilder();
  const tire = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.5, 14);
  tire.rotateZ(Math.PI / 2);
  b.geo(tire, C.ink);
  const hub = new THREE.CylinderGeometry(0.28, 0.28, 0.52, 7);
  hub.rotateZ(Math.PI / 2);
  b.geo(hub, C.steel);
  b.box(0, -0.06, 0.18, 0.54, 0.12, 0.12, C.chalk);
  return b.build();
}

export const TRUCK_WHEELS: [number, number][] = [
  [1.15, 3.0],
  [-1.15, 3.0],
  [1.15, -1.4],
  [-1.15, -1.4],
  [1.15, -2.8],
  [-1.15, -2.8],
];
export { WHEEL_R };

/** Trapezprofil: Weg s(t) für Strecke D mit vmax/a. Rückgabe Gesamtdauer über total(). */
export function trapezoid(D: number, vmax: number, acc: number) {
  const ta = vmax / acc;
  const da = 0.5 * acc * ta * ta;
  let v = vmax;
  let tA = ta;
  let tC = 0;
  if (2 * da > D) {
    tA = Math.sqrt(D / acc);
    v = acc * tA;
  } else tC = (D - 2 * da) / vmax;
  const total = 2 * tA + tC;
  return {
    total,
    at(t: number) {
      if (t <= 0) return 0;
      if (t >= total) return D;
      if (t < tA) return 0.5 * acc * t * t;
      const sA = 0.5 * acc * tA * tA;
      if (t < tA + tC) return sA + v * (t - tA);
      const td = total - t;
      return D - 0.5 * acc * td * td;
    },
  };
}

export type TruckPath = { curve: THREE.CatmullRomCurve3; length: number; stopS: number };

export function makePath(points: [number, number][], stop: [number, number]): TruckPath {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    "centripetal",
  );
  curve.arcLengthDivisions = 600;
  const length = curve.getLength();
  let best = 0;
  let bd = Infinity;
  const p = new THREE.Vector3();
  for (let i = 0; i <= 600; i++) {
    curve.getPointAt(i / 600, p);
    const d = Math.hypot(p.x - stop[0], p.z - stop[1]);
    if (d < bd) {
      bd = d;
      best = i / 600;
    }
  }
  return { curve, length, stopS: best * length };
}
