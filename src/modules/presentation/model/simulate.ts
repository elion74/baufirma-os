import type { CategoryId } from "@/shared/categories";
import type { BeamerStats, ParticipantStatus, PresentationEvent, TeamParticipant } from "@/shared/contracts/presentation";

/**
 * Simulierte Teilnehmer für den Demo-Modus (clientseitig, auf dem Beamer stets gekennzeichnet) und für
 * Entwicklungs-Fixtures. Deterministisch: gleicher Startzeitpunkt + gleiche Zeit ⇒ gleicher Stand.
 * Alle Firmen, Orte und Ausschreibungen sind erfunden bzw. grobe Regionsmittelpunkte.
 */

export type Scenario = {
  /** Anzahl Teilnehmer insgesamt */
  count: number;
  /** über diesen Zeitraum treten sie bei (ms) */
  rampMs: number;
  /** Verzögerung bis zum ersten Beitritt (ms) */
  delayMs?: number;
  /** alle gleichzeitig (Andrang) */
  burst?: boolean;
  seed?: number;
  /** Anteil mit Fehler (0..1) */
  errorRate?: number;
  /** Anteil ohne bekannten Standort (0..1) */
  noPointRate?: number;
};

const CITIES: Array<[string, number, number, number]> = [
  // Name, lat, lng, Gewicht
  ["Berlin", 52.5, 13.4, 5],
  ["Hamburg", 53.6, 10.0, 4],
  ["München", 48.1, 11.6, 5],
  ["Köln", 50.9, 7.0, 4],
  ["Frankfurt am Main", 50.1, 8.7, 4],
  ["Stuttgart", 48.8, 9.2, 4],
  ["Düsseldorf", 51.2, 6.8, 3],
  ["Leipzig", 51.3, 12.4, 3],
  ["Dortmund", 51.5, 7.5, 3],
  ["Essen", 51.5, 7.0, 2],
  ["Bremen", 53.1, 8.8, 2],
  ["Dresden", 51.1, 13.7, 3],
  ["Hannover", 52.4, 9.7, 3],
  ["Nürnberg", 49.5, 11.1, 3],
  ["Duisburg", 51.4, 6.8, 2],
  ["Bochum", 51.5, 7.2, 1],
  ["Bielefeld", 52.0, 8.5, 2],
  ["Bonn", 50.7, 7.1, 2],
  ["Münster", 52.0, 7.6, 2],
  ["Mannheim", 49.5, 8.5, 2],
  ["Karlsruhe", 49.0, 8.4, 2],
  ["Augsburg", 48.4, 10.9, 2],
  ["Wiesbaden", 50.1, 8.2, 1],
  ["Kiel", 54.3, 10.1, 2],
  ["Rostock", 54.1, 12.1, 2],
  ["Magdeburg", 52.1, 11.6, 2],
  ["Erfurt", 51.0, 11.0, 2],
  ["Freiburg", 48.0, 7.8, 2],
  ["Regensburg", 49.0, 12.1, 2],
  ["Würzburg", 49.8, 9.9, 1],
  ["Kassel", 51.3, 9.5, 2],
  ["Saarbrücken", 49.2, 7.0, 1],
  ["Mainz", 50.0, 8.3, 1],
  ["Potsdam", 52.4, 13.1, 1],
  ["Schwerin", 53.6, 11.4, 1],
  ["Osnabrück", 52.3, 8.0, 1],
  ["Ulm", 48.4, 10.0, 1],
  ["Passau", 48.6, 13.4, 1],
  ["Cottbus", 51.8, 14.3, 1],
  ["Oldenburg", 53.1, 8.2, 1],
  ["Trier", 49.8, 6.6, 1],
  ["Göttingen", 51.5, 9.9, 1],
];

