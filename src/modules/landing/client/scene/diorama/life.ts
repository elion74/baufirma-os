import * as THREE from "three";
import { GeoBuilder } from "../engine/builder";
import { angleDelta, clamp, easeInOut, mulberry32, sampleKeys, smooth } from "../engine/math";
import { makePath, trapezoid } from "../engine/trucks";
import { D } from "./palette";
import { BLD, BRIDGE, CRANE, RAIL, ROAD, ROADWORK, TRENCH, YARD, riverX } from "./layout";
import { BLD_TOP, ground } from "./world";
import type { ZoneId } from "../diorama";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const BODY = D.machine;
const CAB = "#EAE7E0";

/* ───────────────────────────── Kran ───────────────────────────── */

function craneGeo() {
  const mast = new GeoBuilder();
  const top = new GeoBuilder();
  const H = CRANE.mast;
  const a = 0.8;
  const W = BODY;
  const corners = [
    [-a, -a],
    [a, -a],
    [a, a],
    [-a, a],
  ];
  mast.box(0, 0.15, 0, 2.4, 0.5, 2.4, D.anthracite);
  for (const [x, z] of corners) mast.strut(V(x, 0.6, z), V(x, H, z), 0.14, W);
  const step = 2.2;
  for (let y = 0.6; y < H - 0.1; y += step) {
    const y2 = Math.min(H, y + step);
    for (let i = 0; i < 4; i++) {
      const [x0, z0] = corners[i];
      const [x1, z1] = corners[(i + 1) % 4];
      mast.strut(V(x0, y, z0), V(x1, y, z1), 0.06, W);
      mast.strut(V(x0, y, z0), V(x1, y2, z1), 0.05, W);
    }
  }
  top.box(0, 0, 0, 2.3, 0.9, 2.3, D.machineDark);
  top.box(1.0, -0.3, -1.85, 1.7, 2.0, 1.4, CAB);
  top.box(1.86, 0.4, -1.85, 0.04, 1.0, 1.2, D.glass);
  const ay = 7;
  for (const [x, z] of corners) top.strut(V(x * 0.95, 0.9, z * 0.95), V(0, ay, 0), 0.13, W);
  const L = CRANE.jib + 1;
  const jb = 0.9;
  const jt = 2.2;
  const w = 0.65;
  top.strut(V(1, jb, -w), V(L, jb, -w), 0.11, W);
  top.strut(V(1, jb, w), V(L, jb, w), 0.11, W);
  top.strut(V(1, jt, 0), V(L - 0.6, jt - 0.2, 0), 0.11, W);
  for (let x = 1; x < L - 0.5; x += 2) {
    const x2 = Math.min(L, x + 2);
    top.strut(V(x, jb, -w), V(x + 1, jt, 0), 0.05, W);
    top.strut(V(x + 1, jt, 0), V(x2, jb, -w), 0.05, W);
    top.strut(V(x, jb, w), V(x + 1, jt, 0), 0.05, W);
    top.strut(V(x + 1, jt, 0), V(x2, jb, w), 0.05, W);
  }
  const cl = CRANE.counter;
  top.strut(V(-1, jb, -0.85), V(-cl, jb, -0.85), 0.13, W);
  top.strut(V(-1, jb, 0.85), V(-cl, jb, 0.85), 0.13, W);
  top.box(-cl / 2 - 0.5, jb + 0.07, 0, cl - 1, 0.06, 1.6, D.steel);
  top.box(-5.5, jb + 0.1, 0, 2.0, 1.1, 1.3, D.anthracite);
  for (let i = 0; i < 4; i++) top.box(-cl + 0.7 + i * 0.55, jb - 1.1, 0, 0.48, 1.8, 1.5, D.concrete);
  top.strut(V(0, ay, 0), V(22, jt, 0), 0.05, D.anthracite);
  top.strut(V(0, ay, 0), V(-cl + 0.5, jb + 0.3, -0.8), 0.05, D.anthracite);
  top.strut(V(0, ay, 0), V(-cl + 0.5, jb + 0.3, 0.8), 0.05, D.anthracite);

  const tr = new GeoBuilder();
  tr.box(0, -0.15, 0, 1.4, 0.35, 1.6, D.anthracite);
  const hk = new GeoBuilder();
  hk.box(0, -0.8, 0, 0.5, 0.75, 0.36, D.anthracite);
  hk.box(0, -1.05, 0, 0.08, 0.2, 0.08, D.anthracite);
  const load = new GeoBuilder();
  for (let i = 0; i < 3; i++) load.box(0, -2.5 + i * 0.13, 0, 2.6, 0.11, 2.2, i % 2 ? "#D9D6CE" : D.concrete);
  for (const [x, z] of [
    [-1.1, -1],
    [1.1, -1],
    [1.1, 1],
    [-1.1, 1],
  ])
    load.strut(V(0, -1.15, 0), V(x, -2.1, z), 0.025, D.anthracite);
  return { mast: mast.build(), top: top.build(), trolley: tr.build(), hook: hk.build(), load: load.build() };
}

