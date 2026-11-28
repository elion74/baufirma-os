"use client";

import { cn } from "@/shared/lib/utils";
import { s } from "./present-classes";

/** Eine Split-Flap-Kachel; Remount per key löst den Klapp-Effekt aus. */
function Flap({
  ch,
  blank,
  size,
}: {
  ch: string;
  blank: boolean;
  size: "xl" | "lg" | "sm";
}) {
  const dims =
    size === "xl"
      ? "h-[104px] w-[68px] text-[88px]"
      : size === "lg"
        ? "h-[80px] w-[52px] text-[66px]"
        : "h-[44px] w-[30px] text-[36px]";
  return (
    <span
      className={cn(
        s.flap,
        "relative inline-flex items-center justify-center overflow-hidden rounded-[3px] bg-[#1c1f22] shadow-[inset_0_-1px_0_rgb(0_0_0/0.6),0_1px_0_rgb(242_239_230/0.06)]",
        dims,
      )}
    >
      <span
        key={ch}
        className={cn(
          s.flapIn,
          "font-display text-chalk leading-none font-semibold tabular-nums",
        )}
      >
        {blank ? " " : ch}
      </span>
      {/* Klappfuge */}
      <span
        aria-hidden
        className="absolute inset-x-0 top-1/2 h-px -translate-y-px bg-[#111315]"
      />
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.04] to-transparent"
      />
    </span>
  );
}

export function FlapNumber({
  value,
  digits,
  size = "lg",
  className,
}: {
  value: number | null;
  digits: number;
  size?: "xl" | "lg" | "sm";
  className?: string;
}) {
  const str = value === null ? "" : String(Math.max(0, Math.floor(value)));
  const padded = str.padStart(digits, " ").slice(-Math.max(digits, str.length));
  return (
    <span
      className={cn("inline-flex gap-[5px]", className)}
      aria-label={value === null ? "–" : String(value)}
    >
      {padded.split("").map((ch, i) => (
        <Flap
          key={i}
          ch={ch}
          blank={ch === " " || value === null}
          size={size}
        />
      ))}
    </span>
  );
}
