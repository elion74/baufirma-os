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
  "DE-BB": [438, 318],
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
/** Ruhezustand: nur die Bögen der jüngsten Unternehmen sind sichtbar, ältere sehr leise. */
const RECENT_COMPANIES = 5;
const MAX_EDGES = 140;
/** Höhe der Seitenfläche der Kartenplatte in Karteneinheiten */
const PLINTH = 7;

type Pt = [number, number];

type Props = {
  stats: PublicStats | undefined;
  highlight: Highlight | null;
  /** noch nicht vorgestellte Unternehmen (unsichtbar bis zu ihrem Auftritt) */
  pending: string[];
  dimmed?: boolean;
  className?: string;
};

export function GermanyMap({
  stats,
  highlight,
  pending,
  dimmed,
  className,
}: Props) {
  const model = useMemo(() => {
    if (!stats) return null;
    const tenders = new Map<string, Pt>();
    for (const t of stats.tenderNodes)
      if (t.point) tenders.set(t.id, project(t.point.lat, t.point.lng));

    // Schwerpunkt der Ausschreibungen: Bögen werden leicht dorthin gebündelt.
    let hx = MAP_W / 2;
    let hy = MAP_H / 2;
    if (tenders.size) {
      hx = 0;
      hy = 0;
      for (const [x, y] of tenders.values()) {
        hx += x;
        hy += y;
      }
      hx /= tenders.size;
      hy /= tenders.size;
    }

    const perState = new Map<string, number>();
    const companies = new Map<
      string,
      { pos: Pt; stateId: string; rank: number }
    >();
    const ordered = [...stats.companyNodes].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
    ordered.forEach((c, idx) => {
      const st = stateFor(c.bundesland);
      if (!st) return;
      const i = perState.get(st.id) ?? 0;
      perState.set(st.id, i + 1);
      const [cx, cy] = ANCHOR[st.id] ?? st.c;
      const r = i === 0 ? 0 : 13 * Math.sqrt(i);
      companies.set(c.anonId, {
        pos: [cx + r * Math.cos(i * GOLDEN), cy + r * Math.sin(i * GOLDEN)],
        stateId: st.id,
        // 0 = jüngstes Unternehmen
        rank: ordered.length - 1 - idx,
      });
    });

    const edges = stats.edges
      .map((e) => {
        const c = companies.get(e.companyAnonId);
        const b = tenders.get(e.tenderId);
        return c && b
          ? { ...e, rank: c.rank, d: arc(c.pos, b, [hx, hy]) }
          : null;
      })
      .filter((e) => e !== null)
      .sort((a, b) => a.rank - b.rank);
    return { tenders, companies, edges };
  }, [stats]);

  const hidden = useMemo(() => new Set(pending), [pending]);

  // Unternehmen im Rampenlicht
  const spot =
    highlight?.kind === "company"
      ? [highlight.anonId]
      : highlight?.kind === "summary"
        ? highlight.ids
        : [];
  const spotSet = new Set(spot);
  const showArcs =
    highlight?.kind === "summary" ||
    (highlight?.kind === "company" && highlight.phase === "arrival");
  const spotEdges =
    model && showArcs
      ? model.edges.filter((e) => spotSet.has(e.companyAnonId))
      : [];
  const spotStates = new Set(
    spot.map((id) => model?.companies.get(id)?.stateId).filter(Boolean),
  );
  const spotTargets = [...new Set(spotEdges.map((e) => e.tenderId))];

  // Regionen mit Aktivität (nur sichtbare Unternehmen)
  const activity = new Map<string, number>();
  if (model)
    for (const [id, c] of model.companies)
      if (!hidden.has(id))
        activity.set(c.stateId, (activity.get(c.stateId) ?? 0) + 1);

  const calmEdges = model
    ? model.edges
        .filter(
          (e) => !hidden.has(e.companyAnonId) && !spotSet.has(e.companyAnonId),
        )
        .slice(0, MAX_EDGES)
    : [];

  return (
    <svg
      viewBox={`-14 -14 ${MAP_W + 28} ${MAP_H + 28 + PLINTH}`}
      className={className}
      role="img"
      aria-label="Deutschlandkarte mit Ausschreibungen und teilnehmenden Unternehmen"
    >
      <defs>
        <filter id="fp-plate-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="14" />
          <feOffset dy="20" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="0.6" />
          </feComponentTransfer>
        </filter>
        {/* leichte Innenschattierung oben: Fläche wirkt eingelassen */}
        <filter id="fp-inner" x="-5%" y="-5%" width="110%" height="110%">
          <feComponentTransfer in="SourceAlpha" result="inv">
            <feFuncA type="table" tableValues="1 0" />
          </feComponentTransfer>
          <feOffset dy="5" />
          <feGaussianBlur stdDeviation="5" result="sh" />
          <feComposite in="sh" in2="SourceAlpha" operator="in" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="0.5" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode />
          </feMerge>
        </filter>
      </defs>

      {/* Kartenplatte: weicher Schatten, Seitenfläche, Kontur */}
      <g filter="url(#fp-plate-shadow)" fill="#000">
        {STATES.map((s) => (
          <path key={s.id} d={s.d} transform={`translate(0 ${PLINTH})`} />
        ))}
      </g>
      <g fill="var(--fp-plinth)" stroke="var(--fp-plinth)" strokeWidth={2}>
        {STATES.map((s) => (
          <path key={s.id} d={s.d} transform={`translate(0 ${PLINTH})`} />
        ))}
      </g>
      <g
        fill="none"
        stroke="var(--fp-outline)"
        strokeWidth={2.6}
        strokeLinejoin="round"
      >
        {STATES.map((s) => (
          <path key={s.id} d={s.d} />
        ))}
      </g>
      <g filter="url(#fp-inner)">
        {STATES.map((s) => (
          <path key={s.id} d={s.d} fill="var(--fp-state)" />
        ))}
      </g>

      {/* Regionen mit Aktivität: sanfte Akzentfläche */}
      <g fill="var(--fp-accent)">
        {STATES.map((s) => {
          const n = activity.get(s.id) ?? 0;
          const op = spotStates.has(s.id)
            ? 0.22
            : n
              ? 0.025 + 0.015 * Math.min(n, 4)
              : 0;
          return (
            <path
              key={s.id}
              d={s.d}
              className="fp-region"
              style={{ fillOpacity: op }}
            />
          );
        })}
      </g>
      <g
        fill="none"
        stroke="var(--fp-state-line)"
        strokeWidth={0.9}
        strokeLinejoin="round"
      >
        {STATES.map((s) => (
          <path key={s.id} d={s.d} />
        ))}
      </g>

      {model && (
        <g className="fp-data" style={{ opacity: dimmed ? 0.45 : 1 }}>
          {/* Ruhezustand: jüngste Treffer leise, ältere kaum sichtbar */}
          <g fill="none" stroke="var(--fp-edge)" strokeLinecap="round">
            {calmEdges.map((e) => (
              <path
                key={`${e.companyAnonId}-${e.tenderId}`}
                d={e.d}
                strokeWidth={e.rank < RECENT_COMPANIES ? 1.4 : 1}
                strokeOpacity={
                  e.rank < RECENT_COMPANIES
                    ? e.strong
                      ? 0.36
                      : 0.2
                    : e.strong
                      ? 0.09
                      : 0.05
                }
                className="fp-edge"
              />
            ))}
          </g>

          {/* Ausschreibungen: kleine neutrale Quadrate */}
          <g fill="var(--fp-tender)">
            {[...model.tenders].map(([id, [x, y]]) => (
              <rect
                key={id}
                x={x - 2.6}
                y={y - 2.6}
                width={5.2}
                height={5.2}
                rx={0.8}
              />
            ))}
          </g>

          {/* Unternehmen: gefüllter Akzentpunkt mit Ring */}
          {[...model.companies].map(([id, { pos, rank }]) =>
            hidden.has(id) || spotSet.has(id) ? null : (
              <CompanyDot key={id} pos={pos} recent={rank < RECENT_COMPANIES} />
            ),
          )}

          {/* Rampenlicht */}
          {highlight && spot.length > 0 && (
            <g key={`spot-${highlight.seq}`}>
              <g fill="none" stroke="var(--fp-accent)" strokeLinecap="round">
                {spotEdges.map((e, i) => (
                  <path
                    key={`${e.companyAnonId}-${e.tenderId}`}
                    d={e.d}
                    pathLength={1}
                    strokeWidth={highlight.kind === "summary" ? 1.8 : 2.6}
                    strokeOpacity={
                      highlight.kind === "summary" ? 0.7 : e.strong ? 1 : 0.75
                    }
                    className="fp-draw"
                    style={{
                      animationDelay: `${450 + Math.min(i, 8) * 110}ms`,
                    }}
                  />
                ))}
              </g>
              {spotTargets.map((tid, i) => {
                const p = model.tenders.get(tid);
                return p ? (
                  <rect
                    key={tid}
                    x={p[0] - 3.4}
                    y={p[1] - 3.4}
                    width={6.8}
                    height={6.8}
                    rx={1}
                    fill="var(--fp-accent-soft)"
                    stroke="var(--fp-plate)"
                    strokeWidth={1}
                    className="fp-fade"
                    style={{
                      animationDelay: `${1300 + Math.min(i, 8) * 110}ms`,
                    }}
                  />
                ) : null;
              })}
              {spot.map((id, i) => {
                const c = model.companies.get(id);
                if (!c) return null;
                const delay = highlight.kind === "summary" ? i * 140 : 0;
                return (
                  <g key={id}>
                    <circle
                      cx={c.pos[0]}
                      cy={c.pos[1]}
                      r={9}
                      fill="none"
                      stroke="var(--fp-accent)"
                      strokeWidth={1.6}
                      className="fp-pulse"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                    <g
                      className="fp-pop"
                      style={{
                        animationDelay: `${delay}ms`,
                        transformOrigin: `${c.pos[0]}px ${c.pos[1]}px`,
                      }}
                    >
                      <CompanyDot pos={c.pos} recent focus />
                    </g>
                  </g>
                );
              })}
            </g>
          )}
        </g>
      )}
    </svg>
  );
}

function CompanyDot({
  pos: [x, y],
  recent,
  focus,
}: {
  pos: Pt;
  recent: boolean;
  focus?: boolean;
}) {
  const r = focus ? 7 : 5.2;
  return (
    <g opacity={recent ? 1 : 0.72}>
      <circle
        cx={x}
        cy={y}
        r={r + 3.6}
        fill="none"
        stroke="var(--fp-accent)"
        strokeOpacity={focus ? 0.55 : 0.32}
        strokeWidth={1.1}
      />
      <circle
        cx={x}
        cy={y}
        r={r}
        fill="var(--fp-accent)"
        stroke="var(--fp-plate)"
        strokeWidth={1.4}
      />
    </g>
  );
}

/** Weicher Bogen von a nach b, Kontrollpunkt leicht zum Bündelpunkt h gezogen. */
function arc([x1, y1]: Pt, [x2, y2]: Pt, [hx, hy]: Pt) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  // immer nach oben wölben; kurze Bögen etwas stärker
  const k = Math.min(0.3, 14 / len + 0.15);
  let nx = -dy * k;
  let ny = dx * k;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const cx = mx + nx + (hx - mx) * 0.2;
  const cy = my + ny + (hy - my) * 0.2;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}