function createCrane(mat: THREE.Material) {
  const g = craneGeo();
  const root = new THREE.Group();
  root.position.set(CRANE.x, 0, CRANE.z);
  const mesh = (geo: THREE.BufferGeometry, parent: THREE.Object3D) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  mesh(g.mast, root);
  const slew = new THREE.Group();
  slew.position.y = CRANE.mast;
  root.add(slew);
  mesh(g.top, slew);
  const trolley = mesh(g.trolley, slew);
  trolley.position.y = 0.85;
  const cable = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1, 0.05).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: D.dark }));
  cable.position.y = -0.3;
  trolley.add(cable);
  const hook = mesh(g.hook, trolley);
  const load = mesh(g.load, hook);
  const placed = mesh(g.load, root);

  const local = (x: number, z: number) => ({ x: x - CRANE.x, z: z - CRANE.z });
  const pick = local(YARD.x, YARD.z);
  const drops = [local(BLD.x0 + 6, BLD.z1 - 3.5), local(BLD.x0 + 15, BLD.z0 + 5), local(BLD.x1 - 4, BLD.z1 - 4)];
  const yaw = (p: { x: number; z: number }) => Math.atan2(-p.z, p.x);
  const rad = (p: { x: number; z: number }) => Math.hypot(p.x, p.z);
  // ruhige Zeiten (s): anschlagen, heben, schwenken, senken, lösen, heben, zurück, senken
  const T = [4, 7, 16, 7, 4, 5, 15, 6];
  const period = T.reduce((a, b) => a + b, 0);
  const travelY = BLD_TOP + 7;
  const pickY = 2.8;
  const dropY = BLD_TOP + 2.6;

  // Zyklen mit zufälliger Dauer und Pause (kein mechanischer Loop)
  const rc = mulberry32(5);
  let cStart = 0;
  let cScale = 1;
  let cIdle = 3;
  let cK = 0;
  const cLen = () => period * cScale + cIdle;
  function update(t: number) {
    if (t < cStart) {
      cStart = 0;
      cK = 0;
    }
    while (t > cStart + cLen()) {
      cStart += cLen();
      cK++;
      cScale = 0.85 + rc() * 0.35;
      cIdle = 2 + rc() * 11;
    }
    const k = cK;
    let c = Math.min((t - cStart) / cScale, period - 1e-3);
    const drop = drops[k % drops.length];
    const y0 = yaw(pick);
    const y1 = y0 + angleDelta(y0, yaw(drop));
    const r0 = rad(pick);
    const r1 = rad(drop);
    let sYaw = y0;
    let sR = r0;
    let hY = pickY;
    let attached = true;
    let seg = 0;
    while (seg < T.length && c > T[seg]) c -= T[seg++];
    const u = easeInOut(clamp(c / T[seg] || 0, 0, 1));
    switch (seg) {
      case 0:
        break;
      case 1:
        hY = pickY + (travelY - pickY) * u;
        break;
      case 2:
        hY = travelY;
        sYaw = y0 + (y1 - y0) * u;
        sR = r0 + (r1 - r0) * easeInOut(clamp(c / T[2] * 1.2 - 0.1, 0, 1));
        break;
      case 3:
        sYaw = y1;
        sR = r1;
        hY = travelY + (dropY - travelY) * u;
        break;
      case 4:
        sYaw = y1;
        sR = r1;
        hY = dropY + smooth(clamp(c / T[4] * 2 - 1, 0, 1)) * 0.6;
        attached = c < T[4] * 0.5;
        break;
      case 5:
        sYaw = y1;
        sR = r1;
        hY = dropY + 0.6 + (travelY - dropY - 0.6) * u;
        attached = false;
        break;
      case 6:
        hY = travelY;
        sYaw = y1 + (y0 - y1) * u;
        sR = r1 + (r0 - r1) * u;
        attached = false;
        break;
      default:
        hY = travelY + (pickY - travelY) * u;
        attached = false;
    }
    slew.rotation.y = sYaw;
    trolley.position.x = sR;
    const len = CRANE.mast + 0.55 - hY;
    cable.scale.y = len;
    hook.position.y = -len;
    hook.rotation.y = Math.sin(t * 0.21) * 0.2 + Math.sin(t * 0.083) * 0.15;
    load.visible = attached;
    placed.visible = !attached && seg >= 4;
    if (placed.visible) {
      placed.position.set(Math.cos(y1) * r1, dropY, -Math.sin(y1) * r1);
      placed.rotation.y = y1;
    }
  }
  return { root, update };
}

/* ───────────────────────────── Bagger ───────────────────────────── */

const BOOM_PIVOT = V(1.05, 1.95, 0.3);
const BOOM_TIP = V(5.6, 1.25, 0);
const STICK_LEN = 3.3;

function excavatorGeo() {
  const under = new GeoBuilder();
  for (const z of [-1.2, 1.2]) under.box(0, 0.05, z, 3.6, 0.75, 0.65, D.anthracite);
  under.box(0, 0.4, 0, 2.2, 0.45, 1.8, D.dark);
  under.cyl(0, 0.85, 0, 0.9, 0.9, 0.18, 16, D.dark);
  const upper = new GeoBuilder();
  upper.box(-0.3, 1.0, 0, 3.0, 1.0, 2.5, BODY);
  upper.geo(new THREE.CylinderGeometry(1.25, 1.25, 0.95, 16, 1, false, Math.PI, Math.PI), D.anthracite, -1.8, 1.48, 0);
  upper.box(-0.8, 2.0, 0.65, 2.0, 0.55, 1.15, BODY);
  upper.box(0.55, 2.0, -0.72, 1.3, 1.65, 1.0, BODY);
  upper.box(0.55, 2.0, -0.72, 1.34, 0.12, 1.04, D.anthracite);
  upper.box(1.21, 2.25, -0.72, 0.04, 1.2, 0.85, D.glass);
  upper.box(0.55, 2.25, -1.23, 1.15, 1.2, 0.04, D.glass);
  upper.box(0.55, 3.65, -0.72, 1.4, 0.08, 1.1, D.steel);
  const boom = new GeoBuilder();
  const mid = V(2.7, 2.15, 0);
  boom.strut(V(0, 0, 0), mid, 0.5, BODY);
  boom.strut(mid, BOOM_TIP, 0.46, BODY);
  boom.strut(V(1.0, 1.15, 0), V(4.4, 2.05, 0), 0.14, D.steel);
  const stick = new GeoBuilder();
  stick.strut(V(-0.35, 0.35, 0), V(0, -STICK_LEN, 0), 0.36, BODY);
  const bucket = new GeoBuilder();
  bucket.box(0.3, -1.1, 0, 0.9, 0.9, 1.1, D.anthracite, { rz: 0.4 });
  return { under: under.build(), upper: upper.build(), boom: boom.build(), stick: stick.build(), bucket: bucket.build() };
}

