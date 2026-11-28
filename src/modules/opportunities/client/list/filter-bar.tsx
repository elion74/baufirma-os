"use client";

import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { MatchSort, Recommendation } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import { btnGhost, btnPrimary, btnSecondary, fieldBase } from "../ui/controls";
import { Segmented } from "./segmented";
import {
  activeFilterCount,
  DISTANCE_OPTIONS,
  MIN_SCORE_OPTIONS,
  RECOMMENDATION_OPTIONS,
  SORT_OPTIONS,
  type ListState,
} from "./use-match-filters";

type Props = {
  state: ListState;
  update: (p: Partial<ListState>) => void;
  reset: () => void;
  radiusKm: number | null;
  resultCount: number | null;
  /** Mobile: zusätzliche Schaltfläche neben „Filter“ (z. B. Liste/Karte) */
  mobileExtra?: React.ReactNode;
  /** Entfernbarer Bereichs-Filter (aus der Übersicht) */
  zoneChip?: React.ReactNode;
};

/** Suchfeld mit Entprellung – schreibt nach 250 ms in die URL. */
function SearchField({
  value,
  onCommit,
  className,
}: {
  value: string;
  onCommit: (v: string) => void;
  className?: string;
}) {
  const [local, setLocal] = useState(value);
  const committed = useRef(value);
  useEffect(() => {
    if (value !== committed.current) {
      committed.current = value;
      setLocal(value);
    }
  }, [value]);
  useEffect(() => {
    if (local === committed.current) return;
    const t = setTimeout(() => {
      committed.current = local;
      onCommit(local);
    }, 250);
    return () => clearTimeout(t);
  }, [local, onCommit]);

  return (
    <label className={cn(fieldBase, className)}>
      <Search className="text-muted-foreground ml-3 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span className="sr-only">Suche in Titel, Auftraggeber und Ort</span>
      <input
        type="search"
        value={local}
        maxLength={120}
        onChange={(e) => setLocal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            committed.current = local;
            onCommit(local);
          }
        }}
        placeholder="Suchen nach Titel, Auftraggeber, Ort"
        className="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent px-2.5 text-sm outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {local && (
        <button
          type="button"
          onClick={() => {
            setLocal("");
            committed.current = "";
            onCommit("");
          }}
          className="text-muted-foreground hover:text-foreground hover:bg-muted mr-1 grid size-7 place-items-center rounded-md"
          aria-label="Suche leeren"
        >
          <X className="size-3.5" />
        </button>
      )}
    </label>
  );
}

/** Natives Select – robust auf Touch-Geräten. */
function LabeledSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  active,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
  active?: boolean;
}) {
  return (
    <label className={cn(fieldBase, "hover:bg-muted/60", active && "border-foreground/25", className)}>
      <span className="text-muted-foreground pointer-events-none pl-3 text-[0.8125rem] whitespace-nowrap">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        aria-label={label}
        className="text-foreground h-full min-w-0 flex-1 cursor-pointer appearance-none bg-transparent pr-8 pl-1.5 text-[0.8125rem] font-medium outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="text-muted-foreground pointer-events-none absolute right-2.5 size-3.5"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    </label>
  );
}

function distanceOptions(radiusKm: number | null) {
  const set = new Set<number>(DISTANCE_OPTIONS.filter((d): d is NonNullable<typeof d> => d !== null));
  if (radiusKm) set.add(radiusKm);
  return [
    { value: "", label: "Beliebig" },
    ...[...set]
      .sort((a, b) => a - b)
      .map((d) => ({
        value: String(d),
        label: d === radiusKm ? `bis ${d} km (Radius)` : `bis ${d} km`,
      })),
  ];
}

const scoreSelectOptions = MIN_SCORE_OPTIONS.map((o) => ({
  value: o.value === null ? "" : String(o.value),
  label: o.value === null ? "Alle" : `ab ${o.value}`,
}));

const recSelectOptions = RECOMMENDATION_OPTIONS.map((o) => ({
  value: o.value ?? "",
  label: o.label,
}));

