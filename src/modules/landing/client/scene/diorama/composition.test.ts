import { describe, expect, it } from "vitest";
import { CATEGORY_IDS, type CategoryId } from "@/shared/categories";
import { GAP, TILE, composeScene, compositionKey, layoutRows, normalizeCategories, placementBounds, visibleCategories } from "./composition";

/** alle 31 nichtleeren Teilmengen der fünf Kategorien */
const SUBSETS: CategoryId[][] = Array.from({ length: 31 }, (_, i) => CATEGORY_IDS.filter((_, b) => (i + 1) & (1 << b)));

const overlap = (a: { x: number; z: number; w: number; d: number }, b: typeof a) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1e-6 && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - 1e-6;

describe("composeScene", () => {
  it("ohne Vorgabe → vollständiges Diorama (Landing/Pitch)", () => {
    expect(composeScene(undefined).map((p) => p.id)).toEqual(["full"]);
    expect(composeScene(null).map((p) => p.id)).toEqual(["full"]);
  });

  it("alle fünf → vollständiges Diorama", () => {
    expect(composeScene([...CATEGORY_IDS]).map((p) => p.id)).toEqual(["full"]);
  });

  it("keine Kategorie → neutrale leere Platte", () => {
    expect(composeScene([]).map((p) => p.id)).toEqual(["empty"]);
    expect(composeScene(["unbekannt"]).map((p) => p.id)).toEqual(["empty"]);
  });

  it("eine Kategorie → genau eine zentrierte Detailplatte", () => {
    for (const c of CATEGORY_IDS) {
      const s = composeScene([c]);
      expect(s).toEqual([{ id: c, x: 0, z: 0, w: TILE.w, d: TILE.d }]);
    }
  });

  it.each(SUBSETS.filter((s) => s.length < 5).map((s) => [s.join("+"), s] as const))(
    "%s: jede gewählte Kategorie genau einmal, keine fremde, keine Überlappung, zentriert",
    (_, subset) => {
      const s = composeScene(subset);
      expect(s.map((p) => p.id).sort()).toEqual([...subset].sort());
      expect(visibleCategories(s)).toEqual(subset);
      for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) expect(overlap(s[i], s[j])).toBe(false);
      const b = placementBounds(s);
      expect(Math.abs(b.x0 + b.x1)).toBeLessThan(1e-6);
      expect(Math.abs(b.z0 + b.z1)).toBeLessThan(1e-6);
      // kompakt: höchstens zwei Reihen und höchstens zwei Platten pro Reihe
      const rows = layoutRows(subset);
      expect(rows.length).toBeLessThanOrEqual(2);
      expect(Math.max(...rows.map((r) => r.length))).toBeLessThanOrEqual(2);
    },
  );

  it("Platten liegen lückenlos im Raster (nur Fugen)", () => {
    const s = composeScene(["hochbau", "gleisbau", "strassenbau", "tiefbau"]);
    const xs = [...new Set(s.map((p) => p.x))].sort((a, b) => a - b);
    const zs = [...new Set(s.map((p) => p.z))].sort((a, b) => a - b);
    expect(xs[1] - xs[0]).toBeCloseTo(TILE.w + GAP);
    expect(zs[1] - zs[0]).toBeCloseTo(TILE.d + GAP);
  });

  it("Brückenbau liegt immer direkt westlich vom Straßenbau (Straße läuft weiter)", () => {
    for (const subset of SUBSETS.filter((s) => s.length < 5 && s.includes("brueckenbau") && s.includes("strassenbau"))) {
      const s = composeScene(subset);
      const br = s.find((p) => p.id === "brueckenbau")!;
      const st = s.find((p) => p.id === "strassenbau")!;
      expect(br.z).toBe(st.z);
      expect(st.x - br.x).toBeCloseTo(TILE.w + GAP);
    }
  });

  it("Hochbau/Gleisbau liegen nördlich von Brücke/Straße", () => {
    const rows = layoutRows(["hochbau", "brueckenbau", "strassenbau"]);
    expect(rows).toEqual([["hochbau"], ["brueckenbau", "strassenbau"]]);
    expect(layoutRows(["gleisbau", "brueckenbau", "strassenbau", "tiefbau"])).toEqual([
      ["gleisbau", "tiefbau"],
      ["brueckenbau", "strassenbau"],
    ]);
  });

  it("Schlüssel ändert sich mit der Komposition", () => {
    expect(compositionKey(composeScene(["hochbau"]))).not.toBe(compositionKey(composeScene(["hochbau", "tiefbau"])));
    expect(compositionKey(composeScene(["tiefbau", "hochbau"]))).toBe(compositionKey(composeScene(["hochbau", "tiefbau"])));
  });

  it("normalizeCategories: Reihenfolge, Duplikate, Unbekanntes", () => {
    expect(normalizeCategories(["tiefbau", "hochbau", "tiefbau", "x"])).toEqual(["hochbau", "tiefbau"]);
  });
});
