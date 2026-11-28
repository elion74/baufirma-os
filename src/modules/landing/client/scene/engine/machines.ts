import * as THREE from "three";
import { GeoBuilder } from "./builder";
import { C } from "./palette";
import { EXCAVATOR } from "./layout";
import { angleDelta, sampleKeys } from "./math";
import {
  TRUCK_WHEELS,
  WHEEL_R,
  dirtGeo,
  drumGeo,
  dumpTruckGeo,
  makePath,
  mixerTruckGeo,
  trapezoid,
  wheelGeo,
  type TruckPath,
} from "./trucks";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/* ───────────────────────────── Bagger ───────────────────────────── */

const BOOM_PIVOT = V(1.05, 1.95, 0.3);
const BOOM_TIP = V(5.6, 1.25, 0);
const STICK_LEN = 3.3;

function excavatorGeo() {
  const Y = C.safety;
  const under = new GeoBuilder();
  for (const z of [-1.2, 1.2]) {
    under.box(0, 0.12, z, 3.5, 0.62, 0.65, C.ink, { edges: true });
    for (const x of [-1.75, 1.75]) {
      const g = new THREE.CylinderGeometry(0.43, 0.43, 0.65, 12);
      g.rotateX(Math.PI / 2);
      under.geo(g, C.ink, x, 0.43, z);
    }
    for (let x = -1.2; x <= 1.21; x += 0.6) {
      const r = new THREE.CylinderGeometry(0.16, 0.16, 0.68, 8);
      r.rotateX(Math.PI / 2);
      under.geo(r, C.ink2, x, 0.3, z);
    }
  }
  under.box(0, 0.4, 0, 2.2, 0.45, 1.8, C.ink2);
  under.cyl(0, 0.85, 0, 0.9, 0.9, 0.18, 16, C.ink2);

  const upper = new GeoBuilder();
  upper.box(-0.3, 1.0, 0, 3.0, 1.0, 2.5, Y, { edges: true });
  // Heck-Gegengewicht (gerundet)
  const cw = new THREE.CylinderGeometry(1.25, 1.25, 0.95, 16, 1, false, Math.PI, Math.PI);
  upper.geo(cw, C.ink2, -1.8, 1.48, 0, { edges: 40 });
  // Motorhaube rechts
  upper.box(-0.8, 2.0, 0.65, 2.0, 0.55, 1.15, Y, { edges: true });
  upper.box(-1.0, 2.55, 0.9, 0.12, 0.6, 0.12, C.ink); // Auspuff
  // Kabine links vorn
  upper.box(0.55, 2.0, -0.72, 1.3, 1.65, 1.0, Y, { edges: true });
  upper.box(1.21, 2.25, -0.72, 0.04, 1.2, 0.85, C.glass);
  upper.box(0.55, 2.25, -1.23, 1.15, 1.2, 0.04, C.glass);
  upper.box(0.55, 2.25, -0.21, 1.15, 1.2, 0.04, C.glass);
  upper.box(0.55, 3.65, -0.72, 1.4, 0.08, 1.1, C.ink2);

  // Ausleger („Banane") lokal: Drehpunkt = Ursprung, Bewegung in xy
  const boom = new GeoBuilder();
  const mid = V(2.7, 2.15, 0);
  boom.strut(V(0, 0, 0), mid, 0.52, Y, { edges: true });
  boom.strut(mid, BOOM_TIP, 0.48, Y, { edges: true });
  boom.strut(V(1.0, 1.15, 0.0), V(4.4, 2.05, 0), 0.16, C.chalk); // Stielzylinder
  boom.cyl(0, -0.1, 0, 0.18, 0.18, 0.3, 8, C.ink2, { rx: Math.PI / 2 });

  const stick = new GeoBuilder();
  stick.strut(V(-0.35, 0.35, 0), V(0, -STICK_LEN, 0), 0.38, Y, { edges: true });
  stick.strut(V(-0.15, 0.4, 0.0), V(-0.2, -STICK_LEN + 0.9, 0), 0.13, C.chalk);

  const bucket = new GeoBuilder();
  {
    const sh = new THREE.Shape();
    const R = 0.78;
    const r = 0.66;
    const a0 = THREE.MathUtils.degToRad(70);
    const a1 = THREE.MathUtils.degToRad(330);
    const cx = 0.3;
    const cy = -0.75;
    sh.moveTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R);
    sh.absarc(cx, cy, R, a0, a1, false);
    sh.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
    sh.absarc(cx, cy, r, a1, a0, true);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1.15, bevelEnabled: false, curveSegments: 10 });
    g.translate(0, 0, -0.575);
    bucket.geo(g, C.ink2, 0, 0, 0, { edges: 35 });
    const sideL = new THREE.CircleGeometry(R, 14);
    bucket.geo(sideL, C.ink2, cx, cy, 0.575);
    const sideR = new THREE.CircleGeometry(R, 14);
    sideR.rotateY(Math.PI);
    bucket.geo(sideR, C.ink2, cx, cy, -0.575);
    for (let i = 0; i < 5; i++) {
      const tz = -0.46 + i * 0.23;
      const tx = cx + Math.cos(a1) * (R + 0.1);
      const ty = cy + Math.sin(a1) * (R + 0.1);
      bucket.box(tx, ty - 0.05, tz, 0.2, 0.1, 0.09, C.steel, { rz: a1 + Math.PI / 2 });
    }
  }
  const dirt = new GeoBuilder();
  {
    const g = new THREE.SphereGeometry(0.62, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(1, 0.55, 0.85);
    dirt.geo(g, C.soil, 0.3, -0.75, 0, { rz: 0.5 });
  }

  return {
    under: under.build(),
    underEdges: under.buildEdges(),
    upper: upper.build(),
    upperEdges: upper.buildEdges(),
    boom: boom.build(),
    boomEdges: boom.buildEdges(),
    stick: stick.build(),
    stickEdges: stick.buildEdges(),
    bucket: bucket.build(),
    bucketEdges: bucket.buildEdges(),
    dirt: dirt.build(),
  };
}

