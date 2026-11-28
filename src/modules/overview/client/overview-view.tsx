"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, RotateCcw, Settings2 } from "lucide-react";
import type { ZoneId } from "@/modules/landing/client/scene/diorama";
import { useCompany } from "@/modules/auth/client/use-session";
import { usePipeline } from "@/modules/company/client/use-pipeline";
import { useApiQuery } from "@/shared/api/hooks";
import { keys, readJson, writeJson } from "@/shared/api/live/storage";
import { CATEGORY_LABEL, CATEGORY_IDS, categoriesOfServices, type CategoryId } from "@/shared/categories";
import type { Match } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Kpi } from "@/shared/ui/kpi";
import { PageHeader } from "@/shared/ui/page-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { BestProjects, BestProjectsSkeleton } from "./best-projects";
import { DioramaSlot } from "./diorama-slot";
import { NextSteps, RecommendationLine } from "./next-steps";
import { PipelineCard, PipelineInline } from "./pipeline-card";
import {
  activeAcquisitionCount,
  isRelevant,
  overviewStats,
  summarySentence,
} from "./stats";
import { OutsideNote, ZoneChips, ZoneList, ZonePreview } from "./zone-panel";
import { byScoreDesc, categoryStats, matchesInZone } from "./zones";

const MATCH_INPUT = { sort: "score" } as const;

export function OverviewView() {
  const company = useCompany();
  const pipe = usePipeline(company.data?.companyId ?? null);
  const pipelineActive = !!pipe.status?.active || pipe.start.isPending;
  // Während der Bewertung erscheinen Treffer laufend – nur dann pollen
  const list = useApiQuery("opportunities.listMatches", MATCH_INPUT, {
    refetchInterval: pipelineActive ? 3000 : false,
  });
  const acquisition = useApiQuery("acquisition.list", undefined);
  const [zone, setZone] = useState<ZoneId | null>(null);

  const matches: Match[] = useMemo(
    () => [...(list.data?.items ?? [])].sort(byScoreDesc),
    [list.data],
  );
  const stats = useMemo(() => overviewStats(matches), [matches]);
  // „Treffer“ in Bereichen und 3D-Welt = passende Ausschreibungen (Score ≥ 60)
  const relevant = useMemo(() => matches.filter(isRelevant), [matches]);
  const c = company.data ?? null;
  // Einzige Quelle: Leistungen des Unternehmens → Baukategorien (src/shared/categories.ts)
  const servicesKey = c ? JSON.stringify(c.services) : null;
  const categories = useMemo<CategoryId[] | null>(
    () => (servicesKey === null ? null : categoriesOfServices(JSON.parse(servicesKey) as string[])),
    [servicesKey],
  );
  const previousCategories = usePreviousCategories(c?.companyId ?? null, categories);
  const { highlights, outside } = useMemo(
    () => categoryStats(relevant, categories ?? []),
    [relevant, categories],
  );
  const zoneMatches = useMemo(
    () => (zone ? matchesInZone(relevant, zone) : []),
    [relevant, zone],
  );

  const loading = list.isPending;
  const failed = list.isError && !list.data;
  const empty = !!list.data && matches.length === 0;
  const matchingRunning = list.data?.matching.status === "running" || pipelineActive;

  // Erststart: bestätigtes Profil ohne Treffer und ohne bisherigen Lauf → Import + Bewertung automatisch starten
  const autoStarted = useRef(false);
  const canAutoStart =
    !!c?.confirmed &&
    !!list.data &&
    list.data.total === 0 &&
    list.data.matching.status === "idle" &&
    !!pipe.status &&
    !pipe.status.active &&
    pipe.status.matching === "idle" &&
    !pipe.started;
  const startPipeline = pipe.start.mutate;
  useEffect(() => {
    if (!canAutoStart || autoStarted.current) return;
    autoStarted.current = true;
    startPipeline();
  }, [canAutoStart, startPipeline]);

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
        evaluated: stats.evaluated,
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
      href: "/opportunities?min=60",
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
      href: "/opportunities?min=60&sort=deadline",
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
      ) : (
        <>
          {empty ? (
            <PipelineCard
              className="mt-6 lg:mt-8"
              pipeline={pipe.status}
              found={matches.length}
              onStart={() => pipe.start.mutate({ forceImport: pipe.status?.import === "error" })}
              starting={pipe.start.isPending}
              startError={pipe.start.error?.message ?? null}
            />
          ) : (
          <>
          {pipelineActive && <PipelineInline found={matches.length} className="mt-4" />}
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
            <RecommendationLine matches={relevant} className="mt-5 lg:hidden" />
          )}
          </>
          )}

          {/* 3D-Welt – visuelles Zentrum */}
          {categories === null ? (
            <Skeleton className="mt-6 aspect-[4/3] w-full rounded-xl sm:aspect-[16/9] lg:mt-8 lg:aspect-auto lg:h-[560px] 2xl:h-[640px]" />
          ) : categories.length === 0 ? (
            <NoCategoriesState services={c?.services ?? []} />
          ) : (
          <section
            aria-label="3D-Welt nach Leistungsbereich"
            className="mt-6 lg:mt-8"
          >
            <div className="-mx-6 overflow-hidden border-y sm:mx-0 sm:rounded-xl sm:border lg:grid lg:grid-cols-[minmax(0,1fr)_320px]">
              <DioramaSlot
                categories={categories}
                previousCategories={previousCategories}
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
                  <h2 className="text-base font-semibold">Ihre Leistungsbereiche</h2>
                  <span className="text-muted-foreground text-xs">Treffer</span>
                </div>
                <div className="px-2.5">
                  {loading ? (
                    <div className="flex flex-col gap-2 px-2.5">
                      {categories.map((id) => (
                        <Skeleton key={id} className="h-7 w-full" />
                      ))}
                    </div>
                  ) : (
                    <>
                      <ZoneList
                        zones={categories}
                        highlights={highlights}
                        selected={zone}
                        onSelect={setZone}
                      />
                      <OutsideNote count={outside} className="px-2.5 pt-2.5" />
                    </>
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
                    !loading &&
                    (relevant.length ? (
                      <NextSteps matches={relevant} />
                    ) : (
                      <p className="text-muted-foreground px-2.5 py-4 text-sm leading-relaxed">
                        Noch keine Ausschreibung mit Score ab 60. Alle Bewertungen finden Sie unter{" "}
                        <Link href="/opportunities" className="text-foreground underline-offset-4 hover:underline">
                          Ausschreibungen
                        </Link>
                        .
                      </p>
                    ))
                  )}
                </div>
              </aside>
            </div>
            <p className="text-muted-foreground mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
              <span>Illustrative 3D-Welt Ihrer Leistungsbereiche – keine geografisch exakte Darstellung.</span>
              <Link href="/settings" className="hover:text-foreground inline-flex items-center gap-1 transition-colors">
                <Settings2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                Leistungen anpassen
              </Link>
            </p>

            {/* Mobil/Tablet: Chips + Vorschau unter der Szene */}
            <div className="mt-5 flex flex-col gap-4 lg:hidden">
              {loading ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <>
                  <ZoneChips
                    zones={categories}
                    highlights={highlights}
                    selected={zone}
                    onSelect={setZone}
                  />
                  <OutsideNote count={outside} className="-mt-1" />
                </>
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
          )}

          {/* Beste Projekte */}
          {!empty && (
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
          )}
        </>
      )}
    </div>
  );
}