const TENDERS: Array<[string, string, number, number, CategoryId, string]> = [
  // id-Suffix, NUTS, lat, lng, Kategorie, Titel
  ["01", "DE300", 52.5, 13.4, "hochbau", "Neubau Grundschule mit Sporthalle"],
  ["02", "DE600", 53.55, 10.0, "brueckenbau", "Instandsetzung Hafenbrücke"],
  ["03", "DE212", 48.14, 11.58, "gleisbau", "Gleiserneuerung Stammstrecke"],
  ["04", "DEA23", 50.94, 6.96, "tiefbau", "Kanalsanierung Innenstadt, Los 2"],
  ["05", "DE712", 50.11, 8.68, "hochbau", "Sanierung Verwaltungsgebäude"],
  ["06", "DE111", 48.78, 9.18, "strassenbau", "Ausbau Ortsdurchfahrt B 27"],
  ["07", "DED51", 51.34, 12.37, "strassenbau", "Deckenerneuerung Radwegenetz"],
  ["08", "DEA52", 51.51, 7.47, "tiefbau", "Regenrückhaltebecken Nord"],
  ["09", "DED21", 51.05, 13.74, "brueckenbau", "Ersatzneubau Elbbrücke (Fußweg)"],
  ["10", "DE929", 52.37, 9.73, "hochbau", "Erweiterung Gesamtschule"],
  ["11", "DE254", 49.45, 11.08, "gleisbau", "Straßenbahn-Wendeschleife"],
  ["12", "DE501", 53.08, 8.8, "tiefbau", "Leitungsbau Fernwärme, Abschnitt 3"],
  ["13", "DEA44", 52.02, 8.53, "strassenbau", "Kreisverkehr Ostring"],
  ["14", "DE126", 49.49, 8.47, "brueckenbau", "Brückenprüfung und Instandsetzung"],
  ["15", "DE122", 49.01, 8.4, "hochbau", "Neubau Kita Südstadt"],
  ["16", "DEF02", 54.32, 10.13, "tiefbau", "Hochwasserschutz Kiellinie"],
  ["17", "DE803", 54.09, 12.14, "gleisbau", "Bahnsteigerneuerung Hbf"],
  ["18", "DEE03", 52.13, 11.62, "strassenbau", "Fahrbahnsanierung L 50"],
  ["19", "DEG01", 50.98, 11.03, "hochbau", "Sanierung Stadthalle"],
  ["20", "DE131", 47.99, 7.84, "gleisbau", "Stadtbahnverlängerung West"],
  ["21", "DE232", 49.01, 12.1, "brueckenbau", "Neubau Geh- und Radwegbrücke"],
  ["22", "DE731", 51.31, 9.48, "tiefbau", "Kanalneubau Gewerbegebiet"],
  ["23", "DEC01", 49.24, 6.99, "strassenbau", "Ausbau Saaruferstraße"],
  ["24", "DEB35", 50.0, 8.27, "hochbau", "Neubau Feuerwache"],
  ["25", "DE423", 52.39, 13.07, "strassenbau", "Erneuerung Lindenallee"],
  ["26", "DE272", 48.37, 10.9, "tiefbau", "Abwasserdruckleitung"],
  ["27", "DE279", 48.4, 9.99, "brueckenbau", "Donaubrücke, Instandsetzung"],
  ["28", "DE404", 51.76, 14.33, "gleisbau", "Gleisanschluss Industriegebiet"],
  ["29", "DE943", 53.14, 8.21, "hochbau", "Neubau Hörsaalgebäude"],
  ["30", "DEB21", 49.75, 6.64, "tiefbau", "Moselufer, Ufermauer"],
  ["31", "DE80N", 53.63, 11.41, "hochbau", "Sanierung Landesbehörde"],
  ["32", "DEA22", 50.73, 7.1, "strassenbau", "Lärmarme Fahrbahn B 9"],
];

const CATS: CategoryId[] = ["hochbau", "strassenbau", "brueckenbau", "gleisbau", "tiefbau"];
const NAMES = ["Bau", "Tiefbau", "Hoch- und Tiefbau", "Straßenbau", "Ingenieurbau", "Gleisbau", "Bauunternehmung"];
const OWNERS = ["Krüger", "Hoffmann", "Schäfer", "Becker", "Wagner", "Lehmann", "Brandt", "Vogel", "Keller", "Franke", "Albrecht", "Peters"];

/** deterministische Pseudozufallszahl 0..1 */
export function rnd(i: number, salt: number) {
  const x = Math.sin(i * 127.1 + salt * 311.7 + 0.5) * 43758.5453;
  return x - Math.floor(x);
}

