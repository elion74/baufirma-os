"use client";

import type { ReactNode } from "react";
import { useRef } from "react";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Kicker, Lines } from "./common";

export const DEFAULT_JOIN_URL = "https://foresight.maximwerner.de/join";
export const DEFAULT_QR_SRC = "/qr-join.svg";

/** Anzeige-URL ohne Protokoll und ohne Event-Token (der Token steckt im QR-Code). */
export function displayUrl(url: string): string {
  try {
    const u = new URL(url);
    return `${u.host}${u.pathname === "/" ? "" : u.pathname}`;
  } catch {
    return url.replace(/^https?:\/\//, "");
  }
}

/**
 * 08 – Live-Moment: großer QR-Code (statisch, nie animiert – bleibt jederzeit scanbar).
 * `qr` (eigene Darstellung) hat Vorrang vor `qrSrc` (Bild-URL).
 */
export function LiveSlide({ active, step, joinUrl = DEFAULT_JOIN_URL, qrSrc = DEFAULT_QR_SRC, qr }: SlideProps & { joinUrl?: string; qrSrc?: string; qr?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    tl.from(".p8-k", { autoAlpha: 0, duration: 0.6 }, 0)
      .from(".p8-h > span > span", { yPercent: 130, duration: 1.1, ease: EASE.expo, stagger: 0.1 }, 0.2)
      .from(".p8-step", { autoAlpha: 0, y: 14, duration: 0.6, ease: EASE.out, stagger: 0.14 }, 0.8)
      .from(".p8-url", { autoAlpha: 0, duration: 0.7 }, 1.3)
      .addLabel("s0");
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <div style={{ position: "absolute", left: 140, top: 176, width: 760, height: 760, borderRadius: 32, background: "#ffffff", display: "grid", placeItems: "center" }} data-qr>
        {qr ? (
          <div className="p8-qr" style={{ width: 680, height: 680, display: "grid", placeItems: "center" }}>
            {qr}
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qrSrc} alt={`QR-Code: ${displayUrl(joinUrl)}`} width={680} height={680} style={{ display: "block", width: 680, height: 680, imageRendering: "pixelated" }} draggable={false} />
        )}
      </div>
      <Kicker n={8} className="p8-k" >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
          <span style={{ width: 12, height: 12, borderRadius: 12, background: "var(--p-accent)", boxShadow: "0 0 0 6px rgba(91,141,239,0.2)" }} />
          Live
        </span>
      </Kicker>
      <h2 className="p-display p8-h" style={{ position: "absolute", left: 1030, top: 250, fontSize: 136 }}>
        <Lines lines={["Jetzt", "ausprobieren."]} />
      </h2>
      <div style={{ position: "absolute", left: 1036, top: 590, display: "grid", gap: 16 }}>
        {["Code scannen", "Unternehmen anlegen", "Treffer sehen"].map((s, i) => (
          <div key={s} className="p8-step" style={{ display: "flex", alignItems: "baseline", gap: 22, fontSize: 40, fontWeight: 500, letterSpacing: "-0.02em" }}>
            <span className="p-mono p-faint" style={{ fontSize: 24 }}>
              {i + 1}
            </span>
            {s}
          </div>
        ))}
      </div>
      <div className="p8-url p-accent" style={{ position: "absolute", left: 1036, top: 836, fontSize: 38, fontWeight: 500, letterSpacing: "-0.015em" }}>
        {displayUrl(joinUrl)}
      </div>
    </div>
  );
}
