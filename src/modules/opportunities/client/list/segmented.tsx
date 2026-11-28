"use client";

import { useRef } from "react";
import { cn } from "@/shared/lib/utils";

type Option<T> = { value: T; label: string };

/** Segmentierte Auswahl (Radiogroup, Pfeiltasten-navigierbar). */
export function Segmented<T extends string | number | null>({
  label,
  options,
  value,
  onChange,
  className,
  size = "md",
}: {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  size?: "md" | "lg";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const idx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  function onKey(e: React.KeyboardEvent) {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (idx + dir + options.length) % options.length;
    onChange(options[next]!.value);
    ref.current?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  }

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKey}
      className={cn("border-rule bg-paper inline-flex rounded-[3px] border p-px", className)}
    >
      {options.map((o, i) => {
        const active = i === idx;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "tabular rounded-[2px] px-2.5 whitespace-nowrap transition-colors duration-150",
              size === "lg" ? "h-9 flex-1 text-sm" : "h-7 text-[0.8125rem]",
              active ? "bg-ink text-paper" : "text-ink-2 hover:bg-concrete hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
