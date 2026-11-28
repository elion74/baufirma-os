"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import type { ZoneId } from "@/modules/landing/client/scene/diorama";
import { useCompany } from "@/modules/auth/client/use-session";
import { useApiQuery } from "@/shared/api/hooks";
import type { Match } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Kpi } from "@/shared/ui/kpi";
import { PageHeader } from "@/shared/ui/page-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { BestProjects, BestProjectsSkeleton } from "./best-projects";
import { DioramaSlot } from "./diorama-slot";
import { NextSteps, RecommendationLine } from "./next-steps";
import {
  activeAcquisitionCount,
  overviewStats,
  summarySentence,
} from "./stats";
import { ZoneChips, ZoneList, ZonePreview } from "./zone-panel";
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

  const description =
    loading || company.isPending ? (
      <span className="bg-muted mt-1 inline-block h-4 w-[26rem] max-w-full animate-pulse rounded-md" />
    ) : failed ? (
      "Die Ausschreibungen konnten nicht geladen werden."
    ) : matchingRunning && matches.length === 0 ? (
      "Die Bewertung läuft – die ersten Ergebnisse erscheinen in Kürze."
    ) : (
      summarySentence({
        matches: stats.matches,
        top: stats.top,
        radiusKm: c?.searchRadiusKm ?? null,
        location: c?.location.label ?? null,
      })
    );

  const kpis: Array<{
    label: string;
    value: number | null | undefined;
    href: string;
    hint: string;
  }> = [
    {
      label: "Passende Ausschreibungen",
      value: loading ? null : stats.matches,
      href: "/opportunities",
      hint: "Alle passenden Ausschreibungen anzeigen",
    },
    {
      label: "Top-Treffer (Score ≥ 80)",
      value: loading ? null : stats.top,
      href: "/opportunities?min=80",
      hint: "Nur Top-Treffer anzeigen",
    },
    {
      label: "Fristen in 7 Tagen",
      value: loading ? null : stats.dueSoon,
      href: "/opportunities?sort=deadline",
      hint: "Nach Frist sortiert anzeigen",
    },
    {
      label: "In Akquise",
      href: "/acquisition",
      hint: "Akquise öffnen",
      value: acquisition.isPending
        ? null
        : acquisition.isError
          ? undefined
          : activeAcquisitionCount(acquisition.data),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1320px] px-6 pt-8 pb-16 lg:px-10 lg:pt-10 2xl:max-w-[1440px]">
      <PageHeader
        title={
          company.isPending ? (
            <Skeleton className="h-8 w-72" />
          ) : (
            (c?.name ?? "Übersicht")
          )
        }
        description={description}
      />

      {failed ? (
        <ErrorState onRetry={() => list.refetch()} retrying={list.isFetching} />
      ) : empty ? (
        <EmptyState running={matchingRunning} />
      ) : (
        <>
          {/* Kennzahlen – kompakt, ruhig */}
          <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 lg:mt-8 lg:gap-x-10">
            {kpis.map((k) =>
              k.value === null ? (
                <div key={k.label} className="min-w-0">
                  <Skeleton className="h-6 w-12" />
                  <Skeleton className="mt-2.5 h-3 w-28" />
                </div>
              ) : (
                <Link
                  key={k.label}
                  href={k.href}
                  title={k.hint}
                  className="group hover:bg-muted/60 focus-visible:ring-ring/50 -m-2 min-w-0 rounded-lg p-2 transition-colors duration-150 outline-none focus-visible:ring-[3px]"
                >
                  <Kpi
                    size="sm"
                    value={k.value ?? null}
                    label={
                      <span className="group-hover:text-foreground inline-flex items-center gap-1 transition-colors">
                        {k.label}
                        <ArrowRight
                          className="size-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </span>
                    }
                  />
                </Link>
              ),
            )}
          </div>

          {/* Mobil/Tablet: Handlungssatz direkt unter den Kennzahlen */}
          {!loading && (
            <RecommendationLine matches={matches} className="mt-5 lg:hidden" />
          )}

          {/* 3D-Welt – visuelles Zentrum */}
          <section
            aria-label="3D-Welt nach Leistungsbereich"
            className="mt-6 lg:mt-8"
          >
            <div className="-mx-6 overflow-hidden border-y sm:mx-0 sm:rounded-xl sm:border lg:grid lg:grid-cols-[minmax(0,1fr)_320px]">
              <DioramaSlot
                highlights={highlights}
                selectedZone={zone}
                onZoneSelect={setZone}
                className="aspect-[4/3] sm:aspect-[16/9] lg:aspect-auto lg:h-[560px] 2xl:h-[640px]"
              />

              {/* Bereichs-Panel (Desktop) – direkt im 3D-Rahmen */}
              <aside
                aria-label="Leistungsbereiche"
                className="bg-card hidden min-h-0 flex-col border-l lg:flex lg:h-[560px] 2xl:h-[640px]"
              >
                <div className="flex items-baseline justify-between px-5 pt-5 pb-3">
                  <h2 className="text-base font-semibold">Leistungsbereiche</h2>
                  <span className="text-muted-foreground text-xs">Treffer</span>
                </div>
                <div className="px-2.5">
                  {loading ? (
                    <div className="flex flex-col gap-2 px-2.5">
                      {Array.from({ length: 5 }, (_, i) => (
                        <Skeleton key={i} className="h-7 w-full" />
                      ))}
                    </div>
                  ) : (
                    <ZoneList
                      highlights={highlights}
                      selected={zone}
                      onSelect={setZone}
                    />
                  )}
                </div>
                <div className="mt-3 min-h-0 flex-1 overflow-y-auto border-t px-2.5">
                  {zone ? (
                    <ZonePreview
                      bare
                      zone={zone}
                      matches={zoneMatches}
                      onClose={() => setZone(null)}
                    />
                  ) : (
                    !loading && <NextSteps matches={matches} />
                  )}
                </div>
              </aside>
            </div>
            <p className="text-muted-foreground mt-2.5 text-xs">
              Illustrative 3D-Welt – keine geografisch exakte Darstellung.
            </p>

            {/* Mobil/Tablet: Chips + Vorschau unter der Szene */}
            <div className="mt-5 flex flex-col gap-4 lg:hidden">
              {loading ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <ZoneChips
                  highlights={highlights}
                  selected={zone}
                  onSelect={setZone}
                />
              )}
              {zone && (
                <ZonePreview
                  zone={zone}
                  matches={zoneMatches}
                  onClose={() => setZone(null)}
                />
              )}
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
        <Button asChild size="lg" className="mt-6 px-4">
          <Link href="/opportunities">
            Zu den Ausschreibungen
            <ArrowRight strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </Button>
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
      <Button
        variant="outline"
        size="lg"
        onClick={onRetry}
        disabled={retrying}
        className="mt-5 px-4"
      >
        <RotateCcw
          className={cn(retrying && "animate-spin")}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        Erneut versuchen
      </Button>
    </section>
  );
}