function createExcavator(mat: THREE.Material, x: number, z: number, digYaw: number, dumpDelta: number, phase: number) {
  const g = excavatorGeo();
  const ex = new THREE.Group();
  ex.position.set(x, ground(x, z), z);
  ex.rotation.y = digYaw;
  const mk = (geo: THREE.BufferGeometry, p: THREE.Object3D) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    p.add(m);
    return m;
  };
  mk(g.under, ex);
  const upper = new THREE.Group();
  ex.add(upper);
  mk(g.upper, upper);
  const boom = new THREE.Group();
  boom.position.copy(BOOM_PIVOT);
  upper.add(boom);
  mk(g.boom, boom);
  const stick = new THREE.Group();
  stick.position.copy(BOOM_TIP);
  boom.add(stick);
  mk(g.stick, stick);
  const bucket = new THREE.Group();
  bucket.position.set(0, -STICK_LEN, 0);
  stick.add(bucket);
  mk(g.bucket, bucket);
  // ruhiger Grabzyklus (gestreckt)
  const KT = [0, 2.6, 4.4, 6.2, 9.0, 10.4, 11.4, 14.0, 15.5];
  const KV = [
    [0, -0.32, 0.95, 0.75],
    [0, -0.75, 0.45, 0.2],
    [0, -0.68, -0.05, -1.25],
    [0.2, 0.2, -0.05, -1.35],
    [1, 0.42, 0.12, -1.35],
    [1, 0.42, 0.42, 0.55],
    [1, 0.4, 0.42, 0.6],
    [0, -0.12, 0.8, 0.65],
    [0, -0.32, 0.95, 0.75],
  ];
  const KEND = KT[KT.length - 1];
  const out = [0, 0, 0, 0];
  // Grabzyklen mit zufälligem Tempo, Pausen und leicht variierender Schwenkweite
  const rr = mulberry32(17 + Math.round(phase * 10));
  let cs = -phase;
  let sc = 1;
  let idle = 2;
  let swing = 1;
  const len = () => KEND * sc + idle;
  function update(t: number) {
    if (t < cs) cs = -phase;
    while (t > cs + len()) {
      cs += len();
      sc = 0.8 + rr() * 0.45;
      idle = 0.8 + rr() * (rr() < 0.2 ? 9 : 3);
      swing = 0.85 + rr() * 0.3;
    }
    sampleKeys(KT, KV, Math.min((t - cs) / sc, KEND), out);
    out[0] *= swing;
    upper.rotation.y = out[0] * dumpDelta;
    boom.rotation.z = out[1];
    stick.rotation.z = out[2];
    bucket.rotation.z = out[3];
  }
  return { root: ex, update };
}

/* ───────────────────────────── Fahrzeuge ───────────────────────────── */

const WHEEL_R = 0.5;
function truckGeo() {
  const b = new GeoBuilder();
  b.box(0, 0.7, 0, 1.1, 0.3, 7.6, D.dark);
  b.box(0, 0.95, 3.0, 2.4, 2.1, 1.9, CAB);
  b.box(0, 0.75, 3.98, 2.3, 0.35, 0.08, D.anthracite);
  b.box(0, 2.0, 3.96, 2.1, 0.85, 0.04, D.glass);
  b.box(0, 3.05, 2.85, 2.2, 0.3, 1.5, D.steel);
  b.box(0, 1.1, -1.0, 2.4, 0.18, 5.8, D.steel);
  for (const s of [-1, 1]) b.box(s * 1.14, 1.28, -1.0, 0.12, 1.25, 5.8, D.orange);
  b.box(0, 1.28, 1.85, 2.4, 1.5, 0.12, D.orange);
  b.box(0, 1.28, -3.85, 2.4, 1.25, 0.12, D.orange);
  for (const [x, z] of [
    [1.1, 3.0],
    [-1.1, 3.0],
    [1.1, -1.4],
    [-1.1, -1.4],
    [1.1, -2.7],
    [-1.1, -2.7],
  ]) {
    const w = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.45, 12);
    w.rotateZ(Math.PI / 2);
    b.geo(w, D.anthracite, x, WHEEL_R, z);
  }
  return b.build();
}

function rollerGeo() {
  const b = new GeoBuilder();
  for (const z of [-1.5, 1.5]) {
    const g = new THREE.CylinderGeometry(0.65, 0.65, 2.0, 16);
    g.rotateZ(Math.PI / 2);
    b.geo(g, D.steel, 0, 0.65, z);
  }
  b.box(0, 0.9, 0, 1.8, 0.9, 2.2, BODY);
  b.box(0, 1.8, 0, 1.2, 0.08, 1.1, D.steel);
  for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(s * 0.55, 1.8, t * 0.5, 0.05, 1.0, 0.05, D.anthracite);
  b.box(0, 2.8, 0, 1.4, 0.06, 1.3, BODY);
  return b.build();
}

