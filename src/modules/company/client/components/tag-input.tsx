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
          "border-rule focus-within:border-ink border bg-[#fbfaf7] transition-colors",
          invalid && "border-deadline-urgent",
        )}
      >
        {value.length > 0 && (
          <ul className="border-rule flex flex-wrap gap-1.5 border-b p-1.5" aria-label={label}>
            {value.map((v, i) => (
              <li
                key={v}
                className={cn(
                  "border-ink text-ink inline-flex items-stretch border bg-[#fbfaf7]",
                  size === "md" ? "h-8 text-sm" : "h-7 text-[0.8125rem]",
                  animateIn && "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2",
                )}
                style={animateIn ? { animationDelay: `${i * 70}ms`, animationFillMode: "both", animationDuration: "260ms" } : undefined}
              >
                <span className="text-steel border-rule flex items-center border-r px-1.5 font-mono text-[0.625rem] tabular">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="flex items-center px-2 font-medium">{v}</span>
                <button
                  type="button"
                  onClick={() => remove(v)}
                  className="text-steel hover:bg-ink hover:text-paper border-rule grid w-7 place-items-center border-l transition-colors"
                  aria-label={`${v} entfernen`}
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center gap-2 px-3">
          <Plus className="text-steel size-3.5 shrink-0" aria-hidden />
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
            placeholder={value.length ? "Weitere hinzufügen – Enter" : placeholder}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            enterKeyHint="done"
            className="placeholder:text-steel h-10 min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm"
          />
          <span className="text-steel font-mono text-[0.6875rem] tabular" aria-hidden>
            {String(value.length).padStart(2, "0")}/{max}
          </span>
        </div>
      </div>
      {open.length > 0 && (
        <div className="mt-2.5">
          <p className="label-mono text-steel mb-1.5 tracking-[0.04em]">{q ? "Passende Vorschläge" : "Vorschläge"}</p>
          <ul className="flex flex-wrap gap-1.5">
            {open.slice(0, q ? 8 : 14).map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => add(s)}
                  className="border-rule text-ink-2 hover:border-ink hover:text-ink inline-flex h-7 items-center gap-1 border border-dashed bg-transparent pr-2 pl-1.5 text-[0.8125rem] transition-colors hover:border-solid"
                >
                  <Plus className="text-steel size-3" aria-hidden />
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
