import * as THREE from "three";
import { GeoBuilder } from "./builder";
import { C } from "./palette";
import { CRANE, YARD, BLD_A } from "./layout";
import { angleDelta, clamp, easeInOut, range, smooth } from "./math";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Gittermast-Turmdrehkran (Obendreher) – prozedural aus Stäben. */
function buildCraneGeometry() {
  const mast = new GeoBuilder();
  const top = new GeoBuilder();
  const Y = C.safety;
  const H = CRANE.mast;
  const a = 0.9; // halbe Mastbreite
  const base = 0.6;
  // Mastfuß
  mast.box(0, base, 0, 2.6, 0.5, 2.6, C.ink2);
  // Eckstiele
  for (const [x, z] of [
    [-a, -a],
    [a, -a],
    [a, a],
    [-a, a],
  ])
    mast.strut(V(x, base, z), V(x, H, z), 0.17, Y);
  // Ausfachung: Riegel + Diagonalen je Seite
  const step = 2.4;
  const corners = [
    [-a, -a],
    [a, -a],
    [a, a],
    [-a, a],
  ];
  for (let y = base; y < H - 0.1; y += step) {
    const y2 = Math.min(H, y + step);
    for (let i = 0; i < 4; i++) {
      const [x0, z0] = corners[i];
      const [x1, z1] = corners[(i + 1) % 4];
      mast.strut(V(x0, y, z0), V(x1, y, z1), 0.08, Y);
      const flip = Math.round((y - base) / step) % 2 === 0;
      if (flip) mast.strut(V(x0, y, z0), V(x1, y2, z1), 0.07, Y);
      else mast.strut(V(x1, y, z1), V(x0, y2, z0), 0.07, Y);
    }
  }

  // ── drehender Oberteil (lokal: Ausleger entlang +x) ──
  const y0 = 0; // relativ zur Drehverbindung (Gruppe sitzt auf Masthöhe)
  top.box(0, y0, 0, 2.6, 1.0, 2.6, Y, { edges: true });
  // Führerhaus
  top.box(1.0, y0 - 0.2, -2.0, 1.9, 2.2, 1.6, Y, { edges: true });
  top.box(1.98, y0 + 0.5, -2.0, 0.04, 1.1, 1.4, C.glass);
  top.box(1.0, y0 + 0.5, -2.82, 1.6, 1.1, 0.04, C.glass);
  // Turmspitze
  const ay = 8.2;
  for (const [x, z] of corners) top.strut(V(x * 0.95, 1, z * 0.95), V(0, ay, 0), 0.16, Y);
  top.strut(V(-0.6, 4.5, -0.6), V(0.6, 4.5, 0.6), 0.06, Y);
  top.strut(V(0.6, 4.5, -0.6), V(-0.6, 4.5, 0.6), 0.06, Y);
  // Ausleger: Dreiecksquerschnitt
  const L = CRANE.jib + 1;
  const jb = 1.0;
  const jt = 2.5;
  const w = 0.75;
  top.strut(V(1, jb, -w), V(L, jb, -w), 0.13, Y);
  top.strut(V(1, jb, w), V(L, jb, w), 0.13, Y);
  top.strut(V(1, jt, 0), V(L - 0.6, jt - 0.2, 0), 0.13, Y);
  for (let x = 1; x < L - 0.5; x += 2) {
    const x2 = Math.min(L, x + 2);
    top.strut(V(x, jb, -w), V(x + 1, jt, 0), 0.06, Y);
    top.strut(V(x + 1, jt, 0), V(x2, jb, -w), 0.06, Y);
    top.strut(V(x, jb, w), V(x + 1, jt, 0), 0.06, Y);
    top.strut(V(x + 1, jt, 0), V(x2, jb, w), 0.06, Y);
    top.strut(V(x, jb, -w), V(x, jb, w), 0.05, Y);
  }
  top.box(L, jb - 0.2, 0, 0.5, 0.6, 1.7, Y);
  // Gegenausleger mit Laufsteg und Ballast
  const cl = CRANE.counter;
  top.strut(V(-1, jb, -0.95), V(-cl, jb, -0.95), 0.15, Y);
  top.strut(V(-1, jb, 0.95), V(-cl, jb, 0.95), 0.15, Y);
  for (let x = -1; x > -cl; x -= 2) {
    top.strut(V(x, jb, -0.95), V(x, jb, 0.95), 0.06, Y);
    top.strut(V(x, jb, -0.95), V(x - 2, jb, 0.95), 0.05, Y);
  }
  top.box(-cl / 2 - 0.5, jb + 0.08, 0, cl - 1, 0.06, 1.8, C.steel);
  top.box(-cl / 2 - 0.5, jb + 1.1, -0.95, cl - 1, 0.04, 0.04, C.steel);
  top.box(-cl / 2 - 0.5, jb + 1.1, 0.95, cl - 1, 0.04, 0.04, C.steel);
  top.box(-6.5, jb + 0.1, 0, 2.2, 1.2, 1.4, C.ink2, { edges: true }); // Hubwerk
  for (let i = 0; i < 4; i++) top.box(-cl + 0.6 + i * 0.62, jb - 1.7, 0, 0.56, 2.9, 2.3, C.concrete, { edges: true });
  // Abspannungen
  top.strut(V(0, ay, 0), V(26, jt, 0), 0.06, C.ink2);
  top.strut(V(0, ay, 0), V(-cl + 0.5, jb + 0.3, -0.9), 0.06, C.ink2);
  top.strut(V(0, ay, 0), V(-cl + 0.5, jb + 0.3, 0.9), 0.06, C.ink2);
  top.box(0, ay - 0.1, 0, 0.5, 0.5, 0.5, Y);

  // Laufkatze
  const tr = new GeoBuilder();
  tr.box(0, -0.15, 0, 1.6, 0.4, 1.9, C.ink2, { edges: true });
  for (const sx of [-0.45, 0.45]) {
    const g = new THREE.CylinderGeometry(0.3, 0.3, 0.12, 12);
    g.rotateX(Math.PI / 2);
    tr.geo(g, C.steel, sx, -0.35, 0);
  }

  // Hakenflasche (magenta) + Seil
  const hk = new GeoBuilder();
  hk.box(0, -0.85, 0, 0.55, 0.85, 0.4, C.mark);
  const sheave = new THREE.CylinderGeometry(0.32, 0.32, 0.42, 14);
  sheave.rotateX(Math.PI / 2);
  hk.geo(sheave, C.mark, 0, -0.35, 0);
  const hook = new THREE.TorusGeometry(0.24, 0.07, 6, 14, Math.PI * 1.5);
  hk.geo(hook, C.mark, 0.05, -1.2, 0, { rz: Math.PI * 0.75 });
  hk.box(0, -1.0, 0, 0.1, 0.18, 0.1, C.mark);

  return {
    mast: mast.build(),
    top: top.build(),
    topEdges: top.buildEdges(),
    trolley: tr.build(),
    hook: hk.build(),
  };
}

