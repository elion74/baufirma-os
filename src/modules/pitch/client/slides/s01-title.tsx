"use client";

import { useRef } from "react";
import { ForesightMark } from "@/shared/ui/logo";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";

/** 01 – Logo, Statement; das Diorama liegt rechts in der Diorama-Ebene des Decks. */
export function TitleSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    tl.from(".t-logo", { autoAlpha: 0, y: 14, duration: 0.9, ease: EASE.out }, 0.15)
      .from(".t-line > span", { yPercent: 108, duration: 1.15, ease: EASE.expo, stagger: 0.11 }, 0.4)
      .from(".t-rule", { scaleX: 0, transformOrigin: "0 50%", duration: 1.2, ease: EASE.expo }, 1.1)
      .addLabel("s0");
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <div className="t-logo" style={{ position: "absolute", left: 120, top: 100, display: "flex", alignItems: "center", gap: 18 }}>
        <ForesightMark tone="onDark" className="size-[52px]" />
        <span style={{ fontSize: 44, fontWeight: 600, letterSpacing: "-0.02em" }}>Foresight</span>
      </div>
      <h1 className="p-display" style={{ position: "absolute", left: 120, top: 330, margin: 0, width: 820 }}>
        <span className="p-mask t-line">
          <span>Die richtige</span>
        </span>
        <span className="p-mask t-line">
          <span>Ausschreibung.</span>
        </span>
        <span className="p-mask t-line p-dim" style={{ marginTop: 18 }}>
          <span>Für das richtige</span>
        </span>
        <span className="p-mask t-line p-dim">
          <span>Unternehmen.</span>
        </span>
      </h1>
      <div className="t-rule" style={{ position: "absolute", left: 120, top: 852, width: 96, height: 3, background: "var(--p-accent)" }} />
    </div>
  );
}
