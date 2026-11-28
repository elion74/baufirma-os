/**
 * Reine Mapping-Funktionen: Backend-Vertrag (src/shared/contracts, Owner: Elion)
 * → Frontend-View-Models (src/shared/view-models). Keine Seiteneffekte, voll testbar.
 *
 * Regel: `null` = unbekannt. Nichts erfinden.
 */
import type { z } from "zod";
import type {
  CompanyAiProfile,
  CompanyContract,
  TenderContract,
  contactSchema,
  matchSchema,
  messageSchema,
  opportunitySchema,
} from "@/shared/contracts";
import type {
  ChecklistItem,
  CompanyProfile,
  Contact,
  CoverLetter,
  GeoPoint,
  Match,
  MatchFilters,
  NamedPlace,
  Note,
  Opportunity,
  ProfileStatus,
  Recommendation,
  Tender,
} from "@/shared/view-models";
import { NUTS_DE } from "./nuts-de";

export type BackendMatch = z.infer<typeof matchSchema>;
export type BackendMessage = z.infer<typeof messageSchema>;
export type BackendContact = z.infer<typeof contactSchema>;
export type BackendOpportunity = z.infer<typeof opportunitySchema>;

/* ───────────── Geo ───────────── */

export function toPoint(lat: number | null | undefined, lng: number | null | undefined): GeoPoint | null {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

/** Großkreisentfernung in km (gerundet auf ganze km). */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}

/* ───────────── NUTS-Näherung (Stopgap bis Backend-Geocoding, REQUEST R3) ───────────── */

export type NutsApprox = { code: string; point: GeoPoint; label: string };

/**
 * Sucht den ersten auflösbaren NUTS-Code (DE, Ebene 3 → 2 → 1) und liefert den GISCO-Label-Punkt
 * der Region. Das ist ausdrücklich eine Näherung – das Label beginnt deshalb mit „≈ Region“.
 * Kein Treffer → null (nichts erfinden).
 */
export function approxFromNuts(codes: readonly string[]): NutsApprox | null {
  const valid = codes.map((c) => c.trim().toUpperCase()).filter((c) => /^DE[0-9A-Z]{1,3}$/.test(c));
  // Feinste Ebene zuerst, dann schrittweise gröber.
  for (const len of [5, 4, 3]) {
    for (const c of valid) {
      if (c.length < len) continue;
      const code = c.slice(0, len);
      const hit = NUTS_DE[code];
      if (hit) return { code, point: { lat: hit[0], lng: hit[1] }, label: `≈ Region ${code} (${hit[2]})` };
    }
  }
  return null;
}

/* ───────────── Tender ───────────── */

export function toTenderView(t: TenderContract): Tender {
  const exact = toPoint(t.latitude, t.longitude);
  const approx = exact ? null : approxFromNuts(t.nutsCodes);
  return {
    id: t.id,
    source: "TED",
    externalId: t.publicationNumber || null,
    sourceUrl: t.sourceUrl,
    title: t.title,
    description: t.description,
    buyer: t.buyerName,
    cpvCodes: t.cpvCodes.map((code) => ({ code, label: null })),
    // Ohne Backend-Koordinaten: NUTS-Region als gekennzeichnete Näherung („≈ Region …“).
    locationLabel: approx?.label ?? (t.nutsCodes.length ? t.nutsCodes.join(", ") : null),
    point: exact ?? approx?.point ?? null,
    publicationDate: t.publishedAt,
    deadline: t.deadline,
    estimatedValue: null,
  };
}

/* ───────────── Match ───────────── */

/** Backend liefert Freitext-Empfehlung → Enum nur aus dem Score ableiten (≥72 pursue, ≥52 review, sonst skip). */
export function recommendationFromScore(score: number | null): Recommendation | null {
  if (score == null) return null;
  if (score >= 72) return "pursue";
  if (score >= 52) return "review";
  return "skip";
}

/** Prefix für synthetische Match-IDs, wenn es zu einer Ausschreibung (noch) keinen Match-Datensatz gibt. */
export const TENDER_MATCH_PREFIX = "tender:";

export function tenderIdFromMatchId(matchId: string, matches: BackendMatch[]): string | null {
  if (matchId.startsWith(TENDER_MATCH_PREFIX)) return matchId.slice(TENDER_MATCH_PREFIX.length);
  return matches.find((m) => m.id === matchId)?.tenderId ?? null;
}

export function distanceKm(company: GeoPoint | null, tender: Tender): number | null {
  return company && tender.point ? haversineKm(company, tender.point) : null;
}

export function toMatchView(
  m: BackendMatch,
  tender: Tender,
  companyPoint: GeoPoint | null,
  opportunityId: string | null,
): Match {
  return {
    id: m.id,
    tenderId: m.tenderId,
    tender,
    score: m.score,
    scoreBreakdown: null,
    reasoning: m.reason,
    risks: m.risks,
    recommendation: recommendationFromScore(m.score),
    recommendationText: m.recommendation,
    matchingServices: m.matchingServices,
    distanceKm: distanceKm(companyPoint, tender),
    status: "scored",
    opportunityId,
  };
}

