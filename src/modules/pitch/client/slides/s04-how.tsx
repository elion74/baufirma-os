"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";

const COL_X = [120, 700, 1280];
const COL_W = 520;
const VIS_TOP = 200;
const VIS_H = 470;

const CHIPS = ["Kanalbau", "Tiefbau", "Erdarbeiten", "Leitungsbau", "Umkreis 80 km", "CPV 45232400"];
const CHIP_FROM = [
  [-160, -120, -14],
  [260, -160, 10],
  [-120, 260, 8],
  [300, 220, -12],
  [-200, 80, 16],
  [200, 40, -9],
];

const TOP3 = [
  { t: "Kanalsanierung Hauptsammler", s: 91 },
  { t: "Erneuerung Regenwasserkanal", s: 86 },
  { t: "Erschließung Baugebiet", s: 78 },
];

const LANES = ["Interessant", "In Prüfung", "Angebot erstellt"];

function Col({ i, title, text, children }: { i: number; title: string; text: string; children: React.ReactNode }) {
  return (
    <div className={`p4-col p4-col${i}`} style={{ position: "absolute", left: COL_X[i], top: 0, width: COL_W, height: 1080 }}>
      <div className="p4-vis" style={{ position: "absolute", left: 0, top: VIS_TOP, width: COL_W, height: VIS_H }}>
        {children}
      </div>
      <div className="p4-num p-meta p-accent p-num" style={{ position: "absolute", left: 0, top: 728 }}>
        {i + 1}
      </div>
      <div style={{ position: "absolute", left: 0, top: 770, width: COL_W }}>
        <h3 className="p-h3 p4-title" style={{ margin: 0, fontSize: 38 }}>
          {title}
        </h3>
        <p className="p-meta p-dim p4-text" style={{ margin: "14px 0 0", fontWeight: 400, fontSize: 24, maxWidth: 480 }}>
          {text}
        </p>
      </div>
    </div>
  );
}

