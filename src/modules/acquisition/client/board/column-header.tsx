import { cn } from "@/shared/lib/utils";
import { BOARD_STATUS_CODE as STATUS_CODE, statusLabel, type BoardStatus as OpportunityStatus } from "../status";

export function ColumnHeader({ status, count, active }: { status: OpportunityStatus; count: number; active?: boolean }) {
  return (
    <header className="border-rule bg-paper relative flex h-[3.25rem] items-center gap-2.5 border-y px-3 pt-0.5">
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 -top-px h-[3px] transition-colors duration-150",
          active ? "bg-[var(--mark)]" : status === "lost" ? "bg-steel" : "bg-ink",
        )}
      />
      <span className="font-display text-ink text-[2rem] leading-[0.85] font-semibold tabular-nums">{STATUS_CODE[status]}</span>
      <span className="text-ink-2 line-clamp-2 flex-1 text-[0.8125rem] leading-[1.15] font-medium">{statusLabel(status)}</span>
      <span
        className={cn(
          "inline-flex h-5 min-w-5 items-center justify-center rounded-[2px] px-1 font-mono text-[0.6875rem] tabular-nums",
          count > 0 ? "bg-ink text-paper" : "border-rule text-steel border",
        )}
        aria-label={`${count} Chancen`}
      >
        {count}
      </span>
    </header>
  );
}
