"use client";

import { useRef } from "react";
import { RESULTS } from "../cards";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Kicker, Lines } from "./common";

/** Fenster der 3D-Übersicht (Bühnenpixel). Die Szene selbst liegt in der 3D-Ebene des Decks. */
export const RESULT_WINDOW = { x: 960, y: 170, w: 840, h: 760, bar: 56 };

/** 07 – Wenige, sortierte Treffer (Beispiel) und die echte 3D-Übersicht der App. */
export function ResultSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    tl.from(".p7-k", { autoAlpha: 0, duration: 0.6 }, 0)
      .from(".p7-h > span > span", { yPercent: 130, duration: 1.1, ease: EASE.expo, stagger: 0.08 }, 0.1)
      .from(".p7-row", { autoAlpha: 0, y: 26, duration: 0.7, ease: EASE.out, stagger: 0.12 }, 0.6)
      .from(".p7-bar", { scaleX: 0, transformOrigin: "0 50%", duration: 0.9, ease: EASE.out, stagger: 0.12 }, 0.8)
      .from(".p7-win", { autoAlpha: 0, y: 24, duration: 0.9, ease: EASE.out }, 0.3)
      .from(".p7-note", { autoAlpha: 0, duration: 0.6 }, 1.4)
      .addLabel("s0", 2.1);
    tl.to(".p7-row:not(:first-child)", { opacity: 0.4, duration: 0.6, ease: EASE.inOut }, "s0")
      .to(".p7-row:first-child", { borderColor: "rgba(91,141,239,0.9)", duration: 0.6 }, "s0")
      .from(".p7-zone", { autoAlpha: 0, y: 10, duration: 0.6, ease: EASE.out }, "s0+=0.8")
      .addLabel("s1", "s0+=1.6");
  });

  const W = RESULT_WINDOW;
  return (
    <div ref={ref} className="pitch-overlay">
      <Kicker n={7} className="p7-k">
        Ergebnis
      </Kicker>
      <h2 className="p-h1 p7-h" style={{ position: "absolute", left: 116, top: 160 }}>
        <Lines lines={["Wenige Treffer.", "Die richtigen."]} dimFrom={1} />
      </h2>
      <div style={{ position: "absolute", left: 120, top: 430, width: 760, display: "grid", gap: 14 }}>
        {RESULTS.map((r) => (
          <div key={r.title} className="p7-row" style={{ display: "grid", gridTemplateColumns: "112px 1fr", alignItems: "center", gap: 24, padding: "18px 22px", borderRadius: 14, border: "1px solid var(--p-line)" }}>
            <div>
              <div className="p-num" style={{ fontSize: 52, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1, color: r.score >= 80 ? "var(--p-accent)" : undefined }}>
                {r.score}
              </div>
              <div style={{ marginTop: 10, height: 4, borderRadius: 4, background: "rgba(238,237,233,0.1)", overflow: "hidden" }}>
                <div className="p7-bar" style={{ width: `${r.score}%`, height: "100%", background: r.score >= 80 ? "var(--p-accent)" : "var(--p-chalk)" }} />
              </div>
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 29, fontWeight: 600, letterSpacing: "-0.015em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.title}</div>
              <div className="p-dim" style={{ fontSize: 20, marginTop: 6 }}>
                <span className="p-mono">CPV {r.cpv}</span> · {r.place} · Frist in {r.due}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="p7-win" style={{ position: "absolute", left: W.x, top: W.y, width: W.w, height: W.h, borderRadius: 18, border: "1px solid var(--p-line-2)", overflow: "hidden" }}>
        <div style={{ height: W.bar, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 22px", background: "#1c1d20", borderBottom: "1px solid var(--p-line)" }}>
          <span style={{ fontSize: 20, fontWeight: 600 }}>Übersicht</span>
          <span className="p-faint" style={{ fontSize: 17 }}>
            3D-Übersicht der App · illustrative Miniaturwelt
          </span>
        </div>
        <div
          className="p7-zone"
          style={{ position: "absolute", left: 22, bottom: 22, padding: "12px 18px", borderRadius: 10, background: "rgba(255,255,255,0.94)", color: "#1c1d1f", display: "flex", alignItems: "baseline", gap: 14, boxShadow: "0 8px 24px -12px rgba(0,0,0,0.4)" }}
        >
          <span style={{ fontSize: 22, fontWeight: 600 }}>Tiefbau &amp; Kanal</span>
          <span style={{ fontSize: 19, color: "#1f5fbf", fontWeight: 600 }}>4 Treffer</span>
        </div>
      </div>
      <div className="p7-note p-note">Beispieldaten für die Muster Tiefbau GmbH. Echte Ergebnisse gleich live.</div>
    </div>
  );
}
