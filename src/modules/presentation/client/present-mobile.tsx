"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import type { PublicStats } from "@/shared/view-models/presentation";
import { cn } from "@/shared/lib/utils";
import { FlapNumber } from "./flap-counter";
import { C, R_COMPANY, R_TENDER, computeLayout } from "./layout";
import { SurveyMark } from "./survey-mark";
import { fmtTime, useDataMode, useLiveStats } from "./use-live-stats";
import { s } from "./present-classes";

const CHALK = "#F2EFE6";
const MARK = "#E0137A";
const NIGHT = "#111315";

/** Kam der Gast vom Limit-Screen? (?from=limit oder Referrer /join) */
function readFromLimit() {
  const q = new URLSearchParams(window.location.search).get("from");
  return q === "limit" || document.referrer.includes("/join");
}
const noop = () => () => {};

/** Kompakte, nur lesende Ansicht (z. B. für Gäste beim Session-Limit). */
export function PresentMobile() {
  const { data, offline, updatedAt, arrivals } = useLiveStats();
  const mode = useDataMode();
  const fromLimit = useSyncExternalStore(noop, readFromLimit, () => false);
  const full = !!data && data.activeSessions >= data.maxActiveSessions;
  const tenders = data ? rankTenders(data) : [];

  return (
    <div className="dark bg-night text-chalk min-h-dvh px-4 pt-4 pb-10">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SurveyMark className="text-chalk size-5" />
          <span className="font-display text-xl font-semibold tracking-tight">
            Foresight
          </span>
        </div>
        <span
          className={cn(
            "flex items-center gap-2 font-mono text-[12px] tracking-[0.08em] uppercase",
            offline ? "text-[#e8a317]" : "text-chalk/80",
          )}
        >
          <span
            className={cn(
              "size-2 rounded-full",
              offline ? "bg-[#e8a317]" : cn("bg-mark", s.liveDot),
            )}
          />
          {offline ? "Verbindung …" : "Live"}
        </span>
      </header>

      <MiniPlan data={data} freshIds={arrivals.fresh.map((a) => a.anonId)} />

      <p className="font-display -mt-1 text-center text-[26px] leading-tight font-semibold tabular-nums">
        {data ? (
          <>
            {data.companies} Unternehmen{" "}
            <span className="text-chalk/45">·</span> {data.scoredMatches}{" "}
            Treffer
          </>
        ) : (
          <span className="text-chalk/75">Der Plan wird aufgebaut …</span>
        )}
      </p>

      {fromLimit || full ? (
        <div className="border-chalk/25 mt-5 rounded-[4px] border p-4">
          <p className="font-display text-[22px] leading-tight font-semibold">
            Live-Plan verfolgen
          </p>
          <p className="text-chalk/80 mt-1 text-[15px] leading-snug">
            Alle Plätze sind belegt. Plätze werden frei, sobald Sessions
            ablaufen – bis dahin siehst du hier live, was im Saal passiert.
          </p>
          <Link
            href="/join"
            className="border-chalk/60 mt-3 inline-flex h-11 w-full items-center justify-center rounded-[3px] border text-[15px] font-medium"
          >
            Später erneut versuchen
          </Link>
        </div>
      ) : (
        <Link
          href="/join"
          className="bg-chalk text-night mt-5 flex h-12 w-full items-center justify-center rounded-[3px] text-[16px] font-medium"
        >
          Selbst mitmachen
        </Link>
      )}

      <section
        className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4"
        aria-label="Kennzahlen"
      >
        <Stat
          label="Teilnehmer"
          value={data?.activeSessions}
          suffix={`/ ${data?.maxActiveSessions ?? "–"}`}
        />
        <Stat label="Unternehmen" value={data?.companies} />
        <Stat label="Treffer" value={data?.scoredMatches} />
        <Stat label="Ausschreibungen" value={data?.tenders} />
      </section>

      <section
        className="border-chalk/20 mt-6 border-t pt-4"
        aria-label="Zuletzt im Plan"
      >
        <p className="text-chalk/80 label-mono">Zuletzt im Plan</p>
        <ul className="mt-2 space-y-1.5">
          {arrivals.log.length === 0 && (
            <li className="text-chalk/70 text-[15px]">
              Noch keine Unternehmen.
            </li>
          )}
          {arrivals.log.slice(0, 4).map((a, i) => (
            <li
              key={a.anonId}
              className={cn("flex items-center gap-2.5 text-[16px]", s.riseIn)}
            >
              <span
                className={cn(
                  "size-2 rounded-full",
                  i === 0 && a.at ? "bg-mark" : "bg-chalk/50",
                )}
              />
              <span className="font-medium">
                {a.serviceClass ?? "Bauleistung"}
              </span>
              <span className="text-chalk/50">·</span>
              <span className="text-chalk/85">
                {a.bundesland ?? "Region offen"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section
        className="border-chalk/20 mt-6 border-t pt-4"
        aria-label="Ausschreibungen mit den meisten Treffern"
      >
        <p className="text-chalk/80 label-mono">
          Ausschreibungen (TED) · meiste Treffer
        </p>
        <ol className="mt-1 divide-y divide-white/10">
          {tenders.slice(0, 8).map((t) => (
            <li key={t.id} className="flex items-start gap-3 py-2.5">
              <span className="font-display w-6 shrink-0 text-lg leading-6 font-semibold tabular-nums">
                {t.n}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] leading-snug">
                  {t.title}
                </span>
                {t.region && (
                  <span className="text-chalk/70 label-mono mt-0.5 block">
                    {t.region}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <p className="text-chalk/60 mt-5 font-mono text-[11px] tracking-[0.08em] uppercase">
        {updatedAt ? `Stand ${fmtTime(updatedAt)}` : "Wird geladen …"}
        {offline && " · Verbindung wird wiederhergestellt"}
        {mode !== "live" && " · Demo-Daten"}
      </p>
    </div>
  );
}

function Stat({
  label,
  value,
  suffix,
}: {
  label: string;
  value: number | undefined;
  suffix?: string;
}) {
  return (
    <div>
      <p className="text-chalk/80 label-mono">{label}</p>
      <div className="mt-1 flex items-end gap-1.5">
        <FlapNumber value={value ?? null} digits={3} size="sm" />
        {suffix && (
          <span className="font-display text-chalk/70 pb-0.5 text-lg font-semibold">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

/** Vereinfachter Plan: gleiche Geometrie wie der Beamer, ohne Beschriftungen und Ambiente. */
function MiniPlan({
  data,
  freshIds,
}: {
  data: PublicStats | undefined;
  freshIds: string[];
}) {
  const layout = useMemo(() => (data ? computeLayout(data) : null), [data]);
  const R = R_COMPANY + 24;
  const fresh = new Set(freshIds);
  const nodeR = layout ? Math.max(6, layout.nodeR * 1.15) : 8;
  return (
    <svg
      viewBox={`${C.x - R} ${C.y - R} ${R * 2} ${R * 2}`}
      className="mx-auto mt-3 block aspect-square w-full max-w-[340px]"
      role="img"
      aria-label="Vereinfachter Live-Plan"
    >
      <circle
        cx={C.x}
        cy={C.y}
        r={R_COMPANY}
        fill="none"
        stroke={CHALK}
        strokeOpacity="0.25"
        strokeWidth="2"
      />
      <circle
        cx={C.x}
        cy={C.y}
        r={R_TENDER}
        fill="none"
        stroke={CHALK}
        strokeOpacity="0.25"
        strokeWidth="2"
      />
      {layout && (
        <>
          <g fill="none">
            {layout.edges.map((e) => {
              const isFresh = fresh.has(e.companyAnonId);
              return (
                <path
                  key={e.key}
                  d={e.d}
                  stroke={isFresh || e.strong ? MARK : CHALK}
                  strokeOpacity={isFresh ? 1 : e.strong ? 0.6 : 0.25}
                  strokeWidth={isFresh ? 5 : e.strong ? 3.5 : 2.5}
                />
              );
            })}
          </g>
          {layout.tenders.map((t) => (
            <rect
              key={t.id}
              x={t.x - 9}
              y={t.y - 9}
              width="18"
              height="18"
              fill={NIGHT}
              stroke={CHALK}
              strokeWidth="3"
            />
          ))}
          {layout.companies.map((c) => {
            const isFresh = fresh.has(c.anonId);
            return (
              <circle
                key={c.anonId}
                cx={c.x}
                cy={c.y}
                r={nodeR}
                fill={isFresh ? MARK : NIGHT}
                stroke={isFresh ? MARK : CHALK}
                strokeWidth="3.5"
              />
            );
          })}
        </>
      )}
    </svg>
  );
}

function rankTenders(data: PublicStats) {
  const n = new Map<string, number>();
  for (const e of data.edges) n.set(e.tenderId, (n.get(e.tenderId) ?? 0) + 1);
  return data.tenderNodes
    .map((t) => ({ ...t, n: n.get(t.id) ?? 0 }))
    .sort((a, b) => b.n - a.n || a.title.localeCompare(b.title));
}