/** Lasten: Bewehrungsbündel oder Schaltafelstapel inkl. Anschlagmittel. */
function buildLoads() {
  const make = (kind: 0 | 1) => {
    const b = new GeoBuilder();
    const ly = -2.6; // Unterkante Last relativ zum Haken
    if (kind === 0) {
      for (let i = 0; i < 12; i++) {
        const g = new THREE.CylinderGeometry(0.05, 0.05, 6.2, 5);
        g.rotateZ(Math.PI / 2);
        b.geo(g, i % 3 === 0 ? C.ink2 : C.steel, 0, ly + 0.08 + Math.floor(i / 4) * 0.11, ((i % 4) - 1.5) * 0.11);
      }
      b.strut(V(0, -1.2, 0), V(-2.2, ly + 0.3, 0), 0.03, C.ink);
      b.strut(V(0, -1.2, 0), V(2.2, ly + 0.3, 0), 0.03, C.ink);
    } else {
      for (let i = 0; i < 4; i++) b.box(0, ly + i * 0.13, 0, 2.7, 0.11, 2.4, i % 2 ? C.ink2 : C.safety);
      for (const [x, z] of [
        [-1.2, -1.1],
        [1.2, -1.1],
        [1.2, 1.1],
        [-1.2, 1.1],
      ])
        b.strut(V(0, -1.2, 0), V(x, ly + 0.5, z), 0.03, C.ink);
    }
    return b.build();
  };
  return [make(0), make(1)] as const;
}

