"use client";

import type { CSSProperties, ReactNode } from "react";
import { useRef } from "react";
import { gsap } from "gsap";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Kicker, Lines } from "./common";

/**
 * 06 – Stack als Architektur (nur, was wirklich verwendet wird: package.json, docker-compose.yml, Caddy auf dem VPS).
 */
type Box = { id: string; x: number; y: number; w: number; h: number };
const B: Record<string, Box> = {
  browser: { id: "browser", x: 120, y: 330, w: 450, h: 580 },
  caddy: { id: "caddy", x: 630, y: 330, w: 150, h: 580 },
  compose: { id: "compose", x: 840, y: 290, w: 600, h: 650 },
  app: { id: "app", x: 880, y: 360, w: 520, h: 320 },
  db: { id: "db", x: 880, y: 710, w: 250, h: 190 },
  mig: { id: "mig", x: 1150, y: 710, w: 250, h: 190 },
  ted: { id: "ted", x: 1520, y: 360, w: 280, h: 230 },
  gem: { id: "gem", x: 1520, y: 670, w: 280, h: 230 },
};

const EDGES: { d: string; n: number; label?: { x: number; y: number; t: string } }[] = [
  { d: "M570,620 L630,620", n: 1 },
  { d: "M780,520 L880,520", n: 2, label: { x: 830, y: 492, t: "tRPC" } },
  { d: "M1400,475 L1520,475", n: 2, label: { x: 1460, y: 447, t: "HTTPS" } },
  { d: "M1400,600 C1460,600 1460,785 1520,785", n: 2 },
  { d: "M1005,680 L1005,710", n: 0 },
];
const PK = EDGES.flatMap((e, ei) => Array.from({ length: e.n }, (_, k) => ({ ei, phase: k / Math.max(1, e.n) })));

