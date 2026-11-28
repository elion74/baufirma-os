"use client";

import { List, Map as MapIcon, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { useCompany } from "@/modules/auth/client/use-session";
import { useApiQuery } from "@/shared/api/hooks";
import type { Match } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { FilterBar } from "./filter-bar";
import { FirstRunPanel, PipelineMenu } from "./first-run";
import { ImportStatus, KpiRow } from "./list-header";
import { MapSlot } from "./map-slot";
import {
  MatchRow,
  MatchRowSkeleton,
  ROW_GRID,
  ROW_GRID_COMPACT,
} from "./match-row";
import { Segmented } from "./segmented";
import {
  activeFilterCount,
  toMatchFilters,
  useListState,
} from "./use-match-filters";

export function detailHref(matchId: string, listSearch: string) {
  return listSearch
    ? `/opportunities/${encodeURIComponent(matchId)}?back=${encodeURIComponent(listSearch)}`
    : `/opportunities/${encodeURIComponent(matchId)}`;
}

function ColumnHeader({ compact }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        "label-mono text-steel border-rule bg-paper hidden border-b px-5 py-2",
        compact ? ROW_GRID_COMPACT : ROW_GRID,
      )}
      aria-hidden="true"
    >
      <span>Score</span>
      <span>Ausschreibung · Auftraggeber</span>
      {compact ? (
        <span>Empfehlung</span>
      ) : (
        <>
          <span>Leistungsort</span>
          <span>Frist</span>
          <span>Empfehlung</span>
          <span>CPV</span>
        </>
      )}
    </div>
  );
}