function paverGeo() {
  const b = new GeoBuilder();
  for (const s of [-1, 1]) b.box(s * 1.0, 0, 0, 0.5, 0.6, 3.2, D.anthracite);
  b.box(0, 0.5, 0, 2.6, 1.0, 3.4, BODY);
  b.box(0, 0.15, -2.0, 3.6, 0.5, 0.9, D.steel); // Bohle (fährt in -x)
  b.box(0, 1.5, -0.6, 1.8, 0.06, 1.4, D.steel);
  b.box(0, 1.5, 0.9, 2.4, 0.8, 1.2, D.machineDark); // Mulde
  for (const s of [-1, 1]) b.box(s * 0.8, 1.5, -0.6, 0.05, 1.2, 0.05, D.anthracite);
  b.box(0, 2.7, -0.6, 2.0, 0.06, 1.7, BODY);
  return b.build();
}

function railMachineGeo() {
  const b = new GeoBuilder();
  b.box(0, 0.95, 0, 9, 0.35, 2.5, D.dark);
  b.box(0, 1.3, 0, 8.6, 1.9, 2.5, BODY);
  b.box(3.9, 3.2, 0, 1.2, 0.6, 2.4, BODY);
  b.box(4.33, 1.9, 0, 0.04, 0.9, 2.2, D.glass);
  b.box(-4.33, 1.9, 0, 0.04, 0.9, 2.2, D.glass);
  b.box(0, 1.9, 1.26, 6, 0.5, 0.04, D.glass);
  for (const x of [-3, 3]) for (const z of [-0.72, 0.72]) {
    const w = new THREE.CylinderGeometry(0.42, 0.42, 0.2, 12);
    w.rotateX(Math.PI / 2);
    b.geo(w, D.anthracite, x, 0.88 + 0.0, z);
  }
  return b.build();
}

/* ───────────────────────────── Figuren ───────────────────────────── */

function figureGeo(helmet: string) {
  const b = new GeoBuilder();
  b.box(-0.1, 0, 0, 0.15, 0.82, 0.18, D.trousers);
  b.box(0.1, 0, 0, 0.15, 0.82, 0.18, D.trousers);
  b.box(0, 0.8, 0, 0.42, 0.62, 0.24, D.vest);
  b.box(0, 1.08, 0, 0.43, 0.06, 0.25, "#E7E3D6"); // Reflexstreifen
  b.box(-0.27, 0.86, 0, 0.1, 0.55, 0.12, D.vest);
  b.box(0.27, 0.86, 0, 0.1, 0.55, 0.12, D.vest);
  b.geo(new THREE.SphereGeometry(0.13, 10, 7), D.skin, 0, 1.58, 0);
  b.geo(new THREE.SphereGeometry(0.15, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), helmet, 0, 1.62, 0);
  return b.build();
}

/** Fahrmischer (steht am Rohbau, Trommel dreht langsam). */
function mixerGeo() {
  const body = new GeoBuilder();
  body.box(0, 0.7, 0, 1.1, 0.3, 7.2, D.dark);
  body.box(0, 0.95, 2.9, 2.4, 2.0, 1.7, CAB);
  body.box(0, 1.95, 3.76, 2.1, 0.8, 0.04, D.glass);
  body.box(0, 1.0, -0.9, 2.2, 0.2, 5.2, D.steel);
  for (const [x, z] of [
    [1.1, 2.9],
    [-1.1, 2.9],
    [1.1, -1.4],
    [-1.1, -1.4],
    [1.1, -2.7],
    [-1.1, -2.7],
  ]) {
    const w = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.45, 12);
    w.rotateZ(Math.PI / 2);
    body.geo(w, D.anthracite, x, WHEEL_R, z);
  }
  const drum = new GeoBuilder();
  const g = new THREE.CylinderGeometry(0.75, 1.15, 4.4, 14, 1);
  g.rotateX(Math.PI / 2);
  drum.geo(g, D.machine, 0, 0, 0);
  for (let i = 0; i < 3; i++) drum.box(0, -0.06, -1.5 + i * 1.4, 2.0 + i * 0.12, 0.12, 0.2, D.machineDark);
  return { body: body.build(), drum: drum.build() };
}

type Figure = { ax: number; az: number; bx: number; bz: number; y: number; speed: number; u: number; dir: number; pause: number; yaw: number; stand: boolean; ph: number };

