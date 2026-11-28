"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Kicker, Lines } from "./common";

/**
 * 05 – Die echte Verarbeitung:
 * Ausschreibungen: TED Search API → Import (normalizeTedNotice, Upsert über publicationNumber) → PostgreSQL
 * Unternehmen: Eingaben → Gemini-Profil (generateCompanyProfile)
 * → Vorfilter (rankTenderCandidates: Kategorie, Wortstämme, Entfernung, CPV 45, Frist; bis 200 offene → Top 10)
 * → Gemini-Bewertung (evaluateTender, Gewichte im Prompt) → Score/Begründung/Risiken → Akquise.
 */
type Node = { id: string; x: number; y: number; t: string; s: string; key?: boolean };
const NODES: Node[] = [
  { id: "ted", x: 200, y: 380, t: "TED Search API", s: "Bekanntmachungen" },
  { id: "imp", x: 540, y: 380, t: "Import", s: "100 neueste, ohne Duplikate" },
  { id: "db", x: 880, y: 380, t: "PostgreSQL", s: "Drizzle ORM" },
  { id: "co", x: 200, y: 720, t: "Unternehmen", s: "fünf Angaben" },
  { id: "ai", x: 540, y: 720, t: "KI-Profil", s: "Gemini" },
  { id: "pre", x: 1170, y: 550, t: "Vorfilter", s: "Regeln, ohne KI", key: true },
  { id: "eval", x: 1470, y: 550, t: "KI-Bewertung", s: "Gemini, einzeln, gewichtet", key: true },
  { id: "out", x: 1760, y: 550, t: "Geschäftschance", s: "Score → Akquise" },
];
const P = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<string, Node>;

const curve = (a: Node, b: Node) => `M${a.x},${a.y} C${a.x + 170},${a.y} ${b.x - 150},${b.y} ${b.x},${b.y}`;
const line = (a: Node, b: Node) => `M${a.x},${a.y} L${b.x},${b.y}`;
const EDGES: { d: string; n: number; accent?: boolean }[] = [
  { d: line(P.ted, P.imp), n: 4 },
  { d: line(P.imp, P.db), n: 4 },
  { d: curve(P.db, P.pre), n: 4 },
  { d: line(P.co, P.ai), n: 2 },
  { d: curve(P.ai, P.pre), n: 2 },
  { d: line(P.pre, P.eval), n: 2, accent: true },
  { d: line(P.eval, P.out), n: 2, accent: true },
];
const PACKETS = EDGES.flatMap((e, ei) => Array.from({ length: e.n }, (_, k) => ({ ei, phase: k / e.n, accent: !!e.accent })));

const WEIGHTS_RAW: { k: string; w: number }[] = [
  { k: "Leistungen", w: 40 },
  { k: "Entfernung", w: 25 },
  { k: "Technik", w: 20 },
  { k: "Kapazität", w: 10 },
  { k: "Frist", w: 5 },
];
const WEIGHTS = WEIGHTS_RAW.map((w, i) => ({ ...w, at: WEIGHTS_RAW.slice(0, i).reduce((a, x) => a + x.w, 0) }));
const OUTPUT = ["score", "reason", "matchingServices", "risks", "recommendation"];

const BAR_X = 120;
const BAR_W = 1680;

