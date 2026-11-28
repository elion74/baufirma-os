import { describe, expect, it } from "vitest";
import { categoriesOfServices } from "./categories";
import { categoryOfTender } from "./tender-categories";

describe("categoryOfTender", () => {
  it.each([
    ["45221111", "brueckenbau"],
    ["45233120", "strassenbau"],
    ["45234100", "gleisbau"],
    ["45232410", "tiefbau"],
    ["45214200", "hochbau"],
  ] as const)("CPV %s → %s", (code, category) => {
    expect(categoryOfTender({ cpvCodes: [code], title: "Bauleistung" })).toBe(category);
  });

  it("nutzt den Titel, wenn kein spezifischer CPV-Code passt", () => {
    expect(categoryOfTender({ cpvCodes: ["45000000"], title: "Ersatzneubau Brücke über die Lahn" })).toBe("brueckenbau");
    expect(categoryOfTender({ cpvCodes: ["45000000"], title: "Sanierung Abwasserkanal" })).toBe("tiefbau");
  });

  it("ignoriert Neben-CPV, Haustechnik und Adressen im Titel", () => {
    expect(categoryOfTender({ cpvCodes: ["45442100", "45233228"], title: "Umbau Medico Palais Malerarbeiten" })).toBeNull();
    expect(categoryOfTender({ cpvCodes: ["45232460"], title: "Tieloh 28 - Sanitär" })).toBeNull();
    expect(categoryOfTender({ cpvCodes: ["45331000"], title: "Triftstraße 43 - Lüftung" })).toBeNull();
    expect(categoryOfTender({ cpvCodes: ["45000000"], title: "Ausbau der Hauptstraße" })).toBe("strassenbau");
    expect(categoryOfTender({ cpvCodes: ["45232410"], title: "Kanalsanierung" })).toBe("tiefbau");
  });

  it("Bahnsteig-CPV schlägt Gebäude-CPV, unbekanntes bleibt null", () => {
    expect(categoryOfTender({ cpvCodes: ["45213321"], title: "Bahnsteigerneuerung" })).toBe("gleisbau");
    expect(categoryOfTender({ cpvCodes: ["45000000"], title: "Malerarbeiten" })).toBeNull();
  });
});

describe("categoriesOfServices", () => {
  it("leitet Kategorien nur aus Leistungen ab, ohne zu raten", () => {
    expect(categoriesOfServices(["Kanalbau", "Straßenbau", "Asphalt", "Lärmschutz"])).toEqual(["strassenbau", "tiefbau"]);
    expect(categoriesOfServices(["Abbruch"])).toEqual([]);
  });
});
