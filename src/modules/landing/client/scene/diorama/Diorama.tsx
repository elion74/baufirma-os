"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type RootState, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { ZONE_LABEL, type DioramaProps, type ZoneHighlight, type ZoneId } from "../diorama";
import { D } from "./palette";
import { OVERVIEW, PLATE, ZONES, type ZoneDef } from "./layout";
import { buildWorld, withGround, type ZoneKey } from "./world";
import { createLife, createTileLife } from "./life";
import { makeFocusUniforms, patchMaterial, type FocusUniforms } from "./shaders";
import { TILE_CENTER, buildTile, tileFitExtras, tileGround, type TileId } from "./tiles";
import { composeScene, compositionKey, placementBounds, visibleCategories, type BlockId, type Placement } from "./composition";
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
const PLINTH_BOTTOM = PLATE.base - 1.6;
const ZONE_POLAR = 0.86;
/** Einzelne Platte: etwas flacher und näher – Detailszene statt Lageplan */
const SOLO_POLAR = 0.92;
const AZ_CENTER = OVERVIEW.azimuth;
const AZ_RANGE = 0.7; // ≈ ±40°
const POLAR_MIN = 0.62;
const POLAR_MAX = 1.12;
const IDLE_MS = 6000;
const DRIFT = 0.03; // rad/s
const TWEEN = 0.9;
/** Komposition: Platten verschieben, einsetzen, herausheben (s) */
const MOVE_S = 1.1;
const ENTER_S = 0.85;
const EXIT_S = 0.5;
const ENTER_LIFT = 16;
/** Wartezeit, bevor ein gespeicherter Vorzustand zur aktuellen Auswahl wechselt (ms) */
const PREVIOUS_HOLD_MS = 700;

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

/* ────────────────────────── Kamera-Einpassung ────────────────────────── */

/** Abstand + Zielpunkt, sodass die Punkte fillX/fillY des Bildes füllen und mittig liegen. */
function fitPoints(pts: THREE.Vector3[], aspect: number, polar: number, target: THREE.Vector3, fillX: number, fillY: number, azSpread: number, azC = AZ_CENTER) {
  const cam = new THREE.PerspectiveCamera(FOV, aspect, 1, 3000);
  const v = new THREE.Vector3();
  const bounds = (d: number) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const az of [azC - AZ_RANGE * azSpread, azC, azC + AZ_RANGE * azSpread]) {
      cam.position.setFromSphericalCoords(d, polar, az).add(target);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      for (const p of pts) {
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
    cam.position.setFromSphericalCoords(d, polar, azC).add(target);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    const h = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * d;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    target.addScaledVector(right, cx * h * aspect).addScaledVector(up, cy * h);
  }
  return { target, dist: d };
}

/** Versatz einer Platte: Weltposition = Koordinate der vollen Welt + Versatz */
type Offset = { x: number; z: number };
const centerOf = (id: BlockId): [number, number] => (id === "full" ? [0, 0] : TILE_CENTER[id]);
const offsetOf = (p: Placement): Offset => {
  const [cx, cz] = centerOf(p.id);
  return { x: p.x - cx, z: p.z - cz };
};

type Framing = { target: THREE.Vector3; dist: number; polar: number };

/** Gesamtansicht einpassen: Sockel (und Kran) füllen ~90 % des Bildes – für jedes Seitenverhältnis. */
function fitLayout(layout: readonly Placement[], aspect: number): Framing {
  const b = placementBounds(layout);
  const m = 1.2;
  const pts: THREE.Vector3[] = [];
  for (const x of [b.x0 - m, b.x1 + m]) for (const z of [b.z0 - m, b.z1 + m]) for (const y of [PLINTH_BOTTOM, 1]) pts.push(new THREE.Vector3(x, y, z));
  // hohe Objekte nur teilweise einrechnen (Kranspitze darf in den Rand ragen)
  for (const p of layout) {
    const o = offsetOf(p);
    for (const [x, y, z] of tileFitExtras(p.id)) pts.push(new THREE.Vector3(x + o.x, y, z + o.z));
  }
  const full = layout.length === 1 && layout[0].id === "full";
  const solo = layout.length === 1 && !full;
  const polar = solo ? SOLO_POLAR : OVERVIEW.polar;
  const target = full ? new THREE.Vector3(...OVERVIEW.target) : new THREE.Vector3((b.x0 + b.x1) / 2, -2, (b.z0 + b.z1) / 2);
  const f = fitPoints(pts, aspect, polar, target, 0.94, 0.9, 0.12);
  return { ...f, polar };
}

