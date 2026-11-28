"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import dynamic from "next/dynamic";
import { cn } from "@/shared/lib/utils";
import { EXAMPLE_TENDERS } from "./content";

export type SceneProps = {
  progress: { current: number };
  quality?: "high" | "low";
  paused?: boolean;
  className?: string;
  frameShift?: number;
};

/* ════════════════════════════════════════════════════════════════════════
 * ORCHESTRATOR-SWAP – genau diese eine Zeile ersetzen, sobald WP5a gemergt ist:
 *   const SceneImpl: ComponentType<SceneProps> = dynamic(() => import("@/modules/landing/client/scene").then((m) => m.SiteScene), { ssr: false });
 * (plus `import dynamic from "next/dynamic"`; PlanStage kann danach entfallen)
 * ════════════════════════════════════════════════════════════════════════ */
const SceneImpl: ComponentType<SceneProps> = dynamic(
  () => import("@/modules/landing/client/scene").then((m) => m.SiteScene),
  { ssr: false, loading: () => null },
);

function detectQuality(): "high" | "low" {
  if (typeof window === "undefined") return "low";
  const cores = navigator.hardwareConcurrency ?? 4;
  return window.innerWidth < 1100 || cores <= 4 ? "low" : "high";
}

/** Bühne hinter der Story: pausiert außerhalb des Viewports, wählt Qualität nach Gerät. */
export function Stage({ progress, className }: { progress: { current: number }; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [quality] = useState(detectQuality);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(!!e?.isIntersecting), { threshold: 0 });
    io.observe(el);
    const onVis = () => setVisible(document.visibilityState === "visible" && el.getBoundingClientRect().bottom > 0);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <div ref={ref} className={cn("absolute inset-0", className)}>
      <SceneImpl progress={progress} quality={quality} paused={!visible} frameShift={0.16} className="absolute inset-0" />
    </div>
  );
}

/* ───────────────────────── Platzhalter: SVG-Planbühne ───────────────────────── */

const W = 1600;
const H = 900;
const P = { x: 940, y: 480 }; // Fokuspunkt rechts – linke Spalte bleibt frei für Text

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const CONTOURS = [
  "M-40 180 C 240 120, 420 260, 700 210 S 1180 90, 1660 160",
  "M-40 260 C 260 210, 460 330, 720 300 S 1200 180, 1660 250",
  "M-40 720 C 300 650, 520 780, 820 720 S 1320 600, 1660 690",
  "M-40 800 C 280 760, 560 860, 860 800 S 1300 700, 1660 780",
  "M1240 120 C 1380 160, 1460 300, 1400 400 S 1240 500, 1280 620",
  "M200 420 C 260 360, 380 380, 400 460 S 300 560, 220 520 Z",
];
const RIVER = "M-40 560 C 200 520, 360 600, 560 560 S 900 430, 1090 520 S 1400 640, 1660 600";
const ROAD = "M620 -20 C 700 200, 860 330, 1090 470 S 1420 640, 1560 920";
const RAIL = "M-40 360 C 300 380, 640 330, 960 400 S 1400 470, 1660 430";

// Firmen-Messpunkte (Kapitel 3): Winkel, Abstand, Score (null = unpassend)
const COMPANIES = [
  { a: -150, d: 330, s: 87, l: "Tiefbau · Bayern" },
  { a: -95, d: 250, s: 74, l: "Brückenbau · Bayern" },
  { a: -30, d: 300, s: null, l: "Holzbau · Hessen" },
  { a: 20, d: 360, s: 68, l: "Ingenieurbau · BW" },
  { a: 80, d: 230, s: null, l: "Gleisbau · Sachsen" },
  { a: 135, d: 300, s: 81, l: "Straßenbau · Bayern" },
  { a: 185, d: 260, s: null, l: "Hochbau · NRW" },
];

