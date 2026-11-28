import { describe, expect, it } from "vitest";
import {
  byScoreDesc,
  categoryStats,
  highlightsFromMatches,
  matchesInZone,
  zoneOfMatch,
} from "./zones";
import {
  activeAcquisitionCount,
  countDueWithin,
  overviewStats,
  summarySentence,
} from "./stats";

type M = Parameters<typeof zoneOfMatch>[0] & { score: number | null };

function m(
  title: string,
  cpv: string[] = [],
  score: number | null = 50,
  deadline: string | null = null,
): M {
  return {
    score,
    tender: {
      id: title,
      source: "TED",
      externalId: null,
      sourceUrl: null,
      title,
      description: null,
      buyer: null,
      cpvCodes: cpv.map((code) => ({ code, label: null })),
      locationLabel: null,
      point: null,
      publicationDate: null,
      deadline,
      estimatedValue: null,
    },
  };
}

describe("zoneOfMatch – CPV", () => {
  it.each([
    ["45221111", "brueckenbau"],
    ["45233120", "strassenbau"],
    ["45233162", "strassenbau"],
    ["45234100", "gleisbau"],
    ["45232410", "tiefbau"],
    ["45231300", "tiefbau"],
    ["45111200", "tiefbau"],
    ["45252127", "tiefbau"],
    ["45214200", "hochbau"],
    ["45216121", "hochbau"],
  ] as const)("%s → %s", (code, zone) => {
    expect(zoneOfMatch(m("Bauleistung", [code]))).toBe(zone);
  });

  it("Haupt-CPV (erster Code) gewinnt", () => {
    expect(
      zoneOfMatch(
        m("Ersatzneubau Brücke Kreisstraße", ["45221111", "45233120"]),
      ),
    ).toBe("brueckenbau");
    // nur der Haupt-CPV zählt als spezifisch (Neben-Codes sind oft zufällig)
    expect(
      zoneOfMatch(m("Erschließung", ["45112700", "45232400", "45233120"])),
    ).toBeNull();
  });

  it("spezifischer Haupt-CPV schlägt Gebäude-CPV", () => {
    expect(zoneOfMatch(m("Sanierung", ["45232410", "45214200"]))).toBe(
      "tiefbau",
    );
    expect(zoneOfMatch(m("Sanierung", ["45214200", "45232410"]))).toBe(
      "hochbau",
    );
  });

  it("Sanitär/Heizung ist kein Tiefbau, Adresse kein Straßenbau", () => {
    expect(zoneOfMatch(m("Sanitärarbeiten", ["45232460"]))).toBeNull();
    expect(zoneOfMatch(m("Triftstraße 43 – Lüftung", ["45331000"]))).toBeNull();
  });
});

describe("zoneOfMatch – Titel", () => {
  it.each([
    ["Grundhafte Erneuerung Ortsdurchfahrt B 16", "strassenbau"],
    ["Neubau Radweg entlang der Staatsstraße", "strassenbau"],
    ["Ausbau Gleisanlage – Oberbau und Weichen", "gleisbau"],
    ["Bahnsteigerneuerung Haltepunkt", "gleisbau"],
    ["Kanalsanierung Altstadt", "tiefbau"],
    ["Erweiterung Klärwerk", "tiefbau"],
    ["Hochwasserschutz – Deichertüchtigung", "tiefbau"],
    ["Generalsanierung Grundschule", "hochbau"],
    ["Neubau Kita", "hochbau"],
    ["Neubau Feuerwehrgerätehaus", "hochbau"],
    ["Sanierung Stadthalle", "hochbau"],
    ["Instandsetzung Parkhaus Bahnhof", "hochbau"],
  ] as const)("%s → %s", (title, zone) => {
    expect(zoneOfMatch(m(title, ["45453000"]))).toBe(zone);
  });

  it("Titel-Stichwort schlägt allgemeinen Gebäude-CPV", () => {
    expect(
      zoneOfMatch(
        m("Bahnsteigerneuerung und barrierefreier Ausbau", ["45213321"]),
      ),
    ).toBe("gleisbau");
  });

  it("ohne Treffer → null", () => {
    expect(zoneOfMatch(m("Reinigungsleistungen", ["90910000"]))).toBeNull();
    expect(zoneOfMatch(m("Lieferung Büromaterial"))).toBeNull();
  });
});

describe("highlightsFromMatches", () => {
  it("zählt je Zone und markiert Top-Treffer (≥ 80)", () => {
    const h = highlightsFromMatches([
      m("Kanal A", [], 85),
      m("Kanal B", [], 40),
      m("Schule", [], 79),
      m("Unbekannt", [], 95),
      m("Straße", [], null),
    ]);
    expect(h.tiefbau).toEqual({ count: 2, top: true });
    expect(h.hochbau).toEqual({ count: 1, top: false });
    expect(h.strassenbau).toEqual({ count: 1, top: false });
    expect(h.brueckenbau).toEqual({ count: 0, top: false });
    expect(h.gleisbau).toEqual({ count: 0, top: false });
  });

  it("leere Liste → alle Zonen 0", () => {
    const h = highlightsFromMatches([]);
    expect(Object.values(h).every((z) => z.count === 0 && !z.top)).toBe(true);
    expect(Object.keys(h)).toHaveLength(5);
  });
});

