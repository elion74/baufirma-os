"use client";

import { useRef } from "react";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";

/** 07 – QR (statisch, ohne Animation), Aufruf, URL; L/Button → /present. */
export function DemoSlide({ active, step, onLive }: SlideProps & { onLive: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    tl.from(".p7-h > span > span", { yPercent: 108, duration: 1.1, ease: EASE.expo, stagger: 0.1 }, 0.2)
      .from(".p7-url, .p7-hint", { autoAlpha: 0, y: 14, duration: 0.8, ease: EASE.out, stagger: 0.12 }, 0.7)
      .from(".p7-live", { autoAlpha: 0, duration: 0.8 }, 1.4)
      .addLabel("s0");
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <div style={{ position: "absolute", left: 200, top: 190, width: 700, height: 700, borderRadius: 28, background: "#ffffff", display: "grid", placeItems: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/qr-join.svg" alt="QR-Code: foresight.maximwerner.de/join" width={620} height={620} style={{ display: "block", width: 620, height: 620, imageRendering: "pixelated" }} draggable={false} />
      </div>
      <h2 className="p-display p7-h" style={{ position: "absolute", left: 1020, top: 330, margin: 0, fontSize: 128 }}>
        <span className="p-mask">
          <span>Jetzt</span>
        </span>
        <span className="p-mask">
          <span>mitmachen.</span>
        </span>
      </h2>
      <div className="p7-url p-accent" style={{ position: "absolute", left: 1024, top: 640, fontSize: 44, fontWeight: 500, letterSpacing: "-0.015em" }}>
        foresight.maximwerner.de/join
      </div>
      <div className="p7-hint p-body p-dim" style={{ position: "absolute", left: 1024, top: 714, width: 720 }}>
        Kamera auf den Code richten, Unternehmen anlegen, Treffer sehen.
      </div>
      <div className="p7-live" style={{ position: "absolute", right: 120, bottom: 96 }}>
        <button type="button" className="pitch-live-btn" onClick={onLive}>
          Live-Ansicht
          <span className="pitch-kbd">L</span>
        </button>
      </div>
    </div>
  );
}
