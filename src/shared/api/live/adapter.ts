"use client";

/**
 * LIVE-ADAPTER: implementiert jeden Pfad des View-Model-Katalogs
 * (src/shared/view-models/procedures.ts) gegen das echte Backend
 * (REST /api/session + tRPC-Router in src/shared/api/root.ts, Owner: Elion).
 *
 * Grundsätze:
 *  - `null` = unbekannt, nichts wird erfunden.
 *  - Felder ohne Backend-Pendant liegen lokal (localStorage/sessionStorage) und
 *    sind in docs/frontend/BACKEND_HANDOFF.md („REQUESTs“) aufgeführt.
 *  - Die Ausgabe wird in transport.ts gegen das View-Model-Schema validiert.
 */
import { TRPCClientError } from "@trpc/client";
import { sessionStatusSchema, type CompanyContract, type CompanyInput as BackendCompanyInput } from "@/shared/contracts";
import type {
  CompanyProfile,
  GeoPoint,
  Match,
  MatchingState,
  Opportunity,
  ProcInput,
  ProcOutput,
  ProcedurePath,
  ProfileStatus,
  SessionState,
  Tender,
} from "@/shared/view-models";
import { ApiError } from "../transport";
import { backend } from "./client";
import {
  TENDER_MATCH_PREFIX,
  appendNote,
  applyMatchFilters,
  assignPositions,
  fallbackMatch,
  joinMatches,
  latestOfKind,
  parseAiProfile,
  parseChecklist,
  splitCoverLetterBody,
  splitNotes,
  tenderIdFromMatchId,
  toCompanyView,
  toContactView,
  toCoverLetterView,
  toOpportunityView,
  toPoint,
  toTenderView,
  type BackendMatch,
  type BackendOpportunity,
} from "./mapping";
import { keys, readJson, writeJson } from "./storage";

/** Standard-Suchradius, solange das Backend kein Feld dafür hat (REQUEST). */
export const DEFAULT_RADIUS_KM = 80;
/** Anzeigewert für das Teilnehmerlimit, solange der 429-Body keinen Wert liefert (REQUEST). */
const DISPLAY_MAX_SESSIONS = Number(process.env.NEXT_PUBLIC_MAX_ACTIVE_SESSIONS) || 100;
/** Backend-Limit für opportunity.notes */
const NOTES_MAX = 5000;
/** Wie lange ein laut sessionStorage laufender Profil-Job nach einem Reload noch als „läuft“ gilt. */
const PROFILE_JOB_GRACE_MS = 120_000;

/* ───────────────────────── Fehler ───────────────────────── */

export function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  if (e instanceof TRPCClientError) {
    const code = (e.data as { code?: string } | undefined)?.code ?? "UNKNOWN";
    return new ApiError(e.message, code, e);
  }
  return new ApiError("Netzwerkfehler", "NETWORK", e);
}

const notSupported = (what: string) => new ApiError(what, "NOT_SUPPORTED");

/* ───────────────────────── Session (REST) ───────────────────────── */

/** Join-Token der Präsentation aus `/join?event=…` (nur auf der Join-Seite), sonst null. */
function joinEventToken(): string | null {
  if (typeof window === "undefined" || window.location.pathname !== "/join") return null;
  const token = new URLSearchParams(window.location.search).get("event");
  return token && /^[A-Za-z0-9_-]{16,64}$/.test(token) ? token : null;
}

