import { describe, expect, it } from "vitest";
import { beamerStatsSchema, teamParticipantSchema } from "@/shared/contracts/presentation";
import { DEMO_SCENARIO, simulate } from "./simulate";

describe("simulate", () => {
  it("liefert vertragsgültige, deterministische Daten", () => {
    const a = simulate({ count: 30, rampMs: 30_000 }, 0, 60_000);
    const b = simulate({ count: 30, rampMs: 30_000 }, 0, 60_000);
    expect(a).toEqual(b);
    expect(beamerStatsSchema.safeParse(a.beamer).success).toBe(true);
    for (const p of a.participants) expect(teamParticipantSchema.safeParse(p).success).toBe(true);
  });
  it("Teilnehmer treten über die Zeit bei und werden fertig", () => {
    const sc = { count: 10, rampMs: 20_000 };
    expect(simulate(sc, 0, 0).beamer.counts.joined).toBe(0);
    const mid = simulate(sc, 0, 12_000).beamer.counts.joined;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(10);
    const end = simulate(sc, 0, 120_000).beamer;
    expect(end.counts.joined).toBe(10);
    expect(end.participants.every((p) => p.status === "done" || p.status === "error")).toBe(true);
    expect(end.activity.length).toBeLessThanOrEqual(30);
  });
  it("Beamer-Daten enthalten keine Firmennamen und höchstens 3 Kanten je Teilnehmer", () => {
    const s = simulate(DEMO_SCENARIO, 0, 10 * 60_000);
    expect(JSON.stringify(s.beamer)).not.toMatch(/GmbH/);
    const per = new Map<string, number>();
    for (const e of s.beamer.edges) per.set(e.anonLabel, (per.get(e.anonLabel) ?? 0) + 1);
    expect(Math.max(...per.values())).toBeLessThanOrEqual(3);
  });
  it("ausgeblendete Teilnehmer fehlen auf dem Beamer, bleiben aber in der Liste", () => {
    const full = simulate({ count: 5, rampMs: 0 }, 0, 60_000);
    const id = full.participants[0]!.participantId;
    const s = simulate({ count: 5, rampMs: 0 }, 0, 60_000, { excluded: new Set([id]) });
    expect(s.participants).toHaveLength(5);
    expect(s.beamer.participants).toHaveLength(4);
  });
});