export type Crane = ReturnType<typeof createCrane>;

export function createCrane(mat: THREE.Material, edgeMat: THREE.Material, depth: THREE.Material) {
  const g = buildCraneGeometry();
  const loads = buildLoads();
  const root = new THREE.Group();
  root.position.set(CRANE.x, 0, CRANE.z);

  const mast = new THREE.Mesh(g.mast, mat);
  const slew = new THREE.Group();
  slew.position.y = CRANE.mast;
  const top = new THREE.Mesh(g.top, mat);
  slew.add(top);
  if (g.topEdges) slew.add(new THREE.LineSegments(g.topEdges, edgeMat));
  const trolley = new THREE.Mesh(g.trolley, mat);
  trolley.position.y = 0.95;
  slew.add(trolley);

  // Pendel-Gelenk unter der Laufkatze
  const pivot = new THREE.Group();
  trolley.add(pivot);
  pivot.position.y = -0.45;
  const cableGeo = new THREE.BoxGeometry(0.07, 1, 0.07);
  cableGeo.translate(0, -0.5, 0);
  const cableMat = new THREE.MeshBasicMaterial({ color: C.ink });
  const cableA = new THREE.Mesh(cableGeo, cableMat);
  const cableB = new THREE.Mesh(cableGeo, cableMat);
  cableA.position.x = -0.16;
  cableB.position.x = 0.16;
  pivot.add(cableA, cableB);
  const hook = new THREE.Mesh(g.hook, mat);
  pivot.add(hook);
  const load0 = new THREE.Mesh(loads[0], mat);
  const load1 = new THREE.Mesh(loads[1], mat);
  hook.add(load0, load1);
  // abgesetzte Last auf der Decke
  const placed0 = new THREE.Mesh(loads[0], mat);
  const placed1 = new THREE.Mesh(loads[1], mat);
  root.add(mast, slew, placed0, placed1);
  for (const m of [mast, top, trolley, hook, load0, load1, placed0, placed1]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.customDepthMaterial = depth;
  }
  cableA.castShadow = cableB.castShadow = true;

  // Ziele (lokal zum Kran)
  const pick = { x: YARD.pick.x - 3 - CRANE.x, z: YARD.pick.z + 0.6 - CRANE.z };
  const drops = [
    { x: -14 - CRANE.x, z: -11 - CRANE.z },
    { x: -21 - CRANE.x, z: -15.5 - CRANE.z },
    { x: -10.5 - CRANE.x, z: -16 - CRANE.z },
  ];
  const yaw = (p: { x: number; z: number }) => Math.atan2(-p.z, p.x);
  const rad = (p: { x: number; z: number }) => Math.hypot(p.x, p.z);

  const T = { attach: 3, hoist: 5, slew: 10, lower: 5, release: 3, hoist2: 3, slew2: 10, lower2: 4 };
  const period = T.attach + T.hoist + T.slew + T.lower + T.release + T.hoist2 + T.slew2 + T.lower2;
  const travelY = 31;

  const state = {
    prevR: 0,
    prevYaw: 0,
    vR: 0,
    vYaw: 0,
    swR: 0,
    swRv: 0,
    swT: 0,
    swTv: 0,
    init: false,
    hookWorld: new THREE.Vector3(),
  };

  function update(t: number, dt: number, deckY: number) {
    const k = Math.floor(t / period);
    const c = t - k * period;
    const drop = drops[k % drops.length];
    const kind = k % 2;
    const y0 = yaw(pick);
    const y1 = y0 + angleDelta(y0, yaw(drop));
    const r0 = rad(pick);
    const r1 = rad(drop);
    const pickY = 3.0; // Hakenhöhe über Grund beim Anschlagen
    const dropY = deckY + 2.75;

    let sYaw = y0;
    let sR = r0;
    let hY = pickY;
    let attached = true;
    let tt = c;
    const seg = (d: number) => {
      const r = tt / d;
      tt -= d;
      return r;
    };
    let u: number;
    if ((u = seg(T.attach)) < 1) {
      hY = pickY;
    } else if ((u = seg(T.hoist)) < 1) {
      hY = pickY + (travelY - pickY) * easeInOut(u);
    } else if ((u = seg(T.slew)) < 1) {
      hY = travelY;
      sYaw = y0 + (y1 - y0) * easeInOut(u);
      sR = r0 + (r1 - r0) * easeInOut(clamp(u * 1.25 - 0.15, 0, 1));
    } else if ((u = seg(T.lower)) < 1) {
      sYaw = y1;
      sR = r1;
      hY = travelY + (dropY - travelY) * easeInOut(u);
    } else if ((u = seg(T.release)) < 1) {
      sYaw = y1;
      sR = r1;
      hY = dropY + smooth(range(u, 0.6, 1)) * 0.8;
      attached = u < 0.5;
    } else if ((u = seg(T.hoist2)) < 1) {
      sYaw = y1;
      sR = r1;
      hY = dropY + 0.8 + (travelY - dropY - 0.8) * easeInOut(u);
      attached = false;
    } else if ((u = seg(T.slew2)) < 1) {
      hY = travelY;
      sYaw = y1 + (y0 - y1) * easeInOut(u);
      sR = r1 + (r0 - r1) * easeInOut(clamp(u * 1.25 - 0.1, 0, 1));
      attached = false;
    } else {
      u = clamp(tt / T.lower2 + 1, 0, 1);
      hY = travelY + (pickY - travelY) * easeInOut(u);
      attached = false;
    }

    slew.rotation.y = sYaw;
    trolley.position.x = sR;
    const cableLen = CRANE.mast + 0.5 - hY;
    cableA.scale.y = cableB.scale.y = cableLen;
    hook.position.y = -cableLen;

    // Pendel (zwei Achsen) aus Katz- und Drehbeschleunigung
    const h = Math.max(1e-3, Math.min(dt, 1 / 20));
    if (!state.init) {
      state.prevR = sR;
      state.prevYaw = sYaw;
      state.init = true;
    }
    const vR = (sR - state.prevR) / h;
    const vY = (sYaw - state.prevYaw) / h;
    const aR = (vR - state.vR) / h;
    const aY = (vY - state.vYaw) / h;
    state.prevR = sR;
    state.prevYaw = sYaw;
    state.vR = vR;
    state.vYaw = vY;
    const Lp = Math.max(3, cableLen);
    const g0 = 9.81 / Lp;
    const damp = 0.55;
    state.swRv += (-g0 * state.swR - damp * state.swRv - clamp(aR, -3, 3) / Lp) * h;
    state.swR += state.swRv * h;
    state.swTv += (-g0 * state.swT - damp * state.swTv + clamp(aY * sR, -3, 3) / Lp) * h;
    state.swT += state.swTv * h;
    pivot.rotation.z = clamp(state.swR, -0.25, 0.25);
    pivot.rotation.x = clamp(state.swT, -0.25, 0.25);
    // Last dreht sich leicht um das Seil
    hook.rotation.y = Math.sin(t * 0.37) * 0.25;

    load0.visible = attached && kind === 0;
    load1.visible = attached && kind === 1;
    const placed = !attached && c > T.attach + T.hoist + T.slew + T.lower;
    placed0.visible = placed && kind === 0;
    placed1.visible = placed && kind === 1;
    if (placed) {
      const p = kind === 0 ? placed0 : placed1;
      const ang = y1;
      p.position.set(Math.cos(ang) * r1, dropY - 0.02, -Math.sin(ang) * r1);
      p.rotation.y = ang + hook.rotation.y;
    }
    hook.getWorldPosition(state.hookWorld);
  }

  return { root, update, hookWorld: state.hookWorld, deckDrop: BLD_A };
}
