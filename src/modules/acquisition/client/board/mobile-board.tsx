"use client";

import { useMemo, useState } from "react";
import type { Opportunity } from "@/shared/contracts";
import { cn } from "@/shared/lib/utils";
import { groupByStatus } from "../hooks";
import {
  BOARD_STATUS_CODE as STATUS_CODE,
  BOARD_STATUSES as STATUS_ORDER,
  statusLabel,
  type BoardStatus as OpportunityStatus,
} from "../status";
import { OpportunityCard } from "./opportunity-card";

/** < 768 px: eine Phase zur Zeit, Wechsel über Segment-Tabs, Verschieben über „Status ändern“. */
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
      <div
        role="tablist"
        aria-label="Bauphasen"
        className="border-rule bg-paper sticky top-12 z-20 -mx-4 flex snap-x overflow-x-auto border-y px-4 [scrollbar-width:none]"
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
                "relative flex shrink-0 snap-start items-baseline gap-1.5 px-3 pt-3 pb-2.5 outline-none focus-visible:bg-concrete",
                sel ? "text-ink" : "text-steel",
              )}
            >
              <span className="font-display text-xl leading-none font-semibold tabular-nums">{STATUS_CODE[s]}</span>
              <span className="text-[0.8125rem] whitespace-nowrap">{statusLabel(s)}</span>
              <span className={cn("font-mono text-[0.6875rem] tabular-nums", sel ? "text-ink-2" : "text-steel")}>
                {cols[s].length}
              </span>
              {sel && <span aria-hidden="true" className="absolute inset-x-2 bottom-0 h-[3px] bg-[var(--mark)]" />}
            </button>
          );
        })}
      </div>
      <div id="akq-panel" role="tabpanel" aria-labelledby={`akq-tab-${tab}`} className="flex flex-col gap-2 pt-3">
        {list.map((o) => (
          <OpportunityCard key={o.id} opp={o} onMove={onMove} menuVariant="button" className="cursor-default" />
        ))}
        {list.length === 0 && (
          <div className="border-rule text-steel grid min-h-32 place-items-center rounded-[3px] border border-dashed px-6 text-center font-mono text-xs">
            Keine Chancen in Phase {STATUS_CODE[tab]} {statusLabel(tab)}
          </div>
        )}
      </div>
    </div>
  );
}
