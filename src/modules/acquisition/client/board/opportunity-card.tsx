"use client";

import Link from "next/link";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { MessageSquareText } from "lucide-react";
import type { Opportunity } from "@/shared/view-models";
import { boardStatusOf, type BoardStatus } from "../status";
import { deadlineTier } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { DEADLINE_EDGE, DeadlineText, ScoreMark, tenderDeadline } from "./parts";
import { StatusMenu } from "./status-menu";

type CardProps = {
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
  const tier = deadlineTier(dl);
  const notes = opp.notes.length;

  return (
    <div
      ref={ref}
      {...rest}
      className={cn(
        "group/card bg-card border-rule relative rounded-[3px] border border-l-0 outline-none select-none",
        "focus-visible:ring-2 focus-visible:ring-[var(--mark-ink)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--paper)]",
        overlay && "[&_a]:no-underline cursor-grabbing shadow-[0_10px_24px_-12px_rgb(22_24_26/0.35),0_2px_4px_-2px_rgb(22_24_26/0.15)] rotate-[0.6deg]",
        ghost && "opacity-40 [&>*]:invisible bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgb(211_207_198/0.5)_6px_7px)]",
        !overlay && !ghost && "hover:border-[#bdb8ad] cursor-grab touch-manipulation",
        className,
      )}
    >
      {/* Frist-Kante */}
      <span
        aria-hidden="true"
        className="absolute inset-y-[-1px] left-0 w-[3px] rounded-l-[3px]"
        style={{
          background:
            tier === "unknown"
              ? "repeating-linear-gradient(to bottom, var(--steel) 0 3px, transparent 3px 6px)"
              : DEADLINE_EDGE[tier],
        }}
      />
      <div className="py-2.5 pr-2.5 pl-3.5">
        <div className="flex items-start gap-2">
          <p className="text-steel min-w-0 flex-1 truncate pt-0.5 font-mono text-[0.625rem] tracking-wide uppercase">
            {t.externalId ? `TED ${t.externalId}` : "TED-Nr. unbekannt"}
            {menuVariant === "button" && t.locationLabel ? ` · ${t.locationLabel}` : ""}
          </p>
          <ScoreMark score={opp.match.score} size={30} className="-mt-0.5 -mr-0.5" />
        </div>
        <Link
          href={`/acquisition/${opp.id}`}
          draggable={false}
          className="text-ink -mt-2.5 block pr-8 text-[0.875rem] leading-snug font-medium underline-offset-[3px] outline-none hover:underline focus-visible:underline focus-visible:decoration-[var(--mark-ink)] focus-visible:decoration-2"
        >
          <span className="line-clamp-3">{t.title}</span>
        </Link>
        <p className="text-ink-2 mt-1 truncate text-xs">{t.buyer ?? "Auftraggeber unbekannt"}</p>
      </div>
      <div className="border-rule/80 flex min-h-8 items-center gap-2 border-t border-dashed py-1 pr-1.5 pl-3.5">
        <DeadlineText iso={dl} compact={menuVariant === "icon"} className="min-w-0 flex-1 truncate" />
        {notes > 0 && (
          <span className="text-steel inline-flex items-center gap-1 font-mono text-[0.6875rem] tabular-nums" title={`${notes} Notizen`}>
            <MessageSquareText className="size-3" aria-hidden="true" />
            {notes}
            <span className="sr-only">Notizen</span>
          </span>
        )}
        {!overlay && (
          <StatusMenu current={boardStatusOf(opp)} onSelect={(s) => onMove(opp, s)} variant={menuVariant} title={t.title} />
        )}
      </div>
    </div>
  );
}

export function SortableCard({ opp, onMove }: { opp: Opportunity; onMove: CardProps["onMove"] }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: opp.id,
    data: { type: "card", status: boardStatusOf(opp) },
  });
  return (
    <OpportunityCard
      ref={setNodeRef}
      opp={opp}
      onMove={onMove}
      ghost={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-roledescription="verschiebbare Karte"
    />
  );
}
