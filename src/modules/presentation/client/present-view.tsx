"use client";

import { useEffect, useMemo, useState } from "react";
import type { PublicStats } from "@/shared/view-models/presentation";
import { cn } from "@/shared/lib/utils";
import { FlapNumber } from "./flap-counter";
import { computeLayout } from "./layout";
import { PlanNetwork } from "./plan-network";
import { PresentMobile } from "./present-mobile";
import { SurveyMark } from "./survey-mark";
import {
  fmtTime,
  useDataMode,
  useLiveStats,
  useReducedMotion,
  useViewport,
  type Arrival,
} from "./use-live-stats";
import { s } from "./present-classes";

export const JOIN_URL_LABEL = "foresight.maximwerner.de/join";

/* ── Spotlight-Takt: alle 15 s für 9 s ─────────────────────── */
const SPOT_EVERY = 15;
const SPOT_FOR = 9;
const SPOT_FIRST = 8;

function useSpotlightCycle(enabled: boolean) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setSec((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [enabled]);
  if (!enabled || sec < SPOT_FIRST) return null;
  const t = sec - SPOT_FIRST;
  return t % SPOT_EVERY < SPOT_FOR ? Math.floor(t / SPOT_EVERY) : null;
}

export type SpotlightInfo = {
  id: string;
  no: number;
  title: string;
  region: string | null;
  companies: { key: string; label: string }[];
  count: number;
};

export function rankSpotlights(stats: PublicStats | undefined) {
  if (!stats) return [];
  const deg = new Map<string, Set<string>>();
  for (const e of stats.edges) {
    const set = deg.get(e.tenderId) ?? new Set<string>();
    set.add(e.companyAnonId);
    deg.set(e.tenderId, set);
  }
  return stats.tenderNodes
    .map((t) => ({ t, n: deg.get(t.id)?.size ?? 0 }))
    .filter((x) => x.n >= 2)
    .sort((a, b) => b.n - a.n || a.t.id.localeCompare(b.t.id))
    .slice(0, 8)
    .map((x) => x.t.id);
}

function describeSpotlight(
  stats: PublicStats,
  id: string,
  no: number,
): SpotlightInfo | null {
  const t = stats.tenderNodes.find((x) => x.id === id);
  if (!t) return null;
  const ids = new Set(
    stats.edges.filter((e) => e.tenderId === id).map((e) => e.companyAnonId),
  );
  const groups = new Map<string, number>();
  for (const c of stats.companyNodes) {
    if (!ids.has(c.anonId)) continue;
    const label = `${c.serviceClass ?? "Bauleistung"} · ${c.bundesland ?? "Region offen"}`;
    groups.set(label, (groups.get(label) ?? 0) + 1);
  }
  return {
    id,
    no,
    title: t.title,
    region: t.region,
    count: ids.size,
    companies: [...groups.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([label, n]) => ({
        key: label,
        label: n > 1 ? `${n}× ${label}` : label,
      })),
  };
}

export function PresentView() {
  const vp = useViewport();
  if (!vp) return <div className="bg-night fixed inset-0" />;
  if (vp.w < 900 || vp.h < 520) return <PresentMobile />;
  return <BeamerStage vp={vp} />;
}

