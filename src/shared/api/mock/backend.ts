/**
 * In-Browser-Mock-Backend. Implementiert den kompletten Prozedur-Katalog,
 * persistiert Mutationen in localStorage und validiert jede Antwort gegen den Vertrag.
 *
 * Szenarien (?scenario=… bleibt pro Tab in sessionStorage):
 *   limit  → session.* liefert limit_reached
 *   error  → jede Query wirft einen Serverfehler
 *   empty  → keine Ausschreibungen
 *   slow   → 2–3 s Latenz
 *   fresh  → Mock-Zustand zurücksetzen
 */
import {
  procedures,
  type ChecklistItem,
  type CompanyProfile,
  type CoverLetter,
  type Match,
  type MatchFilters,
  type Opportunity,
  type ProcedurePath,
  type ProcInput,
  type ProcOutput,
  type PublicStats,
  type Recommendation,
  type Tender,
} from "@/shared/view-models";
import { COMPANY_PRESETS, MOCK_PLACES, TENDERS } from "./fixtures";
import { ApiError } from "../transport";

/* ───────────────────────── Zustand ───────────────────────── */

type State = {
  session: { sessionId: string; expiresAt: string } | null;
  company: (CompanyProfile & { createdAtMs: number }) | null;
  coverLetters: Record<string, CoverLetter>;
  opportunities: Opportunity[];
  /** nur ?scenario=firstrun*: Import/Matching wurden in diesem Mock ausgelöst */
  firstRun?: { imported: boolean; matched: boolean };
};

const KEY = "foresight.mock.v1";
const empty = (): State => ({ session: null, company: null, coverLetters: {}, opportunities: [] });

function scenario(): string | null {
  if (typeof window === "undefined") return null;
  const p = new URLSearchParams(window.location.search).get("scenario");
  if (p) {
    if (p === "fresh") {
      localStorage.removeItem(KEY);
      sessionStorage.removeItem("foresight.scenario");
      return null;
    }
    sessionStorage.setItem("foresight.scenario", p);
    return p;
  }
  return sessionStorage.getItem("foresight.scenario");
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty(), ...JSON.parse(raw) } : empty();
  } catch {
    return empty();
  }
}
function save(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* Quota/Private Mode – Mock läuft dann flüchtig */
  }
}

const now = () => new Date().toISOString();
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ───────────────────────── Matching-Simulation ───────────────────────── */

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const SERVICE_HINTS: Record<string, string[]> = {
  straßenbau: ["straß", "radweg", "asphalt", "ortsdurchfahrt", "erschließung"],
  kanalbau: ["kanal", "abwasser", "entwässerung", "klär"],
  erdarbeiten: ["erd", "baustellenvorbereitung", "deich"],
  brückenbau: ["brücke"],
  hochbau: ["schul", "kinder", "gebäude", "feuerwehr", "rettungswache", "neubau"],
  betonsanierung: ["beton", "instandsetzung", "parkhaus", "sanierung"],
  schulbau: ["schul"],
  rohbau: ["rohbau", "beton", "massivbau"],
  gleisbau: ["gleis", "weiche", "eisenbahn"],
  bahnsteigbau: ["bahnsteig", "bahnhof", "haltepunkt"],
  ingenieurbau: ["brücke", "spundwand", "bohrpfahl", "lärmschutz", "becken"],
  lärmschutz: ["lärmschutz"],
  tiefbau: ["kanal", "straß", "erd", "leitung"],
  dachdecker: ["dach"],
  holzbau: ["holz"],
};

function servicesScore(services: string[], t: Tender): number {
  const hay = `${t.title} ${t.description ?? ""} ${t.cpvCodes.map((c) => c.label).join(" ")}`.toLowerCase();
  let hits = 0;
  for (const s of services) {
    const key = s.toLowerCase();
    const hints = SERVICE_HINTS[key] ?? [key.slice(0, 5)];
    if (hints.some((h) => hay.includes(h))) hits++;
  }
  return Math.min(100, Math.round((hits / Math.max(1, Math.min(services.length, 2))) * 100));
}

