import { describe, expect, it } from "vitest";
// Relative Importe: der "@"-Alias in vitest.config.ts ist unter Windows defekt (siehe BACKEND_HANDOFF REQUEST).
import { procedures } from "../../view-models/procedures";
import {
  appendNote,
  applyMatchFilters,
  assignPositions,
  coverLetterBody,
  fallbackMatch,
  haversineKm,
  joinMatches,
  parseChecklist,
  recommendationFromScore,
  splitCoverLetterBody,
  splitNotes,
  tenderIdFromMatchId,
  toCompanyView,
  toOpportunityView,
  toTenderView,
  type BackendMatch,
} from "./mapping";

const T0 = "2026-11-01T10:00:00.000Z";

const backendTender = {
  id: "11111111-1111-4111-8111-111111111111",
  publicationNumber: "712345-2026",
  title: "Kanalsanierung Musterstadt",
  description: null,
  buyerName: "Stadt Musterstadt",
  cpvCodes: ["45232410", "45000000"],
  nutsCodes: ["DE212"],
  countryCode: "DE",
  latitude: 48.137,
  longitude: 11.575,
  deadline: "2026-12-15T12:00:00.000Z",
  publishedAt: T0,
  sourceUrl: "https://ted.europa.eu/de/notice/-/detail/712345-2026",
  createdAt: T0,
  updatedAt: T0,
};

const backendMatch: BackendMatch = {
  id: "22222222-2222-4222-8222-222222222222",
  tenderId: backendTender.id,
  companyId: "33333333-3333-4333-8333-333333333333",
  score: 80,
  reason: "Passt fachlich.",
  matchingServices: ["Kanalbau"],
  risks: ["Kapazität unbekannt"],
  recommendation: "Teilnahme empfohlen, Referenzen prüfen.",
  model: "gemini",
  createdAt: T0,
  updatedAt: T0,
};

describe("tender mapping", () => {
  it("maps backend tender to view model honestly", () => {
    const t = toTenderView(backendTender);
    expect(t).toMatchObject({
      externalId: "712345-2026",
      buyer: "Stadt Musterstadt",
      cpvCodes: [
        { code: "45232410", label: null },
        { code: "45000000", label: null },
      ],
      point: { lat: 48.137, lng: 11.575 },
      publicationDate: T0,
      estimatedValue: null,
      locationLabel: "DE212",
    });
  });

  it("returns null point when coordinates and NUTS region are missing", () => {
    expect(toTenderView({ ...backendTender, latitude: null, nutsCodes: [] }).point).toBeNull();
  });
});

describe("match join + distance", () => {
  const tender = toTenderView(backendTender);
  const tenders = new Map([[tender.id, tender]]);

  it("joins match, tender and opportunity and computes distance", () => {
    const [m] = joinMatches([backendMatch], tenders, [{ id: "opp-1", tenderId: tender.id }], { lat: 48.4, lng: 10.9 });
    expect(m.opportunityId).toBe("opp-1");
    expect(m.recommendation).toBe("pursue");
    expect(m.recommendationText).toBe(backendMatch.recommendation);
    expect(m.scoreBreakdown).toBeNull();
    expect(m.distanceKm).toBeGreaterThan(50);
    expect(m.distanceKm).toBeLessThan(65);
    expect(procedures["opportunities.getMatch"].output.safeParse(m).success).toBe(true);
  });

  it("distance is null without company point; drops matches without tender", () => {
    expect(joinMatches([backendMatch], tenders, [], null)[0].distanceKm).toBeNull();
    expect(joinMatches([backendMatch], new Map(), [], null)).toEqual([]);
  });

  it("derives recommendation enum from score", () => {
    expect(recommendationFromScore(72)).toBe("pursue");
    expect(recommendationFromScore(52)).toBe("review");
    expect(recommendationFromScore(51)).toBe("skip");
    expect(recommendationFromScore(null)).toBeNull();
  });

  it("haversine München–Berlin ≈ 504 km", () => {
    expect(haversineKm({ lat: 48.137, lng: 11.575 }, { lat: 52.52, lng: 13.405 })).toBeGreaterThan(495);
    expect(haversineKm({ lat: 48.137, lng: 11.575 }, { lat: 52.52, lng: 13.405 })).toBeLessThan(510);
  });

  it("fallback match is schema-valid and resolvable", () => {
    const f = fallbackMatch(tender, null, null);
    expect(f.score).toBeNull();
    expect(procedures["opportunities.getMatch"].output.safeParse(f).success).toBe(true);
    expect(tenderIdFromMatchId(f.id, [])).toBe(tender.id);
    expect(tenderIdFromMatchId(backendMatch.id, [backendMatch])).toBe(tender.id);
  });

  it("filters and sorts client-side", () => {
    const [m] = joinMatches([backendMatch], tenders, [], null);
    const low = { ...m, id: "x", score: 40, recommendation: "skip" as const };
    expect(applyMatchFilters([low, m], {}).map((x) => x.id)).toEqual([m.id, "x"]);
    expect(applyMatchFilters([low, m], { minScore: 50 })).toHaveLength(1);
    expect(applyMatchFilters([low, m], { cpv: ["4523"] })).toHaveLength(2);
    expect(applyMatchFilters([low, m], { query: "nope" })).toHaveLength(0);
  });
});

