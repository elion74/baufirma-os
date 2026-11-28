"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { Kpi } from "@/shared/ui/kpi";
import type { CompanyProfile, Match } from "@/shared/view-models";
import { RadiusSlider } from "../components/radius-slider";
import { LocalNote, Row } from "./parts";
import type { RadiusPoint } from "./radius-map";

const RadiusMap = dynamic(() => import("./radius-map"), {
  ssr: false,
  loading: () => (
    <div className="bg-muted grid h-full w-full place-items-center">
      <span className="text-muted-foreground animate-pulse text-sm">Karte wird geladen …</span>
    </div>
  ),
});

/** Ab diesem Score gilt eine Ausschreibung als fachlich passend. */
export const FIT_SCORE = 60;

type Props = {
  profile: CompanyProfile;
  radius: number;
  onRadius: (km: number) => void;
  matches: Match[] | null;
  matchesLoading: boolean;
  /** Ort im Entwurf geändert – Karte zeigt noch den gespeicherten Standort */
  locationChanged: boolean;
  localOnly: boolean;
};

export function RadiusSection({ profile, radius, onRadius, matches, matchesLoading, locationChanged, localOnly }: Props) {
  const center = profile.location.point;

  const points = useMemo<RadiusPoint[]>(
    () =>
      (matches ?? []).flatMap((m) =>
        m.tender.point && m.distanceKm !== null
          ? [{ id: m.id, point: m.tender.point, distanceKm: m.distanceKm, fit: (m.score ?? -1) >= FIT_SCORE }]
          : [],
      ),
    [matches],
  );

  const stats = useMemo(() => {
    const list = matches ?? [];
    const known = list.filter((m) => m.distanceKm !== null);
    const inside = known.filter((m) => m.distanceKm! <= radius);
    return {
      inside: inside.length,
      fit: inside.filter((m) => (m.score ?? -1) >= FIT_SCORE).length,
      outside: known.length - inside.length,
      unknown: list.length - known.length,
    };
  }, [matches, radius]);

  return (
    <>
      {center ? (
        <div className="relative h-[280px] overflow-hidden rounded-t-lg sm:h-[360px]">
          <RadiusMap center={center} radiusKm={radius} points={points} label={profile.location.label} />
          <Legend />
        </div>
      ) : (
        <Row>
          <div className="bg-muted rounded-md px-4 py-5" role="note">
            <p className="text-sm font-medium">Kein Standortpunkt bekannt</p>
            <p className="text-muted-foreground mt-1 max-w-[56ch] text-[0.8125rem] leading-[1.5]">
              Für „{profile.location.label || "Ihren Ort"}“ liegen keine Koordinaten vor. Ohne Standort können wir den
              Umkreis nicht auf der Karte zeigen und keine Entfernungen berechnen. Der Radius wird trotzdem gespeichert.
            </p>
          </div>
        </Row>
      )}

      <Row>
        <div className="mb-1 flex items-baseline justify-between gap-3">
          <label htmlFor="s-radius" className="text-[0.8125rem] font-medium">
            Suchradius um {profile.location.label || "Ihren Standort"}
          </label>
          <output htmlFor="s-radius" className="text-[0.9375rem] font-semibold tabular-nums" aria-live="polite">
            {radius} km
          </output>
        </div>
        <RadiusSlider id="s-radius" value={radius} onChange={onRadius} />
        {(locationChanged || localOnly) && (
          <p className="text-muted-foreground mt-2 text-[0.8125rem] leading-[1.5]">
            {locationChanged && "Die Karte zeigt noch den gespeicherten Standort. "}
            {localOnly && <LocalNote />}
          </p>
        )}
      </Row>

      {center && (
        <Row>
          {matchesLoading ? (
            <p className="text-muted-foreground text-sm" aria-busy="true">
              Ausschreibungen werden gezählt …
            </p>
          ) : matches === null ? (
            <p className="text-muted-foreground text-sm">Ausschreibungen konnten nicht geladen werden.</p>
          ) : (
            <div aria-live="polite">
              <div className="grid grid-cols-2 gap-6 sm:max-w-xl">
                <Kpi value={stats.inside} label={stats.inside === 1 ? "Ausschreibung im Radius" : "Ausschreibungen im Radius"} />
                <Kpi value={stats.fit} label={`davon fachlich passend (Score ≥ ${FIT_SCORE})`} />
              </div>
              <p className="text-muted-foreground mt-4 text-[0.8125rem] tabular-nums">
                {stats.outside} außerhalb
                {stats.unknown > 0 && ` · ${stats.unknown} ohne bekannten Leistungsort`}
                {" · "}Grundlage: aktuelle Bewertungen
              </p>
            </div>
          )}
        </Row>
      )}
    </>
  );
}

function Legend() {
  const item = (color: string, label: string, small?: boolean) => (
    <span className="flex items-center gap-1.5">
      <span className={small ? "size-1.5 rounded-full" : "size-2.5 rounded-full"} style={{ background: color }} aria-hidden />
      <span className="text-foreground/80">{label}</span>
    </span>
  );
  return (
    <div
      className="border-border text-muted-foreground pointer-events-none absolute top-3 left-3 flex h-8 items-center gap-3 rounded-md border bg-[color-mix(in_srgb,var(--card)_94%,transparent)] px-3 text-xs"
      aria-hidden
    >
      {item("#1F5FBF", "passend")}
      {item("#6E6E69", "weitere")}
      {item("#C4C4C0", "außerhalb", true)}
    </div>
  );
}