export function PipelineSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const pktRefs = useRef<(SVGCircleElement | null)[]>([]);

  useStepTimeline(ref, active, step, (tl, { reduced }) => {
    const flow = { t: 0, on: 0 };
    const lens = EDGES.map((_, i) => pathRefs.current[i]?.getTotalLength() ?? 1);
    const render = () => {
      PACKETS.forEach((p, i) => {
        const el = pktRefs.current[i];
        const path = pathRefs.current[p.ei];
        if (!el || !path) return;
        const u = (p.phase + flow.t) % 1;
        const pt = path.getPointAtLength(u * lens[p.ei]);
        el.setAttribute("cx", pt.x.toFixed(1));
        el.setAttribute("cy", pt.y.toFixed(1));
        el.setAttribute("opacity", (Math.min(1, u * 8, (1 - u) * 8) * flow.on).toFixed(3));
      });
    };
    if (reduced) {
      flow.t = 0.5;
      flow.on = 1;
    } else gsap.to(flow, { t: 40, duration: 100, repeat: -1, ease: "none", onUpdate: render });
    tl.eventCallback("onUpdate", render);

    tl.from(".p5-k", { autoAlpha: 0, duration: 0.6 }, 0)
      .from(".p5-h > span > span", { yPercent: 130, duration: 1.0, ease: EASE.expo, stagger: 0.08 }, 0.1)
      .from(".p5-edge", { strokeDashoffset: (_i: number, el: SVGPathElement) => el.getTotalLength(), duration: 0.9, ease: "power2.inOut", stagger: 0.12 }, 0.5)
      .from(".p5-n", { autoAlpha: 0, y: 14, duration: 0.6, ease: EASE.out, stagger: 0.1 }, 0.4)
      .from(".p5-lane", { autoAlpha: 0, duration: 0.6, stagger: 0.2 }, 0.6)
      .to(flow, { on: 1, duration: 0.8 }, 1.4)
      .addLabel("s0", 2.2);

    // Schritt 2: Fokus Vorfilter
    tl.to(".p5-h, .p5-lane", { autoAlpha: 0, duration: 0.4 }, "s0")
      .to(".p5-dia", { y: -190, scale: 0.8, duration: 1.0, ease: "power3.inOut" }, "s0")
      .to(".p5-n:not([data-id='pre'])", { opacity: 0.32, duration: 0.6 }, "s0+=0.2")
      .from(".p5-f", { autoAlpha: 0, y: 30, duration: 0.8, ease: EASE.out }, "s0+=0.6")
      .from(".p5-cell", { autoAlpha: 0, duration: 0.25, stagger: { each: 0.003, from: "start" } }, "s0+=0.7")
      .to(".p5-cell[data-top='true']", { backgroundColor: "#5b8def", duration: 0.4, stagger: 0.04 }, "s0+=1.5")
      .to(".p5-cell[data-top='false']", { opacity: 0.22, duration: 0.6 }, "s0+=1.6")
      .from(".p5-frow", { autoAlpha: 0, x: -12, duration: 0.5, ease: EASE.out, stagger: 0.12 }, "s0+=1.0")
      .addLabel("s1", "s0+=2.3");

    // Schritt 3: Fokus Gemini-Bewertung
    tl.to(".p5-f", { autoAlpha: 0, y: -20, duration: 0.45, ease: EASE.inOut }, "s1")
      .to(".p5-n[data-id='pre']", { opacity: 0.32, duration: 0.5 }, "s1")
      .to(".p5-n[data-id='eval'], .p5-n[data-id='out']", { opacity: 1, duration: 0.5 }, "s1")
      .from(".p5-g", { autoAlpha: 0, duration: 0.4 }, "s1+=0.4")
      .from(".p5-seg", { scaleX: 0, transformOrigin: "0 50%", duration: 0.55, ease: "power2.out", stagger: 0.22 }, "s1+=0.5")
      .from(".p5-wl", { autoAlpha: 0, y: 10, duration: 0.45, ease: EASE.out, stagger: 0.22 }, "s1+=0.65")
      .from(".p5-out", { autoAlpha: 0, y: 12, duration: 0.5, ease: EASE.out, stagger: 0.08 }, "s1+=1.7")
      .from(".p5-zod", { autoAlpha: 0, duration: 0.6 }, "s1+=2.2")
      .addLabel("s2", "s1+=2.8");
    render();
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <Kicker n={5} className="p5-k">
        Verarbeitung
      </Kicker>
      <h2 className="p-h2 p5-h" style={{ position: "absolute", left: 120, top: 150 }}>
        <Lines lines={["Von der Bekanntmachung", "zur Geschäftschance."]} dimFrom={1} />
      </h2>

      <div className="p5-dia" style={{ position: "absolute", inset: 0, transformOrigin: "50% 30%" }}>
        <div className="p5-lane p-meta p-faint" style={{ position: "absolute", left: 120, top: 300, fontSize: 20 }}>
          Ausschreibungen
        </div>
        <div className="p5-lane p-meta p-faint" style={{ position: "absolute", left: 120, top: 640, fontSize: 20 }}>
          Unternehmen
        </div>
        <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }} aria-hidden>
          {EDGES.map((e, i) => (
            <path
              key={i}
              ref={(el) => {
                pathRefs.current[i] = el;
              }}
              className="p5-edge"
              d={e.d}
              fill="none"
              stroke={e.accent ? "rgba(91,141,239,0.55)" : "rgba(238,237,233,0.22)"}
              strokeWidth={2}
              strokeDasharray={4000}
              strokeDashoffset={0}
            />
          ))}
          {PACKETS.map((p, i) => (
            <circle
              key={i}
              ref={(el) => {
                pktRefs.current[i] = el;
              }}
              r={p.accent ? 7 : 5.5}
              fill={p.accent ? "#5b8def" : "rgba(238,237,233,0.85)"}
              opacity={0}
            />
          ))}
        </svg>
        {NODES.map((n) => (
          <div key={n.id} className="p5-n" data-id={n.id} style={{ position: "absolute", left: n.x, top: n.y }}>
            <span
              style={{
                position: "absolute",
                left: -13,
                top: -13,
                width: 26,
                height: 26,
                borderRadius: 26,
                background: n.key ? "var(--p-accent)" : "var(--p-bg)",
                border: `2px solid ${n.key ? "var(--p-accent)" : "rgba(238,237,233,0.7)"}`,
                boxShadow: n.key ? "0 0 0 10px rgba(91,141,239,0.14)" : undefined,
              }}
            />
            <div style={{ position: "absolute", left: -160, width: 320, top: 40, textAlign: "center" }}>
              <div style={{ fontSize: 32, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.15, color: n.key ? "var(--p-accent)" : undefined }}>{n.t}</div>
              <div className="p-dim" style={{ fontSize: 21, marginTop: 8 }}>
                {n.s}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Schritt 2: Vorfilter */}
      <div className="p5-f" style={{ position: "absolute", left: 120, top: 640, width: 1680, display: "flex", gap: 110, alignItems: "flex-start" }}>
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(25, 14px)", gap: 7 }}>
            {Array.from({ length: 200 }, (_, i) => (
              <span key={i} className="p5-cell" data-top={[7, 23, 41, 58, 76, 97, 118, 134, 161, 187].includes(i)} style={{ width: 14, height: 14, borderRadius: 3, background: "rgba(238,237,233,0.5)" }} />
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 24, marginTop: 34 }}>
            <span className="p-num" style={{ fontSize: 92, fontWeight: 600, letterSpacing: "-0.04em", lineHeight: 1 }}>
              200 <span className="p-faint">→</span> <span className="p-accent">10</span>
            </span>
          </div>
          <div className="p-dim" style={{ fontSize: 22, marginTop: 10 }}>
            bis zu 200 offene Ausschreibungen, die besten 10 gehen an Gemini
          </div>
        </div>
        <div style={{ display: "grid", gap: 26, paddingTop: 4, width: 720 }}>
          {[
            ["Kategorie und Leistungen", "Baukategorie, Wortstämme in Titel und Text"],
            ["Entfernung", "bis 50, 150 oder 300 km, über NUTS-Region"],
            ["Bauleistung und Frist", "Bonus für CPV 45, Abzug bei Frist unter 3 Tagen"],
          ].map(([a, b]) => (
            <div key={a} className="p5-frow" style={{ borderTop: "1px solid var(--p-line)", paddingTop: 18 }}>
              <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: "-0.02em" }}>{a}</div>
              <div className="p-dim" style={{ fontSize: 22, marginTop: 6 }}>
                {b}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Schritt 3: Gewichtete Bewertung */}
      <div className="p5-g" style={{ position: "absolute", left: 0, top: 640, width: 1920 }}>
        <div className="p-meta p-dim" style={{ position: "absolute", left: BAR_X, top: 0, fontWeight: 500 }}>
          Gewichtung im Prompt
        </div>
        <div style={{ position: "absolute", left: BAR_X, top: 56, width: BAR_W, height: 150 }}>
          {(() => {
            return WEIGHTS.map((w, i) => {
              const left = (w.at / 100) * BAR_W;
              const width = (w.w / 100) * BAR_W;
              return (
                <div key={w.k} style={{ position: "absolute", left, width, top: 0, height: 150 }}>
                  <div className="p5-wl" style={{ position: "absolute", left: 0, bottom: 44, whiteSpace: "nowrap" }}>
                    <span className="p-num" style={{ fontSize: i < 3 ? 56 : 40, fontWeight: 600, letterSpacing: "-0.03em" }}>
                      {w.w}
                      <span style={{ fontSize: "0.55em", marginLeft: 2 }}>%</span>
                    </span>
                    <div className="p-dim" style={{ fontSize: i < 3 ? 24 : 20, marginTop: 2 }}>
                      {w.k}
                    </div>
                  </div>
                  <div
                    className="p5-seg"
                    style={{ position: "absolute", left: 0, right: 6, top: 118, height: 14, borderRadius: 4, background: i === 0 ? "var(--p-accent)" : `rgba(91,141,239,${0.78 - i * 0.14})` }}
                  />
                </div>
              );
            });
          })()}
        </div>
        <div style={{ position: "absolute", left: BAR_X, top: 250, display: "flex", alignItems: "center", gap: 16 }}>
          <span className="p-meta p-dim" style={{ marginRight: 10, fontWeight: 500 }}>
            Antwort als JSON
          </span>
          {OUTPUT.map((o) => (
            <span key={o} className="p5-out p-mono" style={{ fontSize: 22, padding: "10px 16px", borderRadius: 8, border: "1px solid var(--p-line-2)" }}>
              {o}
            </span>
          ))}
          <span className="p5-zod p-dim" style={{ fontSize: 22, marginLeft: 14 }}>
            mit Zod geprüft, gespeichert
          </span>
        </div>
        <div className="p5-zod p-dim" style={{ position: "absolute", left: BAR_X, top: 330, fontSize: 22 }}>
          Score ab 60: passend · ab 80: sehr passend
        </div>
      </div>
    </div>
  );
}
