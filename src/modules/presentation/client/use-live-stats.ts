"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useApiQuery } from "@/shared/api/hooks";
import { dataMode } from "@/shared/api/transport";
import type { PublicStats } from "@/shared/view-models/presentation";

/** Wie lange ein neues Unternehmen als „Neu“ hervorgehoben wird. */
export const FRESH_MS = 7000;

export type Arrival = {
  anonId: string;
  bundesland: string | null;
  serviceClass: string | null;
  at: number;
};

type Snapshot = { fresh: Arrival[]; log: Arrival[]; now: number };

/**
 * Diff aufeinanderfolgender Polls (Ersatz für R2-Event-Feed).
 * Der erste Poll gilt als Bestand, alles danach als „neu eingetroffen“.
 * Externer Store, damit Render rein bleibt (kein Date.now im Render).
 */
class ArrivalTracker {
  private seen = new Set<string>();
  private primed = false;
  private log: Arrival[] = [];
  private snap: Snapshot = { fresh: [], log: [], now: 0 };
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getSnapshot = () => this.snap;

  ingest(stats: PublicStats) {
    const now = Date.now();
    const incoming: Arrival[] = [];
    for (const c of stats.companyNodes) {
      if (this.seen.has(c.anonId)) continue;
      this.seen.add(c.anonId);
      if (this.primed)
        incoming.push({
          anonId: c.anonId,
          bundesland: c.bundesland,
          serviceClass: c.serviceClass,
          at: now,
        });
    }
    if (!this.primed) {
      // Bestand: die jüngsten fünf für das Mobile-Log (ohne „Neu“-Puls)
      this.log = [...stats.companyNodes]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5)
        .map((c) => ({
          anonId: c.anonId,
          bundesland: c.bundesland,
          serviceClass: c.serviceClass,
          at: 0,
        }));
    }
    this.primed = true;
    if (incoming.length)
      this.log = [...incoming.reverse(), ...this.log].slice(0, 12);
    this.emit(now);
  }

  private emit(now: number) {
    const fresh = this.log.filter((a) => a.at > 0 && now - a.at < FRESH_MS);
    this.snap = { fresh, log: this.log, now };
    this.listeners.forEach((l) => l());
    if (this.timer) clearTimeout(this.timer);
    if (fresh.length) {
      const next = Math.min(...fresh.map((a) => a.at + FRESH_MS)) - now + 20;
      this.timer = setTimeout(() => this.emit(Date.now()), Math.max(50, next));
    }
  }
}

const EMPTY: Snapshot = { fresh: [], log: [], now: 0 };

export function useLiveStats() {
  const query = useApiQuery("presentation.stats", undefined, {
    refetchInterval: 4000,
    refetchIntervalInBackground: true,
    staleTime: 0,
    retry: 2,
    retryDelay: 1500,
  });
  const [tracker] = useState(() => new ArrivalTracker());
  const arrivals = useSyncExternalStore(
    tracker.subscribe,
    tracker.getSnapshot,
    () => EMPTY,
  );

  useEffect(() => {
    if (query.data) tracker.ingest(query.data);
  }, [query.data, tracker]);

  return {
    data: query.data,
    /** Fehler beim letzten Poll, Daten bleiben stehen */
    offline: query.isError || (query.failureCount > 0 && !query.isSuccess),
    updatedAt: query.dataUpdatedAt,
    arrivals,
  };
}

/* ── Kleine Browser-Hooks ───────────────────────────────────── */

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
const reduceMq =
  typeof window !== "undefined"
    ? mediaStore("(prefers-reduced-motion: reduce)")
    : null;

export function useReducedMotion() {
  return useSyncExternalStore(
    reduceMq?.subscribe ?? (() => () => {}),
    reduceMq?.get ?? (() => false),
    () => false,
  );
}

type Viewport = { w: number; h: number } | null;
let vpCache: Viewport = null;
const vpStore = {
  subscribe: (cb: () => void) => {
    window.addEventListener("resize", cb);
    return () => window.removeEventListener("resize", cb);
  },
  get: (): Viewport => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!vpCache || vpCache.w !== w || vpCache.h !== h) vpCache = { w, h };
    return vpCache;
  },
};

/** null bis zum Mount (SSR) */
export function useViewport() {
  return useSyncExternalStore(vpStore.subscribe, vpStore.get, () => null);
}

/** Sekundentakt für Uhr/Statuszeile */
export function useClock(ms = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, ms);
    const first = setTimeout(tick, 0);
    return () => {
      clearInterval(id);
      clearTimeout(first);
    };
  }, [ms]);
  return now;
}

export const fmtTime = (ms: number) =>
  new Date(ms).toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

/** Datenquelle („mock“ | „live“ | „mixed“) – nur clientseitig lesbar (Cookie/ENV). */
export function useDataMode() {
  return useSyncExternalStore(
    () => () => {},
    () => dataMode(),
    () => "live" as const,
  );
}
