import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { C } from "./palette";
import { COMPANIES } from "./layout";
import { arcMaterial, planLineMaterial } from "./materials";
import { buildDashedArcs } from "./planLines";
import { range, easeOut } from "./math";

/** Vermesser-Marker: Ring + Kreuz + Pin. Flach liegend, Ursprung am Boden. */
function markerGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const ring = new THREE.RingGeometry(3.6, 4.4, 40);
  ring.rotateX(-Math.PI / 2);
  ring.translate(0, 0.25, 0);
  parts.push(ring);
  for (const r of [0, Math.PI / 2]) {
    const bar = new THREE.BoxGeometry(10, 0.08, 0.5);
    bar.rotateY(r);
    bar.translate(0, 0.25, 0);
    parts.push(bar);
  }
  const pin = new THREE.CylinderGeometry(0.3, 0.3, 9, 6);
  pin.translate(0, 4.5, 0);
  parts.push(pin);
  const head = new THREE.OctahedronGeometry(1.6, 0);
  head.translate(0, 9.4, 0);
  parts.push(head);
  return mergeGeometries(
    parts.map((p) => {
      const g = p.index ? p.toNonIndexed() : p;
      g.deleteAttribute("uv");
      return g;
    }),
  )!;
}

export function createConnect() {
  const root = new THREE.Group();
  const origin = new THREE.Vector3(0, 48, 0);
  const matches = COMPANIES.filter((c) => c.score >= 60);
  const misses = COMPANIES.filter((c) => c.score < 60);

  // Marker
  const mGeo = markerGeometry();
  const mMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: true });
  const markers = new THREE.InstancedMesh(mGeo, mMat, COMPANIES.length);
  const col = new THREE.Color();
  COMPANIES.forEach((c, i) => markers.setColorAt(i, col.set(c.score >= 60 ? C.mark : C.steel)));
  markers.frustumCulled = false;
  root.add(markers);

  // Bögen (Dicke = Score)
  const arcs: THREE.BufferGeometry[] = [];
  matches.forEach((c, i) => {
    const end = new THREE.Vector3(c.x, 9.4, c.z);
    const mid = origin.clone().lerp(end, 0.5);
    mid.y = Math.max(origin.y, end.y) + origin.distanceTo(end) * 0.2;
    const curve = new THREE.QuadraticBezierCurve3(origin, mid, end);
    const r = 0.45 + ((c.score - 60) / 40) * 1.25;
    const g = new THREE.TubeGeometry(curve, 72, r, 6, false);
    const n = g.attributes.position.count;
    g.setAttribute("aDelay", new THREE.BufferAttribute(new Float32Array(n).fill(i * 0.11), 1));
    arcs.push(g);
  });
  const arcMat = arcMaterial();
  const arcMesh = new THREE.Mesh(mergeGeometries(arcs)!, arcMat);
  arcMesh.frustumCulled = false;
  root.add(arcMesh);

  const dashMat = planLineMaterial(C.steel);
  dashMat.uniforms.uFade.value.set(600, 1400);
  const dashed = new THREE.LineSegments(buildDashedArcs(misses, origin), dashMat);
  dashed.frustumCulled = false;
  root.add(dashed);

  // Pulsierender Messpunkt über der Baustelle (Quelle der Bögen)
  const srcGeo = new THREE.OctahedronGeometry(1.2, 0);
  const src = new THREE.Mesh(srcGeo, new THREE.MeshBasicMaterial({ color: C.mark, transparent: true }));
  src.position.copy(origin);
  root.add(src);

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  /** k: 0..1 Fortschritt des Kapitels „Verbinden", fade: Gesamtsichtbarkeit */
  function update(k: number, fade: number, t: number) {
    root.visible = fade > 0.001;
    if (!root.visible) return;
    COMPANIES.forEach((c, i) => {
      const s = easeOut(range(k, 0.02 + i * 0.05, 0.25 + i * 0.05));
      _q.setFromAxisAngle(_up, t * 0.4 + i);
      _m.compose(_p.set(c.x, 0, c.z), _q, _s.set(s, s, s));
      markers.setMatrixAt(i, _m);
    });
    markers.instanceMatrix.needsUpdate = true;
    mMat.opacity = fade;
    arcMat.uniforms.uDraw.value = range(k, 0.15, 0.85) * 1.0 + range(k, 0.15, 0.85) * 0.35;
    arcMat.uniforms.uOpacity.value = fade;
    dashMat.uniforms.uDraw.value = range(k, 0.2, 0.9) * 1.3;
    dashMat.uniforms.uOpacity.value = fade;
    const pulse = 1 + Math.sin(t * 3) * 0.15;
    src.scale.setScalar(range(k, 0, 0.12) * pulse);
    src.rotation.y = t;
    (src.material as THREE.MeshBasicMaterial).opacity = fade;
  }

  return { root, update, origin };
}

/** Magenta-Messpunkt am Boden (Kapitel 1) mit expandierenden Ringen. */
export function createSurveyPoint() {
  const root = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: C.mark, transparent: true, depthWrite: false });
  const parts: THREE.BufferGeometry[] = [];
  const ring = new THREE.RingGeometry(1.5, 1.85, 48);
  ring.rotateX(-Math.PI / 2);
  parts.push(ring);
  for (const r of [0, Math.PI / 2]) {
    const bar = new THREE.PlaneGeometry(5.2, 0.22);
    bar.rotateX(-Math.PI / 2);
    bar.rotateY(r);
    parts.push(bar);
  }
  const dot = new THREE.CircleGeometry(0.4, 20);
  dot.rotateX(-Math.PI / 2);
  parts.push(dot);
  const core = new THREE.Mesh(mergeGeometries(parts.map((p) => (p.deleteAttribute("uv"), p.index ? p.toNonIndexed() : p)))!, mat);
  core.position.y = 0.3;
  root.add(core);
  const pulseGeo = new THREE.RingGeometry(0.92, 1, 64);
  pulseGeo.rotateX(-Math.PI / 2);
  const pulses: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(pulseGeo, new THREE.MeshBasicMaterial({ color: C.mark, transparent: true, depthWrite: false }));
    p.position.y = 0.25;
    root.add(p);
    pulses.push(p);
  }
  function update(t: number, vis: number) {
    root.visible = vis > 0.001;
    mat.opacity = vis;
    pulses.forEach((p, i) => {
      const f = (t * 0.45 + i / 3) % 1;
      p.scale.setScalar(2 + f * 16);
      (p.material as THREE.MeshBasicMaterial).opacity = (1 - f) * (1 - f) * 0.8 * vis;
    });
  }
  return { root, update };
}
