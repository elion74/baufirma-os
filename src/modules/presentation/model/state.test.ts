import { describe, expect, it } from "vitest";
import type { PresentationState } from "@/shared/contracts/presentation";
import { applyPatch, INITIAL_STATE, keyToAction, nextStep, prevStep, RESYNC_AFTER_MS, shouldAccept } from "./state";

const S = (p: Partial<PresentationState> = {}): PresentationState => ({ ...INITIAL_STATE, version: 5, ...p });
const ctx = (p: Partial<Parameters<typeof shouldAccept>[2]> = {}) => ({ fromServer: true, pendingWrites: 0, lastLocalAt: 0, now: 100_000, ...p });

describe("applyPatch", () => {
  it("erhöht die Version nur bei echter Änderung", () => {
    const s = S({ slide: 2 });
    expect(applyPatch(s, { slide: 2 }, 10)).toBe(s);
    const n = applyPatch(s, { slide: 3 }, 10);
    expect(n.slide).toBe(3);
    expect(n.version).toBe(6);
  });
  it("begrenzt die Folie auf das Deck", () => {
    expect(applyPatch(S(), { slide: 99 }, 10).slide).toBe(9);
    expect(applyPatch(S({ slide: 3 }), { slide: -4 }, 10).slide).toBe(0);
  });
  it("behält die Folie beim Moduswechsel", () => {
    const s = applyPatch(applyPatch(S({ slide: 6 }), { mode: "map" }, 10), { mode: "pitch" }, 10);
    expect(s.slide).toBe(6);
    expect(s.mode).toBe("pitch");
  });
});

describe("shouldAccept", () => {
  it("übernimmt neuere Versionen immer", () => {
    expect(shouldAccept(S(), S({ version: 6 }), ctx({ fromServer: false, pendingWrites: 3 }))).toBe(true);
  });
  it("ignoriert ältere Stände während eigener Befehle (keine Rücksprünge)", () => {
    expect(shouldAccept(S({ version: 8 }), S({ version: 7 }), ctx({ pendingWrites: 1 }))).toBe(false);
    expect(shouldAccept(S({ version: 8 }), S({ version: 7 }), ctx({ lastLocalAt: 100_000 - 500 }))).toBe(false);
  });
  it("übernimmt einen zurückgesetzten Server-Stand nach der Ruhezeit", () => {
    expect(shouldAccept(S({ version: 8 }), S({ version: 2 }), ctx({ lastLocalAt: 100_000 - RESYNC_AFTER_MS - 1 }))).toBe(true);
  });
  it("übernimmt ältere Stände aus anderen Fenstern nie", () => {
    expect(shouldAccept(S({ version: 8 }), S({ version: 2 }), ctx({ fromServer: false }))).toBe(false);
  });
  it("korrigiert gleiche Version mit anderem Inhalt nur in Ruhe", () => {
    expect(shouldAccept(S({ slide: 1 }), S({ slide: 2 }), ctx())).toBe(true);
    expect(shouldAccept(S({ slide: 1 }), S({ slide: 1 }), ctx())).toBe(false);
    expect(shouldAccept(S({ slide: 1 }), S({ slide: 2 }), ctx({ pendingWrites: 1 }))).toBe(false);
  });
});

describe("Ablauf mit Clicker", () => {
  const LIVE = 6;
  it("Live-Folie → Einladen → Karte → Abschluss", () => {
    expect(nextStep(S({ slide: LIVE }), 10, LIVE)).toEqual({ mode: "invite" });
    expect(nextStep(S({ mode: "invite" }), 10, LIVE)).toEqual({ mode: "map" });
    expect(nextStep(S({ mode: "map" }), 10, LIVE)).toEqual({ mode: "closing" });
    expect(nextStep(S({ mode: "closing" }), 10, LIVE)).toBeNull();
    expect(nextStep(S({ slide: 2 }), 10, LIVE)).toEqual({ slide: 3 });
  });
  it("zurück führt von der Einladung auf die Live-Folie", () => {
    expect(prevStep(S({ mode: "invite", slide: 2 }), LIVE)).toEqual({ mode: "pitch", slide: LIVE });
    expect(prevStep(S({ slide: 0 }), LIVE)).toBeNull();
  });
  it("Tasten", () => {
    expect(keyToAction("PageDown", S({ slide: 1 }), 10, LIVE)).toEqual({ kind: "patch", patch: { slide: 2 } });
    expect(keyToAction("i", S(), 10, LIVE)).toEqual({ kind: "patch", patch: { mode: "invite" } });
    expect(keyToAction("M", S(), 10, LIVE)).toEqual({ kind: "patch", patch: { mode: "map" } });
    expect(keyToAction("e", S(), 10, LIVE)).toEqual({ kind: "patch", patch: { mode: "closing" } });
    expect(keyToAction("p", S(), 10, LIVE)).toBeNull();
    expect(keyToAction("F", S(), 10, LIVE)).toEqual({ kind: "fullscreen" });
    expect(keyToAction("x", S(), 10, LIVE)).toBeNull();
  });
});
