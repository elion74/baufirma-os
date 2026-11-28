"use client";

import { forwardRef } from "react";
import type { Match } from "@/shared/view-models";
import { deadlineTier, formatDate, formatDeadline, formatDistance, scoreTier, UNKNOWN } from "@/shared/lib/format";

const RING_COLOR = { top: "#E0137A", good: "#16181A", fair: "#6B747C", low: "#B9B4AA", none: "#B9B4AA" } as const;
const DEADLINE_COLOR = {
  expired: "#6B747C",
  urgent: "#C8281E",
  soon: "#B07A0E",
  ok: "#2E6B4F",
  unknown: "#6B747C",
} as const;

/** Kompakter Vermesser-Ring mit Teilstrichen (eigenständig, unabhängig von WP2s ScoreRing) */
function MiniRing({ score }: { score: number | null }) {
  const tier = scoreTier(score);
  const r = 22;
  const c = 2 * Math.PI * r;
  const frac = score === null ? 0 : score / 100;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden className="shrink-0">
      {Array.from({ length: 20 }, (_, i) => {
        const a = (i / 20) * Math.PI * 2 - Math.PI / 2;
        const r1 = 26.5;
        const r2 = i % 5 === 0 ? 23.5 : 25;
        return (
          <line
            key={i}
            x1={28 + Math.cos(a) * r1}
            y1={28 + Math.sin(a) * r1}
            x2={28 + Math.cos(a) * r2}
            y2={28 + Math.sin(a) * r2}
            stroke="#B9B4AA"
            strokeWidth={1}
          />
        );
      })}
      <circle cx="28" cy="28" r={r} fill="none" stroke="#E7E4DD" strokeWidth="3" />
      {score !== null && (
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke={RING_COLOR[tier]}
          strokeWidth="3"
          strokeDasharray={`${c * frac} ${c}`}
          transform="rotate(-90 28 28)"
        />
      )}
      <text
        x="28"
        y="29"
        textAnchor="middle"
        dominantBaseline="middle"
        className="font-display"
        fontSize={score === null ? 14 : 19}
        fontWeight={700}
        fill={score === null ? "#6B747C" : "#16181A"}
      >
        {score === null ? "–" : Math.round(score)}
      </text>
    </svg>
  );
}

type Props = {
  match: Match;
  onClose: () => void;
  onOpen?: (id: string) => void;
};

export const InfoCard = forwardRef<HTMLDivElement, Props>(function InfoCard({ match, onClose, onOpen }, ref) {
  const t = match.tender;
  const dl = deadlineTier(t.deadline);
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`Ausschreibung: ${t.title}`}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
      className="fs-card pointer-events-auto w-full rounded-[3px] border border-rule bg-[#FBFAF7] text-ink shadow-[0_1px_0_rgba(22,24,26,0.04),0_8px_24px_-12px_rgba(22,24,26,0.25)] outline-none focus-visible:ring-2 focus-visible:ring-[#B00E60]"
    >
      <div className="flex items-center justify-between border-b border-rule px-3 py-1.5">
        <span className="label-mono text-steel">
          {match.score === null ? "Nicht bewertet" : "Match-Score"}
          {t.externalId ? ` · ${t.externalId}` : ""}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Schließen"
          className="-mr-1 grid size-6 place-items-center rounded-[2px] text-steel hover:bg-concrete hover:text-ink"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
            <path d="M1 1l8 8M9 1L1 9" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </button>
      </div>
      <div className="flex gap-3 px-3 pt-3">
        <MiniRing score={match.score} />
        <div className="min-w-0">
          <h3 className="line-clamp-3 text-[0.9rem] leading-snug font-semibold">{t.title}</h3>
          <p className="mt-0.5 truncate text-[0.8rem] text-ink-2">{t.buyer ?? `Auftraggeber ${UNKNOWN}`}</p>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 border-t border-rule font-mono text-[0.72rem]">
        <div className="border-r border-rule px-3 py-2">
          <dt className="label-mono text-[0.6rem] text-steel">Entfernung</dt>
          <dd className="tabular mt-0.5 text-ink">{formatDistance(match.distanceKm)}</dd>
        </div>
        <div className="px-3 py-2">
          <dt className="label-mono text-[0.6rem] text-steel">Frist · {formatDate(t.deadline, "short")}</dt>
          <dd className="tabular mt-0.5" style={{ color: DEADLINE_COLOR[dl] }}>
            <span className={dl === "expired" ? "line-through" : undefined}>{formatDeadline(t.deadline)}</span>
          </dd>
        </div>
      </dl>
      {onOpen && (
        <div className="border-t border-rule p-2">
          <button
            type="button"
            onClick={() => onOpen(match.id)}
            className="flex h-9 w-full items-center justify-between rounded-[2px] bg-ink px-3 text-[0.82rem] font-medium text-paper hover:bg-ink-2"
          >
            Details öffnen
            <svg width="14" height="10" viewBox="0 0 14 10" aria-hidden>
              <path d="M0 5h12M8 1l4 4-4 4" stroke="currentColor" strokeWidth="1.4" fill="none" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
});
