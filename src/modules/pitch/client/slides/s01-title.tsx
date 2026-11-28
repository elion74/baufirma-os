"use client";

import { useRef } from "react";
import { ForesightMark } from "@/shared/ui/logo";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Lines } from "./common";

/** 01 – Das Modell entsteht rechts (3D-Ebene des Decks), links Marke und Kernaussage. */
export function TitleSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    tl.from(".t-logo", { autoAlpha: 0, y: 12, duration: 0.9, ease: EASE.out }, 0.2)
      .from(".t-h > span > span", { yPercent: 130, duration: 1.2, ease: EASE.expo, stagger: 0.1 }, 0.9)
      .from(".t-rule", { scaleX: 0, transformOrigin: "0 50%", duration: 1.1, ease: EASE.expo }, 1.6)
      .from(".t-sub", { autoAlpha: 0, y: 10, duration: 0.8, ease: EASE.out }, 1.8)
      .addLabel("s0", 2.6);
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <div className="t-logo" style={{ position: "absolute", left: 120, top: 96, display: "flex", alignItems: "center", gap: 18 }}>
        <ForesightMark tone="onDark" className="size-[48px]" />
        <span style={{ fontSize: 40, fontWeight: 600, letterSpacing: "-0.02em" }}>Foresight</span>
      </div>
      <h1 className="p-display t-h" style={{ position: "absolute", left: 116, top: 352, width: 900, fontSize: 112 }}>
        <Lines lines={["Die richtige", "Ausschreibung.", "Für das richtige", "Unternehmen."]} dimFrom={2} />
      </h1>
      <div className="t-rule" style={{ position: "absolute", left: 120, top: 862, width: 88, height: 3, background: "var(--p-accent)" }} />
      <div className="t-sub p-meta p-dim" style={{ position: "absolute", left: 120, top: 896, fontWeight: 400, fontSize: 26 }}>
        Öffentliche Bauaufträge, passend gefunden und bewertet.
      </div>
    </div>
  );
}
