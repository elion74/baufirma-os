"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { MatchFilters, MatchSort, Recommendation } from "@/shared/view-models";
import type { ZoneId } from "@/modules/landing/client/scene/diorama";
import { ZONE_ORDER } from "@/modules/overview/client/zones";

/** URL-Zustand der Chancenliste. Alles, was teilbar/zurück-navigierbar sein soll, lebt in den Search-Params. */
export type ListState = {
  query: string;
  minScore: number | null;
  recommendation: Recommendation | null;
  maxDistanceKm: number | null;
  sort: MatchSort;
  view: "list" | "map";
  /** Leistungsbereich (clientseitiger Filter, Link aus der Übersicht) */
  zone: ZoneId | null;
};

export const MIN_SCORE_OPTIONS = [
  { value: null, label: "Alle" },
  { value: 40, label: "≥ 40" },
  { value: 60, label: "≥ 60" },
  { value: 80, label: "≥ 80" },
] as const;

export const RECOMMENDATION_OPTIONS = [
  { value: null, label: "Alle" },
  { value: "pursue", label: "Verfolgen" },
  { value: "review", label: "Prüfen" },
  { value: "skip", label: "Nicht verfolgen" },
] as const;

export const DISTANCE_OPTIONS = [null, 25, 50, 100, 200] as const;

export const SORT_OPTIONS = [
  { value: "score", label: "Score" },
  { value: "deadline", label: "Frist" },
  { value: "distance", label: "Entfernung" },
] as const;

const REC = new Set<Recommendation>(["pursue", "review", "skip"]);
const SORT = new Set<MatchSort>(["score", "deadline", "distance"]);

function num(v: string | null): number | null {
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function parseListState(sp: URLSearchParams | { get(k: string): string | null }): ListState {
  const rec = sp.get("rec") as Recommendation | null;
  const sort = sp.get("sort") as MatchSort | null;
  return {
    query: (sp.get("q") ?? "").slice(0, 120),
    minScore: num(sp.get("min")),
    recommendation: rec && REC.has(rec) ? rec : null,
    maxDistanceKm: num(sp.get("dist")),
    sort: sort && SORT.has(sort) ? sort : "score",
    view: sp.get("view") === "map" ? "map" : "list",
    zone: (ZONE_ORDER as readonly string[]).includes(sp.get("zone") ?? "") ? (sp.get("zone") as ZoneId) : null,
  };
}

export function toMatchFilters(s: ListState): MatchFilters {
  const f: MatchFilters = { sort: s.sort };
  if (s.query.trim()) f.query = s.query.trim();
  if (s.minScore !== null) f.minScore = s.minScore;
  if (s.recommendation) f.recommendation = [s.recommendation];
  if (s.maxDistanceKm !== null) f.maxDistanceKm = s.maxDistanceKm;
  return f;
}

export function activeFilterCount(s: ListState) {
  return [s.query.trim() !== "", s.minScore !== null, s.recommendation !== null, s.maxDistanceKm !== null, s.zone !== null].filter(Boolean)
    .length;
}

export function useListState() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const state = useMemo(() => parseListState(sp), [sp]);

  const update = useCallback(
    (patch: Partial<ListState>) => {
      const next = { ...parseListState(new URLSearchParams(window.location.search)), ...patch };
      const p = new URLSearchParams();
      if (next.query.trim()) p.set("q", next.query);
      if (next.minScore !== null) p.set("min", String(next.minScore));
      if (next.recommendation) p.set("rec", next.recommendation);
      if (next.maxDistanceKm !== null) p.set("dist", String(next.maxDistanceKm));
      if (next.sort !== "score") p.set("sort", next.sort);
      if (next.view !== "list") p.set("view", next.view);
      if (next.zone) p.set("zone", next.zone);
      const qs = p.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname],
  );

  const reset = useCallback(
    () => update({ query: "", minScore: null, recommendation: null, maxDistanceKm: null, zone: null }),
    [update],
  );

  return { state, update, reset, search: sp.toString() };
}
