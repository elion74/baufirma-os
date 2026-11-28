"use client";

import { useRef } from "react";
import { EASE, useStepTimeline, type SlideProps } from "../use-step-timeline";
import { Kicker, Lines } from "./common";

/** Eingabefelder wie im Onboarding (companies: name, postalCode/city, services, capacity, website). Beispielwerte. */
const FIELDS: { k: string; v: string | string[]; note?: string }[] = [
  { k: "Firmenname", v: "Muster Tiefbau GmbH" },
  { k: "Standort", v: "93047 Regensburg" },
  { k: "Leistungen", v: ["Kanalbau", "Tiefbau", "Leitungsbau"] },
  { k: "Kapazität", v: "25 Mitarbeitende, 3 Kolonnen" },
  { k: "Website", v: "muster-tiefbau.de", note: "nur Angabe, wird nicht abgerufen" },
];

/** Felder des Gemini-Profils (COMPANY_PROFILE_JSON_SCHEMA). Beispielwerte. */
const PROFILE: { k: string; v: string; accent?: boolean }[] = [
  { k: "summary", v: "Tiefbaubetrieb aus Regensburg, Schwerpunkt Kanal- und Leitungsbau" },
  { k: "services", v: "Kanalbau · Tiefbau · Leitungsbau" },
  { k: "specializations", v: "Kanal- und Leitungsbau" },
  { k: "regions", v: "Regensburg" },
  { k: "capacityNotes", v: "25 Mitarbeitende, 3 Kolonnen" },
  { k: "unknowns", v: "Referenzen · Zertifikate · Auftragsgröße", accent: true },
];

const FORM_RIGHT = 1060;

/** 04 – Das Beispielprofil setzt sich aus den echten Eingabefeldern zusammen; Gemini strukturiert es. */
export function CompanySlide({ active, step }: SlideProps) {
  const ref = useRef<HTMLDivElement>(null);
  useStepTimeline(ref, active, step, (tl) => {
    tl.from(".p4-k", { autoAlpha: 0, duration: 0.6 }, 0)
      .from(".p4-h > span > span", { yPercent: 110, duration: 1.1, ease: EASE.expo, stagger: 0.08 }, 0.1)
      .from(".p4-row", { autoAlpha: 0, y: 22, duration: 0.7, ease: EASE.out, stagger: 0.16 }, 0.5)
      .from(".p4-rule", { scaleX: 0, transformOrigin: "0 50%", duration: 0.8, ease: EASE.out, stagger: 0.16 }, 0.5)
      .from(".p4-chip", { autoAlpha: 0, scale: 0.85, duration: 0.5, ease: "back.out(2)", stagger: 0.08 }, 1.0)
      .from(".p4-tag", { autoAlpha: 0, x: -10, duration: 0.6, ease: EASE.out }, 1.6)
      .addLabel("s0", 2.2);

    tl.to(".p4-h", { autoAlpha: 0, y: -20, duration: 0.5, ease: EASE.inOut }, "s0")
      .to(".p4-form", { x: 120 - FORM_RIGHT, duration: 1.0, ease: "power3.inOut" }, "s0+=0.1")
      .from(".p4-link", { scaleX: 0, transformOrigin: "0 50%", duration: 0.7, ease: EASE.inOut }, "s0+=0.9")
      .from(".p4-ai", { autoAlpha: 0, x: 30, duration: 0.8, ease: EASE.out }, "s0+=1.1")
      .from(".p4-prow", { autoAlpha: 0, y: 12, duration: 0.5, ease: EASE.out, stagger: 0.1 }, "s0+=1.3")
      .from(".p4-cap", { autoAlpha: 0, duration: 0.6 }, "s0+=2.0")
      .addLabel("s1", "s0+=2.6");
  });

  return (
    <div ref={ref} className="pitch-overlay">
      <Kicker n={4} className="p4-k">
        Das Unternehmen
      </Kicker>
      <h2 className="p-h1 p4-h" style={{ position: "absolute", left: 116, top: 380, width: 820 }}>
        <Lines lines={["Fünf Angaben", "genügen."]} dimFrom={1} />
      </h2>

      <div className="p4-form" style={{ position: "absolute", left: FORM_RIGHT, top: 220, width: 740 }}>
        {FIELDS.map((f) => (
          <div key={f.k} className="p4-row" style={{ position: "relative", padding: "24px 0 26px" }}>
            <div className="p4-rule" style={{ position: "absolute", left: 0, right: 0, top: 0, height: 1, background: "var(--p-line-2)" }} />
            <div className="p-dim" style={{ fontSize: 21, fontWeight: 500 }}>
              {f.k}
            </div>
            {Array.isArray(f.v) ? (
              <div style={{ display: "flex", gap: 12, marginTop: 14 }}>
                {f.v.map((c) => (
                  <span key={c} className="p-chip p4-chip">
                    {c}
                  </span>
                ))}
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "baseline", gap: 20, marginTop: 8 }}>
                <span style={{ fontSize: 38, fontWeight: 500, letterSpacing: "-0.02em" }}>{f.v}</span>
                {f.note && (
                  <span className="p4-tag p-accent" style={{ fontSize: 21, fontWeight: 500 }}>
                    {f.note}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
        <div className="p4-row p-faint" style={{ fontSize: 18, marginTop: 4 }}>
          Beispielunternehmen
        </div>
      </div>

      <div className="p4-link" style={{ position: "absolute", left: 900, top: 548, width: 120, height: 2, background: "var(--p-accent)" }} />
      <div className="p4-ai" style={{ position: "absolute", left: 1060, top: 214, width: 740 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
          <span className="p-h3">KI-Profil</span>
          <span className="p-mono p-accent" style={{ fontSize: 20 }}>
            Gemini · Structured Output
          </span>
        </div>
        <div style={{ marginTop: 28, display: "grid", gap: 0 }}>
          {PROFILE.map((p) => (
            <div key={p.k} className="p4-prow" style={{ borderTop: "1px solid var(--p-line)", padding: "16px 0 18px", display: "grid", gridTemplateColumns: "230px 1fr", gap: 20, alignItems: "baseline" }}>
              <span className="p-mono p-faint" style={{ fontSize: 20 }}>
                {p.k}
              </span>
              <span style={{ fontSize: 27, lineHeight: 1.3, fontWeight: 500, color: p.accent ? "var(--p-accent)" : undefined }}>{p.v}</span>
            </div>
          ))}
        </div>
        <div className="p4-cap p-dim" style={{ fontSize: 24, marginTop: 26, lineHeight: 1.4 }}>
          Nur aus diesen Angaben. Nichts wird erfunden – was fehlt, steht unter <span className="p-mono p-accent">unknowns</span>.
        </div>
      </div>
    </div>
  );
}
