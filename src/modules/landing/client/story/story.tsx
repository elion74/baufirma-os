"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useRef, useState } from "react";
import { cn } from "@/shared/lib/utils";
import { CHAPTERS, EXAMPLE_TENDERS, WEIGHTS } from "./content";
import { MapPreview } from "./map-preview";
import { Stage } from "./stage";

gsap.registerPlugin(ScrollTrigger, useGSAP);
ScrollTrigger.config({ ignoreMobileResize: true });

/** Desktop-Story: fixierte Bühne hinter vier Kapiteln, ein Scrub-Progress 0..1. */
export default function Story() {
  const root = useRef<HTMLDivElement>(null);
  const [progress] = useState(() => ({ current: 0 }));
  const [active, setActive] = useState(0);
  const [railOn, setRailOn] = useState(false);

  useGSAP(
    () => {
      const el = root.current!;
      // Gesamtfortschritt (geglättet über scrub: 1)
      gsap.to(progress, {
        current: 1,
        ease: "none",
        scrollTrigger: {
          trigger: el,
          start: "top top",
          end: "bottom bottom",
          scrub: 1,
          onToggle: (s) => setRailOn(s.isActive),
        },
      });

      const sections = gsap.utils.toArray<HTMLElement>("[data-chapter]", el);
      sections.forEach((sec, i) => {
        ScrollTrigger.create({
          trigger: sec,
          start: "top 55%",
          end: "bottom 55%",
          onToggle: (s) => s.isActive && setActive(i),
        });
        const tl = gsap.timeline({
          scrollTrigger: { trigger: sec, start: i === 0 ? "top bottom" : "top 85%", toggleActions: "play none none reverse" },
        });
        const add = (sel: string, vars: gsap.TweenVars, at: number) => {
          const nodes = sec.querySelectorAll(sel);
          if (nodes.length) tl.from(nodes, vars, at);
        };
        add("[data-rule]", { scaleX: 0, transformOrigin: "0 50%", duration: 0.7, ease: "power2.out", stagger: 0.06 }, 0);
        add("[data-type]", { clipPath: "inset(0 100% 0 0)", duration: 0.55, ease: "steps(22)", stagger: 0.1 }, 0.05);
        add("[data-fade]", { opacity: 0, y: 14, duration: 0.55, ease: "power2.out", stagger: 0.07 }, 0.15);
        add("[data-bar]", { scaleX: 0, transformOrigin: "0 50%", duration: 0.8, ease: "power2.out", stagger: 0.07 }, 0.25);
        sec.querySelectorAll<HTMLElement>("[data-count]").forEach((n, k) => {
          const target = Number(n.dataset.count);
          const o = { v: 0 };
          tl.to(
            o,
            {
              v: target,
              duration: 0.9,
              ease: "power2.out",
              onUpdate: () => {
                n.textContent = String(Math.round(o.v));
              },
            },
            0.25 + k * 0.07,
          );
        });
      });

      // Blueprint-Wipe vor dem CTA
      const last = sections[sections.length - 1];
      if (last) {
        // Szene erreicht ihre Planansicht bei p≈0.87 (Kapitel 04 bei −35 %); erst danach scannt der Wipe darüber
        const wipe = { trigger: last, start: "top -40%", end: "top -82%", scrub: 0.6 };
        gsap.fromTo("[data-wipe]", { clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)", ease: "none", scrollTrigger: wipe });
        gsap.fromTo("[data-scan]", { top: "0%", opacity: 1 }, { top: "100%", ease: "none", scrollTrigger: wipe });
        gsap.fromTo(
          "[data-preview]",
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0, ease: "power2.out", scrollTrigger: { trigger: last, start: "top -66%", end: "top -96%", scrub: 0.6 } },
        );
      }
    },
    { scope: root },
  );

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div ref={root} className="bg-night text-chalk relative">
      {/* Bühne: sticky, nicht gepinnt – läuft nach dem letzten Kapitel aus dem Bild */}
      <div className="sticky top-0 -mb-[100svh] h-svh overflow-hidden">
        <Stage progress={progress} />
        <div data-wipe className="bg-night bg-plan-grid-dark absolute inset-0" style={{ clipPath: "inset(0 0 100% 0)" }}>
          <div className="absolute inset-y-0 right-[8rem] left-[46vw] flex items-center">
            <div data-preview className="w-full max-w-[44rem] opacity-0">
              <MapPreview />
              <p className="mt-3 font-mono text-[0.6875rem] text-[#6b747c]">
                Beispielansicht · so sieht Ihre Chancen-Liste nach der Analyse aus
              </p>
            </div>
          </div>
        </div>
        <div data-scan className="bg-mark pointer-events-none absolute inset-x-0 h-px opacity-0 shadow-[0_0_0_1px_rgb(224_19_122/0.25)]" />
      </div>

      {/* Kapitel-Schiene */}
      <nav
        aria-label="Kapitel"
        className={cn(
          "fixed top-1/2 right-5 z-40 -translate-y-1/2 transition-opacity duration-300",
          railOn ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <ol className="relative flex flex-col gap-6 py-2">
          <span className="absolute top-0 right-[5px] bottom-0 w-px bg-[#3a3f44]" aria-hidden />
          {CHAPTERS.map((c, i) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => go(c.id)}
                aria-current={active === i ? "step" : undefined}
                className="group relative flex items-center gap-3"
              >
                <span
                  className={cn(
                    "font-mono text-[0.6875rem] tracking-[0.08em] transition-colors",
                    active === i ? "text-chalk" : "text-[#6b747c] group-hover:text-[#c9c5bb]",
                  )}
                >
                  <span className={cn("mr-2 opacity-0 transition-opacity group-hover:opacity-100", active === i && "opacity-100")}>
                    {c.short.toUpperCase()}
                  </span>
                  {c.code}
                </span>
                <span
                  className={cn(
                    "relative size-[11px] rounded-full border transition-colors",
                    active === i ? "border-mark bg-mark" : "border-[#6b747c] bg-night",
                  )}
                />
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <Chapter id="kapitel-01" code="01" kicker="Signal" title="Jede Baustelle beginnt als Linie." hero>
        <p data-fade className="text-lg leading-relaxed text-[#c9c5bb]">
          Bevor ein Bagger anrückt, gibt es eine Bekanntmachung. Foresight liest öffentliche Ausschreibungen aus TED und
          verortet jede einzelne als Messpunkt auf dem Plan.
        </p>
        <Sheet
          rows={[
            ["Quelle", "TED · Amt für Veröffentlichungen der EU"],
            ["Erfasst", "Titel · Auftraggeber · CPV · Ort · Frist"],
            ["Ergebnis", "Messpunkt mit Koordinate"],
          ]}
        />
      </Chapter>

      <Chapter id="kapitel-02" code="02" kicker="Baustelle" title="Vom Signal zur Baustelle.">
        <p data-fade className="text-lg leading-relaxed text-[#c9c5bb]">
          Aus CPV-Codes, Leistungsort und Frist wird ein konkretes Bild: was gebaut wird, wo, und bis wann ein Angebot
          vorliegen muss.
        </p>
        <Sheet
          label="Beispiel"
          rows={[
            ["Bauvorhaben", EXAMPLE_TENDERS[0]!.title],
            ["Auftraggeber", EXAMPLE_TENDERS[0]!.buyer],
            ["CPV", `${EXAMPLE_TENDERS[0]!.cpv} · ${EXAMPLE_TENDERS[0]!.cpvLabel}`],
            ["Angebotsfrist", EXAMPLE_TENDERS[0]!.deadline],
          ]}
        />
      </Chapter>

      <Chapter id="kapitel-03" code="03" kicker="Matching" title="Intelligenz verbindet.">
        <p data-fade className="text-lg leading-relaxed text-[#c9c5bb]">
          Regeln filtern zuerst nach Region und Leistung. Ein Sprachmodell bewertet nur die verbleibenden Kandidaten –
          mit Begründung und Risiken, nicht als Blackbox-Zahl.
        </p>
        <div data-fade className="mt-7">
          <div className="flex items-baseline justify-between">
            <span className="label-mono text-chalk">Gewichtung des Scores</span>
            <span className="label-mono text-mark">vorläufig</span>
          </div>
          <div data-rule className="mt-2.5 h-px bg-[#3a3f44]" />
          <ul className="mt-1">
            {WEIGHTS.map((w) => (
              <li key={w.key} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3 border-b border-[#2e3236] py-2.5">
                <span className="text-[0.9375rem]">{w.label}</span>
                <span className="h-[3px] bg-[#26292d]">
                  <span data-bar className="bg-chalk block h-full" style={{ width: `${w.value * 2.5}%` }} />
                </span>
                <span className="font-display text-right text-xl font-semibold tabular">
                  <span data-count={w.value}>{w.value}</span>
                  <span className="ml-0.5 text-sm text-[#9aa2a9]">%</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 font-mono text-[0.6875rem] leading-relaxed text-[#9aa2a9]">
            Ausgangspunkt, nicht validiert. Die Gewichtung wird mit echten Ergebnissen nachjustiert.
          </p>
        </div>
      </Chapter>

      <Chapter id="kapitel-04" code="04" kicker="Projekt" title="Ihr nächstes Projekt.">
        <p data-fade className="text-lg leading-relaxed text-[#c9c5bb]">
          Geben Sie Name, Standort und Leistungen Ihres Unternehmens ein. In etwa einer Minute sehen Sie passende
          Ausschreibungen auf Karte und Liste – mit Begründung, Risiken und Frist.
        </p>
        <div data-fade className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/join"
            className="bg-mark inline-flex h-12 items-center rounded-[3px] px-6 text-base font-medium text-white transition-colors hover:bg-[#c4106b]"
          >
            Unternehmen analysieren
          </Link>
          <Link
            href="/present"
            className="inline-flex h-12 items-center rounded-[3px] border border-[#3a3f44] px-6 text-base transition-colors hover:border-[#9aa2a9]"
          >
            Live-Präsentation
          </Link>
        </div>
        <p data-fade className="mt-4 font-mono text-[0.6875rem] text-[#6b747c]">
          Keine Registrierung · Demo-Session · Daten aus TED
        </p>
      </Chapter>
    </div>
  );
}

/**
 * Kapitelhöhen so gewählt, dass die Kapitelgrenzen exakt CHAPTER_RANGES treffen:
 * Scrollweg = Summe − 100svh = 500svh → 01: 0–0.25, 02: 0.25–0.55, 03: 0.55–0.8, 04: 0.8–1.
 */
const HEIGHTS: Record<string, string> = { "01": "h-[125svh]", "02": "h-[150svh]", "03": "h-[125svh]", "04": "h-[200svh]" };

function Chapter({
  id,
  code,
  kicker,
  title,
  hero,
  children,
}: {
  id: string;
  code: string;
  kicker: string;
  title: string;
  hero?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      data-chapter
      className={cn("relative z-10", HEIGHTS[code])}
      aria-labelledby={`${id}-t`}
    >
      <div
        className={cn(
          "sticky w-[min(32rem,38vw)]",
          hero ? "top-[22svh]" : "top-[18svh]",
          "ml-[max(2rem,calc((100vw-1600px)/2+2rem))] xl:ml-[max(4rem,calc((100vw-1600px)/2+4rem))]",
        )}
      >
        <div className="border border-[#d3cfc6]/20 bg-[#111315]/[0.96] p-7 xl:p-8">
          <div className="flex items-baseline justify-between gap-4">
            <span data-type className="label-mono text-mark inline-block whitespace-nowrap">
              Kapitel {code} · {kicker}
            </span>
            <span className="label-mono text-[#6b747c]">Blatt {code} / 04</span>
          </div>
          <div data-rule className="mt-3 h-px bg-[#3a3f44]" />
          <h2
            id={`${id}-t`}
            data-fade
            className={cn(
              "font-display mt-6 leading-[0.92] font-semibold tracking-tight",
              hero ? "text-6xl xl:text-7xl" : "text-5xl xl:text-6xl",
            )}
          >
            {title}
          </h2>
          <div className="mt-5">{children}</div>
        </div>
        {hero && (
          <p className="mt-6 flex items-center gap-3 font-mono text-[0.6875rem] tracking-[0.08em] text-[#6b747c] uppercase">
            <span className="block h-8 w-px bg-[#3a3f44]" /> Scrollen
          </p>
        )}
      </div>
    </section>
  );
}

function Sheet({ rows, label }: { rows: [string, string][]; label?: string }) {
  return (
    <div data-fade className="mt-7 border border-[#3a3f44]">
      {label && (
        <div className="border-b border-[#3a3f44] px-3 py-1.5">
          <span className="label-mono text-[#9aa2a9]">{label}</span>
        </div>
      )}
      {rows.map(([k, v], i) => (
        <div key={k} className={cn("grid grid-cols-[7.5rem_1fr] gap-3 px-3 py-2", i > 0 && "border-t border-[#2e3236]")}>
          <span className="pt-0.5 font-mono text-[0.625rem] tracking-[0.1em] text-[#6b747c] uppercase">{k}</span>
          <span className="text-[0.9375rem]">{v}</span>
        </div>
      ))}
    </div>
  );
}
