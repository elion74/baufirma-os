"use client";

import { Slider } from "@/shared/ui/slider";
import { cn } from "@/shared/lib/utils";
import { RADIUS_MAX, RADIUS_MIN } from "../presets";

export function RadiusSlider({
  value,
  onChange,
  id,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  id?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <Slider
        id={id}
        min={RADIUS_MIN}
        max={RADIUS_MAX}
        step={5}
        value={[value]}
        onValueChange={(v) => onChange(v[0] ?? value)}
        aria-label="Suchradius in Kilometern"
        aria-valuetext={`${value} Kilometer`}
        className={cn(
          "py-3",
          "[&_[data-slot=slider-track]]:bg-muted [&_[data-slot=slider-track]]:h-1",
          "[&_[data-slot=slider-range]]:bg-brand",
          "[&_[data-slot=slider-thumb]]:border-brand [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-thumb]]:border-2 [&_[data-slot=slider-thumb]]:bg-white",
        )}
      />
      <div className="text-muted-foreground flex justify-between text-[0.8125rem] tabular-nums" aria-hidden>
        <span>{RADIUS_MIN} km</span>
        <span>{RADIUS_MAX} km</span>
      </div>
    </div>
  );
}
