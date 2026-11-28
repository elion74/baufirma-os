import { deadlineTier, formatDeadline, scoreTier } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

/** Score-Zahl mit dünnem Balken. ≥ 80 Akzent, 60–79 Vordergrund, sonst gedämpft, null = „–“. */
export function Score({
  score,
  className,
}: {
  score: number | null;
  className?: string;
}) {
  const tier = scoreTier(score);
  const tone =
    tier === "top"
      ? "text-brand"
      : tier === "good"
        ? "text-foreground"
        : "text-muted-foreground";
  const bar =
    tier === "top"
      ? "bg-brand"
      : tier === "good"
        ? "bg-foreground"
        : "bg-muted-foreground/60";
  return (
    <span
      className={cn("inline-flex w-9 flex-col gap-1", className)}
      title={score === null ? "nicht bewertet" : `Score ${score} von 100`}
    >
      <span
        className={cn(
          "text-[0.9375rem] leading-none font-semibold tabular-nums",
          tone,
        )}
      >
        {score === null ? "–" : score}
        <span className="sr-only">
          {score === null ? " nicht bewertet" : " von 100"}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="bg-border block h-[2px] w-full overflow-hidden rounded-full"
      >
        {score !== null && (
          <span
            className={cn("block h-full rounded-full", bar)}
            style={{ width: `${score}%` }}
          />
        )}
      </span>
    </span>
  );
}

/** Frist als Punkt + Text. ≤ 7 Tage danger, ≤ 21 warning, sonst gedämpft, abgelaufen durchgestrichen. */
export function DeadlineStatus({
  deadline,
  className,
}: {
  deadline: string | null;
  className?: string;
}) {
  const tier = deadlineTier(deadline);
  return (
    <span
      className={cn(
        "text-muted-foreground inline-flex items-center gap-1.5 text-[0.8125rem] whitespace-nowrap tabular-nums",
        tier === "expired" && "line-through",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          tier === "urgent" && "bg-danger",
          tier === "soon" && "bg-warning",
          (tier === "ok" || tier === "expired" || tier === "unknown") &&
            "bg-muted-foreground/50",
        )}
      />
      {formatDeadline(deadline)}
    </span>
  );
}
