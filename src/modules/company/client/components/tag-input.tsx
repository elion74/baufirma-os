"use client";

import { Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/shared/lib/utils";

type Props = {
  value: string[];
  onChange: (next: string[]) => void;
  suggestions?: readonly string[];
  placeholder?: string;
  label: string;
  invalid?: boolean;
  describedBy?: string;
  max?: number;
  /** Animation beim Einfliegen (nach KI-Analyse) */
  animateIn?: boolean;
  size?: "md" | "sm";
};

/** Tag-Eingabe: Enter/Komma fügt hinzu, × entfernt, Vorschläge als Plus-Chips. */
export function TagInput({
  value,
  onChange,
  suggestions = [],
  placeholder = "Eigene Leistung eingeben …",
  label,
  invalid,
  describedBy,
  max = 20,
  animateIn,
  size = "md",
}: Props) {
  const [text, setText] = useState("");
  const inputId = useId();
  const lower = new Set(value.map((v) => v.toLowerCase()));
  const q = text.trim().toLowerCase();
  const open = suggestions.filter((s) => !lower.has(s.toLowerCase()) && (!q || s.toLowerCase().includes(q)));

  const add = (raw: string) => {
    const v = raw.trim().replace(/\s+/g, " ");
    if (v.length < 2 || lower.has(v.toLowerCase()) || value.length >= max) return;
    onChange([...value, v]);
    setText("");
  };
  const remove = (v: string) => onChange(value.filter((x) => x !== v));

  return (
    <div>
      <div
        className={cn(
          "border-rule focus-within:border-ink flex min-h-12 flex-wrap items-center gap-1.5 rounded-[3px] border bg-[#fbfaf7] p-1.5 transition-colors",
          invalid && "border-deadline-urgent",
        )}
      >
        <ul className="contents" aria-label={label}>
          {value.map((v, i) => (
            <li
              key={v}
              className={cn(
                "bg-ink text-paper inline-flex items-center gap-1 rounded-[2px] pr-1 pl-2.5 font-medium",
                size === "md" ? "h-8 text-sm" : "h-7 text-[0.8125rem]",
                animateIn && "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2",
              )}
              style={animateIn ? { animationDelay: `${i * 70}ms`, animationFillMode: "both", animationDuration: "260ms" } : undefined}
            >
              {v}
              <button
                type="button"
                onClick={() => remove(v)}
                className="hover:bg-ink-2 grid size-6 place-items-center rounded-[2px]"
                aria-label={`${v} entfernen`}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <label htmlFor={inputId} className="sr-only">
          {label} hinzufügen
        </label>
        <input
          id={inputId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add(text);
            } else if (e.key === "Backspace" && !text && value.length) {
              remove(value[value.length - 1]!);
            }
          }}
          onBlur={() => text.trim() && add(text)}
          placeholder={value.length ? "Weitere …" : placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          enterKeyHint="done"
          className="placeholder:text-steel h-8 min-w-[8rem] flex-1 bg-transparent px-1.5 text-base outline-none sm:text-sm"
        />
      </div>
      {open.length > 0 && (
        <div className="mt-3">
          <p className="label-mono text-steel mb-2">{q ? "Passende Vorschläge" : "Vorschläge"}</p>
          <ul className="flex flex-wrap gap-1.5">
            {open.slice(0, q ? 8 : 14).map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => add(s)}
                  className="border-rule text-ink-2 hover:border-ink hover:text-ink inline-flex h-8 items-center gap-1 rounded-[2px] border bg-transparent pr-2.5 pl-1.5 text-sm transition-colors"
                >
                  <Plus className="text-steel size-3.5" aria-hidden />
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
