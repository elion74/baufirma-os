"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type RootState, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { ZONE_LABEL, type DioramaProps, type ZoneHighlight, type ZoneId } from "../diorama";
import { D } from "./palette";
import { CRANE, OVERVIEW, PLATE, ZONES } from "./layout";
import { buildWorld, type ZoneKey } from "./world";
import { createLife } from "./life";
import { makeFocusUniforms, patchMaterial } from "./shaders";
import { clamp, damp, easeInOut } from "../engine/math";

export type DioramaStats = { calls: number; triangles: number; fps: number; quality: "high" | "low" };

export type DioramaExtraProps = DioramaProps & {
  /** Nur Lab: Messwerte ca. 2× pro Sekunde. */
  onStats?: (s: DioramaStats) => void;
  /** Nur Lab/Tests: Zeitversatz der Umgebungsanimation in Sekunden. */
  timeOffset?: number;
  /** PerformanceMonitor darf auf „low" schalten (Standard true). */
  adaptive?: boolean;
};

const _v = new THREE.Vector3();
const FOV = 30;
// stabile Referenzen: ContactShadows baut sonst bei jedem Re-Render neue Render-Targets
const PLINTH_BOTTOM = PLATE.base - 1.6;
const ZONE_POLAR = 0.86;
const CS_POS: [number, number, number] = [0, PLINTH_BOTTOM - 0.02, 0];
const CS_SCALE: [number, number] = [260, 190];
const AZ_CENTER = OVERVIEW.azimuth;
const AZ_RANGE = 0.7; // ≈ ±40°
const POLAR_MIN = 0.62;
const POLAR_MAX = 1.12;
const IDLE_MS = 6000;
const DRIFT = 0.03; // rad/s
const TWEEN = 0.9;

/** Sichtbar im Viewport und Tab aktiv – sonst Renderloop anhalten. */
function useOnScreen(ref: React.RefObject<HTMLElement | null>) {
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  useEffect(() => {
    const el = ref.current;
    const onVis = () => setTabVisible(!document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    let io: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver((e) => setInView(e[0]?.isIntersecting ?? true), { rootMargin: "80px" });
      io.observe(el);
    }
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      io?.disconnect();
    };
  }, [ref]);
  return inView && tabVisible;
}

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setR(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return r;
}

/** Weiche Bodenmarkierung (abgerundetes Rechteck mit weichem Rand). */
function useDecalTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.filter = "blur(10px)";
    g.fillStyle = "#fff";
    const r = 22;
    g.beginPath();
    g.roundRect(18, 18, 92, 92, r);
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

type ZoneVisual = { key: ZoneKey; edges: THREE.LineBasicMaterial; outline: THREE.LineBasicMaterial; decal: THREE.MeshBasicMaterial };

/** Einpassen: Abstand + Zielpunkt, sodass Sockel (und Kran) ~88 % der Breite füllen – für jedes Seitenverhältnis. */
const FIT_PTS: THREE.Vector3[] = (() => {
  const pts: THREE.Vector3[] = [];
  const m = 1.2;
  for (const x of [PLATE.x0 - m, PLATE.x1 + m])
    for (const z of [PLATE.z0 - m, PLATE.z1 + m]) for (const y of [PLINTH_BOTTOM, 1]) pts.push(new THREE.Vector3(x, y, z));
  // Kran nur teilweise einrechnen (Spitze darf in den Rand ragen) – sonst bleibt die Breite ungenutzt
  pts.push(new THREE.Vector3(CRANE.x, CRANE.mast * 0.8, CRANE.z));
  return pts;
})();
function fitOverview(aspect: number) {
  return fitPoints(FIT_PTS, aspect, OVERVIEW.polar, new THREE.Vector3(...OVERVIEW.target), 0.94, 0.9, 0.12);
}

