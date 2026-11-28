"use client";

import { memo, type CSSProperties } from "react";
import {
  C,
  R_COMPANY,
  R_LABEL,
  R_SECTOR,
  R_TENDER,
  VIEW,
  polar,
  sectorArc,
  type PlanLayout,
} from "./layout";
import type { Arrival } from "./use-live-stats";
import { cn } from "@/shared/lib/utils";
import { s } from "./present-classes";

const CHALK = "#F2EFE6";
const MARK = "#E0137A";
const NIGHT = "#111315";

type Props = {
  layout: PlanLayout | null;
  fresh: Arrival[];
  spotlightId: string | null;
  reduced: boolean;
  loading: boolean;
  center: { value: string; label: string; accent: boolean } | null;
};

const CODES: Record<string, string> = {
  "Baden-Württemberg": "BW",
  Bayern: "BY",
  Berlin: "BE",
  Brandenburg: "BB",
  Bremen: "HB",
  Hamburg: "HH",
  Hessen: "HE",
  "Mecklenburg-Vorpommern": "MV",
  Niedersachsen: "NI",
  "Nordrhein-Westfalen": "NRW",
  NRW: "NRW",
  "Rheinland-Pfalz": "RP",
  Saarland: "SL",
  Sachsen: "SN",
  "Sachsen-Anhalt": "ST",
  "Schleswig-Holstein": "SH",
  Thüringen: "TH",
};
const landCode = (l: string) => CODES[l] ?? l.slice(0, 3).toUpperCase();

const rd = (n: number) => Math.round(n * 10) / 10;
const deg = (a: number) => (a * 180) / Math.PI;
const anchorFor = (a: number) => {
  const c = Math.cos(a);
  return c > 0.25 ? "start" : c < -0.25 ? "end" : "middle";
};

/** Statischer Plan-Untergrund: Raster, Vermessungsringe, Fadenkreuz */
const PlanGround = memo(function PlanGround() {
  const ticks = Array.from({ length: 72 }, (_, i) => (i / 72) * Math.PI * 2);
  return (
    <svg
      viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="pg-fine"
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
          x={C.x % 24}
          y={C.y % 24}
        >
          <path
            d="M24 0H0V24"
            fill="none"
            stroke={CHALK}
            strokeOpacity="0.045"
            strokeWidth="1"
          />
        </pattern>
        <pattern
          id="pg-major"
          width="120"
          height="120"
          patternUnits="userSpaceOnUse"
          x={C.x % 120}
          y={C.y % 120}
        >
          <path
            d="M120 0H0V120"
            fill="none"
            stroke={CHALK}
            strokeOpacity="0.07"
            strokeWidth="1"
          />
        </pattern>
        <radialGradient id="pg-vignette" cx="50%" cy="50%" r="62%">
          <stop offset="55%" stopColor={NIGHT} stopOpacity="0" />
          <stop offset="100%" stopColor={NIGHT} stopOpacity="0.92" />
        </radialGradient>
      </defs>
      <rect width={VIEW.w} height={VIEW.h} fill="url(#pg-fine)" />
      <rect width={VIEW.w} height={VIEW.h} fill="url(#pg-major)" />
      <rect width={VIEW.w} height={VIEW.h} fill="url(#pg-vignette)" />

      {/* Fadenkreuz */}
      <path
        d={`M${C.x - 430} ${C.y}H${C.x - 112}M${C.x + 112} ${C.y}H${C.x + 430}M${C.x} ${C.y - 430}V${C.y - 112}M${C.x} ${C.y + 112}V${C.y + 430}M${C.x - 8} ${C.y - 96}h16M${C.x - 8} ${C.y + 96}h16`}
        stroke={CHALK}
        strokeOpacity="0.13"
        strokeWidth="1"
      />
      {/* Vermessungsringe */}
      {[R_TENDER, 230, R_COMPANY, 400].map((r, i) => (
        <circle
          key={r}
          cx={C.x}
          cy={C.y}
          r={r}
          fill="none"
          stroke={CHALK}
          strokeOpacity={r === R_TENDER || r === R_COMPANY ? 0.16 : 0.07}
          strokeWidth="1"
          strokeDasharray={i % 2 ? undefined : "2 6"}
        />
      ))}

      {/* Gradskala */}
      {ticks.map((a, i) => {
        const long = i % 6 === 0;
        const p0 = polar(410, a);
        const p1 = polar(long ? 424 : 416, a);
        return (
          <line
            key={i}
            x1={rd(p0.x)}
            y1={rd(p0.y)}
            x2={rd(p1.x)}
            y2={rd(p1.y)}
            stroke={CHALK}
            strokeOpacity={long ? 0.3 : 0.14}
          />
        );
      })}
      {/* Ringbeschriftungen */}
      <text
        x={C.x + 8}
        y={C.y - R_TENDER - 10}
        fill={CHALK}
        fillOpacity="0.36"
        fontSize="11"
        style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.14em" }}
      >
        R1 · AUSSCHREIBUNGEN
      </text>
      <text
        x={C.x + 8}
        y={C.y - 400 - 8}
        fill={CHALK}
        fillOpacity="0.3"
        fontSize="11"
        style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.14em" }}
      >
        R2 · UNTERNEHMEN
      </text>
    </svg>
  );
});

