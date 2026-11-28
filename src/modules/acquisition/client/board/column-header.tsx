import { cn } from "@/shared/lib/utils";
import { statusLabel, type BoardStatus as OpportunityStatus } from "../status";

/** Spaltenkopf: Name + Anzahl, ruhig. */
export function ColumnHeader({ status, count, active }: { status: OpportunityStatus; count: number; active?: boolean }) {
  return (
    <header className="flex h-9 items-center gap-2 px-2">
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-[0.8125rem] font-medium transition-colors duration-150",
          active ? "text-brand" : "text-foreground",
        )}
      >
        {statusLabel(status)}
      </span>
      <span className="text-muted-foreground text-[0.8125rem] tabular-nums" aria-label={`${count} Ausschreibungen`}>
        {count}
      </span>
    </header>
  );
}