/** Zone mit ~35 % Rand (plus etwas Kontext) einpassen. */
function fitZone(id: ZoneId, aspect: number, az: number) {
  const z = ZONES.find((q) => q.id === id)!;
  const cx = (z.x0 + z.x1) / 2;
  const cz = (z.z0 + z.z1) / 2;
  const hw = ((z.x1 - z.x0) / 2) * 1.35 + 4;
  const hd = ((z.z1 - z.z0) / 2) * 1.35 + 4;
  const pts: THREE.Vector3[] = [];
  for (const x of [cx - hw, cx + hw]) for (const zz of [cz - hd, cz + hd]) for (const y of [-1, z.h * 0.7]) pts.push(new THREE.Vector3(x, y, zz));
  return fitPoints(pts, aspect, ZONE_POLAR, new THREE.Vector3(cx, 0, cz), 0.86, 0.8, 0, az);
}

/** Abstand + Zielpunkt, sodass die Punkte fillX/fillY des Bildes füllen und mittig liegen. */
function fitPoints(pts: THREE.Vector3[], aspect: number, polar: number, target: THREE.Vector3, fillX: number, fillY: number, azSpread: number, azC = AZ_CENTER) {
  const cam = new THREE.PerspectiveCamera(FOV, aspect, 1, 3000);
  const v = new THREE.Vector3();
  const FIT_PTS = pts;
  const AZ_CENTER_ = azC;
  const bounds = (d: number) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const az of [AZ_CENTER_ - AZ_RANGE * azSpread, AZ_CENTER_, AZ_CENTER_ + AZ_RANGE * azSpread]) {
      cam.position.setFromSphericalCoords(d, polar, az).add(target);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      for (const p of FIT_PTS) {
        v.copy(p).project(cam);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
    }
    return { x0, x1, y0, y1 };
  };
  let d = OVERVIEW.dist;
  for (let pass = 0; pass < 3; pass++) {
    let lo = 40, hi = 1200;
    for (let i = 0; i < 28; i++) {
      d = (lo + hi) / 2;
      const b = bounds(d);
      if (b.x1 - b.x0 > 2 * fillX || b.y1 - b.y0 > 2 * fillY) lo = d;
      else hi = d;
    }
    d = hi;
    // Mittelpunkt der Projektion auf Bildmitte schieben (in Bildschirm-Achsen)
    const b = bounds(d);
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    cam.position.setFromSphericalCoords(d, polar, AZ_CENTER_).add(target);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    const h = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * d;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    target.addScaledVector(right, cx * h * aspect).addScaledVector(up, cy * h);
  }
  return { target, dist: d };
}