/** Ambiente als eigene, GPU-rotierte Ebenen – das Netz-SVG bleibt statisch (kein Dauer-Repaint). */
const Ambient = memo(function Ambient() {
  const R = 400;
  const tip = polar(R, -0.5);
  const box = (r: number) => ({
    left: C.x - r,
    top: C.y - r,
    width: r * 2,
    height: r * 2,
  });
  return (
    <>
      <div
        aria-hidden
        className={cn("absolute", s.ringDash)}
        style={box(R_COMPANY + 74)}
      >
        <svg
          viewBox={`${-(R_COMPANY + 74)} ${-(R_COMPANY + 74)} ${(R_COMPANY + 74) * 2} ${(R_COMPANY + 74) * 2}`}
          className="h-full w-full"
        >
          <circle
            r={R_COMPANY + 70}
            fill="none"
            stroke={CHALK}
            strokeOpacity="0.1"
            strokeDasharray="1 11"
            strokeWidth="6"
          />
        </svg>
      </div>
      <div aria-hidden className={cn("absolute", s.sweep)} style={box(R)}>
        <svg
          viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`}
          className="h-full w-full"
        >
          <defs>
            <linearGradient id="pg-sweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={CHALK} stopOpacity="0" />
              <stop offset="100%" stopColor={CHALK} stopOpacity="0.05" />
            </linearGradient>
          </defs>
          <path
            d={`M0 0 L${R} 0 A${R} ${R} 0 0 0 ${rd(tip.x - C.x)} ${rd(tip.y - C.y)} Z`}
            fill="url(#pg-sweep)"
          />
          <line
            x1="0"
            y1="0"
            x2={R}
            y2="0"
            stroke={CHALK}
            strokeOpacity="0.22"
          />
        </svg>
      </div>
    </>
  );
});

export function PlanNetwork({
  layout,
  fresh,
  spotlightId,
  reduced,
  loading,
  center,
}: Props) {
  const freshIds = new Set(fresh.map((f) => f.anonId));
  const spotCompanies = new Set(
    spotlightId && layout
      ? layout.edges
          .filter((e) => e.tenderId === spotlightId)
          .map((e) => e.companyAnonId)
      : [],
  );
  const spot = !!spotlightId;
  const nC = layout?.companies.length ?? 0;
  const strongOp = nC > 60 ? 0.3 : nC > 30 ? 0.4 : 0.55;
  const weakOp = nC > 60 ? 0.08 : nC > 30 ? 0.11 : 0.16;
  const nodeR = layout?.nodeR ?? 8;
  const ts = layout?.tenderSize ?? 12;
  const callouts = layout
    ? fresh
        .slice(0, 3)
        .map((f) => ({
          f,
          c: layout.companies.find((c) => c.anonId === f.anonId),
        }))
        .filter((x): x is { f: Arrival; c: NonNullable<typeof x.c> } => !!x.c)
    : [];

  return (
    <div className="absolute inset-0">
      <PlanGround />
      {!reduced && <Ambient />}
      <svg
        viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Live-Plan: Unternehmen und passende Ausschreibungen"
      >
        {layout && (
          <>
            {/* Sektoren je Bundesland */}
            <g>
              {layout.sectors.map((sec, idx) => {
                const mid = (sec.a0 + sec.a1) / 2;
                const lower = Math.sin(mid) > 0.15;
                const width = sec.a1 - sec.a0;
                const full = `${sec.land.toUpperCase()}  ${String(sec.count).padStart(2, "0")}`;
                const fits = full.length * 10.4 < width * R_LABEL - 16;
                const name = fits ? sec.land.toUpperCase() : landCode(sec.land);
                const lr = lower ? R_LABEL + 12 : R_LABEL;
                const pa = polar(lr, sec.a0);
                const pb = polar(lr, sec.a1);
                const large = width > Math.PI ? 1 : 0;
                const labelPath = lower
                  ? `M${pb.x.toFixed(1)} ${pb.y.toFixed(1)} A${lr} ${lr} 0 ${large} 0 ${pa.x.toFixed(1)} ${pa.y.toFixed(1)}`
                  : `M${pa.x.toFixed(1)} ${pa.y.toFixed(1)} A${lr} ${lr} 0 ${large} 1 ${pb.x.toFixed(1)} ${pb.y.toFixed(1)}`;
                const pid = `sec-${idx}-${sec.land.replace(/[^a-z]/gi, "")}`;
                const dim =
                  spot &&
                  !layout.companies.some(
                    (c) =>
                      c.bundesland === sec.land && spotCompanies.has(c.anonId),
                  );
                const e0 = [
                  polar(R_SECTOR - 6, sec.a0),
                  polar(R_SECTOR + 6, sec.a0),
                ];
                const e1 = [
                  polar(R_SECTOR - 6, sec.a1),
                  polar(R_SECTOR + 6, sec.a1),
                ];
                return (
                  <g
                    key={sec.land}
                    className={s.fadeIn}
                    style={{
                      opacity: dim ? 0.3 : 1,
                      transition: "opacity .8s",
                    }}
                  >
                    <path
                      d={sectorArc(R_SECTOR, sec.a0, sec.a1)}
                      fill="none"
                      stroke={CHALK}
                      strokeOpacity="0.5"
                      strokeWidth="1.2"
                      style={
                        {
                          d: `path("${sectorArc(R_SECTOR, sec.a0, sec.a1)}")`,
                          transition: "d 1.4s cubic-bezier(.22,1,.36,1)",
                        } as CSSProperties
                      }
                    />
                    <path
                      d={`M${e0[0].x} ${e0[0].y}L${e0[1].x} ${e0[1].y}M${e1[0].x} ${e1[0].y}L${e1[1].x} ${e1[1].y}`}
                      stroke={CHALK}
                      strokeOpacity="0.5"
                    />
                    <path id={pid} d={labelPath} fill="none" />
                    <text
                      key={labelPath}
                      className={s.fadeIn}
                      fill={CHALK}
                      fontSize="15"
                      style={{
                        fontFamily: "var(--font-mono)",
                        letterSpacing: "0.1em",
                      }}
                    >
                      <textPath
                        href={`#${pid}`}
                        startOffset="50%"
                        textAnchor="middle"
                      >
                        {name}
                        <tspan fill={MARK} fontWeight="500">
                          {" "}
                          {String(sec.count).padStart(2, "0")}
                        </tspan>
                      </textPath>
                    </text>
                  </g>
                );
              })}
            </g>

            {/* Kanten */}
            <g fill="none" strokeLinecap="round">
              {layout.edges.map((e, i) => {
                const on = spot && e.tenderId === spotlightId;
                const isFresh = freshIds.has(e.companyAnonId);
                const stroke = on || isFresh ? MARK : e.strong ? MARK : CHALK;
                const op = spot
                  ? on
                    ? 1
                    : 0.035
                  : isFresh
                    ? 0.95
                    : e.strong
                      ? strongOp
                      : weakOp;
                const w = on ? 2.6 : isFresh ? 2.2 : e.strong ? 1.3 : 1;
                return (
                  <path
                    key={e.key}
                    d={e.d}
                    pathLength={1}
                    className={reduced ? s.edgeFade : s.edge}
                    stroke={stroke}
                    strokeOpacity={op}
                    strokeWidth={w}
                    style={
                      {
                        d: `path("${e.d}")`,
                        animationDelay: isFresh
                          ? "0.35s"
                          : `${Math.min(2.6, 0.3 + i * 0.012)}s`,
                      } as CSSProperties
                    }
                  />
                );
              })}
            </g>

            {/* Ruhige Mitte: Messteller über den Kanten */}
            <circle
              cx={C.x}
              cy={C.y}
              r={R_TENDER - 38}
              fill={NIGHT}
              fillOpacity="0.94"
            />
            <circle
              cx={C.x}
              cy={C.y}
              r={R_TENDER - 38}
              fill="none"
              stroke={CHALK}
              strokeOpacity="0.18"
            />
            <circle
              cx={C.x}
              cy={C.y}
              r={R_TENDER - 44}
              fill="none"
              stroke={CHALK}
              strokeOpacity="0.08"
              strokeDasharray="1 5"
            />

            {/* Ausschreibungen */}
            <g>
              {layout.tenders.map((t) => {
                const on = t.id === spotlightId;
                const dim = spot && !on;
                const lp = polar(R_TENDER - 22, t.angle);
                return (
                  <g
                    key={t.id}
                    style={{
                      opacity: dim ? 0.35 : 1,
                      transition: "opacity .8s",
                    }}
                  >
                    {on && (
                      <rect
                        x={t.x - ts * 1.6}
                        y={t.y - ts * 1.6}
                        width={ts * 3.2}
                        height={ts * 3.2}
                        fill="none"
                        stroke={MARK}
                        strokeWidth="1.5"
                        className={s.fadeIn}
                      />
                    )}
                    <rect
                      x={t.x - ts / 2}
                      y={t.y - ts / 2}
                      width={ts}
                      height={ts}
                      fill={on ? MARK : NIGHT}
                      stroke={on ? MARK : CHALK}
                      strokeWidth="1.5"
                      transform={`rotate(${deg(t.angle) + 90} ${t.x} ${t.y})`}
                    />
                    <text
                      x={lp.x}
                      y={lp.y + 4}
                      textAnchor="middle"
                      fill={on ? MARK : CHALK}
                      fillOpacity={on ? 1 : 0.55}
                      fontSize={on ? 14 : 11}
                      style={{ fontFamily: "var(--font-mono)" }}
                    >
                      {String(t.no).padStart(2, "0")}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* Unternehmen (Messpunkte) */}
            <g>
              {layout.companies.map((c) => {
                const isFresh = freshIds.has(c.anonId);
                const on = spotCompanies.has(c.anonId);
                const dim = spot && !on && !isFresh;
                const r = on ? nodeR * 1.25 : nodeR;
                return (
                  <g
                    key={c.anonId}
                    className={s.node}
                    style={{
                      transform: `translate(${rd(c.x)}px, ${rd(c.y)}px)`,
                      opacity: dim ? 0.25 : 1,
                    }}
                  >
                    <g className={s.nodeEnter}>
                      {isFresh && !reduced && (
                        <circle
                          r={nodeR}
                          fill="none"
                          stroke={MARK}
                          strokeWidth="2"
                          className={s.pulse}
                        />
                      )}
                      <circle
                        r={r}
                        fill={isFresh || on ? MARK : NIGHT}
                        stroke={isFresh || on ? MARK : CHALK}
                        strokeWidth="1.6"
                        style={{ transition: "r .6s, fill .6s, stroke .6s" }}
                      />
                      <path
                        d={`M${-r - 3} 0H${-r + 2}M${r - 2} 0H${r + 3}M0 ${-r - 3}V${-r + 2}M0 ${r - 2}V${r + 3}`}
                        stroke={isFresh || on ? MARK : CHALK}
                        strokeOpacity="0.7"
                        strokeWidth="1"
                      />
                      <circle
                        r={Math.max(1.4, r * 0.24)}
                        fill={isFresh || on ? NIGHT : CHALK}
                      />
                    </g>
                  </g>
                );
              })}
            </g>

            {/* Marke „NEU“ am Messpunkt (ausführlich links im Schriftfeld) */}
            <g>
              {callouts.map(({ f, c }) => {
                const a = c.angle;
                // nach innen zeigen – außen liegen die Sektor-Beschriftungen
                const rc = Math.hypot(c.x - C.x, c.y - C.y);
                const p0 = polar(rc - nodeR - 4, a);
                const p1 = polar(rc - nodeR - 26, a);
                const p2 = polar(rc - nodeR - 32, a);
                const out = anchorFor(a);
                const anchor =
                  out === "start" ? "end" : out === "end" ? "start" : "middle";
                const dy =
                  anchor === "middle" ? (Math.sin(a) < 0 ? 16 : -4) : 7;
                return (
                  <g key={f.anonId} className={s.callout}>
                    <line
                      x1={p0.x}
                      y1={p0.y}
                      x2={p1.x}
                      y2={p1.y}
                      stroke={MARK}
                      strokeWidth="2"
                    />
                    <text
                      x={p2.x}
                      y={p2.y + dy}
                      textAnchor={anchor}
                      fill={MARK}
                      fontSize="20"
                      fontWeight="700"
                      stroke={NIGHT}
                      strokeWidth="6"
                      paintOrder="stroke"
                      style={{
                        fontFamily: "var(--font-display)",
                        letterSpacing: "0.08em",
                      }}
                    >
                      NEU
                    </text>
                  </g>
                );
              })}
            </g>
          </>
        )}

        {center && !loading && (
          <g key={center.label + center.value} className={s.fadeIn}>
            <text
              x={C.x}
              y={C.y + 22}
              textAnchor="middle"
              fill={center.accent ? MARK : CHALK}
              fontSize="76"
              fontWeight="600"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {center.value}
            </text>
            <text
              x={C.x}
              y={C.y + 50}
              textAnchor="middle"
              fill={CHALK}
              fillOpacity="0.7"
              fontSize="12"
              style={{
                fontFamily: "var(--font-mono)",
                letterSpacing: "0.16em",
              }}
            >
              {center.label.toUpperCase()}
            </text>
          </g>
        )}

        {loading && (
          <text
            x={C.x}
            y={C.y + 5}
            textAnchor="middle"
            fill={CHALK}
            fillOpacity="0.6"
            fontSize="13"
            className={s.breathe}
            style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.2em" }}
          >
            PLAN WIRD VERMESSEN …
          </text>
        )}
      </svg>
    </div>
  );
}
