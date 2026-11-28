"use client";

import { memo, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { gsap } from "gsap";
import { buildModel, type Model } from "./model";

/**
 * Architekturmodell für Titel- und Abschlussfolie: Ein einziger, dauerhaft gemounteter Renderer.
 * - `mode="title"`: Modell entsteht (GSAP-Timeline, ~2,6 s), Kamera fährt von oben in die 3/4-Ansicht.
 * - `mode="close"`: fertiges Modell, mittig, ruhige Drehung.
 * - `active=false`: Render-Loop angehalten (frameloop „never“), Zustand bleibt erhalten.
 * `buildKey` startet den Aufbau neu (jedes Betreten der Titelfolie).
 */
export type ModelMode = "title" | "close";

type Props = { mode: ModelMode; active: boolean; buildKey: number; reduced: boolean; warm?: boolean };

const CAM = {
  title: { r: 172, polar: 0.98, az: 0.7, offX: -0.235, offY: 0.0, lookY: 1.5 },
  close: { r: 188, polar: 1.0, az: 0.55, offX: -0.22, offY: -0.13, lookY: 1 },
  start: { r: 235, polar: 0.82, az: 1.55 },
};

function Scene({ mode, buildKey, reduced }: Omit<Props, "warm" | "active">) {
  const model = useMemo<Model>(() => buildModel(), []);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const rig = useRef({ r: CAM.title.r, polar: CAM.title.polar, az: CAM.title.az, offX: CAM.title.offX, offY: CAM.title.offY, drift: 0 });
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => () => model.dispose(), [model]);

  // Aufbau-Timeline (Titel) bzw. fertiger Zustand (Abschluss)
  useEffect(() => {
    tlRef.current?.kill();
    tlRef.current = null;
    const r = rig.current;
    const target = mode === "close" ? CAM.close : CAM.title;
    if (mode === "close" || reduced) {
      model.setBuilt(1);
      gsap.killTweensOf(r);
      if (reduced) Object.assign(r, { r: target.r, polar: target.polar, az: target.az, offX: target.offX, offY: target.offY });
      else gsap.to(r, { r: target.r, polar: target.polar, az: target.az, offX: target.offX, offY: target.offY, duration: 1.6, ease: "power2.inOut" });
      return;
    }
    gsap.killTweensOf(r);
    Object.assign(r, { r: CAM.start.r, polar: CAM.start.polar, az: CAM.start.az, offX: target.offX, offY: target.offY, drift: 0 });
    const tl = model.timeline();
    tl.to(r, { r: target.r, polar: target.polar, az: target.az, duration: 2.9, ease: "power3.inOut" }, 0);
    tl.play(0);
    tlRef.current = tl;
    return () => {
      tl.kill();
    };
  }, [mode, buildKey, reduced, model]);

  useEffect(
    () => () => {
      tlRef.current?.kill();
      gsap.killTweensOf(rig.current);
    },
    [],
  );

  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const r = rig.current;
    if (!reduced) r.drift += Math.min(dt, 0.05) * 0.035;
    const az = r.az + Math.sin(r.drift) * 0.16;
    look.set(0, mode === "close" ? CAM.close.lookY : CAM.title.lookY, 0);
    camera.position.setFromSphericalCoords(r.r, r.polar, az).add(look);
    camera.lookAt(look);
    // Bildausschnitt verschieben (Modell rechts neben dem Titel), ohne Perspektive zu verzerren
    const w = size.width;
    const h = size.height;
    camera.setViewOffset(w, h, r.offX * w, r.offY * h, w, h);
    model.tick(dt, reduced);
  });

  return (
    <>
      <hemisphereLight args={["#f3f5fa", "#3b3d42", 0.7]} />
      <directionalLight
        position={[-38, 62, 30]}
        intensity={2.4}
        color="#fff4e6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-48}
        shadow-camera-right={48}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-camera-near={10}
        shadow-camera-far={180}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-radius={4}
      />
      <directionalLight position={[50, 24, -30]} intensity={0.55} color="#c9d8f5" />
      <StaticEnv />
      <primitive object={model.root} />
    </>
  );
}

const StaticEnv = memo(function StaticEnv() {
  return (
    <Environment resolution={64} frames={1} environmentIntensity={0.35}>
      <Lightformer form="rect" intensity={2} position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
      <Lightformer form="rect" intensity={0.8} position={[-10, 3, 6]} rotation-y={Math.PI / 2.5} scale={[12, 4, 1]} />
    </Environment>
  );
});

export function ModelCanvas({ mode, active, buildKey, reduced, warm = false }: Props) {
  const run = active || warm;
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={run ? "always" : "never"}
      shadows={{ type: THREE.PCFShadowMap }}
      camera={{ fov: 30, near: 5, far: 800, position: [60, 60, 80] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
      style={{ position: "absolute", inset: 0, background: "transparent" }}
      aria-hidden
    >
      <Scene mode={mode} buildKey={buildKey} reduced={reduced} />
    </Canvas>
  );
}

export default ModelCanvas;
