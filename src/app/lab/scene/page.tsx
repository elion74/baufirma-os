"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { SceneStats } from "@/modules/landing/client/scene";
import type { DioramaStats } from "@/modules/landing/client/scene/diorama/Diorama";
import { DioramaPoster } from "@/modules/landing/client/scene/diorama/DioramaPoster";
import { ZONE_LABEL, type ZoneHighlight, type ZoneId } from "@/modules/landing/client/scene/diorama";
import { ScenePoster } from "@/modules/landing/client/scene/ScenePoster";

const SiteScene = dynamic(() => import("@/modules/landing/client/scene"), { ssr: false });
const Diorama = dynamic(() => import("@/modules/landing/client/scene").then((m) => m.Diorama), { ssr: false });
const ZONE_IDS: ZoneId[] = ["hochbau", "strassenbau", "brueckenbau", "gleisbau", "tiefbau"];

/** hl=strassenbau:4:top,tiefbau:2 */
function parseHl(v: string | null): Partial<Record<ZoneId, ZoneHighlight>> {
  const out: Partial<Record<ZoneId, ZoneHighlight>> = {};
  if (!v) return out;
  for (const part of v.split(",")) {
    const [id, n, top] = part.split(":");
    if (ZONE_IDS.includes(id as ZoneId)) out[id as ZoneId] = { count: Number(n) || 1, top: top === "top" };
  }
  return out;
}

function DioramaLab() {
  const params = useSearchParams();
  const hideUi = params.get("ui") === "0";
  const poster = params.get("poster") === "1";
  const forcedQ = params.get("q");
  const [hl, setHl] = useState(() => parseHl(params.get("hl")));
  const [sel, setSel] = useState<ZoneId | null>(() => (ZONE_IDS.includes(params.get("sel") as ZoneId) ? (params.get("sel") as ZoneId) : null));
  const [quality, setQuality] = useState<"high" | "low">(forcedQ === "low" ? "low" : "high");
  const [paused, setPaused] = useState(false);
  const [stats, setStats] = useState<DioramaStats | null>(null);
  const offset = Number(params.get("t") ?? 40) || 0;
  const cycle = (id: ZoneId) =>
    setHl((h) => {
      const c = h[id];
      const next = { ...h };
      if (!c) next[id] = { count: 3, top: false };
      else if (!c.top) next[id] = { count: c.count + 2, top: true };
      else delete next[id];
      return next;
    });
  return (
    <main className="fixed inset-0 bg-[#F1F1EF] text-[#1c1d1f]">
      {poster ? (
        <DioramaPoster className="absolute inset-0" highlights={hl} />
      ) : (
        <Diorama
          className="absolute inset-0"
          highlights={hl}
          selectedZone={sel}
          onZoneSelect={setSel}
          quality={quality}
          paused={paused}
          adaptive={!forcedQ}
          timeOffset={offset}
          onStats={setStats}
        />
      )}
      {!hideUi && (
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-2 border-t border-black/10 bg-white/90 px-4 py-2.5 text-[12px]">
          <span className="font-medium">Lab · Diorama</span>
          {ZONE_IDS.map((id) => {
            const c = hl[id];
            return (
              <span key={id} className="flex items-center gap-1">
                <button className={`rounded-md border px-2 py-1 ${sel === id ? "border-[#1f5fbf] text-[#1f5fbf]" : "border-black/15"}`} onClick={() => setSel(sel === id ? null : id)}>
                  {ZONE_LABEL[id]}
                </button>
                <button className="rounded-md border border-black/15 px-1.5 py-1 tabular-nums" onClick={() => cycle(id)} title="Highlight: aus → 3 → Top → aus">
                  {c ? `${c.count}${c.top ? "★" : ""}` : "–"}
                </button>
              </span>
            );
          })}
          <button className="rounded-md border border-black/15 px-2 py-1" onClick={() => setSel(null)}>Übersicht</button>
          <button className="rounded-md border border-black/15 px-2 py-1" onClick={() => setQuality((q) => (q === "high" ? "low" : "high"))}>Qualität: {quality}</button>
          <button className="rounded-md border border-black/15 px-2 py-1" onClick={() => setPaused((p) => !p)}>{paused ? "Weiter" : "Pause"}</button>
          {stats && (
            <span className="text-black/50 tabular-nums">
              {stats.calls} calls · {(stats.triangles / 1000).toFixed(0)}k tris · {stats.fps.toFixed(0)} fps · {stats.quality}
            </span>
          )}
        </div>
      )}
    </main>
  );
}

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

function LabSwitch() {
  const params = useSearchParams();
  return params.get("mode") === "diorama" ? <DioramaLab /> : <Lab />;
}

export default function LabScenePage() {
  return (
    <Suspense fallback={null}>
      <LabSwitch />
    </Suspense>
  );
}