function makeBuilt(quality: "high" | "low", decalTex: THREE.Texture) {
  const w = buildWorld(quality);
  const uniforms = makeFocusUniforms(D.bg);
  const mat = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }), uniforms);
  const clipMat = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }), uniforms);
  clipMat.clippingPlanes = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), PLATE.x1), new THREE.Plane(new THREE.Vector3(1, 0, 0), -PLATE.x0)];
  const waterMat = patchMaterial(new THREE.MeshStandardMaterial({ color: D.water, roughness: 0.28, metalness: 0.05, envMapIntensity: 1.3 }), uniforms, { water: true });
  const life = createLife(mat, clipMat, quality);
  const zones: ZoneVisual[] = w.keys.map((key) => ({
    key,
    edges: new THREE.LineBasicMaterial({ color: D.accent, transparent: true, opacity: 0, depthWrite: false }),
    outline: new THREE.LineBasicMaterial({ color: D.accent, transparent: true, opacity: 0, depthWrite: false }),
    decal: new THREE.MeshBasicMaterial({ color: D.accent, map: decalTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  }));
  const dispose = () => {
    w.geometry.dispose();
    w.water.dispose();
    mat.dispose();
    clipMat.dispose();
    waterMat.dispose();
    for (const z of zones) {
      z.key.geometry.dispose();
      z.key.edges.dispose();
      z.key.outline.dispose();
      z.edges.dispose();
      z.outline.dispose();
      z.decal.dispose();
    }
  };
  return { ...w, mat, clipMat, waterMat, life, zones, uniforms, dispose };
}
type Built = ReturnType<typeof makeBuilt>;

function makeRig(t: number) {
  return {
    t,
    lastInput: -1e9,
    tween: 0,
    tweenFrom: { target: new THREE.Vector3(), pos: new THREE.Vector3() },
    tweenTo: { target: new THREE.Vector3(), pos: new THREE.Vector3() },
    vAz: 0,
    dir: 1,
    init: false,
    acc: 0,
    frames: 0,
    calls: 0,
    tris: 0,
  };
}
type Rig = ReturnType<typeof makeRig>;

function World({
  quality,
  highlights,
  selectedZone,
  hovered,
  setHovered,
  onZoneSelect,
  interactive,
  reduced,
  timeOffset,
  dragged,
  onStats,
  chipEls,
}: {
  quality: "high" | "low";
  highlights: Partial<Record<ZoneId, ZoneHighlight>>;
  selectedZone: ZoneId | null;
  hovered: ZoneId | null;
  setHovered: (z: ZoneId | null) => void;
  onZoneSelect?: (z: ZoneId | null) => void;
  interactive: boolean;
  reduced: boolean;
  timeOffset: number;
  dragged: () => boolean;
  onStats?: (s: DioramaStats) => void;
  chipEls: ChipEls;
}) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useRef<OrbitControlsImpl>(null);
  const decalTex = useDecalTexture();

  const built = useMemo(() => makeBuilt(quality, decalTex), [quality, decalTex]);
  useEffect(() => () => built.dispose(), [built]);

  // Kamera-Rig: Overview-/Zonen-Rahmung, Idle-Drift
  const rig = useRef<Rig>(makeRig(timeOffset));


  const aspect = size.width / Math.max(1, size.height);
  const fitted = useMemo(() => fitOverview(aspect), [aspect]);

  const frameFor = (zone: ZoneId | null, out: { target: THREE.Vector3; pos: THREE.Vector3 }) => {
    const c = controls.current;
    const az = c ? clamp(c.getAzimuthalAngle(), AZ_CENTER - AZ_RANGE, AZ_CENTER + AZ_RANGE) : AZ_CENTER;
    if (!zone) {
      out.target.copy(fitted.target);
      const d = fitted.dist;
      out.pos.setFromSphericalCoords(d, OVERVIEW.polar, c ? az : AZ_CENTER).add(out.target);
    } else {
      const f = fitZone(zone, aspect, az);
      out.target.copy(f.target);
      out.pos.setFromSphericalCoords(f.dist, ZONE_POLAR, az).add(out.target);
    }
  };

  // Auswahl → weich rahmen
  const firstSel = useRef(true);
  useEffect(() => {
    const r = rig.current;
    if (firstSel.current) {
      firstSel.current = false;
      if (!selectedZone) return;
    }
    r.tweenFrom.target.copy(controls.current?.target ?? new THREE.Vector3());
    r.tweenFrom.pos.copy(camera.position);
    frameFor(selectedZone, r.tweenTo);
    r.tween = reduced ? TWEEN : 1e-4;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedZone]);

  // Seitenverhältnis-Wechsel → Overview neu rahmen (nur ohne laufende Interaktion)
  useEffect(() => {
    const r = rig.current;
    if (!r.init) return;
    // Größe des Panels geändert (z. B. Sidebar ein-/ausgeklappt) → aktuelle Rahmung neu einpassen
    frameFor(selectedZone, r.tweenTo);
    r.tweenFrom.target.copy(controls.current?.target ?? r.tweenTo.target);
    r.tweenFrom.pos.copy(camera.position);
    r.tween = TWEEN - 0.01;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitted]);

  useFrame((state, delta) =>
    tick(state, delta, { rig: rig.current, c: controls.current, camera, size, built, chipEls, highlights, selectedZone, hovered, reduced, quality, onStats, frameFor }),
  );

  const shadows = quality === "high";
  const markInput = () => {
    rig.current.lastInput = performance.now();
    rig.current.tween = 0;
  };

  const zoneHandlers = (id: ZoneId) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setHovered(id);
    },
    onPointerOut: () => setHovered(null),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (dragged()) return;
      onZoneSelect?.(selectedZone === id ? null : id);
    },
  });

  return (
    <>
      <OrbitControls
        ref={controls}
        makeDefault
        enabled={interactive}
        enableDamping
        dampingFactor={0.07}
        enablePan={false}
        rotateSpeed={0.5}
        zoomSpeed={0.6}
        minDistance={55}
        maxDistance={fitted.dist * 1.25}
        minPolarAngle={POLAR_MIN}
        maxPolarAngle={POLAR_MAX}
        minAzimuthAngle={AZ_CENTER - AZ_RANGE}
        maxAzimuthAngle={AZ_CENTER + AZ_RANGE}
        onStart={markInput}
        onChange={() => {
          if (rig.current.lastInput > performance.now() - 50) rig.current.lastInput = performance.now();
        }}
        onEnd={markInput}
      />
      <hemisphereLight args={["#e9eef5", "#bdb8aa", 0.85]} />
      <directionalLight
        position={[-85, 105, -5]}
        intensity={2.6}
        color="#fff0dc"
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-100}
        shadow-camera-right={100}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        shadow-camera-near={40}
        shadow-camera-far={340}
        shadow-bias={-0.0003}
        shadow-normalBias={0.06}
        shadow-intensity={0.85}
        shadow-radius={5}
      />
      <directionalLight position={[90, 60, 40]} intensity={0.45} color="#dfe8f6" />
      <StaticEnv />

      <mesh geometry={built.geometry} material={built.mat} castShadow={shadows} receiveShadow={shadows} />
      <mesh geometry={built.water} material={built.waterMat} receiveShadow={shadows} />
      {built.zones.map((z) => (
        <group key={z.key.id}>
          <mesh geometry={z.key.geometry} material={built.mat} castShadow={shadows} receiveShadow={shadows} />
          <lineSegments geometry={z.key.edges} material={z.edges} renderOrder={3} />
          <lineSegments geometry={z.key.outline} material={z.outline} renderOrder={3} />
          <mesh
            position={[(z.key.def.x0 + z.key.def.x1) / 2, 0.32, (z.key.def.z0 + z.key.def.z1) / 2]}
            rotation-x={-Math.PI / 2}
            material={z.decal}
            renderOrder={2}
          >
            <planeGeometry args={[(z.key.def.x1 - z.key.def.x0) * 1.12, (z.key.def.z1 - z.key.def.z0) * 1.2]} />
          </mesh>
          <mesh
            position={[(z.key.def.x0 + z.key.def.x1) / 2, z.key.def.h / 2 - 3, (z.key.def.z0 + z.key.def.z1) / 2]}
            {...zoneHandlers(z.key.id)}
          >
            <boxGeometry args={[z.key.def.x1 - z.key.def.x0, z.key.def.h + 6, z.key.def.z1 - z.key.def.z0]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        </group>
      ))}
      <primitive object={built.life.root} />

    </>
  );
}