function weightedCity(r: number) {
  const total = CITIES.reduce((s, c) => s + c[3], 0);
  let acc = r * total;
  for (const c of CITIES) {
    acc -= c[3];
    if (acc <= 0) return c;
  }
  return CITIES[0]!;
}

export const SIM_TENDER_IDS = TENDERS.map(([s]) => `00000000-0000-4000-8000-0000000000${s}`);

export function simTenders(): BeamerStats["tenders"] {
  return TENDERS.map(([s, nuts, lat, lng, category, title]) => ({
    id: `00000000-0000-4000-8000-0000000000${s}`,
    title,
    category,
    nuts,
    point: { lat, lng },
  }));
}

type SimParticipant = {
  index: number;
  anonLabel: string;
  companyName: string | null;
  city: string | null;
  categories: CategoryId[];
  point: { lat: number; lng: number } | null;
  joinAt: number;
  profiledAt: number;
  analyzingAt: number;
  matchingAt: number;
  doneAt: number;
  error: boolean;
  matchCount: number;
  tenderIds: string[];
};

function participantPlan(sc: Scenario): SimParticipant[] {
  const seed = sc.seed ?? 7;
  const delay = sc.delayMs ?? 1200;
  const tenders = simTenders();
  const out: SimParticipant[] = [];
  for (let i = 0; i < sc.count; i++) {
    const r = (s: number) => rnd(i + seed * 1000, s);
    // Beitritt: Rampe mit natürlichen Schwankungen, früh etwas dichter
    const joinAt = sc.burst
      ? delay + r(1) * 1500
      : delay + (sc.count <= 1 ? 0 : sc.rampMs * Math.pow(i / (sc.count - 1), 1.15)) + r(1) * Math.min(1500, sc.rampMs / Math.max(1, sc.count));
    const profiledAt = joinAt + 2500 + r(2) * 4000;
    const analyzingAt = profiledAt + 400 + r(3) * 1500;
    const matchingAt = analyzingAt + 800 + r(4) * 2500;
    const doneAt = matchingAt + 3000 + r(5) * 6000;
    const error = r(6) < (sc.errorRate ?? 0.05);
    const noPoint = r(7) < (sc.noPointRate ?? 0.12);
    const city = weightedCity(r(8));
    const jitterLat = Math.round((r(9) - 0.5) * 4) / 10;
    const jitterLng = Math.round((r(10) - 0.5) * 4) / 10;
    const c1 = CATS[Math.floor(r(11) * CATS.length)]!;
    const c2 = CATS[Math.floor(r(12) * CATS.length)]!;
    const categories = CATS.filter((c) => c === c1 || (r(13) < 0.45 && c === c2));
    const matchCount = r(14) < 0.12 ? 0 : 1 + Math.floor(r(15) * 9);
    // Treffer: bevorzugt passende Kategorie, höchstens 3 (wie team.beamer)
    const pool = tenders.filter((t) => t.category && categories.includes(t.category));
    const pick = (pool.length >= 3 ? pool : tenders).slice();
    const tenderIds: string[] = [];
    for (let k = 0; tenderIds.length < Math.min(3, matchCount) && k < 30; k++) {
      const t = pick[Math.floor(rnd(i + seed * 1000, 20 + k) * pick.length)]!;
      if (!tenderIds.includes(t.id)) tenderIds.push(t.id);
    }
    out.push({
      index: i,
      anonLabel: `Teilnehmer ${i + 1}`,
      companyName: r(16) < 0.7 ? `${OWNERS[Math.floor(r(17) * OWNERS.length)]} ${NAMES[Math.floor(r(18) * NAMES.length)]} GmbH` : null,
      city: noPoint ? null : city[0],
      categories,
      point: noPoint
        ? null
        : { lat: Math.round((city[1] + jitterLat * 0.5) * 10) / 10, lng: Math.round((city[2] + jitterLng * 0.7) * 10) / 10 },
      joinAt,
      profiledAt,
      analyzingAt,
      matchingAt,
      doneAt,
      error,
      matchCount,
      tenderIds,
    });
  }
  return out;
}