/** 04 – Drei Schritte, jeder mit eigener Animation. */
export function HowSlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    const q = gsap.utils.selector(ref);
    const colIn = (i: number, at: string | number) => {
      tl.from(q(`.p4-col${i} .p4-num, .p4-col${i} .p4-title, .p4-col${i} .p4-text`), { autoAlpha: 0, y: 18, duration: 0.8, ease: EASE.out, stagger: 0.08 }, at);
    };
    const dimPrev = (i: number, at: string) => {
      tl.to(q(`.p4-col${i} .p4-vis`), { opacity: 0.38, duration: 0.6, ease: EASE.inOut }, at);
    };

    // 1 – Profil-Chips setzen sich zum Profil zusammen
    tl.from(".p4-head", { autoAlpha: 0, y: 12, duration: 0.7, ease: EASE.out }, 0.05);
    tl.from(".p4-profile", { autoAlpha: 0, scale: 0.96, duration: 0.8, ease: EASE.out }, 0.2);
    q(".p4-chip").forEach((el, k) => {
      const [x, y, r] = CHIP_FROM[k];
      tl.from(el, { x, y, rotation: r, autoAlpha: 0, duration: 1.0, ease: EASE.expo }, 0.45 + k * 0.08);
    });
    tl.from(".p4-ai", { autoAlpha: 0, y: 8, duration: 0.6, ease: EASE.out }, 1.2);
    colIn(0, 0.5);
    tl.addLabel("s0");

    // 2 – TED → Regelfilter → KI-Score
    dimPrev(0, "s0");
    colIn(1, "s0+=0.1");
    tl.from(q(".p4-col1 .p4-stage"), { autoAlpha: 0, x: -14, duration: 0.6, ease: EASE.out, stagger: 0.5 }, "s0+=0.1");
    tl.from(q(".p4-dot"), { autoAlpha: 0, scale: 0, duration: 0.35, ease: "back.out(2)", stagger: { each: 0.018, from: "start" } }, "s0+=0.2");
    tl.from(q(".p4-link"), { scaleY: 0, transformOrigin: "50% 0", duration: 0.5, ease: EASE.out, stagger: 0.5 }, "s0+=0.5");
    tl.from(q(".p4-dot2"), { autoAlpha: 0, y: -60, duration: 0.6, ease: EASE.out, stagger: 0.05 }, "s0+=0.75");
    tl.from(q(".p4-pill"), { autoAlpha: 0, y: -50, duration: 0.7, ease: EASE.out, stagger: 0.1 }, "s0+=1.25");
    tl.addLabel("s1");

    // 3 – Rangliste → Kanban
    dimPrev(1, "s1");
    colIn(2, "s1+=0.1");
    tl.from(q(".p4-row"), { autoAlpha: 0, y: 16, duration: 0.6, ease: EASE.out, stagger: 0.08 }, "s1+=0.1");
    tl.from(q(".p4-lane"), { autoAlpha: 0, duration: 0.6, ease: EASE.out, stagger: 0.08 }, "s1+=0.6");
    tl.to(q(".p4-row0"), { x: 0, y: 284, width: 160, height: 92, backgroundColor: "#2a2c31", borderColor: "rgba(91,141,239,0.9)", duration: 1.0, ease: EASE.expo }, "s1+=1.2");
    tl.to(q(".p4-row0 .p4-rowscore"), { opacity: 0, duration: 0.3 }, "s1+=1.2");
    tl.to(q(".p4-row0 .p4-rowt"), { fontSize: 15, whiteSpace: "normal", duration: 0.6 }, "s1+=1.2");
    tl.addLabel("s2");
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <div className="p-meta p-dim p4-head" style={{ position: "absolute", left: 120, top: 110 }}>
        Wie es funktioniert
      </div>

      <Col i={0} title="Unternehmen verstehen" text="Name, Website, Standort, Leistungen. Gemini erzeugt ein strukturiertes Profil.">
        <div className="p4-profile" style={{ position: "absolute", inset: "40px 0 40px 0", borderRadius: 16, border: "1px solid rgba(236,235,231,0.12)", background: "#202124" }} />
        <div style={{ position: "absolute", left: 36, top: 76, right: 36, display: "flex", flexWrap: "wrap", gap: 14 }}>
          {CHIPS.map((c, k) => (
            <span key={c} className={`p-chip p4-chip${k === 5 ? " p-mono" : ""}`} style={k === 5 ? { fontSize: 21 } : undefined}>
              {c}
            </span>
          ))}
        </div>
        <div className="p4-ai p-meta p-dim" style={{ position: "absolute", left: 36, bottom: 76, display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 8, height: 8, borderRadius: 8, background: "var(--p-accent)" }} />
          Profil bestätigt
        </div>
      </Col>

      <Col i={1} title="Ausschreibungen analysieren" text="TED-Import, Regelfilter, dann KI-Bewertung mit Score, Begründung und Risiken.">
        {[
          { label: "TED Search API", y: 20 },
          { label: "Regelfilter", y: 180 },
          { label: "KI-Bewertung", y: 340 },
        ].map((s) => (
          <div key={s.label} className="p4-stage p-meta p-dim" style={{ position: "absolute", left: 0, top: s.y }}>
            {s.label}
          </div>
        ))}
        <div style={{ position: "absolute", left: 0, top: 64, width: COL_W, display: "grid", gridTemplateColumns: "repeat(16, 1fr)", gap: 10 }}>
          {Array.from({ length: 32 }, (_, k) => (
            <span key={k} className="p4-dot" style={{ width: 16, height: 16, borderRadius: 4, background: k % 7 === 2 || k % 11 === 5 ? "rgba(236,235,231,0.7)" : "rgba(236,235,231,0.22)" }} />
          ))}
        </div>
        <span className="p4-link" style={{ position: "absolute", left: 7, top: 124, width: 2, height: 48, background: "rgba(236,235,231,0.18)" }} />
        <div style={{ position: "absolute", left: 0, top: 224, display: "flex", gap: 10 }}>
          {Array.from({ length: 6 }, (_, k) => (
            <span key={k} className="p4-dot2" style={{ width: 16, height: 16, borderRadius: 4, background: "rgba(236,235,231,0.7)" }} />
          ))}
        </div>
        <span className="p4-link" style={{ position: "absolute", left: 7, top: 284, width: 2, height: 48, background: "rgba(236,235,231,0.18)" }} />
        <div style={{ position: "absolute", left: 0, top: 384, display: "flex", gap: 14 }}>
          {[91, 86, 78].map((s, k) => (
            <span key={s} className="p4-pill p-num" style={{ height: 56, padding: "0 20px", display: "inline-flex", alignItems: "center", borderRadius: 10, background: "#26272a", border: `1px solid ${k < 2 ? "rgba(91,141,239,0.7)" : "rgba(236,235,231,0.12)"}`, fontSize: 30, fontWeight: 600, color: k < 2 ? "var(--p-accent)" : "var(--p-chalk)" }}>
              {s}
            </span>
          ))}
        </div>
      </Col>

      <Col i={2} title="Passende Chancen finden" text="Sortierte Treffer in Liste und Karte. Übernahme in die Akquise mit einem Klick.">
        {TOP3.map((r, k) => (
          <div
            key={r.t}
            className={`p4-row p4-row${k}`}
            style={{ position: "absolute", left: 0, top: 20, width: COL_W, height: 64, transform: `translate(0px, ${k * 76}px)`, padding: "0 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, borderRadius: 10, background: "#232427", border: "1px solid rgba(236,235,231,0.1)", overflow: "hidden" }}
          >
            <span className="p4-rowt" style={{ fontSize: 21, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.2 }}>
              {r.t}
            </span>
            <span className="p4-rowscore p-num" style={{ fontSize: 24, fontWeight: 600, color: r.s >= 80 ? "var(--p-accent)" : "var(--p-chalk)" }}>
              {r.s}
            </span>
          </div>
        ))}
        {LANES.map((l, k) => (
          <div key={l} className="p4-lane" style={{ position: "absolute", left: k * 180, top: 290, width: 160, height: 170, borderRadius: 10, background: "rgba(236,235,231,0.035)", border: "1px dashed rgba(236,235,231,0.12)" }}>
            <span style={{ position: "absolute", left: 12, top: -34, fontSize: 17, fontWeight: 500, color: "var(--p-dim)", whiteSpace: "nowrap" }}>{l}</span>
          </div>
        ))}
      </Col>
    </div>
  );
}