/** Einmalig gerenderte Umgebung + Kontaktschatten – memoisiert, damit Re-Renders sie nicht neu auslösen. */
const StaticEnv = memo(function StaticEnv() {
  return (
    <>
      <Environment resolution={64} frames={1} environmentIntensity={0.45}>
        <Lightformer form="rect" intensity={2} position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
        <Lightformer form="rect" intensity={1} position={[-10, 3, 6]} rotation-y={Math.PI / 2.5} scale={[12, 4, 1]} />
        <Lightformer form="rect" intensity={0.6} position={[10, 2, -6]} rotation-y={-Math.PI / 2} scale={[12, 4, 1]} />
      </Environment>
      <ContactShadows position={CS_POS} scale={CS_SCALE} resolution={512} blur={3.2} far={10} opacity={0.32} color="#55554f" frames={1} />
    </>
  );
});

type TickCtx = {
  rig: Rig;
  c: OrbitControlsImpl | null;
  camera: THREE.PerspectiveCamera;
  size: { width: number; height: number };
  built: Built;
  chipEls: ChipEls;
  highlights: Partial<Record<ZoneId, ZoneHighlight>>;
  selectedZone: ZoneId | null;
  hovered: ZoneId | null;
  reduced: boolean;
  quality: "high" | "low";
  onStats?: (s: DioramaStats) => void;
  frameFor: (zone: ZoneId | null, out: { target: THREE.Vector3; pos: THREE.Vector3 }) => void;
};