async function sessionRequest(method: "GET" | "POST"): Promise<SessionState> {
  let res: Response;
  try {
    const event = method === "POST" ? joinEventToken() : null;
    res = await fetch("/api/session", {
      method,
      credentials: "include",
      headers: event ? { accept: "application/json", "content-type": "application/json" } : { accept: "application/json" },
      body: event ? JSON.stringify({ event }) : undefined,
    });
  } catch (e) {
    throw new ApiError("Netzwerkfehler", "NETWORK", e);
  }
  if (res.status === 429) {
    const body = (await res.json().catch(() => ({}))) as { maxActiveSessions?: unknown };
    const max = Number(body.maxActiveSessions);
    return {
      status: "limit_reached",
      maxActiveSessions: Number.isInteger(max) && max > 0 ? max : DISPLAY_MAX_SESSIONS,
    };
  }
  if (!res.ok) {
    throw new ApiError(`Session-Anfrage fehlgeschlagen (${res.status})`, res.status >= 500 ? "INTERNAL_SERVER_ERROR" : "BAD_REQUEST");
  }
  const parsed = sessionStatusSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new ApiError("Unerwartete Session-Antwort", "CONTRACT_MISMATCH", parsed.error);
  if (!parsed.data.authenticated) return { status: "none" };
  const company = await backend().company.get.query();
  return {
    status: "active",
    expiresAt: parsed.data.expiresAt,
    hasCompany: !!company,
    companyId: company?.id ?? null,
  };
}

/* ───────────────────────── KI-Profil (asynchron im Client) ─────────────────────────
 * company.generateAiProfile ist im Backend synchron und langsam. Wir starten es
 * „fire and forget“ und melden solange profileStatus "running".
 */
type ProfileJob = { status: "running" | "done" | "failed"; startedAt: number; error: string | null };
const runningJobs = new Map<string, Promise<void>>();

function startProfileJob(companyId: string): void {
  if (runningJobs.has(companyId)) return;
  const startedAt = Date.now();
  writeJson(keys.profileJob(companyId), { status: "running", startedAt, error: null } satisfies ProfileJob, "session");
  const p = backend()
    .company.generateAiProfile.mutate()
    .then(() => {
      writeJson(keys.profileJob(companyId), { status: "done", startedAt, error: null } satisfies ProfileJob, "session");
    })
    .catch((e: unknown) => {
      const err = toApiError(e);
      const msg =
        err.code === "PRECONDITION_FAILED"
          ? `KI-Profil nicht verfügbar: ${err.message}`
          : `KI-Profil konnte nicht erzeugt werden: ${err.message}`;
      writeJson(keys.profileJob(companyId), { status: "failed", startedAt, error: msg } satisfies ProfileJob, "session");
    })
    .finally(() => runningJobs.delete(companyId));
  runningJobs.set(companyId, p);
}

function profileState(c: CompanyContract): { profileStatus: ProfileStatus; profileError: string | null } {
  if (runningJobs.has(c.id)) return { profileStatus: "running", profileError: null };
  const job = readJson<ProfileJob | null>(keys.profileJob(c.id), null, "session");
  if (job?.status === "failed") return { profileStatus: "failed", profileError: job.error };
  if (parseAiProfile(c.aiProfile)) return { profileStatus: "done", profileError: null };
  if (job?.status === "running") {
    if (Date.now() - job.startedAt < PROFILE_JOB_GRACE_MS) return { profileStatus: "running", profileError: null };
    return { profileStatus: "failed", profileError: "Die KI-Profil-Erzeugung wurde unterbrochen." };
  }
  // Kein Profil und kein bekannter Job (z. B. neuer Tab): einmal starten.
  startProfileJob(c.id);
  return { profileStatus: "running", profileError: null };
}

function companyView(c: CompanyContract): CompanyProfile {
  return toCompanyView(c, {
    searchRadiusKm: readJson<number>(keys.radius(c.id), DEFAULT_RADIUS_KM),
    confirmed: readJson<boolean>(keys.confirmed(c.id), false),
    specializations: readJson<string[] | null>(keys.specializations(c.id), null),
    ...profileState(c),
  });
}

/** "80331 München" → PLZ + Ort; sonst nur Ort. Backend: city max. 120 Zeichen. */
export function splitLocation(location: string): { postalCode: string | null; city: string } {
  const m = /^\s*(\d{5})\s+(.+)$/.exec(location);
  const city = (m ? m[2] : location).trim().slice(0, 120);
  return { postalCode: m ? m[1] : null, city };
}

