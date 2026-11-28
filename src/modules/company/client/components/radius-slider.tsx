"use client";

import { Slider } from "@/shared/ui/slider";
import { cn } from "@/shared/lib/utils";
import { RADIUS_MAX, RADIUS_MIN } from "../presets";

const MARKS = [10, 50, 100, 150, 200, 250, 300];

export function RadiusSlider({
  value,
  onChange,
  id,
  className,
  compact,
}: {
  value: number;
  onChange: (v: number) => void;
  id?: string;
  className?: string;
  /** kleinere Zahl, weniger Abstand */
  compact?: boolean;
}) {
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between">
        <span className={cn("font-display leading-none font-semibold tabular", compact ? "text-4xl" : "text-5xl")}>
          {value}
          <span className="text-steel ml-1.5 font-sans text-base font-normal">km</span>
        </span>
        <span className="label-mono text-steel">Luftlinie</span>
      </div>
      <Slider
        id={id}
        min={RADIUS_MIN}
        max={RADIUS_MAX}
        step={5}
        value={[value]}
        onValueChange={(v) => onChange(v[0] ?? value)}
        aria-label="Suchradius in Kilometern"
        className={cn(
          compact ? "mt-3 py-3" : "mt-6 py-3",
          "[&_[data-slot=slider-track]]:bg-rule [&_[data-slot=slider-track]]:h-[3px] [&_[data-slot=slider-track]]:rounded-none",
          "[&_[data-slot=slider-range]]:bg-mark-ink",
          "[&_[data-slot=slider-thumb]]:border-ink [&_[data-slot=slider-thumb]]:bg-paper [&_[data-slot=slider-thumb]]:size-6 [&_[data-slot=slider-thumb]]:border-2",
        )}
      />
      <div className="relative mt-1 h-4" aria-hidden>
        {MARKS.map((m) => (
          <span
            key={m}
            className="text-steel absolute -translate-x-1/2 font-mono text-[0.625rem] first:translate-x-0 last:-translate-x-full"
            style={{ left: `${((m - RADIUS_MIN) / (RADIUS_MAX - RADIUS_MIN)) * 100}%` }}
          >
            {m}
          </span>
        ))}
      </div>
    </div>
  );
}
