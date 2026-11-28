import { describe, expect, it } from "vitest";
import { clusterPoints, limitEdges } from "./cluster";

describe("clusterPoints", () => {
  it("fasst nahe Punkte zusammen, ferne nicht", () => {
    const c = clusterPoints(
      [
        { id: "a", x: 0, y: 0 },
        { id: "b", x: 3, y: 4 },
        { id: "c", x: 100, y: 100 },
      ],
      10,
    );
    expect(c).toHaveLength(2);
    expect(c[0]!.ids).toEqual(["a", "b"]);
    expect(c[0]!.key).toBe("a");
  });
  it("Schwerpunkte liegen danach mindestens radius auseinander (keine Überlappung)", () => {
    const pts = Array.from({ length: 100 }, (_, i) => ({ id: String(i), x: (i * 37) % 120, y: (i * 53) % 90 }));
    const c = clusterPoints(pts, 15);
    for (let i = 0; i < c.length; i++)
      for (let j = i + 1; j < c.length; j++) expect(Math.hypot(c[i]!.x - c[j]!.x, c[i]!.y - c[j]!.y)).toBeGreaterThanOrEqual(15);
    expect(c.reduce((s, x) => s + x.ids.length, 0)).toBe(100);
  });
  it("Schlüssel bleibt stabil, wenn neue Mitglieder dazukommen", () => {
    const base = [
      { id: "a", x: 0, y: 0 },
      { id: "b", x: 50, y: 0 },
    ];
    const k1 = clusterPoints(base, 10).map((c) => c.key);
    const k2 = clusterPoints([...base, { id: "c", x: 2, y: 1 }], 10).map((c) => c.key);
    expect(k2).toEqual(k1);
  });
  it("identische Koordinaten (gerundete Orte) werden ein Cluster", () => {
    expect(clusterPoints([{ id: "a", x: 5, y: 5 }, { id: "b", x: 5, y: 5 }], 1)).toHaveLength(1);
  });
});

describe("limitEdges", () => {
  it("Spotlight zuerst, dann jüngste Teilnehmer, starke vor schwachen", () => {
    const edges = [
      { anonLabel: "alt", tenderId: "1", strong: true },
      { anonLabel: "neu", tenderId: "2", strong: false },
      { anonLabel: "neu", tenderId: "3", strong: true },
      { anonLabel: "fokus", tenderId: "4", strong: false },
    ];
    const rank = (l: string) => ({ neu: 0, alt: 5, fokus: 9 })[l] ?? 99;
    const r = limitEdges(edges, rank, 3, "fokus");
    expect(r.map((e) => e.tenderId)).toEqual(["4", "3", "2"]);
  });
});
