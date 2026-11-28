"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { LIST } from "../cards";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Pile } from "./pile";

/** 03 – Der Stapel wird gefiltert: Unpassendes fällt weg, wenige Treffer ordnen sich zur Rangliste. */
export function SolutionSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    const q = gsap.utils.selector(ref);
    const rest = q(".pc-rest");
    const match = q(".pc-match").sort((a, b) => Number((a as HTMLElement).dataset.rank) - Number((b as HTMLElement).dataset.rank));

    // Schritt 1: aussortieren
    tl.to(".p3-pile", { opacity: 1, duration: 0.7, ease: EASE.inOut }, 0.1)
      .to(rest, { autoAlpha: 0, y: "+=70", duration: 0.9, ease: "power2.in", stagger: { each: 0.014, from: "random" } }, 0.45)
      .to(match, { rotation: 0, scale: 1.06, borderColor: "rgba(91,141,239,0.9)", backgroundColor: "#2a2c31", duration: 1.0, ease: EASE.out, stagger: 0.06 }, 0.9)
      .from(".p3-h0 > span > span", { yPercent: 108, duration: 1.1, ease: EASE.expo, stagger: 0.1 }, 0.6)
      .addLabel("s0");

    // Schritt 2: Rangliste
    tl.to(".p3-h0", { autoAlpha: 0, y: -16, duration: 0.5, ease: EASE.inOut }, "s0");
    match.forEach((el, i) => {
      tl.to(
        el,
        { x: LIST.x, y: LIST.y + i * (LIST.h + LIST.gap), scale: 1, width: LIST.w, height: LIST.h, borderColor: i === 0 ? "rgba(91,141,239,0.9)" : "rgba(236,235,231,0.1)", duration: 1.15, ease: EASE.expo },
        `s0+=${0.15 + i * 0.07}`,
      );
    });
    tl.to(q(".pc-score"), { opacity: 1, duration: 0.5, stagger: 0.07 }, "s0+=0.75")
      .from(q(".pc-bar"), { scaleX: 0, duration: 0.9, ease: EASE.out, stagger: 0.07 }, "s0+=0.8");
    q(".pc-num").forEach((el, i) => {
      const v = Number((el as HTMLElement).dataset.v);
      const o = { n: 0 };
      tl.to(o, { n: v, duration: 0.8, ease: "power2.out", onUpdate: () => void (el.textContent = String(Math.round(o.n))) }, `s0+=${0.8 + i * 0.07}`);
    });
    tl.from(".p3-h1 > span > span", { yPercent: 108, duration: 1.1, ease: EASE.expo, stagger: 0.1 }, "s0+=0.5")
      .from(".p3-sub", { autoAlpha: 0, y: 12, duration: 0.7, ease: EASE.out }, "s0+=1.1")
      .addLabel("s1");
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <div className="p3-pile" style={{ position: "absolute", inset: 0, opacity: 0.14 }}>
        <Pile withScores />
      </div>
      <h2 className="p-h2 p3-h0" style={{ position: "absolute", left: 120, top: 110, margin: 0 }}>
        <span className="p-mask">
          <span>Foresight sortiert aus.</span>
        </span>
        <span className="p-mask p-dim">
          <span>Was nicht zum Unternehmen passt, fällt weg.</span>
        </span>
      </h2>
      <h2 className="p-h1 p3-h1" style={{ position: "absolute", left: 120, top: 400, margin: 0, width: 640 }}>
        <span className="p-mask">
          <span>Was bleibt,</span>
        </span>
        <span className="p-mask">
          <span className="p-accent">passt.</span>
        </span>
      </h2>
      <p className="p-body p-dim p3-sub" style={{ position: "absolute", left: 120, top: 620, margin: 0, width: 600 }}>
        Sortiert nach Passung.
        <br />
        Mit Score, Begründung und Risiken.
      </p>
      <p className="p-meta p-dim p3-sub" style={{ position: "absolute", left: LIST.x, top: 940, margin: 0, opacity: 0.7 }}>
        Beispiel
      </p>
    </div>
  );
}