/** Instanzierte Figuren (Helme weiß/gelb) mit Patrouillen- und Stehbewegung. */
function createFigures(F: Figure[], mat: THREE.Material, quality: "high" | "low", rnd: () => number) {
  const root = new THREE.Group();
  const lowN = Math.min(F.length, 10);
  // Helme: überwiegend weiß, jeder dritte gelb (zwei Instanzgruppen)
  const mkFigs = (helmet: string, n: number) => {
    const im = new THREE.InstancedMesh(figureGeo(helmet), mat, Math.max(1, n));
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.count = 0;
    root.add(im);
    return im;
  };
  const slot = F.map((_, i) => (i % 3 === 2 ? 1 : 0));
  const figsW = mkFigs(D.helmet, slot.filter((x) => x === 0).length);
  const figsY = mkFigs(D.helmetY, slot.filter((x) => x === 1).length);
  const figs = { count: quality === "high" ? F.length : lowN };
  // Tempo je Figur variieren (kein Gleichschritt)
  for (const f of F) f.speed = 0.45 + rnd() * 0.5;
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3(1, 1, 1);
  const _up = new THREE.Vector3(0, 1, 0);
  const _p = new THREE.Vector3();

  function setQuality(q: "high" | "low") {
    figs.count = q === "high" ? F.length : lowN;
  }

  function update(t: number, h: number) {
    let nW = 0;
    let nY = 0;
    for (let i = 0; i < figs.count; i++) {
      const f = F[i];
      let x = f.ax;
      let z = f.az;
      let bob = 0;
      if (f.stand) {
        f.yaw += Math.sin(t * 0.25 + f.ph) * h * 0.25;
      } else {
        const L = Math.max(0.5, Math.hypot(f.bx - f.ax, f.bz - f.az));
        if (f.pause > 0) f.pause -= h;
        else {
          f.u += (f.dir * f.speed * h) / L;
          if (f.u > 1 || f.u < 0) {
            f.u = clamp(f.u, 0, 1);
            f.dir *= -1;
            f.pause = 1 + rnd() * 7;
            f.speed = 0.45 + rnd() * 0.5;
          }
          bob = Math.abs(Math.sin(t * 6 + f.ph)) * 0.05;
        }
        x = f.ax + (f.bx - f.ax) * f.u;
        z = f.az + (f.bz - f.az) * f.u;
        const target = Math.atan2((f.bx - f.ax) * f.dir, (f.bz - f.az) * f.dir);
        f.yaw += angleDelta(f.yaw, target) * Math.min(1, h * 3);
      }
      _q.setFromAxisAngle(_up, f.yaw);
      _m.compose(_p.set(x, f.y + bob, z), _q, _s);
      if (slot[i]) figsY.setMatrixAt(nY++, _m);
      else figsW.setMatrixAt(nW++, _m);
    }
    figsW.count = nW;
    figsY.count = nY;
    figsW.instanceMatrix.needsUpdate = true;
    figsY.instanceMatrix.needsUpdate = true;
  }
  return { root, update, setQuality };
}

/* ───────────────────────────── Leben ───────────────────────────── */

