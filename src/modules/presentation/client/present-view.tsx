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
  useClock,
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
        className="absolute top-1/2 left-1/2 grid h-[1080px] w-[1920px] grid-rows-[96px_1fr_76px]"
        style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        <Header offline={offline} updatedAt={updatedAt} />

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
            <PlanCaption spot={spot} data={data} />
            <FreshBanner fresh={arrivals.fresh} />
            <Legend />
          </section>

          {/* Rechte Spalte */}
          <aside className="border-chalk/10 flex min-h-0 flex-col border-l px-14 pt-10 pb-8">
            <JoinBlock reduced={reduced} />
            <Counters data={data} />
            <ArrivalLog log={arrivals.log} />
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
}: {
  offline: boolean;
  updatedAt: number;
}) {
  const now = useClock();
  return (
    <header className="border-chalk/10 flex items-center justify-between border-b px-14">
      <div className="flex items-center gap-5">
        <SurveyMark className="text-mark size-10" />
        <span className="font-display text-[44px] leading-none font-semibold tracking-tight">
          Foresight
        </span>
        <span className="bg-chalk/20 mx-3 h-9 w-px" />
        <span className="font-display text-chalk/80 text-[34px] leading-none font-medium">
          Der Plan wächst
        </span>
      </div>
      <div className="flex items-center gap-8 font-mono text-[15px] tracking-[0.12em] uppercase">
        {offline ? (
          <span className="flex items-center gap-3 text-[#e8a317]">
            <span className="size-2.5 rounded-full bg-[#e8a317]" />
            Letzte Aktualisierung {updatedAt ? fmtTime(updatedAt) : "–"} ·
            Verbindung wird wiederhergestellt
          </span>
        ) : (
          <span className="text-chalk/70 flex items-center gap-3">
            <span className={cn("bg-mark size-2.5 rounded-full", s.liveDot)} />
            Live · Stand {updatedAt ? fmtTime(updatedAt) : "–"}
          </span>
        )}
        <span className="text-chalk/40">
          Blatt 01 · {now ? fmtTime(now).slice(0, 5) : "--:--"}
        </span>
      </div>
    </header>
  );
}

