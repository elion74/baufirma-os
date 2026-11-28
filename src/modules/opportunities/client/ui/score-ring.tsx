import { scoreTier, type ScoreTier } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

type Size = "sm" | "md" | "lg";

const DIM: Record<Size, { box: number; ticks: number; tick: number; major: number; gap: number; inset: number; font: string; stroke: number }> = {
  sm: { box: 38, ticks: 20, tick: 1.75, major: 3, gap: 1.25, inset: 2, font: "text-[0.875rem]", stroke: 1.75 },
  md: { box: 42, ticks: 20, tick: 2, major: 3.5, gap: 1.5, inset: 2.25, font: "text-[0.96875rem]", stroke: 2 },
  lg: { box: 136, ticks: 40, tick: 5, major: 10, gap: 5, inset: 9, font: "text-[2.75rem]", stroke: 3 },
};

const TIER_LABEL: Record<ScoreTier, string> = {
  top: "Top-Treffer",
  good: "guter Treffer",
  fair: "mittlerer Treffer",
  low: "geringer Treffer",
  none: "nicht bewertet",
};

/**
 * Vermesser-Skala: 20 bzw. 40 Teilstriche, Hauptstriche alle 25 Punkte.
 * Der Bogen auf der Skala zeigt den Score; die Scheibe in der Mitte trägt die Stufe:
 * top = Magenta gefüllt · good = Tinte gefüllt · fair = Stahl-Outline · low = gestrichelt · none = „—“
 */
export function ScoreRing({
  score,
  size = "md",
  showCaption = false,
  className,
}: {
  score: number | null | undefined;
  size?: Size;
  /** Beschriftung unter dem Ring (nur sinnvoll bei size="lg") */
  showCaption?: boolean;
  className?: string;
}) {
  const tier = scoreTier(score);
  const d = DIM[size];
  const c = d.box / 2;
  const rOuter = c - 0.5;
  const rArc = rOuter - d.major - d.gap;
  const value = tier === "none" ? 0 : Math.max(0, Math.min(100, score ?? 0));
  const circumference = 2 * Math.PI * rArc;
  const rDisc = rArc - d.inset;

  const ticks = Array.from({ length: d.ticks }, (_, i) => {
    const major = i % (d.ticks / 4) === 0;
    const a = (i / d.ticks) * Math.PI * 2 - Math.PI / 2;
    const len = major ? d.major : d.tick;
    const passed = tier !== "none" && i / d.ticks < value / 100;
    return { a, len, major, passed };
  });

  const discClass: Record<ScoreTier, string> = {
    top: "fill-mark-ink stroke-mark-ink",
    good: "fill-ink stroke-ink",
    fair: "fill-transparent stroke-steel",
    low: "fill-transparent stroke-score-low",
    none: "fill-transparent stroke-rule",
  };
  const arcClass: Record<ScoreTier, string> = {
    top: "stroke-mark-ink",
    good: "stroke-ink",
    fair: "stroke-steel",
    low: "stroke-score-low",
    none: "stroke-transparent",
  };
  const numClass: Record<ScoreTier, string> = {
    top: "text-white",
    good: "text-paper",
    fair: "text-ink",
    low: "text-steel",
    none: "text-steel",
  };

  const label = tier === "none" ? "Score: nicht bewertet" : `Score ${value} von 100, ${TIER_LABEL[tier]}`;

  return (
    <div className={cn("inline-flex shrink-0 flex-col items-center", className)}>
      <div className="relative" style={{ width: d.box, height: d.box }} role="img" aria-label={label}>
        <svg viewBox={`0 0 ${d.box} ${d.box}`} width={d.box} height={d.box} aria-hidden="true" className="block">
          {ticks.map((t, i) => (
            <line
              key={i}
              x1={c + Math.cos(t.a) * rOuter}
              y1={c + Math.sin(t.a) * rOuter}
              x2={c + Math.cos(t.a) * (rOuter - t.len)}
              y2={c + Math.sin(t.a) * (rOuter - t.len)}
              className={cn(
                t.passed ? (tier === "top" ? "stroke-mark-ink" : "stroke-ink-2") : t.major ? "stroke-steel" : "stroke-rule",
                size !== "lg" && !t.major && !t.passed && "opacity-70",
              )}
              strokeWidth={t.major ? (size === "lg" ? 1.5 : 1) : size === "lg" ? 1 : 0.75}
            />
          ))}
          {/* Skalen-Spur */}
          <circle cx={c} cy={c} r={rArc} fill="none" className="stroke-rule" strokeWidth={size === "lg" ? 1 : 0.75} />
          {/* Score-Bogen */}
          {tier !== "none" && (
            <circle
              cx={c}
              cy={c}
              r={rArc}
              fill="none"
              className={arcClass[tier]}
              strokeWidth={d.stroke}
              strokeDasharray={`${(value / 100) * circumference} ${circumference}`}
              transform={`rotate(-90 ${c} ${c})`}
              strokeLinecap="butt"
            />
          )}
          <circle
            cx={c}
            cy={c}
            r={rDisc}
            className={discClass[tier]}
            strokeWidth={1}
            strokeDasharray={tier === "low" || tier === "none" ? "2 2" : undefined}
          />
        </svg>
        <span
          className={cn(
            "font-display tabular absolute inset-0 grid place-items-center leading-none font-semibold",
            d.font,
            numClass[tier],
          )}
          aria-hidden="true"
        >
          {tier === "none" ? "—" : value}
        </span>
      </div>
      {showCaption && (
        <span className={cn("label-mono mt-2", tier === "top" ? "text-mark-ink" : "text-steel")}>
          {tier === "none" ? "nicht bewertet" : `${TIER_LABEL[tier]} · /100`}
        </span>
      )}
    </div>
  );
}
