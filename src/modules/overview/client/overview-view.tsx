"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import type { ZoneId } from "@/modules/landing/client/scene/diorama";
import { useCompany } from "@/modules/auth/client/use-session";
import { useApiQuery } from "@/shared/api/hooks";
import type { Match } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/skeleton";
import { BestProjects, BestProjectsSkeleton } from "./best-projects";
import { DioramaSlot } from "./diorama-slot";
import {
  activeAcquisitionCount,
  overviewStats,
  summarySentence,
} from "./stats";
import { CountUp } from "./ui/count-up";
import { ZoneLegend, ZonePreview } from "./zone-panel";
import { byScoreDesc, highlightsFromMatches, matchesInZone } from "./zones";

const MATCH_INPUT = { sort: "score" } as const;

export function OverviewView() {
  const company = useCompany();
  const list = useApiQuery("opportunities.listMatches", MATCH_INPUT);
  const acquisition = useApiQuery("acquisition.list", undefined);
  const [zone, setZone] = useState<ZoneId | null>(null);

  const matches: Match[] = useMemo(
    () => [...(list.data?.items ?? [])].sort(byScoreDesc),
    [list.data],
  );
  const stats = useMemo(() => overviewStats(matches), [matches]);
  const highlights = useMemo(() => highlightsFromMatches(matches), [matches]);
  const zoneMatches = useMemo(
    () => (zone ? matchesInZone(matches, zone) : []),
    [matches, zone],
  );

  const c = company.data ?? null;
  const loading = list.isPending;
  const failed = list.isError && !list.data;
  const empty = !!list.data && matches.length === 0;
  const matchingRunning = list.data?.matching.status === "running";

  return (
    <div className="mx-auto w-full max-w-[1240px] 2xl:max-w-[1360px] px-6 pt-8 pb-16 lg:px-10 lg:pt-10">
      {/* Kopf */}
      <header className="max-w-3xl">
        {company.isPending ? (
          <Skeleton className="h-8 w-72" />
        ) : (
          <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-balance lg:text-[2rem]">
            {c?.name ?? "Übersicht"}
          </h1>
        )}
        <div className="mt-2 min-h-6">
          {loading || company.isPending ? (
            <Skeleton className="mt-1 h-4 w-[26rem] max-w-full" />
          ) : failed ? (
            <p className="text-muted-foreground text-[0.9375rem]">
              Die Ausschreibungen konnten nicht geladen werden.
            </p>
          ) : (
            <p className="text-muted-foreground text-[0.9375rem] leading-relaxed text-pretty">
              {matchingRunning && matches.length === 0
                ? "Die Bewertung läuft – die ersten Ergebnisse erscheinen in Kürze."
                : summarySentence({
                    matches: stats.matches,
                    top: stats.top,
                    radiusKm: c?.searchRadiusKm ?? null,
                    location: c?.location.label ?? null,
                  })}
            </p>
          )}
        </div>
      </header>

      {failed ? (
        <ErrorState onRetry={() => list.refetch()} retrying={list.isFetching} />
      ) : empty ? (
        <EmptyState running={matchingRunning} />
      ) : (
        <>
          {/* Kennzahlen */}
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 border-t pt-6 lg:mt-10 md:grid-cols-4 lg:gap-x-10">
            <Kpi
              label="Passende Ausschreibungen"
              value={loading ? null : stats.matches}
            />
            <Kpi
              label="Top-Treffer (Score ≥ 80)"
              value={loading ? null : stats.top}
            />
            <Kpi
              label="Fristen in den nächsten 7 Tagen"
              value={loading ? null : stats.dueSoon}
            />
            <Kpi
              label="In Akquise"
              value={
                acquisition.isPending
                  ? null
                  : acquisition.isError
                    ? undefined
                    : activeAcquisitionCount(acquisition.data)
              }
            />
          </dl>

          {/* 3D-Welt + Bereiche */}
          <section aria-labelledby="ov-world" className="mt-10 lg:mt-12">
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2
                id="ov-world"
                className="text-xl font-semibold tracking-[-0.01em]"
              >
                Nach Leistungsbereich
              </h2>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
              <figure className="m-0 min-w-0">
                <DioramaSlot
                  highlights={highlights}
                  selectedZone={zone}
                  onZoneSelect={setZone}
                />
                <figcaption className="text-muted-foreground mt-2.5 text-xs">
                  Illustrative 3D-Welt – keine geografisch exakte Darstellung.
                </figcaption>
              </figure>

              <div className="flex min-w-0 flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-6 lg:flex lg:flex-col lg:items-stretch lg:gap-4">
                {loading ? (
                  <div className="flex flex-col gap-2 px-1">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Skeleton key={i} className="h-8 w-full" />
                    ))}
                  </div>
                ) : (
                  <ZoneLegend
                    highlights={highlights}
                    selected={zone}
                    onSelect={setZone}
                  />
                )}
                {zone ? (
                  <ZonePreview
                    zone={zone}
                    matches={zoneMatches}
                    onClose={() => setZone(null)}
                  />
                ) : (
                  !loading && (
                    <p className="text-muted-foreground px-3 text-[0.8125rem] leading-relaxed">
                      Wählen Sie einen Bereich – hier oder direkt in der 3D-Welt
                      –, um die passenden Ausschreibungen zu sehen.
                    </p>
                  )
                )}
              </div>
            </div>
          </section>

          {/* Beste Projekte */}
          <section aria-labelledby="ov-best" className="mt-12 lg:mt-14">
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2
                id="ov-best"
                className="text-xl font-semibold tracking-[-0.01em]"
              >
                Beste Projekte
              </h2>
              <Link
                href="/opportunities"
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
              >
                Alle anzeigen
                <ArrowRight
                  className="size-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            </div>
            {loading ? (
              <BestProjectsSkeleton />
            ) : (
              <BestProjects matches={matches.slice(0, 5)} />
            )}
          </section>
        </>
      )}
    </div>
  );
}

