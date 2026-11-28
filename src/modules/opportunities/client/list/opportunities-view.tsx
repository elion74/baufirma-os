"use client";

import { List, Map as MapIcon, RotateCcw, X } from "lucide-react";
import { ZONE_LABEL } from "@/modules/landing/client/scene/diorama";
import { zoneOfMatch } from "@/modules/overview/client/zones";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { useCompany } from "@/modules/auth/client/use-session";
import { useApiQuery } from "@/shared/api/hooks";
import type { Match } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { btnPrimary, btnSecondary } from "../ui/controls";
import { FilterBar } from "./filter-bar";
import { FirstRunPanel, PipelineMenu } from "./first-run";
import { ImportStatus, SummaryLine } from "./list-header";
import { MapSlot } from "./map-slot";
import { MatchRow, MatchRowSkeleton, ROW_GRID } from "./match-row";
import { Segmented } from "./segmented";
import { activeFilterCount, toMatchFilters, useListState } from "./use-match-filters";

export function detailHref(matchId: string, listSearch: string) {
  return listSearch
    ? `/opportunities/${encodeURIComponent(matchId)}?back=${encodeURIComponent(listSearch)}`
    : `/opportunities/${encodeURIComponent(matchId)}`;
}

function ColumnHeader() {
  return (
    <div
      className={cn("text-muted-foreground hidden px-4 pb-2 text-xs font-medium", ROW_GRID)}
      aria-hidden="true"
    >
      <span>Score</span>
      <span>Ausschreibung</span>
      <span>Entfernung</span>
      <span>Frist</span>
      <span className="hidden xl:block">Empfehlung</span>
    </div>
  );
}

