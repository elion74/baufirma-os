"use client";

import { useRef } from "react";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Kicker } from "./common";

/** Heute umgesetzt: jeder Punkt ist im Code vorhanden. */
const NOW = [
  "TED-Import offener Bauaufträge in Deutschland",
  "KI-Profil aus fünf Angaben",
  "Vorfilter und gewichtete KI-Bewertung",
  "Liste, Karte und 3D-Übersicht",
  "Akquise-Board mit Anschreiben",
  "Live-Teilnahme per QR-Code",
];
/** Als Nächstes möglich: Ideen, noch nicht gebaut. */
const NEXT = ["Vergabeunterlagen mit auswerten", "Benachrichtigung bei neuen Treffern", "Weitere Länder und Gewerke", "Partner für Bietergemeinschaften finden"];

export function FutureSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    tl.from(".p9-k", { autoAlpha: 0, duration: 0.6 }, 0)
      .from(".p9-now .p9-t > span", { yPercent: 110, duration: 1.0, ease: EASE.expo }, 0.1)
      .from(".p9-now .p9-i", { autoAlpha: 0, y: 16, duration: 0.55, ease: EASE.out, stagger: 0.09 }, 0.5)
      .from(".p9-now .p9-m", { scaleY: 0, duration: 0.4, ease: EASE.out, stagger: 0.09 }, 0.55)
      .addLabel("s0", 1.6);
    tl.from(".p9-next .p9-t > span", { yPercent: 110, duration: 1.0, ease: EASE.expo }, "s0")
      .from(".p9-next .p9-i", { autoAlpha: 0, y: 16, duration: 0.55, ease: EASE.out, stagger: 0.09 }, "s0+=0.35")
      .from(".p9-div", { scaleY: 0, transformOrigin: "50% 0%", duration: 0.8, ease: EASE.inOut }, "s0")
      .addLabel("s1", "s0+=1.4");
  });

  const col = (cls: string, title: string, items: string[], dim: boolean, x: number) => (
    <div className={cls} style={{ position: "absolute", left: x, top: 200, width: 760 }}>
      <h2 className="p-h2 p9-t p-mask" style={{ color: dim ? "var(--p-dim)" : undefined }}>
        <span>{title}</span>
      </h2>
      <div style={{ marginTop: 56, display: "grid", gap: 30 }}>
        {items.map((t) => (
          <div key={t} className="p9-i" style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 36, fontWeight: 500, letterSpacing: "-0.02em", color: dim ? "var(--p-dim)" : undefined }}>
            <span className="p9-m" style={{ width: 4, height: 34, borderRadius: 4, background: dim ? "rgba(238,237,233,0.24)" : "var(--p-accent)", flex: "none" }} />
            {t}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div ref={ref} className="pitch-overlay">
      <Kicker n={9} className="p9-k">
        Ausblick
      </Kicker>
      {col("p9-now", "Heute umgesetzt", NOW, false, 120)}
      <div className="p9-div" style={{ position: "absolute", left: 980, top: 200, width: 1, height: 700, background: "var(--p-line)" }} />
      {col("p9-next", "Als Nächstes möglich", NEXT, true, 1060)}
    </div>
  );
}
