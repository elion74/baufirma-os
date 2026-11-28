"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/shared/lib/utils";

const fmt = new Intl.NumberFormat("de-DE");
export const formatNumber = (n: number) => fmt.format(n);

function mediaStore(q: string) {
  return {
    subscribe: (cb: () => void) => {
      const m = window.matchMedia(q);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    get: () => window.matchMedia(q).matches,
  };
}
const reduceMq = typeof window !== "undefined" ? mediaStore("(prefers-reduced-motion: reduce)") : null;

export function useReducedMotion() {
  return useSyncExternalStore(reduceMq?.subscribe ?? (() => () => {}), reduceMq?.get ?? (() => false), () => false);
}

/** Zählt bei jeder Änderung weich hoch (ohne Re-Render pro Frame). */
export function CountUp({ value, className, duration = 1100 }: { value: number; className?: string; duration?: number }) {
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
      const k = Math.min(1, (t - t0) / duration);
      const eased = 1 - (1 - k) ** 4;
      const v = Math.round(from + (value - from) * eased);
      shown.current = v;
      el.textContent = fmt.format(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced, duration]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      0
    </span>
  );
}

/** true nach `ms` ohne Mausaktivität (Cursor ausblenden). */
export function useIdle(ms = 2500) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), ms);
    };
    wake();
    const ev = ["mousemove", "mousedown", "touchstart"] as const;
    ev.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    return () => {
      clearTimeout(t);
      ev.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [ms]);
  return idle;
}

export function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
}

export function useNow(ms = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, ms);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [ms]);
  return now;
}

/** Bühnenmaß: feste 1920×1080, auf das Fenster skaliert (Letterbox) */
export function useStageScale(w = 1920, h = 1080) {
  const [s, setS] = useState<{ scale: number; dpr: number } | null>(null);
  const measure = useCallback(() => {
    setS({ scale: Math.min(window.innerWidth / w, window.innerHeight / h), dpr: window.devicePixelRatio || 1 });
  }, [w, h]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- erste Messung nach dem Mount
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);
  return s;
}