// isometrische Projektion um P (Baustelle)
const K = 11;
const iso = (x: number, y: number, z: number) => ({
  x: P.x + (x - y) * 0.866 * K,
  y: P.y + (x + y) * 0.5 * K - z * K,
});
const poly = (pts: { x: number; y: number }[]) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
const box = (x: number, y: number, w: number, d: number, z0: number, z1: number) => {
  const top = [iso(x, y, z1), iso(x + w, y, z1), iso(x + w, y + d, z1), iso(x, y + d, z1)];
  const front = [iso(x, y + d, z0), iso(x + w, y + d, z0), iso(x + w, y + d, z1), iso(x, y + d, z1)];
  const side = [iso(x + w, y, z0), iso(x + w, y + d, z0), iso(x + w, y + d, z1), iso(x + w, y, z1)];
  return { top: poly(top), front: poly(front), side: poly(side) };
};
const FLOORS = 6;
const BUILDING_A = Array.from({ length: FLOORS }, (_, i) => box(-3, -2, 5, 4, i * 0.9, (i + 1) * 0.9));
const BUILDING_B = Array.from({ length: 4 }, (_, i) => box(3.5, 1, 3, 3, i * 0.9, (i + 1) * 0.9));
const PLOT = poly([iso(-6, -5, 0), iso(9, -5, 0), iso(9, 7, 0), iso(-6, 7, 0)]);
const CRANE_BASE = iso(0, 4, 0);
const CRANE_TOP = iso(0, 4, 9);

