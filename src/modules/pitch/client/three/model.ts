import * as THREE from "three";
import { gsap } from "gsap";

/**
 * Prozedurales Architekturmodell (Hochbau, Straße, Brücke, Gleis, Tiefbau) im Modellbau-Look.
 * Rein imperativ gebaut; alle Bauteile haben ihren Ursprung an der „Wachstumskante“, damit der
 * Aufbau über scale animiert werden kann. Ein Akzent: die blaue Markierung der passenden Baustelle.
 */

const C = {
  plinth: "#232529",
  board: "#d4d0c7",
  clay: "#ebe8e2",
  slab: "#dcd8d0",
  glass: "#545d69",
  asphalt: "#4b4e53",
  marking: "#f2f0ea",
  water: "#31465c",
  soil: "#a99d8a",
  trench: "#3a3c40",
  pipe: "#c9c5bc",
  accent: "#5b8def",
};

const X0 = -32;
const X1 = 32;
const Z0 = -20;
const Z1 = 20;
const RIVER = { x0: 12, x1: 18 };
const ROAD = { z0: 3, z1: 7 };
const RAIL = { z: -16 };

type Building = { x0: number; x1: number; z0: number; z1: number; floors: number; site?: boolean };
const BUILDINGS: Building[] = [
  { x0: -27, x1: -20, z0: -11, z1: -4, floors: 6 },
  { x0: -18, x1: -12.5, z0: -11.5, z1: -6, floors: 10 },
  { x0: -18, x1: -12.5, z0: -4, z1: 0.5, floors: 3 },
  { x0: -9, x1: -1, z0: -11, z1: -5, floors: 4, site: true },
  { x0: -9, x1: -3.5, z0: -3, z1: 0.5, floors: 2 },
  { x0: 2, x1: 8, z0: -12, z1: -7, floors: 5 },
  { x0: 3.5, x1: 9, z0: -4.5, z1: 0.5, floors: 3 },
  { x0: 21, x1: 27, z0: -11, z1: -6, floors: 4 },
];
const FLOOR_H = 1.15;
const SLAB_H = 0.26;

export type Model = {
  root: THREE.Group;
  timeline: () => gsap.core.Timeline;
  setBuilt: (p: number) => void;
  tick: (dt: number, reduced: boolean) => void;
  dispose: () => void;
};

