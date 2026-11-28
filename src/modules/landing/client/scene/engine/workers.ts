import * as THREE from "three";
import { GeoBuilder } from "./builder";
import { C } from "./palette";
import { mulberry32, angleDelta } from "./math";
import { BLD_A, PIT, NEW_ROAD, YARD, CRANE } from "./layout";

/**
 * Arbeiter: EIN InstancedMesh. Gliedmaßen tragen aPart (1..4) und werden im Vertex-Shader um Hüfte/Schulter
 * geschwungen (siehe materials.ts / WORKER_HEAD). aTint markiert Weste → Instanzfarbe.
 */
export function workerGeometry() {
  const b = new GeoBuilder();
  const part = (p: number, tint = 0) => ({ attrs: { aPart: p, aTint: tint } });
  const pants = C.ink2;
  // Beine (Drehpunkt Hüfte y = 0.86)
  for (const [i, x] of [
    [1, -0.105],
    [2, 0.105],
  ] as const) {
    b.box(x, 0.08, 0, 0.17, 0.8, 0.2, pants, part(i));
    b.box(x, 0, 0.03, 0.18, 0.1, 0.27, C.ink, part(i));
  }
  // Rumpf mit Warnweste
  b.box(0, 0.82, 0, 0.44, 0.62, 0.25, "#FFFFFF", part(0, 1));
  b.box(0, 1.08, 0.127, 0.44, 0.06, 0.005, C.chalk, part(0, 0)); // Reflexstreifen
  b.box(0, 1.08, -0.127, 0.44, 0.06, 0.005, C.chalk, part(0, 0));
  b.box(0, 1.4, 0, 0.14, 0.1, 0.14, C.skin, part(0));
  // Arme (Drehpunkt Schulter y = 1.42)
  for (const [i, x] of [
    [3, -0.29],
    [4, 0.29],
  ] as const) {
    b.box(x, 0.86, 0, 0.12, 0.56, 0.13, pants, part(i));
    b.box(x, 0.8, 0, 0.1, 0.1, 0.11, C.skin, part(i));
  }
  // Kiste (nur im Trage-Modus sichtbar, aPart = 5)
  b.box(0, 0.95, 0.46, 0.52, 0.32, 0.36, C.concrete, part(5));
  b.box(0, 1.27, 0.46, 0.54, 0.03, 0.38, C.ink2, part(5));
  // Kopf + Helm
  b.geo(new THREE.SphereGeometry(0.12, 10, 7), C.skin, 0, 1.6, 0, part(0));
  b.geo(new THREE.SphereGeometry(0.145, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), C.chalk, 0, 1.64, 0, part(0));
  b.cyl(0, 1.635, 0.02, 0.18, 0.18, 0.025, 12, C.chalk, part(0));
  return b.build();
}

type Node = { x: number; z: number; links: number[] };

const N = (x: number, z: number): Node => ({ x, z, links: [] });
const nodes: Node[] = [
  N(12, 13), // 0 Lager
  N(22, 18), // 1
  N(28, 12), // 2
  N(34, 16), // 3 Container
  N(5, 7), // 4 Mitte
  N(CRANE.x + 4.5, CRANE.z + 2), // 5 Kran
  N(-12, 8), // 6 vor C
  N(-15, 27), // 7 hinter C
  N(-4, -6), // 8 an A
  N(-22, -4.5), // 9 A Süd
  N(-32, -8), // 10 A West
  N(-40, -3), // 11 Straße West
  N(10, -7), // 12 Grube Nord
  N(22, -7.5), // 13
  N(40, 6), // 14 Tor
];
const links: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [0, 4],
  [4, 5],
  [5, 6],
  [6, 7],
  [4, 8],
  [8, 9],
  [9, 10],
  [10, 11],
  [4, 12],
  [12, 13],
  [13, 14],
  [2, 14],
  [5, 0],
];
for (const [a, b] of links) {
  nodes[a].links.push(b);
  nodes[b].links.push(a);
}

type Walker = {
  kind: "walk";
  from: number;
  to: number;
  u: number;
  len: number;
  speed: number;
  pause: number;
  lateral: number;
  phase: number;
  yaw: number;
  carry: boolean;
};
type Station = { kind: "station"; x: number; y: number; z: number; yaw: number; mode: number; phase: number; deck: boolean };
type Agent = (Walker | Station) & { tint: string };

const VEST = [C.safety, C.safety, C.chalk, C.safety, C.safety, C.chalk, C.safety];