/** Minimaler Match ohne KI-Bewertung (z. B. Opportunity zu einer nicht bewerteten Ausschreibung). */
export function fallbackMatch(tender: Tender, companyPoint: GeoPoint | null, opportunityId: string | null): Match {
  return {
    id: `${TENDER_MATCH_PREFIX}${tender.id}`,
    tenderId: tender.id,
    tender,
    score: null,
    scoreBreakdown: null,
    reasoning: null,
    risks: [],
    recommendation: null,
    recommendationText: null,
    matchingServices: [],
    distanceKm: distanceKm(companyPoint, tender),
    // Es gibt kein "unbewertet" im Enum; rule_filtered = nicht KI-bewertet.
    status: "rule_filtered",
    opportunityId,
  };
}

/**
 * Joint Matches mit Ausschreibungen und Opportunities. Matches ohne bekannte
 * Ausschreibung werden ausgelassen (nicht erfinden).
 */
export function joinMatches(
  matches: BackendMatch[],
  tenders: Map<string, Tender>,
  opportunities: Pick<BackendOpportunity, "id" | "tenderId">[],
  companyPoint: GeoPoint | null,
): Match[] {
  const oppByTender = new Map(opportunities.map((o) => [o.tenderId, o.id]));
  const out: Match[] = [];
  for (const m of matches) {
    const t = tenders.get(m.tenderId);
    if (!t) continue;
    out.push(toMatchView(m, t, companyPoint, oppByTender.get(m.tenderId) ?? null));
  }
  return out;
}

export function applyMatchFilters(items: Match[], f: MatchFilters): Match[] {
  const r = items.filter((m) => {
    if (f.minScore !== undefined && (m.score ?? -1) < f.minScore) return false;
    // Unbekannte Entfernung wird nicht weggefiltert.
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
  return [...r].sort((a, b) => {
    if (sort === "score") return (b.score ?? -1) - (a.score ?? -1);
    if (sort === "distance") return (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9);
    return (a.tender.deadline ?? "9999").localeCompare(b.tender.deadline ?? "9999");
  });
}

/* ───────────── Company ───────────── */

export function parseAiProfile(raw: CompanyContract["aiProfile"]): CompanyAiProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length > 0) : []);
  return {
    summary: typeof raw.summary === "string" ? raw.summary : "",
    services: arr(raw.services),
    specializations: arr(raw.specializations),
    regions: arr(raw.regions),
    capacityNotes: arr(raw.capacityNotes),
    unknowns: arr(raw.unknowns),
  };
}

