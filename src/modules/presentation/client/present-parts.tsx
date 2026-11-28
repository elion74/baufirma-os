"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/shared/lib/utils";
import { SurveyMark } from "./survey-mark";
import type { Connection, Source } from "./use-present-data";
import { useReducedMotion } from "./use-present-data";

export const JOIN_URL_LABEL = "foresight.maximwerner.de/join";

const fmt = new Intl.NumberFormat("de-DE");

/** Zählt beim ersten Erscheinen und bei jeder Änderung in 700 ms hoch (ohne Re-Render pro Frame). */
export function CountUp({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current;
    if (reduced || from === value) {
      shown.current = value;
      el.textContent = fmt.format(value);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      const eased = 1 - (1 - k) ** 3;
      const v = Math.round(from + (value - from) * eased);
      shown.current = v;
      el.textContent = fmt.format(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      0
    </span>
  );
}

export function Wordmark({
  className,
  markClass,
}: {
  className?: string;
  markClass?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 font-semibold tracking-[-0.02em]",
        className,
      )}
    >
      <SurveyMark className={cn("text-[#5b8def]", markClass)} />
      <span>Foresight</span>
    </div>
  );
}

const CONNECTION: Record<Connection, { label: string; dot: string }> = {
  connecting: {
    label: "Verbindung wird aufgebaut",
    dot: "bg-muted-foreground",
  },
  live: { label: "Live", dot: "bg-success" },
  reconnecting: { label: "Wiederverbindung …", dot: "bg-warning" },
  interrupted: { label: "Verbindung unterbrochen", dot: "bg-warning" },
  unavailable: { label: "Nicht verbunden", dot: "bg-muted-foreground" },
};

export function ConnectionStatus({
  connection,
  className,
}: {
  connection: Connection;
  className?: string;
}) {
  const c = CONNECTION[connection];
  return (
    <div
      className={cn("flex items-center gap-3", className)}
      role="status"
      aria-live="polite"
    >
      <span
        className={cn("size-[0.5em] shrink-0 rounded-full", c.dot)}
        aria-hidden="true"
      />
      <span>{c.label}</span>
    </div>
  );
}

/** Kennzeichnung nicht-produktiver Daten. */
export function SourceLabel({
  source,
  className,
}: {
  source: Source;
  className?: string;
}) {
  if (source === "live") return null;
  return (
    <div
      className={cn(
        "border-warning/50 text-warning flex items-center rounded-full border px-[0.8em] py-[0.25em]",
        className,
      )}
    >
      {source === "demo" ? "Demo-Modus · simulierte Teilnehmer" : "Demo-Daten"}
    </div>
  );
}