/**
 * Zuletzt gezeigte Kategorien je Unternehmen (localStorage). Weicht der gespeicherte Stand ab
 * (z. B. nach einer Änderung in den Einstellungen), startet die 3D-Welt damit und animiert zur neuen Auswahl.
 */
function usePreviousCategories(companyId: string | null, categories: CategoryId[] | null) {
  const [previous, setPrevious] = useState<{ id: string; cats: CategoryId[] | null } | null>(null);
  if (companyId && previous?.id !== companyId) {
    const raw = readJson<unknown>(keys.dioramaCategories(companyId), null);
    const cats = Array.isArray(raw) ? CATEGORY_IDS.filter((id) => raw.includes(id)) : null;
    setPrevious({ id: companyId, cats });
  }
  const catsKey = categories?.join(",") ?? null;
  useEffect(() => {
    if (companyId && catsKey !== null) writeJson(keys.dioramaCategories(companyId), catsKey ? catsKey.split(",") : []);
  }, [companyId, catsKey]);
  return previous?.id === companyId ? previous.cats : null;
}

/** Leeres Profil: keine Leistung lässt sich einer Baukategorie zuordnen. */
function NoCategoriesState({ services }: { services: string[] }) {
  return (
    <section
      aria-labelledby="ov-nocat"
      className="bg-card mt-6 rounded-xl border px-6 py-8 sm:px-10 sm:py-10 lg:mt-8"
    >
      <div className="max-w-xl">
        <h2 id="ov-nocat" className="text-lg font-semibold tracking-[-0.01em]">
          Noch kein Leistungsbereich erkannt
        </h2>
        <p className="text-muted-foreground mt-2 text-[0.9375rem] leading-relaxed">
          Die 3D-Übersicht zeigt nur die Bereiche, die Ihr Unternehmen anbietet. Ihre Leistungen
          {services.length ? (
            <>
              {" "}
              (<span className="text-foreground">{services.join(", ")}</span>)
            </>
          ) : null}{" "}
          lassen sich keinem davon eindeutig zuordnen: {Object.values(CATEGORY_LABEL).join(", ")}.
        </p>
        <p className="text-muted-foreground mt-2 text-[0.9375rem] leading-relaxed">
          Ergänzen Sie in den Einstellungen z. B. „Straßenbau“ oder „Kanalbau“. Ihre Ausschreibungen
          finden Sie unabhängig davon weiter unten und unter Ausschreibungen.
        </p>
        <Button asChild variant="brand" size="lg" className="mt-6 px-4">
          <Link href="/settings">
            <Settings2 strokeWidth={1.75} aria-hidden="true" />
            Leistungen bearbeiten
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