function dedupe(values: string[]): string[] {
  const seen = new Set<string>();
  return values.filter((v) => {
    const k = v.trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function toCompanyView(
  c: CompanyContract,
  local: {
    searchRadiusKm: number;
    confirmed: boolean;
    specializations: string[] | null;
    profileStatus: ProfileStatus;
    profileError: string | null;
  },
): CompanyProfile {
  const ai = parseAiProfile(c.aiProfile);
  const label = [c.postalCode, c.city].filter(Boolean).join(" ");
  // Regionen der KI ohne Ländercodes („DE“), Land und den Firmensitz selbst
  const same = (r: string) => r.trim().toLowerCase() === (c.city ?? "").trim().toLowerCase();
  const locations: NamedPlace[] = dedupe((ai?.regions ?? []).filter((r) => r.trim() && !/^[A-Z]{2,3}$/.test(r.trim()) && !/^(deutschland|germany)$/i.test(r.trim()) && !same(r))).map((r) => ({ label: r, point: null }));
  return {
    companyId: c.id,
    name: c.name,
    website: c.website,
    location: { label, point: toPoint(c.latitude, c.longitude) },
    locations,
    // Vor der Bestätigung: KI-Vorschläge zum Prüfen dazu. Danach gilt allein die gespeicherte Liste –
    // sonst kämen in den Einstellungen entfernte Leistungen (und ihre 3D-Bereiche) über das alte KI-Profil zurück.
    services: local.confirmed ? [...c.services] : dedupe([...c.services, ...(ai?.services ?? [])]),
    specializations: local.specializations ?? ai?.specializations ?? [],
    searchRadiusKm: local.searchRadiusKm,
    profileStatus: local.profileStatus,
    profileError: local.profileError,
    confirmed: local.confirmed,
    updatedAt: c.updatedAt,
  };
}

/* ───────────── Notes (Backend: ein Freitextfeld) ─────────────
 * Format: jede Notiz beginnt mit einer Zeile "[<ISO-Datum>] <Text>"; Folgezeilen
 * gehören zur vorherigen Notiz. Text ohne Präfix am Anfang (Altbestand) wird zu
 * einer Notiz mit dem Erstellungsdatum der Opportunity.
 */
const NOTE_LINE = /^\[(\d{4}-\d{2}-\d{2}T[^\]]+)\] ?(.*)$/;

export function splitNotes(text: string | null, opportunityId: string, fallbackDate: string): Note[] {
  if (!text?.trim()) return [];
  const raw: { createdAt: string; lines: string[] }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = NOTE_LINE.exec(line);
    if (m && !Number.isNaN(Date.parse(m[1]))) raw.push({ createdAt: m[1], lines: [m[2]] });
    else if (raw.length) raw[raw.length - 1].lines.push(line);
    else raw.push({ createdAt: fallbackDate, lines: [line] });
  }
  return raw
    .map((n, i) => ({ id: `${opportunityId}:n${i}`, body: n.lines.join("\n").trim(), createdAt: n.createdAt }))
    .filter((n) => n.body.length > 0)
    .reverse(); // neueste zuerst (wie Mock)
}

export function appendNote(text: string | null, body: string, at: string): string {
  const entry = `[${at}] ${body.trim()}`;
  return text?.trim() ? `${text.trimEnd()}\n${entry}` : entry;
}

/* ───────────── Contacts ───────────── */

export function toContactView(c: BackendContact): Contact {
  // Backend kennt keine Rolle, nur `organisation`. Rolle bleibt unbekannt.
  return { id: c.id, name: c.name, role: null, email: c.email, phone: c.phone, organisation: c.organisation };
}

/* ───────────── Cover letter (Backend: message kind=cover_letter) ───────────── */

const SUBJECT_PREFIX = "Betreff: ";

export function coverLetterBody(subject: string | null, body: string): string {
  return subject ? `${SUBJECT_PREFIX}${subject}\n\n${body}` : body;
}

export function splitCoverLetterBody(text: string): { subject: string | null; body: string } {
  if (!text.startsWith(SUBJECT_PREFIX)) return { subject: null, body: text };
  const nl = text.indexOf("\n");
  if (nl < 0) return { subject: text.slice(SUBJECT_PREFIX.length).trim() || null, body: text };
  const subject = text.slice(SUBJECT_PREFIX.length, nl).trim();
  const body = text.slice(nl + 1).replace(/^\s*\n/, "");
  return { subject: subject || null, body: body.trim() ? body : text };
}

export function toCoverLetterView(msg: BackendMessage, matchId: string): CoverLetter {
  return {
    id: msg.id,
    matchId,
    body: coverLetterBody(msg.subject, msg.body),
    generatedAt: msg.createdAt,
    updatedAt: msg.updatedAt,
    isEdited: Date.parse(msg.updatedAt) - Date.parse(msg.createdAt) > 1000,
  };
}

export function latestOfKind(msgs: BackendMessage[], kind: BackendMessage["kind"]): BackendMessage | null {
  return (
    msgs
      .filter((m) => m.kind === kind)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
  );
}

/* ───────────── Checklist (Backend: message kind=checklist, Freitext) ───────────── */

/** Zerlegt einen Checklisten-Text in Einträge (Aufzählungszeichen/Nummern/Checkboxen werden entfernt). */
export function parseChecklist(body: string, messageId: string, done: Record<string, boolean> = {}): ChecklistItem[] {
  return body
    .split(/\r?\n/)
    .map((l) =>
      l
        .trim()
        .replace(/^(?:[-*•–]\s*)?(?:\[[ xX]?\]\s*)?(?:\d+[.)]\s*)?/, "")
        .replace(/^\*\*(.+)\*\*$/, "$1")
        .trim(),
    )
    .filter((l) => l.length > 0 && !/^#+\s/.test(l) && !/:$/.test(l))
    .map((label, i) => {
      const id = `${messageId}:${i}`;
      return { id, label, done: done[id] ?? false };
    });
}

/* ───────────── Opportunity ───────────── */

export function toOpportunityView(args: {
  opp: BackendOpportunity;
  match: Match;
  position: number;
  contacts: Contact[];
  checklist: ChecklistItem[] | null;
  coverLetterId: string | null;
}): Opportunity {
  const { opp, match } = args;
  return {
    id: opp.id,
    matchId: match.id,
    match: { ...match, opportunityId: opp.id },
    status: opp.status,
    position: args.position,
    notes: splitNotes(opp.notes, opp.id, opp.createdAt),
    contacts: args.contacts,
    deadlines: match.tender.deadline
      ? [{ id: `${opp.id}:tender-deadline`, label: "Angebotsfrist (TED)", dueAt: match.tender.deadline, source: "tender" }]
      : [],
    checklist: args.checklist,
    coverLetterId: args.coverLetterId,
    createdAt: opp.createdAt,
    updatedAt: opp.updatedAt,
  };
}

/** Position innerhalb der Spalte: lokal gespeicherte Position, sonst Erstellungsreihenfolge. */
export function assignPositions<T extends { id: string; status: string; createdAt: string }>(
  items: T[],
  stored: Record<string, number>,
): Map<string, number> {
  const byStatus = new Map<string, T[]>();
  for (const it of items) byStatus.set(it.status, [...(byStatus.get(it.status) ?? []), it]);
  const out = new Map<string, number>();
  for (const list of byStatus.values()) {
    list
      .sort((a, b) => (stored[a.id] ?? Infinity) - (stored[b.id] ?? Infinity) || a.createdAt.localeCompare(b.createdAt))
      .forEach((it, i) => out.set(it.id, i));
  }
  return out;
}