/** Pro Frame: Leben, Kamera (Tween/Drift), Chips, Zonen-Visuals. Außerhalb der Komponente (imperativ). */
function tick(state: RootState, delta: number, x: TickCtx) {
  const { rig: r, c, camera, size, built, chipEls, highlights, selectedZone, hovered, reduced, quality, onStats, frameFor } = x;
  state.gl.localClippingEnabled = true;
    const dt = Math.min(delta, 0.1);
    if (!r.init && c) {
    r.init = true;
    frameFor(selectedZone ?? null, r.tweenTo);
    c.target.copy(r.tweenTo.target);
    camera.position.copy(r.tweenTo.pos);
    c.update();
  }
  if (!reduced) r.t += dt;
  built.life.update(r.t, reduced ? 0 : dt);
  const u = built.uniforms;
  u.uTime.value = r.t;
  const selDef = selectedZone ? ZONES.find((q) => q.id === selectedZone) : null;
  if (selDef) u.uFocus.value.set(selDef.x0 - 2, selDef.z0 - 2, selDef.x1 + 2, selDef.z1 + 2);
  u.uFocusAmt.value = reduced ? (selDef ? 1 : 0) : damp(u.uFocusAmt.value, selDef ? 1 : 0, 5, dt);

  const now = performance.now();
  if (c) {
    if (r.tween > 0) {
      r.tween = Math.min(TWEEN, r.tween + dt);
      const k = easeInOut(r.tween / TWEEN);
      c.target.lerpVectors(r.tweenFrom.target, r.tweenTo.target, k);
      camera.position.lerpVectors(r.tweenFrom.pos, r.tweenTo.pos, k);
      if (r.tween >= TWEEN) r.tween = 0;
      c.update();
    } else if (!reduced && now - r.lastInput > IDLE_MS) {
      const az = c.getAzimuthalAngle();
      const amp = AZ_RANGE * 0.6;
      if (az > AZ_CENTER + amp) r.dir = -1;
      else if (az < AZ_CENTER - amp) r.dir = 1;
      r.vAz = damp(r.vAz, r.dir * DRIFT, 0.6, dt);
      c.setAzimuthalAngle(az + r.vAz * dt);
    } else r.vAz = 0;
  }

  // Chips projizieren + einfache Kollisionsvermeidung (Leader-Linie verlängern), im Panel halten
  layoutChips(chipEls, camera, size);

  // Zonen-Visuals dämpfen
  for (const z of built.zones) {
    const id = z.key.id;
    const hl = highlights[id];
    const has = !!hl && hl.count > 0;
    const sel = selectedZone === id;
    const hov = hovered === id;
    const eT = sel ? 0.42 : has ? (hl!.top ? 0.2 : 0.12) : hov ? 0.14 : 0;
    const oT = sel ? 1 : has ? (hl!.top ? 0.85 : 0.55) : hov ? 0.45 : 0;
    z.outline.opacity = damp(z.outline.opacity, oT, 10, dt);
    z.outline.color.set(has || sel ? D.accent : D.anthracite);
    z.outline.visible = z.outline.opacity > 0.005;
    const dT = sel ? 0.13 : has ? (hl!.top ? 0.1 : 0.065) : hov ? 0.045 : 0;
    z.edges.opacity = damp(z.edges.opacity, eT, 10, dt);
    z.decal.opacity = damp(z.decal.opacity, dT, 10, dt);
    z.edges.color.set(has || sel ? D.accent : D.anthracite);
    z.decal.color.set(has || sel ? D.accent : D.anthracite);
    z.edges.visible = z.edges.opacity > 0.005;
    z.decal.visible = z.decal.opacity > 0.003;
  }

  if (onStats) {
    state.gl.info.autoReset = false;
    r.calls = state.gl.info.render.calls;
    r.tris = state.gl.info.render.triangles;
    state.gl.info.reset();
    r.acc += delta;
    r.frames++;
    if (r.acc > 0.5) {
      onStats({ calls: r.calls, triangles: r.tris, fps: r.frames / r.acc, quality });
      r.acc = 0;
      r.frames = 0;
    }
  }
}