/** value: null = lädt, undefined = nicht verfügbar */
function Kpi({
  label,
  value,
}: {
  label: string;
  value: number | null | undefined;
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-muted-foreground order-2 mt-2 text-[0.8125rem] leading-snug">
        {label}
      </dt>
      <dd className="order-1 text-[2rem] leading-none font-semibold tracking-[-0.02em] tabular-nums lg:text-[2.5rem]">
        {value === null ? (
          <Skeleton className="h-8 w-14 lg:h-10" />
        ) : value === undefined ? (
          <span className="text-muted-foreground" title="Nicht verfügbar">
            –
          </span>
        ) : (
          <CountUp value={value} />
        )}
      </dd>
    </div>
  );
}

function EmptyState({ running }: { running: boolean }) {
  return (
    <section className="bg-card mt-10 rounded-lg border px-6 py-10 sm:px-10 sm:py-14">
      <div className="max-w-lg">
        <h2 className="text-xl font-semibold tracking-[-0.01em]">
          {running ? "Die Bewertung läuft" : "Noch keine Ergebnisse"}
        </h2>
        <p className="text-muted-foreground mt-2 text-[0.9375rem] leading-relaxed">
          {running
            ? "Foresight prüft gerade die importierten Ausschreibungen gegen Ihr Profil. Den Fortschritt sehen Sie unter Ausschreibungen."
            : "Für Ihr Profil wurden noch keine Ausschreibungen bewertet. Starten Sie den Import und die Bewertung unter Ausschreibungen – danach erscheint hier Ihre Übersicht."}
        </p>
        <Link
          href="/opportunities"
          className="bg-primary text-primary-foreground hover:bg-primary/85 mt-6 inline-flex h-9 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors"
        >
          Zu den Ausschreibungen
          <ArrowRight
            className="size-4"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </Link>
      </div>
    </section>
  );
}

function ErrorState({
  onRetry,
  retrying,
}: {
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <section
      role="alert"
      className="bg-card mt-10 rounded-lg border px-6 py-10 sm:px-10"
    >
      <h2 className="text-base font-semibold">
        Übersicht konnte nicht geladen werden
      </h2>
      <p className="text-muted-foreground mt-1.5 text-[0.9375rem]">
        Der Server hat nicht geantwortet. Bitte versuchen Sie es erneut.
      </p>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="hover:bg-muted mt-5 inline-flex h-9 items-center gap-2 rounded-md border px-4 text-sm font-medium transition-colors disabled:opacity-60"
      >
        <RotateCcw
          className={cn("size-3.5", retrying && "animate-spin")}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        Erneut versuchen
      </button>
    </section>
  );
}
