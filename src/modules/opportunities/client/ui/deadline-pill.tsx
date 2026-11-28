import { daysUntil, deadlineTier, formatDate, formatDeadline } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

const TIER_CLASS = {
  urgent: "border-deadline-urgent/45 bg-deadline-urgent/[0.07] text-deadline-urgent",
  soon: "border-deadline-soon/70 bg-deadline-soon/[0.14] text-ink",
  ok: "border-rule bg-transparent text-deadline-ok",
  expired: "border-rule bg-concrete/60 text-steel",
  unknown: "border-dashed border-rule bg-transparent text-steel",
} as const;

const MARK_CLASS = {
  urgent: "bg-deadline-urgent",
  soon: "bg-deadline-soon",
  ok: "bg-deadline-ok",
  expired: "bg-steel/50",
  unknown: "border border-steel/60",
} as const;

const dm = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit" });
function shortNumeric(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : dm.format(d);
}

/** Frist als Pill: „noch 12 Tage · 10.12.2026“. `null` → „Frist unbekannt“. */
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
  const d = daysUntil(deadline);
  const title = deadline ? `Angebotsfrist: ${formatDate(deadline)}` : "Frist in der Bekanntmachung nicht angegeben";
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-[2px] border px-1.5 font-mono text-[0.71875rem] leading-none whitespace-nowrap",
        TIER_CLASS[tier],
        className,
      )}
    >
      <span className={cn("size-1.5 shrink-0", MARK_CLASS[tier])} aria-hidden="true" />
      <span className={cn(tier === "expired" && "line-through")}>
        {tier === "unknown" ? "Frist unbekannt" : tier === "expired" ? "abgelaufen" : formatDeadline(deadline)}
      </span>
      {showDate && deadline && d !== null && (
        <span className={cn("opacity-65", tier === "expired" && "line-through")}>· {shortNumeric(deadline)}</span>
      )}
    </span>
  );
}
