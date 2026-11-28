"use client";

import { onlineManager, useQuery } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ApiError, callProcedure, shouldMock } from "@/shared/api/transport";
import type { PublicStats } from "@/shared/view-models/presentation";

/* ── Datenquelle ─────────────────────────────────────────────
 * Produktiv: presentation.stats über den normalen Transport.
 * ?demo=1:   ausschließlich das Mock-Backend (simulierte Teilnehmer), klar gekennzeichnet.
 * Kein stiller Fallback auf simulierte Daten. */

export type Source = "live" | "mock" | "demo";

export type Connection =
  | "connecting" // erster Abruf läuft
  | "live" // letzter Abruf erfolgreich
  | "reconnecting" // Abruf fehlgeschlagen oder offline, neuer Versuch läuft/steht an
  | "interrupted" // Versuche ausgeschöpft, nächster Poll folgt
  | "unavailable"; // Backend bietet den Endpunkt (noch) nicht an

const POLL_MS = 4000;
const UNAVAILABLE_POLL_MS = 30_000;

async function fetchStats(demo: boolean): Promise<PublicStats> {
  if (demo) {
    const { mockCall } = await import("@/shared/api/mock/backend");
    return mockCall("presentation.stats", undefined);
  }
  return callProcedure("presentation.stats", undefined);
}

const isUnsupported = (e: unknown) =>
  e instanceof ApiError && e.code === "NOT_SUPPORTED";

function useOnline() {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
    () => true,
  );
}

export function usePresentData(demo: boolean) {
  const source = useSyncExternalStore<Source>(
    () => () => {},
    () => (demo ? "demo" : shouldMock("presentation.stats") ? "mock" : "live"),
    () => (demo ? "demo" : "live"),
  );
  const online = useOnline();

  const query = useQuery<PublicStats, Error>({
    queryKey: ["presentation.stats", "present", source],
    queryFn: () => fetchStats(demo),
    refetchInterval: (q) =>
      isUnsupported(q.state.error) ? UNAVAILABLE_POLL_MS : POLL_MS,
    refetchIntervalInBackground: true,
    staleTime: 0,
    // Wiederverbindung mit Backoff: 1,5 s → 3 s → 6 s → 12 s; danach übernimmt der Poll-Takt.
    retry: (n, e) => !isUnsupported(e) && n < 4,
    retryDelay: (n) => Math.min(1500 * 2 ** n, 12_000),
  });

  const unsupported = isUnsupported(query.error);
  let connection: Connection;
  if (unsupported) connection = "unavailable";
  else if (!online || query.fetchStatus === "paused")
    connection = query.data ? "reconnecting" : "connecting";
  else if (query.failureCount > 0 && query.fetchStatus === "fetching")
    connection = "reconnecting";
  else if (query.isError) connection = "interrupted";
  else if (query.data) connection = "live";
  else connection = "connecting";

  return {
    source,
    data: unsupported ? undefined : query.data,
    connection,
    updatedAt: query.dataUpdatedAt,
  };
}

/* ── Highlight-Ablauf ───────────────────────────────────────
 * Der erste Abruf gilt als Bestand. Jedes danach neu auftauchende Unternehmen
 * wird nacheinander vorgestellt: 5 s Ankunft („→ 3 passende Projekte“),
 * danach 4 s der stärkste Treffer. Ohne Kanten bleibt es bei „Analyse läuft …“. */

export const ARRIVAL_MS = 5000;
export const TENDER_MS = 4000;
const ANALYSIS_TIMEOUT_MS = 45_000;

export type Highlight = {
  anonId: string;
  phase: "analysing" | "arrival" | "tender";
  /** zählt hoch, wenn die Phase neu beginnt – Schlüssel für Animationen */
  seq: number;
};

class HighlightStore {
  private seen = new Set<string>();
  private primed = false;
  private queue: string[] = [];
  private current: Highlight | null = null;
  private seq = 0;
  private analysingSince = 0;
  private stats: PublicStats | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  getSnapshot = () => this.current;

  private edgesOf(id: string) {
    return this.stats?.edges.filter((e) => e.companyAnonId === id).length ?? 0;
  }

