import * as THREE from "three";
import { damp } from "./math";

type Key = { p: number; pos: [number, number, number]; look: [number, number, number] };

/** Kamerapfad pro Kapitel (siehe CREATIVE_DIRECTION: Gleiten → Sturzflug → Aufzug → Plan). */
export const CAMERA_KEYS: Key[] = [
  { p: 0.0, pos: [-70, 46, 112], look: [10, 0, -14] },
  { p: 0.12, pos: [-34, 52, 104], look: [6, 0, -10] },
  { p: 0.24, pos: [22, 62, 104], look: [0, 0, -6] },
  { p: 0.36, pos: [84, 52, 80], look: [0, 6, -6] },
  { p: 0.47, pos: [62, 38, 60], look: [6, 3, -6] },
  { p: 0.56, pos: [40, 58, 96], look: [-4, 4, -6] },
  { p: 0.66, pos: [44, 275, 365], look: [-4, 0, 0] },
  { p: 0.77, pos: [10, 340, 300], look: [-6, 0, 0] },
  { p: 0.87, pos: [0, 400, 40], look: [-8, 0, 0] },
  { p: 1.0, pos: [0, 405, 34], look: [-8, 0, 0] },
];

export function createCameraRig() {
  const posCurve = new THREE.CatmullRomCurve3(
    CAMERA_KEYS.map((k) => new THREE.Vector3(...k.pos)),
    false,
    "centripetal",
  );
  const lookCurve = new THREE.CatmullRomCurve3(
    CAMERA_KEYS.map((k) => new THREE.Vector3(...k.look)),
    false,
    "centripetal",
  );
  const n = CAMERA_KEYS.length - 1;
  const tp = new THREE.Vector3();
  const tl = new THREE.Vector3();
  const cp = new THREE.Vector3();
  const cl = new THREE.Vector3();
  const dir = new THREE.Vector3();
  let init = false;

  function paramFor(p: number) {
    for (let i = 0; i < n; i++) {
      const a = CAMERA_KEYS[i].p;
      const b = CAMERA_KEYS[i + 1].p;
      if (p <= b) return (i + (p - a) / (b - a)) / n;
    }
    return 1;
  }

  /** Setzt Kamera gedämpft; aspect < 1 (Hochformat) zieht die Kamera zurück. */
  function update(camera: THREE.PerspectiveCamera, p: number, dt: number, t: number, aspect: number) {
    const u = Math.min(1, Math.max(0, paramFor(Math.min(1, Math.max(0, p)))));
    posCurve.getPoint(u, tp);
    lookCurve.getPoint(u, tl);
    // leichte, ruhige Schwebebewegung (kein Wackeln)
    tp.x += Math.sin(t * 0.13) * 1.2;
    tp.y += Math.sin(t * 0.17 + 1) * 0.6;
    if (aspect < 1) {
      dir.subVectors(tp, tl);
      const k = Math.pow(1 / aspect, 0.62);
      tp.copy(tl).addScaledVector(dir, k);
    }
    if (!init) {
      cp.copy(tp);
      cl.copy(tl);
      init = true;
    } else {
      const h = Math.min(dt, 0.1);
      cp.set(damp(cp.x, tp.x, 3, h), damp(cp.y, tp.y, 3, h), damp(cp.z, tp.z, 3, h));
      cl.set(damp(cl.x, tl.x, 3.4, h), damp(cl.y, tl.y, 3.4, h), damp(cl.z, tl.z, 3.4, h));
    }
    camera.position.copy(cp);
    camera.lookAt(cl);
    return cp.distanceTo(cl);
  }

  return { update };
}