function buildMatch(company: CompanyProfile, t: Tender, opps: Opportunity[]): Match {
  const origin = company.location.point;
  const distanceKm = origin && t.point ? Math.round(haversineKm(origin, t.point)) : null;
  const sv = servicesScore(company.services, t);
  const dist = distanceKm === null ? null : Math.max(0, Math.round(100 - (distanceKm / company.searchRadiusKm) * 70));
  const daysLeft = t.deadline ? (new Date(t.deadline).getTime() - Date.now()) / 86_400_000 : null;
  const dl = daysLeft === null ? null : daysLeft < 0 ? 0 : Math.min(100, Math.round(daysLeft * 4));
  const technical = sv > 0 ? Math.min(100, sv - 10 + ((t.id.charCodeAt(t.id.length - 2) * 7) % 25)) : 15;
  const capacity = 55 + ((t.id.charCodeAt(t.id.length - 1) * 13) % 35);
  const parts = { services: sv, distance: dist, technical, capacity, deadline: dl };
  const score = Math.round(
    0.4 * sv + 0.25 * (dist ?? 40) + 0.2 * technical + 0.1 * capacity + 0.05 * (dl ?? 50),
  );
  const recommendation: Recommendation = score >= 72 ? "pursue" : score >= 52 ? "review" : "skip";
  const matched = company.services.filter((s) => servicesScore([s], t) > 0);
  const risks: string[] = [];
  if (daysLeft !== null && daysLeft >= 0 && daysLeft < 8) risks.push("Sehr kurze Angebotsfrist – Kalkulation unter Zeitdruck.");
  if (daysLeft !== null && daysLeft < 0) risks.push("Angebotsfrist ist bereits abgelaufen.");
  if (t.deadline === null) risks.push("Frist in der Bekanntmachung nicht angegeben – vor Bearbeitung prüfen.");
  if (distanceKm !== null && distanceKm > company.searchRadiusKm) risks.push("Leistungsort außerhalb des Suchradius.");
  if (t.point === null) risks.push("Leistungsort unbekannt – Entfernung nicht bewertbar.");
  if (/laufendem|bestand/i.test(t.description ?? "")) risks.push("Ausführung im Bestand bzw. bei laufendem Betrieb.");
  if (t.description === null) risks.push("Kaum Leistungsbeschreibung in der Bekanntmachung vorhanden.");

  const reasoning =
    matched.length > 0
      ? `Die ausgeschriebenen Leistungen decken sich mit ${matched.join(", ")}. ` +
        (distanceKm !== null
          ? `Der Leistungsort liegt ${distanceKm} km vom Firmensitz entfernt${distanceKm <= company.searchRadiusKm ? " und damit im Suchradius" : ""}. `
          : "Der Leistungsort ist unbekannt. ") +
        (t.cpvCodes[0] ? `Haupt-CPV ${t.cpvCodes[0].code} passt zum Leistungsprofil.` : "")
      : `Nur geringe Überschneidung mit dem Leistungsprofil (${company.services.slice(0, 2).join(", ")}). ` +
        (distanceKm !== null ? `Entfernung ${distanceKm} km.` : "Leistungsort unbekannt.");

  return {
    id: `m-${t.id}`,
    tenderId: t.id,
    tender: t,
    score,
    scoreBreakdown: parts,
    reasoning,
    risks,
    recommendation,
    distanceKm,
    status: "scored",
    matchingServices: matched,
    opportunityId: opps.find((o) => o.matchId === `m-${t.id}`)?.id ?? null,
  };
}

/** ?scenario=firstrun → keine Matches bis runMatching; ?scenario=firstrun-fail → runMatching scheitert */
const isFirstRun = () => scenario()?.startsWith("firstrun") ?? false;
const firstRunPending = (s: State) => isFirstRun() && !s.firstRun?.matched;

function allMatches(s: State): Match[] {
  if (!s.company || s.company.profileStatus !== "done") return [];
  if (scenario() === "empty") return [];
  if (firstRunPending(s)) return [];
  const matches = TENDERS.map((t) => buildMatch(s.company!, t, s.opportunities));
  // Erstlauf-Szenario ahmt den Live-Betrieb nach: keine Aufschlüsselung, Freitext-Empfehlung.
  if (isFirstRun()) {
    return matches.map((m) => ({
      ...m,
      scoreBreakdown: null,
      recommendationText:
        m.recommendation === "pursue"
          ? "Angebot vorbereiten: Leistungsprofil und Region passen gut, Kapazität vorab prüfen."
          : m.recommendation === "review"
            ? "Unterlagen sichten und Eignung im Team abstimmen, bevor Aufwand in die Kalkulation fließt."
            : "Nicht weiter verfolgen – zu geringe Überschneidung mit dem Leistungsprofil.",
    }));
  }
  return matches;
}

