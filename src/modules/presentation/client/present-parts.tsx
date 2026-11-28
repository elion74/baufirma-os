"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib/utils";
import type { Connection, Source } from "./use-present-data";
import { useReducedMotion } from "./use-present-data";

export const JOIN_URL_LABEL = "foresight.maximwerner.de/join";

const fmt = new Intl.NumberFormat("de-DE");

/** Zählt beim ersten Erscheinen und bei jeder Änderung in 800 ms hoch (ohne Re-Render pro Frame).
 * flash: bei späteren Änderungen kurz in Akzentfarbe (Klasse fp-kpi-flash). */
export function CountUp({
  value,
  className,
  flash,
}: {
  value: number;
  className?: string;
  flash?: boolean;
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
    if (flash && from !== 0) {
      el.classList.remove("fp-kpi-flash");
      void el.offsetWidth;
      el.classList.add("fp-kpi-flash");
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 800);
      const eased = 1 - (1 - k) ** 3;
      const v = Math.round(from + (value - from) * eased);
      shown.current = v;
      el.textContent = fmt.format(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced, flash]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      0
    </span>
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

/** Kennzeichnung nicht-produktiver Daten – klein, aber aus der Entfernung lesbar. */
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
        "border-warning/60 text-warning flex items-center gap-[0.5em] rounded-full border-2 px-[0.8em] py-[0.25em] font-medium",
        className,
      )}
    >
      <span
        className="bg-warning size-[0.45em] rounded-full"
        aria-hidden="true"
      />
      {source === "demo" ? "Demo · simulierte Teilnehmer" : "Demo-Daten"}
    </div>
  );
}

/** true nach `ms` ohne Maus- oder Tastaturaktivität (Cursor und Bedienelemente ausblenden). */
export function useIdle(ms = 3000) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), ms);
    };
    wake();
    const ev = ["mousemove", "mousedown", "keydown", "touchstart"] as const;
    ev.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    return () => {
      clearTimeout(t);
      ev.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [ms]);
  return idle;
}

/** Vollbild per Taste F und kleinem Knopf. */
export function useFullscreen() {
  const [full, setFull] = useState(false);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);
  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement);
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "f" || e.metaKey || e.ctrlKey || e.altKey)
        return;
      e.preventDefault();
      toggle();
    };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("keydown", onKey);
    };
  }, [toggle]);
  return { full, toggle };
}

export function FullscreenButton({
  full,
  onToggle,
  className,
}: {
  full: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={full ? "Vollbild beenden (F)" : "Vollbild (F)"}
      title={full ? "Vollbild beenden (F)" : "Vollbild (F)"}
      className={cn(
        "fp-chrome text-muted-foreground hover:text-foreground focus-visible:ring-ring flex items-center gap-2 rounded-md bg-white/5 px-3 py-2 text-[13px] transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:outline-none",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {full ? (
          <path d="M9 3v4a2 2 0 0 1-2 2H3M21 9h-4a2 2 0 0 1-2-2V3M3 15h4a2 2 0 0 1 2 2v4M15 21v-4a2 2 0 0 1 2-2h4" />
        ) : (
          <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
        )}
      </svg>
      <span>{full ? "Vollbild beenden" : "Vollbild"} · F</span>
    </button>
  );
}