export function FilterBar({ state, update, reset, radiusKm, resultCount, mobileExtra, zoneChip }: Props) {
  const active = activeFilterCount(state);
  const distOpts = distanceOptions(radiusKm);

  return (
    <>
      {/* Desktop: eine Leiste */}
      <div className="hidden items-center gap-2 lg:flex" role="search" aria-label="Ausschreibungen filtern">
        <SearchField value={state.query} onCommit={(q) => update({ query: q })} className="w-64 xl:w-80" />
        <LabeledSelect
          label="Relevanz"
          value={state.minScore === null ? "" : String(state.minScore)}
          options={scoreSelectOptions}
          onChange={(v) => update({ minScore: v ? Number(v) : null })}
          active={state.minScore !== null}
        />
        <LabeledSelect
          label="Empfehlung"
          value={state.recommendation ?? ""}
          options={recSelectOptions}
          onChange={(v) => update({ recommendation: (v || null) as Recommendation | null })}
          active={state.recommendation !== null}
        />
        <LabeledSelect
          label="Entfernung"
          value={state.maxDistanceKm ? String(state.maxDistanceKm) : ""}
          options={distOpts}
          onChange={(v) => update({ maxDistanceKm: v ? Number(v) : null })}
          active={state.maxDistanceKm !== null}
        />
        {zoneChip}
        {active > 0 && (
          <button type="button" onClick={reset} className={btnGhost}>
            Zurücksetzen
          </button>
        )}
        <LabeledSelect
          label="Sortierung"
          value={state.sort}
          options={SORT_OPTIONS}
          onChange={(v) => update({ sort: v as MatchSort })}
          className="ml-auto"
        />
      </div>

      {/* Mobile/Tablet: Suche + Sheet */}
      <div className="flex flex-col gap-2 lg:hidden">
        <SearchField value={state.query} onCommit={(q) => update({ query: q })} className="h-10 w-full" />
        <div className="flex flex-wrap items-center gap-2">
          <Sheet>
            <SheetTrigger asChild>
              <button type="button" className={cn(btnSecondary, "h-9", active > 0 && "border-foreground/30")}>
                <SlidersHorizontal className="size-4" strokeWidth={1.75} aria-hidden="true" />
                Filter
                {active > 0 && (
                  <span className="bg-brand grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[0.6875rem] font-semibold text-white tabular-nums">
                    {active}
                  </span>
                )}
              </button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              showCloseButton={false}
              className="bg-card border-border max-h-[85dvh] gap-0 overflow-y-auto rounded-t-xl border-t p-0 pb-[env(safe-area-inset-bottom)] shadow-none"
            >
              <div className="flex items-start justify-between px-5 pt-5 pb-3">
                <div>
                  <SheetTitle className="text-foreground text-xl font-semibold tracking-tight">
                    Filter und Sortierung
                  </SheetTitle>
                  <SheetDescription className="text-muted-foreground text-[0.8125rem]">
                    {resultCount === null ? "…" : `${resultCount} Treffer`}
                  </SheetDescription>
                </div>
                {active > 0 && (
                  <button type="button" onClick={reset} className={btnGhost}>
                    Zurücksetzen
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-6 px-5 py-3">
                <fieldset>
                  <legend className="text-foreground mb-2 text-xs font-medium">Relevanz (Mindest-Score)</legend>
                  <Segmented
                    size="lg"
                    className="flex w-full"
                    label="Mindest-Score"
                    options={MIN_SCORE_OPTIONS.map((o) => ({
                      value: o.value,
                      label: o.value === null ? "Alle" : `ab ${o.value}`,
                    }))}
                    value={state.minScore as (typeof MIN_SCORE_OPTIONS)[number]["value"]}
                    onChange={(v) => update({ minScore: v })}
                  />
                </fieldset>
                <fieldset>
                  <legend className="text-foreground mb-2 text-xs font-medium">Empfehlung</legend>
                  <Segmented
                    size="lg"
                    className="flex w-full"
                    label="Empfehlung"
                    options={[
                      { value: null, label: "Alle" },
                      { value: "pursue", label: "Verfolgen" },
                      { value: "review", label: "Prüfen" },
                      { value: "skip", label: "Nein" },
                    ]}
                    value={state.recommendation}
                    onChange={(v) => update({ recommendation: v as Recommendation | null })}
                  />
                </fieldset>
                <fieldset>
                  <legend className="text-foreground mb-2 text-xs font-medium">Entfernung</legend>
                  <LabeledSelect
                    label="Max."
                    value={state.maxDistanceKm ? String(state.maxDistanceKm) : ""}
                    options={distOpts}
                    onChange={(v) => update({ maxDistanceKm: v ? Number(v) : null })}
                    className="h-10 w-full"
                  />
                </fieldset>
                <fieldset>
                  <legend className="text-foreground mb-2 text-xs font-medium">Sortierung</legend>
                  <Segmented
                    size="lg"
                    className="flex w-full"
                    label="Sortierung"
                    options={SORT_OPTIONS}
                    value={state.sort}
                    onChange={(v) => update({ sort: v as MatchSort })}
                  />
                </fieldset>
              </div>
              <div className="bg-card sticky bottom-0 px-5 pt-3 pb-5">
                <SheetClose asChild>
                  <button type="button" className={cn(btnPrimary, "h-11 w-full")}>
                    {resultCount === null ? "Anwenden" : `${resultCount} Treffer anzeigen`}
                  </button>
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>
          {mobileExtra}
          {zoneChip}
          <span className="text-muted-foreground ml-auto truncate text-[0.8125rem]">
            {resultCount === null
              ? ""
              : `${resultCount} Treffer · nach ${SORT_OPTIONS.find((o) => o.value === state.sort)?.label}`}
          </span>
        </div>
      </div>
    </>
  );
}