function statusAt(p: SimParticipant, t: number): ParticipantStatus | null {
  if (t < p.joinAt) return null;
  if (t < p.profiledAt) return t < p.joinAt + 900 ? "joined" : "profiling";
  if (t < p.analyzingAt) return "analyzing";
  if (t < p.matchingAt) return "analyzing";
  if (t < p.doneAt) return "matching";
  return p.error ? "error" : "done";
}

export type SimSnapshot = {
  beamer: BeamerStats;
  participants: TeamParticipant[];
};

/** Stand der Simulation `elapsedMs` nach dem Start. */
export function simulate(sc: Scenario, startMs: number, elapsedMs: number, opts?: { excluded?: ReadonlySet<string>; event?: PresentationEvent | null }): SimSnapshot {
  const plan = participantPlan(sc);
  const t = elapsedMs;
  const iso = (ms: number) => new Date(startMs + ms).toISOString();
  const tenders = simTenders();
  const excluded = opts?.excluded ?? new Set<string>();

  const beamerParticipants: BeamerStats["participants"] = [];
  const team: TeamParticipant[] = [];
  const edges: BeamerStats["edges"] = [];
  const activity: BeamerStats["activity"] = [];
  let analyzed = 0;
  let matches = 0;

  for (const p of plan) {
    const status = statusAt(p, t);
    if (!status) continue;
    const participantId = `00000000-0000-4000-9000-${String(p.index).padStart(12, "0")}`;
    const isExcluded = excluded.has(participantId);
    const done = status === "done";
    const matchCount = done ? p.matchCount : 0;
    team.push({
      participantId,
      anonLabel: p.anonLabel,
      companyName: p.companyName,
      city: p.city,
      categories: status === "joined" ? [] : p.categories,
      status,
      matchCount,
      error: status === "error" ? "Die KI-Bewertung ist fehlgeschlagen. Bitte später erneut versuchen." : null,
      joinedAt: iso(p.joinAt),
      lastSeenAt: iso(Math.min(t, p.doneAt + 20_000)),
      connected: t - p.doneAt < 45_000,
      excluded: isExcluded,
    });
    if (isExcluded) continue;
    beamerParticipants.push({
      anonLabel: p.anonLabel,
      categories: status === "joined" ? [] : p.categories,
      point: p.point,
      status,
      matchCount,
      joinedAt: iso(p.joinAt),
    });
    if (status === "done" || status === "matching") analyzed++;
    if (done) {
      matches += matchCount;
      p.tenderIds.forEach((tenderId, k) => edges.push({ anonLabel: p.anonLabel, tenderId, strong: k === 0 }));
    }
    activity.push({ id: `j-${p.index}`, at: iso(p.joinAt), kind: "joined", anonLabel: p.anonLabel, count: null });
    if (t >= p.profiledAt) activity.push({ id: `p-${p.index}`, at: iso(p.profiledAt), kind: "profiled", anonLabel: p.anonLabel, count: null });
    if (t >= p.doneAt)
      activity.push(
        p.error
          ? { id: `e-${p.index}`, at: iso(p.doneAt), kind: "error", anonLabel: p.anonLabel, count: null }
          : { id: `m-${p.index}`, at: iso(p.doneAt), kind: "matched", anonLabel: p.anonLabel, count: p.matchCount },
      );
  }
  activity.sort((a, b) => b.at.localeCompare(a.at));

  const ev = opts?.event ?? null;
  return {
    beamer: {
      event: ev ? { id: ev.id, title: ev.title, status: ev.status, joinUrl: ev.joinUrl } : null,
      counts: { joined: beamerParticipants.length, analyzed, matches },
      participants: beamerParticipants,
      edges,
      tenders,
      activity: activity.slice(0, 30),
      generatedAt: iso(t),
    },
    participants: team,
  };
}

/** Szenario des Demo-Modus: 36 Teilnehmer über drei Minuten, die ersten schnell. */
export const DEMO_SCENARIO: Scenario = { count: 36, rampMs: 180_000, delayMs: 1500, seed: 3, errorRate: 0.04, noPointRate: 0.1 };
