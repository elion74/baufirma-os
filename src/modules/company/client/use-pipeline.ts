"use client";

import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPipeline, pipelineStarted, startPipeline, type PipelineView } from "@/shared/api/live/pipeline";
import type { ApiError } from "@/shared/api/hooks";

export const pipelineKey = (companyId: string | null) => ["pipeline.status", companyId] as const;

/**
 * Stand der Erststart-Pipeline (Import + KI-Bewertung). Pollt nur, solange etwas läuft.
 * Endet ein Lauf, werden Trefferliste und Akquise einmal neu geladen.
 */
export function usePipeline(companyId: string | null) {
  const qc = useQueryClient();
  const q = useQuery<PipelineView, ApiError>({
    queryKey: pipelineKey(companyId),
    queryFn: () => getPipeline(companyId!),
    enabled: !!companyId,
    refetchInterval: (query) => (query.state.data?.active ? 2500 : false),
    staleTime: 2000,
  });
  const start = useMutation<PipelineView, ApiError, { forceImport?: boolean } | void>({
    mutationFn: (o) => startPipeline(companyId!, o ?? {}),
    onSuccess: (v) => qc.setQueryData(pipelineKey(companyId), v),
  });

  // Lauf beendet → Ergebnisse neu laden (einmal, nicht bei jedem Poll)
  const wasActive = useRef(false);
  const active = !!q.data?.active;
  useEffect(() => {
    if (wasActive.current && !active) {
      void qc.invalidateQueries({ queryKey: ["opportunities.listMatches"] });
    }
    wasActive.current = active;
  }, [active, qc]);

  return { status: q.data ?? null, isPending: q.isPending && !!companyId, error: q.error, start, started: companyId ? pipelineStarted(companyId) : false };
}
