"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { SceneStats } from "@/modules/landing/client/scene";
import { ScenePoster } from "@/modules/landing/client/scene/ScenePoster";

const SiteScene = dynamic(() => import("@/modules/landing/client/scene"), { ssr: false });

const CHAPTERS: [number, string][] = [
  [0, "01 Linie"],
  [0.25, "02 Baustelle"],
  [0.55, "03 Verbinden"],
  [0.8, "04 Plan"],
];

function Lab() {
  const params = useSearchParams();
  const initialP = Math.min(1, Math.max(0, Number(params.get("p") ?? 0.4) || 0));
  const initialAuto = params.get("auto") === "1";
  const forcedQ = params.get("q");
  const hideUi = params.get("ui") === "0";
  const poster = params.get("poster") === "1";
  const camParam = params.get("cam");
  const [debugCamera] = useState(() => (camParam ? camParam.split(",").map(Number) : undefined));
  const progress = useRef(initialP);
  const [value, setValue] = useState(initialP);
  const [auto, setAuto] = useState(initialAuto);
  const [quality, setQuality] = useState<"high" | "low">(forcedQ === "low" ? "low" : "high");
  const [stats, setStats] = useState<SceneStats | null>(null);

  useEffect(() => {
    if (!auto) return;
    let raf = 0;
    let last = performance.now();
    let lastUi = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      progress.current = (progress.current + dt / 40) % 1;
      if (now - lastUi > 120) {
        lastUi = now;
        setValue(progress.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [auto]);

  return (
    <main className="fixed inset-0 bg-[#111315] text-[#F2EFE6]">
      {poster ? (
        <ScenePoster className="absolute inset-0" />
      ) : (
        <SiteScene progress={progress} quality={quality} adaptive={!forcedQ} onStats={setStats} debugCamera={debugCamera} className="absolute inset-0" />
      )}
      {!hideUi && (
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-4 border-t border-[#3A3F44] bg-[#111315]/85 px-4 py-3 font-mono text-[11px] tracking-[0.08em] uppercase">
          <span className="text-[#E0137A]">Lab · Szene</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.001}
            value={value}
            onChange={(e) => {
              const v = Number(e.target.value);
              progress.current = v;
              setValue(v);
            }}
            className="w-64 accent-[#E0137A] md:w-96"
            aria-label="Fortschritt"
          />
          <span className="w-12 tabular-nums">{value.toFixed(3)}</span>
          <span className="hidden gap-2 md:flex">
            {CHAPTERS.map(([p, l]) => (
              <button
                key={l}
                className="border border-[#3A3F44] px-2 py-1 hover:border-[#6B747C]"
                onClick={() => {
                  progress.current = p + 0.08;
                  setValue(p + 0.08);
                }}
              >
                {l}
              </button>
            ))}
          </span>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Auto
          </label>
          <button className="border border-[#3A3F44] px-2 py-1" onClick={() => setQuality((q) => (q === "high" ? "low" : "high"))}>
            Qualität: {quality}
          </button>
          {stats && (
            <span className="text-[#9aa2a9] tabular-nums">
              {stats.calls} calls · {(stats.triangles / 1000).toFixed(0)}k tris · {stats.fps.toFixed(0)} fps · {stats.quality}
            </span>
          )}
        </div>
      )}
    </main>
  );
}

export default function LabScenePage() {
  return (
    <Suspense fallback={null}>
      <Lab />
    </Suspense>
  );
}