function applyFilters(items: Match[], f: MatchFilters): Match[] {
  let r = items.filter((m) => {
    if (f.minScore !== undefined && (m.score ?? -1) < f.minScore) return false;
    if (f.maxDistanceKm !== undefined && m.distanceKm !== null && m.distanceKm > f.maxDistanceKm) return false;
    if (f.recommendation?.length && (!m.recommendation || !f.recommendation.includes(m.recommendation))) return false;
    if (f.deadlineFrom && m.tender.deadline && m.tender.deadline < f.deadlineFrom) return false;
    if (f.cpv?.length && !m.tender.cpvCodes.some((c) => f.cpv!.some((p) => c.code.startsWith(p)))) return false;
    if (f.query) {
      const q = f.query.toLowerCase();
      const hay = `${m.tender.title} ${m.tender.buyer ?? ""} ${m.tender.locationLabel ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const sort = f.sort ?? "score";
  r = [...r].sort((a, b) => {
    if (sort === "score") return (b.score ?? -1) - (a.score ?? -1);
    if (sort === "distance") return (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9);
    return (a.tender.deadline ?? "9999").localeCompare(b.tender.deadline ?? "9999");
  });
  return r;
}

/* ───────────────────────── Präsentation (simuliertes Publikum) ───────────────────────── */

const BUNDESLAENDER = ["Bayern", "Baden-Württemberg", "Hessen", "Sachsen", "NRW", "Thüringen", "Niedersachsen"];
const CLASSES = ["Tiefbau", "Hochbau", "Straßenbau", "Gleisbau", "Ingenieurbau", "Sanierung"];
const t0 = Date.now();

function presentationStats(s: State): PublicStats {
  // Alle 6 s „scannt“ jemand – bis 24 Teilnehmer.
  const n = Math.min(24, 3 + Math.floor((Date.now() - t0) / 6000));
  const nodes = Array.from({ length: n }, (_, i) => ({
    anonId: `c${i}`,
    bundesland: BUNDESLAENDER[(i * 5 + (i % 3)) % BUNDESLAENDER.length] ?? null,
    serviceClass: CLASSES[(i * 7) % CLASSES.length] ?? null,
    createdAt: new Date(t0 + i * 6000).toISOString(),
  }));
  if (s.company) {
    nodes.push({ anonId: "me", bundesland: "Bayern", serviceClass: "Tiefbau", createdAt: s.company.updatedAt });
  }
  const tenderNodes = TENDERS.map((t) => ({
    id: t.id,
    title: t.title,
    region: t.locationLabel?.split(",")[0] ?? null,
    point: t.point,
  }));
  const edges = nodes.flatMap((c, i) => {
    const k = 2 + (i % 3);
    return Array.from({ length: k }, (_, j) => ({
      companyAnonId: c.anonId,
      tenderId: TENDERS[(i * 3 + j * 5) % TENDERS.length]!.id,
      strong: j === 0,
    }));
  });
  return {
    activeSessions: Math.min(100, n + (s.session ? 1 : 0)),
    maxActiveSessions: 100,
    companies: nodes.length,
    tenders: TENDERS.length,
    scoredMatches: edges.length,
    opportunities: Math.floor(n / 2) + s.opportunities.length,
    companyNodes: nodes,
    tenderNodes,
    edges,
    generatedAt: now(),
  };
}

/* ───────────────────────── Handler ───────────────────────── */

type Handlers = { [P in ProcedurePath]: (input: ProcInput<P>, s: State) => ProcOutput<P> | Promise<ProcOutput<P>> };

function requireSession(s: State) {
  if (!s.session) throw new ApiError("Keine aktive Session", "UNAUTHORIZED");
}
function requireOpp(s: State, id: string) {
  const o = s.opportunities.find((x) => x.id === id);
  if (!o) throw new ApiError("Chance nicht gefunden", "NOT_FOUND");
  return o;
}

function progressCompany(s: State) {
  const c = s.company;
  if (!c) return;
  const age = Date.now() - c.createdAtMs;
  if (c.profileStatus === "pending" && age > 900) c.profileStatus = "running";
  if (c.profileStatus === "running" && age > 5200) {
    c.profileStatus = "done";
    const preset = COMPANY_PRESETS.find((p) => p.name === c.name);
    c.specializations = preset
      ? preset.key === "tiefbau"
        ? ["Innerörtlicher Kanalbau in offener Bauweise", "Ersatzneubau kleiner Brücken", "Verkehrsführung unter laufendem Betrieb"]
        : preset.key === "hochbau"
          ? ["Schulsanierung im laufenden Betrieb", "Stahlbeton-Ergänzungsbauten", "Betoninstandsetzung nach RL-SIB"]
          : ["Weichenbau", "Barrierefreie Bahnsteige", "Lärmschutzwände an Verkehrswegen"]
      : c.services.slice(0, 3).map((x) => `${x} für öffentliche Auftraggeber`);
    c.locations = [c.location];
    c.updatedAt = now();
  }
}

const handlers: Handlers = {
  "session.get": (_i, s) => {
    if (scenario() === "limit" && !s.session) return { status: "limit_reached", maxActiveSessions: 100 };
    if (!s.session) return { status: "none" };
    return {
      status: "active",
      expiresAt: s.session.expiresAt,
      hasCompany: !!s.company,
      companyId: s.company?.companyId ?? null,
    };
  },
  "session.create": (_i, s) => {
    if (scenario() === "limit") return { status: "limit_reached", maxActiveSessions: 100 };
    s.session ??= { sessionId: uid("s"), expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString() };
    return {
      status: "active",
      expiresAt: s.session.expiresAt,
      hasCompany: !!s.company,
      companyId: s.company?.companyId ?? null,
    };
  },

  "company.create": (input, s) => {
    requireSession(s);
    const key = input.location.toLowerCase().split(/[\s,]/)[0] ?? "";
    const preset = COMPANY_PRESETS.find((p) => p.name === input.name);
    const point = preset?.point ?? MOCK_PLACES[key] ?? null;
    s.company = {
      companyId: uid("co"),
      name: input.name,
      website: input.website,
      location: { label: input.location, point: point ? { ...point } : null },
      locations: [],
      services: input.services,
      specializations: [],
      searchRadiusKm: input.searchRadiusKm,
      profileStatus: "pending",
      profileError: null,
      confirmed: false,
      updatedAt: now(),
      createdAtMs: Date.now(),
    };
    s.opportunities = [];
    s.coverLetters = {};
    return { companyId: s.company.companyId };
  },
  "company.get": (_i, s) => {
    progressCompany(s);
    if (!s.company) return null;
    const { createdAtMs, ...c } = s.company;
    void createdAtMs;
    return c;
  },
  "company.update": (input, s) => {
    if (!s.company) throw new ApiError("Kein Unternehmen", "NOT_FOUND");
    const c = s.company;
    if (input.name) c.name = input.name;
    if (input.website !== undefined) c.website = input.website;
    if (input.location) c.location = { label: input.location, point: MOCK_PLACES[input.location.toLowerCase().split(/[\s,]/)[0] ?? ""] ?? null };
    if (input.services) c.services = input.services;
    if (input.specializations) c.specializations = input.specializations;
    if (input.searchRadiusKm) c.searchRadiusKm = input.searchRadiusKm;
    if (input.confirmed !== undefined) c.confirmed = input.confirmed;
    c.updatedAt = now();
    const { createdAtMs, ...out } = c;
    void createdAtMs;
    return out;
  },

  "opportunities.listMatches": (input, s) => {
    progressCompany(s);
    const all = allMatches(s);
    const items = applyFilters(all, input ?? {});
    if (firstRunPending(s)) {
      return {
        items: [],
        total: 0,
        lastImport: s.firstRun?.imported
          ? { id: "imp-fr", status: "succeeded", startedAt: now(), finishedAt: now(), fetched: 214, inserted: TENDERS.length, duplicates: 9, error: null }
          : null,
        matching: { status: "idle", candidates: null, scored: null, updatedAt: null },
      };
    }
    return {
      items,
      total: all.length,
      lastImport: {
        id: "imp-1",
        status: "succeeded",
        startedAt: new Date(Date.now() - 3600_000).toISOString(),
        finishedAt: new Date(Date.now() - 3540_000).toISOString(),
        fetched: 214,
        inserted: TENDERS.length,
        duplicates: 9,
        error: null,
      },
      matching: {
        status: s.company?.profileStatus === "done" ? "done" : "idle",
        candidates: all.length,
        scored: all.length,
        updatedAt: s.company?.updatedAt ?? null,
      },
    };
  },
  "opportunities.getMatch": ({ id }, s) => {
    const m = allMatches(s).find((x) => x.id === id);
    if (!m) throw new ApiError("Ausschreibung nicht gefunden", "NOT_FOUND");
    return m;
  },
  "opportunities.runMatching": async (_i, s) => {
    if (isFirstRun()) {
      await sleep(4000);
      if (scenario() === "firstrun-fail") {
        throw new ApiError("Gemini-Schlüssel fehlt – KI-Bewertung nicht möglich.", "PRECONDITION_FAILED");
      }
      s.firstRun = { imported: true, ...s.firstRun, matched: true };
    }
    return { status: "done", candidates: allMatches(s).length, scored: allMatches(s).length, updatedAt: now() };
  },
  "imports.trigger": async (_i, s) => {
    if (isFirstRun()) {
      await sleep(1500);
      s.firstRun = { matched: false, ...s.firstRun, imported: true };
      return { id: uid("imp"), status: "succeeded", startedAt: now(), finishedAt: now(), fetched: 214, inserted: TENDERS.length, duplicates: 9, error: null };
    }
    return {
      id: uid("imp"),
      status: "running",
      startedAt: now(),
      finishedAt: null,
      fetched: 0,
      inserted: 0,
      duplicates: 0,
      error: null,
    };
  },

  "imports.latest": () => ({
    id: "imp-1",
    status: "succeeded",
    startedAt: new Date(Date.now() - 3600_000).toISOString(),
    finishedAt: new Date(Date.now() - 3540_000).toISOString(),
    fetched: 214,
    inserted: TENDERS.length,
    duplicates: 9,
    error: null,
  }),

  "coverLetter.get": ({ matchId }, s) => s.coverLetters[matchId] ?? null,
  "coverLetter.generate": async ({ matchId }, s) => {
    await sleep(1400);
    const m = allMatches(s).find((x) => x.id === matchId);
    if (!m || !s.company) throw new ApiError("Ausschreibung nicht gefunden", "NOT_FOUND");
    const t = m.tender;
    const body = [
      `Betreff: Interessenbekundung – ${t.title}${t.externalId ? ` (${t.externalId})` : ""}`,
      "",
      "Sehr geehrte Damen und Herren,",
      "",
      `mit Interesse haben wir Ihre Bekanntmachung zu „${t.title}“ zur Kenntnis genommen. Die ${s.company.name} ist in den Bereichen ${s.company.services.slice(0, 3).join(", ")} tätig. [Bitte ergänzen: Referenzprojekte, Kapazitäten]`,
      "",
      m.distanceKm !== null
        ? `Unser Standort ${s.company.location.label} liegt rund ${m.distanceKm} km vom Leistungsort entfernt.`
        : `Der genaue Leistungsort ist der Bekanntmachung nicht zu entnehmen.`,
      "",
      "Wir werden die Vergabeunterlagen prüfen und unser Angebot fristgerecht über das vorgeschriebene Vergabeportal einreichen. Für Rückfragen stehen wir Ihnen jederzeit zur Verfügung.",
      "",
      "Mit freundlichen Grüßen",
      s.company.name,
    ].join("\n");
    const cl: CoverLetter = { id: uid("cl"), matchId, body, generatedAt: now(), updatedAt: now(), isEdited: false };
    s.coverLetters[matchId] = cl;
    return cl;
  },
  "coverLetter.save": ({ id, body }, s) => {
    const cl = Object.values(s.coverLetters).find((c) => c.id === id);
    if (!cl) throw new ApiError("Anschreiben nicht gefunden", "NOT_FOUND");
    cl.body = body;
    cl.isEdited = true;
    cl.updatedAt = now();
    return cl;
  },

  "acquisition.list": (_i, s) => {
    const matches = allMatches(s);
    return s.opportunities.map((o) => ({ ...o, match: matches.find((m) => m.id === o.matchId) ?? o.match }));
  },
  "acquisition.get": ({ id }, s) => requireOpp(s, id),
  "acquisition.createFromMatch": ({ matchId }, s) => {
    const existing = s.opportunities.find((o) => o.matchId === matchId);
    if (existing) return existing;
    const m = allMatches(s).find((x) => x.id === matchId);
    if (!m) throw new ApiError("Ausschreibung nicht gefunden", "NOT_FOUND");
    const o: Opportunity = {
      id: uid("op"),
      matchId,
      match: m,
      status: "interesting",
      position: s.opportunities.filter((x) => x.status === "interesting").length,
      notes: [],
      contacts: [],
      deadlines: m.tender.deadline
        ? [{ id: uid("dl"), label: "Angebotsfrist (TED)", dueAt: m.tender.deadline, source: "tender" }]
        : [],
      checklist: null,
      coverLetterId: s.coverLetters[matchId]?.id ?? null,
      createdAt: now(),
      updatedAt: now(),
    };
    s.opportunities.push(o);
    return o;
  },
  "acquisition.move": ({ id, status, position }, s) => {
    const o = requireOpp(s, id);
    o.status = status;
    o.position = position;
    o.updatedAt = now();
    return o;
  },
  "acquisition.addNote": ({ id, body }, s) => {
    const o = requireOpp(s, id);
    const n = { id: uid("n"), body, createdAt: now() };
    o.notes.unshift(n);
    return n;
  },
  "acquisition.addContact": ({ opportunityId, ...c }, s) => {
    const o = requireOpp(s, opportunityId);
    const contact = { id: uid("ct"), ...c };
    o.contacts.push(contact);
    return contact;
  },
  "acquisition.addDeadline": ({ opportunityId, ...d }, s) => {
    const o = requireOpp(s, opportunityId);
    const dl = { id: uid("dl"), ...d, source: "user" as const };
    o.deadlines.push(dl);
    return dl;
  },
  "acquisition.generateChecklist": async ({ id }, s) => {
    await sleep(1100);
    const o = requireOpp(s, id);
    const labels = [
      "Vergabeunterlagen vollständig herunterladen und Vollständigkeit prüfen",
      "Eignungsnachweise zusammenstellen (Präqualifikation, Referenzen, Umsatz)",
      "Ortsbesichtigung terminieren, falls vorgesehen",
      "Leistungsverzeichnis kalkulieren, Nachunternehmeranfragen versenden",
      "Bieterfragen bis zur Fragenfrist einreichen",
      "Formblätter und Erklärungen unterschreiben",
      "Angebot fristgerecht über das Vergabeportal einreichen",
    ];
    const list: ChecklistItem[] = labels.map((label) => ({ id: uid("ck"), label, done: false }));
    o.checklist = list;
    return list;
  },
  "acquisition.toggleChecklistItem": ({ id, itemId, done }, s) => {
    const o = requireOpp(s, id);
    const item = o.checklist?.find((c) => c.id === itemId);
    if (!item) throw new ApiError("Eintrag nicht gefunden", "NOT_FOUND");
    item.done = done;
    return item;
  },

  "presentation.stats": (_i, s) => presentationStats(s),
};

/** Serialisiert alle Mock-Aufrufe → keine verlorenen Schreibvorgänge bei parallelen Requests. */
let chain: Promise<unknown> = Promise.resolve();
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

export async function mockCall<P extends ProcedurePath>(path: P, input: ProcInput<P>): Promise<ProcOutput<P>> {
  const sc = scenario();
  await sleep(sc === "slow" ? 2000 + Math.random() * 1000 : 250 + Math.random() * 450);
  const def = procedures[path];
  if (sc === "error" && def.type === "query" && !path.startsWith("session.")) {
    throw new ApiError("Simulierter Serverfehler (Mock)", "INTERNAL_SERVER_ERROR");
  }
  const parsedIn = def.input.safeParse(input);
  if (!parsedIn.success) throw new ApiError("Ungültige Eingabe", "BAD_REQUEST", parsedIn.error);
  const out = await serialized(async () => {
    const s = load();
    if (s.session && Date.parse(s.session.expiresAt) < Date.now()) {
      s.session = null; // 24-h-Ablauf simulieren
    }
    const handler = handlers[path] as (i: unknown, s: State) => unknown;
    const result = await handler(parsedIn.data, s);
    save(s);
    return result;
  });
  const parsedOut = def.output.safeParse(out);
  if (!parsedOut.success) {
    console.error(`[foresight mock] Fixture verletzt Vertrag bei ${path}`, parsedOut.error.issues);
    throw new ApiError(`Mock-Antwort für ${path} verletzt den Vertrag`, "CONTRACT_MISMATCH");
  }
  return structuredClone(parsedOut.data) as ProcOutput<P>;
}