export function createLife(mat: THREE.Material, clipMat: THREE.Material, quality: "high" | "low") {
  const root = new THREE.Group();
  const crane = createCrane(mat);
  root.add(crane.root);
  const exA = createExcavator(mat, 50, 31.2, Math.PI / 2, 1.5, 0);
  root.add(exA.root);
  const exB = createExcavator(mat, -10, 19.2, Math.PI / 2, -1.4, 7.3);
  root.add(exB.root);

  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => {
    const o = new THREE.Mesh(geo, m);
    o.castShadow = o.receiveShadow = true;
    root.add(o);
    return o;
  };

  // LKW-Schleife: Ost → Baustraße → Wendeschleife Lager → zurück Ost
  const lane = ROAD.z;
  const pts: [number, number][] = [
    [84, lane - 1.8],
    [50, lane - 1.8],
    [27, lane - 1.8],
    [21.5, lane - 4.5],
    [20, 2],
    [20, -3.5],
    [23, -6.6],
    [27.5, -5.4],
    [27, -1],
    [22, 0.4],
    [20.6, 5],
    [23, lane + 1.6],
    [30, lane + 1.8],
    [50, lane + 1.8],
    [84, lane + 1.8],
  ];
  const tGeo = truckGeo();
  const path = makePath(pts, [27.2, -3.6]);
  // zwei LKW mit eigener Standzeit/Periode → laufen nie im Gleichschritt
  const trucks = [0, 1].map((i) => {
    const inP = trapezoid(path.stopS, 5.5 - i * 0.6, 0.9);
    const outP = trapezoid(path.length - path.stopS, 5.5 - i * 0.4, 0.9);
    const dwell = i ? 19 : 13;
    return { mesh: add(tGeo, clipMat), s: 0, t: -i * 41, inP, outP, dwell, period: inP.total + dwell + outP.total + (i ? 27 : 17) };
  });
  const _p = new THREE.Vector3();
  const _t = new THREE.Vector3();

  // Fahrmischer am Rohbau
  const mx = mixerGeo();
  const mixer = add(mx.body, clipMat);
  mixer.position.set(-1, 0.05, -8.4);
  mixer.rotation.y = -Math.PI / 2;
  const drumTilt = new THREE.Group();
  drumTilt.position.set(0, 2.55, -0.9);
  drumTilt.rotation.x = 0.2;
  mixer.add(drumTilt);
  const drum = new THREE.Mesh(mx.drum, clipMat);
  drum.castShadow = drum.receiveShadow = true;
  drumTilt.add(drum);

  // Walze + Fertiger auf dem Straßenlos
  const roller = add(rollerGeo(), mat);
  roller.rotation.y = Math.PI / 2;
  const paver = add(paverGeo(), mat);
  paver.rotation.y = Math.PI / 2;
  paver.position.set(ROADWORK.fresh + 2.2, 0.1, ROAD.z - 1.2);

  // Gleisbaumaschine
  const railM = add(railMachineGeo(), clipMat);
  railM.position.set(30, 0, RAIL.z);

  // Figuren
  const rnd = mulberry32(11);
  const F: Figure[] = [];
  const patrol = (ax: number, az: number, bx: number, bz: number, y?: number, stand = false) =>
    F.push({ ax, az, bx, bz, y: y ?? ground(ax, az), speed: 0.55 + rnd() * 0.3, u: rnd(), dir: rnd() < 0.5 ? 1 : -1, pause: rnd() * 3, yaw: rnd() * 6, stand, ph: rnd() * 6 });
  const top = BLD_TOP;
  patrol(BLD.x0 + 3, BLD.z1 - 2, BLD.x0 + 12, BLD.z1 - 2, top);
  patrol(BLD.x0 + 14, BLD.z0 + 3, BLD.x0 + 14, BLD.z1 - 6, top);
  patrol(BLD.x0 + 8, BLD.z1 - 5, BLD.x0 + 8, BLD.z1 - 5, top, true);
  patrol(BLD.x1 - 3, BLD.z0 + 4, BLD.x1 - 3, BLD.z0 + 4, top, true);
  patrol(YARD.x - 2, YARD.z + 2.2, YARD.x + 6, YARD.z + 2.2);
  patrol(22, -20, 22, -10);
  patrol(ROADWORK.x0 + 4, ROAD.z + 2, ROADWORK.x0 + 12, ROAD.z + 2);
  patrol(ROADWORK.fresh + 5, ROAD.z - 4.6, ROADWORK.fresh + 5, ROAD.z - 4.6, 0, true);
  patrol(ROADWORK.fresh - 1, ROAD.z + 1.8, ROADWORK.fresh - 1, ROAD.z + 1.8, 0, true);
  patrol(riverX(ROAD.z) - 4, ROAD.z - 1.2, riverX(ROAD.z) + 4, ROAD.z - 1.2, BRIDGE.deck - 0.7);
  patrol(riverX(ROAD.z) + 1, ROAD.z + 1.5, riverX(ROAD.z) + 1, ROAD.z + 1.5, BRIDGE.deck - 0.7, true);
  patrol(RAIL.sleepersTo - 6, RAIL.z + 0.4, RAIL.railsTo - 2, RAIL.z + 0.4, 0.75);
  patrol(RAIL.railsTo - 4, RAIL.z - 0.8, RAIL.railsTo - 4, RAIL.z - 0.8, 0.75, true);
  patrol(RAIL.x0 + 6, RAIL.z + 3.2, RAIL.x0 + 6, RAIL.z + 3.2, 0, true);
  patrol(TRENCH.x0 + 4, (TRENCH.z0 + TRENCH.z1) / 2 + 0.95, TRENCH.x0 + 14, (TRENCH.z0 + TRENCH.z1) / 2 + 0.95, -TRENCH.depth);
  patrol(TRENCH.x0 + 22, (TRENCH.z0 + TRENCH.z1) / 2 + 0.95, TRENCH.x0 + 22, (TRENCH.z0 + TRENCH.z1) / 2 + 0.95, -TRENCH.depth, true);
  patrol(TRENCH.x0 + 2, TRENCH.z1 + 1.5, TRENCH.x0 + 10, TRENCH.z1 + 1.5);
  patrol(50, TRENCH.z1 + 4, 50, TRENCH.z1 + 4, 0, true);
  patrol(-8, 24, 8, 24);
  patrol(-30, 20, -30, 30);
  const figures = createFigures(F, mat, quality, rnd);
  root.add(figures.root);

  function setQuality(q: "high" | "low") {
    figures.setQuality(q);
  }

  function update(t: number, dt: number) {
    const h = Math.min(dt, 0.1);
    crane.update(t);
    exA.update(t);
    exB.update(t);

    drum.rotation.z = t * 0.9;
    for (const tr of trucks) {
      const c = (((t + tr.t) % tr.period) + tr.period) % tr.period;
      let s: number;
      if (c < tr.inP.total) s = tr.inP.at(c);
      else if (c < tr.inP.total + tr.dwell) s = path.stopS;
      else s = path.stopS + tr.outP.at(c - tr.inP.total - tr.dwell);
      const u = clamp(s / path.length, 0, 1);
      path.curve.getPointAt(u, _p);
      path.curve.getTangentAt(u, _t);
      tr.mesh.position.set(_p.x, 0.12, _p.z);
      tr.mesh.rotation.y = Math.atan2(_t.x, _t.z);
      tr.mesh.visible = u > 0.001 && u < 0.999;
    }

    // Walzen: langsames Hin und Her auf frischem Asphalt
    const rw = (ROADWORK.x1 - ROADWORK.fresh - 8) / 2;
    const rc = ROADWORK.fresh + 4 + rw;
    // Walze: Bahnen mit Anfahren/Bremsen und kurzen Halten an den Enden
    const rq = (t * 0.045 + 0.3) % 2;
    const ruR = rq < 1 ? smooth(clamp(rq * 1.25 - 0.1, 0, 1)) : 1 - smooth(clamp((rq - 1) * 1.25 - 0.1, 0, 1));
    roller.position.set(rc + (ruR * 2 - 1) * rw, 0.15, ROAD.z + 1.6);
    paver.position.x = ROADWORK.fresh + 2.6 + Math.sin(t * 0.03) * 0.6;

    // Gleisbaumaschine pendelt mit Halten
    const span = RAIL.x1 + 8 - (RAIL.railsTo + 8);
    const rp = (t * 0.035) % 2;
    const ru = rp < 1 ? smooth(clamp(rp * 1.3 - 0.15, 0, 1)) : 1 - smooth(clamp((rp - 1) * 1.3 - 0.15, 0, 1));
    railM.position.x = RAIL.railsTo + 8 + ru * span * 0.55;

    figures.update(t, h);
  }

  return { root, update, setQuality };
}

/* ───────────────────────────── Leben je Modulplatte ───────────────────────────── */

type Part = { update: (t: number, dt: number) => void };

