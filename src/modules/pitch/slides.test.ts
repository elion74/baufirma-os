import { describe, expect, it } from "vitest";
import {
  LIVE_SLIDE,
  PITCH_SLIDES,
  SLIDE_COUNT,
  clampPos,
  isDeckMessage,
  nextPos,
  parseHash,
  plannedUntil,
  prevPos,
  toHash,
  TOTAL_DURATION_SEC,
} from "./slides";

describe("PITCH_SLIDES", () => {
  it("hat eindeutige IDs, Notizen, Dauer und je Schritt einen Hinweis", () => {
    expect(new Set(PITCH_SLIDES.map((s) => s.id)).size).toBe(SLIDE_COUNT);
    for (const s of PITCH_SLIDES) {
      expect(s.notes.length).toBeGreaterThan(0);
      expect(s.durationSec).toBeGreaterThan(0);
      expect(s.cues).toHaveLength(s.steps);
    }
  });

  it("enthält die Live-Folie als Übergabepunkt", () => {
    expect(LIVE_SLIDE).toBeGreaterThan(0);
    expect(PITCH_SLIDES[LIVE_SLIDE].id).toBe("live");
  });

  it("nennt die Gewichte aus dem Matching-Prompt", () => {
    const text = PITCH_SLIDES.find((s) => s.id === "pipeline")!.notes.join(" ");
    for (const w of ["Leistungen 40", "Entfernung 25", "Technik 20", "Kapazität 10", "Frist 5"]) expect(text).toContain(w);
  });

  it("belegt die TED-Zahlen mit offiziellen Quellen", () => {
    const ted = PITCH_SLIDES.find((s) => s.id === "ted")!;
    expect(ted.sources?.every((q) => /europa\.eu\//.test(q.url))).toBe(true);
  });
});

describe("Navigation", () => {
  it("geht erst Schritte, dann Folien vor und zurück", () => {
    const pipeline = PITCH_SLIDES.findIndex((s) => s.id === "pipeline");
    expect(nextPos({ slide: pipeline, step: 0 })).toEqual({ slide: pipeline, step: 1 });
    expect(nextPos({ slide: pipeline, step: 2 })).toEqual({ slide: pipeline + 1, step: 0 });
    expect(prevPos({ slide: pipeline + 1, step: 0 })).toEqual({ slide: pipeline, step: 2 });
    expect(prevPos({ slide: 0, step: 0 })).toEqual({ slide: 0, step: 0 });
    expect(nextPos({ slide: SLIDE_COUNT - 1, step: 0 })).toEqual({ slide: SLIDE_COUNT - 1, step: 0 });
  });

  it("begrenzt ungültige Positionen", () => {
    expect(clampPos({ slide: 99, step: 9 })).toEqual({ slide: SLIDE_COUNT - 1, step: PITCH_SLIDES[SLIDE_COUNT - 1].steps - 1 });
    expect(clampPos({ slide: -3, step: Number.NaN })).toEqual({ slide: 0, step: 0 });
  });

  it("liest und schreibt die Hash-Adresse", () => {
    expect(parseHash("#/5/2")).toEqual({ slide: 4, step: 1 });
    expect(parseHash("#/3")).toEqual({ slide: 2, step: 0 });
    expect(parseHash("#x")).toBeNull();
    expect(toHash({ slide: 4, step: 1 })).toBe("#/5/2");
    expect(toHash({ slide: 0, step: 0 })).toBe("#/1");
  });

  it("summiert Sollzeiten", () => {
    expect(plannedUntil(SLIDE_COUNT - 1)).toBe(TOTAL_DURATION_SEC);
    expect(plannedUntil(0)).toBe(PITCH_SLIDES[0].durationSec);
  });

  it("erkennt Kanalnachrichten der Shell", () => {
    expect(isDeckMessage({ type: "slide", slide: 3 })).toBe(true);
    expect(isDeckMessage({ type: "slide" })).toBe(false);
    expect(isDeckMessage({ type: "hello" })).toBe(true);
    expect(isDeckMessage(null)).toBe(false);
  });
});
