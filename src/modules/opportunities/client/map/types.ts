/**
 * Schnittstelle zwischen Dashboard (WP2) und Karte (WP3). Owner: Orchestrator.
 * Die Karte wird von WP2 per `dynamic(() => import("@/modules/opportunities/client/map"), { ssr: false })`
 * eingebunden. Die Karte erhält NUR Props – sie lädt keine Daten selbst.
 */
import type { CompanyProfile, Match } from "@/shared/view-models";

export type OpportunityMapProps = {
  matches: Match[];
  company: CompanyProfile;
  /** aktuell ausgewählte Match-Id (gesteuert) */
  selectedId: string | null;
  onSelect: (matchId: string | null) => void;
  /** Detailseite öffnen */
  onOpen?: (matchId: string) => void;
  /** "auto": 3D auf Desktop, 2D auf Mobile / reduced motion */
  mode?: "auto" | "2d" | "3d";
  className?: string;
};