/** deterministische Zufallszahlen */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function buildModel(): Model {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.84, metalness: 0, ...o });
    mats.push(m);
    return m;
  };
  const M = {
    plinth: std(C.plinth, { roughness: 0.95 }),
    board: std(C.board, { roughness: 0.92 }),
    clay: std(C.clay),
    slab: std(C.slab),
    glass: std(C.glass, { roughness: 0.32, metalness: 0.15 }),
    asphalt: std(C.asphalt, { roughness: 0.9 }),
    marking: std(C.marking),
    water: std(C.water, { roughness: 0.18, metalness: 0.25 }),
    soil: std(C.soil, { roughness: 1 }),
    trench: std(C.trench, { roughness: 1 }),
    pipe: std(C.pipe, { roughness: 0.6 }),
  };
  /** Quader mit Ursprung an (ox, oy, oz) ∈ {0, 0.5, 1} seiner Ausdehnung */
  const box = (w: number, h: number, d: number, ox = 0.5, oy = 0, oz = 0.5) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(w * (0.5 - ox), h * (0.5 - oy), d * (0.5 - oz));
    geos.push(g);
    return g;
  };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, shadow = true) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = shadow;
    o.receiveShadow = true;
    return o;
  };

  /* Sockel + Modellplatte (Fluss ausgespart) */
  const plinth = new THREE.Group();
  plinth.add(mesh(box(X1 - X0, 2.6, Z1 - Z0, 0.5, 1), M.plinth, 0, -0.75, 0, false));
  const boardW = mesh(box(RIVER.x0 - X0, 0.75, Z1 - Z0, 0, 1), M.board, X0, 0, 0, false);
  const boardE = mesh(box(X1 - RIVER.x1, 0.75, Z1 - Z0, 0, 1), M.board, RIVER.x1, 0, 0, false);
  const water = mesh(box(RIVER.x1 - RIVER.x0, 0.2, Z1 - Z0, 0, 1), M.water, RIVER.x0, -0.55, 0, false);
  plinth.add(boardW, boardE, water);
  root.add(plinth);

  /* Straße (wächst von West nach Ost) mit Brücke über den Fluss */
  const roadW = mesh(box(RIVER.x0 - 1 - X0, 0.12, ROAD.z1 - ROAD.z0, 0, 0), M.asphalt, X0, 0, (ROAD.z0 + ROAD.z1) / 2, false);
  const deck = mesh(box(RIVER.x1 - RIVER.x0 + 2, 0.55, ROAD.z1 - ROAD.z0 + 0.6, 0, 1), M.clay, RIVER.x0 - 1, 0.14, (ROAD.z0 + ROAD.z1) / 2);
  const roadE = mesh(box(X1 - (RIVER.x1 + 1), 0.12, ROAD.z1 - ROAD.z0, 0, 0), M.asphalt, RIVER.x1 + 1, 0, (ROAD.z0 + ROAD.z1) / 2, false);
  const piers = [RIVER.x0 + 2, RIVER.x1 - 2].map((x) => mesh(box(0.9, 1.9, ROAD.z1 - ROAD.z0 - 0.6, 0.5, 0), M.clay, x, -2, (ROAD.z0 + ROAD.z1) / 2));
  const rails = [ROAD.z0 - 0.2, ROAD.z1 + 0.2].map((z) => mesh(box(RIVER.x1 - RIVER.x0 + 2, 0.45, 0.14, 0, 0), M.clay, RIVER.x0 - 1, 0.14, z));
  const dashes: THREE.Mesh[] = [];
  const dashG = box(1.2, 0.03, 0.16);
  for (let x = X0 + 1.5; x < X1 - 1; x += 2.6) {
    if (x > RIVER.x0 - 1.5 && x < RIVER.x1 + 1.5) continue;
    const d = mesh(dashG, M.marking, x, 0.12, (ROAD.z0 + ROAD.z1) / 2, false);
    dashes.push(d);
  }
  root.add(roadW, deck, roadE, ...piers, ...rails, ...dashes);

  /* Gleis: Schienen + Schwellen (Instanzen, sichtbare Anzahl = Fortschritt) */
  const sleeperG = box(0.45, 0.14, 2.6);
  const N_SLEEPERS = Math.floor((X1 - X0 - 1) / 1.1);
  const sleepers = new THREE.InstancedMesh(sleeperG, M.slab, N_SLEEPERS);
  const tmp = new THREE.Object3D();
  for (let i = 0; i < N_SLEEPERS; i++) {
    const x = X0 + 0.8 + i * 1.1;
    tmp.position.set(x, x > RIVER.x0 - 0.5 && x < RIVER.x1 + 0.5 ? 0.62 : 0, RAIL.z);
    tmp.updateMatrix();
    sleepers.setMatrixAt(i, tmp.matrix);
  }
  sleepers.castShadow = true;
  sleepers.receiveShadow = true;
  sleepers.count = 0;
  const railBridge = mesh(box(RIVER.x1 - RIVER.x0 + 1.6, 0.6, 3.4, 0, 0), M.clay, RIVER.x0 - 0.8, 0.02, RAIL.z);
  const railBars = [-0.75, 0.75].map((dz) => mesh(box(X1 - X0 - 1, 0.16, 0.14, 0, 0), M.glass, X0 + 0.5, 0.16, RAIL.z + dz, false));
  root.add(sleepers, railBridge, ...railBars);

  /* Gebäude: Geschosse = Deckenplatte + Fensterband; Baustelle nur Decken + Stützen */
  const floors: THREE.Group[] = [];
  const perBuilding: THREE.Group[][] = [];
  let siteTop = 0;
  for (const b of BUILDINGS) {
    const w = b.x1 - b.x0;
    const d = b.z1 - b.z0;
    const cx = (b.x0 + b.x1) / 2;
    const cz = (b.z0 + b.z1) / 2;
    const slabG = box(w, SLAB_H, d);
    const coreG = box(w - 0.5, FLOOR_H - SLAB_H, d - 0.5);
    const colG = box(0.28, FLOOR_H - SLAB_H, 0.28);
    const list: THREE.Group[] = [];
    for (let f = 0; f < b.floors; f++) {
      const g = new THREE.Group();
      g.position.set(cx, f * FLOOR_H, cz);
      if (b.site) {
        const cols = 4;
        for (let i = 0; i < cols; i++)
          for (const zz of [-d / 2 + 0.4, d / 2 - 0.4]) g.add(mesh(colG, M.clay, -w / 2 + 0.4 + (i * (w - 0.8)) / (cols - 1), 0, zz));
      } else {
        g.add(mesh(coreG, M.glass, 0, 0, 0));
      }
      g.add(mesh(slabG, b.site ? M.slab : M.clay, 0, FLOOR_H - SLAB_H, 0));
      root.add(g);
      list.push(g);
      floors.push(g);
    }
    if (!b.site) {
      // Dachaufbau
      const roof = new THREE.Group();
      roof.position.set(cx + w * 0.15, b.floors * FLOOR_H, cz - d * 0.1);
      roof.add(mesh(box(w * 0.35, 0.7, d * 0.4), M.slab, 0, 0, 0));
      root.add(roof);
      list.push(roof);
      floors.push(roof);
    } else siteTop = b.floors * FLOOR_H;
    perBuilding.push(list);
  }

  /* Kran an der Baustelle */
  const site = BUILDINGS.find((b) => b.site)!;
  const crane = new THREE.Group();
  crane.position.set(site.x1 + 1.6, 0, site.z1 + 1.6);
  const MAST = 15;
  const mast = new THREE.Group();
  mast.add(mesh(box(0.7, MAST, 0.7), M.clay, 0, 0, 0));
  mast.add(mesh(box(1.8, 0.5, 1.8), M.slab, 0, 0, 0));
  crane.add(mast);
  const slew = new THREE.Group();
  slew.position.y = MAST;
  const jib = mesh(box(15, 0.5, 0.5, 0, 0), M.clay, 0, 0, 0);
  const counter = mesh(box(5, 0.5, 0.5, 1, 0), M.clay, 0, 0, 0);
  const weight = mesh(box(1.6, 1.2, 1.1, 0.5, 1), M.plinth, -4.2, 0, 0);
  const cab = mesh(box(1, 1.2, 1), M.glass, 0.8, -1.2, 0.6);
  const cable = mesh(box(0.06, 7, 0.06, 0.5, 1), M.glass, 9.5, 0, 0, false);
  const hook = mesh(box(0.5, 0.5, 0.5, 0.5, 1), M.plinth, 9.5, -7, 0);
  slew.add(jib, counter, weight, cab, cable, hook);
  slew.rotation.y = 2.4;
  crane.add(slew);
  root.add(crane);

  /* Tiefbau: Graben, Aushub, Rohre */
  const trench = new THREE.Group();
  trench.position.set(-25, 0, 12);
  trench.add(mesh(box(17, 0.04, 2.6, 0, 0, 0), M.trench, 0, 0, 0, false));
  const heaps: THREE.Mesh[] = [];
  const r = rng(11);
  for (let i = 0; i < 6; i++) {
    const g = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    geos.push(g);
    const h = new THREE.Mesh(g, M.soil);
    h.scale.set(1.3 + r() * 0.8, 0.6 + r() * 0.4, 1 + r() * 0.4);
    h.position.set(1.5 + i * 2.7, 0, 4.1);
    h.castShadow = true;
    h.receiveShadow = true;
    heaps.push(h);
    trench.add(h);
  }
  const pipeG = new THREE.CylinderGeometry(0.55, 0.55, 2.6, 18);
  pipeG.rotateZ(Math.PI / 2);
  geos.push(pipeG);
  const pipes: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const p = mesh(pipeG, M.pipe, 1.6 + i * 2.85, 0.55, 1.3);
    pipes.push(p);
    trench.add(p);
  }
  root.add(trench);

  /* Bäume (facettiert, Modellbau) */
  const treeG = new THREE.IcosahedronGeometry(1, 0);
  const trunkG = box(0.18, 0.9, 0.18);
  geos.push(treeG);
  const trees: THREE.Group[] = [];
  const spots: [number, number][] = [];
  for (let i = 0; i < 34; i++) {
    const zone = i % 3;
    let x: number, z: number;
    if (zone === 0) [x, z] = [20 + r() * 10.5, 9 + r() * 9.5];
    else if (zone === 1) [x, z] = [20 + r() * 10.5, -4 + r() * 6];
    else [x, z] = [-4 + r() * 14, 10.5 + r() * 8];
    if (spots.some(([a, b]) => Math.hypot(a - x, b - z) < 1.9)) continue;
    spots.push([x, z]);
    const t = new THREE.Group();
    t.position.set(x, 0, z);
    const s = 0.75 + r() * 0.6;
    t.add(mesh(trunkG, M.clay, 0, 0, 0));
    const crown = mesh(treeG, M.clay, 0, 0.9 + s * 0.8, 0);
    crown.scale.setScalar(s);
    t.add(crown);
    trees.push(t);
    root.add(t);
  }

  /* Akzent: Markierung der passenden Baustelle (wie die Zonen-Hervorhebung der App) */
  const pad = 1.4;
  const outlinePts = [
    new THREE.Vector3(site.x0 - pad, 0.06, site.z0 - pad),
    new THREE.Vector3(site.x1 + pad + 3, 0.06, site.z0 - pad),
    new THREE.Vector3(site.x1 + pad + 3, 0.06, site.z1 + pad + 2),
    new THREE.Vector3(site.x0 - pad, 0.06, site.z1 + pad + 2),
  ];
  const outlineG = new THREE.BufferGeometry().setFromPoints(outlinePts);
  geos.push(outlineG);
  const outlineM = new THREE.LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0 });
  mats.push(outlineM);
  const outline = new THREE.LineLoop(outlineG, outlineM);
  const fillG = new THREE.PlaneGeometry(site.x1 - site.x0 + 2 * pad + 3, site.z1 - site.z0 + 2 * pad + 2);
  fillG.rotateX(-Math.PI / 2);
  geos.push(fillG);
  const fillM = new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0, depthWrite: false });
  mats.push(fillM);
  const fill = new THREE.Mesh(fillG, fillM);
  fill.position.set((site.x0 + site.x1 + 3) / 2, 0.05, (site.z0 + site.z1 + 2) / 2);
  fill.renderOrder = 2;
  // Lichtsäule über der Baustelle (dezent)
  const beamG = new THREE.CylinderGeometry(0.11, 0.11, 1, 10);
  beamG.translate(0, 0.5, 0);
  geos.push(beamG);
  const beamM = new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0 });
  mats.push(beamM);
  const beam = new THREE.Mesh(beamG, beamM);
  beam.position.set((site.x0 + site.x1) / 2, siteTop, (site.z0 + site.z1) / 2);
  beam.scale.y = 7;
  const pinG = new THREE.SphereGeometry(0.75, 24, 14);
  geos.push(pinG);
  const pin = new THREE.Mesh(pinG, beamM);
  pin.position.set(beam.position.x, siteTop + 7.5, beam.position.z);
  root.add(outline, fill, beam, pin);

  root.position.y = -1;

  const accent = { a: 0 };
  const railP = { p: 0 };
  let pulse = 0;

  /** Ausgangszustand aller Bauteile (nichts gebaut) */
  const reset = () => {
    plinth.scale.set(1, 0.001, 1);
    for (const o of [roadW, roadE]) o.scale.set(0.001, 1, 1);
    deck.scale.set(0.001, 1, 1);
    for (const o of rails) o.scale.set(0.001, 1, 1);
    for (const o of piers) o.scale.set(1, 0.001, 1);
    for (const o of dashes) o.scale.set(0.001, 1, 1);
    for (const o of floors) o.scale.set(1, 0.001, 1);
    mast.scale.set(1, 0.001, 1);
    jib.scale.set(0.001, 1, 1);
    for (const o of [counter, weight, cab, cable, hook]) o.visible = false;
    for (const o of heaps) o.visible = false;
    for (const p of pipes) p.position.y = 6;
    for (const p of pipes) p.visible = false;
    for (const t of trees) t.scale.setScalar(0.001);
    railBridge.scale.set(0.001, 1, 1);
    for (const o of railBars) o.scale.set(0.001, 1, 1);
    trench.scale.set(0.001, 1, 1);
    railP.p = 0;
    accent.a = 0;
  };

  const timeline = () => {
    reset();
    const tl = gsap.timeline({ paused: true });
    const E = "power3.out";
    tl.to(plinth.scale, { y: 1, duration: 0.8, ease: "power2.out" }, 0);
    tl.to(roadW.scale, { x: 1, duration: 0.9, ease: "power2.inOut" }, 0.5)
      .to(piers.map((p) => p.scale), { y: 1, duration: 0.45, ease: E, stagger: 0.08 }, 1.05)
      .to([deck.scale, ...rails.map((x) => x.scale)], { x: 1, duration: 0.55, ease: E }, 1.25)
      .to(roadE.scale, { x: 1, duration: 0.6, ease: "power2.out" }, 1.55)
      .to(dashes.map((d) => d.scale), { x: 1, duration: 0.3, ease: E, stagger: 0.015 }, 0.9);
    tl.to(railP, { p: 1, duration: 1.7, ease: "power1.inOut" }, 0.7)
      .to(railBars.map((x) => x.scale), { x: 1, duration: 1.7, ease: "power1.inOut" }, 0.7)
      .to(railBridge.scale, { x: 1, duration: 0.5, ease: E }, 1.55);
    perBuilding.forEach((list, bi) => {
      tl.to(list.map((g) => g.scale), { y: 1, duration: 0.42, ease: E, stagger: 0.07 }, 0.85 + bi * 0.12);
    });
    tl.to(mast.scale, { y: 1, duration: 0.8, ease: "power2.out" }, 1.25)
      .set([counter, weight, cab, cable, hook], { visible: true }, 1.95)
      .to(jib.scale, { x: 1, duration: 0.6, ease: E }, 1.95);
    tl.to(trench.scale, { x: 1, duration: 0.7, ease: "power2.inOut" }, 1.2)
      .set(heaps, { visible: true }, 1.5)
      .set(pipes, { visible: true }, 1.6)
      .to(pipes.map((p) => p.position), { y: 0.55, duration: 0.6, ease: "power2.out", stagger: 0.1 }, 1.6);
    tl.to(trees.map((t) => t.scale), { x: 1, y: 1, z: 1, duration: 0.5, ease: "back.out(2)", stagger: 0.018 }, 1.3);
    tl.to(accent, { a: 1, duration: 0.8, ease: "power2.out" }, 2.4);
    return tl;
  };

  const setBuilt = (p: number) => {
    const tl = timeline();
    tl.progress(p);
    tl.kill();
  };

  const tick = (dt: number, reduced: boolean) => {
    const n = Math.round(railP.p * N_SLEEPERS);
    if (sleepers.count !== n) sleepers.count = n;
    if (!reduced) {
      slew.rotation.y += dt * 0.12;
      pulse += dt;
    }
    const breathe = reduced ? 1 : 0.82 + 0.18 * Math.sin(pulse * 1.6);
    outlineM.opacity = accent.a * 0.95;
    fillM.opacity = accent.a * 0.42 * breathe;
    beamM.opacity = accent.a * 0.9 * breathe;
  };

  setBuilt(1);

  const dispose = () => {
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    sleepers.dispose();
  };

  return { root, timeline, setBuilt, tick, dispose };
}
