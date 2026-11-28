import * as THREE from "three";
import { GeoBuilder, trs } from "./builder";
import { C } from "./palette";
import { mulberry32 } from "./math";
import {
  BLD_A,
  BLD_C,
  CRANE,
  HAUL_Z,
  PIT,
  PLATE,
  RAIL_Z,
  RIVER_W,
  RIVER_X,
  SITE,
  SITE_OFFICE,
  YARD,
  BRIDGE,
} from "./layout";

/** Flussmitte (sanfte Mäander). */
export const riverX = (z: number) => RIVER_X + Math.sin(z * 0.018 + 0.6) * 9 + Math.sin(z * 0.047) * 3;

function quad(a: number[], b: number[], c: number[], d: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3));
  g.computeVertexNormals();
  return g;
}

/** Flache Polygonfläche aus xz-Punkten bei Höhe y (Shape → rotiert). */
function flat(points: [number, number][], y: number, holes: [number, number][][] = []) {
  const s = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const g = new THREE.ShapeGeometry(s, 4);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

const rect = (x0: number, z0: number, x1: number, z1: number): [number, number][] => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];

export type CityBlock = { x: number; z: number; w: number; d: number; h: number };

/** Statische Welt: Modellplatte, Stadt, Fluss, Straßen, Lager, Gebäude C, Baugrube. */
export function buildStatic(quality: "high" | "low") {
  const rnd = mulberry32(7);
  const b = new GeoBuilder();
  const hx = PLATE.w / 2;
  const hz = PLATE.d / 2;

  // ── Modellplatte mit Loch für die Baugrube ─────────────────────────────
  const pitHole = rect(PIT.x0, PIT.z0, PIT.x1, PIT.z1).reverse();
  b.geo(flat(rect(-hx, -hz, hx, hz), 0, [pitHole]), C.concrete);
  const skirt = 3.5;
  b.box(0, -skirt, -hz, PLATE.w, skirt, 0.4, C.ink2);
  b.box(0, -skirt, hz, PLATE.w, skirt, 0.4, C.ink2);
  b.box(-hx, -skirt, 0, 0.4, skirt, PLATE.d, C.ink2);
  b.box(hx, -skirt, 0, 0.4, skirt, PLATE.d, C.ink2);

  // ── Baugrube (Gebäude B) ──────────────────────────────────────────────
  const D = PIT.depth;
  const s = PIT.slope;
  const top = [
    [PIT.x0, 0, PIT.z0],
    [PIT.x1, 0, PIT.z0],
    [PIT.x1, 0, PIT.z1],
    [PIT.x0, 0, PIT.z1],
  ];
  const bot = [
    [PIT.x0 + s, -D, PIT.z0 + s],
    [PIT.x1 - s, -D, PIT.z0 + s],
    [PIT.x1 - s, -D, PIT.z1 - s],
    [PIT.x0 + s, -D, PIT.z1 - s],
  ];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    b.add(quad(top[i], bot[i], bot[j], top[j]), C.soilDark);
  }
  b.geo(flat(rect(PIT.x0 + s, PIT.z0 + s, PIT.x1 - s, PIT.z1 - s), -D), C.soil);
  // Magerbeton-Sauberkeitsschicht + Fundamentschalung
  b.box((PIT.x0 + PIT.x1) / 2 - 2, -D, (PIT.z0 + PIT.z1) / 2, 12, 0.12, 8, C.rule);
  for (const [fx, fz] of [
    [10.5, -21],
    [14.5, -21],
    [18.5, -21],
    [10.5, -16],
    [14.5, -16],
    [18.5, -16],
  ])
    b.box(fx, -D + 0.12, fz, 1.6, 0.7, 1.6, C.ink2, { edges: true });
  // Erdhaufen am Grubenrand
  b.geo(new THREE.ConeGeometry(4.5, 3.2, 7), C.soil, 36.5, 1.6, -16, { ry: 0.4, edges: 40 });
  b.geo(new THREE.ConeGeometry(3, 2, 6), C.soilDark, 34, 1, -21, { ry: 1.1, edges: 40 });

  // ── Baustellenflächen ─────────────────────────────────────────────────
  const gravel = rect(SITE.x0, SITE.z0, SITE.x1, SITE.z1);
  b.geo(flat(gravel, 0.03, [rect(PIT.x0 - 0.6, PIT.z0 - 0.6, PIT.x1 + 0.6, PIT.z1 + 0.6).reverse()]), C.gravel);
  // Baustraße (verdichtet) + Wendeschleife
  b.geo(flat(rect(-10, -HAUL_Z - 2.3, SITE.x1, HAUL_Z + 2.3), 0.05), C.soil);
  {
    const pts: [number, number][] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      pts.push([-13 + Math.cos(a) * 7.2, Math.sin(a) * 7.2]);
    }
    b.geo(flat(pts, 0.05), C.soil);
  }
  // Kranfundament und Lagerplatte
  b.box(CRANE.x, 0, CRANE.z, 7, 0.6, 7, C.rule, { edges: true });
  b.box((YARD.x0 + YARD.x1) / 2, 0.03, (YARD.z0 + YARD.z1) / 2, YARD.x1 - YARD.x0, 0.08, YARD.z1 - YARD.z0, C.concrete);

  // ── Bauzaun mit Toren ─────────────────────────────────────────────────
  const fenceH = 2;
  const fence = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 3.5));
    const ry = Math.atan2(-(bz - az), bx - ax);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      b.box(ax + (bx - ax) * t, 0, az + (bz - az) * t, 0.12, fenceH, 0.12, C.steel);
    }
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    b.box(mx, fenceH - 0.08, mz, len, 0.06, 0.05, C.steel, { ry });
    b.box(mx, 0.15, mz, len, 0.06, 0.05, C.steel, { ry });
    // Bauzaungitter als helle Fläche
    b.box(mx, 0.2, mz, len, fenceH - 0.3, 0.02, C.rule, { ry });
  };
  fence(SITE.x0, SITE.z0, SITE.x1, SITE.z0);
  fence(SITE.x0, SITE.z1, SITE.x1, SITE.z1);
  fence(SITE.x0, SITE.z0, SITE.x0, -6);
  fence(SITE.x0, 4, SITE.x0, SITE.z1);
  fence(SITE.x1, SITE.z0, SITE.x1, -6);
  fence(SITE.x1, 6, SITE.x1, SITE.z1);

  // ── Zufahrtsstraße Ost (Bestand) ──────────────────────────────────────
  const roadW = 9;
  b.geo(flat(rect(SITE.x1, -roadW / 2, hx, roadW / 2), 0.06), C.asphalt);
  b.box((SITE.x1 + hx) / 2, 0, -roadW / 2 - 1.2, hx - SITE.x1, 0.18, 2.4, C.paper);
  b.box((SITE.x1 + hx) / 2, 0, roadW / 2 + 1.2, hx - SITE.x1, 0.18, 2.4, C.paper);
  for (let x = SITE.x1 + 3; x < hx - 2; x += 6) b.box(x, 0.065, 0, 3, 0.02, 0.18, C.chalk);

  // ── Fluss mit Böschung ────────────────────────────────────────────────
  {
    const n = 60;
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const z = -hz + (i / n) * PLATE.d;
      const cx = riverX(z);
      left.push([cx - RIVER_W / 2, z]);
      right.push([cx + RIVER_W / 2, z]);
    }
    b.geo(flat([...left, ...right.reverse()], 0.04), C.water);
    // Uferkante als feine helle Linie
    for (let i = 0; i < n; i++) {
      const z0 = -hz + (i / n) * PLATE.d;
      const z1 = -hz + ((i + 1) / n) * PLATE.d;
      for (const side of [-1, 1]) {
        const a = new THREE.Vector3(riverX(z0) + (side * RIVER_W) / 2, 0.05, z0);
        const c = new THREE.Vector3(riverX(z1) + (side * RIVER_W) / 2, 0.05, z1);
        b.strut(a, c, 0.35, C.rule);
      }
    }
  }

  // ── Brücke (Tender-Objekt): Widerlager und Pfeiler stehen, Überbau wächst (siehe progressive.ts)
  const brZ = BRIDGE.z;
  const rcx = riverX(brZ);
  b.box(BRIDGE.x0, 0, brZ, 2.4, 0.75, 12, C.rule, { edges: true });
  b.box(BRIDGE.x1, 0, brZ, 2.4, 0.75, 12, C.rule, { edges: true });
  for (const px of [rcx - 5.5, rcx + 5.5]) {
    b.box(px, 0, brZ, 1.4, 0.55, 5.5, C.rule, { edges: true });
    b.box(px, 0.55, brZ, 1.9, 0.2, 9, C.rule, { edges: true });
  }
  // Behelfsbrücke (Bestand, schmal, Stahl) daneben
  b.box(rcx, 1.0, brZ + 13, RIVER_W + 8, 0.35, 4.5, C.steel, { edges: true });
  b.box(rcx, 1.35, brZ + 10.9, RIVER_W + 8, 0.5, 0.06, C.steel);
  b.box(rcx, 1.35, brZ + 15.1, RIVER_W + 8, 0.5, 0.06, C.steel);
  for (const px of [rcx - 6, rcx, rcx + 6]) b.box(px, 0, brZ + 13, 0.4, 1.0, 3.2, C.steel);

  // ── Bahn-Damm (Schotterbett liegt bereits, Gleis baut progressive.ts) ──
  b.box(0, 0, RAIL_Z, PLATE.w - 1, 0.5, 7.5, C.rule);
  b.box(0, 0.5, RAIL_Z, PLATE.w - 1, 0.35, 5, C.gravel);
  // Bahnbrücke über den Fluss
  {
    const rx = riverX(RAIL_Z);
    b.box(rx, 0.85, RAIL_Z, RIVER_W + 8, 0.6, 6, C.steel, { edges: true });
  }

  // ── Stadtkulisse ──────────────────────────────────────────────────────
  const blocks: CityBlock[] = [];
  const parks: CityBlock[] = [];
  const bw = 34;
  const bd = 26;
  const street = 10;
  for (let gx = -hx + 8; gx + bw < hx - 4; gx += bw + street) {
    for (let gz = -hz + 8; gz + bd < hz - 4; gz += bd + street) {
      const x0 = gx;
      const x1 = gx + bw;
      const z0 = gz;
      const z1 = gz + bd;
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      const hit = (ax0: number, az0: number, ax1: number, az1: number) => x1 > ax0 && x0 < ax1 && z1 > az0 && z0 < az1;
      if (hit(SITE.x0 - 8, SITE.z0 - 8, SITE.x1 + 8, SITE.z1 + 8)) continue;
      if (hit(-hx, RAIL_Z - 6, hx, RAIL_Z + 6)) continue;
      if (hit(SITE.x1, -9, hx, 9)) continue;
      if (hit(-hx, -12, SITE.x0, 8)) continue;
      const rxc = riverX(cz);
      if (x1 > rxc - RIVER_W / 2 - 10 && x0 < rxc + RIVER_W / 2 + 10) {
        parks.push({ x: cx, z: cz, w: bw, d: bd, h: 0 });
        continue;
      }
      const dist = Math.hypot(cx, cz);
      if (rnd() < 0.16) {
        parks.push({ x: cx, z: cz, w: bw, d: bd, h: 0 });
        continue;
      }
      // Gehweg-Sockel
      b.box(cx, 0, cz, bw, 0.2, bd, C.paper);
      // Blockrand: 2–4 Baukörper, nach außen höher (Stadtkante)
      const split = rnd() < 0.5 ? 2 : 3;
      const tall = 0.8 + Math.min(0.55, dist / 260);
      for (let i = 0; i < split; i++) {
        const w = (bw - 3) / split - 1.2;
        const x = x0 + 1.5 + w / 2 + i * (w + 1.2);
        for (const side of [-1, 1]) {
          const dd = 8 + rnd() * 3;
          const z = side < 0 ? z0 + 1.5 + dd / 2 : z1 - 1.5 - dd / 2;
          const h = (6 + Math.floor(rnd() * 5) * 3.2) * tall;
          const col = rnd() < 0.5 ? C.paper : rnd() < 0.5 ? C.concrete : "#DDD9D1";
          b.box(x, 0.2, z, w, h, dd, col, { edges: true });
          blocks.push({ x, z, w, d: dd, h });
          if (rnd() < 0.35) b.box(x + (rnd() - 0.5) * w * 0.4, 0.2 + h, z, 2.4, 1.4, 2, C.rule, { edges: true });
        }
      }
    }
  }

  // ── Lagerplatz ────────────────────────────────────────────────────────
  // Bewehrungsbündel (Abholpunkt des Krans)
  const rebar = (x: number, y: number, z: number, ry: number) => {
    for (let i = 0; i < 9; i++) {
      const ox = ((i % 3) - 1) * 0.14;
      const oy = Math.floor(i / 3) * 0.14;
      const g = new THREE.CylinderGeometry(0.05, 0.05, 6, 5);
      g.rotateZ(Math.PI / 2);
      b.add(g, C.ink2, trs(x, y + 0.1 + oy, z + ox, { ry }));
    }
  };
  for (let k = 0; k < 4; k++) {
    b.box(YARD.pick.x - 3, 0.1, YARD.pick.z - 2 + k * 1.2, 0.2, 0.12, 0.2, C.steel);
    rebar(YARD.pick.x - 3, 0.12, YARD.pick.z - 2 + k * 1.2, 0);
  }
  // Paletten mit Steinen
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const x = YARD.x0 + 2 + i * 1.8;
      const z = YARD.z1 - 2.5 - j * 1.8;
      b.box(x, 0.1, z, 1.2, 0.14, 1.0, C.ink2);
      b.box(x, 0.24, z, 1.1, 0.7 + ((i + j) % 2) * 0.3, 0.95, C.concrete, { edges: true });
    }
  // Betonrohre (gestapelt)
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 3 - row; i++) {
      const g = new THREE.CylinderGeometry(0.6, 0.6, 2.5, 14, 1, true);
      g.rotateX(Math.PI / 2);
      b.add(g, C.rule, trs(YARD.x1 - 4 + i * 1.22 + row * 0.61, 0.7 + row * 1.04, YARD.z0 + 3), { edges: 35 });
    }
  // Schaltafeln
  for (let i = 0; i < 6; i++) b.box(YARD.x1 - 5, 0.1 + i * 0.12, YARD.z1 - 4, 2.7, 0.1, 1.35, i % 2 ? C.ink2 : C.steel);
  for (let i = 0; i < 5; i++) b.box(YARD.x1 - 1.5, 0.1 + i * 0.12, YARD.z1 - 4, 2.7, 0.1, 1.35, C.ink2);

  // Containerburg (Bauleitung)
  const cont = (x: number, y: number, z: number, col: string) => {
    b.box(x, y, z, 6.06, 2.6, 2.44, col, { edges: true });
    for (let k = -1; k <= 1; k++) b.box(x + k * 1.9, y + 1.0, z + 1.23, 1.0, 0.9, 0.02, C.glass);
  };
  for (let i = 0; i < 3; i++) cont(SITE_OFFICE.x, 0.05, SITE_OFFICE.z - 3 + i * 2.6, i === 1 ? C.steel : C.paper);
  for (let i = 0; i < 2; i++) cont(SITE_OFFICE.x, 2.65, SITE_OFFICE.z - 1.7 + i * 2.6, C.paper);
  b.strut({ x: SITE_OFFICE.x - 3.3, y: 0, z: SITE_OFFICE.z + 3.5 }, { x: SITE_OFFICE.x - 3.3, y: 2.65, z: SITE_OFFICE.z + 0.8 }, 0.9, C.steel);
  // Zementsilo
  b.cyl(2, 3, -13, 1.3, 1.3, 7, 14, C.paper, { edges: 30 });
  b.geo(new THREE.ConeGeometry(1.3, 1.8, 14), C.paper, 2, 2.1, -13, { rx: Math.PI });
  for (const [ox, oz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    b.box(2 + ox * 0.95, 0, -13 + oz * 0.95, 0.15, 3.1, 0.15, C.steel);
  // Leitbaken entlang der Baustraße
  for (let x = 8; x < 42; x += 4) b.box(x, 0.05, HAUL_Z + 3, 0.25, 0.9, 0.12, x % 8 === 0 ? C.chalk : C.ink2);

  // ── Gebäude C: fast fertig, mit Fensterbändern ─────────────────────────
  {
    const { x0, x1, z0, z1, floorH, floors } = BLD_C;
    const w = x1 - x0;
    const d = z1 - z0;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const H = floorH * floors;
    b.box(cx, 0, cz, w - 0.6, H, d - 0.6, C.glass);
    for (let f = 0; f <= floors; f++) {
      b.box(cx, f * floorH - (f === 0 ? 0 : 0.5), cz, w, f === 0 ? 0.9 : 0.95, d, C.paper, { edges: true });
    }
    // Lisenen (Fassadenraster)
    for (let f = 0; f < floors; f++) {
      const y = f * floorH + 0.45;
      const hh = floorH - 0.95;
      for (let x = x0 + 1.5; x < x1 - 0.5; x += 1.5) {
        b.box(x, y, z0 + 0.05, 0.16, hh, 0.22, C.paper);
        b.box(x, y, z1 - 0.05, 0.16, hh, 0.22, C.paper);
      }
      for (let z = z0 + 1.5; z < z1 - 0.5; z += 1.5) {
        b.box(x0 + 0.05, y, z, 0.22, hh, 0.16, C.paper);
        b.box(x1 - 0.05, y, z, 0.22, hh, 0.16, C.paper);
      }
    }
    b.box(cx, H + 0.45, cz, w, 1.0, d, C.paper, { edges: true });
    b.box(cx - 3, H + 0.45, cz + 1, 5, 2.2, 4, C.rule, { edges: true });
    b.box(cx + 4, H + 0.45, cz - 2, 2.2, 3.2, 2.2, C.concrete, { edges: true });
  }

  // ── Gebäude A: Erdgeschoss-Sockel (Rest wächst in progressive.ts) ──────
  b.box((BLD_A.x0 + BLD_A.x1) / 2, 0, (BLD_A.z0 + BLD_A.z1) / 2, BLD_A.x1 - BLD_A.x0 + 1.2, 0.35, BLD_A.z1 - BLD_A.z0 + 1.2, C.rule, {
    edges: true,
  });

  const geometry = b.build();
  const edges = b.buildEdges();

  // ── Bäume (instanziert) ───────────────────────────────────────────────
  const treePts: { x: number; z: number; s: number }[] = [];
  for (const p of parks) {
    const n = 10 + Math.floor(rnd() * 8);
    for (let i = 0; i < n; i++) treePts.push({ x: p.x + (rnd() - 0.5) * p.w * 0.9, z: p.z + (rnd() - 0.5) * p.d * 0.9, s: 0.8 + rnd() * 0.6 });
  }
  for (let z = -hz + 6; z < hz - 6; z += 7 + rnd() * 4) {
    for (const side of [-1, 1]) {
      const x = riverX(z) + side * (RIVER_W / 2 + 4 + rnd() * 4);
      if (Math.abs(z - RAIL_Z) < 8 || Math.abs(z - BRIDGE.z) < 22) continue;
      treePts.push({ x, z, s: 0.9 + rnd() * 0.5 });
    }
  }
  for (let x = SITE.x1 + 10; x < hx - 6; x += 9) {
    treePts.push({ x, z: -8.2, s: 0.8 });
    treePts.push({ x: x + 4.5, z: 8.2, s: 0.8 });
  }
  for (let x = SITE.x0 + 6; x < SITE.x1 - 4; x += 8) treePts.push({ x, z: SITE.z1 + 4 + rnd() * 2, s: 0.9 });
  const keep = quality === "low" ? treePts.filter((_, i) => i % 2 === 0) : treePts;

  const treeGeo = (() => {
    const tb = new GeoBuilder();
    tb.cyl(0, 0, 0, 0.18, 0.24, 2.2, 5, "#5A6168");
    const crown = new THREE.IcosahedronGeometry(2.1, 1);
    crown.scale(1, 1.12, 1);
    tb.geo(crown, "#FFFFFF", 0, 3.9, 0);
    return tb.build();
  })();
  const trees = new THREE.InstancedMesh(treeGeo, undefined, keep.length);
  const tm = new THREE.Matrix4();
  const tc = new THREE.Color();
  const treeCols = ["#8C959B", "#7A838A", "#9DA4A9", "#6E777E"];
  keep.forEach((t, i) => {
    tm.compose(new THREE.Vector3(t.x, 0, t.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6), new THREE.Vector3(t.s, t.s * (0.9 + rnd() * 0.3), t.s));
    trees.setMatrixAt(i, tm);
    trees.setColorAt(i, tc.set(treeCols[Math.floor(rnd() * treeCols.length)]));
  });

  return { geometry, edges, trees, blocks };
}