type ChipBox = { el: HTMLDivElement; x: number; y: number; w: number; lead: number; left: number };
const _chips: ChipBox[] = [];
let CHIP_H = 26;
const BTN_ZONE = { w: 200, h: 56 };
function layoutChips(chipEls: ChipEls, camera: THREE.Camera, size: { width: number; height: number }) {
  _chips.length = 0;
  CHIP_H = size.width < 520 ? 20 : 26;
  for (const z of ZONES) {
    const el = chipEls.current[z.id];
    if (!el) continue;
    _v.set(...z.anchor).project(camera);
    if (_v.z >= 1) {
      el.style.visibility = "hidden";
      continue;
    }
    const btn = el.firstElementChild as HTMLElement | null;
    let w = Number(el.dataset.w || 0);
    if (!w && btn) {
      w = btn.offsetWidth;
      if (w) el.dataset.w = String(w);
    }
    _chips.push({ el, x: (_v.x * 0.5 + 0.5) * size.width, y: (-_v.y * 0.5 + 0.5) * size.height, w: w || 110, lead: 10, left: 0 });
  }
  // unten zuerst platzieren, höhere Chips weichen nach oben aus
  _chips.sort((a, b) => b.y - a.y);
  const pad = 6;
  for (let i = 0; i < _chips.length; i++) {
    const c = _chips[i];
    c.left = Math.min(size.width - pad - c.w, Math.max(pad, c.x - c.w / 2));
    for (let guard = 0; guard < 20; guard++) {
      const top = c.y - c.lead - CHIP_H;
      let hit = false;
      for (let j = 0; j < i; j++) {
        const o = _chips[j];
        const oTop = o.y - o.lead - CHIP_H;
        if (c.left < o.left + o.w + 4 && c.left + c.w + 4 > o.left && top < oTop + CHIP_H + 4 && top + CHIP_H + 4 > oTop) {
          c.lead = c.y - (oTop - 4);
          hit = true;
        }
      }
      if (!hit) break;
    }
    // Bereich des „Gesamtansicht"-Buttons (unten links) freihalten
    if (c.left < BTN_ZONE.w && c.y - c.lead > size.height - BTN_ZONE.h) c.lead = c.y - (size.height - BTN_ZONE.h) + 4;
    // im Panel halten (oben)
    if (c.y - c.lead - CHIP_H < pad) c.lead = Math.max(4, c.y - CHIP_H - pad);
    const el = c.el;
    el.style.visibility = "visible";
    el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
    const btn = el.children[0] as HTMLElement | undefined;
    const lead = el.children[1] as HTMLElement | undefined;
    if (btn) {
      btn.style.bottom = `${c.lead.toFixed(0)}px`;
      btn.style.transform = `translateX(${(c.left - c.x).toFixed(1)}px)`;
    }
    if (lead) lead.style.height = `${c.lead.toFixed(0)}px`;
  }
}

