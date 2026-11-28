import { describe, expect, it } from "vitest";
import { buildGermanConstructionQuery } from "./client";
import { normalizeTedNotice } from "./normalize";

describe("buildGermanConstructionQuery", () => {
  it("filters recent German construction notices with future deadlines", () => {
    const query = buildGermanConstructionQuery(new Date("2026-11-28T10:00:00Z"));
    expect(query).toContain("place-of-performance = DEU");
    expect(query).toContain("classification-cpv = 45*");
    expect(query).toContain("publication-date = (>=20251128)");
    expect(query).toContain("deadline-receipt-tender-date-lot = (>=20261128)");
  });
});

describe("normalizeTedNotice", () => {
  it("prefers German text and keeps unknown coordinates absent", () => {
    const tender = normalizeTedNotice({
      "publication-number": "123456-2026",
      "title-proc": { deu: "Straßensanierung", eng: "Road repair" },
      "description-proc": { deu: "Sanierung einer Bundesstraße" },
      "buyer-name": { deu: ["Beispielstadt"] },
      "classification-cpv": ["45233120", "45233120"],
      "place-of-performance": ["DE111"],
      "deadline-receipt-tender-date-lot": ["2027-01-10+01:00"],
      "publication-date": "2026-11-20Z",
    });

    expect(tender).toMatchObject({
      publicationNumber: "123456-2026",
      title: "Straßensanierung",
      buyerName: "Beispielstadt",
      cpvCodes: ["45233120"],
      nutsCodes: ["DE111"],
      countryCode: "DE",
    });
    expect(tender.deadline?.toISOString()).toBe("2027-01-09T23:00:00.000Z");
  });

  it("falls back to the publication number instead of inventing a title", () => {
    const tender = normalizeTedNotice({ "publication-number": "654321-2026" });
    expect(tender.title).toBe("TED 654321-2026");
    expect(tender.description).toBeNull();
    expect(tender.buyerName).toBeNull();
  });
});
