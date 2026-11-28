"use client";

import Link from "next/link";
import type { Match } from "@/shared/view-models";
import { deadlineTier, formatDistance } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { DeadlinePill, MatchScore, RecommendationTag, Unknown } from "../ui";

/** Spaltenraster der Desktop-Liste – Kopfzeile und Zeilen teilen es. */
export const ROW_GRID =
  "md:grid md:grid-cols-[2.75rem_minmax(0,1fr)_5.5rem_9.5rem] md:items-center md:gap-x-6 xl:grid-cols-[2.75rem_minmax(0,1fr)_6rem_10rem_7.5rem]";
export const ROW_GRID_COMPACT = "";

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
  const km = match.distanceKm === null ? null : formatDistance(match.distanceKm);

  return (
    <li className="relative">
      <Link
        href={href}
        data-row-index={index}
        onMouseEnter={() => onHover?.(match.id)}
        onFocus={() => onHover?.(match.id)}
        aria-current={selected ? "true" : undefined}
        className={cn(
          "relative flex gap-4 rounded-md px-3 py-4 outline-none transition-colors duration-150 md:px-4",
          !compact && ROW_GRID,
          "hover:bg-muted focus-visible:bg-muted focus-visible:ring-ring/50 focus-visible:ring-2",
          selected && "bg-brand-50 hover:bg-brand-50",
        )}
      >
        <div className={cn("shrink-0", expired && "opacity-50")}>
          <MatchScore score={match.score} size="md" />
        </div>

        <div className={cn("min-w-0 flex-1", expired && "opacity-60")}>
          <p className="text-foreground line-clamp-2 text-[0.9375rem] leading-snug font-medium">{t.title}</p>
          <p className="text-muted-foreground mt-1 truncate text-[0.8125rem]">
            {t.buyer ?? "Auftraggeber nicht angegeben"}
          </p>

          {/* Metazeile (mobil bzw. kompakt neben der Karte) */}
          <div
            className={cn(
              "text-muted-foreground mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem]",
              !compact && "md:hidden",
            )}
          >
            <DeadlinePill deadline={t.deadline} showDate={false} />
            <span className="tabular-nums">{km ?? <Unknown>Entfernung unbekannt</Unknown>}</span>
            {match.recommendation && <RecommendationTag value={match.recommendation} />}
            {match.opportunityId && <span className="text-brand">In Akquise</span>}
          </div>
        </div>

        {!compact && (
          <>
            <div className="text-muted-foreground hidden text-[0.8125rem] tabular-nums md:block">{km ?? <Unknown>Unbekannt</Unknown>}</div>
            <div className="hidden md:block">
              <DeadlinePill deadline={t.deadline} />
            </div>
            <div className="hidden flex-col items-start gap-0.5 xl:flex">
              <RecommendationTag value={match.recommendation} />
              {match.opportunityId && <span className="text-brand text-xs">In Akquise</span>}
            </div>
          </>
        )}
      </Link>
    </li>
  );
}

export function MatchRowSkeleton({ compact }: { compact?: boolean }) {
  return (
    <li className={cn("flex gap-4 px-3 py-4 md:px-4", !compact && ROW_GRID)} aria-hidden="true">
      <div className="bg-muted size-11 shrink-0 animate-pulse rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="bg-muted h-3.5 w-4/5 animate-pulse rounded" />
        <div className="bg-muted h-3 w-2/5 animate-pulse rounded" />
        <div className={cn("flex gap-2 pt-1", !compact && "md:hidden")}>
          <div className="bg-muted h-3 w-24 animate-pulse rounded" />
          <div className="bg-muted h-3 w-14 animate-pulse rounded" />
        </div>
      </div>
      {!compact && (
        <>
          <div className="bg-muted hidden h-3 w-12 animate-pulse rounded md:block" />
          <div className="bg-muted hidden h-3 w-24 animate-pulse rounded md:block" />
          <div className="bg-muted hidden h-3 w-16 animate-pulse rounded xl:block" />
        </>
      )}
    </li>
  );
}
