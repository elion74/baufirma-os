import type { ScoreBreakdown } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";

export const SCORE_CRITERIA = [
  { key: "services", label: "Leistungsprofil", weight: 40 },
  { key: "distance", label: "Entfernung", weight: 25 },
  { key: "technical", label: "Technische Eignung", weight: 20 },
  { key: "capacity", label: "Kapazität", weight: 10 },
  { key: "deadline", label: "Frist", weight: 5 },
] as const satisfies readonly { key: keyof ScoreBreakdown; label: string; weight: number }[];

/** Aufschlüsselung der fünf Kriterien als dünne Balken. */
export function ScoreBreakdownBars({
  breakdown,
  className,
}: {
  breakdown: ScoreBreakdown | null | undefined;
  className?: string;
}) {
  if (!breakdown) {
    return (
      <p className={cn("text-muted-foreground text-[0.8125rem] leading-relaxed", className)}>
        Keine Aufschlüsselung verfügbar. Der Gesamtscore stammt aus der KI-Bewertung.
      </p>
    );
  }
  return (
    <div className={cn("w-full", className)}>
      <ul className="space-y-3">
        {SCORE_CRITERIA.map((c) => {
          const v = breakdown[c.key];
          return (
            <li key={c.key}>
              <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
                <span className="text-foreground truncate">
                  {c.label}
                  <span className="text-muted-foreground ml-1.5 text-xs">{c.weight} %</span>
                </span>
                <span className={cn("tabular-nums", v === null ? "text-muted-foreground" : "font-medium")}>
                  {v === null ? "–" : v}
                </span>
              </div>
              <div
                className="bg-muted mt-1.5 h-1 overflow-hidden rounded-full"
                role="meter"
                aria-label={`${c.label}, Gewicht ${c.weight} Prozent`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={v ?? undefined}
                aria-valuetext={v === null ? "unbekannt" : `${v} von 100`}
              >
                {v !== null && (
                  <div
                    className={cn(
                      "h-full rounded-full",
                      v >= 80 ? "bg-brand" : v >= 60 ? "bg-foreground/80" : "bg-muted-foreground/50",
                    )}
                    style={{ width: `${Math.max(2, v)}%` }}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-muted-foreground mt-3 text-xs">Gewichtung vorläufig, nicht validiert.</p>
    </div>
  );
}