async function requireCompany(): Promise<CompanyContract> {
  const c = await backend().company.get.query();
  if (!c) throw new ApiError("Zuerst muss ein Unternehmensprofil angelegt werden.", "PRECONDITION_FAILED");
  return c;
}

/* ───────────────────────── Matches / Ausschreibungen ───────────────────────── */

let matchingRun: Promise<unknown> | null = null;

type MatchContext = {
  companyPoint: GeoPoint | null;
  rawMatches: BackendMatch[];
  matches: Match[];
  tenders: Map<string, Tender>;
  opportunities: BackendOpportunity[];
};

async function loadMatchContext(): Promise<MatchContext> {
  const api = backend();
  const [company, rawMatches, tenderList, opportunities] = await Promise.all([
    api.company.get.query(),
    api.matching.list.query(),
    api.tender.list.query({ limit: 100, onlyOpen: false }),
    api.opportunity.list.query(),
  ]);
  const tenders = new Map<string, Tender>(tenderList.map((t) => [t.id, toTenderView(t)]));
  for (const o of opportunities) if (o.tender && !tenders.has(o.tenderId)) tenders.set(o.tenderId, toTenderView(o.tender));
  const missing = [...new Set(rawMatches.map((m) => m.tenderId).filter((id) => !tenders.has(id)))];
  const fetched = await Promise.all(missing.map((id) => api.tender.byId.query({ id }).catch(() => null)));
  for (const t of fetched) if (t) tenders.set(t.id, toTenderView(t));
  const companyPoint = company ? toPoint(company.latitude, company.longitude) : null;
  return {
    companyPoint,
    rawMatches,
    matches: joinMatches(rawMatches, tenders, opportunities, companyPoint),
    tenders,
    opportunities,
  };
}

function matchForTender(ctx: MatchContext, tenderId: string, opportunityId: string | null): Match | null {
  const m = ctx.matches.find((x) => x.tenderId === tenderId);
  if (m) return { ...m, opportunityId: opportunityId ?? m.opportunityId };
  const t = ctx.tenders.get(tenderId);
  return t ? fallbackMatch(t, ctx.companyPoint, opportunityId) : null;
}

/** Offene Ausschreibungen = Kandidatenpool des Backends (matching/service.ts: deadline null oder in der Zukunft, max. 100). */
export function countOpenTenders(tenders: Iterable<Tender>, now = Date.now()): number {
  let n = 0;
  for (const t of tenders) if (!t.deadline || Date.parse(t.deadline) > now) n++;
  return Math.min(n, 100);
}

function matchingState(raw: BackendMatch[], candidates: number | null): MatchingState {
  const updatedAt = raw.reduce<string | null>((acc, m) => (acc && acc > m.updatedAt ? acc : m.updatedAt), null);
  return {
    status: matchingRun ? "running" : raw.length ? "done" : "idle",
    // Clientseitig aus tender.list abgeleitet (Backend meldet sie nicht, REQUEST R8)
    candidates,
    scored: raw.length,
    updatedAt,
  };
}

async function resolveTenderId(matchId: string): Promise<string> {
  const raw = matchId.startsWith(TENDER_MATCH_PREFIX) ? [] : await backend().matching.list.query();
  const tenderId = tenderIdFromMatchId(matchId, raw);
  if (!tenderId) throw new ApiError("Ausschreibung nicht gefunden", "NOT_FOUND");
  return tenderId;
}

async function ensureOpportunity(tenderId: string): Promise<BackendOpportunity> {
  const api = backend();
  const existing = (await api.opportunity.list.query()).find((o) => o.tenderId === tenderId);
  // Achtung: opportunity.create ist ein Upsert und überschreibt notes → nur anlegen, wenn nicht vorhanden.
  return existing ?? (await api.opportunity.create.mutate({ tenderId, notes: null }));
}

/* ───────────────────────── Akquise ───────────────────────── */

function storedPositions(): Record<string, number> {
  return readJson<Record<string, number>>(keys.positions(), {});
}

