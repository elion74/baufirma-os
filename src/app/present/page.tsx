import type { Metadata } from "next";
import { PresentView } from "@/modules/presentation/client/present-view";

export const metadata: Metadata = { title: "Live-Präsentation" };

/**
 * Beamer-Ansicht (1920×1080, Anthrazit). Liest ausschließlich presentation.stats – legt nie eine Session an.
 * ?demo=1 → simulierte Teilnehmer aus dem Mock-Backend (deutlich gekennzeichnet).
 * ?from=limit → Hinweis auf belegte Plätze (mobil).
 * ?tilt=0 → Karte ohne 2,5D-Neigung.
 */
export default async function PresentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return <PresentView demo={sp.demo === "1"} fromLimit={sp.from === "limit"} tilt={sp.tilt !== "0"} />;
}