export function PlanStage({ progress, paused, className }: SceneProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const tender = EXAMPLE_TENDERS[0]!;
  const labelText = tender.title;

  useEffect(() => {
    if (paused) return;
    const svg = svgRef.current;
    if (!svg) return;
    const R: Record<string, SVGElement> = {};
    svg.querySelectorAll<SVGElement>("[data-k]").forEach((el) => (R[el.dataset.k!] = el));
    // Linienstärken gegen den Kamera-Zoom kompensieren (Planlinien bleiben fein)
    const strokes = Array.from(svg.querySelectorAll<SVGElement>("[data-sw]")).map((el) => [el, Number(el.dataset.sw)] as const);
    let lastS = -1;
    let raf = 0;
    let t0 = -1;
    const draw = (now: number) => {
      if (t0 < 0) t0 = now;
      const time = (now - t0) / 1000;
      // Intro: Kapitel 1 zeichnet sich beim Laden selbst bis zum Messpunkt (unabhängig vom Scroll)
      const p = Math.max(progress.current, 0.235 * ease(clamp(time / 3)));
      const dash = (k: string, v: number) => R[k]?.setAttribute("stroke-dashoffset", String(1 - v));
      const op = (k: string, v: number) => R[k]?.setAttribute("opacity", v.toFixed(3));

      // Kapitel 1 – Linien werden gezogen
      CONTOURS.forEach((_, i) => dash(`c${i}`, ease(seg(p, 0.0 + i * 0.012, 0.13 + i * 0.012))));
      dash("river", ease(seg(p, 0.02, 0.17)));
      dash("road", ease(seg(p, 0.05, 0.2)));
      dash("rail", ease(seg(p, 0.04, 0.19)));
      op("point", seg(p, 0.1, 0.15) * (1 - 0.7 * seg(p, 0.34, 0.42) * (1 - seg(p, 0.56, 0.62))));
      const typed = Math.round(seg(p, 0.12, 0.23) * labelText.length);
      const lbl = R.label;
      if (lbl && lbl.textContent?.length !== typed) lbl.textContent = labelText.slice(0, typed);
      op("labelbox", seg(p, 0.12, 0.14) * (1 - seg(p, 0.3, 0.34)));

      // Kamera: Zoom auf den Messpunkt (Kap. 2), dann Rückzug (Kap. 3)
      const zin = ease(seg(p, 0.25, 0.4));
      const zout = ease(seg(p, 0.55, 0.68));
      const s = lerp(lerp(1, 3.1, zin), 0.82, zout);
      const drift = lerp(0, -0.06, seg(p, 0.8, 1));
      if (Math.abs(s - lastS) > 0.002) {
        lastS = s;
        for (const [el, w] of strokes) el.setAttribute("stroke-width", (w / Math.max(1, s * 0.75)).toFixed(3));
      }
      R.cam?.setAttribute(
        "transform",
        `translate(${P.x} ${P.y}) scale(${(s * (1 + drift)).toFixed(4)}) translate(${-P.x} ${-P.y})`,
      );

      // Kapitel 2 – Baustelle materialisiert
      dash("plot", ease(seg(p, 0.3, 0.37)));
      const floorsA = seg(p, 0.36, 0.52) * FLOORS;
      for (let i = 0; i < FLOORS; i++) op(`a${i}`, clamp(floorsA - i));
      const floorsB = seg(p, 0.4, 0.53) * 4;
      for (let i = 0; i < 4; i++) op(`b${i}`, clamp(floorsB - i));
      op("crane", seg(p, 0.38, 0.43));
      const jib = R.jib;
      if (jib) jib.setAttribute("transform", `rotate(${(Math.sin(time * 0.35) * 35).toFixed(2)} ${CRANE_TOP.x} ${CRANE_TOP.y})`);

      // Kapitel 3 – Firmen und Verbindungen
      COMPANIES.forEach((c, i) => {
        op(`co${i}`, seg(p, 0.58 + i * 0.008, 0.62 + i * 0.008));
        if (c.s !== null) dash(`ln${i}`, ease(seg(p, 0.62 + i * 0.01, 0.72 + i * 0.01)));
        else op(`ln${i}`, seg(p, 0.66 + i * 0.01, 0.72 + i * 0.01));
      });
      op("site", 1 - 0.55 * seg(p, 0.58, 0.66));

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [paused, progress, labelText]);

  const line = { fill: "none", pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 } as const;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className={cn("bg-night h-full w-full", className)}
      aria-hidden
    >
      <defs>
        <pattern id="pg" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M32 0H0V32" fill="none" stroke="rgb(242 239 230 / 0.05)" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#pg)" />

      <g data-k="cam">
        {CONTOURS.map((d, i) => (
          <path key={i} data-k={`c${i}`} d={d} {...line} stroke="rgb(242 239 230 / 0.16)" strokeWidth="1" data-sw="1" />
        ))}
        <path data-k="river" d={RIVER} {...line} stroke="rgb(154 162 169 / 0.5)" strokeWidth="6" data-sw="6" strokeLinecap="round" />
        <path data-k="road" d={ROAD} {...line} stroke="rgb(242 239 230 / 0.55)" strokeWidth="2.5" data-sw="2.5" />
        <path data-k="rail" d={RAIL} {...line} stroke="rgb(242 239 230 / 0.4)" strokeWidth="1.2" data-sw="1.2" />

        {/* Kapitel 3: Verbindungen (unter den Punkten) */}
        {COMPANIES.map((c, i) => {
          const a = (c.a * Math.PI) / 180;
          const x = P.x + Math.cos(a) * c.d;
          const y = P.y + Math.sin(a) * c.d;
          const match = c.s !== null;
          return (
            <path
              key={i}
              data-k={`ln${i}`}
              d={`M${P.x} ${P.y} L${x.toFixed(1)} ${y.toFixed(1)}`}
              {...(match ? line : { fill: "none", strokeDasharray: "4 6", opacity: 0 })}
              stroke={match ? "var(--mark)" : "rgb(154 162 169 / 0.45)"}
              strokeWidth={match ? 0.6 + ((c.s ?? 0) - 60) / 10 : 1}
              data-sw={match ? 0.6 + ((c.s ?? 0) - 60) / 10 : 1}
            />
          );
        })}

        {/* Kapitel 2: Baustelle */}
        <g data-k="site">
          <polygon data-k="plot" points={PLOT} {...line} stroke="rgb(242 239 230 / 0.6)" strokeWidth="0.8" />
          {BUILDING_A.map((b, i) => (
            <g key={`a${i}`} data-k={`a${i}`} opacity="0" stroke="#f2efe6" strokeWidth="0.6">
              <polygon points={b.front} fill="#1c1f22" />
              <polygon points={b.side} fill="#26292d" />
              <polygon points={b.top} fill="#2e3236" />
            </g>
          ))}
          {BUILDING_B.map((b, i) => (
            <g key={`b${i}`} data-k={`b${i}`} opacity="0" stroke="#f2efe6" strokeWidth="0.6">
              <polygon points={b.front} fill="#1c1f22" />
              <polygon points={b.side} fill="#26292d" />
              <polygon points={b.top} fill="#2e3236" />
            </g>
          ))}
          <g data-k="crane" opacity="0" stroke="#f2efe6" strokeWidth="0.8">
            <line x1={CRANE_BASE.x} y1={CRANE_BASE.y} x2={CRANE_TOP.x} y2={CRANE_TOP.y} />
            <g data-k="jib">
              <line x1={CRANE_TOP.x - 30} y1={CRANE_TOP.y} x2={CRANE_TOP.x + 80} y2={CRANE_TOP.y} />
              <line x1={CRANE_TOP.x + 60} y1={CRANE_TOP.y} x2={CRANE_TOP.x + 60} y2={CRANE_TOP.y + 26} />
              <rect x={CRANE_TOP.x + 57} y={CRANE_TOP.y + 26} width="6" height="5" fill="var(--mark)" stroke="none" />
            </g>
          </g>
        </g>

        {/* Kapitel 3: Firmen */}
        {COMPANIES.map((c, i) => {
          const a = (c.a * Math.PI) / 180;
          const x = P.x + Math.cos(a) * c.d;
          const y = P.y + Math.sin(a) * c.d;
          const match = c.s !== null;
          return (
            <g key={i} data-k={`co${i}`} opacity="0">
              <circle cx={x} cy={y} r="7" fill="#111315" stroke={match ? "#f2efe6" : "#6b747c"} strokeWidth="1.4" />
              <circle cx={x} cy={y} r="2" fill={match ? "#f2efe6" : "#6b747c"} />
              <text x={x + 12} y={y + 4} fontSize="12" className="font-mono" fill={match ? "#c9c5bb" : "#6b747c"}>
                {c.l}
              </text>
            </g>
          );
        })}

        {/* Messpunkt der Ausschreibung */}
        <g data-k="point" opacity="0" color="var(--mark)">
          <circle cx={P.x} cy={P.y} r="22" fill="none" stroke="currentColor" strokeWidth="1" className="motion-safe:animate-ping" style={{ transformOrigin: `${P.x}px ${P.y}px`, animationDuration: "2.6s" }} />
          <circle cx={P.x} cy={P.y} r="11" fill="#111315" stroke="currentColor" strokeWidth="2" />
          <path d={`M${P.x} ${P.y - 20}V${P.y + 20}M${P.x - 20} ${P.y}H${P.x + 20}`} stroke="currentColor" strokeWidth="2" />
          <circle cx={P.x} cy={P.y} r="3" fill="currentColor" />
        </g>
      </g>

      {/* Mono-Label tippt sich ein (nicht skaliert) */}
      <g data-k="labelbox" opacity="0">
        <line x1={P.x + 16} y1={P.y - 16} x2={P.x + 60} y2={P.y - 70} stroke="var(--mark)" strokeWidth="1" />
        <text x={P.x + 66} y={P.y - 96} fontSize="11" className="font-mono" fill="var(--mark)" letterSpacing="0.08em">
          TED {tender.ref}
        </text>
        <text data-k="label" x={P.x + 66} y={P.y - 74} fontSize="16" className="font-mono" fill="#f2efe6" />
        <text x={P.x + 66} y={P.y - 54} fontSize="11" className="font-mono" fill="#9aa2a9" letterSpacing="0.08em">
          BEISPIEL · CPV {tender.cpv} · FRIST {tender.deadline}
        </text>
      </g>
    </svg>
  );
}
