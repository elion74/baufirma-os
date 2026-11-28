"use client";

/** Lab: legt Demo-Chancen für Screenshots/Tests an (nur Mock-Backend sinnvoll). */
import Link from "next/link";
import { useState } from "react";
import { useApiMutation } from "@/shared/api/hooks";
import { toContract, type BoardStatus } from "@/modules/acquisition/client/status";

const PLAN: { matchId: string; status: BoardStatus; note?: string }[] = [
  { matchId: "m-t-001", status: "interesting" },
  { matchId: "m-t-002", status: "interesting", note: "Ortstermin am Montag anfragen." },
  { matchId: "m-t-003", status: "reviewing", note: "Eignung prüfen: Referenzen Brückenbau." },
  { matchId: "m-t-004", status: "contacted" },
  { matchId: "m-t-005", status: "offer_created", note: "LV kalkuliert, Nachunternehmer angefragt." },
  { matchId: "m-t-006", status: "won" },
  { matchId: "m-t-007", status: "reviewing" },
];

export default function Page() {
  const create = useApiMutation("acquisition.createFromMatch");
  const move = useApiMutation("acquisition.move");
  const outcome = useApiMutation("acquisition.setOutcome");
  const note = useApiMutation("acquisition.addNote");
  const [log, setLog] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  const run = async () => {
    setLog([]);
    let i = 0;
    for (const p of PLAN) {
      try {
        const o = await create.mutateAsync({ matchId: p.matchId });
        const c = toContract(p.status);
        await move.mutateAsync({ id: o.id, status: c.status, position: i++ });
        if (c.outcome) await outcome.mutateAsync({ id: o.id, outcome: c.outcome });
        if (p.note) await note.mutateAsync({ id: o.id, body: p.note });
        setLog((l) => [...l, `${p.matchId} → ${p.status}`]);
      } catch (e) {
        setLog((l) => [...l, `${p.matchId}: ${(e as Error).message}`]);
      }
    }
    setDone(true);
  };

  return (
    <main className="mx-auto max-w-lg p-8">
      <p className="label-mono text-steel">Lab · Kanban-Seed</p>
      <h1 className="font-display mt-1 text-3xl font-semibold">Demo-Pipeline anlegen</h1>
      <button type="button" onClick={run} data-testid="seed" className="bg-ink text-paper mt-4 h-9 rounded-[2px] px-4 text-sm">
        {PLAN.length} Chancen anlegen
      </button>
      <ul className="mt-4 font-mono text-xs" data-testid="log">
        {log.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      {done && (
        <Link href="/acquisition" data-testid="done" className="mt-4 inline-block underline underline-offset-4">
          Zur Akquise →
        </Link>
      )}
    </main>
  );
}
