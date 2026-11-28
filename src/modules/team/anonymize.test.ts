import { describe, expect, it, vi } from "vitest";
import type { Company } from "@/shared/db/schema";

vi.mock("@/shared/db/client", () => ({ getDatabase: () => ({}) }));

const { toBeamerParticipant } = await import("./service");

const company = {
  id: "11111111-1111-4111-8111-111111111111",
  userId: "22222222-2222-4222-8222-222222222222",
  name: "Geheimbau GmbH",
  website: "https://geheimbau.example",
  street: "Geheimweg 1",
  postalCode: "10115",
  city: "Berlin",
  countryCode: "DE",
  latitude: 52.53349,
  longitude: 13.38861,
  services: ["Straßenbau", "Kanalbau"],
  capacity: "40 Mitarbeitende",
  aiProfile: null,
  createdAt: new Date(),
  updatedAt: new Date(),
} satisfies Company;

describe("Beamer-Anonymisierung", () => {
  it("enthält keine Namen, Websites, Adressen oder IDs und rundet auf 0,1°", () => {
    const entry = toBeamerParticipant({ anonNumber: 7, company, pipeline: null, joinedAt: new Date("2026-11-28T10:00:00Z") });
    expect(entry).toEqual({
      anonLabel: "Teilnehmer 7",
      categories: ["strassenbau", "tiefbau"],
      point: { lat: 52.5, lng: 13.4 },
      status: "profiling",
      matchCount: 0,
      joinedAt: "2026-11-28T10:00:00.000Z",
    });
    const json = JSON.stringify(entry);
    for (const secret of ["Geheimbau", "geheimbau.example", "Geheimweg", "10115", "Berlin", company.id, company.userId]) {
      expect(json).not.toContain(secret);
    }
  });

  it("geokodiert offline über die PLZ, ohne Ort keinen Marker", () => {
    const viaPlz = toBeamerParticipant({
      anonNumber: 1,
      company: { ...company, latitude: null, longitude: null, postalCode: "80331", city: "München" },
      pipeline: null,
      joinedAt: new Date(),
    });
    expect(viaPlz.point).toEqual({ lat: 48.1, lng: 11.6 });
    const unknown = toBeamerParticipant({
      anonNumber: 2,
      company: { ...company, latitude: null, longitude: null, postalCode: null, city: "Fantasiestadt" },
      pipeline: null,
      joinedAt: new Date(),
    });
    expect(unknown.point).toBeNull();
  });
});
