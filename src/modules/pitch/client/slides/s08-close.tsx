"use client";

import { useRef } from "react";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";

/** 08 – Die Bildmarke „geht auf“ (Sonne über dem Horizont), ein Satz. */
export function CloseSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    tl.from(".p8-tile", { scale: 0.9, autoAlpha: 0, duration: 1.0, ease: EASE.out }, 0.1)
      .from(".p8-horizon", { scaleX: 0, transformOrigin: "50% 50%", duration: 0.9, ease: EASE.expo }, 0.5)
      .from(".p8-sun", { y: 6, duration: 1.6, ease: "power3.out" }, 0.8)
      .from(".p8-word", { autoAlpha: 0, y: 10, duration: 0.8, ease: EASE.out }, 1.3)
      .from(".p8-line > span", { yPercent: 108, duration: 1.15, ease: EASE.expo, stagger: 0.12 }, 1.6)
      .from(".p8-foot", { autoAlpha: 0, duration: 0.8 }, 2.3)
      .addLabel("s0");
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <div style={{ position: "absolute", left: 0, right: 0, top: 210, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <svg className="p8-tile" viewBox="0 0 20 20" width={168} height={168} aria-hidden>
          <defs>
            <clipPath id="p8-above">
              <rect x="0" y="0" width="20" height="13.9" />
            </clipPath>
          </defs>
          <rect width="20" height="20" rx="5" fill="#5b8def" />
          <g clipPath="url(#p8-above)">
            <path className="p8-sun" d="M5.5 12.5a4.5 4.5 0 0 1 9 0Z" fill="#fff" />
          </g>
          <rect className="p8-horizon" x="4" y="14" width="12" height="1.5" rx=".75" fill="#fff" />
        </svg>
        <div className="p8-word" style={{ marginTop: 34, fontSize: 48, fontWeight: 600, letterSpacing: "-0.02em" }}>
          Foresight
        </div>
        <h2 className="p-display" style={{ margin: "92px 0 0", textAlign: "center", fontSize: 112 }}>
          <span className="p-mask p8-line">
            <span>Weniger suchen.</span>
          </span>
          <span className="p-mask p8-line p-dim">
            <span>Mehr bauen.</span>
          </span>
        </h2>
      </div>
      <div className="p8-foot p-meta p-dim" style={{ position: "absolute", left: 0, right: 0, bottom: 96, textAlign: "center", fontWeight: 400 }}>
        foresight.maximwerner.de
      </div>
    </div>
  );
}
