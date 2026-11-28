/**
 * Vertrag zwischen 3D-Szene (Owner: Scene-Agent) und Dashboard-Overview (Owner: Overview-Agent).
 * Owner dieser Datei: Orchestrator. Änderungen nur nach Absprache.
 *
 * Die Szene ist eine ILLUSTRATIVE Miniaturwelt – keine geografisch exakte Darstellung.
 * Zonen repräsentieren Leistungsbereiche, nicht reale Baustellen.
 */

import { CATEGORY_LABEL, type CategoryId } from "@/shared/categories";

/** Zonen der Miniaturwelt = zentrale Baukategorien (`src/shared/categories.ts`). */
export type ZoneId = CategoryId;

/** Beschriftung je Zone – identisch mit `CATEGORY_LABEL` (keine zweite Liste). */
export const ZONE_LABEL: Record<ZoneId, string> = CATEGORY_LABEL;

export type ZoneHighlight = {
  /** Anzahl passender Ausschreibungen in dieser Zone */
  count: number;
  /** mindestens ein Top-Treffer (Score ≥ 80) */
  top: boolean;
};

export type DioramaProps = {
  /** Treffer je Zone. Ohne `categories` werden nur Zonen mit count > 0 markiert, mit `categories` alle gezeigten. */
  highlights?: Partial<Record<ZoneId, ZoneHighlight>>;
  /**
   * Baukategorien des Unternehmens: Die Szene setzt sich ausschließlich daraus zusammen (1–4 Modulplatten,
   * alle 5 = vollständiges Diorama, leer = neutrale Platte). Ohne Angabe: vollständige Welt (Landing, Pitch).
   */
  categories?: readonly ZoneId[] | null;
  /** Zuletzt gezeigte Kategorien (z. B. vor einer Änderung in den Einstellungen): Szene startet damit und animiert. */
  previousCategories?: readonly ZoneId[] | null;
  /** gesteuerte Auswahl */
  selectedZone?: ZoneId | null;
  onZoneSelect?: (zone: ZoneId | null) => void;
  /** Drehen/Zoomen erlauben (Standard true). Sanfte Auto-Rotation, die bei Interaktion pausiert. */
  interactive?: boolean;
  quality?: "high" | "low";
  paused?: boolean;
  className?: string;
};
