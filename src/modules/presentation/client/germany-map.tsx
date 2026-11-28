"use client";

import { useMemo } from "react";
import type { PublicStats } from "@/shared/view-models/presentation";
import { MAP_H, MAP_W, STATES } from "./germany";
import type { Highlight } from "./use-present-data";

const C = Math.cos((51 * Math.PI) / 180);
const project = (lat: number, lng: number): [number, number] => [
  (lng - 5.8) * C * 100,
  (55.1 - lat) * 100,
];

/** Zusätzliche Schreibweisen aus dem Backend */
const ALIAS: Record<string, string> = {
  nrw: "DE-NW",
  bw: "DE-BW",
  "baden-wuerttemberg": "DE-BW",
  thueringen: "DE-TH",
};
/** Ankerpunkte, wo der Flächenschwerpunkt ungünstig liegt (Brandenburg umschließt Berlin). */
const ANCHOR: Record<string, [number, number]> = {
  "DE-BB": [430, 300],
  "DE-BY": [360, 640],
};

function stateFor(name: string | null) {
  if (!name) return null;
  const k = name.trim().toLowerCase();
  return (
    STATES.find(
      (s) => s.name.toLowerCase() === k || s.id.toLowerCase() === k,
    ) ??
    STATES.find((s) => s.id === ALIAS[k]) ??
    null
  );
}

const GOLDEN = 2.39996;

type Props = {
  stats: PublicStats | undefined;
  highlight: Highlight | null;
  className?: string;
};

export function GermanyMap({ stats, highlight, className }: Props) {
  const model = useMemo(() => {
    if (!stats) return null;
    const tenders = new Map<string, [number, number]>();
    for (const t of stats.tenderNodes)
      if (t.point) tenders.set(t.id, project(t.point.lat, t.point.lng));

    const perState = new Map<string, number>();
    const companies = new Map<
      string,
      { pos: [number, number]; stateId: string }
    >();
    const ordered = [...stats.companyNodes].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
    for (const c of ordered) {
      const st = stateFor(c.bundesland);
      if (!st) continue;
      const i = perState.get(st.id) ?? 0;
      perState.set(st.id, i + 1);
      const [cx, cy] = ANCHOR[st.id] ?? st.c;
      const r = i === 0 ? 0 : 10 * Math.sqrt(i);
      companies.set(c.anonId, {
        pos: [cx + r * Math.cos(i * GOLDEN), cy + r * Math.sin(i * GOLDEN)],
        stateId: st.id,
      });
    }

    const edges = stats.edges
      .map((e) => {
        const a = companies.get(e.companyAnonId)?.pos;
        const b = tenders.get(e.tenderId);
        return a && b ? { ...e, d: arc(a, b) } : null;
      })
      .filter((e) => e !== null);
    return { tenders, companies, edges };
  }, [stats]);

  const focus =
    highlight && model ? model.companies.get(highlight.anonId) : undefined;
  const focusEdges =
    focus && model && highlight?.phase !== "analysing"
      ? model.edges.filter((e) => e.companyAnonId === highlight!.anonId)
      : [];
  const strong =
    highlight?.phase === "tender"
      ? (focusEdges.find((e) => e.strong) ?? focusEdges[0])
      : undefined;
  const strongPos =
    strong && model ? model.tenders.get(strong.tenderId) : undefined;

  return (
    <svg
      viewBox={`0 0 ${MAP_W} ${MAP_H}`}
      className={className}
      role="img"
      aria-label="Deutschlandkarte mit Ausschreibungen und teilnehmenden Unternehmen"
    >
      <g>
        {STATES.map((s) => (
          <path
            key={s.id}
            d={s.d}
            className="fp-state"
            fill={
              focus?.stateId === s.id
                ? "var(--fp-state-focus)"
                : "var(--fp-state)"
            }
            stroke="var(--fp-state-line)"
            strokeWidth={1}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>

      {model && (
        <>
          {/* alle Treffer, sehr leise */}
          <g
            fill="none"
            stroke="var(--fp-edge)"
            strokeWidth={1.25}
            vectorEffect="non-scaling-stroke"
          >
            {model.edges.map((e) => (
              <path
                key={`${e.companyAnonId}-${e.tenderId}`}
                d={e.d}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>

          {/* Ausschreibungen */}
          <g fill="var(--fp-tender)">
            {[...model.tenders].map(([id, [x, y]]) => (
              <circle key={id} cx={x} cy={y} r={3.8} />
            ))}
          </g>

          {/* Unternehmen */}
          <g fill="var(--fp-company)">
            {[...model.companies].map(([id, { pos }]) => (
              <circle
                key={id}
                cx={pos[0]}
                cy={pos[1]}
                r={4.6}
                className="fp-company"
              />
            ))}
          </g>

          {/* Fokus: neues Unternehmen */}
          {focus && highlight && (
            <g key={highlight.anonId}>
              <g
                fill="none"
                stroke="var(--fp-accent)"
                strokeWidth={3}
                strokeLinecap="round"
              >
                {focusEdges.map((e, i) => (
                  <path
                    key={e.tenderId}
                    d={e.d}
                    pathLength={1}
                    className="fp-draw"
                    style={{ animationDelay: `${300 + i * 140}ms` }}
                    vectorEffect="non-scaling-stroke"
                    strokeOpacity={strong && strong !== e ? 0.35 : 1}
                  />
                ))}
              </g>
              <circle
                cx={focus.pos[0]}
                cy={focus.pos[1]}
                r={8}
                fill="none"
                stroke="var(--fp-accent)"
                strokeWidth={1.5}
                className="fp-pulse"
                vectorEffect="non-scaling-stroke"
              />
              <circle
                cx={focus.pos[0]}
                cy={focus.pos[1]}
                r={8}
                fill="none"
                stroke="var(--fp-accent)"
                strokeWidth={1.5}
                className="fp-pulse fp-pulse-late"
                vectorEffect="non-scaling-stroke"
              />
              <circle
                cx={focus.pos[0]}
                cy={focus.pos[1]}
                r={7.5}
                fill="var(--fp-accent)"
              />
              {focusEdges.map((e) => {
                const p = model.tenders.get(e.tenderId);
                return p ? (
                  <circle
                    key={e.tenderId}
                    cx={p[0]}
                    cy={p[1]}
                    r={4.4}
                    fill="var(--fp-accent)"
                    className="fp-fade"
                    style={{ animationDelay: "1.1s" }}
                  />
                ) : null;
              })}
              {strongPos && (
                <circle
                  key={`s-${highlight.seq}`}
                  cx={strongPos[0]}
                  cy={strongPos[1]}
                  r={11}
                  fill="none"
                  stroke="var(--fp-accent)"
                  strokeWidth={2.5}
                  className="fp-fade"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </g>
          )}
        </>
      )}
    </svg>
  );
}

/** Flacher Bogen von a nach b */
function arc([x1, y1]: [number, number], [x2, y2]: [number, number]) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const k = 0.18;
  const cx = mx - dy * k;
  const cy = my + dx * k;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}
