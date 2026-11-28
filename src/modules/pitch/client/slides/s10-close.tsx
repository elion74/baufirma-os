"use client";

import { useRef } from "react";
import { ForesightMark } from "@/shared/ui/logo";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Lines } from "./common";

/** 10 – Fertiges Modell (3D-Ebene), Marke, Kernaussage. */
export function CloseSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    tl.from(".p10-logo", { autoAlpha: 0, y: 12, duration: 0.8, ease: EASE.out }, 0.2)
      .from(".p10-h > span > span", { yPercent: 110, duration: 1.2, ease: EASE.expo, stagger: 0.12 }, 0.5)
      .from(".p10-thx", { autoAlpha: 0, duration: 0.8 }, 1.4)
      .addLabel("s0", 2.2);
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <div className="p10-logo" style={{ position: "absolute", left: 120, top: 96, display: "flex", alignItems: "center", gap: 18 }}>
        <ForesightMark tone="onDark" className="size-[48px]" />
        <span style={{ fontSize: 40, fontWeight: 600, letterSpacing: "-0.02em" }}>Foresight</span>
      </div>
      <h2 className="p-display p10-h" style={{ position: "absolute", left: 114, top: 300, fontSize: 140 }}>
        <Lines lines={["Weniger suchen.", "Mehr bauen."]} dimFrom={1} />
      </h2>
      <div className="p10-thx" style={{ position: "absolute", left: 120, top: 860 }}>
        <div style={{ fontSize: 40, fontWeight: 600, letterSpacing: "-0.02em" }}>Vielen Dank.</div>
        <div className="p-dim" style={{ fontSize: 26, marginTop: 8 }}>
          foresight.maximwerner.de
        </div>
      </div>
    </div>
  );
}
