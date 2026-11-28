import type { PublicStats } from "@/shared/view-models/presentation";

/* ── Probe-Modus (?demo=1) ───────────────────────────────────
 * Ausschließlich simulierte Teilnehmer, klar als Demo gekennzeichnet.
 * Ausschreibungen stammen aus dem Mock-Backend; die Unternehmen folgen einem festen
 * Drehbuch, damit sich die Choreografie proben lässt:
 *   +1,5 s  ein Unternehmen
 *   +6 s    ein Unternehmen, Analyse dauert 2,5 s
 *   +10 s   fünf gleichzeitig (Warteschlange, Sammelmeldung „+2 weitere“)
 *   ab 28 s alle 7 s eines, gelegentlich zwei. */

const STATES = [
  "Bayern",
  "Nordrhein-Westfalen",
  "Baden-Württemberg",
  "Niedersachsen",
  "Hessen",
  "Sachsen",
  "Berlin",
  "Thüringen",
  "Rheinland-Pfalz",
  "Brandenburg",
  "Schleswig-Holstein",
  "Sachsen-Anhalt",
  "Hamburg",
  "Mecklenburg-Vorpommern",
  "Saarland",
  "Bremen",
];
const CLASSES = ["Tiefbau", "Hochbau", "Straßenbau", "Gleisbau", "Ingenieurbau", "Sanierung", "Brückenbau"];

const INITIAL = 7;
const MAX = 60;

type Arrival = { t: number; analyseMs: number };

function script(): Arrival[] {
  const a: Arrival[] = [
    { t: 1500, analyseMs: 0 },
    { t: 6000, analyseMs: 2500 },
    ...Array.from({ length: 5 }, (_, i) => ({ t: 10_000 + i * 120, analyseMs: 0 })),
  ];
  for (let k = 0, t = 28_000; a.length + INITIAL < MAX; k++, t += 7000) {
    a.push({ t, analyseMs: k % 3 === 1 ? 2000 : 0 });
    if (k % 4 === 3) a.push({ t: t + 300, analyseMs: 0 });
  }
  return a;
}

/** deterministische Pseudo-Zufallszahl */
const rnd = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export function createDemoDirector() {
  const start = Date.now();
  const arrivals = script();

  return (base: PublicStats): PublicStats => {
    const now = Date.now() - start;
    const tenders = base.tenderNodes.filter((t) => t.point);
    const nodes: PublicStats["companyNodes"] = [];
    const edges: PublicStats["edges"] = [];

    const add = (i: number, at: number, analysed: boolean) => {
      const anonId = `demo-${i}`;
      nodes.push({
        anonId,
        bundesland: STATES[Math.floor(rnd(i, 1) ** 1.6 * STATES.length)] ?? null,
        serviceClass: CLASSES[Math.floor(rnd(i, 2) * CLASSES.length)] ?? null,
        createdAt: new Date(start + at).toISOString(),
      });
      if (!analysed || !tenders.length) return;
      const k = 2 + Math.floor(rnd(i, 3) * 4);
      const used = new Set<string>();
      for (let j = 0; used.size < Math.min(k, tenders.length) && j < 20; j++) {
        const t = tenders[Math.floor(rnd(i, 10 + j) * tenders.length)]!;
        if (used.has(t.id)) continue;
        used.add(t.id);
        edges.push({ companyAnonId: anonId, tenderId: t.id, strong: used.size === 1 });
      }
    };

    for (let i = 0; i < INITIAL; i++) add(i, -60_000 * (INITIAL - i), true);
    arrivals.forEach((a, n) => {
      if (now >= a.t) add(INITIAL + n, a.t, now >= a.t + a.analyseMs);
    });

    return {
      ...base,
      activeSessions: Math.min(base.maxActiveSessions, nodes.length + 2),
      companies: nodes.length,
      tenders: base.tenderNodes.length,
      scoredMatches: edges.length,
      opportunities: Math.floor(nodes.length / 2),
      companyNodes: nodes,
      edges,
      generatedAt: new Date().toISOString(),
    };
  };
}
