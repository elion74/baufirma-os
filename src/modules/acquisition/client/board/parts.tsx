"use client";

import type { Opportunity } from "@/shared/view-models";
import { MatchScore } from "@/modules/opportunities/client/ui";

export { DeadlinePill } from "@/modules/opportunities/client/ui";

/** Score für Akquise-Ansichten – gleicher MatchScore wie in der Liste. */
export function ScoreMark({ score, size = 44, className }: { score: number | null; size?: number; className?: string }) {
  return <MatchScore score={score} size={size >= 64 ? "lg" : size >= 40 ? "md" : "sm"} className={className} />;
}

export function tenderDeadline(o: Opportunity): string | null {
  return o.match.tender.deadline ?? o.deadlines.find((d) => d.source === "tender")?.dueAt ?? null;
}
