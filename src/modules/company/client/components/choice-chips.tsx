"use client";

import { Check } from "lucide-react";
import { cn } from "@/shared/lib/utils";

/** Mehrfachauswahl als Chips. Ausgewählt = Akzent. */
export function ChoiceChips({
  options,
  value,
  onChange,
  label,
  invalid,
  describedBy,
  id,
}: {
  options: readonly string[];
  value: string[];
  onChange: (next: string[]) => void;
  label: string;
  invalid?: boolean;
  describedBy?: string;
  id?: string;
}) {
  const toggle = (o: string) => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o]);
  return (
    <ul id={id} role="group" aria-label={label} aria-describedby={describedBy} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <li key={o}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => toggle(o)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm transition-colors duration-150",
                on
                  ? "border-brand bg-brand-50 text-brand"
                  : cn("bg-card text-foreground hover:bg-muted", invalid && "border-danger/50"),
              )}
            >
              {on && <Check className="-ml-0.5 size-3.5" strokeWidth={2} aria-hidden />}
              {o}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
