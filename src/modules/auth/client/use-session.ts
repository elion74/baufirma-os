"use client";

import { useApiMutation, useApiQuery } from "@/shared/api/hooks";

/** Aktueller Session-Zustand (none | active | limit_reached). */
export function useSession() {
  return useApiQuery("session.get", undefined, { staleTime: 30_000 });
}

/** Session anlegen – NUR auf /join verwenden (Teilnehmerlimit!). */
export function useCreateSession() {
  return useApiMutation("session.create", { invalidate: ["session.get"] });
}

/** Firmenprofil der Session; pollt automatisch, solange die KI-Analyse läuft. */
export function useCompany() {
  return useApiQuery("company.get", undefined, {
    refetchInterval: (q) => {
      const s = q.state.data?.profileStatus;
      return s === "pending" || s === "running" ? 1200 : false;
    },
  });
}
