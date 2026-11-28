import { describe, expect, it } from "vitest";
import type { BeamerStats } from "@/shared/contracts/presentation";
import { diffParticipants, EventQueue, MAX_QUEUE, MIN_MS, type MapEvent } from "./events";

type P = BeamerStats["participants"][number];
const p = (n: number, status: P["status"] = "joined", matchCount = 0): P => ({
  anonLabel: `Teilnehmer ${n}`,
  categories: [],
  point: { lat: 50, lng: 10 },
  status,
  matchCount,
  joinedAt: new Date(1_000_000 + n * 1000).toISOString(),
});
const e = (n: number, kind: MapEvent["kind"], at = n): MapEvent => ({ id: `${kind}:${n}`, kind, label: `Teilnehmer ${n}`, matchCount: 0, at });

describe("diffParticipants", () => {
  it("erster Stand ist Bestand", () => {
    expect(diffParticipants(null, [p(1), p(2)], 0)).toEqual([]);
  });
  it("erkennt Beitritte und Statuswechsel", () => {
    const ev = diffParticipants([p(1), p(2, "matching")], [p(1), p(2, "done", 4), p(3)], 0);
    expect(ev.map((x) => x.id)).toEqual(["done:Teilnehmer 2", "joined:Teilnehmer 3"]);
    expect(ev[0]!.matchCount).toBe(4);
  });
  it("direkt fertige Neuzugänge erzeugen nur das Ergebnis", () => {
    expect(diffParticipants([], [p(5, "done", 2)], 0).map((x) => x.kind)).toEqual(["done"]);
  });
});

describe("EventQueue", () => {
  it("inszeniert nacheinander und hält Mindestdauer", () => {
    const q = new EventQueue();
    q.push([e(1, "joined"), e(2, "joined")]);
    expect(q.tick(0)).toBe(true);
    expect(q.spot?.label).toBe("Teilnehmer 1");
    expect(q.tick(MIN_MS - 1)).toBe(false);
    q.tick(10_000);
    expect(q.spot?.label).toBe("Teilnehmer 2");
    q.tick(20_000);
    expect(q.spot).toBeNull();
  });
  it("Ergebnisse haben Vorrang vor Beitritten", () => {
    const q = new EventQueue();
    q.push([e(1, "joined", 1), e(2, "done", 2), e(3, "error", 3)]);
    q.tick(0);
    expect(q.spot?.kind).toBe("done");
    q.tick(10_000);
    expect(q.spot?.kind).toBe("joined");
  });
  it("Ergebnis ersetzt wartenden Beitritt desselben Teilnehmers", () => {
    const q = new EventQueue();
    q.push([e(1, "joined"), e(2, "joined")]);
    q.tick(0); // 1 läuft
    q.push([{ ...e(2, "done"), label: "Teilnehmer 2" }]);
    expect(q.size).toBe(1);
  });
  it("begrenzt den Rückstau, Beitritte fallen zuerst weg", () => {
    const q = new EventQueue();
    q.push(Array.from({ length: 20 }, (_, i) => e(i, i % 5 === 0 ? "done" : "joined", i)));
    expect(q.size).toBe(MAX_QUEUE);
    let done = 0;
    for (let t = 0; t < 200_000 && (q.size || q.spot); t += 5000) {
      if (q.tick(t) && q.spot?.kind === "done") done++;
    }
    expect(done).toBe(4);
  });
  it("Auftritte werden bei Andrang kürzer, nie unter MIN_MS", () => {
    const q = new EventQueue();
    expect(q.durationFor("done", 0)).toBeGreaterThan(q.durationFor("done", 5));
    expect(q.durationFor("joined", 50)).toBe(Math.max(MIN_MS, q.durationFor("joined", 50)));
  });
  it("ignoriert doppelte Ereignisse", () => {
    const q = new EventQueue();
    q.push([e(1, "joined")]);
    q.push([e(1, "joined")]);
    expect(q.size).toBe(1);
  });
});
