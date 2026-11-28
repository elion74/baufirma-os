import { describe, expect, it } from "vitest";
import { nextDeadlineMatch, recommendation } from "./stats";

const NOW = Date.parse("2026-11-28T10:00:00Z");
const day = (n: number) => new Date(NOW + n * 86_400_000).toISOString();
const m = (id: string, score: number | null, deadlineDays: number | null) => ({
  id,
  score,
  tender: { title: `T ${id}`, cpvCodes: [], deadline: deadlineDays === null ? null : day(deadlineDays) },
});
type M = ReturnType<typeof m>;
// Die Funktionen lesen nur score + tender.deadline; minimale Testobjekte genügen.
const cast = (xs: M[]) => xs as unknown as Parameters<typeof recommendation>[0];

describe("nextDeadlineMatch", () => {
  it("nimmt die früheste offene Frist und ignoriert abgelaufene", () => {
    const r = nextDeadlineMatch(cast([m("a", 90, 20), m("b", 50, -2), m("c", 60, 3), m("d", 70, null)]), NOW);
    expect(r?.tender.title).toBe("T c");
  });
  it("null ohne offene Fristen", () => {
    expect(nextDeadlineMatch(cast([m("a", 90, -1), m("b", 50, null)]), NOW)).toBeNull();
  });
});

describe("recommendation", () => {
  it("dringende Top-Treffer zuerst, dringendster als Ziel", () => {
    const r = recommendation(cast([m("a", 95, 12), m("b", 85, 5), m("c", 70, 2), m("d", 90, 40)]), NOW);
    expect(r?.lead).toBe("2 Top-Treffer mit Frist unter 14 Tagen – zuerst prüfen:");
    expect(r?.match.tender.title).toBe("T b");
  });
  it("Top-Treffer ohne Termindruck → bester Score", () => {
    const r = recommendation(cast([m("a", 82, 30), m("b", 91, 60), m("c", 60, 20)]), NOW);
    expect(r?.lead).toContain("2 Top-Treffer ohne akuten Termindruck");
    expect(r?.match.tender.title).toBe("T b");
  });
  it("ohne Top-Treffer: nahe Frist", () => {
    const r = recommendation(cast([m("a", 60, 30), m("b", 55, 4)]), NOW);
    expect(r?.match.tender.title).toBe("T b");
  });
  it("leer → null", () => {
    expect(recommendation([], NOW)).toBeNull();
  });
});
