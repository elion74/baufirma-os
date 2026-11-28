/**
 * Board-Status der Akquise – lokal definiert, entspricht dem echten Backend (6 Phasen).
 *
 * Übergangs-Adapter: Solange der gemeinsame Vertrag (`OpportunityStatus`) noch die alten
 * 5 Werte (new … closed + outcome) kennt, werden die Board-Phasen darauf abgebildet. Sobald
 * der Vertrag auf die 6 Werte umgestellt ist, greift automatisch der direkte Weg
 * (siehe `contractSupportsBoardStatus`).
 */
import { OpportunityStatus, type Opportunity } from "@/shared/contracts";

export const BOARD_STATUSES = ["interesting", "reviewing", "contacted", "offer_created", "won", "lost"] as const;
export type BoardStatus = (typeof BOARD_STATUSES)[number];

export const BOARD_STATUS_LABEL: Record<BoardStatus, string> = {
  interesting: "Interessant",
  reviewing: "In Prüfung",
  contacted: "Kontakt aufgenommen",
  offer_created: "Angebot erstellt",
  won: "Gewonnen",
  lost: "Verloren",
};

export const BOARD_STATUS_CODE: Record<BoardStatus, string> = {
  interesting: "01",
  reviewing: "02",
  contacted: "03",
  offer_created: "04",
  won: "05",
  lost: "06",
};

/** Laufende Phasen vs. Ergebnis-Bereich (05/06, schmaler dargestellt) */
export const PIPELINE_STATUSES: readonly BoardStatus[] = ["interesting", "reviewing", "contacted", "offer_created"];
export const RESULT_STATUSES: readonly BoardStatus[] = ["won", "lost"];

export const isBoardStatus = (v: unknown): v is BoardStatus =>
  typeof v === "string" && (BOARD_STATUSES as readonly string[]).includes(v);

export const statusLabel = (s: BoardStatus) => BOARD_STATUS_LABEL[s];
export const statusFull = (s: BoardStatus) => `${BOARD_STATUS_CODE[s]} ${BOARD_STATUS_LABEL[s]}`;

/* ───────────── Adapter zum (noch alten) Vertrag ───────────── */

const contractValues = OpportunityStatus.options as readonly string[];
/** true, sobald der gemeinsame Vertrag die 6 Board-Werte kennt */
export const contractSupportsBoardStatus = BOARD_STATUSES.every((s) => contractValues.includes(s));

const LEGACY_FROM: Record<string, BoardStatus> = {
  new: "interesting",
  qualifying: "reviewing",
  preparing_bid: "contacted",
  submitted: "offer_created",
};
const LEGACY_TO: Record<BoardStatus, { status: string; outcome: Opportunity["outcome"] }> = {
  interesting: { status: "new", outcome: null },
  reviewing: { status: "qualifying", outcome: null },
  contacted: { status: "preparing_bid", outcome: null },
  offer_created: { status: "submitted", outcome: null },
  won: { status: "closed", outcome: "won" },
  lost: { status: "closed", outcome: "lost" },
};

/** Board-Phase einer Opportunity – akzeptiert neue und alte Statuswerte. */
export function boardStatusOf(o: Pick<Opportunity, "status" | "outcome">): BoardStatus {
  const s = o.status as string;
  if (isBoardStatus(s)) return s;
  if (s === "closed") return o.outcome === "lost" ? "lost" : "won";
  return LEGACY_FROM[s] ?? "interesting";
}

/** Werte für Vertrag/Cache: direkter Wert oder Legacy-Abbildung (inkl. outcome). */
export function toContract(s: BoardStatus): { status: OpportunityStatus; outcome?: Opportunity["outcome"] } {
  if (contractSupportsBoardStatus) return { status: s as unknown as OpportunityStatus };
  const m = LEGACY_TO[s];
  return { status: m.status as OpportunityStatus, outcome: m.outcome };
}
