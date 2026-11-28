import type { BeamerStats } from "@/shared/contracts/presentation";

/**
 * Ereignisse für die Karten-Inszenierung.
 *
 * Die Daten (Marker, Kennzahlen, Liste) erscheinen sofort. Die Warteschlange inszeniert zusätzlich ein
 * Ereignis nach dem anderen im „Rampenlicht“ (Kamerafokus, Linien, Beschriftung). Bei Andrang werden die
 * Auftritte kürzer, Beitritte ohne Ergebnis fallen zuerst weg, Ergebnisse haben Vorrang.
 */

export type MapEventKind = "joined" | "done" | "error";

export type MapEvent = {
  /** eindeutig je Teilnehmer und Art */
  id: string;
  kind: MapEventKind;
  label: string;
  matchCount: number;
  /** Zeitpunkt der Erkennung (ms) */
  at: number;
};

type Participant = BeamerStats["participants"][number];

/** Vergleicht zwei Stände. Der erste Stand gilt als Bestand und erzeugt keine Ereignisse. */
export function diffParticipants(prev: readonly Participant[] | null, next: readonly Participant[], now: number): MapEvent[] {
  if (!prev) return [];
  const before = new Map(prev.map((p) => [p.anonLabel, p]));
  const out: MapEvent[] = [];
  const sorted = [...next].sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
  for (const p of sorted) {
    const old = before.get(p.anonLabel);
    if (!old) {
      // direkt fertig (z. B. nach kurzer Unterbrechung): nur das stärkere Ereignis
      if (p.status === "done") out.push(ev("done", p, now));
      else out.push(ev(p.status === "error" ? "error" : "joined", p, now));
      continue;
    }
    if (old.status !== p.status) {
      if (p.status === "done") out.push(ev("done", p, now));
      else if (p.status === "error") out.push(ev("error", p, now));
    }
  }
  return out;
}

function ev(kind: MapEventKind, p: Participant, at: number): MapEvent {
  return { id: `${kind}:${p.anonLabel}`, kind, label: p.anonLabel, matchCount: p.matchCount, at };
}

export const PRIORITY: Record<MapEventKind, number> = { done: 3, joined: 2, error: 1 };
/** Grunddauer eines Auftritts */
export const BASE_MS: Record<MapEventKind, number> = { done: 3200, joined: 1900, error: 1500 };
/** mindestens so lange bleibt ein Auftritt, auch bei Andrang */
export const MIN_MS = 900;
export const MAX_QUEUE = 8;

export type Spot = MapEvent & { startedAt: number; duration: number; seq: number };

export class EventQueue {
  private waiting: MapEvent[] = [];
  private current: Spot | null = null;
  private seq = 0;
  private seen = new Set<string>();

  get size() {
    return this.waiting.length;
  }

  get spot() {
    return this.current;
  }

  /** Neue Ereignisse aufnehmen. Doppelte (gleiche id) werden ignoriert. */
  push(events: readonly MapEvent[]) {
    for (const e of events) {
      if (this.seen.has(e.id)) continue;
      this.seen.add(e.id);
      // Ergebnis ersetzt einen noch wartenden Beitritt desselben Teilnehmers
      if (e.kind === "done" || e.kind === "error") {
        this.waiting = this.waiting.filter((w) => !(w.label === e.label && w.kind === "joined"));
      }
      this.waiting.push(e);
    }
    while (this.waiting.length > MAX_QUEUE) this.dropOne();
  }

  /** niedrigste Priorität, darin das älteste */
  private dropOne() {
    let idx = 0;
    for (let i = 1; i < this.waiting.length; i++) {
      const a = this.waiting[i]!;
      const b = this.waiting[idx]!;
      if (PRIORITY[a.kind] < PRIORITY[b.kind] || (PRIORITY[a.kind] === PRIORITY[b.kind] && a.at < b.at)) idx = i;
    }
    this.waiting.splice(idx, 1);
  }

  /** Dauer abhängig vom Rückstau: je voller, desto kürzer, nie unter MIN_MS. */
  durationFor(kind: MapEventKind, backlog: number) {
    const k = Math.max(0.4, 1 - backlog * 0.12);
    return Math.max(MIN_MS, Math.round(BASE_MS[kind] * k));
  }

  /** Schaltet weiter, wenn der aktuelle Auftritt abgelaufen ist. Gibt true zurück, wenn sich etwas geändert hat. */
  tick(now: number): boolean {
    if (this.current && now - this.current.startedAt < this.current.duration) return false;
    const had = this.current !== null;
    if (!this.waiting.length) {
      this.current = null;
      return had;
    }
    // höchste Priorität zuerst, bei Gleichstand das ältere
    let idx = 0;
    for (let i = 1; i < this.waiting.length; i++) {
      const a = this.waiting[i]!;
      const b = this.waiting[idx]!;
      if (PRIORITY[a.kind] > PRIORITY[b.kind] || (PRIORITY[a.kind] === PRIORITY[b.kind] && a.at < b.at)) idx = i;
    }
    const [e] = this.waiting.splice(idx, 1);
    this.current = { ...e!, startedAt: now, duration: this.durationFor(e!.kind, this.waiting.length), seq: ++this.seq };
    return true;
  }

  /** Alles verwerfen (z. B. neue Präsentationssession) */
  reset() {
    this.waiting = [];
    this.current = null;
    this.seen.clear();
  }
}
