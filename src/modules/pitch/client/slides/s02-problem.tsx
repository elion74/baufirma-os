"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { CARDS, CARD_H, CARD_W } from "../cards";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Kicker, Lines } from "./common";

/**
 * 02 – Informationsflut: Bekanntmachungen strömen aus der Tiefe auf eine geneigte Fläche.
 * Eine passt (blau) – die zweite Welle begräbt sie. Dann die Aussage.
 */
export function ProblemSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    const q = gsap.utils.selector(ref);
    tl.from(".p2-head > span > span", { yPercent: 110, duration: 1.1, ease: EASE.expo, stagger: 0.08 }, 0.1)
      .from(".p2-k", { autoAlpha: 0, duration: 0.6 }, 0.1);
    const w0 = q(".pc[data-wave='0']");
    w0.forEach((el, k) => {
      const c = CARDS[Number(el.dataset.i)];
      tl.from(el, { x: c.x + c.fx, y: c.y + c.fy, z: -1600, rotation: c.rot + c.frot, autoAlpha: 0, duration: 1.2, ease: "power3.out" }, 0.35 + k * 0.03);
    });
    tl.addLabel("s0", 2.75);

    const w1 = q(".pc[data-wave='1']");
    w1.forEach((el, k) => {
      const c = CARDS[Number(el.dataset.i)];
      tl.from(el, { x: c.x + c.fx, y: c.y + c.fy, z: -1600, rotation: c.rot + c.frot, autoAlpha: 0, duration: 0.9, ease: "power3.out" }, `s0+=${k * 0.03}`);
    });
    tl.to(".p2-head, .p2-k", { autoAlpha: 0, y: -16, duration: 0.5, ease: EASE.inOut }, "s0")
      .to(".p2-plane", { autoAlpha: 0.14, duration: 0.9, ease: EASE.inOut }, "s0+=1.1")
      .from(".p2-big > span > span", { yPercent: 110, duration: 1.2, ease: EASE.expo, stagger: 0.1 }, "s0+=1.3")
      .addLabel("s1", "s0+=2.7");
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <div className="p2-plane" style={{ position: "absolute", inset: 0, perspective: 1800, perspectiveOrigin: "50% 20%" }}>
        <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: "rotateX(34deg) translateY(90px) translateZ(-80px)" }}>
          {CARDS.map((c) => (
            <div
              key={c.id}
              className="p-card pc"
              data-i={c.id}
              data-wave={c.wave}
              data-match={c.match}
              style={{ width: CARD_W, height: CARD_H, transform: `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0) rotate(${c.rot.toFixed(2)}deg)`, zIndex: c.id }}
            >
              <span className="c-top p-mono">
                <span>CPV {c.cpv}</span>
                <span>{c.lots}</span>
              </span>
              <span className="c-title">{c.title}</span>
              <span className="c-meta">
                <span>{c.place}</span>
                <span className="p-mono">{c.due}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
      <Kicker n={2} className="p2-k">
        Problem
      </Kicker>
      <h2 className="p-h1 p2-head" style={{ position: "absolute", left: 116, top: 160 }}>
        <Lines lines={["Jeden Werktag", "neue Bekanntmachungen."]} dimFrom={1} />
      </h2>
      <h2 className="p-display p2-big" style={{ position: "absolute", left: 0, right: 0, top: 400, textAlign: "center", fontSize: 150 }}>
        <Lines lines={["Die passende", "geht unter."]} />
      </h2>
    </div>
  );
}
