import type { PresentationMode, PresentationState } from "@/shared/contracts/presentation";

/**
 * Reine Zustandslogik der Presentation Shell (ohne React, ohne Netzwerk).
 *
 * Grundsatz: Der Server hält den Zustand. Jede Änderung erhöht `version`. Ein Fenster übernimmt nur neuere
 * Versionen. Lokale Befehle werden sofort optimistisch angewendet (Version + 1) und an andere Fenster
 * gesendet; die Server-Antwort bestätigt sie.
 */

export type StatePatch = Partial<Pick<PresentationState, "mode" | "slide" | "demo">>;

export const INITIAL_STATE: PresentationState = {
  eventId: null,
  mode: "pitch",
  slide: 0,
  demo: false,
  version: 0,
  updatedAt: new Date(0).toISOString(),
};

export function clampSlide(slide: number, slideCount: number) {
  if (!Number.isFinite(slide)) return 0;
  return Math.max(0, Math.min(Math.max(0, slideCount - 1), Math.round(slide)));
}

/** Wendet einen Patch optimistisch an. Unveränderte Patches liefern denselben Zustand (kein Versionssprung). */
export function applyPatch(s: PresentationState, patch: StatePatch, slideCount: number, now = Date.now()): PresentationState {
  const next: PresentationState = {
    ...s,
    mode: patch.mode ?? s.mode,
    slide: patch.slide === undefined ? s.slide : clampSlide(patch.slide, slideCount),
    demo: patch.demo ?? s.demo,
  };
  if (next.mode === s.mode && next.slide === s.slide && next.demo === s.demo) return s;
  return { ...next, version: s.version + 1, updatedAt: new Date(now).toISOString() };
}

export type AcceptContext = {
  /** Zustand stammt vom Server (Poll/Antwort), nicht aus einem anderen Fenster */
  fromServer: boolean;
  /** laufende eigene Schreibvorgänge */
  pendingWrites: number;
  /** Zeitpunkt des letzten eigenen Befehls (ms) */
  lastLocalAt: number;
  now: number;
};

/** Ruhezeit nach einem eigenen Befehl, bevor ein älterer Server-Stand (z. B. nach Neustart) übernommen wird. */
export const RESYNC_AFTER_MS = 4000;

/**
 * Soll ein eingehender Zustand übernommen werden?
 *  - neuere Version: immer
 *  - gleiche Version: nur, wenn der Server etwas anderes meldet (eigene Optimistik war falsch) und nichts aussteht
 *  - ältere Version: nur vom Server, ohne ausstehende Befehle und nach Ruhezeit (Server wurde zurückgesetzt
 *    oder ein eigener Befehl ist gescheitert)
 */
export function shouldAccept(current: PresentationState | null, incoming: PresentationState, ctx: AcceptContext): boolean {
  if (!current) return true;
  if (incoming.version > current.version) return true;
  const quiet = ctx.fromServer && ctx.pendingWrites === 0 && ctx.now - ctx.lastLocalAt > RESYNC_AFTER_MS;
  if (incoming.version === current.version) return quiet && !sameContent(current, incoming);
  return quiet;
}

export function sameContent(a: PresentationState, b: PresentationState) {
  return a.mode === b.mode && a.slide === b.slide && a.demo === b.demo && a.eventId === b.eventId;
}

/* ───────── Ablauf mit einem einzigen Clicker ─────────
 * pitch (… Live-Folie) → invite → map → closing. Zurück entsprechend. */


export function nextStep(s: PresentationState, slideCount: number, liveSlide: number): StatePatch | null {
  switch (s.mode) {
    case "pitch":
      if (s.slide === liveSlide) return { mode: "invite" };
      return s.slide < slideCount - 1 ? { slide: s.slide + 1 } : null;
    case "invite":
      return { mode: "map" };
    case "map":
      return { mode: "closing" };
    case "closing":
      return null;
  }
}

export function prevStep(s: PresentationState, liveSlide: number): StatePatch | null {
  switch (s.mode) {
    case "pitch":
      return s.slide > 0 ? { slide: s.slide - 1 } : null;
    case "invite":
      return { mode: "pitch", slide: liveSlide };
    case "map":
      return { mode: "invite" };
    case "closing":
      return { mode: "map" };
  }
}

export type KeyAction = { kind: "patch"; patch: StatePatch } | { kind: "fullscreen" } | null;

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown", " ", "Spacebar", "PageDown", "Enter"]);
const PREV_KEYS = new Set(["ArrowLeft", "ArrowUp", "PageUp", "Backspace"]);
const MODE_KEYS: Record<string, PresentationMode> = { i: "invite", m: "map", p: "pitch", e: "closing" };

/** Tastenbelegung für Beamer und Control Room (Clicker senden PageUp/PageDown). */
export function keyToAction(key: string, s: PresentationState, slideCount: number, liveSlide: number): KeyAction {
  if (NEXT_KEYS.has(key)) {
    const p = nextStep(s, slideCount, liveSlide);
    return p ? { kind: "patch", patch: p } : null;
  }
  if (PREV_KEYS.has(key)) {
    const p = prevStep(s, liveSlide);
    return p ? { kind: "patch", patch: p } : null;
  }
  const k = key.toLowerCase();
  if (k === "f") return { kind: "fullscreen" };
  const mode = MODE_KEYS[k];
  if (mode) return mode === s.mode ? null : { kind: "patch", patch: { mode } };
  if (s.mode === "pitch") {
    if (key === "Home") return { kind: "patch", patch: { slide: 0 } };
    if (key === "End") return { kind: "patch", patch: { slide: slideCount - 1 } };
  }
  return null;
}
