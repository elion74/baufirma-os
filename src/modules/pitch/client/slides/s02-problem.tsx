"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { PILE } from "../cards";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Pile } from "./pile";

/** 02 – Ausschreibungen fliegen ein und stapeln sich; die passenden gehen unter. */
export function ProblemSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    const q = gsap.utils.selector(ref);
    const cards = q(".pc");
    const fly = (i: number) => PILE[i];
    const wave = (w: 0 | 1) => cards.filter((_, i) => PILE[i].wave === w);

    tl.from(".p2-head > span > span", { yPercent: 108, duration: 1.1, ease: EASE.expo, stagger: 0.1 }, 0.1);
    const w0 = wave(0);
    w0.forEach((el, k) => {
      const c = fly(Number(el.dataset.i));
      tl.from(el, { x: c.fx, y: c.fy, rotation: c.frot, autoAlpha: 0, duration: 1.15, ease: EASE.out }, 0.35 + k * 0.055);
    });
    tl.addLabel("s0");

    const w1 = wave(1);
    w1.forEach((el, k) => {
      const c = fly(Number(el.dataset.i));
      tl.from(el, { x: c.fx, y: c.fy, rotation: c.frot, autoAlpha: 0, duration: 0.95, ease: EASE.out }, `s0+=${k * 0.04}`);
    });
    tl.to(".p2-head", { autoAlpha: 0, y: -20, duration: 0.6, ease: EASE.inOut }, "s0+=0.2")
      .to(".p2-pile", { opacity: 0.14, duration: 1.0, ease: EASE.inOut }, "s0+=1.0")
      .from(".p2-big > span > span", { yPercent: 108, duration: 1.2, ease: EASE.expo, stagger: 0.12 }, "s0+=1.25")
      .addLabel("s1");
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <div className="p2-pile" style={{ position: "absolute", inset: 0 }}>
        <Pile />
      </div>
      <h2 className="p-h2 p2-head" style={{ position: "absolute", left: 120, top: 110, margin: 0 }}>
        <span className="p-mask">
          <span>Jeden Tag neue Ausschreibungen.</span>
        </span>
        <span className="p-mask p-dim">
          <span>CPV-Codes, Lose, Fristen, Orte.</span>
        </span>
      </h2>
      <h2 className="p-display p2-big" style={{ position: "absolute", left: 0, right: 0, top: 410, margin: 0, textAlign: "center" }}>
        <span className="p-mask">
          <span>Die passenden</span>
        </span>
        <span className="p-mask">
          <span>gehen unter.</span>
        </span>
      </h2>
    </div>
  );
}