describe("notes split/join", () => {
  it("round-trips appended notes, newest first", () => {
    let text = appendNote(null, "Erste Notiz", "2026-11-02T08:00:00.000Z");
    text = appendNote(text, "Zweite\nmit Folgezeile", "2026-11-03T08:00:00.000Z");
    const notes = splitNotes(text, "o1", T0);
    expect(notes.map((n) => n.body)).toEqual(["Zweite\nmit Folgezeile", "Erste Notiz"]);
    expect(notes[0].createdAt).toBe("2026-11-03T08:00:00.000Z");
    expect(new Set(notes.map((n) => n.id)).size).toBe(2);
  });

  it("treats legacy free text as one note with fallback date", () => {
    expect(splitNotes("Altbestand ohne Datum", "o1", T0)).toEqual([
      { id: "o1:n0", body: "Altbestand ohne Datum", createdAt: T0 },
    ]);
    expect(splitNotes(null, "o1", T0)).toEqual([]);
  });
});

describe("checklist parse", () => {
  it("strips bullets/numbers/checkboxes and skips headings", () => {
    const items = parseChecklist(
      "## Checkliste\nUnterlagen:\n- [ ] Vergabeunterlagen laden\n2. Eignungsnachweise\n* **Angebot einreichen**\n\n",
      "m1",
      { "m1:1": true },
    );
    expect(items).toEqual([
      { id: "m1:0", label: "Vergabeunterlagen laden", done: false },
      { id: "m1:1", label: "Eignungsnachweise", done: true },
      { id: "m1:2", label: "Angebot einreichen", done: false },
    ]);
  });
});

describe("cover letter subject", () => {
  it("round-trips subject + body", () => {
    const text = coverLetterBody("Interessenbekundung", "Sehr geehrte Damen und Herren,");
    expect(splitCoverLetterBody(text)).toEqual({ subject: "Interessenbekundung", body: "Sehr geehrte Damen und Herren," });
    expect(splitCoverLetterBody("Nur Text")).toEqual({ subject: null, body: "Nur Text" });
  });
});

describe("company + opportunity views", () => {
  it("maps company with AI profile", () => {
    const view = toCompanyView(
      {
        id: "33333333-3333-4333-8333-333333333333",
        name: "Muster Bau GmbH",
        website: null,
        street: null,
        postalCode: "80331",
        city: "München",
        countryCode: "DE",
        latitude: null,
        longitude: null,
        services: ["Kanalbau"],
        capacity: null,
        aiProfile: {
          summary: "x",
          services: ["kanalbau", "Tiefbau"],
          specializations: ["Inliner"],
          regions: ["Oberbayern"],
          capacityNotes: [],
          unknowns: [],
        },
        createdAt: T0,
        updatedAt: T0,
      },
      { searchRadiusKm: 80, confirmed: false, specializations: null, profileStatus: "done", profileError: null },
    );
    expect(view.location).toEqual({ label: "80331 München", point: null });
    expect(view.services).toEqual(["Kanalbau", "Tiefbau"]);
    expect(view.locations).toEqual([{ label: "Oberbayern", point: null }]);
    expect(procedures["company.get"].output.safeParse(view).success).toBe(true);
  });

  it("builds schema-valid opportunity", () => {
    const tender = toTenderView(backendTender);
    const opp = toOpportunityView({
      opp: {
        id: "44444444-4444-4444-8444-444444444444",
        companyId: backendMatch.companyId,
        tenderId: tender.id,
        status: "reviewing",
        notes: appendNote(null, "Hallo", T0),
        createdAt: T0,
        updatedAt: T0,
      },
      match: fallbackMatch(tender, null, null),
      position: 0,
      contacts: [],
      checklist: null,
      coverLetterId: null,
    });
    expect(opp.deadlines).toHaveLength(1);
    expect(opp.match.opportunityId).toBe(opp.id);
    expect(procedures["acquisition.get"].output.safeParse(opp).success).toBe(true);
  });

  it("assigns positions per column", () => {
    const pos = assignPositions(
      [
        { id: "a", status: "interesting", createdAt: "2026-01-01" },
        { id: "b", status: "interesting", createdAt: "2026-01-02" },
        { id: "c", status: "won", createdAt: "2026-01-03" },
      ],
      { b: 0, a: 5 },
    );
    expect([pos.get("b"), pos.get("a"), pos.get("c")]).toEqual([0, 1, 0]);
  });
});
