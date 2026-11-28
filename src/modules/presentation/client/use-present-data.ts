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

const POLL_DEMO_MS = 1000;

let demoDirector: ((base: PublicStats) => PublicStats) | null = null;

async function fetchStats(demo: boolean): Promise<PublicStats> {
  if (demo) {
    const [{ mockCall }, { createDemoDirector }] = await Promise.all([
      import("@/shared/api/mock/backend"),
      import("./demo-director"),
    ]);
    demoDirector ??= createDemoDirector();
    return demoDirector(await mockCall("presentation.stats", undefined));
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
      isUnsupported(q.state.error)
        ? UNAVAILABLE_POLL_MS
        : demo
          ? POLL_DEMO_MS
          : POLL_MS,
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
 * Der erste Abruf gilt als Bestand. Jedes danach neu auftauchende Unternehmen wird
 * einzeln vorgestellt (3,5 s: Punkt erscheint, Bögen werden gezogen, Bildunterschrift),
 * danach wird es wieder ruhig. Kommen viele gleichzeitig, warten höchstens drei einzeln;
 * alle weiteren werden zu einer Sammelmeldung („+2 weitere Unternehmen“) gebündelt.
 * Ohne Kanten zeigt der Ablauf „Analyse läuft …“, bis Treffer da sind (max. 9 s). */

export const SPOT_MS = 3500;
const ANALYSIS_MAX_MS = 9000;
const MAX_SINGLE = 3;

export type Highlight =
  | {
      kind: "company";
      anonId: string;
      phase: "analysing" | "arrival";
      /** zählt hoch, wenn die Phase neu beginnt – Schlüssel für Animationen */
      seq: number;
    }
  | { kind: "summary"; ids: string[]; seq: number };

type Entry = { kind: "one"; id: string } | { kind: "many"; ids: string[] };

export type HighlightState = {
  current: Highlight | null;
  /** noch nicht vorgestellte Unternehmen – bleiben bis zu ihrem Auftritt unsichtbar */
  pending: string[];
};

type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

const EMPTY: HighlightState = { current: null, pending: [] };

class HighlightStore {
  private seen = new Set<string>();
  private primed = false;
  private queue: Entry[] = [];
  private snapshot: HighlightState = EMPTY;
  private seq = 0;
  private since = 0;
  private stats: PublicStats | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  getSnapshot = () => this.snapshot;

  private get current() {
    return this.snapshot.current;
  }

  private hasEdges(id: string) {
    return this.stats?.edges.some((e) => e.companyAnonId === id) ?? false;
  }

  ingest(stats: PublicStats) {
    this.stats = stats;
    let changed = false;
    for (const c of [...stats.companyNodes].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    )) {
      if (this.seen.has(c.anonId)) continue;
      this.seen.add(c.anonId);
      if (!this.primed) continue;
      changed = true;
      const singles = this.queue.filter((e) => e.kind === "one").length;
      const last = this.queue.at(-1);
      if (singles < MAX_SINGLE && last?.kind !== "many")
        this.queue.push({ kind: "one", id: c.anonId });
      else if (last?.kind === "many") last.ids.push(c.anonId);
      else this.queue.push({ kind: "many", ids: [c.anonId] });
    }
    this.primed = true;

    const cur = this.current;
    if (cur?.kind === "company" && cur.phase === "analysing") {
      if (this.hasEdges(cur.anonId)) return this.show({ ...cur, phase: "arrival" });
      if (this.queue.length && Date.now() - this.since > SPOT_MS) return this.next();
    }
    if (!cur) return this.next();
    if (changed) this.publish(cur);
  }

  private pendingIds() {
    return this.queue.flatMap((e) => (e.kind === "one" ? [e.id] : e.ids));
  }

  private publish(current: Highlight | null) {
    this.snapshot = { current, pending: this.pendingIds() };
    this.listeners.forEach((l) => l());
  }

  private show(h: DistOmit<Highlight, "seq"> | null) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const current = h ? ({ ...h, seq: ++this.seq } as Highlight) : null;
    this.since = Date.now();
    if (current?.kind === "company" && current.phase === "analysing")
      this.timer = setTimeout(() => this.next(), ANALYSIS_MAX_MS);
    else if (current) this.timer = setTimeout(() => this.next(), SPOT_MS);
    this.publish(current);
  }

  private next() {
    const e = this.queue.shift();
    if (!e) return this.show(null);
    if (e.kind === "many") return this.show({ kind: "summary", ids: e.ids });
    this.show({
      kind: "company",
      anonId: e.id,
      phase: this.hasEdges(e.id) ? "arrival" : "analysing",
    });
  }

  dispose() {
    if (this.timer) clearTimeout(this.timer);
  }
}

export function useHighlight(stats: PublicStats | undefined) {
  const [store] = useState(() => new HighlightStore());
  const state = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    () => EMPTY,
  );
  useEffect(() => {
    if (stats) store.ingest(stats);
  }, [stats, store]);
  useEffect(() => () => store.dispose(), [store]);
  return state;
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