describe("categoryStats", () => {
  const list = [
    m("Kanalsanierung", [], 85),
    m("Ortsdurchfahrt B 16", [], 70),
    m("Neubau Kita", [], 90),
    m("Reinigungsleistungen", ["90910000"], 40),
  ];

  it("nur gewählte Kategorien, auch mit 0 Treffern", () => {
    const s = categoryStats(list, ["strassenbau", "gleisbau"]);
    expect(Object.keys(s.highlights)).toEqual(["strassenbau", "gleisbau"]);
    expect(s.highlights.strassenbau).toEqual({ count: 1, top: false });
    expect(s.highlights.gleisbau).toEqual({ count: 0, top: false });
  });

  it("Treffer fremder oder unbekannter Bereiche zählen als außerhalb", () => {
    expect(categoryStats(list, ["strassenbau", "gleisbau"]).outside).toBe(3);
    expect(categoryStats(list, ["tiefbau", "strassenbau", "hochbau"]).outside).toBe(1);
  });

  it("leeres Profil: keine Bereiche, alles außerhalb", () => {
    const s = categoryStats(list, []);
    expect(s.highlights).toEqual({});
    expect(s.outside).toBe(4);
  });
});

describe("matchesInZone / byScoreDesc", () => {
  it("filtert und sortiert absteigend, null zuletzt", () => {
    const list = [
      m("Kanal 1", [], null),
      m("Kanal 2", [], 60),
      m("Schule", [], 99),
      m("Kanal 3", [], 90),
    ];
    expect(matchesInZone(list, "tiefbau").map((x) => x.score)).toEqual([
      90,
      60,
      null,
    ]);
    expect([...list].sort(byScoreDesc)[0].score).toBe(99);
  });
});

describe("stats", () => {
  const now = Date.parse("2026-11-28T10:00:00Z");
  const inDays = (d: number) => new Date(now + d * 86_400_000).toISOString();

  it("Fristen in 7 Tagen: inkl. heute, ohne abgelaufene und unbekannte", () => {
    const list = [
      m("a", [], 1, inDays(0.5)),
      m("b", [], 1, inDays(7)),
      m("c", [], 1, inDays(8)),
      m("d", [], 1, inDays(-1)),
      m("e"),
    ];
    expect(countDueWithin(list, 7, now)).toBe(2);
  });

  it("overviewStats", () => {
    expect(
      overviewStats([m("a", [], 80), m("b", [], 79), m("c", [], null)], now),
    ).toEqual({ matches: 2, top: 1, dueSoon: 0, evaluated: 3 });
  });

  it("aktive Akquise ohne gewonnen/verloren", () => {
    expect(
      activeAcquisitionCount([
        { status: "interesting" },
        { status: "won" },
        { status: "lost" },
        { status: "contacted" },
      ]),
    ).toBe(2);
  });

  it("passend erst ab Score 60, Frist nur unter passenden", () => {
    expect(
      overviewStats([m("a", [], 59, inDays(2)), m("b", [], 60, inDays(3)), m("c", [], 15)], now),
    ).toEqual({ matches: 1, top: 0, dueSoon: 1, evaluated: 3 });
  });

  it("Zusammenfassung mit bewerteten", () => {
    expect(summarySentence({ matches: 2, top: 0, radiusKm: 80, location: "Regensburg", evaluated: 10 })).toBe(
      "2 passende Ausschreibungen (von 10 bewerteten) in 80 km um Regensburg, noch keine mit hoher Relevanz.",
    );
    expect(summarySentence({ matches: 0, top: 0, radiusKm: 80, location: "Regensburg", evaluated: 10 })).toMatch(
      /^Von 10 bewerteten Ausschreibungen passt derzeit keine/,
    );
  });

  it("Zusammenfassung", () => {
    expect(
      summarySentence({
        matches: 16,
        top: 5,
        radiusKm: 80,
        location: "Regensburg",
      }),
    ).toBe(
      "16 passende Ausschreibungen in 80 km um Regensburg – 5 davon mit hoher Relevanz.",
    );
    expect(
      summarySentence({
        matches: 1,
        top: 0,
        radiusKm: 80,
        location: "Regensburg",
      }),
    ).toBe(
      "1 passende Ausschreibung in 80 km um Regensburg, noch keine mit hoher Relevanz.",
    );
    expect(
      summarySentence({ matches: 3, top: 3, radiusKm: null, location: null }),
    ).toBe("3 passende Ausschreibungen, alle mit hoher Relevanz.");
    expect(
      summarySentence({
        matches: 0,
        top: 0,
        radiusKm: 80,
        location: "Regensburg",
      }),
    ).toMatch(/^Noch keine/);
  });
});