async function listOpportunities(): Promise<Opportunity[]> {
  const api = backend();
  const ctx = await loadMatchContext();
  const positions = assignPositions(ctx.opportunities, storedPositions());
  const out = await Promise.all(
    ctx.opportunities.map(async (opp) => {
      const [contacts, messages] = await Promise.all([
        api.acquisition.contacts.query({ opportunityId: opp.id }),
        api.acquisition.messages.query({ opportunityId: opp.id }),
      ]);
      const match = matchForTender(ctx, opp.tenderId, opp.id);
      if (!match) return null;
      const checklistMsg = latestOfKind(messages, "checklist");
      return toOpportunityView({
        opp,
        match,
        position: positions.get(opp.id) ?? 0,
        contacts: contacts.map(toContactView),
        checklist: checklistMsg
          ? parseChecklist(checklistMsg.body, checklistMsg.id, readJson(keys.checklistDone(checklistMsg.id), {}))
          : null,
        coverLetterId: latestOfKind(messages, "cover_letter")?.id ?? null,
      });
    }),
  );
  return out
    .filter((o): o is Opportunity => o !== null)
    .sort((a, b) => a.status.localeCompare(b.status) || a.position - b.position);
}

async function getOpportunity(id: string): Promise<Opportunity> {
  const o = (await listOpportunities()).find((x) => x.id === id);
  if (!o) throw new ApiError("Chance nicht gefunden", "NOT_FOUND");
  return o;
}

async function requireBackendOpportunity(id: string): Promise<BackendOpportunity> {
  const o = (await backend().opportunity.list.query()).find((x) => x.id === id);
  if (!o) throw new ApiError("Chance nicht gefunden", "NOT_FOUND");
  return o;
}

/* ───────────────────────── Handler ───────────────────────── */

type Handlers = { [P in ProcedurePath]: (input: ProcInput<P>) => Promise<ProcOutput<P>> };

