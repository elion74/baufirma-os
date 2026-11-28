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
  /** id des Eingabefelds (für Fokus bei Fehlern) */
  id?: string;
  /** Optionaler Zusatz im Chip, z. B. Herkunft („erkannt“) */
  meta?: (value: string) => React.ReactNode;
};

/** Chips mit ×, Eingabe fügt per Enter/Komma hinzu, Vorschläge als „+ Begriff“. */
export function TagInput({
  value,
  onChange,
  suggestions = [],
  placeholder = "Hinzufügen …",
  label,
  invalid,
  describedBy,
  max = 20,
  id,
  meta,
}: Props) {
  const [text, setText] = useState("");
  const autoId = useId();
  const inputId = id ?? autoId;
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
          "bg-card focus-within:border-ring rounded-md border p-1.5 transition-colors",
          invalid && "border-danger",
        )}
      >
        <ul className="flex flex-wrap gap-1.5" aria-label={label}>
          {value.map((v) => (
            <li key={v} className="bg-muted text-foreground inline-flex h-8 max-w-full items-center rounded-md pl-2.5 text-sm">
              <span className="truncate">{v}</span>
              {meta?.(v)}
              <button
                type="button"
                onClick={() => remove(v)}
                className="text-muted-foreground hover:text-foreground grid h-8 w-7 shrink-0 place-items-center transition-colors"
                aria-label={`${v} entfernen`}
              >
                <X className="size-3.5" strokeWidth={1.75} aria-hidden />
              </button>
            </li>
          ))}
          <li className="min-w-[9rem] flex-1">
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
              placeholder={placeholder}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              enterKeyHint="done"
              className="placeholder:text-muted-foreground h-8 w-full bg-transparent px-1.5 text-base outline-none sm:text-sm"
            />
          </li>
        </ul>
      </div>
      {open.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-x-1 gap-y-0.5" aria-label={`Vorschläge für ${label}`}>
          {open.slice(0, 6).map((s) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => add(s)}
                className="text-muted-foreground hover:text-foreground hover:bg-muted inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-[0.8125rem] transition-colors"
              >
                <Plus className="size-3.5" strokeWidth={1.75} aria-hidden />
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