function PlanCaption({
  spot,
  data,
}: {
  spot: SpotlightInfo | null;
  data: PublicStats | undefined;
}) {
  if (spot) {
    return (
      <div
        key={spot.id}
        className={cn("absolute top-9 left-14 w-[350px]", s.riseIn)}
      >
        <p className="text-mark font-mono text-[15px] tracking-[0.16em] uppercase">
          Spotlight · Projekt {String(spot.no).padStart(2, "0")}
          {spot.region ? ` · ${spot.region}` : ""}
        </p>
        <h2
          className="font-display mt-3 line-clamp-5 text-[42px] leading-[1.02] font-semibold text-balance hyphens-auto"
          lang="de"
        >
          {spot.title}
        </h2>
        <p className="text-chalk/85 mt-4 text-[22px] leading-snug">
          <span className="text-mark font-semibold">
            {spot.count} unterschiedliche Unternehmen
          </span>{" "}
          passen zu diesem Projekt
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {spot.companies.slice(0, 6).map((c) => (
            <li
              key={c.key}
              className="border-mark/50 text-chalk/90 rounded-[3px] border px-2.5 py-1 font-mono text-[13px] tracking-[0.08em] uppercase"
            >
              {c.label}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className={cn("absolute top-9 left-14 w-[350px]", s.fadeIn)}>
      <p className="text-chalk/50 font-mono text-[15px] tracking-[0.16em] uppercase">
        Live-Vermessung
      </p>
      <h2 className="font-display mt-3 text-[52px] leading-[1.0] font-semibold">
        {data ? (
          <>
            {data.companies}{" "}
            {data.companies === 1 ? "Unternehmen" : "Unternehmen"}
            <br />
            <span className="text-mark">{data.scoredMatches} Treffer</span>
            <br />
            <span className="text-chalk/50">
              in {data.tenders} Ausschreibungen
            </span>
          </>
        ) : (
          "Der Plan wird aufgebaut"
        )}
      </h2>
    </div>
  );
}

function FreshBanner({ fresh }: { fresh: Arrival[] }) {
  const a = fresh[0];
  if (!a) return null;
  return (
    <div
      key={a.anonId}
      className={cn("absolute bottom-[112px] left-14 w-[350px]", s.callout)}
    >
      <p className="text-mark flex items-center gap-2.5 font-mono text-[15px] tracking-[0.16em] uppercase">
        <span className="bg-mark size-2.5 rounded-full" />
        Gerade gescannt{fresh.length > 1 ? ` · +${fresh.length - 1}` : ""}
      </p>
      <p className="font-display mt-2 text-[48px] leading-[1.0] font-semibold">
        <span className="text-mark">Neu</span> ·{" "}
        {a.serviceClass ?? "Bauleistung"}
        <br />
        <span className="text-chalk/80">{a.bundesland ?? "Region offen"}</span>
      </p>
    </div>
  );
}

function Legend() {
  return (
    <ul className="text-chalk/60 absolute bottom-8 left-14 grid w-[350px] grid-cols-2 gap-x-6 gap-y-3 font-mono text-[13px] tracking-[0.1em] uppercase">
      <li className="flex items-center gap-2.5">
        <svg viewBox="-10 -10 20 20" className="size-5" aria-hidden>
          <circle r="6" fill="#111315" stroke="#F2EFE6" strokeWidth="1.6" />
          <circle r="1.6" fill="#F2EFE6" />
        </svg>
        Unternehmen
      </li>
      <li className="flex items-center gap-2.5">
        <svg viewBox="-10 -10 20 20" className="size-5" aria-hidden>
          <rect
            x="-5"
            y="-5"
            width="10"
            height="10"
            fill="#111315"
            stroke="#F2EFE6"
            strokeWidth="1.6"
          />
        </svg>
        Ausschreibung
      </li>
      <li className="flex items-center gap-2.5">
        <span className="bg-mark h-[2px] w-7" />
        Top-Treffer
      </li>
      <li className="flex items-center gap-2.5">
        <span className="bg-chalk/40 h-px w-7" />
        Treffer
      </li>
    </ul>
  );
}

function JoinBlock({ reduced }: { reduced: boolean }) {
  return (
    <div className="flex items-start gap-8">
      <div className="relative shrink-0 rounded-[4px] bg-white p-3.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- statisches SVG, kein Optimieren nötig */}
        <img
          src="/qr-join.svg"
          alt={`QR-Code: ${JOIN_URL_LABEL}`}
          width={224}
          height={224}
          className="block size-[224px]"
        />
        {!reduced && (
          <span
            aria-hidden
            className={cn(
              "bg-mark/70 pointer-events-none absolute inset-x-1 top-2 h-[2px]",
              s.scan,
            )}
            style={{ ["--scan-h" as string]: "238px" }}
          />
        )}
        {/* Passermarken */}
        <span
          aria-hidden
          className="border-mark absolute -top-2 -left-2 size-5 border-t-2 border-l-2"
        />
        <span
          aria-hidden
          className="border-mark absolute -right-2 -bottom-2 size-5 border-r-2 border-b-2"
        />
      </div>
      <div className="pt-1">
        <p className="text-mark font-mono text-[14px] tracking-[0.16em] uppercase">
          Mitmachen
        </p>
        <ol className="font-display mt-3 space-y-1 text-[34px] leading-[1.05] whitespace-nowrap font-semibold">
          <li>
            <span className="text-chalk/40 mr-2 tabular-nums">1</span>Scannen
          </li>
          <li>
            <span className="text-chalk/40 mr-2 tabular-nums">2</span>
            Unternehmen wählen
          </li>
          <li>
            <span className="text-chalk/40 mr-2 tabular-nums">3</span>Live
            mitverfolgen
          </li>
        </ol>
        <p className="text-chalk/60 mt-5 font-mono text-[15px] tracking-[0.04em]">
          {JOIN_URL_LABEL}
        </p>
      </div>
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
      <p className="text-chalk/60 mb-2.5 font-mono text-[14px] tracking-[0.14em] uppercase">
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
    <div className="border-chalk/10 mt-8 border-t pt-7">
      <Counter
        label="Teilnehmer live"
        size="xl"
        value={data?.activeSessions ?? null}
        digits={3}
        suffix={
          <span className="font-display text-chalk/40 pb-2 text-[44px] leading-none font-semibold">
            / {data?.maxActiveSessions ?? "–"}
          </span>
        }
      />
      <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-5">
        <Counter
          label="Unternehmen analysiert"
          value={data?.companies ?? null}
          digits={3}
        />
        <Counter
          label="Ausschreibungen (TED)"
          value={data?.tenders ?? null}
          digits={3}
        />
        <Counter
          label="Treffer"
          value={data?.scoredMatches ?? null}
          digits={4}
        />
        <Counter
          label="Übernommene Chancen"
          value={data?.opportunities ?? null}
          digits={3}
        />
      </div>
    </div>
  );
}

function ArrivalLog({ log }: { log: Arrival[] }) {
  const items = log.slice(0, 2);
  return (
    <div className="border-chalk/10 mt-auto border-t pt-5">
      <p className="text-chalk/50 font-mono text-[13px] tracking-[0.14em] uppercase">
        Zuletzt im Plan
      </p>
      <ul className="mt-2.5 space-y-1.5">
        {items.length === 0 && (
          <li className="text-chalk/50 text-[20px]">
            Noch niemand – sei die erste Firma im Plan.
          </li>
        )}
        {items.map((a, i) => (
          <li
            key={a.anonId}
            className={cn(
              "flex items-center gap-3 text-[20px]",
              s.riseIn,
              i > 0 && "text-chalk/60",
            )}
          >
            <span
              className={cn(
                "size-2.5 rounded-full",
                i === 0 && a.at ? "bg-mark" : "bg-chalk/40",
              )}
            />
            <span className="font-medium">
              {a.serviceClass ?? "Bauleistung"}
            </span>
            <span className="text-chalk/50">·</span>
            <span>{a.bundesland ?? "Region offen"}</span>
          </li>
        ))}
      </ul>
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
    <footer className="border-chalk/10 flex items-stretch overflow-hidden border-t">
      <div className="bg-mark flex shrink-0 items-center gap-3 px-7 font-mono text-[16px] font-medium tracking-[0.16em] text-white uppercase">
        TED · Live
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
                    className="flex items-center gap-4 pl-8 text-[22px] whitespace-nowrap"
                  >
                    <span className="text-chalk/45 font-mono text-[14px] tracking-[0.14em]">
                      TED
                    </span>
                    <span className="text-chalk/90">{t.title}</span>
                    {t.region && (
                      <span className="text-chalk/50 font-mono text-[14px] tracking-[0.1em] uppercase">
                        {t.region}
                      </span>
                    )}
                    <span className="bg-mark/80 ml-4 size-2 rotate-45" />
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
