import { deadlineTier, formatDate, formatDeadline } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

const DOT = {
  urgent: "bg-danger",
  soon: "bg-warning",
  ok: "bg-muted-foreground/50",
  expired: "bg-muted-foreground/40",
  unknown: "ring-1 ring-inset ring-muted-foreground/50",
} as const;

const TEXT = {
  urgent: "text-foreground",
  soon: "text-foreground",
  ok: "text-muted-foreground",
  expired: "text-muted-foreground",
  unknown: "text-muted-foreground",
} as const;

const dm = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit" });
function shortNumeric(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : dm.format(d);
}

/** Frist als Punkt + Text: „noch 12 Tage · 10.12.“. `null` → „Frist unbekannt“. */
export function DeadlinePill({
  deadline,
  showDate = true,
  className,
}: {
  deadline: string | null | undefined;
  showDate?: boolean;
  className?: string;
}) {
  const tier = deadlineTier(deadline);
  const title = deadline ? `Angebotsfrist: ${formatDate(deadline)}` : "Frist in der Bekanntmachung nicht angegeben";
  return (
    <span
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 text-[0.8125rem] whitespace-nowrap",
        TEXT[tier],
        className,
      )}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", DOT[tier])} aria-hidden="true" />
      <span className={cn(tier === "expired" && "line-through")}>
        {tier === "unknown" ? "Frist unbekannt" : tier === "expired" ? "abgelaufen" : formatDeadline(deadline)}
      </span>
      {showDate && deadline && tier !== "unknown" && (
        <span className={cn("text-muted-foreground tabular-nums", tier === "expired" && "line-through")}>
          · {shortNumeric(deadline)}
        </span>
      )}
    </span>
  );
}

/** v2-Name. */
export const DeadlineStatus = DeadlinePill;