const handlers: Handlers = {
  "session.get": () => sessionRequest("GET"),
  "session.create": () => sessionRequest("POST"),

  "company.create": async (input) => {
    const { postalCode, city } = splitLocation(input.location);
    const c = await backend().company.upsert.mutate({
      name: input.name,
      website: input.website,
      postalCode,
      city,
      latitude: input.point?.lat ?? null,
      longitude: input.point?.lng ?? null,
      services: input.services,
    });
    writeJson(keys.radius(c.id), input.searchRadiusKm);
    writeJson(keys.confirmed(c.id), false);
    writeJson(keys.specializations(c.id), null);
    writeJson(keys.profileJob(c.id), null, "session");
    startProfileJob(c.id);
    return { companyId: c.id };
  },

  "company.get": async () => {
    const c = await backend().company.get.query();
    return c ? companyView(c) : null;
  },

  "company.update": async (input) => {
    let c = await requireCompany();
    const next: BackendCompanyInput = {
      name: c.name,
      website: c.website,
      street: c.street,
      postalCode: c.postalCode,
      city: c.city,
      countryCode: c.countryCode,
      latitude: c.latitude,
      longitude: c.longitude,
      services: c.services,
      capacity: c.capacity,
    };
    let changed = false;
    if (input.name !== undefined && input.name !== c.name) {
      next.name = input.name;
      changed = true;
    }
    if (input.website !== undefined && input.website !== c.website) {
      next.website = input.website;
      changed = true;
    }
    if (input.location !== undefined) {
      const loc = splitLocation(input.location);
      if (loc.city !== c.city || loc.postalCode !== c.postalCode || input.point !== undefined) {
        next.city = loc.city;
        next.postalCode = loc.postalCode;
        // Neuer Ort ohne Koordinaten → unbekannt (alte Koordinaten wären falsch).
        next.latitude = input.point?.lat ?? null;
        next.longitude = input.point?.lng ?? null;
        changed = true;
      }
    } else if (input.point !== undefined) {
      next.latitude = input.point?.lat ?? null;
      next.longitude = input.point?.lng ?? null;
      changed = true;
    }
    if (input.services !== undefined && JSON.stringify(input.services) !== JSON.stringify(c.services)) {
      next.services = input.services;
      changed = true;
    }
    // Bestätigung ohne eigene Änderung der Leistungen: angezeigte KI-Vorschläge dauerhaft übernehmen
    // (ohne neue KI-Analyse – das Profil passt ja dazu).
    let acceptOnly = false;
    if (!changed && input.services === undefined && input.confirmed && !readJson<boolean>(keys.confirmed(c.id), false)) {
      const merged = [...new Set([...c.services, ...(parseAiProfile(c.aiProfile)?.services ?? [])])].slice(0, 20);
      if (merged.length !== c.services.length) {
        next.services = merged;
        changed = acceptOnly = true;
      }
    }
    if (changed) {
      c = await backend().company.upsert.mutate(next);
      if (!acceptOnly) {
        writeJson(keys.profileJob(c.id), null, "session");
        startProfileJob(c.id); // Profil passt nicht mehr zu den Stammdaten
      }
    }
    if (input.searchRadiusKm !== undefined) writeJson(keys.radius(c.id), input.searchRadiusKm);
    if (input.confirmed !== undefined) writeJson(keys.confirmed(c.id), input.confirmed);
    if (input.specializations !== undefined) writeJson(keys.specializations(c.id), input.specializations);
    return companyView(c);
  },

  "opportunities.listMatches": async (filters) => {
    const ctx = await loadMatchContext();
    return {
      items: applyMatchFilters(ctx.matches, filters ?? {}),
      total: ctx.matches.length,
      lastImport: null, // kein Endpunkt (REQUEST)
      matching: matchingState(ctx.rawMatches, countOpenTenders(ctx.tenders.values())),
    };
  },

  "opportunities.getMatch": async ({ id }) => {
    const ctx = await loadMatchContext();
    if (id.startsWith(TENDER_MATCH_PREFIX)) {
      const tenderId = id.slice(TENDER_MATCH_PREFIX.length);
      const opp = ctx.opportunities.find((o) => o.tenderId === tenderId);
      const m = matchForTender(ctx, tenderId, opp?.id ?? null);
      if (m) return m;
      const t = await backend().tender.byId.query({ id: tenderId });
      return fallbackMatch(toTenderView(t), ctx.companyPoint, null);
    }
    const m = ctx.matches.find((x) => x.id === id);
    if (!m) throw new ApiError("Ausschreibung nicht gefunden", "NOT_FOUND");
    return m;
  },

  "opportunities.runMatching": async () => {
    const run = backend().matching.run.mutate({ limit: 10 });
    matchingRun = run;
    try {
      const res = await run;
      return {
        status: "done",
        candidates: res.evaluated,
        scored: res.matches.length,
        updatedAt: new Date().toISOString(),
      };
    } finally {
      matchingRun = null;
    }
  },

  "imports.latest": async () => null, // kein Endpunkt (REQUEST)

  "imports.trigger": async () => {
    const startedAt = new Date().toISOString();
    const r = await backend().tender.importFromTed.mutate({});
    return {
      id: r.runId,
      status: "succeeded",
      startedAt,
      finishedAt: new Date().toISOString(),
      fetched: r.fetchedCount,
      inserted: r.insertedCount,
      // Backend zählt „aktualisiert“ = bereits bekannte Bekanntmachungen
      duplicates: r.updatedCount,
      error: null,
    };
  },

  "coverLetter.get": async ({ matchId }) => {
    const tenderId = await resolveTenderId(matchId);
    const opp = (await backend().opportunity.list.query()).find((o) => o.tenderId === tenderId);
    if (!opp) return null;
    const msg = latestOfKind(await backend().acquisition.messages.query({ opportunityId: opp.id }), "cover_letter");
    return msg ? toCoverLetterView(msg, matchId) : null;
  },

  "coverLetter.generate": async ({ matchId }) => {
    const opp = await ensureOpportunity(await resolveTenderId(matchId));
    const msg = await backend().acquisition.generateMessage.mutate({ opportunityId: opp.id, kind: "cover_letter" });
    return toCoverLetterView(msg, matchId);
  },

  "coverLetter.save": async ({ id, body }) => {
    const { subject, body: text } = splitCoverLetterBody(body);
    const msg = await backend().acquisition.updateMessage.mutate({ id, subject, body: text });
    const [opps, raw] = await Promise.all([backend().opportunity.list.query(), backend().matching.list.query()]);
    const tenderId = opps.find((o) => o.id === msg.opportunityId)?.tenderId;
    const matchId = raw.find((m) => m.tenderId === tenderId)?.id ?? `${TENDER_MATCH_PREFIX}${tenderId ?? ""}`;
    return toCoverLetterView(msg, matchId);
  },

  "acquisition.list": () => listOpportunities(),
  "acquisition.get": ({ id }) => getOpportunity(id),

  "acquisition.createFromMatch": async ({ matchId }) => {
    const opp = await ensureOpportunity(await resolveTenderId(matchId));
    return getOpportunity(opp.id);
  },

  "acquisition.move": async ({ id, status, position }) => {
    await backend().opportunity.update.mutate({ id, status });
    // Position kennt das Backend nicht → lokal (REQUEST)
    writeJson(keys.positions(), { ...storedPositions(), [id]: position });
    return getOpportunity(id);
  },

  "acquisition.addNote": async ({ id, body }) => {
    const opp = await requireBackendOpportunity(id);
    const text = appendNote(opp.notes, body, new Date().toISOString());
    if (text.length > NOTES_MAX) {
      throw new ApiError(`Notizen-Limit des Backends erreicht (${NOTES_MAX} Zeichen gesamt).`, "BAD_REQUEST");
    }
    const updated = await backend().opportunity.update.mutate({ id, notes: text });
    const newest = splitNotes(updated.notes, updated.id, updated.createdAt)[0];
    if (!newest) throw new ApiError("Notiz wurde nicht gespeichert", "INTERNAL_SERVER_ERROR");
    return newest;
  },

  "acquisition.addContact": async ({ opportunityId, name, email, phone, role, organisation }) => {
    const c = await backend().acquisition.createContact.mutate({
      opportunityId,
      name,
      email: email ?? null,
      phone: phone ?? null,
      // Backend hat kein Feld `role`: falls keine Organisation angegeben ist, landet die Rolle dort (dokumentiert).
      organisation: organisation ?? role ?? null,
    });
    return toContactView(c);
  },

  "acquisition.addDeadline": async () => {
    throw notSupported("Eigene Fristen werden vom Backend noch nicht unterstützt");
  },

  "acquisition.generateChecklist": async ({ id }) => {
    const msg = await backend().acquisition.generateMessage.mutate({ opportunityId: id, kind: "checklist" });
    return parseChecklist(msg.body, msg.id, {});
  },

  "acquisition.toggleChecklistItem": async ({ id, itemId, done }) => {
    const msg = latestOfKind(await backend().acquisition.messages.query({ opportunityId: id }), "checklist");
    if (!msg) throw new ApiError("Checkliste nicht gefunden", "NOT_FOUND");
    const state = readJson<Record<string, boolean>>(keys.checklistDone(msg.id), {});
    const item = parseChecklist(msg.body, msg.id, state).find((i) => i.id === itemId);
    if (!item) throw new ApiError("Eintrag nicht gefunden", "NOT_FOUND");
    writeJson(keys.checklistDone(msg.id), { ...state, [itemId]: done });
    return { ...item, done };
  },

  "presentation.stats": async () => {
    throw notSupported("presentation.stats ist im Backend noch nicht verfügbar (NEXT_PUBLIC_MOCK_PATHS=presentation.stats)");
  },
};

export async function liveCall<P extends ProcedurePath>(path: P, input: ProcInput<P>): Promise<ProcOutput<P>> {
  const handler = handlers[path] as (i: ProcInput<P>) => Promise<ProcOutput<P>>;
  try {
    return await handler(input);
  } catch (e) {
    throw toApiError(e);
  }
}
