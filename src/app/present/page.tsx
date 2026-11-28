import type { Metadata } from "next";
import { PresentShell } from "@/modules/presentation/client/beamer/present-shell";

export const metadata: Metadata = { title: "Live-Präsentation" };

/**
 * Beamer: Presentation Shell (pitch → invite → map → closing), folgt team.state.
 * Steuerung über /present/control oder direkt per Tastatur (siehe docs bzw. Control Room).
 */
export default function PresentPage() {
  return <PresentShell />;
}