  ingest(stats: PublicStats) {
    this.stats = stats;
    for (const c of stats.companyNodes) {
      if (this.seen.has(c.anonId)) continue;
      this.seen.add(c.anonId);
      if (this.primed) this.queue.push(c.anonId);
    }
    this.primed = true;
    // Nah an Echtzeit bleiben: höchstens zwei warten.
    if (this.queue.length > 2) this.queue = this.queue.slice(-2);
    // Analyse fertig geworden → Ankunft mit Trefferzahl zeigen
    if (
      this.current?.phase === "analysing" &&
      this.edgesOf(this.current.anonId) > 0
    ) {
      this.set({ anonId: this.current.anonId, phase: "arrival" });
    } else if (!this.current) {
      this.next();
    }
  }

  private set(h: Omit<Highlight, "seq"> | null) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.current = h ? { ...h, seq: ++this.seq } : null;
    if (h?.phase === "arrival")
      this.timer = setTimeout(() => this.afterArrival(), ARRIVAL_MS);
    if (h?.phase === "tender")
      this.timer = setTimeout(() => this.next(), TENDER_MS);
    if (h?.phase === "analysing") {
      this.analysingSince = Date.now();
      this.timer = setTimeout(() => this.next(), ANALYSIS_TIMEOUT_MS);
    }
    this.listeners.forEach((l) => l());
  }

  private afterArrival() {
    const id = this.current?.anonId;
    if (!id) return this.next();
    const strong = this.stats?.edges.some((e) => e.companyAnonId === id);
    if (strong) this.set({ anonId: id, phase: "tender" });
    else this.next();
  }

  private next() {
    const id = this.queue.shift();
    if (!id) return this.set(null);
    this.set({
      anonId: id,
      phase: this.edgesOf(id) > 0 ? "arrival" : "analysing",
    });
  }

  /** Ein wartendes neueres Unternehmen beendet eine lange Analyse-Anzeige. */
  tick() {
    if (
      this.current?.phase === "analysing" &&
      this.queue.length &&
      Date.now() - this.analysingSince > ARRIVAL_MS
    ) {
      this.next();
    }
  }

  dispose() {
    if (this.timer) clearTimeout(this.timer);
  }
}

export function useHighlight(stats: PublicStats | undefined) {
  const [store] = useState(() => new HighlightStore());
  const current = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    () => null,
  );
  useEffect(() => {
    if (stats) {
      store.ingest(stats);
      store.tick();
    }
  }, [stats, store]);
  useEffect(() => () => store.dispose(), [store]);
  return current;
}

/* ── Abgeleitete Angaben ────────────────────────────────── */

export function companyLabel(c: {
  serviceClass: string | null;
  bundesland: string | null;
}) {
  return [
    c.serviceClass ?? "Bauunternehmen",
    c.bundesland ?? "Region unbekannt",
  ].join(" · ");
}

/** Stärkster Treffer eines Unternehmens: strong-Kante zuerst, sonst die erste. */
export function strongestTender(stats: PublicStats, anonId: string) {
  const edges = stats.edges.filter((e) => e.companyAnonId === anonId);
  const top = edges.find((e) => e.strong) ?? edges[0];
  return top
    ? (stats.tenderNodes.find((t) => t.id === top.tenderId) ?? null)
    : null;
}

export function matchCount(stats: PublicStats, anonId: string) {
  return new Set(
    stats.edges
      .filter((e) => e.companyAnonId === anonId)
      .map((e) => e.tenderId),
  ).size;
}

export function recentArrivals(stats: PublicStats, n = 3) {
  return [...stats.companyNodes]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, n);
}

export function relativeTime(iso: string, now: number) {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return "gerade eben";
  const m = Math.floor(s / 60);
  if (m < 60) return m === 1 ? "vor 1 Minute" : `vor ${m} Minuten`;
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? "vor 1 Stunde" : `vor ${h} Stunden`;
  return "vor über einem Tag";
}

/* ── Browser-Hooks ──────────────────────────────────────── */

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

/** Grober Takt für relative Zeitangaben */
export function useNow(ms = 10_000) {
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
