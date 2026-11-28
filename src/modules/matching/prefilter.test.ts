import { describe, expect, it } from "vitest";
import type { Company, Tender } from "@/shared/db/schema";
import { prefilterScore, rankTenderCandidates } from "./prefilter";

const now = new Date("2026-11-28T10:00:00Z");
const company = {
  services: ["Straßenbau", "Tiefbau"],
  capacity: "Öffentliche Infrastruktur",
} as Company;

function tender(id: string, title: string, description: string): Tender {
  return {
    id,
    title,
    description,
    cpvCodes: ["45233120"],
    createdAt: now,
    updatedAt: now,
  } as Tender;
}

describe("prefilterScore", () => {
  it("ranks matching construction services ahead of unrelated work", () => {
    const road = tender("road", "Straßenbau und Tiefbau", "Öffentliche Infrastruktur");
    const roof = tender("roof", "Dachdeckerarbeiten", "Sanierung eines Daches");

    expect(prefilterScore(company, road)).toBeGreaterThan(prefilterScore(company, roof));
    expect(rankTenderCandidates(company, [roof, road], 1)[0]?.id).toBe("road");
  });
});
