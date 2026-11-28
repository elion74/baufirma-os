"use client";

import { presentationStateSchema, type PresentationState } from "@/shared/contracts/presentation";
import { applyPatch, shouldAccept, type StatePatch } from "../model/state";
import type { PresentSource } from "./source";

/**
 * Zustandssynchronisierung eines Fensters (Beamer, Control Room, Notizen).
 *
 *  - Server: `team.state.get` etwa jede Sekunde, nur neuere Versionen werden übernommen.
 *  - Sofort im selben Browser: BroadcastChannel „foresight-present“
 *      { type: "state", state }   vollständiger Zustand (Version entscheidet)
 *      { type: "slide", slide }   Folienwechsel (auch vom Pitch-Deck bzw. den Notizen)
 *      { type: "presence", role } Control Room meldet sich alle 2 s – dann schreibt nur er Folienwechsel
 *  - Befehle wirken sofort (optimistisch), werden gesendet und per `team.state.set` gespeichert.
 *  - Verbindungsabbruch: letzter Stand bleibt, Abfragen laufen mit Backoff weiter.
 */

export const PRESENT_CHANNEL = "foresight-present";

export type Role = "beamer" | "control" | "notes";

export type PresentMessage =
  | { type: "state"; state: PresentationState; from?: string }
  | { type: "slide"; slide: number; from?: string }
  | { type: "presence"; role: Role; from?: string }
  /** Notizen/Deck fragen den Stand ab – Antwort: { type: "slide" } */
  | { type: "hello"; from?: string };

export type Connection = "connecting" | "live" | "reconnecting" | "offline" | "unauthorized";

export type SyncSnapshot = {
  state: PresentationState | null;
  connection: Connection;
  /** letzter erfolgreicher Server-Kontakt (ms) */
  lastOkAt: number;
  lastError: string | null;
  /** Control Room im selben Browser erkannt */
  controlPresent: boolean;
  /** Beamer-Fenster im selben Browser erkannt */
  beamerPresent: boolean;
  /** Schreibvorgang fehlgeschlagen (Control Room zeigt Hinweis) */
  writeError: string | null;
};

const POLL_MS = 1000;
const MAX_BACKOFF_MS = 8000;
const PRESENCE_MS = 2000;
const PRESENCE_TTL_MS = 5000;

export class PresentationSync {
  private snap: SyncSnapshot = {
    state: null,
    connection: "connecting",
    lastOkAt: 0,
    lastError: null,
    controlPresent: false,
    beamerPresent: false,
    writeError: null,
  };
  private listeners = new Set<() => void>();
  private chan: BroadcastChannel | null = null;
  private id = Math.random().toString(36).slice(2);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private presenceTimer: ReturnType<typeof setInterval> | null = null;
  private failures = 0;
  private pendingWrites = 0;
  private lastLocalAt = 0;
  private lastControlAt = 0;
  private lastBeamerAt = 0;
  private stopped = false;
  /** Schreibvorgänge nacheinander, damit die Reihenfolge erhalten bleibt */
  private writeChain: Promise<unknown> = Promise.resolve();

  constructor(
    private source: PresentSource,
    private role: Role,
    private slideCount: number,
  ) {}

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  getSnapshot = () => this.snap;

  private set(p: Partial<SyncSnapshot>) {
    this.snap = { ...this.snap, ...p };
    this.listeners.forEach((l) => l());
  }

  start() {
    this.stopped = false;
    if (typeof BroadcastChannel !== "undefined") {
      this.chan = new BroadcastChannel(PRESENT_CHANNEL);
      this.chan.onmessage = (e: MessageEvent<PresentMessage>) => this.onMessage(e.data);
    }
    // Jedes Fenster meldet sich; der Control Room erkennt so den Beamer und umgekehrt
    const ping = () => {
      if (this.role !== "notes") this.post({ type: "presence", role: this.role });
      const now = Date.now();
      const control = now - this.lastControlAt < PRESENCE_TTL_MS;
      const beamer = now - this.lastBeamerAt < PRESENCE_TTL_MS;
      if (control !== this.snap.controlPresent || beamer !== this.snap.beamerPresent) this.set({ controlPresent: control, beamerPresent: beamer });
    };
    ping();
    this.presenceTimer = setInterval(ping, PRESENCE_MS);
    void this.poll();
    if (typeof window !== "undefined") {
      window.addEventListener("online", this.onOnline);
      document.addEventListener("visibilitychange", this.onOnline);
    }
  }

  stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.presenceTimer) clearInterval(this.presenceTimer);
    this.chan?.close();
    this.chan = null;
    if (typeof window !== "undefined") {
      window.removeEventListener("online", this.onOnline);
      document.removeEventListener("visibilitychange", this.onOnline);
    }
  }

  private onOnline = () => {
    if (document.visibilityState === "hidden") return;
    this.failures = 0;
    if (this.timer) clearTimeout(this.timer);
    void this.poll();
  };

  private post(m: PresentMessage) {
    try {
      this.chan?.postMessage({ ...m, from: this.id });
    } catch {
      /* Kanal geschlossen */
    }
  }

  private schedule() {
    if (this.stopped) return;
    const delay = this.failures === 0 ? POLL_MS : Math.min(MAX_BACKOFF_MS, POLL_MS * 2 ** Math.min(this.failures, 4));
    this.timer = setTimeout(() => void this.poll(), delay);
  }

  private async poll() {
    if (this.stopped) return;
    try {
      const s = await this.source.stateGet();
      this.failures = 0;
      this.accept(s, true);
      this.set({ connection: "live", lastOkAt: Date.now(), lastError: null });
    } catch (e) {
      this.failures++;
      const msg = e instanceof Error ? e.message : String(e);
      const code = (e as { code?: string }).code;
      const unauthorized = code === "UNAUTHORIZED" || code === "FORBIDDEN";
      this.set({
        connection: unauthorized ? "unauthorized" : this.snap.state ? (this.failures >= 3 ? "offline" : "reconnecting") : "connecting",
        lastError: msg,
      });
    } finally {
      this.schedule();
    }
  }

  private accept(s: PresentationState, fromServer: boolean) {
    const ok = shouldAccept(this.snap.state, s, {
      fromServer,
      pendingWrites: this.pendingWrites,
      lastLocalAt: this.lastLocalAt,
      now: Date.now(),
    });
    if (!ok) return false;
    this.set({ state: s });
    return true;
  }

  private onMessage(m: PresentMessage | undefined) {
    if (!m || m.from === this.id) return;
    if (m.type === "presence") {
      if (m.role === "control") {
        this.lastControlAt = Date.now();
        if (!this.snap.controlPresent) this.set({ controlPresent: true });
      } else if (m.role === "beamer") {
        this.lastBeamerAt = Date.now();
        if (!this.snap.beamerPresent) this.set({ beamerPresent: true });
      }
      return;
    }
    if (m.type === "hello") {
      if (this.role !== "notes" && this.snap.state) this.post({ type: "slide", slide: this.snap.state.slide });
      return;
    }
    if (m.type === "state") {
      const parsed = presentationStateSchema.safeParse(m.state);
      if (parsed.success) this.accept(parsed.data, false);
      return;
    }
    if (m.type === "slide") {
      const cur = this.snap.state;
      if (!cur || !Number.isInteger(m.slide) || m.slide === cur.slide) return;
      // genau ein Fenster schreibt: der Control Room, ohne ihn der Beamer
      const writer = this.role === "control" || (this.role === "beamer" && !this.snap.controlPresent);
      if (writer) this.command({ slide: m.slide });
      else this.set({ state: { ...cur, slide: m.slide } });
    }
  }

  /** Lokaler Befehl: sofort anwenden, an andere Fenster senden, auf dem Server speichern. */
  command(patch: StatePatch) {
    const cur = this.snap.state;
    if (!cur) {
      // noch kein Stand: direkt schreiben, Antwort übernehmen
      this.write(patch);
      return;
    }
    const next = applyPatch(cur, patch, this.slideCount);
    if (next === cur) return;
    this.lastLocalAt = Date.now();
    this.accept(next, false);
    this.post({ type: "state", state: next });
    // Folienwechsel zusätzlich als „slide“ (Pitch-Deck und Notizen hören darauf)
    if (next.slide !== cur.slide) this.post({ type: "slide", slide: next.slide });
    this.write(patch);
  }

  private write(patch: StatePatch) {
    this.pendingWrites++;
    this.writeChain = this.writeChain
      .then(() => this.source.stateSet(patch))
      .then(
        (s) => {
          this.pendingWrites--;
          this.lastLocalAt = Date.now();
          if (this.accept(s, true)) this.post({ type: "state", state: s });
          this.set({ writeError: null, connection: "live", lastOkAt: Date.now() });
        },
        (e: unknown) => {
          this.pendingWrites--;
          // Gescheitert: Server-Stand gewinnt nach der Ruhezeit wieder (shouldAccept)
          this.lastLocalAt = 0;
          this.set({ writeError: e instanceof Error ? e.message : String(e) });
        },
      );
  }
}
