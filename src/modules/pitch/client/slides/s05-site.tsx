"use client";

import { useRef } from "react";
import type { ZoneId } from "@/modules/landing/client/scene";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";

/** Kamera-Tour: Schritt → Zone (Schritt 0 = Gesamtansicht). */
export const TOUR: (ZoneId | null)[] = [null, "hochbau", "brueckenbau", "gleisbau", "tiefbau"];

const ZONES: { zone: string; who: string; cpv: string; tender: string }[] = [
  { zone: "Hochbau", who: "Ein Hochbau-Unternehmen sieht", cpv: "45210000", tender: "Neubau Kindertagesstätte, Rohbauarbeiten" },
  { zone: "Brückenbau", who: "Ein Ingenieurbau-Betrieb sieht", cpv: "45221100", tender: "Instandsetzung Brückenbauwerk" },
  { zone: "Gleisbau", who: "Ein Gleisbau-Unternehmen sieht", cpv: "45234100", tender: "Gleiserneuerung Stadtbahn" },
  { zone: "Tiefbau & Kanal", who: "Ein Kanalbau-Betrieb sieht", cpv: "45232400", tender: "Kanalsanierung Hauptsammler" },
];

/** 05 – Das echte Diorama (Deck-Ebene), Kamera fährt Zonen ab; Text links. */
export function SiteSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    tl.from(".p5-intro > span > span", { yPercent: 108, duration: 1.1, ease: EASE.expo, stagger: 0.1 }, 0.5)
      .from(".p5-note", { autoAlpha: 0, duration: 0.8 }, 1.2)
      .addLabel("s0");
    let prev = ".p5-intro";
    ZONES.forEach((_, i) => {
      const at = `s${i}`;
      const cur = `.p5-z${i}`;
      tl.to(prev, { autoAlpha: 0, y: -24, duration: 0.5, ease: EASE.inOut }, at)
        .fromTo(`${cur} .p5-who`, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: EASE.out }, `${at}+=0.35`)
        .fromTo(`${cur} .p5-name`, { yPercent: 108 }, { yPercent: 0, duration: 1.0, ease: EASE.expo }, `${at}+=0.4`)
        .fromTo(`${cur} .p5-card`, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: EASE.out }, `${at}+=0.65`)
        .addLabel(`s${i + 1}`, `${at}+=1.55`);
      prev = cur;
    });
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <h2 className="p-h1 p5-intro" style={{ position: "absolute", left: 120, top: 390, margin: 0, width: 640 }}>
        <span className="p-mask">
          <span>Ein Markt.</span>
        </span>
        <span className="p-mask p-dim">
          <span>Jedes Gewerk</span>
        </span>
        <span className="p-mask p-dim">
          <span>sieht andere</span>
        </span>
        <span className="p-mask p-dim">
          <span>Chancen.</span>
        </span>
      </h2>
      {ZONES.map((z, i) => (
        <div key={z.zone} className={`p5-z${i}`} style={{ position: "absolute", left: 120, top: 380, width: 620 }}>
          <div className="p5-who p-body p-dim">
            {z.who}
          </div>
          <div className="p-mask">
            <span className="p5-name p-h1" style={{ display: "block", marginTop: 10 }}>
              {z.zone}
            </span>
          </div>
          <div
            className="p5-card"
            style={{ marginTop: 44, padding: "22px 26px", borderRadius: 12, background: "rgba(36,37,40,0.92)", border: "1px solid rgba(91,141,239,0.55)", width: 520 }}
          >
            <div className="p-mono" style={{ fontSize: 18, color: "var(--p-dim)" }}>
              CPV {z.cpv}
            </div>
            <div style={{ fontSize: 26, fontWeight: 500, marginTop: 10, lineHeight: 1.25 }}>{z.tender}</div>
          </div>
        </div>
      ))}
      <div className="p5-note p-meta p-dim" style={{ position: "absolute", left: 120, bottom: 88, fontWeight: 400, fontSize: 20 }}>
        Illustrative Miniaturwelt. Beispiel-Ausschreibungen.
      </div>
    </div>
  );
}