function ListMessage({ title, body, action }: { title: string; body: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-[280px] items-center justify-center px-6 py-14">
      <div className="max-w-md text-center">
        <p className="text-foreground text-lg font-semibold tracking-tight">{title}</p>
        <div className="text-muted-foreground mt-2 text-[0.9375rem] leading-relaxed">{body}</div>
        {action && <div className="mt-5 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}

export function OpportunitiesView() {
  const router = useRouter();
  const { state, update, reset, search } = useListState();
  const filters = useMemo(() => toMatchFilters(state), [state]);
  const company = useCompany();
  const radiusKm = company.data?.searchRadiusKm ?? null;

  const list = useApiQuery("opportunities.listMatches", filters, {
    placeholderData: (prev) => prev,
    refetchInterval: (q) => (q.state.data?.matching.status === "running" ? 2000 : false),
  });
  // Ungefilterte Gesamtmenge für die Zählzeile (gleicher Cache-Key wie die Standardansicht).
  const all = useApiQuery("opportunities.listMatches", { sort: "score" });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    const keys = ["ArrowDown", "ArrowUp", "j", "k", "Home", "End"];
    if (!keys.includes(e.key)) return;
    const rows = Array.from(listRef.current?.querySelectorAll<HTMLAnchorElement>("[data-row-index]") ?? []);
    if (!rows.length) return;
    const cur = rows.indexOf(document.activeElement as HTMLAnchorElement);
    let next = cur;
    if (e.key === "ArrowDown" || e.key === "j") next = Math.min(rows.length - 1, cur + 1);
    if (e.key === "ArrowUp" || e.key === "k") next = Math.max(0, cur - 1);
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = rows.length - 1;
    e.preventDefault();
    rows[next]?.focus();
  }, []);

  const zone = state.zone;
  const items: Match[] = useMemo(() => {
    const all = list.data?.items ?? [];
    return zone ? all.filter((m) => zoneOfMatch(m) === zone) : all;
  }, [list.data, zone]);
  const total = list.data?.total ?? null;
  const isMap = state.view === "map";
  const filtered = activeFilterCount(state) > 0;
  const showSkeleton = list.isPending;
  // Live-Betrieb: ohne Import + Matching gibt es keine Treffer → Erstlauf-Panel statt Leerzustand.
  const firstRun = !!list.data && list.data.total === 0 && list.data.matching.status !== "done";

  const body = (compact: boolean) => {
    if (list.isError && !list.data) {
      return (
        <ListMessage
          title="Liste konnte nicht geladen werden"
          body={<>Der Server hat nicht geantwortet. Ihre Filter bleiben erhalten.</>}
          action={
            <button type="button" onClick={() => list.refetch()} disabled={list.isFetching} className={btnPrimary}>
              <RotateCcw className={cn("size-3.5", list.isFetching && "animate-spin")} aria-hidden="true" />
              Erneut versuchen
            </button>
          }
        />
      );
    }
    if (showSkeleton) {
      return (
        <ul aria-busy="true" aria-label="Ausschreibungen werden geladen" className="divide-border divide-y">
          {Array.from({ length: 8 }, (_, i) => (
            <MatchRowSkeleton key={i} compact={compact} />
          ))}
        </ul>
      );
    }
    if (total === 0) {
      return (
        <ListMessage
          title="Noch keine passenden Ausschreibungen"
          body={
            <>
              Für Ihr Leistungsprofil liegen aktuell keine Bekanntmachungen vor. Der TED-Import läuft regelmäßig, neue
              Ausschreibungen erscheinen hier automatisch.
            </>
          }
        />
      );
    }
    if (items.length === 0) {
      return (
        <ListMessage
          title="Keine Treffer mit diesen Filtern"
          body={<>Lockern Sie Relevanz oder Entfernung, um mehr Ausschreibungen zu sehen.</>}
          action={
            filtered ? (
              <button type="button" onClick={reset} className={btnSecondary}>
                Filter zurücksetzen
              </button>
            ) : undefined
          }
        />
      );
    }
    return (
      <ul
        ref={listRef}
        onKeyDown={onKeyDown}
        aria-label="Ausschreibungen"
        className={cn(
          "divide-border divide-y transition-opacity duration-200",
          list.isFetching && list.isPlaceholderData && "opacity-60",
        )}
      >
        {items.map((m, i) => (
          <MatchRow
            key={m.id}
            match={m}
            index={i}
            compact={compact}
            href={detailHref(m.id, search)}
            selected={isMap && selectedId === m.id}
            onHover={isMap ? setSelectedId : undefined}
          />
        ))}
      </ul>
    );
  };

  const viewToggle = (
    <Segmented
      label="Ansicht"
      options={[
        { value: "list", label: "Liste" },
        { value: "map", label: "Karte" },
      ]}
      value={state.view}
      onChange={(v) => update({ view: v as "list" | "map" })}
    />
  );

  return (
    <div className={cn("mx-auto w-full", isMap ? "max-w-[1560px]" : "max-w-[1200px]")}>
      {/* Seitenkopf */}
      <header className={cn("px-4 pt-6 pb-5 md:px-8 lg:block lg:pt-10", isMap && !firstRun && "hidden")}>
        <div className="flex items-start justify-between gap-x-6">
          <div className="min-w-0 flex-1">
            <h1 className="text-foreground text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] lg:text-[2rem]">
              Ausschreibungen
            </h1>
            <div className="mt-1.5">
              <SummaryLine all={all.data?.items} shown={list.data ? items.length : null} filtered={filtered} loading={all.isPending} />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden lg:block">{viewToggle}</div>
            <PipelineMenu />
          </div>
        </div>
        <div className="mt-3 hidden sm:block">
          <ImportStatus
            lastImport={list.data?.lastImport ?? null}
            matching={list.data?.matching ?? null}
            unavailable={list.isError && !list.data}
          />
        </div>
        {list.data?.matching.status === "running" && (
          <p className="bg-brand-50 text-foreground mt-4 flex items-center gap-2 rounded-md px-3 py-2 text-[0.8125rem]">
            <span className="bg-brand size-1.5 animate-pulse rounded-full" aria-hidden="true" />
            Matching läuft. Neue Bewertungen erscheinen laufend.
          </p>
        )}
      </header>

      {firstRun && list.data ? (
        <div className="px-4 pb-10 md:px-8">
          <FirstRunPanel lastImport={list.data.lastImport} matchingState={list.data.matching} />
        </div>
      ) : (
        <>
          {/* Filterleiste */}
          <div
            className={cn(
              "bg-background/95 border-border sticky top-12 z-20 border-b px-4 py-3 backdrop-blur-sm md:px-8 lg:top-0",
              !isMap && "lg:border-b-0",
            )}
          >
            <FilterBar
              state={state}
              update={update}
              reset={reset}
              radiusKm={radiusKm}
              resultCount={list.data ? items.length : null}
              zoneChip={
                zone ? (
                  <button
                    type="button"
                    onClick={() => update({ zone: null })}
                    className="bg-brand-50 text-brand hover:bg-brand-100 inline-flex h-8 shrink-0 items-center whitespace-nowrap gap-1.5 rounded-full pr-2 pl-3 text-[0.8125rem] font-medium transition-colors"
                    aria-label={`Filter Bereich ${ZONE_LABEL[zone]} entfernen`}
                  >
                    Bereich: {ZONE_LABEL[zone]}
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                ) : undefined
              }
              mobileExtra={
                <button
                  type="button"
                  onClick={() => update({ view: isMap ? "list" : "map" })}
                  className={cn(btnSecondary, "h-9")}
                  aria-pressed={isMap}
                >
                  {isMap ? (
                    <List className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <MapIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  {isMap ? "Liste" : "Karte"}
                </button>
              }
            />
          </div>

          {!isMap ? (
            <section aria-label="Trefferliste" className="px-1 pt-2 pb-12 md:px-4 lg:pt-4">
              <ColumnHeader />
              <div className="border-border md:border-t">{body(false)}</div>
              {items.length > 0 && (
                <p className="text-muted-foreground hidden px-4 pt-4 text-xs lg:block">
                  Pfeiltasten zum Navigieren, Enter zum Öffnen. Bewertungen sind KI-gestützt und vorläufig.
                </p>
              )}
            </section>
          ) : (
            <section
              aria-label="Karte und Trefferliste"
              className="lg:grid lg:grid-cols-[minmax(360px,440px)_1fr] lg:gap-4 lg:px-8 lg:pt-4 lg:pb-8"
            >
              <div className="hidden lg:block lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-y-auto lg:pr-1">
                {body(true)}
              </div>
              <div className="h-[calc(100dvh-3rem-7.25rem-4rem-env(safe-area-inset-bottom))] overflow-hidden lg:sticky lg:top-[4.75rem] lg:h-[calc(100dvh-5.5rem)] lg:rounded-lg lg:border lg:border-border">
                {company.data ? (
                  <MapSlot
                    matches={items}
                    company={company.data}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onOpen={(id) => router.push(detailHref(id, search))}
                    className="h-full"
                  />
                ) : null}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
