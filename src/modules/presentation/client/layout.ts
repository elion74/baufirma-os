import type { PublicStats } from "@/shared/view-models/presentation";

/**
 * Deterministisches Radial-Layout „Vermessungsplan“.
 * Innen: Ausschreibungen (Quadrate) auf einem Ring, geografisch sortiert.
 * Außen: Unternehmen (Messpunkte) in Sektoren je Bundesland.
 * Reine Funktion – gleiche Eingabe ergibt dieselben Positionen.
 */

export const VIEW = { w: 1248, h: 908 } as const;
export const C = { x: VIEW.w - 446, y: VIEW.h / 2 + 2 } as const;
export const R_TENDER = 150;
export const R_COMPANY = 312;
export const R_SECTOR = 340;
export const R_LABEL = 362;

/** Grob Nord → Süd, im Uhrzeigersinn ab 12 Uhr. */
const CANON = [
  "Schleswig-Holstein",
  "Hamburg",
  "Mecklenburg-Vorpommern",
  "Berlin",
  "Brandenburg",
  "Sachsen-Anhalt",
  "Sachsen",
  "Thüringen",
  "Bayern",
  "Baden-Württemberg",
  "Saarland",
  "Rheinland-Pfalz",
  "Hessen",
  "NRW",
  "Nordrhein-Westfalen",
  "Bremen",
  "Niedersachsen",
];
export const UNKNOWN_LAND = "Ohne Angabe";

export type Pt = { x: number; y: number };
export type TenderPos = Pt & {
  id: string;
  no: number;
  angle: number;
  title: string;
  region: string | null;
};
export type CompanyPos = Pt & {
  anonId: string;
  angle: number;
  bundesland: string;
  serviceClass: string | null;
};
export type Sector = { land: string; count: number; a0: number; a1: number };
export type EdgePos = {
  key: string;
  companyAnonId: string;
  tenderId: string;
  strong: boolean;
  d: string;
};

export type PlanLayout = {
  tenders: TenderPos[];
  companies: CompanyPos[];
  sectors: Sector[];
  edges: EdgePos[];
  nodeR: number;
  tenderSize: number;
};

const polar = (r: number, a: number): Pt => ({
  x: C.x + r * Math.cos(a),
  y: C.y + r * Math.sin(a),
});
const r1 = (n: number) => Math.round(n * 10) / 10;