/** LKW auf einer Route mit Halt (Abladen) – je LKW eigene Standzeit, damit sie nie im Gleichschritt fahren. */
function createTrucks(parent: THREE.Object3D, mat: THREE.Material, pts: [number, number][], stop: [number, number], n: number): Part {
  const path = makePath(pts, stop);
  const geo = truckGeo();
  const _p = new THREE.Vector3();
  const _t = new THREE.Vector3();
  const list = Array.from({ length: n }, (_, i) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.visible = false;
    parent.add(mesh);
    const inP = trapezoid(path.stopS, 5.0 - i * 0.5, 0.9);
    const outP = trapezoid(path.length - path.stopS, 5.0 - i * 0.3, 0.9);
    const dwell = i ? 17 : 12;
    return { mesh, t: -i * 33, inP, outP, dwell, period: inP.total + dwell + outP.total + (i ? 21 : 13) };
  });
  return {
    update(t) {
      for (const tr of list) {
        const c = (((t + tr.t) % tr.period) + tr.period) % tr.period;
        let s: number;
        if (c < tr.inP.total) s = tr.inP.at(c);
        else if (c < tr.inP.total + tr.dwell) s = path.stopS;
        else s = path.stopS + tr.outP.at(c - tr.inP.total - tr.dwell);
        const u = clamp(s / path.length, 0, 1);
        path.curve.getPointAt(u, _p);
        path.curve.getTangentAt(u, _t);
        tr.mesh.position.set(_p.x, 0.12, _p.z);
        tr.mesh.rotation.y = Math.atan2(_t.x, _t.z);
        tr.mesh.visible = u > 0.001 && u < 0.999;
      }
    },
  };
}

/** Fahrmischer mit drehender Trommel (steht). */
function createMixer(parent: THREE.Object3D, mat: THREE.Material, x: number, z: number, ry: number): Part {
  const mx = mixerGeo();
  const body = new THREE.Mesh(mx.body, mat);
  body.castShadow = body.receiveShadow = true;
  body.position.set(x, 0.05, z);
  body.rotation.y = ry;
  parent.add(body);
  const tilt = new THREE.Group();
  tilt.position.set(0, 2.55, -0.9);
  tilt.rotation.x = 0.2;
  body.add(tilt);
  const drum = new THREE.Mesh(mx.drum, mat);
  drum.castShadow = drum.receiveShadow = true;
  tilt.add(drum);
  return { update: (t) => void (drum.rotation.z = t * 0.9) };
}

/** Pendelbewegung mit Anfahren, Bremsen und Halten an den Enden (0..1). */
function shuttle(t: number, speed: number, offset = 0) {
  const q = (t * speed + offset) % 2;
  return q < 1 ? smooth(clamp(q * 1.25 - 0.1, 0, 1)) : 1 - smooth(clamp((q - 1) * 1.25 - 0.1, 0, 1));
}

/**
 * Animierte Elemente einer einzelnen Modulplatte (Koordinaten der vollständigen Welt).
 * `clipMat` schneidet an den Plattenkanten ab (ein- und ausfahrende Fahrzeuge).
 */
