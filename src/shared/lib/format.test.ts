import { describe, expect, it } from "vitest";
import { daysUntil, deadlineTier, formatDeadline, formatDistance, scoreTier } from "./format";

const NOW = Date.parse("2026-11-28T12:00:00.000Z");
const inDays = (d: number) => new Date(NOW + d * 86_400_000).toISOString();

describe("format", () => {
  it("behandelt null als unbekannt", () => {
    expect(daysUntil(null, NOW)).toBeNull();
    expect(deadlineTier(null, NOW)).toBe("unknown");
    expect(formatDeadline(null, NOW)).toBe("Frist unbekannt");
    expect(formatDistance(null)).toBe("Entfernung unbekannt");
    expect(scoreTier(null)).toBe("none");
  });

  it("klassifiziert Fristen", () => {
    expect(deadlineTier(inDays(-1), NOW)).toBe("expired");
    expect(deadlineTier(inDays(3), NOW)).toBe("urgent");
    expect(deadlineTier(inDays(7), NOW)).toBe("urgent");
    expect(deadlineTier(inDays(14), NOW)).toBe("soon");
    expect(deadlineTier(inDays(30), NOW)).toBe("ok");
    expect(formatDeadline(inDays(1), NOW)).toBe("noch 1 Tag");
  });

  it("klassifiziert Scores", () => {
    expect(scoreTier(80)).toBe("top");
    expect(scoreTier(79)).toBe("good");
    expect(scoreTier(40)).toBe("fair");
    expect(scoreTier(12)).toBe("low");
  });
});
