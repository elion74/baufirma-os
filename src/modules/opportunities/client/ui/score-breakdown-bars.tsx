import type { ScoreBreakdown } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";

export const SCORE_CRITERIA = [
  { key: "services", label: "Leistungsprofil", weight: 40 },
  { key: "distance", label: "Entfernung", weight: 25 },
  { key: "technical", label: "Technische Eignung", weight: 20 },
  { key: "capacity", label: "Kapazität", weight: 10 },
  { key: "deadline", label: "Frist", weight: 5 },
] as const satisfies readonly { key: keyof ScoreBreakdown; label: string; weight: number }[];

/** Aufschlüsselung der fünf Kriterien mit (vorläufigen) Gewichten. */
export function ScoreBreakdownBars({
  breakdown,
  className,
}: {
  breakdown: ScoreBreakdown | null | undefined;
  className?: string;
}) {
  const missing = !breakdown;
  return (
    <div className={cn("w-full", className)}>
      {missing && (
        <p className="border-rule text-ink-2 mb-3 border border-dashed px-2.5 py-2 text-[0.8125rem] leading-snug">
          Keine Aufschlüsselung vom Backend – Gesamtscore aus KI-Bewertung.
          <span className="text-steel mt-0.5 block font-mono text-[0.6875rem]">Legende: Kriterien und Gewichte</span>
        </p>
      )}
      <div className="label-mono text-steel mb-2 grid grid-cols-[minmax(0,1fr)_2.5rem_2rem] gap-x-3">
        <span>Kriterium</span>
        <span className="text-right">Gew.</span>
        <span className="text-right">{missing ? "" : "Wert"}</span>
      </div>
      <ul className="divide-rule border-rule divide-y border-y">
        {SCORE_CRITERIA.map((c) => {
          const v = breakdown?.[c.key] ?? null;
          return (
            <li key={c.key} className="py-2">
              <div className="grid grid-cols-[minmax(0,1fr)_2.5rem_2rem] items-baseline gap-x-3">
                <span className="truncate text-[0.8125rem]">{c.label}</span>
                <span className="text-steel tabular text-right font-mono text-[0.6875rem]">{c.weight} %</span>
                <span className="tabular text-right font-mono text-[0.8125rem] font-medium">
                  {v === null ? <span className="text-steel">{missing ? "" : "—"}</span> : v}
                </span>
              </div>
              <div
                className="relative mt-1.5 h-1.5"
                role="meter"
                aria-label={`${c.label}, Gewicht ${c.weight} Prozent`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={v ?? undefined}
                aria-valuetext={v === null ? "unbekannt" : `${v} von 100`}
              >
                <div
                  className={cn(
                    "absolute inset-x-0 top-1/2 -translate-y-1/2 border-t",
                    v === null ? "border-dashed border-steel/50" : "border-rule",
                  )}
                />
                {[25, 50, 75].map((t) => (
                  <span key={t} className="bg-rule absolute top-0 h-full w-px" style={{ left: `${t}%` }} />
                ))}
                {v !== null && (
                  <div
                    className={cn("absolute inset-y-0 left-0", v >= 40 ? "bg-ink" : "bg-steel/60")}
                    style={{ width: `${Math.max(1.5, v)}%` }}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-steel mt-2 font-mono text-[0.6875rem]">vorläufige Gewichtung – nicht validiert</p>
    </div>
  );
}
