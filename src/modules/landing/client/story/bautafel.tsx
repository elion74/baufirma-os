"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/shared/lib/utils";
import { EXAMPLE_TENDERS, WEIGHTS } from "./content";
import { SurveyMark } from "./marks";

const FLAP_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789";

/** Split-Flap-Text: Zeichen „klappen“ von links nach rechts in den neuen Wert. */
function FlapText({ value, className, cells }: { value: string; className?: string; cells?: boolean }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      const t = setTimeout(() => setShown(value), 0);
      return () => clearTimeout(t);
    }
    let frame = 0;
    const total = value.length + 8;
    const id = setInterval(() => {
      frame++;
      setShown(
        value
          .split("")
          .map((ch, i) =>
            ch === " " || i < frame - 6 ? ch : i < frame ? FLAP_CHARS[(i * 7 + frame * 3) % FLAP_CHARS.length] : ch,
          )
          .join(""),
      );
      if (frame >= total) clearInterval(id);
    }, 28);
    return () => clearInterval(id);
  }, [value]);

  if (cells) {
    return (
      <span className={cn("inline-flex gap-[3px]", className)} aria-label={value}>
        {shown.split("").map((c, i) => (
          <span
            key={i}
            aria-hidden
            className="relative grid h-8 w-[1.35rem] place-items-center rounded-[2px] bg-[#1c1f22] font-mono text-base text-chalk after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-black/60"
          >
            {c}
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className={className} aria-label={value}>
      <span aria-hidden>{shown}</span>
    </span>
  );
}

/** Mobile / Reduced-Motion / ohne WebGL: typografische Bautafel mit Split-Flap-Ticker. */
export function Bautafel() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setI((x) => (x + 1) % EXAMPLE_TENDERS.length), 4200);
    return () => clearInterval(id);
  }, [paused]);
  const t = EXAMPLE_TENDERS[i]!;

  return (
    <div className="bg-night text-chalk bg-plan-grid-dark">
      <section className="mx-auto max-w-xl px-4 pt-24 pb-12">
        <p className="label-mono text-mark">Jede Baustelle beginnt als Linie</p>
        <h1 className="font-display mt-3 text-[2.75rem] leading-[0.95] font-semibold tracking-tight">
          Öffentliche Bauausschreibungen, bewertet für Ihr Unternehmen.
        </h1>
        <p className="mt-4 text-[1.0625rem] leading-relaxed text-[#c9c5bb]">
          Foresight liest Bekanntmachungen aus TED, gleicht sie mit Ihren Leistungen und Ihrem Standort ab und zeigt,
          welche sich lohnen – mit Begründung.
        </p>

        {/* Bautafel */}
        <figure
          className="mt-9 rounded-[3px] border border-[#3a3f44] bg-[#16181a] p-1.5"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="border border-[#2e3236]">
            <div className="flex items-center justify-between gap-3 border-b border-[#2e3236] px-3 py-2.5">
              <span className="flex items-center gap-2">
                <SurveyMark className="text-mark size-4" />
                <span className="label-mono text-chalk">Bautafel</span>
              </span>
              <span className="label-mono text-[#6b747c]">Beispiel {i + 1} / {EXAMPLE_TENDERS.length}</span>
            </div>
            <dl aria-live="polite" aria-atomic="true">
              <Row label="Bauvorhaben">
                <FlapText value={t.title} className="font-display block min-h-[3.75rem] text-[1.6rem] leading-[1.05] font-semibold" />
              </Row>
              <Row label="Auftraggeber">
                <FlapText value={t.buyer} className="text-[0.9375rem]" />
              </Row>
              <div className="grid grid-cols-2">
                <Row label="Ort">
                  <FlapText value={t.place} className="font-mono text-sm" />
                </Row>
                <Row label="Angebotsfrist" className="border-l border-[#2e3236]">
                  <FlapText value={t.deadline} className="font-mono text-sm tabular" />
                </Row>
              </div>
              <Row label={`CPV · ${t.cpvLabel}`}>
                <FlapText value={t.cpv} cells />
              </Row>
            </dl>
          </div>
          <figcaption className="px-1.5 pt-2 pb-0.5 font-mono text-[0.6875rem] text-[#6b747c]">
            Beispiele, angelehnt an TED-Bekanntmachungen
          </figcaption>
        </figure>

        <ol className="mt-12 space-y-0">
          <Step code="01" title="Signal">
            Neue Bekanntmachungen aus TED werden importiert und als Messpunkt verortet: Titel, Auftraggeber, CPV, Ort,
            Frist.
          </Step>
          <Step code="02" title="Bewertung">
            Regeln filtern vor, ein Sprachmodell bewertet die Kandidaten. Vorläufige Gewichtung:
            <span className="mt-3 grid grid-cols-5 gap-1.5">
              {WEIGHTS.map((w) => (
                <span key={w.key} className="block">
                  <span className="bg-chalk/80 block h-1" style={{ width: `${Math.max(12, w.value * 2.5)}%` }} />
                  <span className="mt-1.5 block font-mono text-[0.6875rem] text-chalk">{w.value} %</span>
                  <span className="block truncate font-mono text-[0.625rem] text-[#9aa2a9]">{w.label}</span>
                </span>
              ))}
            </span>
          </Step>
          <Step code="03" title="Akquise">
            Passende Ausschreibungen landen auf Karte und Liste – mit Begründung, Risiken und Frist. Übernehmen Sie sie
            in Ihre Akquise-Pipeline.
          </Step>
        </ol>

        <div className="mt-10 flex flex-col gap-2.5">
          <Link
            href="/join"
            className="bg-mark inline-flex h-12 items-center justify-center rounded-[3px] text-base font-medium text-white"
          >
            Unternehmen analysieren
          </Link>
          <Link
            href="/present"
            className="inline-flex h-12 items-center justify-center rounded-[3px] border border-[#3a3f44] text-base"
          >
            Live-Präsentation ansehen
          </Link>
          <p className="mt-1 text-center font-mono text-[0.6875rem] text-[#6b747c]">Etwa 60 Sekunden · keine Registrierung</p>
        </div>
      </section>
    </div>
  );
}

function Row({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("border-b border-[#2e3236] px-3 py-2.5 last:border-b-0", className)}>
      <dt className="truncate font-mono text-[0.5625rem] tracking-[0.1em] text-[#6b747c] uppercase">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

function Step({ code, title, children }: { code: string; title: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[2.5rem_1fr] gap-2 border-t border-[#2e3236] py-5">
      <span className="text-mark font-mono text-xs">{code}</span>
      <div>
        <p className="font-display text-2xl font-semibold">{title}</p>
        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-[#c9c5bb]">{children}</p>
      </div>
    </li>
  );
}