type ChipEls = { current: Partial<Record<ZoneId, HTMLDivElement | null>> };

/** DOM-Chips über den Zonen (Position wird pro Frame direkt gesetzt, kein Re-Render). */
function Chips({
  compact,
  els,
  highlights,
  selectedZone,
  onZoneSelect,
  setHovered,
}: {
  compact: boolean;
  els: ChipEls;
  highlights: Partial<Record<ZoneId, ZoneHighlight>>;
  selectedZone: ZoneId | null;
  onZoneSelect?: (z: ZoneId | null) => void;
  setHovered: (z: ZoneId | null) => void;
}) {
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      {ZONES.map((z) => {
        const hl = highlights[z.id];
        if (!hl || hl.count <= 0) return null;
        const sel = selectedZone === z.id;
        const recede = !!selectedZone && !sel;
        return (
          <div
            key={`${z.id}-${hl.count}-${hl.top}-${sel}-${compact}`}
            ref={(el) => {
              els.current[z.id] = el;
            }}
            style={{ position: "absolute", left: 0, top: 0, visibility: "hidden", willChange: "transform", opacity: recede ? 0.55 : 1, transition: "opacity 250ms ease", zIndex: sel ? 2 : 1 }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onZoneSelect?.(sel ? null : z.id);
              }}
              onPointerEnter={() => setHovered(z.id)}
              onPointerLeave={() => setHovered(null)}
              style={{
                position: "absolute",
                left: 0,
                bottom: 10,
                pointerEvents: "auto",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                whiteSpace: "nowrap",
                padding: compact ? "2px 6px" : "4px 9px",
                borderRadius: 6,
                background: "#ffffff",
                border: `1px solid ${sel ? D.accent : "rgba(20,22,24,0.14)"}`,
                boxShadow: sel ? `0 0 0 1px ${D.accent}, 0 6px 14px -6px rgba(20,22,24,0.28)` : "0 1px 2px rgba(20,22,24,0.06)",
                marginBottom: sel ? 4 : 0,
                transition: "margin-bottom 200ms ease, box-shadow 200ms ease",
                color: "#1c1d1f",
                font: `500 ${compact ? "11px/14px" : "12.5px/16px"} var(--font-sans, Inter), Inter, ui-sans-serif, system-ui, sans-serif`,
                fontVariantNumeric: "tabular-nums",
                cursor: "pointer",
              }}
            >
              {hl.top && <span aria-hidden style={{ width: 6, height: 6, borderRadius: 6, background: D.accent }} />}
              <span>
                {ZONE_LABEL[z.id]} <span style={{ color: "#8a8d91" }}>·</span> <span style={{ color: hl.top ? D.accent : "#1c1d1f" }}>{hl.count}</span>
              </span>
            </button>
            <span aria-hidden style={{ position: "absolute", left: -0.5, bottom: 0, width: 1, height: 10, background: "rgba(20,22,24,0.35)" }} />
            <span aria-hidden style={{ position: "absolute", left: -2, bottom: -2, width: 4, height: 4, borderRadius: 4, background: sel || hl.top ? D.accent : "#4A4D50" }} />
          </div>
        );
      })}
    </div>
  );
}

/**
 * Architekturmodell der Baustellenwelt (Overview-Herzstück).
 *
 *   const Diorama = dynamic(() => import("@/modules/landing/client/scene").then((m) => m.Diorama), { ssr: false });
 *   <Diorama highlights={{ strassenbau: { count: 4, top: true } }} selectedZone={zone} onZoneSelect={setZone} />
 */
