"use client";

/**
 * Lab: Live-Check des Backend-Adapters. Führt alle wichtigen View-Model-Prozeduren
 * über callProcedure (inkl. Schema-Validierung) gegen das echte Backend aus und
 * zeigt die Ergebnisse als JSON. Nützlich als Demo-Vorabcheck. Legt eine Session an!
 */
import { useState } from "react";
import { ApiError, callProcedure, dataMode } from "@/shared/api/transport";
import { backend } from "@/shared/api/live/client";

type Step = { step: string; ok: boolean; ms: number; result?: unknown; error?: { code: string; message: string } };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function LiveCheckPage() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);

  async function run(withImport: boolean) {
    setRunning(true);
    setDone(false);
    setSteps([]);
    const log: Step[] = [];
    const push = (s: Step) => {
      log.push(s);
      setSteps([...log]);
    };
    async function step<T>(name: string, fn: () => Promise<T>, summarize?: (r: T) => unknown): Promise<T | null> {
      const t = performance.now();
      try {
        const r = await fn();
        push({ step: name, ok: true, ms: Math.round(performance.now() - t), result: summarize ? summarize(r) : r });
        return r;
      } catch (e) {
        const err = e instanceof ApiError ? e : new ApiError(String(e), "UNKNOWN");
        push({ step: name, ok: false, ms: Math.round(performance.now() - t), error: { code: err.code, message: err.message } });
        return null;
      }
    }

    await step("session.get", () => callProcedure("session.get", undefined));
    await step("session.create", () => callProcedure("session.create", undefined));
    await step("company.create", () =>
      callProcedure("company.create", {
        name: "Lab Tiefbau GmbH",
        website: null,
        location: "80331 München",
        services: ["Kanalbau", "Straßenbau"],
        searchRadiusKm: 120,
        point: { lat: 48.137, lng: 11.575 },
      }),
    );
    await step("company.get (direkt)", () => callProcedure("company.get", undefined));
    let profile = null;
    for (let i = 0; i < 20; i++) {
      profile = await callProcedure("company.get", undefined).catch(() => null);
      if (profile && profile.profileStatus !== "running" && profile.profileStatus !== "pending") break;
      await sleep(1000);
    }
    push({ step: "company.get (nach Profil-Job)", ok: !!profile, ms: 0, result: profile });
    await step("company.update", () => callProcedure("company.update", { searchRadiusKm: 150, confirmed: true }));
    await step("session.get (aktiv)", () => callProcedure("session.get", undefined));

    if (withImport) await step("imports.trigger (TED)", () => callProcedure("imports.trigger", undefined));
    await step("imports.latest", () => callProcedure("imports.latest", undefined));
    await step("opportunities.runMatching", () => callProcedure("opportunities.runMatching", undefined));
    const list = await step(
      "opportunities.listMatches",
      () => callProcedure("opportunities.listMatches", { sort: "score" }),
      (r) => ({ ...r, items: r.items.slice(0, 3) }),
    );

    // Ohne KI-Matches: Opportunity aus einer Ausschreibung (synthetische Match-ID "tender:<id>").
    let matchId = list?.items[0]?.id ?? null;
    if (!matchId) {
      const tenders = await backend().tender.list.query({ limit: 5, onlyOpen: false }).catch(() => []);
      push({ step: "tender.list (Rohdaten, nur Lab)", ok: true, ms: 0, result: tenders.map((t) => ({ id: t.id, title: t.title })) });
      if (tenders[0]) matchId = `tender:${tenders[0].id}`;
    }
    if (matchId) {
      const id = matchId;
      await step("opportunities.getMatch", () => callProcedure("opportunities.getMatch", { id }));
      const opp = await step("acquisition.createFromMatch", () => callProcedure("acquisition.createFromMatch", { matchId: id }));
      if (opp) {
        await step("acquisition.move → reviewing", () =>
          callProcedure("acquisition.move", { id: opp.id, status: "reviewing", position: 0 }),
        );
        await step("acquisition.addNote", () =>
          callProcedure("acquisition.addNote", { id: opp.id, body: `Lab-Notiz ${new Date().toLocaleTimeString()}` }),
        );
        await step("acquisition.addContact", () =>
          callProcedure("acquisition.addContact", {
            opportunityId: opp.id,
            name: "Erika Mustermann",
            role: null,
            organisation: "Stadt Musterstadt, Tiefbauamt",
            email: "erika@example.org",
            phone: null,
          }),
        );
        await step("acquisition.addDeadline (erwartet NOT_SUPPORTED)", () =>
          callProcedure("acquisition.addDeadline", {
            opportunityId: opp.id,
            label: "Ortstermin",
            dueAt: new Date(Date.now() + 86400_000).toISOString(),
          }),
        );
        await step("acquisition.generateChecklist", () => callProcedure("acquisition.generateChecklist", { id: opp.id }));
        await step("coverLetter.generate", () => callProcedure("coverLetter.generate", { matchId: id }));
        await step("coverLetter.get", () => callProcedure("coverLetter.get", { matchId: id }));
        await step("acquisition.get", () => callProcedure("acquisition.get", { id: opp.id }));
      }
    }
    await step("acquisition.list", () => callProcedure("acquisition.list", undefined), (r) => ({ count: r.length, statuses: r.map((o) => o.status) }));
    await step("presentation.stats", () => callProcedure("presentation.stats", undefined), (r) => ({ activeSessions: r.activeSessions }));

    setRunning(false);
    setDone(true);
  }

  return (
    <main className="min-h-dvh bg-white p-6 font-mono text-sm text-black">
      <h1 className="mb-2 text-xl font-semibold">Live-Check (Adapter → echtes Backend)</h1>
      <p className="mb-4">
        Datenmodus: <b data-testid="mode">{dataMode()}</b>. Legt eine Session und ein Testunternehmen an.
      </p>
      <div className="mb-4 flex gap-2">
        <button className="border px-3 py-1" disabled={running} onClick={() => run(false)} data-testid="run">
          Live-Check starten
        </button>
        <button className="border px-3 py-1" disabled={running} onClick={() => run(true)} data-testid="run-import">
          … mit TED-Import
        </button>
      </div>
      <ul className="space-y-2">
        {steps.map((s, i) => (
          <li key={i} className={s.ok ? "text-green-800" : "text-red-700"}>
            {s.ok ? "✔" : "✘"} {s.step} ({s.ms} ms){s.error ? ` — ${s.error.code}: ${s.error.message}` : ""}
          </li>
        ))}
      </ul>
      <pre id="results" data-done={done ? "true" : "false"} className="mt-6 overflow-auto bg-neutral-100 p-3 text-xs whitespace-pre-wrap">
        {JSON.stringify(steps, null, 2)}
      </pre>
    </main>
  );
}
