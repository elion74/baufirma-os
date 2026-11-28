"use client";

/**
 * ENTWICKLUNG: simulierter Team-Server für `?fixture=…` (nur bei NODE_ENV !== "production" erreichbar,
 * siehe source.ts). Fenster desselben Browsers teilen den Zustand über localStorage – so lässt sich der
 * Zwei-Fenster-Betrieb (Control Room steuert Beamer) ohne Backend proben.
 *
 * Szenarien: 0 · 1 · 10 · 30 · 100 · burst (24 gleichzeitig) · error (alle Aufrufe scheitern) ·
 *            flaky (10 Teilnehmer, Verbindung fällt alle 20 s für 8 s aus)
 * Parameter: fixtureAt=<Sekunden> springt in der Zeit vor, fixtureReset=1 startet neu,
 *            fixtureMode=<modus> / fixtureSlide=<n> setzen den Startzustand.
 */
import type { PresentationEvent, PresentationState, SystemStatus } from "@/shared/contracts/presentation";
import { applyPatch, INITIAL_STATE, type StatePatch } from "../model/state";
import { simulate, type Scenario } from "../model/simulate";
import { PITCH_SLIDE_COUNT } from "./deck-adapter";
import type { PresentSource } from "./source";
import { TeamApiError } from "./team-api";

const SCENARIOS: Record<string, Scenario> = {
  "0": { count: 0, rampMs: 0 },
  "1": { count: 1, rampMs: 0, delayMs: 2500 },
  "10": { count: 10, rampMs: 25_000 },
  "30": { count: 30, rampMs: 40_000 },
  "100": { count: 100, rampMs: 60_000, delayMs: 800 },
  burst: { count: 24, rampMs: 0, burst: true, delayMs: 2000 },
  flaky: { count: 10, rampMs: 25_000 },
  error: { count: 0, rampMs: 0 },
};

const K = (k: string) => `fs-fixture:${k}`;

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(K(key));
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(K(key), JSON.stringify(v));
  } catch {
    /* Speicher nicht verfügbar: Zustand bleibt nur in diesem Fenster */
  }
}

const uuid = () =>
  "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
const token = () => Math.random().toString(36).slice(2, 10);

function newEvent(title: string): PresentationEvent {
  const t = token();
  return {
    id: uuid(),
    title,
    status: "open",
    joinToken: t,
    joinUrl: `https://foresight.maximwerner.de/join?event=${t}`,
    createdAt: new Date().toISOString(),
    closedAt: null,
  };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createFixtureSource(name: string): PresentSource {
  const sc = SCENARIOS[name] ?? SCENARIOS["10"]!;
  const params = new URLSearchParams(window.location.search);
  const offset = Number(params.get("fixtureAt") ?? 0) * 1000 || 0;
  if (params.get("fixtureReset") === "1" || read<number | null>(`start:${name}`, null) === null) {
    write(`start:${name}`, Date.now());
    write("state", null);
    write("event", null);
    write("excluded", []);
    write("calls", []);
  }
  const start = () => read<number>(`start:${name}`, Date.now());
  const elapsed = () => Date.now() - start() + offset;

  const event = (): PresentationEvent => {
    let e = read<PresentationEvent | null>("event", null);
    if (!e) {
      e = { ...newEvent("Hackathon-Finale"), joinToken: "k7Qm2xPa", joinUrl: "https://foresight.maximwerner.de/join?event=k7Qm2xPa" };
      write("event", e);
    }
    return e;
  };
  const state = (): PresentationState => {
    let s = read<PresentationState | null>("state", null);
    if (!s) {
      const m = params.get("fixtureMode");
      const mode = m === "invite" || m === "map" || m === "closing" ? m : "pitch";
      s = { ...INITIAL_STATE, mode, slide: Number(params.get("fixtureSlide") ?? 0) || 0, eventId: event().id, version: 1, updatedAt: new Date().toISOString() };
      write("state", s);
    }
    return s;
  };

  /** simuliertes Netz: Latenz, Fehler je Szenario */
  async function net<T>(fn: () => T): Promise<T> {
    await wait(40 + Math.random() * 90);
    if (name === "error") throw new TeamApiError("Interner Serverfehler (Fixture)", "INTERNAL_SERVER_ERROR", 500);
    if (name === "flaky" && elapsed() % 20_000 > 12_000) throw new TeamApiError("Keine Verbindung zum Server", "NETWORK", 0);
    return fn();
  }

  const snapshot = () =>
    simulate(sc, start(), elapsed(), { excluded: new Set(read<string[]>("excluded", [])), event: event() });

  return {
    kind: "fixture",
    label: `Fixture „${name}“`,
    stateGet: () => net(state),
    stateSet: (patch: StatePatch) =>
      net(() => {
        const cur = state();
        const next = applyPatch(cur, patch, PITCH_SLIDE_COUNT);
        // Server erhöht die Version bei jedem Schreiben (auch ohne Änderung nicht rückwärts)
        const saved = next === cur ? cur : next;
        write("state", saved);
        return saved;
      }),
    eventsCurrent: () => net(() => event()),
    eventsPrepare: ({ title }) =>
      net(() => {
        const e = newEvent(title);
        write("event", e);
        write(`start:${name}`, Date.now() + 4000); // neue Session: zunächst leer, dann treten Teilnehmer bei
        write("excluded", []);
        const s = state();
        write("state", { ...s, eventId: e.id, version: s.version + 1, updatedAt: new Date().toISOString() });
        return e;
      }),
    eventsClose: () =>
      net(() => {
        const e = { ...event(), status: "closed" as const, closedAt: new Date().toISOString() };
        write("event", e);
        return e;
      }),
    participants: () => net(() => snapshot().participants),
    exclude: ({ participantId, excluded }) =>
      net(() => {
        const set = new Set(read<string[]>("excluded", []));
        if (excluded) set.add(participantId);
        else set.delete(participantId);
        write("excluded", [...set]);
        return { ok: true };
      }),
    beamer: () => net(() => snapshot().beamer),
    system: () =>
      net((): SystemStatus => {
        const now = new Date();
        const ago = (s: number) => new Date(now.getTime() - s * 1000).toISOString();
        const n = snapshot().participants.length;
        return {
          database: true,
          gemini: {
            configured: true,
            model: "gemini-2.5-flash",
            lastSuccessAt: n ? ago(4) : null,
            lastErrorAt: n > 5 ? ago(380) : null,
            lastError: n > 5 ? "429 – Kontingent kurzzeitig erschöpft" : null,
            callsLastHour: Math.min(600, n * 4),
            maxCallsPerHour: 600,
            queueLength: Math.max(0, Math.round(n / 8) - 1),
          },
          ted: { lastSuccessAt: ago(900), lastErrorAt: null, lastError: null, tenders: 32, lastImportAt: ago(900) },
          sessions: { active: n + 2, max: 100 },
          generatedAt: now.toISOString(),
        };
      }),
  };
}