export function createTileLife(zone: ZoneId, mat: THREE.Material, clipMat: THREE.Material, quality: "high" | "low") {
  const root = new THREE.Group();
  const parts: Part[] = [];
  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material) => {
    const o = new THREE.Mesh(geo, m);
    o.castShadow = o.receiveShadow = true;
    root.add(o);
    return o;
  };
  const rnd = mulberry32(23 + zone.length * 7);
  const F: Figure[] = [];
  const patrol = (ax: number, az: number, bx: number, bz: number, y?: number, stand = false) =>
    F.push({ ax, az, bx, bz, y: y ?? ground(ax, az), speed: 0.55 + rnd() * 0.3, u: rnd(), dir: rnd() < 0.5 ? 1 : -1, pause: rnd() * 3, yaw: rnd() * 6, stand, ph: rnd() * 6 });

  switch (zone) {
    case "hochbau": {
      const crane = createCrane(mat);
      root.add(crane.root);
      parts.push({ update: (t) => crane.update(t) });
      parts.push(createMixer(root, mat, -1, -8.4, -Math.PI / 2));
      // LKW kommen über die Baustraße von Süden, wenden am Lager und fahren zurück
      parts.push(
        createTrucks(
          root,
          clipMat,
          [
            [18.6, 22],
            [18.6, 8],
            [19.4, 2],
            [20, -3.5],
            [23, -6.6],
            [27.5, -5.4],
            [27, -1],
            [22, 0.4],
            [21.4, 5],
            [21.4, 22],
          ],
          [27.2, -3.6],
          2,
        ),
      );
      const top = BLD_TOP;
      patrol(BLD.x0 + 3, BLD.z1 - 2, BLD.x0 + 12, BLD.z1 - 2, top);
      patrol(BLD.x0 + 14, BLD.z0 + 3, BLD.x0 + 14, BLD.z1 - 6, top);
      patrol(BLD.x0 + 8, BLD.z1 - 5, BLD.x0 + 8, BLD.z1 - 5, top, true);
      patrol(BLD.x1 - 3, BLD.z0 + 4, BLD.x1 - 3, BLD.z0 + 4, top, true);
      patrol(YARD.x - 2, YARD.z + 2.2, YARD.x + 6, YARD.z + 2.2);
      patrol(22, -20, 22, -10);
      patrol(BLD.x0 + 2, BLD.z1 + 3.2, BLD.x1 - 2, BLD.z1 + 3.2);
      patrol(-4, -9.6, -4, -9.6, 0, true);
      break;
    }
    case "strassenbau": {
      const ex = createExcavator(mat, -10, 19.2, Math.PI / 2, -1.4, 7.3);
      root.add(ex.root);
      parts.push(ex);
      const roller = mesh(rollerGeo(), mat);
      roller.rotation.y = Math.PI / 2;
      const roller2 = mesh(rollerGeo(), mat);
      roller2.rotation.y = Math.PI / 2;
      const paver = mesh(paverGeo(), mat);
      paver.rotation.y = Math.PI / 2;
      paver.position.set(ROADWORK.fresh + 2.2, 0.1, ROAD.z - 1.2);
      // Asphalt-LKW beschickt den Fertiger (Heck zur Mulde)
      const feeder = mesh(truckGeo(), mat);
      feeder.rotation.y = Math.PI / 2;
      const rw = (ROADWORK.x1 - ROADWORK.fresh - 8) / 2;
      const rc = ROADWORK.fresh + 4 + rw;
      parts.push({
        update(t) {
          roller.position.set(rc + (shuttle(t, 0.045, 0.3) * 2 - 1) * rw, 0.15, ROAD.z + 1.6);
          roller2.position.set(rc + (shuttle(t, 0.038, 1.1) * 2 - 1) * rw * 0.8, 0.15, ROAD.z - 1.7);
          const px = ROADWORK.fresh + 2.6 + Math.sin(t * 0.03) * 0.6;
          paver.position.x = px;
          feeder.position.set(px + 6.4, 0.12, ROAD.z - 1.2);
        },
      });
      patrol(ROADWORK.x0 + 4, ROAD.z + 2, ROADWORK.x0 + 12, ROAD.z + 2);
      patrol(ROADWORK.fresh + 5, ROAD.z - 4.6, ROADWORK.fresh + 5, ROAD.z - 4.6, 0, true);
      patrol(ROADWORK.fresh - 1, ROAD.z + 1.8, ROADWORK.fresh - 1, ROAD.z + 1.8, 0, true);
      patrol(ROADWORK.fresh + 1, ROAD.z - 2.6, ROADWORK.fresh + 1, ROAD.z - 2.6, 0, true);
      patrol(ROADWORK.x0 + 14, ROAD.z - 2, ROADWORK.fresh - 4, ROAD.z - 2);
      patrol(-18, 21, -12, 21);
      break;
    }
    case "brueckenbau": {
      const rx = riverX(ROAD.z);
      // Fahrmischer am östlichen Widerlager betoniert das Mittelfeld
      parts.push(createMixer(root, mat, BRIDGE.x1 + 5.5, ROAD.z - 1.6, -Math.PI / 2));
      patrol(rx - 4, ROAD.z - 1.2, rx + 4, ROAD.z - 1.2, BRIDGE.deck - 0.7);
      patrol(rx + 1, ROAD.z + 1.5, rx + 1, ROAD.z + 1.5, BRIDGE.deck - 0.7, true);
      patrol(rx - 9, ROAD.z + 1.2, rx - 13, ROAD.z + 1.2, BRIDGE.deck);
      patrol(rx + 10, ROAD.z - 0.6, rx + 10, ROAD.z - 0.6, BRIDGE.deck, true);
      patrol(BRIDGE.x1 + 3, ROAD.z + 2.4, BRIDGE.x1 + 9, ROAD.z + 2.4);
      patrol(BRIDGE.x0 - 3, ROAD.z - 5.5, BRIDGE.x0 - 3, ROAD.z - 5.5, 0, true);
      break;
    }
    case "gleisbau": {
      const railM = mesh(railMachineGeo(), clipMat);
      railM.position.set(30, 0, RAIL.z);
      const span = RAIL.x1 + 8 - (RAIL.railsTo + 8);
      parts.push({ update: (t) => void (railM.position.x = RAIL.railsTo + 8 + shuttle(t, 0.035, 0) * span * 0.55) });
      patrol(RAIL.sleepersTo - 6, RAIL.z + 0.4, RAIL.railsTo - 2, RAIL.z + 0.4, 0.75);
      patrol(RAIL.railsTo - 4, RAIL.z - 0.8, RAIL.railsTo - 4, RAIL.z - 0.8, 0.75, true);
      patrol(RAIL.x0 + 6, RAIL.z + 3.2, RAIL.x0 + 6, RAIL.z + 3.2, 0, true);
      patrol(RAIL.x0 + 2, RAIL.z + 2.6, RAIL.sleepersTo - 2, RAIL.z + 2.6);
      patrol(RAIL.railsTo + 2, RAIL.z + 2.4, RAIL.railsTo + 2, RAIL.z + 2.4, 0, true);
      break;
    }
    case "tiefbau": {
      const ex = createExcavator(mat, 50, 31.2, Math.PI / 2, 1.5, 0);
      root.add(ex.root);
      parts.push(ex);
      // Muldenkipper wartet an der Baustraße
      const tr = mesh(truckGeo(), mat);
      tr.position.set(30, 0.12, 14);
      tr.rotation.y = 0;
      const mid = (TRENCH.z0 + TRENCH.z1) / 2 + 0.95;
      patrol(TRENCH.x0 + 4, mid, TRENCH.x0 + 14, mid, -TRENCH.depth);
      patrol(TRENCH.x0 + 22, mid, TRENCH.x0 + 22, mid, -TRENCH.depth, true);
      patrol(TRENCH.x0 + 2, TRENCH.z1 + 1.5, TRENCH.x0 + 10, TRENCH.z1 + 1.5);
      patrol(50, TRENCH.z1 + 4, 50, TRENCH.z1 + 4, 0, true);
      patrol(31, 19.5, 31, 23.5);
      patrol(60, TRENCH.z0 - 1.4, 66, TRENCH.z0 - 1.4);
      break;
    }
  }

  const figures = createFigures(F, mat, quality, rnd);
  root.add(figures.root);
  return {
    root,
    update(t: number, dt: number) {
      const h = Math.min(dt, 0.1);
      for (const p of parts) p.update(t, h);
      figures.update(t, h);
    },
    setQuality: figures.setQuality,
  };
}