function BeamerStage({ vp }: { vp: { w: number; h: number } }) {
  const { data, offline, updatedAt, arrivals } = useLiveStats();
  const reduced = useReducedMotion();
  const layout = useMemo(() => (data ? computeLayout(data) : null), [data]);
  const ranking = useMemo(() => rankSpotlights(data), [data]);
  const cycle = useSpotlightCycle(ranking.length > 0);
  const spotId =
    cycle !== null && ranking.length ? ranking[cycle % ranking.length] : null;
  const spotNo = layout?.tenders.find((t) => t.id === spotId)?.no ?? 0;
  const spot = data && spotId ? describeSpotlight(data, spotId, spotNo) : null;

  const scale = Math.min(vp.w / 1920, vp.h / 1080);
  const center = !data
    ? null
    : spot
      ? {
          value: String(spot.count),
          label: "passende Unternehmen",
          accent: true,
        }
      : {
          value: String(data.companies),
          label:
            data.companies === 0
              ? "QR scannen · los geht’s"
              : "Unternehmen im Plan",
          accent: false,
        };

  return (
    <div className="dark bg-night text-chalk fixed inset-0 overflow-hidden">
      <div
        className="absolute top-1/2 left-1/2 grid h-[1080px] w-[1920px] grid-rows-[104px_1fr_80px]"
        style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        <Header offline={offline} updatedAt={updatedAt} data={data} />

        <main className="grid min-h-0 grid-cols-[1248px_1fr]">
          {/* Plan */}
          <section className="relative min-h-0" aria-label="Live-Plan">
            <PlanNetwork
              layout={layout}
              fresh={arrivals.fresh}
              spotlightId={spot?.id ?? null}
              reduced={reduced}
              loading={!data}
              center={center}
            />
            <PlanCaption spot={spot} />
            <FreshBanner fresh={arrivals.fresh} />
            <Legend />
          </section>

          {/* Rechte Spalte */}
          <aside className="border-chalk/15 flex min-h-0 flex-col border-l px-14 pt-9 pb-8">
            <JoinBlock />
            <Counters data={data} />
          </aside>
        </main>

        <Ticker data={data} />
      </div>
    </div>
  );
}

function Header({
  offline,
  updatedAt,
  data,
}: {
  offline: boolean;
  updatedAt: number;
  data: PublicStats | undefined;
}) {
  const mode = useDataMode();
  return (
    <header className="border-chalk/15 flex items-center justify-between gap-8 border-b px-14">
      <div className="flex min-w-0 items-center gap-5">
        <SurveyMark className="text-chalk size-10 shrink-0" />
        <span className="font-display text-[44px] leading-none font-semibold tracking-tight">
          Foresight
        </span>
        <span className="bg-chalk/30 mx-3 h-10 w-px shrink-0" />
        {/* Eine klare Schlagzeile des Live-Zustands */}
        <p className="font-display truncate text-[46px] leading-none font-semibold tabular-nums">
          {data ? (
            <>
              {data.companies} Unternehmen
              <span className="text-chalk/45 mx-3">·</span>
              {data.scoredMatches} Treffer
              <span className="text-chalk/45 mx-3">·</span>
              {data.tenders} Ausschreibungen
            </>
          ) : (
            <span className="text-chalk/75">Der Plan wird aufgebaut …</span>
          )}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-6 font-mono text-[20px] tracking-[0.08em] uppercase">
        {mode !== "live" && (
          <span className="border-chalk/40 text-chalk/80 rounded-[3px] border px-2.5 py-1 text-[16px] tracking-[0.1em]">
            Demo-Daten
          </span>
        )}
        {offline ? (
          <span className="flex max-w-[560px] items-center gap-3 text-[18px] leading-tight text-[#e8a317]">
            <span className="size-3 shrink-0 rounded-full bg-[#e8a317]" />
            Letzte Aktualisierung {updatedAt ? fmtTime(updatedAt) : "–"} ·
            Verbindung wird wiederhergestellt
          </span>
        ) : (
          <span className="text-chalk/85 flex items-center gap-3">
            <span className={cn("bg-mark size-3 rounded-full", s.liveDot)} />
            Live · {updatedAt ? fmtTime(updatedAt) : "–"}
          </span>
        )}
      </div>
    </header>
  );
}

