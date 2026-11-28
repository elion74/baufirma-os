"use client";

import Link from "next/link";
import type { Match } from "@/shared/view-models";
import { deadlineTier, formatDistance } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { DeadlinePill, RecommendationTag, ScoreRing, Unknown } from "../ui";

/** Spaltenraster der Desktop-Tabelle – Kopfzeile und Zeilen teilen es. */
export const ROW_GRID =
  "xl:grid xl:grid-cols-[2.75rem_minmax(0,1fr)_minmax(9rem,12rem)_10.25rem_8.25rem_6.75rem] xl:items-center xl:gap-x-4";
export const ROW_GRID_COMPACT = "xl:grid xl:grid-cols-[2.75rem_minmax(0,1fr)_8.5rem] xl:items-start xl:gap-x-4";

export function MatchRow({
  match,
  href,
  index,
  selected,
  compact,
  onHover,
}: {
  match: Match;
  href: string;
  index: number;
  selected?: boolean;
  /** schmale Variante neben der Karte */
  compact?: boolean;
  onHover?: (id: string | null) => void;
}) {
  const t = match.tender;
  const expired = deadlineTier(t.deadline) === "expired";
  const cpv = t.cpvCodes[0];

  return (
    <li className="group/row relative">
      <Link
        href={href}
        data-row-index={index}
        onMouseEnter={() => onHover?.(match.id)}
        onFocus={() => onHover?.(match.id)}
        aria-current={selected ? "true" : undefined}
        className={cn(
          "relative flex gap-3 px-4 py-3 outline-none transition-colors duration-150 xl:px-5 xl:py-2",
          compact ? ROW_GRID_COMPACT : ROW_GRID,
          "hover:bg-[#efece5] focus-visible:bg-[#efece5]",
          selected && "bg-[#efece5]",
          "focus-visible:outline-none",
        )}
      >
        {/* Fokus/Auswahl-Kante */}
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 left-0 w-[3px] bg-transparent transition-colors",
            "group-has-[a:focus-visible]/row:bg-mark-ink",
            selected && "bg-mark-ink",
          )}
        />

        <div className={cn("pt-0.5 xl:pt-0", expired && "opacity-55")}>
          <ScoreRing score={match.score} size="sm" className="xl:hidden" />
          <ScoreRing score={match.score} size="md" className="hidden xl:inline-flex" />
        </div>

        {/* Titel + Auftraggeber */}
        <div className={cn("min-w-0 flex-1", expired && "opacity-60")}>
          <p className={cn("text-ink line-clamp-2 text-[0.9375rem] leading-snug font-medium xl:text-sm", !compact && "xl:line-clamp-1")}>
            {t.title}
          </p>
          <p className="text-ink-2 mt-0.5 truncate text-[0.8125rem]">
            {t.buyer ?? <Unknown>Auftraggeber unbekannt</Unknown>}
          </p>

          {/* Mobile-Metazeile */}
          <div className={cn("mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5", !compact && "xl:hidden")}>
            <DeadlinePill deadline={t.deadline} showDate={false} />
            <span className="text-ink-2 tabular font-mono text-[0.71875rem]">
              {match.distanceKm === null ? <Unknown>Entf. unbekannt</Unknown> : formatDistance(match.distanceKm)}
            </span>
            <span className="text-steel min-w-0 truncate text-xs">{t.locationLabel ?? ""}</span>
            {match.opportunityId && <span className="label-mono text-ink-2">· in Akquise</span>}
          </div>
        </div>

        {compact ? (
          <div className="hidden flex-col items-end gap-1.5 xl:flex">
            <RecommendationTag value={match.recommendation} />
          </div>
        ) : (
          <>
            {/* Ort + Entfernung */}
            <div className="hidden min-w-0 xl:block">
              <p className="truncate text-[0.8125rem]">{t.locationLabel ?? <Unknown>Ort unbekannt</Unknown>}</p>
              <p className="text-steel tabular mt-0.5 font-mono text-[0.71875rem]">
                {match.distanceKm === null ? <Unknown>Entfernung unbekannt</Unknown> : `${formatDistance(match.distanceKm)} Luftlinie`}
              </p>
            </div>
            <div className="hidden xl:block">
              <DeadlinePill deadline={t.deadline} />
            </div>
            <div className="hidden xl:flex xl:flex-col xl:items-start xl:gap-1">
              <RecommendationTag value={match.recommendation} />
              {match.opportunityId && <span className="label-mono text-ink-2">in Akquise</span>}
            </div>
            <div className="hidden min-w-0 xl:block">
              {cpv ? (
                <span className="flex items-center gap-1" title={cpv.label ? `CPV ${cpv.code} – ${cpv.label}` : `CPV ${cpv.code}`}>
                  <span className="text-ink-2 tabular font-mono text-[0.75rem]">{cpv.code}</span>
                  {t.cpvCodes.length > 1 && (
                    <span className="text-steel font-mono text-[0.6875rem]">+{t.cpvCodes.length - 1}</span>
                  )}
                </span>
              ) : (
                <Unknown>kein CPV</Unknown>
              )}
            </div>
          </>
        )}
      </Link>
    </li>
  );
}

export function MatchRowSkeleton({ compact }: { compact?: boolean }) {
  return (
    <li className={cn("flex gap-3 px-4 py-3 xl:px-5 xl:py-2.5", compact ? ROW_GRID_COMPACT : ROW_GRID)} aria-hidden="true">
      <div className="border-rule size-9 animate-pulse rounded-full border xl:size-11" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="bg-concrete h-3.5 w-4/5 animate-pulse rounded-[2px]" />
        <div className="bg-concrete/70 h-3 w-2/5 animate-pulse rounded-[2px]" />
        <div className={cn("flex gap-2 pt-1", !compact && "xl:hidden")}>
          <div className="bg-concrete/70 h-5 w-24 animate-pulse rounded-[2px]" />
          <div className="bg-concrete/70 h-5 w-14 animate-pulse rounded-[2px]" />
        </div>
      </div>
      {!compact && (
        <>
          <div className="hidden space-y-2 xl:block">
            <div className="bg-concrete h-3 w-28 animate-pulse rounded-[2px]" />
            <div className="bg-concrete/70 h-3 w-16 animate-pulse rounded-[2px]" />
          </div>
          <div className="bg-concrete/70 hidden h-6 w-32 animate-pulse rounded-[2px] xl:block" />
          <div className="bg-concrete/70 hidden h-6 w-20 animate-pulse rounded-[2px] xl:block" />
          <div className="bg-concrete/70 hidden h-6 w-20 animate-pulse rounded-[2px] xl:block" />
        </>
      )}
    </li>
  );
}
