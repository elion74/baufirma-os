"use client";

import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import type { Opportunity } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { floatingShadow } from "@/shared/ui/surface";
import { DeadlinePill, MatchScoreInline } from "@/modules/opportunities/client/ui";
import { boardStatusOf, type BoardStatus } from "../status";
import { tenderDeadline } from "./parts";
import { StatusMenu } from "./status-menu";

export type CardProps = {
  opp: Opportunity;
  onMove: (opp: Opportunity, status: BoardStatus) => void;
  /** Darstellung im DragOverlay (angehoben) */
  overlay?: boolean;
  /** Platzhalter an der Ursprungsstelle während des Ziehens */
  ghost?: boolean;
  menuVariant?: "icon" | "button";
} & React.HTMLAttributes<HTMLDivElement>;

export function OpportunityCard({
  opp,
  onMove,
  overlay,
  ghost,
  menuVariant = "icon",
  className,
  ref,
  ...rest
}: CardProps & { ref?: React.Ref<HTMLDivElement> }) {
  const t = opp.match.tender;
  const dl = tenderDeadline(opp);
  const notes = opp.notes.length;

  return (
    <div
      ref={ref}
      {...rest}
      className={cn(
        "group/card bg-card relative rounded-lg outline-none select-none",
        "ring-border/0 ring-1 transition-[box-shadow,opacity] duration-150 ease-[cubic-bezier(0.2,0,0,1)]",
        "focus-visible:ring-ring focus-visible:ring-2",
        overlay && cn("ring-border cursor-grabbing [&_a]:no-underline", floatingShadow),
        ghost && "bg-border/50 ring-0 [&>*]:invisible",
        !overlay && !ghost && "hover:ring-border cursor-grab touch-manipulation",
        className,
      )}
    >
      <div className={cn("pt-3 pb-2 pl-3.5", menuVariant === "icon" ? "pr-8" : "pr-3.5")}>
        <Link
          href={`/acquisition/${opp.id}`}
          draggable={false}
          className="text-foreground decoration-border block text-[0.875rem] leading-snug font-medium underline-offset-[3px] outline-none hover:underline focus-visible:underline"
        >
          <span className="line-clamp-3">{t.title}</span>
        </Link>
        <p className="text-muted-foreground mt-1 truncate text-[0.8125rem]">{t.buyer ?? "Auftraggeber nicht angegeben"}</p>
      </div>
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 pr-1.5 pb-2.5 pl-3.5">
        <MatchScoreInline score={opp.match.score} />
        <DeadlinePill deadline={dl} showDate={false} className="text-xs" />
        {notes > 0 && (
          <span
            className="text-muted-foreground inline-flex items-center gap-1 text-xs tabular-nums"
            title={`${notes} Notizen`}
          >
            <MessageSquareText className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            {notes}
            <span className="sr-only">Notizen</span>
          </span>
        )}
        {!overlay && menuVariant === "button" && (
          <span className="ml-auto">
            <StatusMenu current={boardStatusOf(opp)} onSelect={(s) => onMove(opp, s)} variant="button" title={t.title} />
          </span>
        )}
      </div>
      {!overlay && menuVariant === "icon" && (
        <span className="absolute top-2 right-1.5">
          <StatusMenu current={boardStatusOf(opp)} onSelect={(s) => onMove(opp, s)} variant="icon" title={t.title} />
        </span>
      )}
    </div>
  );
}
