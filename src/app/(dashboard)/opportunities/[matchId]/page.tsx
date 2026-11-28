import type { Metadata } from "next";
import { MatchDetail } from "@/modules/opportunities/client/detail/match-detail";

export const metadata: Metadata = { title: "Ausschreibung · Foresight" };

export default async function MatchDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ matchId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { matchId } = await params;
  const sp = await searchParams;
  // Filterzustand der Liste wiederherstellen – nur als Query-String auf fester Route (kein Open Redirect).
  const back = typeof sp.back === "string" ? new URLSearchParams(sp.back).toString() : "";
  const backHref = back ? `/opportunities?${back}` : "/opportunities";
  return <MatchDetail matchId={decodeURIComponent(matchId)} backHref={backHref} />;
}