/* ─────────────────────────── Fahrzeuge + Bagger ─────────────────────────── */

const ROUTE_TAIL: [number, number][] = [
  [-6.5, -2.6],
  [-11.5, -4.6],
  [-16.8, -1.0],
  [-15.6, 3.4],
  [-10.5, 4.5],
  [-5, 2.2],
  [20, 2.2],
  [44, 2.2],
  [100, 2.2],
  [176, 2.2],
];
const DUMP_BAY: [number, number] = [35.5, -6.0];
const MIXER_BAY: [number, number] = [1.5, -5.0];

type Phase = "in" | "wait" | "out" | "gone";
type Truck = {
  kind: "dump" | "mixer";
  path: TruckPath;
  inP: ReturnType<typeof trapezoid>;
  outP: ReturnType<typeof trapezoid>;
  phase: Phase;
  t: number;
  s: number;
  loads: number;
  lastLoad: number;
  group: THREE.Group;
};

export function createMachines(mat: THREE.Material, edgeMat: THREE.Material, depth: THREE.Material) {
  const root = new THREE.Group();
  const mk = (geo: THREE.BufferGeometry, edges: THREE.BufferGeometry | null, parent: THREE.Object3D) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    m.customDepthMaterial = depth;
    parent.add(m);
    if (edges) parent.add(new THREE.LineSegments(edges, edgeMat));
    return m;
  };

  /* Bagger-Hierarchie */
  const eg = excavatorGeo();
  const ex = new THREE.Group();
  ex.position.set(EXCAVATOR.x, 0, EXCAVATOR.z);
  root.add(ex);
  const digYawWorld = Math.atan2(-(-13.4 - EXCAVATOR.z), 25.6 - EXCAVATOR.x);
  ex.rotation.y = digYawWorld;
  mk(eg.under, eg.underEdges, ex);
  const upper = new THREE.Group();
  ex.add(upper);
  mk(eg.upper, eg.upperEdges, upper);
  const boom = new THREE.Group();
  boom.position.copy(BOOM_PIVOT);
  upper.add(boom);
  mk(eg.boom, eg.boomEdges, boom);
  const stick = new THREE.Group();
  stick.position.copy(BOOM_TIP);
  boom.add(stick);
  mk(eg.stick, eg.stickEdges, stick);
  const bucket = new THREE.Group();
  bucket.position.set(0, -STICK_LEN, 0);
  stick.add(bucket);
  mk(eg.bucket, eg.bucketEdges, bucket);
  const bucketDirt = mk(eg.dirt, null, bucket);

  const yawTo = (x: number, z: number) => angleDelta(digYawWorld, Math.atan2(-(z - EXCAVATOR.z), x - EXCAVATOR.x));
  const yawTruck = yawTo(DUMP_BAY[0] - 0.4, DUMP_BAY[1] - 0.6);
  const yawSpoil = yawTo(35, -12.5);

  // Keyframes: [yaw-Faktor (0 = Grube, 1 = Ziel), Ausleger, Stiel, Löffel]
  const KT = [0, 1.8, 3.0, 4.2, 5.6, 6.5, 7.2, 8.6, 9.6];
  const KV = [
    [0, -0.32, 0.95, 0.75],
    [0, -0.7, 0.4, 0.2],
    [0, -0.62, -0.05, -1.25],
    [0.25, 0.25, -0.05, -1.35],
    [1, 0.46, 0.12, -1.35],
    [1, 0.46, 0.42, 0.55],
    [1, 0.42, 0.42, 0.6],
    [0, -0.12, 0.8, 0.65],
    [0, -0.32, 0.95, 0.75],
  ];
  const EX_PERIOD = KT[KT.length - 1];
  const kOut = [0, 0, 0, 0];
  const exState = { cycle: -1, target: yawSpoil, toTruck: false, dumped: false };

  /* LKW */
  const dumpPath = makePath(
    [[176, -2.2], [100, -2.2], [46, -2.2], [41, -3.2], DUMP_BAY, [30, -3.7], [22, -2.3], [6, -2.2], ...ROUTE_TAIL],
    DUMP_BAY,
  );
  const mixerPath = makePath(
    [[176, -2.2], [100, -2.2], [46, -2.2], [22, -2.2], [10, -2.2], [5, -4.4], MIXER_BAY, ...ROUTE_TAIL],
    MIXER_BAY,
  );

  const dumpG = dumpTruckGeo();
  const mixG = mixerTruckGeo();
  const makeTruck = (kind: "dump" | "mixer", path: TruckPath): Truck => {
    const group = new THREE.Group();
    root.add(group);
    mk(kind === "dump" ? dumpG.geometry : mixG.geometry, kind === "dump" ? dumpG.edges : mixG.edges, group);
    return {
      kind,
      path,
      inP: trapezoid(path.stopS, 9, 1.4),
      outP: trapezoid(path.length - path.stopS, 9, 1.1),
      phase: "wait",
      t: kind === "dump" ? 0 : 6,
      s: path.stopS,
      loads: 0,
      lastLoad: 0,
      group,
    };
  };
  const dump = makeTruck("dump", dumpPath);
  const mixer = makeTruck("mixer", mixerPath);
  const dirt = new THREE.Mesh(dirtGeo(), mat);
  dirt.castShadow = true;
  dirt.customDepthMaterial = depth;
  dirt.position.set(0, 1.25, -0.9);
  dump.group.add(dirt);
  const drumPivot = new THREE.Group();
  drumPivot.position.set(0, 2.55, -1.0);
  drumPivot.rotation.x = Math.PI / 2 - 0.2;
  mixer.group.add(drumPivot);
  const drum = mk(drumGeo(), null, drumPivot);

  const wheels = new THREE.InstancedMesh(wheelGeo(), mat, TRUCK_WHEELS.length * 2);
  wheels.castShadow = true;
  wheels.customDepthMaterial = depth;
  wheels.frustumCulled = false;
  root.add(wheels);

  const _p = new THREE.Vector3();
  const _t = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const _w = new THREE.Matrix4();
  const _r = new THREE.Matrix4();
  let drumAngle = 0;

  function stepTruck(tr: Truck, dt: number) {
    tr.t += dt;
    if (tr.phase === "in") {
      tr.s = tr.inP.at(tr.t);
      if (tr.t >= tr.inP.total) {
        tr.phase = "wait";
        tr.t = 0;
      }
    } else if (tr.phase === "wait") {
      tr.s = tr.path.stopS;
      const leave = tr.kind === "dump" ? tr.loads >= 3 && tr.t - tr.lastLoad > 2.2 : tr.t > 26;
      if (leave) {
        tr.phase = "out";
        tr.t = 0;
      }
    } else if (tr.phase === "out") {
      tr.s = tr.path.stopS + tr.outP.at(tr.t);
      if (tr.t >= tr.outP.total) {
        tr.phase = "gone";
        tr.t = 0;
      }
    } else if (tr.t > (tr.kind === "dump" ? 5 : 14)) {
      tr.phase = "in";
      tr.t = 0;
      tr.loads = 0;
    }
    tr.group.visible = tr.phase !== "gone";
    const u = Math.min(1, Math.max(0, tr.s / tr.path.length));
    tr.path.curve.getPointAt(u, _p);
    tr.path.curve.getTangentAt(u, _t);
    tr.group.position.copy(_p);
    // an den Routenenden aus der Platte wachsen / darin versinken statt aufzupoppen
    const edge = Math.min(1, tr.s / 14, (tr.path.length - tr.s) / 14);
    tr.group.scale.setScalar(Math.max(0.001, edge * edge * (3 - 2 * edge)));
    tr.group.rotation.y = Math.atan2(_t.x, _t.z);
  }

  function update(t: number, dt: number) {
    const h = Math.min(dt, 0.1);
    stepTruck(dump, h);
    stepTruck(mixer, h);
    dirt.visible = dump.loads > 0;
    dirt.scale.setScalar(0.55 + 0.15 * Math.min(3, dump.loads));
    dirt.scale.y = 0.3 + 0.25 * Math.min(3, dump.loads);
    drumAngle += h * (mixer.phase === "wait" ? 2.6 : 0.9);
    drum.rotation.y = drumAngle;

    // Räder
    let wi = 0;
    for (const tr of [dump, mixer]) {
      tr.group.updateMatrix();
      const spin = tr.s / WHEEL_R;
      for (const [wx, wz] of TRUCK_WHEELS) {
        _r.makeRotationX(spin);
        _w.makeTranslation(wx, WHEEL_R, wz).multiply(_r);
        _m.multiplyMatrices(tr.group.matrix, _w);
        if (!tr.group.visible) _m.makeScale(0, 0, 0);
        wheels.setMatrixAt(wi++, _m);
      }
    }
    wheels.instanceMatrix.needsUpdate = true;

    // Bagger
    const cycle = Math.floor(t / EX_PERIOD);
    const ct = t - cycle * EX_PERIOD;
    if (cycle !== exState.cycle) {
      exState.cycle = cycle;
      exState.toTruck = dump.phase === "wait" && dump.loads < 3;
      exState.target = exState.toTruck ? yawTruck : yawSpoil;
      exState.dumped = false;
    }
    sampleKeys(KT, KV, ct, kOut);
    upper.rotation.y = kOut[0] * exState.target;
    boom.rotation.z = kOut[1];
    stick.rotation.z = kOut[2];
    bucket.rotation.z = kOut[3];
    bucketDirt.visible = ct > 3.0 && ct < 6.4;
    if (!exState.dumped && ct > 6.3) {
      exState.dumped = true;
      if (exState.toTruck && dump.phase === "wait") {
        dump.loads++;
        dump.lastLoad = dump.t;
      }
    }
  }

  return { root, update, mixer, dump, excavator: ex };
}