export function Diorama({
  highlights = {},
  selectedZone = null,
  onZoneSelect,
  interactive = true,
  quality = "high",
  paused = false,
  className,
  onStats,
  timeOffset = 40,
  adaptive = true,
}: DioramaExtraProps) {
  const [degraded, setDegraded] = useState(false);
  const q = degraded ? "low" : quality;
  const [hovered, setHovered] = useState<ZoneId | null>(null);
  const reduced = useReducedMotion();
  const down = useRef<{ x: number; y: number; moved: boolean }>({ x: 0, y: 0, moved: false });
  const dragged = () => down.current.moved;
  const [narrow, setNarrow] = useState(false);
  const chipEls = useRef<Partial<Record<ZoneId, HTMLDivElement | null>>>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const visible = useOnScreen(rootRef);

  // Esc → Gesamtansicht
  useEffect(() => {
    if (!selectedZone || !onZoneSelect) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onZoneSelect(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedZone, onZoneSelect]);

  return (
    <div
      className={className}
      style={{ position: "relative", width: "100%", height: "100%", background: D.bg, overflow: "hidden", cursor: hovered ? "pointer" : interactive ? "grab" : "default" }}
      ref={(el) => {
        rootRef.current = el;
        if (!el || typeof ResizeObserver === "undefined") return;
        const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 520));
        ro.observe(el);
        return () => ro.disconnect();
      }}
      onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY, moved: false })}
      onPointerMove={(e) => {
        if (e.buttons && Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y) > 5) down.current.moved = true;
      }}
    >
      <Canvas
        dpr={q === "high" ? [1, 1.5] : 1}
        frameloop={paused || !visible ? "never" : "always"}
        shadows={q === "high" ? { type: THREE.PCFShadowMap } : false}
        camera={{ fov: FOV, near: 2, far: 1400, position: [40, 140, 180] }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
        style={{ position: "absolute", inset: 0 }}
        onPointerMissed={() => {
          if (!down.current.moved) onZoneSelect?.(null);
        }}
      >
        {adaptive && (
          <PerformanceMonitor ms={600} iterations={10} threshold={0.8} bounds={() => [32, 1000]} flipflops={1} onDecline={() => setDegraded(true)} />
        )}
        <World
          key={q}
          quality={q}
          highlights={highlights}
          selectedZone={selectedZone}
          hovered={hovered}
          setHovered={setHovered}
          onZoneSelect={onZoneSelect}
          interactive={interactive}
          reduced={reduced}
          timeOffset={timeOffset}
          dragged={dragged}
          onStats={onStats}
          chipEls={chipEls}
        />
      </Canvas>
      <Chips compact={narrow} els={chipEls} highlights={highlights} selectedZone={selectedZone} onZoneSelect={onZoneSelect} setHovered={setHovered} />
      {selectedZone && onZoneSelect && (
        <button
          type="button"
          onClick={() => onZoneSelect(null)}
          aria-label="Gesamtansicht (Esc)"
          style={{
            position: "absolute",
            left: narrow ? 8 : 14,
            bottom: narrow ? 8 : 14,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: narrow ? "4px 9px" : "6px 11px",
            borderRadius: 7,
            background: "rgba(255,255,255,0.94)",
            border: "1px solid rgba(20,22,24,0.14)",
            boxShadow: "0 1px 2px rgba(20,22,24,0.08)",
            color: "#1c1d1f",
            font: `500 ${narrow ? "11.5px/14px" : "12.5px/16px"} var(--font-sans, Inter), Inter, ui-sans-serif, system-ui, sans-serif`,
            cursor: "pointer",
          }}
        >
          <svg aria-hidden width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" />
          </svg>
          Gesamtansicht
          {!narrow && <kbd style={{ marginLeft: 2, padding: "0 4px", borderRadius: 4, border: "1px solid rgba(20,22,24,0.14)", color: "#8a8d91", font: "500 10.5px/15px ui-monospace, monospace" }}>Esc</kbd>}
        </button>
      )}
    </div>
  );
}

export default Diorama;