export function sectorArc(r: number, a0: number, a1: number) {
  const p0 = polar(r, a0);
  const p1 = polar(r, a1);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${r1(p0.x)} ${r1(p0.y)} A${r} ${r} 0 ${large} 1 ${r1(p1.x)} ${r1(p1.y)}`;
}

export function computeLayout(stats: PublicStats): PlanLayout {
  /* ── Ausschreibungen ─────────────────────────────────────── */
  const withPt = stats.tenderNodes.filter((t) => t.point);
  const cLat =
    withPt.reduce((s, t) => s + t.point!.lat, 0) / Math.max(1, withPt.length);
  const cLng =
    withPt.reduce((s, t) => s + t.point!.lng, 0) / Math.max(1, withPt.length);
  const geoAngle = (t: PublicStats["tenderNodes"][number]) =>
    t.point
      ? Math.atan2(-(t.point.lat - cLat), (t.point.lng - cLng) * 0.66)
      : 99;
  const sortedT = [...stats.tenderNodes].sort(
    (a, b) => geoAngle(a) - geoAngle(b) || a.id.localeCompare(b.id),
  );
  // Nummern nach ID stabil, Lage nach Geografie
  const numbering = [...stats.tenderNodes].map((t) => t.id).sort();
  const nT = Math.max(1, sortedT.length);
  const tenders: TenderPos[] = sortedT.map((t, i) => {
    const angle = -Math.PI / 2 + (i / nT) * Math.PI * 2;
    return {
      ...polar(R_TENDER, angle),
      id: t.id,
      no: numbering.indexOf(t.id) + 1,
      angle,
      title: t.title,
      region: t.region,
    };
  });
  const tById = new Map(tenders.map((t) => [t.id, t]));

  /* ── Unternehmen nach Bundesland ─────────────────────────── */
  const groups = new Map<string, PublicStats["companyNodes"]>();
  for (const c of stats.companyNodes) {
    const land = c.bundesland?.trim() || UNKNOWN_LAND;
    const g = groups.get(land) ?? [];
    g.push(c);
    groups.set(land, g);
  }
  const rank = (l: string) => {
    if (l === UNKNOWN_LAND) return 1000;
    const i = CANON.indexOf(l);
    return i < 0 ? 500 : i;
  };
  const lands = [...groups.keys()].sort(
    (a, b) => rank(a) - rank(b) || a.localeCompare(b),
  );
  const n = stats.companyNodes.length;
  const nodeR = n <= 24 ? 11 : n <= 50 ? 8.5 : n <= 80 ? 6.5 : 5.4;
  const tenderSize = sortedT.length <= 18 ? 17 : sortedT.length <= 30 ? 13 : 10;

  const GAP = lands.length > 1 ? 0.07 : 0;
  const total = Math.PI * 2 - GAP * lands.length;
  const weights = lands.map((l) => Math.max(2.2, groups.get(l)!.length));
  const wSum = weights.reduce((a, b) => a + b, 0) || 1;

  const sectors: Sector[] = [];
  const companies: CompanyPos[] = [];
  let a =
    -Math.PI / 2 -
    (lands.length > 1 ? (total * weights[0]) / wSum / 2 : Math.PI);
  lands.forEach((land, li) => {
    const width = (total * weights[li]) / wSum;
    const a0 = a;
    const a1 = a + width;
    const members = [...groups.get(land)!].sort(
      (x, y) =>
        x.createdAt.localeCompare(y.createdAt) ||
        x.anonId.localeCompare(y.anonId),
    );
    sectors.push({ land, count: members.length, a0, a1 });
    const spacing = nodeR * 3.3;
    const cap = Math.max(1, Math.floor((width * R_COMPANY) / spacing));
    const rows = Math.ceil(members.length / cap);
    members.forEach((c, i) => {
      const row = Math.floor(i / cap);
      const inRow = row < rows - 1 ? cap : members.length - row * cap;
      const idx = i - row * cap;
      const ang = a0 + ((idx + 0.5) / inRow) * width;
      const r = R_COMPANY - row * nodeR * 3;
      companies.push({
        ...polar(r, ang),
        anonId: c.anonId,
        angle: ang,
        bundesland: land,
        serviceClass: c.serviceClass,
      });
    });
    a = a1 + GAP;
  });
  const cById = new Map(companies.map((c) => [c.anonId, c]));

  /* ── Kanten: weiche radiale Kurven ───────────────────────── */
  const edges: EdgePos[] = [];
  for (const e of stats.edges) {
    const c = cById.get(e.companyAnonId);
    const t = tById.get(e.tenderId);
    if (!c || !t) continue;
    const rc = Math.hypot(c.x - C.x, c.y - C.y);
    const k1 = polar(rc - 95, c.angle);
    const k2 = polar(R_TENDER + 70, t.angle);
    edges.push({
      key: `${e.companyAnonId}|${e.tenderId}`,
      companyAnonId: e.companyAnonId,
      tenderId: e.tenderId,
      strong: e.strong,
      d: `M${r1(c.x)} ${r1(c.y)} C${r1(k1.x)} ${r1(k1.y)} ${r1(k2.x)} ${r1(k2.y)} ${r1(t.x)} ${r1(t.y)}`,
    });
  }
  // Starke Kanten zuletzt zeichnen (liegen oben)
  edges.sort((x, y) => Number(x.strong) - Number(y.strong));

  return { tenders, companies, sectors, edges, nodeR, tenderSize };
}

export { polar };
