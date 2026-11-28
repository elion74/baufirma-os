/** Board-Status der Akquise – identisch mit dem Backend-Vertrag (6 Phasen). */
import type { Opportunity, OpportunityStatus } from "@/shared/view-models";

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

/** @deprecated v1-Phasencodes – nicht mehr in der Oberfläche verwendet. */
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
export const statusFull = (s: BoardStatus) => BOARD_STATUS_LABEL[s];

/** Board-Phase einer Opportunity (Vertrag kennt die 6 Werte direkt). */
export function boardStatusOf(o: Pick<Opportunity, "status">): BoardStatus {
  return isBoardStatus(o.status) ? o.status : "interesting";
}

/** Wert für Vertrag/Cache. */
export function toContract(s: BoardStatus): { status: OpportunityStatus } {
  return { status: s };
}
