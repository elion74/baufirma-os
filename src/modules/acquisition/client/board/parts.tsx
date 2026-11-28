"use client";

import type { Opportunity } from "@/shared/contracts";
import { daysUntil, deadlineTier, formatDate, formatDeadline, scoreTier, type DeadlineTier } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

/* ───────────── Score: kleine Vermesser-Skala mit Zahl ───────────── */

const SCORE_COLOR = {
  top: "var(--mark)",
  good: "var(--ink)",
  fair: "var(--steel)",
  low: "var(--score-low)",
  none: "var(--rule)",
} as const;

export function ScoreMark({ score, size = 34, className }: { score: number | null; size?: number; className?: string }) {
  const tier = scoreTier(score);
  const r = size / 2 - 2.5;
  const c = 2 * Math.PI * r;
  const frac = score === null ? 0 : Math.max(0, Math.min(100, score)) / 100;
  const color = SCORE_COLOR[tier];
  return (
    <span
      className={cn("relative inline-grid shrink-0 place-items-center", className)}
      style={{ width: size, height: size }}
      title={score === null ? "nicht bewertet" : `Passung ${score} von 100`}
    >
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--rule)" strokeWidth="1" />
        {/* Ticks alle 10 Punkte */}
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * 2 * Math.PI;
          const x1 = size / 2 + Math.cos(a) * (r + 1.5);
          const y1 = size / 2 + Math.sin(a) * (r + 1.5);
          const x2 = size / 2 + Math.cos(a) * (r + 2.5);
          const y2 = size / 2 + Math.sin(a) * (r + 2.5);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--rule)" strokeWidth="1" />;
        })}
        {score !== null && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeDasharray={`${c * frac} ${c}`}
          />
        )}
      </svg>
      <span
        className="font-mono leading-none font-medium tabular-nums"
        style={{
          fontSize: size >= 48 ? "1.125rem" : size >= 32 ? "0.6875rem" : "0.625rem", color: tier === "top" ? "var(--mark-ink)" : tier === "none" ? "var(--steel)" : "var(--ink)" }}
      >
        {score === null ? "—" : Math.round(score)}
      </span>
      <span className="sr-only">{score === null ? "nicht bewertet" : `Passung ${score} von 100`}</span>
    </span>
  );
}

/* ───────────── Frist ───────────── */

export const DEADLINE_EDGE: Record<DeadlineTier, string> = {
  urgent: "var(--deadline-urgent)",
  soon: "var(--deadline-soon)",
  ok: "var(--deadline-ok)",
  expired: "var(--score-low)",
  unknown: "var(--rule)",
};

const dayMonth = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit" });

export function DeadlineText({ iso, className, compact }: { iso: string | null; className?: string; compact?: boolean }) {
  const tier = deadlineTier(iso);
  if (compact && iso) {
    const d = daysUntil(iso) ?? 0;
    const rest = d < 0 ? "abgelaufen" : d === 0 ? "heute" : d === 1 ? "1 Tag" : `${d} Tage`;
    return (
      <span className={cn("font-mono text-[0.6875rem] tabular-nums", className)} title={`${formatDate(iso)} · ${formatDeadline(iso)}`}>
        <span className={cn(tier === "expired" ? "text-steel line-through" : "text-ink-2")}>{dayMonth.format(new Date(iso))}</span>
        <span
          className={cn(
            "ml-1.5",
            tier === "urgent" && "text-deadline-urgent font-semibold",
            tier === "soon" && "text-[#9a6a07] font-medium",
            tier === "ok" && "text-deadline-ok",
            tier === "expired" && "text-steel",
          )}
        >
          {rest}
        </span>
        <span className="sr-only">, {formatDeadline(iso)}</span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        "font-mono text-[0.6875rem] tabular-nums",
        tier === "expired" && "text-steel line-through",
        tier === "unknown" && "text-steel",
        tier === "urgent" && "text-deadline-urgent font-medium",
        (tier === "soon" || tier === "ok") && "text-ink-2",
        className,
      )}
    >
      {iso ? `${formatDate(iso)} · ${formatDeadline(iso)}` : "Frist unbekannt"}
    </span>
  );
}

/** Frist-Pille (für Detailansicht) */
export function DeadlinePill({ iso }: { iso: string | null }) {
  const tier = deadlineTier(iso);
  const styles: Record<DeadlineTier, string> = {
    urgent: "bg-deadline-urgent text-white",
    soon: "bg-deadline-soon text-ink",
    ok: "bg-deadline-ok text-white",
    expired: "bg-concrete text-steel line-through",
    unknown: "border border-dashed border-steel/60 text-steel",
  };
  return (
    <span className={cn("inline-flex h-5 items-center rounded-[2px] px-1.5 font-mono text-[0.6875rem] tabular-nums", styles[tier])}>
      {formatDeadline(iso)}
    </span>
  );
}

export function tenderDeadline(o: Opportunity): string | null {
  return o.match.tender.deadline ?? o.deadlines.find((d) => d.source === "tender")?.dueAt ?? null;
}
