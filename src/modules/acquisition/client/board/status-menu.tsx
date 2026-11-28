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
import { BOARD_STATUSES as STATUS_ORDER, statusLabel, type BoardStatus as OpportunityStatus } from "../status";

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
          "text-muted-foreground hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground focus-visible:ring-ring/60 inline-flex items-center rounded-md transition-colors outline-none focus-visible:ring-2",
          variant === "icon"
            ? "size-7 justify-center"
            : "border-border text-foreground h-8 gap-1.5 border px-2.5 text-[0.8125rem] font-medium",
        )}
      >
        {variant === "icon" ? (
          <MoreHorizontal className="size-4" aria-hidden="true" />
        ) : (
          <>
            <ArrowRightLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            Status ändern
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 p-1">
        <DropdownMenuLabel className="text-muted-foreground px-2 py-1.5 text-xs font-medium">Verschieben nach</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {STATUS_ORDER.map((s) => (
          <DropdownMenuItem key={s} disabled={s === current} onSelect={() => onSelect(s)} className="gap-2.5 px-2 py-2 text-sm">
            <span className="flex-1">{statusLabel(s)}</span>
            {s === current && <Check className="text-muted-foreground size-3.5" aria-label="aktuell" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
