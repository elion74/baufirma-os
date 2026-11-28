import type { Metadata } from "next";
import { StandaloneDeck } from "@/modules/presentation/client/deck-adapter";

export const metadata: Metadata = { title: "Pitch" };

/**
 * Pitch-Deck für sich allein (1920×1080-Bühne, letterboxed), eigene Tastatursteuerung.
 * ?notes=1 → Presenter-Ansicht mit Notizen in diesem Fenster. Für die Live-Präsentation: /present.
 */
export default async function PitchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return <StandaloneDeck notes={sp.notes === "1"} />;
}