function ListMessage({
  code,
  title,
  body,
  action,
}: {
  code: string;
  title: string;
  body: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-plan-grid border-rule flex min-h-[320px] items-center justify-center border-t px-6 py-14">
      <div className="bg-paper border-rule max-w-md border px-6 py-5 text-center">
        <p className="label-mono text-steel">{code}</p>
        <p className="font-display mt-1.5 text-2xl font-semibold">{title}</p>
        <div className="text-ink-2 mt-2 text-sm leading-relaxed">{body}</div>
        {action && <div className="mt-4 flex justify-center">{action}</div>}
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
    refetchInterval: (q) =>
      q.state.data?.matching.status === "running" ? 2000 : false,
  });
  // Ungefilterte Gesamtmenge für Kennzahlen (gleicher Cache-Key wie die Standardansicht).
  const all = useApiQuery("opportunities.listMatches", { sort: "score" });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    const keys = ["ArrowDown", "ArrowUp", "j", "k", "Home", "End"];
    if (!keys.includes(e.key)) return;
    const rows = Array.from(
      listRef.current?.querySelectorAll<HTMLAnchorElement>(
        "[data-row-index]",
      ) ?? [],
    );
    if (!rows.length) return;
    const cur = rows.indexOf(document.activeElement as HTMLAnchorElement);
    let next = cur;
    if (e.key === "ArrowDown" || e.key === "j")
      next = Math.min(rows.length - 1, cur + 1);
    if (e.key === "ArrowUp" || e.key === "k") next = Math.max(0, cur - 1);
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = rows.length - 1;
    e.preventDefault();
    rows[next]?.focus();
  }, []);

  const items: Match[] = list.data?.items ?? [];
  const total = list.data?.total ?? null;
  const isMap = state.view === "map";
  const filtered = activeFilterCount(state) > 0;
  const showSkeleton = list.isPending;
  // Live-Betrieb: ohne Import + Matching gibt es keine Treffer → Erstlauf-Panel statt Leerzustand.
  const firstRun =
    !!list.data &&
    list.data.total === 0 &&
    list.data.matching.status !== "done";

  const body = (compact: boolean) => {
    if (list.isError && !list.data) {
      return (
        <ListMessage
          code="FEHLER · 500"
          title="Liste konnte nicht geladen werden"
          body={
            <>Der Server hat nicht geantwortet. Ihre Filter bleiben erhalten.</>
          }
          action={
            <button
              type="button"
              onClick={() => list.refetch()}
              disabled={list.isFetching}
              className="bg-ink text-paper inline-flex h-9 items-center gap-2 rounded-[3px] px-4 text-sm font-medium disabled:opacity-60"
            >
              <RotateCcw
                className={cn("size-3.5", list.isFetching && "animate-spin")}
                aria-hidden="true"
              />
              Erneut versuchen
            </button>
          }
        />
      );
    }
    if (showSkeleton) {
      return (
        <ul
          aria-busy="true"
          aria-label="Ausschreibungen werden geladen"
          className="divide-rule divide-y"
        >
          {Array.from({ length: 8 }, (_, i) => (
            <MatchRowSkeleton key={i} compact={compact} />
          ))}
        </ul>
      );
    }
    if (total === 0) {
      return (
        <ListMessage
          code="LEER · 0 AUSSCHREIBUNGEN"
          title="Noch keine passenden Ausschreibungen"
          body={
            <>
              Für Ihr Leistungsprofil liegen aktuell keine Bekanntmachungen vor.
              Der TED-Import läuft regelmäßig – neue Ausschreibungen erscheinen
              hier automatisch.
            </>
          }
        />
      );
    }
    if (items.length === 0) {
      return (
        <ListMessage
          code={`0 VON ${total ?? "?"}`}
          title="Keine Treffer mit diesen Filtern"
          body={
            <>
              Die Filter sind zu eng gesetzt. Lockern Sie Mindest-Score oder
              Entfernung.
            </>
          }
          action={
            filtered ? (
              <button
                type="button"
                onClick={reset}
                className="bg-ink text-paper inline-flex h-9 items-center rounded-[3px] px-4 text-sm font-medium"
              >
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
          "divide-rule divide-y transition-opacity",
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
    <div className="mx-auto w-full max-w-[1560px]">
      {/* Kopf */}
      <header
        className={cn(
          "px-4 pt-5 pb-4 lg:block lg:px-8 lg:pt-7",
          isMap && !firstRun && "hidden",
        )}
      >
        <div className="flex items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <p className="label-mono text-steel">01 · Chancen</p>
            <h1 className="font-display mt-1 text-[2rem] leading-none font-semibold tracking-tight lg:text-[2.5rem]">
              Ausschreibungen
              <span className="text-steel ml-3 align-baseline font-mono text-sm font-normal tracking-normal">
                {total === null
                  ? "…"
                  : filtered
                    ? `${items.length} von ${total}`
                    : `${total} Treffer`}
              </span>
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden md:block">
              <ImportStatus
                lastImport={list.data?.lastImport ?? null}
                matching={list.data?.matching ?? null}
                unavailable={list.isError && !list.data}
              />
            </div>
            <div className="hidden lg:block">{viewToggle}</div>
            <PipelineMenu />
          </div>
        </div>
        <div className="mt-2 md:hidden">
          <ImportStatus
            lastImport={list.data?.lastImport ?? null}
            matching={list.data?.matching ?? null}
            unavailable={list.isError && !list.data}
          />
        </div>
        {list.data?.matching.status === "running" && (
          <p className="border-mark-ink/40 bg-mark/[0.05] text-ink-2 mt-3 border px-3 py-2 font-mono text-xs">
            Matching läuft – neue Bewertungen erscheinen laufend.
          </p>
        )}
        <div className={cn("mt-4", firstRun && "hidden")}>
          <KpiRow
            all={all.data?.items}
            radiusKm={radiusKm}
            loading={all.isPending}
          />
        </div>
      </header>

      {firstRun && list.data ? (
        <div className="lg:px-8 lg:pb-10">
          <div className="border-rule lg:border-x lg:border-b">
            <FirstRunPanel
              lastImport={list.data.lastImport}
              matchingState={list.data.matching}
            />
          </div>
        </div>
      ) : (
        <>
          {/* Werkzeugleiste */}
          <div className="border-rule bg-paper/95 sticky top-12 z-20 border-y px-4 py-2.5 backdrop-blur-sm md:top-0 lg:px-8">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <FilterBar
                  state={state}
                  update={update}
                  reset={reset}
                  radiusKm={radiusKm}
                  resultCount={list.data ? items.length : null}
                />
              </div>
              <button
                type="button"
                onClick={() => update({ view: isMap ? "list" : "map" })}
                className="border-rule bg-card inline-flex h-9 items-center gap-1.5 rounded-[3px] border px-3 text-sm font-medium lg:hidden"
                aria-pressed={isMap}
              >
                {isMap ? (
                  <List className="size-3.5" aria-hidden="true" />
                ) : (
                  <MapIcon className="size-3.5" aria-hidden="true" />
                )}
                {isMap ? "Liste" : "Karte"}
              </button>
            </div>
          </div>

          {/* Inhalt */}
          {!isMap ? (
            <section aria-label="Trefferliste" className="lg:px-8 lg:pb-10">
              <div className="border-rule bg-card lg:border-x lg:border-b">
                <ColumnHeader />
                {body(false)}
              </div>
              {items.length > 0 && (
                <p className="text-steel hidden px-1 pt-3 font-mono text-[0.6875rem] lg:block">
                  ↑ ↓ navigieren · Enter öffnen · Bewertungen sind KI-gestützt
                  und vorläufig
                </p>
              )}
            </section>
          ) : (
            <section
              aria-label="Karte und Trefferliste"
              className="lg:grid lg:grid-cols-[minmax(380px,520px)_1fr] lg:px-8 lg:pb-8"
            >
              <div className="border-rule bg-card hidden border-x border-b lg:block lg:max-h-[calc(100dvh-4.5rem)] lg:overflow-y-auto">
                <ColumnHeader compact />
                {body(true)}
              </div>
              <div className="border-rule h-[calc(100dvh-3rem-3.75rem-3.5rem-env(safe-area-inset-bottom))] border-b lg:sticky lg:top-[4.25rem] lg:h-[calc(100dvh-4.5rem)] lg:border-r">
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