/** Zone mit ~35 % Rand (plus etwas Kontext) einpassen. */
function fitZone(def: ZoneDef, o: Offset, aspect: number, az: number) {
  const cx = (def.x0 + def.x1) / 2 + o.x;
  const cz = (def.z0 + def.z1) / 2 + o.z;
  const hw = ((def.x1 - def.x0) / 2) * 1.35 + 4;
  const hd = ((def.z1 - def.z0) / 2) * 1.35 + 4;
  const pts: THREE.Vector3[] = [];
  for (const x of [cx - hw, cx + hw]) for (const zz of [cz - hd, cz + hd]) for (const y of [-1, def.h * 0.7]) pts.push(new THREE.Vector3(x, y, zz));
  return fitPoints(pts, aspect, ZONE_POLAR, new THREE.Vector3(cx, 0, cz), 0.86, 0.8, 0, az);
}

/* ────────────────────────── Platten (Blöcke) ────────────────────────── */

type ZoneVisual = { key: ZoneKey; edges: THREE.LineBasicMaterial; outline: THREE.LineBasicMaterial; decal: THREE.MeshBasicMaterial };

type BlockRes = {
  id: BlockId;
  center: [number, number];
  geometry: THREE.BufferGeometry;
  water: THREE.BufferGeometry | null;
  zones: ZoneVisual[];
  life: { root: THREE.Group; update: (t: number, dt: number) => void };
  clipMat: THREE.MeshStandardMaterial;
  /** Plattenrechteck in Koordinaten der vollen Welt (für Clipping) */
  rect: { x0: number; x1: number; z0: number; z1: number };
  dispose: () => void;
};

type Shared = { mat: THREE.MeshStandardMaterial; waterMat: THREE.MeshStandardMaterial; uniforms: FocusUniforms; decalTex: THREE.Texture };

function makeShared(decalTex: THREE.Texture): Shared {
  const uniforms = makeFocusUniforms(D.bg);
  const mat = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }), uniforms);
  const waterMat = patchMaterial(new THREE.MeshStandardMaterial({ color: D.water, roughness: 0.28, metalness: 0.05, envMapIntensity: 1.3 }), uniforms, { water: true });
  return { mat, waterMat, uniforms, decalTex };
}

