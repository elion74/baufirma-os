"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { createSiteEngine, LABELS, type Quality, type SiteEngine } from "./engine/scene";
import { C } from "./engine/palette";

export type SceneStats = { calls: number; triangles: number; fps: number; quality: Quality };

export type SiteSceneProps = {
  /** 0..1 Scroll-Fortschritt als Ref – wird in useFrame gelesen, kein Re-Render pro Frame. */
  progress: { current: number };
  /** low = keine Schatten, weniger Arbeiter, dpr 1. */
  quality?: Quality;
  /** true stoppt den Frameloop (z. B. offscreen). */
  paused?: boolean;
  className?: string;
  /** Optional: Messwerte (Draw Calls, Dreiecke, fps) ca. 2× pro Sekunde. */
  onStats?: (s: SceneStats) => void;
  /** PerformanceMonitor darf bei schwacher GPU auf „low" schalten (Standard: true). */
  adaptive?: boolean;
  /** Nur Lab: feste Kamera [x,y,z, lookX,lookY,lookZ]. */
  debugCamera?: number[];
};

const TONE: Record<string, string> = { mark: C.mark, chalk: C.chalk, deadline: C.safety };
const HEAD: Record<string, string> = { mark: "#FF4FA3", chalk: C.chalk, deadline: C.safety };

type LabelRefs = { box: (HTMLDivElement | null)[]; lines: (HTMLSpanElement | null)[][]; shown: number[] };

/** DOM-Overlay für räumliche Labels (gestochen scharf, keine zusätzlichen React-Roots). */
function LabelOverlay({ refs }: { refs: RefObject<LabelRefs> }) {
  return (
    <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      {LABELS.map((L, i) => {
        const tone = L.tone ?? "chalk";
        const lead = L.id.startsWith("co") ? 20 : 32;
        return (
          <div
            key={L.id}
            ref={(el) => {
              refs.current.box[i] = el;
            }}
            style={{ position: "absolute", left: 0, top: 0, opacity: 0, visibility: "hidden", willChange: "transform, opacity" }}
          >
            <div style={{ position: "absolute", left: 0, bottom: 0, width: 1, height: lead, background: TONE[tone], opacity: 0.9 }} />
            <div
              style={{
                position: "absolute",
                left: -3.5,
                bottom: -3.5,
                width: 7,
                height: 7,
                borderRadius: 7,
                border: `1px solid ${TONE[tone]}`,
                background: "rgba(17,19,21,0.6)",
              }}
            />
            <div
              className="font-mono"
              style={{
                position: "absolute",
                left: 0,
                bottom: lead,
                whiteSpace: "nowrap",
                padding: "6px 10px 6px 9px",
                background: "rgba(17,19,21,0.84)",
                borderLeft: `2px solid ${TONE[tone]}`,
                color: C.chalk,
                fontSize: 10.5,
                lineHeight: "15px",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {L.lines.map((txt, li) => (
                <span
                  key={li}
                  ref={(el) => {
                    if (!refs.current.lines[i]) refs.current.lines[i] = [];
                    refs.current.lines[i][li] = el;
                  }}
                  style={{ display: "block", minHeight: 15, color: li === 0 ? HEAD[tone] : "#B9B5AC" }}
                >
                  {L.type ? "" : txt}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const _v = new THREE.Vector3();

function World({
  progress,
  quality,
  onStats,
  labels,
  debugCamera,
}: {
  progress: { current: number };
  quality: Quality;
  onStats?: (s: SceneStats) => void;
  labels: RefObject<LabelRefs>;
  debugCamera?: number[];
}) {
  const [engine] = useState<SiteEngine>(() => createSiteEngine(quality));
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const [fog] = useState(() => new THREE.Fog(C.night, 200, 900));
  const clock = useRef({ t: 16, acc: 0, frames: 0 });

  useEffect(() => engine.mount(scene, fog), [scene, fog, engine]);
  useEffect(() => engine.applyQuality(quality, gl, scene), [quality, engine, gl, scene]);

  useFrame((state, delta) => {
    const c = clock.current;
    const dt = Math.min(delta, 0.1);
    c.t += dt;
    const cam = state.camera as THREE.PerspectiveCamera;
    const w = state.size.width;
    const h = Math.max(1, state.size.height);
    engine.update(progress.current, c.t, dt, cam, w / h, fog, debugCamera);

    // Labels projizieren
    const R = labels.current;
    for (let i = 0; i < LABELS.length; i++) {
      const el = R.box[i];
      if (!el) continue;
      const s = engine.labelState[i];
      _v.copy(engine.labelPos[i]).project(cam);
      const behind = _v.z > 1;
      const o = behind ? 0 : s.o;
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o < 0.01 ? "hidden" : "visible";
      if (o < 0.01) continue;
      const x = (_v.x * 0.5 + 0.5) * w;
      const y = (-_v.y * 0.5 + 0.5) * h + (1 - o) * 8;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      if (LABELS[i].type && R.shown[i] !== s.chars) {
        R.shown[i] = s.chars;
        let left = s.chars;
        LABELS[i].lines.forEach((txt, li) => {
          const span = R.lines[i]?.[li];
          if (!span) return;
          const n = Math.max(0, Math.min(txt.length, left));
          span.textContent = txt.slice(0, n) + (left > 0 && left < txt.length ? "▍" : "");
          left -= txt.length;
        });
      }
    }

    if (onStats) {
      c.acc += delta;
      c.frames++;
      if (c.acc > 0.5) {
        onStats({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, fps: c.frames / c.acc, quality });
        c.acc = 0;
        c.frames = 0;
      }
    }
  });

  return <primitive object={engine.root} />;
}

export function SiteScene({ progress, quality = "high", paused = false, className, onStats, adaptive = true, debugCamera }: SiteSceneProps) {
  const [degraded, setDegraded] = useState(false);
  const q: Quality = degraded ? "low" : quality;
  const labels = useRef<LabelRefs>({ box: [], lines: [], shown: [] });
  return (
    <div className={className} style={{ position: "relative", width: "100%", height: "100%", background: C.night, overflow: "hidden" }}>
      <Canvas
        dpr={q === "high" ? [1, 1.75] : 1}
        frameloop={paused ? "never" : "always"}
        shadows={quality === "high"}
        flat
        camera={{ fov: 32, near: 0.5, far: 2600, position: [-58, 15, 96] }}
        gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
        style={{ position: "absolute", inset: 0 }}
      >
        {adaptive && <PerformanceMonitor onDecline={() => setDegraded(true)} flipflops={2} />}
        <World progress={progress} quality={q} onStats={onStats} labels={labels} debugCamera={debugCamera} />
      </Canvas>
      <LabelOverlay refs={labels} />
    </div>
  );
}

export default SiteScene;
