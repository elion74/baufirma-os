"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { BeamerStats } from "@/shared/contracts/presentation";
import { DEMO_SCENARIO, simulate } from "../model/simulate";
import type { StatePatch } from "../model/state";
import { PITCH_SLIDE_COUNT } from "./deck-adapter";
import { loadSource, type PresentSource } from "./source";
import { PresentationSync, type Role, type SyncSnapshot } from "./sync";

export function useSource() {
  const [source, setSource] = useState<PresentSource | null>(null);
  useEffect(() => {
    let alive = true;
    void loadSource().then((s) => alive && setSource(s));
    return () => {
      alive = false;
    };
  }, []);
  return source;
}

const EMPTY_SNAP: SyncSnapshot = {
  state: null,
  connection: "connecting",
  lastOkAt: 0,
  lastError: null,
  controlPresent: false,
  beamerPresent: false,
  writeError: null,
};
const noopSub = () => () => {};

export function usePresentationSync(source: PresentSource | null, role: Role) {
  const [sync, setSync] = useState<PresentationSync | null>(null);
  useEffect(() => {
    if (!source) return;
    const s = new PresentationSync(source, role, PITCH_SLIDE_COUNT);
    s.start();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Store entsteht erst mit der Quelle
    setSync(s);
    return () => s.stop();
  }, [source, role]);
  const snap = useSyncExternalStore(
    sync?.subscribe ?? noopSub,
    sync?.getSnapshot ?? (() => EMPTY_SNAP),
    () => EMPTY_SNAP,
  );
  const command = useCallback((p: StatePatch) => sync?.command(p), [sync]);
  return { ...snap, command };
}

export type Polled<T> = {
  data: T | undefined;
  error: string | null;
  /** letzter Erfolg (ms) */
  updatedAt: number;
  failures: number;
  refresh: () => void;
};

/** Wiederholte Abfrage mit Backoff. Bei Fehlern bleibt der letzte Stand erhalten. */
export function usePolled<T>(fn: (() => Promise<T>) | null, intervalMs: number): Polled<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState(0);
  const [failures, setFailures] = useState(0);
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const enabled = fn !== null;

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    let fails = 0;
    const run = async () => {
      const f = fnRef.current;
      if (!f) return;
      try {
        const r = await f();
        if (!alive) return;
        fails = 0;
        setData(r);
        setError(null);
        setUpdatedAt(Date.now());
        setFailures(0);
      } catch (e) {
        if (!alive) return;
        fails++;
        setError(e instanceof Error ? e.message : String(e));
        setFailures(fails);
      }
      if (alive) timer = setTimeout(run, fails ? Math.min(15_000, intervalMs * 2 ** Math.min(fails, 3)) : intervalMs);
    };
    void run();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [enabled, intervalMs, tick]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, updatedAt, failures, refresh };
}

/* ───────── Demo-Modus: rein clientseitige Simulation ───────── */

const DEMO_KEY = "fs-present-demo-start";

function demoStart(): number {
  try {
    const v = Number(sessionStorage.getItem(DEMO_KEY));
    if (v > 0) return v;
    const now = Date.now();
    sessionStorage.setItem(DEMO_KEY, String(now));
    return now;
  } catch {
    return Date.now();
  }
}

function clearDemo() {
  try {
    sessionStorage.removeItem(DEMO_KEY);
  } catch {
    /* egal */
  }
}

/**
 * Daten für Karte und Kennzahlen. Im Demo-Modus ausschließlich simulierte Teilnehmer
 * (keine Vermischung mit echten Daten); der Beamer kennzeichnet das sichtbar.
 */
export function useBeamerStats(source: PresentSource | null, demo: boolean, intervalMs = 1500) {
  const live = usePolled(source && !demo ? source.beamer : null, intervalMs);
  const [sim, setSim] = useState<BeamerStats | undefined>(undefined);
  useEffect(() => {
    if (!demo) {
      clearDemo();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Demo beendet
      setSim(undefined);
      return;
    }
    const start = demoStart();
    const tick = () => setSim(simulate(DEMO_SCENARIO, start, Date.now() - start).beamer);
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [demo]);
  return demo ? { data: sim, error: null, updatedAt: 0, failures: 0 } : live;
}