function makeBlock(id: BlockId, quality: "high" | "low", s: Shared): BlockRes {
  const clipMat = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }), s.uniforms);
  clipMat.clippingPlanes = [0, 1, 2, 3].map(() => new THREE.Plane());
  const built = withGround(tileGround(id), () => {
    if (id === "full") {
      const w = buildWorld(quality);
      const water: THREE.BufferGeometry | null = w.water;
      return { geometry: w.geometry, water, keys: w.keys, rect: { x0: PLATE.x0, x1: PLATE.x1, z0: PLATE.z0, z1: PLATE.z1 }, life: createLife(s.mat, clipMat, quality) };
    }
    const t = buildTile(id as TileId, quality);
    const life = id === "empty" ? { root: new THREE.Group(), update: () => {} } : createTileLife(id, s.mat, clipMat, quality);
    return { geometry: t.geometry, water: t.water, keys: t.keys, rect: t.rect, life };
  });
  const zones: ZoneVisual[] = built.keys.map((key) => ({
    key,
    edges: new THREE.LineBasicMaterial({ color: D.accent, transparent: true, opacity: 0, depthWrite: false }),
    outline: new THREE.LineBasicMaterial({ color: D.accent, transparent: true, opacity: 0, depthWrite: false }),
    decal: new THREE.MeshBasicMaterial({ color: D.accent, map: s.decalTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  }));
  return {
    id,
    center: centerOf(id),
    geometry: built.geometry,
    water: built.water,
    zones,
    life: built.life,
    clipMat,
    rect: built.rect,
    dispose: () => {
      built.geometry.dispose();
      built.water?.dispose();
      clipMat.dispose();
      for (const z of zones) {
        z.key.geometry.dispose();
        z.key.edges.dispose();
        z.key.outline.dispose();
        z.edges.dispose();
        z.outline.dispose();
        z.decal.dispose();
      }
      built.life.root.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
    },
  };
}

/** Animationszustand einer Platte (wird pro Frame direkt fortgeschrieben) */
type Slot = {
  id: BlockId;
  phase: "enter" | "stay" | "exit";
  from: { px: number; pz: number };
  to: { px: number; pz: number };
  /** Fortschritt der Verschiebung 0..1 */
  move: number;
  /** Sichtbarkeit 0..1 (einsetzen/herausheben) */
  p: number;
  delay: number;
};

function initialSlots(layout: readonly Placement[]): Slot[] {
  return layout.map((pl) => ({ id: pl.id, phase: "stay", from: { px: pl.x, pz: pl.z }, to: { px: pl.x, pz: pl.z }, move: 1, p: 1, delay: 0 }));
}

/** Übergang zur neuen Komposition: bleibende Platten gleiten, neue werden eingesetzt, entfallende herausgehoben. */
export function transitionSlots(prev: readonly Slot[], next: readonly Placement[], pos: (id: BlockId) => { x: number; z: number } | null): Slot[] {
  const nextIds = new Set(next.map((p) => p.id));
  const exiting = prev.filter((s) => !nextIds.has(s.id));
  const out: Slot[] = exiting.map((s) => ({ ...s, phase: "exit" }));
  let k = 0;
  for (const pl of next) {
    const old = prev.find((s) => s.id === pl.id);
    if (old) {
      const cur = pos(pl.id) ?? { x: old.to.px, z: old.to.pz };
      out.push({ ...old, phase: old.phase === "exit" ? "enter" : old.phase, from: { px: cur.x, pz: cur.z }, to: { px: pl.x, pz: pl.z }, move: 0, delay: 0 });
    } else {
      out.push({ id: pl.id, phase: "enter", from: { px: pl.x, pz: pl.z }, to: { px: pl.x, pz: pl.z }, move: 1, p: 0, delay: (exiting.length ? EXIT_S * 0.6 : 0) + 0.25 + k++ * 0.14 });
    }
  }
  return out;
}

type Rig = ReturnType<typeof makeRig>;
function makeRig(t: number) {
  return {
    t,
    lastInput: -1e9,
    tween: 0,
    tweenDur: TWEEN,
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

type ChipTarget = { id: ZoneId; x: number; y: number; z: number; alpha: number };

function World({
  quality,
  layout,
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
  layout: readonly Placement[];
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
  const shared = useMemo(() => makeShared(decalTex), [decalTex]);

  // Platten-Ressourcen (je Qualitätsstufe einmal gebaut, beim Verlassen freigegeben)
  const [cache] = useState(() => new Map<BlockId, BlockRes>());
  const res = useCallback(
    (id: BlockId) => {
      let r = cache.get(id);
      if (!r) {
        r = makeBlock(id, quality, shared);
        cache.set(id, r);
      }
      return r;
    },
    [quality, shared, cache],
  );
  useEffect(() => {
    return () => {
      for (const r of cache.values()) r.dispose();
      cache.clear();
    };
  }, [shared, cache]);

  const groups = useRef(new Map<BlockId, THREE.Group>());
  const layoutKey = compositionKey(layout);
  const [slots, setSlots] = useState<Slot[]>(() => initialSlots(layout));
  const slotsRef = useRef(slots);
  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);
  const [settled, setSettled] = useState(true);
  const settledRef = useRef(true);

  // Neue Komposition → Übergang
  const lastKey = useRef(layoutKey);
  useEffect(() => {
    if (lastKey.current === layoutKey) return;
    lastKey.current = layoutKey;
    const pos = (id: BlockId) => {
      const g = groups.current.get(id);
      return g ? { x: g.position.x, z: g.position.z } : null;
    };
    const next = transitionSlots(slotsRef.current, layout, pos);
    if (reduced) for (const s of next) Object.assign(s, { move: 1, p: s.phase === "exit" ? 0 : 1, delay: 0, phase: s.phase === "exit" ? "exit" : "stay" });
    settledRef.current = false;
    slotsRef.current = reduced ? next.filter((s) => s.phase !== "exit") : next;
    setSettled(false);
    setSlots(slotsRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey]);

  // Kamera-Rig: Overview-/Zonen-Rahmung, Idle-Drift
  const rig = useRef<Rig>(makeRig(timeOffset));

  const aspect = size.width / Math.max(1, size.height);
  const fitted = useMemo(() => fitLayout(layout, aspect), [layoutKey, aspect]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Wo liegt eine Zone (Zielversatz der Platte, die sie zeigt)? */
  const zoneAt = useCallback(
    (zone: ZoneId): { def: ZoneDef; o: Offset } | null => {
      const pl = layout.find((p) => p.id === zone || p.id === "full");
      const def = ZONES.find((z) => z.id === zone);
      if (!pl || !def) return null;
      return { def, o: offsetOf(pl) };
    },
    [layout],
  );

  const frameFor = (zone: ZoneId | null, out: { target: THREE.Vector3; pos: THREE.Vector3 }) => {
    const c = controls.current;
    const az = c ? clamp(c.getAzimuthalAngle(), AZ_CENTER - AZ_RANGE, AZ_CENTER + AZ_RANGE) : AZ_CENTER;
    const z = zone ? zoneAt(zone) : null;
    if (!z) {
      out.target.copy(fitted.target);
      out.pos.setFromSphericalCoords(fitted.dist, fitted.polar, c ? az : AZ_CENTER).add(out.target);
    } else {
      const f = fitZone(z.def, z.o, aspect, az);
      out.target.copy(f.target);
      out.pos.setFromSphericalCoords(f.dist, ZONE_POLAR, az).add(out.target);
    }
  };

  const startTween = (zone: ZoneId | null, dur: number) => {
    const r = rig.current;
    r.tweenFrom.target.copy(controls.current?.target ?? r.tweenTo.target);
    r.tweenFrom.pos.copy(camera.position);
    frameFor(zone, r.tweenTo);
    r.tweenDur = dur;
    r.tween = reduced ? dur : 1e-4;
  };

  // Auswahl → weich rahmen
  const firstSel = useRef(true);
  useEffect(() => {
    if (firstSel.current) {
      firstSel.current = false;
      if (!selectedZone) return;
    }
    startTween(selectedZone, TWEEN);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedZone]);

  // Seitenverhältnis oder Komposition geändert → aktuelle Rahmung neu einpassen
  useEffect(() => {
    if (!rig.current.init) return;
    startTween(selectedZone, settledRef.current ? TWEEN : MOVE_S + 0.3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitted]);

  const onSettled = useCallback((removed: BlockId[]) => {
    if (removed.length) {
      slotsRef.current = slotsRef.current.filter((s) => !removed.includes(s.id));
      setSlots(slotsRef.current);
    }
    if (!settledRef.current && !slotsRef.current.some((s) => s.phase !== "stay" || s.move < 1)) {
      settledRef.current = true;
      setSettled(true);
    }
  }, []);

  useFrame((state, delta) =>
    tick(state, delta, {
      rig: rig.current,
      c: controls.current,
      camera,
      size,
      slots: slotsRef.current,
      groups: groups.current,
      res,
      shared,
      chipEls,
      highlights,
      selectedZone,
      zoneAt,
      hovered,
      reduced,
      quality,
      onStats,
      frameFor,
      onSettled,
    }),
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

  const b = placementBounds(layout);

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
      {settled && (
        <ContactShadows
          key={layoutKey}
          position={[(b.x0 + b.x1) / 2, PLINTH_BOTTOM - 0.02, (b.z0 + b.z1) / 2]}
          scale={[(b.x1 - b.x0) * 1.73, (b.z1 - b.z0) * 1.98]}
          resolution={512}
          blur={3.2}
          far={10}
          opacity={0.32}
          color="#55554f"
          frames={1}
        />
      )}

      {slots.map((s) => {
        const r = res(s.id);
        return (
          <group
            key={s.id}
            ref={(g) => {
              if (g) {
                groups.current.set(s.id, g);
                // Startlage sofort setzen (kein Aufblitzen am Ursprung)
                if (!g.userData.placed) {
                  g.userData.placed = true;
                  applySlot(g, s);
                }
              } else groups.current.delete(s.id);
            }}
          >
            <group position={[-r.center[0], 0, -r.center[1]]}>
              <mesh geometry={r.geometry} material={shared.mat} castShadow={shadows} receiveShadow={shadows} />
              {r.water && <mesh geometry={r.water} material={shared.waterMat} receiveShadow={shadows} />}
              {r.zones.map((z) => (
                <group key={z.key.id}>
                  <mesh geometry={z.key.geometry} material={shared.mat} castShadow={shadows} receiveShadow={shadows} />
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
              <primitive object={r.life.root} />
            </group>
          </group>
        );
      })}
    </>
  );
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Lage + Maßstab einer Platte aus ihrem Animationszustand: einsetzen = von oben absenken und aufziehen. */
function applySlot(g: THREE.Group, s: Slot) {
  const m = easeInOut(clamp(s.move, 0, 1));
  const x = s.from.px + (s.to.px - s.from.px) * m;
  const z = s.from.pz + (s.to.pz - s.from.pz) * m;
  const e = easeOut(clamp(s.p, 0, 1));
  const lift = (1 - e) * (s.phase === "exit" ? ENTER_LIFT * 0.6 : ENTER_LIFT);
  g.position.set(x, lift, z);
  g.scale.setScalar(Math.max(0.001, s.phase === "exit" ? e : 0.35 + 0.65 * e));
  g.visible = s.p > 0.002;
}

/** Einmalig gerenderte Umgebung – memoisiert, damit Re-Renders sie nicht neu auslösen. */
const StaticEnv = memo(function StaticEnv() {
  return (
    <Environment resolution={64} frames={1} environmentIntensity={0.45}>
      <Lightformer form="rect" intensity={2} position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
      <Lightformer form="rect" intensity={1} position={[-10, 3, 6]} rotation-y={Math.PI / 2.5} scale={[12, 4, 1]} />
      <Lightformer form="rect" intensity={0.6} position={[10, 2, -6]} rotation-y={-Math.PI / 2} scale={[12, 4, 1]} />
    </Environment>
  );
});

type TickCtx = {
  rig: Rig;
  c: OrbitControlsImpl | null;
  camera: THREE.PerspectiveCamera;
  size: { width: number; height: number };
  slots: Slot[];
  groups: Map<BlockId, THREE.Group>;
  res: (id: BlockId) => BlockRes;
  shared: Shared;
  chipEls: ChipEls;
  highlights: Partial<Record<ZoneId, ZoneHighlight>>;
  selectedZone: ZoneId | null;
  zoneAt: (z: ZoneId) => { def: ZoneDef; o: Offset } | null;
  hovered: ZoneId | null;
  reduced: boolean;
  quality: "high" | "low";
  onStats?: (s: DioramaStats) => void;
  frameFor: (zone: ZoneId | null, out: { target: THREE.Vector3; pos: THREE.Vector3 }) => void;
  onSettled: (removed: BlockId[]) => void;
};

const _chipTargets: ChipTarget[] = [];

/** Pro Frame: Platten-Animation, Leben, Kamera (Tween/Drift), Chips, Zonen-Visuals. Außerhalb der Komponente (imperativ). */
function tick(state: RootState, delta: number, x: TickCtx) {
  const { rig: r, c, camera, size, slots, groups, res, shared, chipEls, highlights, selectedZone, zoneAt, hovered, reduced, quality, onStats, frameFor } = x;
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

  // Platten: verschieben / einsetzen / herausheben
  let busy = false;
  const removed: BlockId[] = [];
  _chipTargets.length = 0;
  for (const s of slots) {
    if (s.move < 1) {
      s.move = Math.min(1, s.move + dt / MOVE_S);
      busy = true;
    }
    if (s.phase === "enter") {
      if (s.delay > 0) s.delay -= dt;
      else s.p = Math.min(1, s.p + dt / ENTER_S);
      if (s.p >= 1) s.phase = "stay";
      else busy = true;
    } else if (s.phase === "exit") {
      s.p = Math.max(0, s.p - dt / EXIT_S);
      if (s.p <= 0) removed.push(s.id);
      else busy = true;
    }
    const g = groups.get(s.id);
    if (!g) continue;
    applySlot(g, s);
    const b = res(s.id);
    if (g.visible) b.life.update(r.t, reduced ? 0 : dt);
    // Fahrzeuge an den Plattenkanten abschneiden (Ebenen in Weltkoordinaten)
    const ox = g.position.x - b.center[0];
    const oz = g.position.z - b.center[1];
    const [p0, p1, p2, p3] = b.clipMat.clippingPlanes!;
    p0.set(_v.set(-1, 0, 0), b.rect.x1 + ox);
    p1.set(_v.set(1, 0, 0), -(b.rect.x0 + ox));
    p2.set(_v.set(0, 0, -1), b.rect.z1 + oz);
    p3.set(_v.set(0, 0, 1), -(b.rect.z0 + oz));
    // Chip-Anker der Zonen dieser Platte
    if (s.phase !== "exit") {
      const sc = g.scale.x;
      for (const z of b.zones) {
        const [ax, ay, az] = z.key.def.anchor;
        _chipTargets.push({
          id: z.key.id,
          x: g.position.x + (ax - b.center[0]) * sc,
          y: g.position.y + ay * sc,
          z: g.position.z + (az - b.center[1]) * sc,
          alpha: clamp((s.p - 0.55) / 0.45, 0, 1),
        });
      }
    }
  }
  if (removed.length || !busy) x.onSettled(removed);

  const u = shared.uniforms;
  u.uTime.value = r.t;
  const sel = selectedZone ? zoneAt(selectedZone) : null;
  if (sel) u.uFocus.value.set(sel.def.x0 - 2 + sel.o.x, sel.def.z0 - 2 + sel.o.z, sel.def.x1 + 2 + sel.o.x, sel.def.z1 + 2 + sel.o.z);
  u.uFocusAmt.value = reduced ? (sel ? 1 : 0) : damp(u.uFocusAmt.value, sel ? 1 : 0, 5, dt);

  const now = performance.now();
  if (c) {
    if (r.tween > 0) {
      r.tween = Math.min(r.tweenDur, r.tween + dt);
      const k = easeInOut(r.tween / r.tweenDur);
      c.target.lerpVectors(r.tweenFrom.target, r.tweenTo.target, k);
      camera.position.lerpVectors(r.tweenFrom.pos, r.tweenTo.pos, k);
      if (r.tween >= r.tweenDur) r.tween = 0;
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
  layoutChips(chipEls, _chipTargets, camera, size);

  // Zonen-Visuals dämpfen
  for (const s of slots) {
    for (const z of res(s.id).zones) {
      const id = z.key.id;
      const hl = highlights[id];
      const has = !!hl && hl.count > 0;
      const isSel = selectedZone === id;
      const hov = hovered === id;
      const eT = isSel ? 0.42 : has ? (hl!.top ? 0.2 : 0.12) : hov ? 0.14 : 0;
      const oT = isSel ? 1 : has ? (hl!.top ? 0.85 : 0.55) : hov ? 0.45 : 0;
      z.outline.opacity = damp(z.outline.opacity, oT, 10, dt);
      z.outline.color.set(has || isSel ? D.accent : D.anthracite);
      z.outline.visible = z.outline.opacity > 0.005;
      const dT = isSel ? 0.13 : has ? (hl!.top ? 0.1 : 0.065) : hov ? 0.045 : 0;
      z.edges.opacity = damp(z.edges.opacity, eT, 10, dt);
      z.decal.opacity = damp(z.decal.opacity, dT, 10, dt);
      z.edges.color.set(has || isSel ? D.accent : D.anthracite);
      z.decal.color.set(has || isSel ? D.accent : D.anthracite);
      z.edges.visible = z.edges.opacity > 0.005;
      z.decal.visible = z.decal.opacity > 0.003;
    }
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

/* ────────────────────────── Chips ────────────────────────── */

type ChipBox = { el: HTMLDivElement; x: number; y: number; w: number; lead: number; left: number; alpha: number };
const _chips: ChipBox[] = [];
let CHIP_H = 26;
const BTN_ZONE = { w: 200, h: 56 };
const _seen = new Set<ZoneId>();
function layoutChips(chipEls: ChipEls, targets: readonly ChipTarget[], camera: THREE.Camera, size: { width: number; height: number }) {
  _chips.length = 0;
  _seen.clear();
  CHIP_H = size.width < 520 ? 20 : 26;
  for (const t of targets) {
    const el = chipEls.current[t.id];
    if (!el || _seen.has(t.id)) continue;
    _v.set(t.x, t.y, t.z).project(camera);
    if (_v.z >= 1 || t.alpha <= 0.01) continue;
    _seen.add(t.id);
    const btn = el.firstElementChild as HTMLElement | null;
    let w = Number(el.dataset.w || 0);
    if (!w && btn) {
      w = btn.offsetWidth;
      if (w) el.dataset.w = String(w);
    }
    _chips.push({ el, x: (_v.x * 0.5 + 0.5) * size.width, y: (-_v.y * 0.5 + 0.5) * size.height, w: w || 110, lead: 10, left: 0, alpha: t.alpha });
  }
  // Chips ohne sichtbare Platte verstecken
  for (const id in chipEls.current) {
    const el = chipEls.current[id as ZoneId];
    if (el && !_seen.has(id as ZoneId)) el.style.visibility = "hidden";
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
    el.style.setProperty("--chip-a", c.alpha.toFixed(3));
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

const countLabel = (n: number) => (n === 1 ? "1 Treffer" : `${n} Treffer`);

/** DOM-Chips über den Zonen (Position wird pro Frame direkt gesetzt, kein Re-Render). */
function Chips({
  compact,
  els,
  zones,
  showEmpty,
  highlights,
  selectedZone,
  onZoneSelect,
  setHovered,
}: {
  compact: boolean;
  els: ChipEls;
  zones: readonly ZoneId[];
  showEmpty: boolean;
  highlights: Partial<Record<ZoneId, ZoneHighlight>>;
  selectedZone: ZoneId | null;
  onZoneSelect?: (z: ZoneId | null) => void;
  setHovered: (z: ZoneId | null) => void;
}) {
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      {zones.map((id) => {
        const hl = highlights[id] ?? (showEmpty ? { count: 0, top: false } : undefined);
        if (!hl || (!showEmpty && hl.count <= 0)) return null;
        const sel = selectedZone === id;
        const recede = !!selectedZone && !sel;
        const zero = hl.count === 0;
        return (
          <div
            key={`${id}-${hl.count}-${hl.top}-${sel}-${compact}`}
            ref={(el) => {
              els.current[id] = el;
            }}
            data-zone-chip={id}
            style={{ position: "absolute", left: 0, top: 0, visibility: "hidden", willChange: "transform", opacity: `calc(var(--chip-a, 1) * ${recede ? 0.55 : 1})`, zIndex: sel ? 2 : 1 }}
          >
            <button
              type="button"
              aria-label={`${ZONE_LABEL[id]}: ${countLabel(hl.count)}`}
              aria-pressed={sel}
              onClick={(e) => {
                e.stopPropagation();
                onZoneSelect?.(sel ? null : id);
              }}
              onPointerEnter={() => setHovered(id)}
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
                {ZONE_LABEL[id]} <span style={{ color: "#8a8d91" }}>·</span>{" "}
                {zero ? <span style={{ color: "#6e6e69" }}>0 Treffer</span> : <span style={{ color: hl.top ? D.accent : "#1c1d1f" }}>{hl.count}</span>}
              </span>
            </button>
            <span aria-hidden style={{ position: "absolute", left: -0.5, bottom: 0, width: 1, height: 10, background: "rgba(20,22,24,0.35)" }} />
            <span aria-hidden style={{ position: "absolute", left: -2, bottom: -2, width: 4, height: 4, borderRadius: 4, background: sel || hl.top ? D.accent : zero ? "#9a9c9a" : "#4A4D50" }} />
          </div>
        );
      })}
    </div>
  );
}

const keyOf = (c: readonly ZoneId[] | null | undefined) => (c == null ? "*" : [...new Set(c)].sort().join(","));

/** Komposition: Start mit gespeichertem Vorzustand (falls abweichend), nach kurzer Pause aktuelle Auswahl. */
function useLayout(categories: readonly ZoneId[] | null | undefined, previous: readonly ZoneId[] | null | undefined) {
  const catKey = keyOf(categories);
  const [shown, setShown] = useState<string>(() => {
    const prevKey = previous == null || categories == null ? null : keyOf(previous);
    return prevKey !== null && prevKey !== catKey ? prevKey : catKey;
  });
  const latest = useRef(catKey);
  const hold = useRef(true);
  useEffect(() => {
    latest.current = catKey;
    if (shown === catKey) {
      hold.current = false;
      return;
    }
    // erster Wechsel (Vorzustand → aktuell) wartet kurz, damit die Änderung sichtbar wird
    const t = window.setTimeout(
      () => {
        hold.current = false;
        setShown(latest.current);
      },
      hold.current ? PREVIOUS_HOLD_MS : 0,
    );
    return () => window.clearTimeout(t);
  }, [catKey, shown]);
  return useMemo(() => composeScene(shown === "*" ? undefined : shown ? (shown.split(",") as ZoneId[]) : []), [shown]);
}

/**
 * Architekturmodell der Baustellenwelt (Overview-Herzstück).
 *
 *   const Diorama = dynamic(() => import("@/modules/landing/client/scene").then((m) => m.Diorama), { ssr: false });
 *   <Diorama categories={["strassenbau"]} highlights={{ strassenbau: { count: 4, top: true } }} selectedZone={zone} onZoneSelect={setZone} />
 */
export function Diorama({
  categories,
  previousCategories,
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
  const layout = useLayout(categories, previousCategories);
  const shownZones = useMemo(() => visibleCategories(layout), [layout]);
  const categoryMode = categories != null;

  // Auswahl einer Zone, die nicht (mehr) gezeigt wird → aufheben
  useEffect(() => {
    if (selectedZone && categoryMode && !(categories ?? []).includes(selectedZone)) onZoneSelect?.(null);
  }, [selectedZone, categoryMode, categories, onZoneSelect]);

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
      data-diorama-layout={compositionKey(layout)}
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
          layout={layout}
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
      <Chips
        compact={narrow}
        els={chipEls}
        zones={categoryMode ? shownZones : ZONES.map((z) => z.id)}
        showEmpty={categoryMode}
        highlights={highlights}
        selectedZone={selectedZone}
        onZoneSelect={onZoneSelect}
        setHovered={setHovered}
      />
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
