"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Kicker, Lines } from "./common";

/** Stationen des Datenstroms (Bühnen-x) */
const ST = [
  { x: 160, t: "Europa" },
  { x: 640, t: "Öffentliche Auftraggeber" },
  { x: 1120, t: "Bekanntmachungen auf TED" },
  { x: 1740, t: "Foresight" },
];
const GATE = 1430;
const BAND_Y = 868;
const N = 120;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const DOTS = (() => {
  const r = rng(3);
  return Array.from({ length: N }, (_, i) => ({ phase: r(), speed: 0.75 + r() * 0.5, j: r() * 2 - 1, r: 3 + r() * 2.5, pass: i % 9 === 0 }));
})();

const QUERY: [string, string][] = [
  ["place-of-performance = DEU", "Erfüllungsort Deutschland"],
  ["classification-cpv = 45*", "Bauarbeiten"],
  ["publication-date ≥ heute − 1 Jahr", "letzte 12 Monate"],
  ["deadline-receipt-tender-date-lot ≥ heute", "Angebotsfrist offen, neueste zuerst"],
];

/** 03 – Was TED ist, belegte Zahlen, und welche Abfrage Foresight wirklich stellt. */
export function TedSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  const dotRefs = useRef<(SVGCircleElement | null)[]>([]);

  useStepTimeline(ref, active, step, (tl, { reduced }) => {
    const flow = { t: 0, filter: 0, on: 0 };
    const x0 = ST[0].x;
    const x1 = ST[3].x;
    const render = () => {
      for (let i = 0; i < N; i++) {
        const el = dotRefs.current[i];
        if (!el) continue;
        const d = DOTS[i];
        const u = (d.phase + flow.t * d.speed) % 1;
        const x = x0 + u * (x1 - x0);
        // Strom bündelt sich zur TED-Station hin
        const k = Math.min(1, (x - x0) / (ST[2].x - x0));
        const spread = 62 - 44 * k;
        const y = d.j * spread;
        const after = x > GATE;
        let o = Math.min(1, u * 12, (1 - u) * 14) * flow.on;
        let fill = "rgba(238,237,233,0.62)";
        if (after) {
          if (d.pass) fill = flow.filter > 0.5 ? "#5b8def" : fill;
          else o *= 1 - flow.filter;
        }
        el.setAttribute("cx", x.toFixed(1));
        el.setAttribute("cy", y.toFixed(1));
        el.setAttribute("fill", fill);
        el.setAttribute("opacity", o.toFixed(3));
      }
    };
    if (reduced) {
      flow.t = 0.37;
      flow.on = 1;
    } else gsap.to(flow, { t: 10, duration: 80, repeat: -1, ease: "none", onUpdate: render });
    tl.eventCallback("onUpdate", render);

    tl.from(".p3-k", { autoAlpha: 0, duration: 0.6 }, 0)
      .from(".p3-ted > span > span", { yPercent: 110, duration: 1.1, ease: EASE.expo, stagger: 0.08 }, 0.1)
      .from(".p3-def", { autoAlpha: 0, y: 14, duration: 0.8, ease: EASE.out }, 0.6)
      .from(".p3-line", { scaleX: 0, transformOrigin: "0 50%", duration: 1.6, ease: "power2.inOut" }, 0.4)
      .from(".p3-st", { autoAlpha: 0, y: 10, duration: 0.6, ease: EASE.out, stagger: 0.25 }, 0.5)
      .to(flow, { on: 1, duration: 1.2, ease: "power1.out" }, 0.6)
      .from(".p3-num", { autoAlpha: 0, y: 24, duration: 0.9, ease: EASE.out, stagger: 0.18 }, 1.0)
      .from(".p3-src", { autoAlpha: 0, duration: 0.6 }, 1.6)
      .addLabel("s0", 2.2);

    tl.to(".p3-nums", { autoAlpha: 0, y: -20, duration: 0.5, ease: EASE.inOut }, "s0")
      .from(".p3-q", { autoAlpha: 0, y: 24, duration: 0.8, ease: EASE.out }, "s0+=0.35")
      .from(".p3-qrow", { autoAlpha: 0, x: -14, duration: 0.55, ease: EASE.out, stagger: 0.12 }, "s0+=0.6")
      .from(".p3-gate", { scaleY: 0, transformOrigin: "50% 50%", duration: 0.6, ease: EASE.out }, "s0+=0.6")
      .to(flow, { filter: 1, duration: 1.2, ease: "power2.inOut" }, "s0+=0.9")
      .addLabel("s1", "s0+=2.2");
    render();
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <Kicker n={3} className="p3-k">
        Datenquelle
      </Kicker>
      <h2 className="p-display p3-ted" style={{ position: "absolute", left: 112, top: 170, fontSize: 210, letterSpacing: "-0.055em" }}>
        <Lines lines={["TED"]} />
      </h2>
      <div className="p-h3 p3-ted" style={{ position: "absolute", left: 120, top: 400 }}>
        <Lines lines={["Tenders Electronic Daily"]} />
      </div>
      <p className="p-body p-dim p3-def" style={{ position: "absolute", left: 120, top: 470, width: 780, margin: 0 }}>
        Die Online-Ausgabe des Supplements zum Amtsblatt der EU für öffentliche Aufträge.
      </p>

      <div className="p3-nums" style={{ position: "absolute", left: 1080, top: 190, width: 720 }}>
        <div className="p3-num">
          <div className="p-num" style={{ fontSize: 120, fontWeight: 600, letterSpacing: "-0.045em", lineHeight: 1 }}>
            <span className="p-faint" style={{ fontWeight: 500 }}>≈ </span>800 000
          </div>
          <div className="p-body p-dim" style={{ marginTop: 10 }}>
            Bekanntmachungen pro Jahr
          </div>
        </div>
        <div className="p3-num" style={{ marginTop: 56 }}>
          <div className="p-num" style={{ fontSize: 120, fontWeight: 600, letterSpacing: "-0.045em", lineHeight: 1 }}>
            <span className="p-faint" style={{ fontWeight: 500 }}>&gt; </span>3 000
          </div>
          <div className="p-body p-dim" style={{ marginTop: 10 }}>
            an jedem Werktag
          </div>
        </div>
        <div className="p3-src p-faint" style={{ marginTop: 36, fontSize: 18 }}>
          Quellen: Europäische Kommission, ted.europa.eu
        </div>
      </div>

      <div className="p3-q" style={{ position: "absolute", left: 1080, top: 186, width: 720 }}>
        <div className="p-meta p-accent" style={{ fontWeight: 500 }}>
          Unsere Abfrage
        </div>
        <div className="p-mono p-dim" style={{ fontSize: 22, marginTop: 14 }}>
          POST api.ted.europa.eu/v3/notices/search
        </div>
        <div style={{ marginTop: 28, display: "grid", gap: 14 }}>
          {QUERY.map(([code, label]) => (
            <div key={code} className="p3-qrow" style={{ borderTop: "1px solid var(--p-line)", paddingTop: 14 }}>
              <div style={{ fontSize: 32, fontWeight: 600, letterSpacing: "-0.02em" }}>{label}</div>
              <div className="p-mono p-faint" style={{ fontSize: 19, marginTop: 6 }}>
                {code}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Datenstrom */}
      <div style={{ position: "absolute", left: 0, top: BAND_Y, width: 1920, height: 0 }}>
        <div className="p3-line" style={{ position: "absolute", left: ST[0].x, width: ST[3].x - ST[0].x, top: 0, height: 1, background: "var(--p-line)" }} />
        <svg width={1920} height={200} viewBox="0 -100 1920 200" style={{ position: "absolute", left: 0, top: -100, overflow: "visible" }} aria-hidden>
          {DOTS.map((d, i) => (
            <circle
              key={i}
              ref={(el) => {
                dotRefs.current[i] = el;
              }}
              r={d.r}
              cx={-20}
              cy={0}
              opacity={0}
            />
          ))}
        </svg>
        <div className="p3-gate" style={{ position: "absolute", left: GATE - 1, top: -64, width: 2, height: 128, background: "var(--p-accent)", borderRadius: 2 }} />
        {ST.map((s, i) => (
          <div key={s.t} className="p3-st" style={{ position: "absolute", left: s.x, top: 0 }}>
            <span
              style={{
                position: "absolute",
                left: -9,
                top: -9,
                width: 18,
                height: 18,
                borderRadius: 18,
                background: i === 3 ? "var(--p-accent)" : "var(--p-bg)",
                border: `2px solid ${i === 3 ? "var(--p-accent)" : "rgba(238,237,233,0.6)"}`,
              }}
            />
            <div
              className="p-meta"
              style={{
                position: "absolute",
                top: 64,
                whiteSpace: "nowrap",
                transform: i === 0 ? "none" : i === 3 ? "translateX(-100%)" : "translateX(-50%)",
                left: i === 3 ? 12 : i === 0 ? -9 : 0,
                fontSize: 26,
                color: i === 3 ? "var(--p-accent)" : "var(--p-dim)",
              }}
            >
              {s.t}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
