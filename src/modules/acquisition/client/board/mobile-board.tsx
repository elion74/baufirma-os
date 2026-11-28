"use client";

import { useMemo, useState } from "react";
import type { Opportunity } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { groupByStatus } from "../hooks";
import { BOARD_STATUSES as STATUS_ORDER, statusLabel, type BoardStatus as OpportunityStatus } from "../status";
import { OpportunityCard } from "./opportunity-card";

/** < 768 px: eine Phase zur Zeit, Wechsel über Tabs, Verschieben über „Status ändern“. */
export function MobileBoard({
  items,
  onMove,
}: {
  items: Opportunity[];
  onMove: (opp: Opportunity, status: OpportunityStatus) => void;
}) {
  const cols = useMemo(() => groupByStatus(items), [items]);
  const [tab, setTab] = useState<OpportunityStatus>(() => STATUS_ORDER.find((s) => cols[s].length > 0) ?? "interesting");
  const list = cols[tab];

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = STATUS_ORDER[(i + d + STATUS_ORDER.length) % STATUS_ORDER.length];
    setTab(next);
    document.getElementById(`akq-tab-${next}`)?.focus();
  };

  return (
    <div>
      <div className="bg-background/95 sticky top-12 z-20 -mx-4 px-4 py-2 backdrop-blur-sm">
        <div
          role="tablist"
          aria-label="Phasen"
          className="bg-muted flex snap-x gap-0.5 overflow-x-auto rounded-lg p-0.5 [scrollbar-width:none]"
        >
          {STATUS_ORDER.map((s, i) => {
            const sel = s === tab;
            return (
              <button
                key={s}
                id={`akq-tab-${s}`}
                role="tab"
                type="button"
                aria-selected={sel}
                aria-controls="akq-panel"
                tabIndex={sel ? 0 : -1}
                onClick={() => setTab(s)}
                onKeyDown={(e) => onKey(e, i)}
                className={cn(
                  "focus-visible:ring-ring/60 flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-md px-3 text-[0.8125rem] whitespace-nowrap transition-colors duration-150 outline-none focus-visible:ring-2",
                  sel ? "bg-card text-foreground font-medium shadow-sm" : "text-muted-foreground",
                )}
              >
                {statusLabel(s)}
                <span className={cn("tabular-nums", sel ? "text-muted-foreground" : "text-muted-foreground/80")}>
                  {cols[s].length}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div
        id="akq-panel"
        role="tabpanel"
        aria-labelledby={`akq-tab-${tab}`}
        className="bg-muted -mx-1 mt-1 flex flex-col gap-2 rounded-lg p-2"
      >
        {list.map((o) => (
          <OpportunityCard key={o.id} opp={o} onMove={onMove} menuVariant="button" className="cursor-default" />
        ))}
        {list.length === 0 && (
          <div className="text-muted-foreground grid min-h-32 place-items-center px-6 text-center text-sm">
            Keine Ausschreibungen in „{statusLabel(tab)}“
          </div>
        )}
      </div>
    </div>
  );
}
