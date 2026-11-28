/** Formatierung & Klassifizierung – gemeinsam für alle Module. `null` → "unbekannt". */

export const UNKNOWN = "unbekannt";

const dateFmt = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
const dateShort = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "short" });

export function formatDate(iso: string | null | undefined, style: "long" | "short" = "long"): string {
  if (!iso) return UNKNOWN;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return UNKNOWN;
  return (style === "short" ? dateShort : dateFmt).format(d);
}

export function daysUntil(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.ceil((t - now) / 86_400_000);
}

export type DeadlineTier = "expired" | "urgent" | "soon" | "ok" | "unknown";

export function deadlineTier(iso: string | null | undefined, now = Date.now()): DeadlineTier {
  const d = daysUntil(iso, now);
  if (d === null) return "unknown";
  if (d < 0) return "expired";
  if (d <= 7) return "urgent";
  if (d <= 21) return "soon";
  return "ok";
}

export function formatDeadline(iso: string | null | undefined, now = Date.now()): string {
  const d = daysUntil(iso, now);
  if (d === null) return "Frist unbekannt";
  if (d < 0) return "Frist abgelaufen";
  if (d === 0) return "Frist heute";
  if (d === 1) return "noch 1 Tag";
  return `noch ${d} Tage`;
}

export function formatDistance(km: number | null | undefined): string {
  if (km === null || km === undefined) return "Entfernung unbekannt";
  if (km < 1) return "< 1 km";
  return `${Math.round(km).toLocaleString("de-DE")} km`;
}

export type ScoreTier = "top" | "good" | "fair" | "low" | "none";

/** ≥80 top (Magenta) · 60–79 good (Tinte) · 40–59 fair (Stahl-Outline) · <40 low · null none */
export function scoreTier(score: number | null | undefined): ScoreTier {
  if (score === null || score === undefined) return "none";
  if (score >= 80) return "top";
  if (score >= 60) return "good";
  if (score >= 40) return "fair";
  return "low";
}

export const RECOMMENDATION_LABEL = {
  pursue: "Verfolgen",
  review: "Prüfen",
  skip: "Nicht verfolgen",
} as const;

export const OPPORTUNITY_STATUS_LABEL = {
  interesting: "Interessant",
  reviewing: "In Prüfung",
  contacted: "Kontakt aufgenommen",
  offer_created: "Angebot erstellt",
  won: "Gewonnen",
  lost: "Verloren",
} as const;

export function formatMoney(v: { amount: number; currency: string } | null | undefined): string {
  if (!v) return UNKNOWN;
  return new Intl.NumberFormat("de-DE", { style: "currency", currency: v.currency, maximumFractionDigits: 0 }).format(
    v.amount,
  );
}
