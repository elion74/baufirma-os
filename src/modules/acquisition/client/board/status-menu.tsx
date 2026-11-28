"use client";

import { ArrowRightLeft, Check, MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { cn } from "@/shared/lib/utils";
import {
  BOARD_STATUS_CODE as STATUS_CODE,
  BOARD_STATUSES as STATUS_ORDER,
  statusLabel,
  type BoardStatus as OpportunityStatus,
} from "../status";

/** „Status ändern“ – primärer Weg auf Mobile, barrierefreie Alternative zu Drag & Drop. */
export function StatusMenu({
  current,
  onSelect,
  variant = "icon",
  title,
}: {
  current: OpportunityStatus;
  onSelect: (s: OpportunityStatus) => void;
  variant?: "icon" | "button";
  title: string;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        // Kein Drag-Start beim Antippen des Menüs
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        aria-label={`Status ändern: ${title}`}
        className={cn(
          "text-ink-2 hover:bg-concrete hover:text-ink aria-expanded:bg-concrete inline-flex items-center rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--mark-ink)]",
          variant === "icon" ? "size-6 justify-center" : "border-rule h-8 gap-1.5 border px-2.5 text-xs font-medium",
        )}
      >
        {variant === "icon" ? (
          <MoreHorizontal className="size-4" aria-hidden="true" />
        ) : (
          <>
            <ArrowRightLeft className="size-3.5" aria-hidden="true" />
            Status ändern
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-[3px] p-1 shadow-none ring-1 ring-[var(--rule)]">
        <DropdownMenuLabel className="label-mono text-steel px-2 py-1.5">Verschieben nach</DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-rule" />
        {STATUS_ORDER.map((s) => (
          <DropdownMenuItem
            key={s}
            disabled={s === current}
            onSelect={() => onSelect(s)}
            className="gap-2.5 rounded-[2px] px-2 py-2 text-sm"
          >
            <span className="font-display text-steel w-5 text-base leading-none font-semibold">{STATUS_CODE[s]}</span>
            <span className="flex-1">{statusLabel(s)}</span>
            {s === current && <Check className="text-steel size-3.5" aria-label="aktuell" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
