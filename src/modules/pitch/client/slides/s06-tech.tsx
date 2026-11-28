"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";

const NODES: { t: string[]; s: string }[] = [
  { t: ["TED", "Search API"], s: "Offizieller Import" },
  { t: ["Normalisierung &", "Duplikatschutz"], s: "PostgreSQL · Drizzle" },
  { t: ["Unternehmens-", "profil"], s: "Gemini" },
  { t: ["Regelfilter"], s: "Leistungen × Ausschreibung" },
  { t: ["KI-Bewertung"], s: "Score · Begründung · Risiken" },
  { t: ["Karte &", "Akquise"], s: "MapLibre · Kanban" },
];

const STACK = ["Next.js", "tRPC", "PostgreSQL / Drizzle", "Gemini Structured Outputs", "MapLibre / OpenStreetMap", "Three.js"];

const X0 = 150;
const X1 = 1770;
const LINE_Y = 470;
const nx = (i: number) => X0 + ((X1 - X0) / (NODES.length - 1)) * i;

/** 06 – Datenfluss der echten Architektur, danach der Stack. */
export function TechSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    const q = gsap.utils.selector(ref);
    tl.from(".p6-head > span > span", { yPercent: 108, duration: 1.1, ease: EASE.expo }, 0.1)
      .from(".p6-line", { scaleX: 0, transformOrigin: "0 50%", duration: 2.2, ease: "power2.inOut" }, 0.4);
    q(".p6-node").forEach((el, i) => {
      const at = 0.4 + (2.2 * i) / (NODES.length - 1);
      tl.from(el.querySelector(".p6-dot"), { scale: 0, duration: 0.5, ease: "back.out(2.4)" }, at)
        .from(el.querySelectorAll(".p6-t, .p6-s"), { autoAlpha: 0, y: 16, duration: 0.7, ease: EASE.out, stagger: 0.08 }, at + 0.05);
    });
    // Datenpuls, der den Fluss entlang wandert (läuft nach dem Aufbau weiter)
    tl.fromTo(".p6-pulse", { x: X0, autoAlpha: 0 }, { x: X1, autoAlpha: 1, duration: 2.2, ease: "power2.inOut" }, 0.4);
    tl.to(".p6-pulse", { autoAlpha: 0, duration: 0.3 }, 2.6);
    tl.addLabel("s0", 2.9);

    tl.to(".p6-flow", { y: -60, duration: 0.9, ease: EASE.inOut }, "s0")
      .from(q(".p6-stack > span"), { autoAlpha: 0, y: 20, duration: 0.7, ease: EASE.out, stagger: 0.07 }, "s0+=0.3")
      .from(".p6-stack-label", { autoAlpha: 0, duration: 0.6 }, "s0+=0.2")
      .addLabel("s1");
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <h2 className="p-h1 p6-head" style={{ position: "absolute", left: 120, top: 110, margin: 0 }}>
        <span className="p-mask">
          <span>Von TED bis zur Akquise.</span>
        </span>
      </h2>
      <div className="p6-flow" style={{ position: "absolute", inset: 0 }}>
        <div className="p6-line" style={{ position: "absolute", left: X0, top: LINE_Y - 1, width: X1 - X0, height: 2, background: "rgba(236,235,231,0.22)" }} />
        <div className="p6-pulse" style={{ position: "absolute", left: -9, top: LINE_Y - 9, width: 18, height: 18, borderRadius: 18, background: "var(--p-accent)" }} />
        {NODES.map((n, i) => (
          <div key={i} className="p6-node" style={{ position: "absolute", left: nx(i), top: LINE_Y }}>
            <span
              className="p6-dot"
              style={{ position: "absolute", left: -12, top: -12, width: 24, height: 24, borderRadius: 24, background: i === 4 ? "var(--p-accent)" : "var(--p-bg)", border: `2px solid ${i === 4 ? "var(--p-accent)" : "rgba(236,235,231,0.7)"}` }}
            />
            <div style={{ position: "absolute", left: -140, width: 280, top: 52, textAlign: "center" }}>
              <div className="p6-t" style={{ fontSize: 32, fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.015em", color: i === 4 ? "var(--p-accent)" : undefined }}>
                {n.t.map((l) => (
                  <div key={l}>{l}</div>
                ))}
              </div>
              <div className="p6-s p-dim" style={{ fontSize: 21, marginTop: 14, lineHeight: 1.3 }}>
                {n.s}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="p6-stack-label p-meta p-dim" style={{ position: "absolute", left: 120, top: 800 }}>
        Stack
      </div>
      <div className="p6-stack" style={{ position: "absolute", left: 120, right: 120, top: 846, display: "flex", flexWrap: "wrap", gap: "18px 48px", fontSize: 32, fontWeight: 500, letterSpacing: "-0.015em" }}>
        {STACK.map((s) => (
          <span key={s}>{s}</span>
        ))}
      </div>
    </div>
  );
}
