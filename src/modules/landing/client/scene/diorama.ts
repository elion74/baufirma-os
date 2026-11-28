/**
 * Vertrag zwischen 3D-Szene (Owner: Scene-Agent) und Dashboard-Overview (Owner: Overview-Agent).
 * Owner dieser Datei: Orchestrator. Änderungen nur nach Absprache.
 *
 * Die Szene ist eine ILLUSTRATIVE Miniaturwelt – keine geografisch exakte Darstellung.
 * Zonen repräsentieren Leistungsbereiche, nicht reale Baustellen.
 */

export type ZoneId = "hochbau" | "strassenbau" | "brueckenbau" | "gleisbau" | "tiefbau";

export const ZONE_LABEL: Record<ZoneId, string> = {
  hochbau: "Hochbau",
  strassenbau: "Straßenbau",
  brueckenbau: "Brückenbau",
  gleisbau: "Gleisbau",
  tiefbau: "Tiefbau & Kanal",
};

export type ZoneHighlight = {
  /** Anzahl passender Ausschreibungen in dieser Zone */
  count: number;
  /** mindestens ein Top-Treffer (Score ≥ 80) */
  top: boolean;
};

export type DioramaProps = {
  /** Hervorgehobene Zonen (nur Zonen mit count > 0 werden markiert) */
  highlights?: Partial<Record<ZoneId, ZoneHighlight>>;
  /** gesteuerte Auswahl */
  selectedZone?: ZoneId | null;
  onZoneSelect?: (zone: ZoneId | null) => void;
  /** Drehen/Zoomen erlauben (Standard true). Sanfte Auto-Rotation, die bei Interaktion pausiert. */
  interactive?: boolean;
  quality?: "high" | "low";
  paused?: boolean;
  className?: string;
};