function Frame({ b, dashed, children, className = "", style }: { b: Box; dashed?: boolean; children?: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      className={`p6-box ${className}`}
      style={{
        position: "absolute",
        left: b.x,
        top: b.y,
        width: b.w,
        height: b.h,
        borderRadius: 18,
        border: `${dashed ? "1.5px dashed" : "1px solid"} ${dashed ? "rgba(238,237,233,0.2)" : "var(--p-line-2)"}`,
        background: dashed ? "transparent" : "rgba(28,29,32,0.6)",
        padding: "26px 28px",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function Item({ t, r, accent }: { t: string; r: string; accent?: boolean }) {
  return (
    <div className="p6-item">
      <div style={{ fontSize: 31, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.15, color: accent ? "var(--p-accent)" : undefined }}>{t}</div>
      <div className="p-dim" style={{ fontSize: 21, marginTop: 6, lineHeight: 1.3 }}>
        {r}
      </div>
    </div>
  );
}

export function StackSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const pktRefs = useRef<(SVGCircleElement | null)[]>([]);

  useStepTimeline(ref, active, step, (tl, { reduced }) => {
    const flow = { t: 0, on: 0 };
    const lens = EDGES.map((_, i) => pathRefs.current[i]?.getTotalLength() ?? 1);
    const render = () => {
      PK.forEach((p, i) => {
        const el = pktRefs.current[i];
        const path = pathRefs.current[p.ei];
        if (!el || !path) return;
        // hin und zurück: Anfrage und Antwort
        const raw = (p.phase + flow.t) % 1;
        const u = raw < 0.5 ? raw * 2 : 2 - raw * 2;
        const pt = path.getPointAtLength(u * lens[p.ei]);
        el.setAttribute("cx", pt.x.toFixed(1));
        el.setAttribute("cy", pt.y.toFixed(1));
        el.setAttribute("opacity", flow.on.toFixed(3));
      });
    };
    if (reduced) {
      flow.t = 0.2;
      flow.on = 1;
    } else gsap.to(flow, { t: 30, duration: 90, repeat: -1, ease: "none", onUpdate: render });
    tl.eventCallback("onUpdate", render);

    tl.from(".p6-k", { autoAlpha: 0, duration: 0.6 }, 0)
      .from(".p6-h > span > span", { yPercent: 130, duration: 1.0, ease: EASE.expo }, 0.1)
      .from(".p6-box", { autoAlpha: 0, y: 18, duration: 0.7, ease: EASE.out, stagger: 0.1 }, 0.35)
      .from(".p6-item", { autoAlpha: 0, y: 10, duration: 0.5, ease: EASE.out, stagger: 0.06 }, 0.7)
      .from(".p6-edge", { strokeDashoffset: (_i: number, el: SVGPathElement) => el.getTotalLength(), duration: 0.6, ease: "power2.inOut", stagger: 0.1 }, 1.2)
      .from(".p6-el", { autoAlpha: 0, duration: 0.5 }, 1.5)
      .to(flow, { on: 1, duration: 0.6 }, 1.6)
      .addLabel("s0", 2.3);
    render();
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <Kicker n={6} className="p6-k">
        Technik
      </Kicker>
      <h2 className="p-h2 p6-h" style={{ position: "absolute", left: 120, top: 150 }}>
        <Lines lines={["Ein System. Klare Rollen."]} />
      </h2>

      <Frame b={B.browser}>
        <div className="p6-item p-faint p-meta" style={{ fontSize: 20 }}>
          Browser
        </div>
        <div style={{ display: "grid", gap: 40, marginTop: 34 }}>
          <Item t="Next.js · React" r="Oberfläche, Onboarding, Akquise" />
          <Item t="Three.js · R3F" r="3D-Übersicht der Leistungsbereiche" />
          <Item t="MapLibre" r="Karte der Ausschreibungen" />
        </div>
      </Frame>
      <Frame b={B.caddy} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 0, textAlign: "center" }}>
        <div className="p6-item">
          <div style={{ fontSize: 29, fontWeight: 600 }}>Caddy</div>
          <div className="p-dim" style={{ fontSize: 20, marginTop: 6 }}>
            HTTPS
          </div>
        </div>
      </Frame>
      <Frame b={B.compose} dashed>
        <div className="p6-item p-faint p-meta" style={{ fontSize: 20, marginTop: -14 }}>
          Docker Compose
        </div>
      </Frame>
      <Frame b={B.app}>
        <Item t="Next.js-Server" r="tRPC-Router, modularer Monolith" />
        <div className="p6-item" style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 30 }}>
          {["Unternehmen", "Ausschreibungen", "Matching", "Akquise"].map((m) => (
            <span key={m} style={{ fontSize: 20, padding: "8px 14px", borderRadius: 8, border: "1px solid var(--p-line)", color: "var(--p-dim)" }}>
              {m}
            </span>
          ))}
        </div>
      </Frame>
      <Frame b={B.db}>
        <Item t="PostgreSQL" r="Drizzle ORM" />
      </Frame>
      <Frame b={B.mig}>
        <Item t="Migration" r="drizzle-kit, beim Start" />
      </Frame>
      <Frame b={B.ted}>
        <div className="p6-item p-faint p-meta" style={{ fontSize: 20 }}>
          Extern
        </div>
        <div style={{ marginTop: 20 }}>
          <Item t="TED Search API" r="Ausschreibungen" />
        </div>
      </Frame>
      <Frame b={B.gem}>
        <div className="p6-item p-faint p-meta" style={{ fontSize: 20 }}>
          Extern
        </div>
        <div style={{ marginTop: 20 }}>
          <Item t="Gemini API" r="Profil und Bewertung" accent />
        </div>
      </Frame>

      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }} aria-hidden>
        {EDGES.map((e, i) => (
          <path
            key={i}
            ref={(el) => {
              pathRefs.current[i] = el;
            }}
            className="p6-edge"
            d={e.d}
            fill="none"
            stroke="rgba(91,141,239,0.6)"
            strokeWidth={2}
            strokeDasharray={2000}
            strokeDashoffset={0}
          />
        ))}
        {PK.map((p, i) => (
          <circle
            key={i}
            ref={(el) => {
              pktRefs.current[i] = el;
            }}
            r={6}
            fill="#5b8def"
            opacity={0}
          />
        ))}
      </svg>
      {EDGES.filter((e) => e.label).map((e) => (
        <div key={e.label!.t} className="p6-el p-mono p-accent" style={{ position: "absolute", left: e.label!.x, top: e.label!.y, transform: "translate(-50%, -100%)", fontSize: 19 }}>
          {e.label!.t}
        </div>
      ))}
    </div>
  );
}