export function createWorkers(mat: THREE.Material, max: number) {
  const rnd = mulberry32(42);
  const agents: Agent[] = [];
  const tint = () => VEST[Math.floor(rnd() * VEST.length)];

  // Stationen: Deckenarbeiten auf A, Bewehrung in der Grube, Straßenbau, Lager
  const stations: Omit<Station, "kind" | "phase">[] = [];
  const ax = (BLD_A.x0 + BLD_A.x1) / 2;
  const az = (BLD_A.z0 + BLD_A.z1) / 2;
  const deck: [number, number, number][] = [
    [ax - 6, az - 3, 1],
    [ax - 3.5, az + 4, 1],
    [ax + 5, az + 3.5, 1],
    [ax + 7.5, az - 2, 2],
    [ax + 1, az + 4.5, 1],
    [ax - 8.5, az + 3.6, 2],
    [ax + 3.2, az - 4.4, 1],
  ];
  for (const [x, z, mode] of deck) stations.push({ x, y: 0, z, yaw: rnd() * 6, mode, deck: true });
  const py = -PIT.depth + 0.25;
  for (let i = 0; i < 7; i++)
    stations.push({ x: PIT.x0 + 5 + rnd() * 12, y: py, z: PIT.z0 + 5 + rnd() * 9, yaw: rnd() * 6, mode: i % 3 === 2 ? 2 : 1, deck: false });
  for (let i = 0; i < 6; i++)
    stations.push({ x: NEW_ROAD.x0 - 6 - i * 4.5, y: 0.3, z: NEW_ROAD.z + (i % 2 ? 3.2 : -3.4), yaw: rnd() * 6, mode: i % 2 ? 2 : 1, deck: false });
  stations.push({ x: YARD.pick.x - 5, y: 0.1, z: YARD.pick.z + 1, yaw: 1.2, mode: 2, deck: false });
  stations.push({ x: YARD.pick.x - 1, y: 0.1, z: YARD.pick.z - 2.6, yaw: -2.0, mode: 2, deck: false });
  stations.push({ x: 33, y: 0.05, z: 23.5, yaw: 3.5, mode: 2, deck: false });
  stations.push({ x: 34.2, y: 0.05, z: 23.2, yaw: 0.4, mode: 2, deck: false });

  const walkers = 34;
  // abwechselnd einsortieren, damit „low" (count kleiner) beide Arten behält
  const ws: Agent[] = [];
  for (let i = 0; i < walkers; i++) {
    const from = Math.floor(rnd() * nodes.length);
    const to = nodes[from].links[Math.floor(rnd() * nodes[from].links.length)];
    const a = nodes[from];
    const b = nodes[to];
    ws.push({
      kind: "walk",
      from,
      to,
      u: rnd(),
      len: Math.hypot(b.x - a.x, b.z - a.z),
      speed: 1.05 + rnd() * 0.45,
      pause: 0,
      lateral: (rnd() - 0.5) * 1.6,
      phase: rnd() * 6,
      yaw: 0,
      carry: rnd() < 0.2,
      tint: tint(),
    });
  }
  const ss: Agent[] = stations.map((s) => ({ ...s, kind: "station", phase: rnd() * 6, tint: tint() }));
  while (ws.length || ss.length) {
    if (ws.length) agents.push(ws.shift()!);
    if (ws.length) agents.push(ws.shift()!);
    if (ss.length) agents.push(ss.shift()!);
  }
  const count = Math.min(max, agents.length);

  const geo = workerGeometry();
  const anim = new THREE.InstancedBufferAttribute(new Float32Array(agents.length * 3), 3);
  anim.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aAnim", anim);
  const mesh = new THREE.InstancedMesh(geo, mat, agents.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = count;
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const col = new THREE.Color();
  // Magenta nur für zwei Poliere (Akzent ≤ 5 %)
  agents.forEach((a, i) => mesh.setColorAt(i, col.set(i === 4 || i === 23 ? C.mark : a.tint)));

  const S = 1.18; // Modellbau-Maßstab: Figuren leicht überhöht
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3(S, S, S);
  const _up = new THREE.Vector3(0, 1, 0);

  function setCount(n: number) {
    mesh.count = Math.min(n, agents.length);
  }

  function update(t: number, dt: number, deckY: number) {
    const h = Math.min(dt, 0.1);
    const arr = anim.array as Float32Array;
    for (let i = 0; i < mesh.count; i++) {
      const a = agents[i];
      if (a.kind === "walk") {
        if (a.pause > 0) {
          a.pause -= h;
          arr[i * 3 + 1] = 2;
          arr[i * 3 + 2] = 0;
          arr[i * 3] += h;
        } else {
          a.u += (a.speed * h) / a.len;
          if (a.u >= 1) {
            const cur = a.to;
            const opts = nodes[cur].links;
            let next = opts[Math.floor(rnd() * opts.length)];
            if (next === a.from && opts.length > 1) next = opts[Math.floor(rnd() * opts.length)];
            a.from = cur;
            a.to = next;
            a.u = 0;
            const na = nodes[a.from];
            const nb = nodes[a.to];
            a.len = Math.max(1, Math.hypot(nb.x - na.x, nb.z - na.z));
            if (rnd() < 0.45) a.pause = 1 + rnd() * 4;
          }
          arr[i * 3] += h * a.speed * 4.1; // Schrittfrequenz an Geschwindigkeit gekoppelt
          arr[i * 3 + 1] = a.carry ? 3 : 0;
          arr[i * 3 + 2] = 0.42 + (a.speed - 1) * 0.3;
        }
        const na = nodes[a.from];
        const nb = nodes[a.to];
        const dx = nb.x - na.x;
        const dz = nb.z - na.z;
        const L = Math.max(1e-3, Math.hypot(dx, dz));
        const x = na.x + dx * a.u + (-dz / L) * a.lateral;
        const z = na.z + dz * a.u + (dx / L) * a.lateral;
        const target = Math.atan2(dx, dz);
        a.yaw += angleDelta(a.yaw, target) * Math.min(1, h * 6);
        _q.setFromAxisAngle(_up, a.yaw);
        _m.compose(_p.set(x, 0.05, z), _q, _s);
      } else {
        arr[i * 3] = t * (a.mode === 1 ? 4.2 : 1) + a.phase * 3;
        arr[i * 3 + 1] = a.mode;
        arr[i * 3 + 2] = 0;
        const y = a.deck ? deckY : a.y;
        _q.setFromAxisAngle(_up, a.yaw + (a.mode === 2 ? Math.sin(t * 0.3 + a.phase) * 0.4 : 0));
        _m.compose(_p.set(a.x, y, a.z), _q, _s);
      }
      mesh.setMatrixAt(i, _m);
    }
    anim.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { mesh, update, setCount, total: agents.length };
}
