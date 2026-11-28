/**
 * Integrationstest gegen eine echte Entwicklungs-Datenbank (nie Produktion!).
 * Läuft nur mit FORESIGHT_DB_TESTS=1 und DATABASE_URL, z. B.:
 *   set -a; . ./.env.local; set +a; FORESIGHT_DB_TESTS=1 npx vitest run src/modules/events
 * Achtung: archiviert die aktuelle Präsentationssession der Dev-DB.
 */
import { afterAll, describe, expect, it } from "vitest";

const enabled = process.env.FORESIGHT_DB_TESTS === "1" && Boolean(process.env.DATABASE_URL);

describe.skipIf(!enabled)("Präsentationssessions (DB)", async () => {
  const { getDatabase, closeDatabase } = await import("@/shared/db/client");
  const { users, companies, companyPipeline } = await import("@/shared/db/schema");
  const { inArray } = await import("drizzle-orm");
  const service = await import("./service");
  const team = await import("@/modules/team/service");

  const createdUsers: string[] = [];
  async function user() {
    const [row] = await getDatabase().insert(users).values({}).returning();
    createdUsers.push(row!.id);
    return row!.id;
  }

  afterAll(async () => {
    if (createdUsers.length) await getDatabase().delete(users).where(inArray(users.id, createdUsers));
    await closeDatabase();
  });

  it("ordnet offen zu, idempotent und mit fortlaufenden Nummern – auch parallel", async () => {
    const event = await service.prepareEvent("TEST Join-Logik");
    const [a, b, c] = [await user(), await user(), await user()];

    const results = await Promise.all([a, b, c, a, b].map((id) => service.joinEvent(id, event.joinToken)));
    expect(results.every((r) => r.joined)).toBe(true);
    const numbers = new Map(results.map((r, i) => [[a, b, c, a, b][i], r.joined ? r.anonNumber : 0]));
    expect([...numbers.values()].sort()).toEqual([1, 2, 3]);

    const again = await service.joinEvent(a, event.joinToken);
    expect(again).toMatchObject({ joined: true, created: false, anonNumber: numbers.get(a) });
    expect((await team.listTeamParticipants()).length).toBe(3);
    expect(await service.resolveEvent(event.joinToken)).toEqual({ accepting: true, title: "TEST Join-Logik" });
  });

  it("geschlossene Session lehnt still ab, prepare macht alte Tokens wirkungslos", async () => {
    const first = await service.prepareEvent("TEST Session 1");
    const late = await user();
    await service.closeEvent();
    expect(await service.joinEvent(late, first.joinToken)).toEqual({ joined: false });
    expect(await service.resolveEvent(first.joinToken)).toEqual({ accepting: false, title: "TEST Session 1" });

    const second = await service.prepareEvent("TEST Session 2");
    expect((await service.findCurrentEvent())?.id).toBe(second.id);
    expect(await service.joinEvent(late, first.joinToken)).toEqual({ joined: false });
    expect(await service.joinEvent(late, "unbekannt-unbekannt-123")).toEqual({ joined: false });
    expect(await service.joinEvent(late, "<script>")).toEqual({ joined: false });
    // neue Session startet leer
    expect(await team.listTeamParticipants()).toEqual([]);
    team.invalidateBeamerCache();
    expect((await team.buildBeamerStats()).counts).toEqual({ joined: 0, analyzed: 0, matches: 0 });
    expect(await service.resolveEvent("unbekannt-unbekannt-123")).toEqual({ accepting: false, title: null });
  });

  it("Beamer zeigt ausgeschlossene Teilnehmer nie und keine privaten Daten", async () => {
    const event = await service.prepareEvent("TEST Beamer");
    const [visible, hidden] = [await user(), await user()];
    for (const [id, name] of [
      [visible, "TEST Sichtbar Bau GmbH"],
      [hidden, "TEST Versteckt Bau GmbH"],
    ] as const) {
      const [company] = await getDatabase()
        .insert(companies)
        .values({ userId: id, name, city: "Dresden", postalCode: "01067", services: ["Tiefbau"], website: "https://test.example" })
        .returning();
      await getDatabase().insert(companyPipeline).values({ companyId: company!.id, profileStatus: "done", matchingStatus: "done", matchCount: 2 });
      await service.joinEvent(id, event.joinToken);
    }
    const participants = await team.listTeamParticipants();
    const hiddenRow = participants.find((p) => p.companyName === "TEST Versteckt Bau GmbH")!;
    await team.setParticipantExcluded(hiddenRow.participantId, true);

    const beamer = await team.buildBeamerStats();
    expect(beamer.counts).toEqual({ joined: 1, analyzed: 1, matches: 2 });
    expect(beamer.participants).toHaveLength(1);
    expect(beamer.participants[0]).toMatchObject({ categories: ["tiefbau"], status: "done", point: { lat: 51.1, lng: 13.7 } });
    const json = JSON.stringify(beamer);
    for (const secret of ["TEST Sichtbar", "TEST Versteckt", "test.example", "Dresden", "01067", visible, hidden, hiddenRow.participantId]) {
      expect(json).not.toContain(secret);
    }
    expect(beamer.activity.every((a) => a.anonLabel !== hiddenRow.anonLabel)).toBe(true);
  });
});
