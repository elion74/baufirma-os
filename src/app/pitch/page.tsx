import type { Metadata } from "next";
import { PitchDeck } from "@/modules/pitch/client/deck";

export const metadata: Metadata = { title: "Pitch" };

/**
 * Vollbild-Pitch (1920×1080-Bühne, letterboxed). Tastatur: siehe docs/PITCH_GUIDE.md.
 * ?notes=1 → Presenter-Ansicht mit Notizen in diesem Fenster.
 */
export default async function PitchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return <PitchDeck notes={sp.notes === "1"} />;
}