function PlanCaption({ spot }: { spot: SpotlightInfo | null }) {
  if (spot) {
    return (
      <div
        key={spot.id}
        className={cn("absolute top-9 left-14 w-[360px]", s.riseIn)}
      >
        <p className="text-mark font-mono text-[20px] tracking-[0.12em] uppercase">
          Spotlight · Projekt {String(spot.no).padStart(2, "0")}
        </p>
        {spot.region && (
          <p className="text-chalk/80 mt-1 font-mono text-[20px] tracking-[0.08em] uppercase">
            {spot.region}
          </p>
        )}
        <h2
          className="font-display mt-3 line-clamp-5 text-[44px] leading-[1.02] font-semibold text-balance hyphens-auto"
          lang="de"
        >
          {spot.title}
        </h2>
        <p className="text-chalk/90 mt-4 text-[24px] leading-snug">
          <span className="text-mark font-semibold">
            {spot.count} unterschiedliche Unternehmen
          </span>{" "}
          passen zu diesem Projekt
        </p>
        <ul className="mt-4 flex flex-col gap-2">
          {spot.companies.slice(0, 4).map((c) => (
            <li
              key={c.key}
              className="text-chalk/85 border-chalk/50 border-l-2 pl-3 text-[20px] leading-tight"
            >
              {c.label}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className={cn("absolute top-9 left-14 w-[360px]", s.fadeIn)}>
      <p className="text-chalk/75 font-mono text-[20px] tracking-[0.12em] uppercase">
        So liest man den Plan
      </p>
      <p className="font-display mt-3 text-[38px] leading-[1.08] font-semibold">
        Jeder Punkt ist ein Unternehmen aus dem Saal.
      </p>
      <p className="text-chalk/80 mt-4 text-[24px] leading-snug">
        Linien führen zu den öffentlichen Ausschreibungen im inneren Ring, die
        zu ihm passen.
      </p>
    </div>
  );
}

function FreshBanner({ fresh }: { fresh: Arrival[] }) {
  const a = fresh[0];
  if (!a) return null;
  return (
    <div
      key={a.anonId}
      className={cn("absolute bottom-[150px] left-14 w-[360px]", s.callout)}
    >
      <p className="text-mark flex items-center gap-3 font-mono text-[20px] tracking-[0.12em] uppercase">
        <span className="bg-mark size-3 rounded-full" />
        Gerade gescannt{fresh.length > 1 ? ` · +${fresh.length - 1}` : ""}
      </p>
      <p className="font-display mt-2 text-[44px] leading-[1.02] font-semibold">
        <span className="text-mark">Neu</span> ·{" "}
        {a.serviceClass ?? "Bauleistung"}
        <br />
        <span className="text-chalk/85">{a.bundesland ?? "Region offen"}</span>
      </p>
    </div>
  );
}

function Legend() {
  return (
    <ul className="text-chalk/80 absolute bottom-8 left-14 grid w-[380px] grid-cols-2 gap-x-6 gap-y-3 text-[20px]">
      <li className="flex items-center gap-3">
        <svg viewBox="-12 -12 24 24" className="size-6 shrink-0" aria-hidden>
          <circle r="8" fill="#111315" stroke="#F2EFE6" strokeWidth="2.2" />
          <circle r="2.2" fill="#F2EFE6" />
        </svg>
        Unternehmen
      </li>
      <li className="flex items-center gap-3">
        <svg viewBox="-12 -12 24 24" className="size-6 shrink-0" aria-hidden>
          <rect
            x="-7"
            y="-7"
            width="14"
            height="14"
            fill="#111315"
            stroke="#F2EFE6"
            strokeWidth="2.2"
          />
        </svg>
        Ausschreibung
      </li>
      <li className="flex items-center gap-3">
        <span className="bg-mark h-[3px] w-7 shrink-0" />
        Top-Treffer
      </li>
      <li className="flex items-center gap-3">
        <span className="bg-chalk/60 h-[2px] w-7 shrink-0" />
        Treffer
      </li>
    </ul>
  );
}

function JoinBlock() {
  return (
    <div>
      <div className="flex items-start gap-8">
        <div className="shrink-0 rounded-[4px] bg-white p-3.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- statisches SVG */}
          <img
            src="/qr-join.svg"
            alt={`QR-Code: ${JOIN_URL_LABEL}`}
            width={232}
            height={232}
            className="block size-[232px]"
          />
        </div>
        <div className="pt-1">
          <p className="text-chalk/75 font-mono text-[20px] tracking-[0.12em] uppercase">
            Mitmachen
          </p>
          <ol className="font-display mt-3 space-y-1.5 text-[36px] leading-[1.05] font-semibold whitespace-nowrap">
            <li>
              <span className="text-chalk/55 mr-2 tabular-nums">1</span>Scannen
            </li>
            <li>
              <span className="text-chalk/55 mr-2 tabular-nums">2</span>
              Unternehmen wählen
            </li>
            <li>
              <span className="text-chalk/55 mr-2 tabular-nums">3</span>Live
              mitverfolgen
            </li>
          </ol>
        </div>
      </div>
      <p className="font-display text-chalk mt-5 text-[38px] leading-none font-semibold tracking-tight">
        foresight.maximwerner.de<span className="text-chalk/70">/join</span>
      </p>
    </div>
  );
}

function Counter({
  label,
  value,
  digits,
  suffix,
  size = "lg",
}: {
  label: string;
  value: number | null;
  digits: number;
  suffix?: React.ReactNode;
  size?: "xl" | "lg";
}) {
  return (
    <div>
      <p className="text-chalk/80 mb-2.5 font-mono text-[19px] tracking-[0.06em] uppercase">
        {label}
      </p>
      <div className="flex items-end gap-3">
        <FlapNumber value={value} digits={digits} size={size} />
        {suffix}
      </div>
    </div>
  );
}

function Counters({ data }: { data: PublicStats | undefined }) {
  return (
    <div className="border-chalk/15 mt-7 border-t pt-6">
      <Counter
        label="Teilnehmer live"
        size="xl"
        value={data?.activeSessions ?? null}
        digits={3}
        suffix={
          <span className="font-display text-chalk/70 pb-2 text-[44px] leading-none font-semibold">
            / {data?.maxActiveSessions ?? "–"}
          </span>
        }
      />
      <div className="mt-5 grid grid-cols-2 gap-x-8 gap-y-5">
        <Counter
          label="Unternehmen"
          value={data?.companies ?? null}
          digits={3}
        />
        <Counter
          label="Ausschreibungen"
          value={data?.tenders ?? null}
          digits={3}
        />
        <Counter
          label="Treffer"
          value={data?.scoredMatches ?? null}
          digits={4}
        />
        <Counter
          label="Übernommen"
          value={data?.opportunities ?? null}
          digits={3}
        />
      </div>
    </div>
  );
}

function Ticker({ data }: { data: PublicStats | undefined }) {
  const items = data?.tenderNodes ?? [];
  const dur = Math.max(
    60,
    items.reduce((n, t) => n + t.title.length + 20, 0) / 9,
  );
  return (
    <footer className="border-chalk/15 flex items-stretch overflow-hidden border-t">
      <div className="border-chalk/15 text-chalk flex shrink-0 items-center border-r px-8 font-mono text-[20px] font-medium tracking-[0.12em] uppercase">
        TED · Ausschreibungen
      </div>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        {items.length > 0 && (
          <div
            className={cn("flex h-full w-max items-center", s.marquee)}
            style={{ ["--dur" as string]: `${dur}s` }}
          >
            {[0, 1].map((rep) => (
              <ul
                key={rep}
                className="flex items-center"
                aria-hidden={rep === 1}
              >
                {items.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center gap-4 pl-10 text-[26px] whitespace-nowrap"
                  >
                    <span className="text-chalk">{t.title}</span>
                    {t.region && (
                      <span className="text-chalk/70 font-mono text-[20px] tracking-[0.06em] uppercase">
                        {t.region}
                      </span>
                    )}
                    <span className="bg-chalk/50 ml-6 size-2.5 rotate-45" />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        )}
        <div className="from-night pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r to-transparent" />
        <div className="from-night pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l to-transparent" />
      </div>
    </footer>
  );
}
