import { cn } from "@/shared/lib/utils";

type Size = "sm" | "md" | "lg";

const DIM: Record<Size, { box: number; stroke: number; font: string }> = {
  sm: { box: 36, stroke: 2.5, font: "text-[0.8125rem]" },
  md: { box: 44, stroke: 2.5, font: "text-[0.9375rem]" },
  lg: { box: 88, stroke: 4, font: "text-[1.75rem]" },
};

export type ScoreTone = "high" | "mid" | "low" | "none";

/** ≥ 80 Akzent · 60–79 Vordergrund · darunter gedämpft · null „–“ */
export function scoreTone(score: number | null | undefined): ScoreTone {
  if (score === null || score === undefined) return "none";
  if (score >= 80) return "high";
  if (score >= 60) return "mid";
  return "low";
}

export const SCORE_TEXT: Record<ScoreTone, string> = {
  high: "text-brand",
  mid: "text-foreground",
  low: "text-muted-foreground",
  none: "text-muted-foreground",
};

const STROKE: Record<ScoreTone, string> = {
  high: "stroke-brand",
  mid: "stroke-foreground",
  low: "stroke-muted-foreground/60",
  none: "stroke-transparent",
};

export const SCORE_LABEL: Record<ScoreTone, string> = {
  high: "Sehr passend",
  mid: "Passend",
  low: "Wenig passend",
  none: "Nicht bewertet",
};

/** Match-Score: Zahl im dünnen Fortschrittsbogen. */
export function MatchScore({
  score,
  size = "md",
  showCaption = false,
  className,
}: {
  score: number | null | undefined;
  size?: Size;
  /** Kurzer Text unter dem Bogen */
  showCaption?: boolean;
  className?: string;
}) {
  const tone = scoreTone(score);
  const d = DIM[size];
  const c = d.box / 2;
  const r = c - d.stroke / 2 - 0.5;
  const value = tone === "none" ? 0 : Math.max(0, Math.min(100, Math.round(score ?? 0)));
  const circ = 2 * Math.PI * r;
  const label =
    tone === "none" ? "Score: nicht bewertet" : `Score ${value} von 100, ${SCORE_LABEL[tone].toLowerCase()}`;

  return (
    <div className={cn("inline-flex shrink-0 flex-col items-center", className)}>
      <div className="relative" style={{ width: d.box, height: d.box }} role="img" aria-label={label}>
        <svg viewBox={`0 0 ${d.box} ${d.box}`} width={d.box} height={d.box} aria-hidden="true" className="block">
          <circle cx={c} cy={c} r={r} fill="none" className="stroke-border" strokeWidth={d.stroke} />
          {tone !== "none" && (
            <circle
              cx={c}
              cy={c}
              r={r}
              fill="none"
              className={STROKE[tone]}
              strokeWidth={d.stroke}
              strokeLinecap="round"
              strokeDasharray={`${(value / 100) * circ} ${circ}`}
              transform={`rotate(-90 ${c} ${c})`}
            />
          )}
        </svg>
        <span
          className={cn(
            "absolute inset-0 grid place-items-center leading-none font-semibold tabular-nums",
            d.font,
            SCORE_TEXT[tone],
          )}
          aria-hidden="true"
        >
          {tone === "none" ? "–" : value}
        </span>
      </div>
      {showCaption && (
        <span className={cn("mt-2 text-[0.8125rem]", tone === "high" ? "text-brand" : "text-muted-foreground")}>
          {SCORE_LABEL[tone]}
        </span>
      )}
    </div>
  );
}

/** Kompakte Inline-Variante: Zahl + dünner Balken (Karten, Kanban). */
export function MatchScoreInline({ score, className }: { score: number | null | undefined; className?: string }) {
  const tone = scoreTone(score);
  const value = tone === "none" ? 0 : Math.max(0, Math.min(100, Math.round(score ?? 0)));
  return (
    <span
      className={cn("inline-flex items-center gap-2", className)}
      role="img"
      aria-label={tone === "none" ? "Score: nicht bewertet" : `Score ${value} von 100`}
    >
      <span className={cn("text-[0.8125rem] font-semibold tabular-nums", SCORE_TEXT[tone])} aria-hidden="true">
        {tone === "none" ? "–" : value}
      </span>
      <span className="bg-border relative h-1 w-10 overflow-hidden rounded-full" aria-hidden="true">
        {tone !== "none" && (
          <span
            className={cn(
              "absolute inset-y-0 left-0 rounded-full",
              tone === "high" ? "bg-brand" : tone === "mid" ? "bg-foreground" : "bg-muted-foreground/60",
            )}
            style={{ width: `${value}%` }}
          />
        )}
      </span>
    </span>
  );
}

/** @deprecated Alias für bestehende Importe – bitte `MatchScore` verwenden. */
export const ScoreRing = MatchScore;
