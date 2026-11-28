"use client";

import { ArrowRight, X } from "lucide-react";
import { forwardRef } from "react";
import type { Match } from "@/shared/view-models";
import { formatDistance } from "@/shared/lib/format";
import { DeadlinePill, MatchScore, RecommendationTag } from "../ui";

type Props = {
  match: Match;
  onClose: () => void;
  onOpen?: (id: string) => void;
};

export const InfoCard = forwardRef<HTMLDivElement, Props>(function InfoCard({ match, onClose, onOpen }, ref) {
  const t = match.tender;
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
      className="fs-card bg-card text-foreground border-border focus-visible:ring-ring/60 pointer-events-auto w-full rounded-lg border shadow-sm outline-none focus-visible:ring-2"
    >
      <div className="flex gap-3 p-4 pb-3">
        <MatchScore score={match.score} size="md" />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-3 text-[0.9375rem] leading-snug font-medium">{t.title}</h3>
          <p className="text-muted-foreground mt-1 truncate text-[0.8125rem]">
            {t.buyer ?? "Auftraggeber nicht angegeben"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Schließen"
          className="text-muted-foreground hover:bg-muted hover:text-foreground -mt-1 -mr-1 grid size-7 shrink-0 place-items-center rounded-md transition-colors"
        >
          <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-3 text-[0.8125rem]">
        <DeadlinePill deadline={t.deadline} />
        <span className="tabular-nums">{formatDistance(match.distanceKm)}</span>
        {match.recommendation && <RecommendationTag value={match.recommendation} />}
      </div>
      {onOpen && (
        <div className="border-border border-t p-2">
          <button
            type="button"
            onClick={() => onOpen(match.id)}
            className="text-foreground hover:bg-muted flex h-9 w-full items-center justify-between rounded-md px-3 text-[0.8125rem] font-medium transition-colors"
          >
            Details öffnen
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
});
