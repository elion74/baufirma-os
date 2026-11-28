"use client";

import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { MatchSort, Recommendation } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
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
  /** Mobile: zusätzliche Schaltfläche in Zeile 2 (z. B. Liste/Karte) */
  mobileExtra?: React.ReactNode;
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
    <label
      className={cn(
        "border-rule bg-card focus-within:border-ink-2 relative flex h-8 items-center rounded-[3px] border transition-colors",
        className,
      )}
    >
      <Search className="text-steel ml-2.5 size-3.5 shrink-0" aria-hidden="true" />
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
        placeholder="Titel, Auftraggeber, Ort …"
        className="placeholder:text-steel/80 h-full min-w-0 flex-1 bg-transparent px-2 text-[0.8125rem] outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {local && (
        <button
          type="button"
          onClick={() => {
            setLocal("");
            committed.current = "";
            onCommit("");
          }}
          className="text-steel hover:text-ink mr-1 grid size-6 place-items-center rounded-[2px]"
          aria-label="Suche leeren"
        >
          <X className="size-3.5" />
        </button>
      )}
    </label>
  );
}

/** Natives Select im Mono-Etikett-Stil – robust auf Touch-Geräten. */
function LabeledSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "border-rule bg-card hover:border-steel/60 focus-within:border-ink-2 relative flex h-8 items-center rounded-[3px] border transition-colors",
        className,
      )}
    >
      <span className="label-mono text-steel pointer-events-none pl-2.5">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-full min-w-0 flex-1 cursor-pointer appearance-none bg-transparent pr-7 pl-2 text-[0.8125rem] font-medium outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="text-steel pointer-events-none absolute right-2 size-3.5" aria-hidden="true" />
    </label>
  );
}

function distanceOptions(radiusKm: number | null) {
  const set = new Set<number>(DISTANCE_OPTIONS.filter((d): d is NonNullable<typeof d> => d !== null));
  if (radiusKm) set.add(radiusKm);
  return [
    { value: "", label: "beliebig" },
    ...[...set]
      .sort((a, b) => a - b)
      .map((d) => ({
        value: String(d),
        label: d === radiusKm ? `≤ ${d} km (Radius)` : `≤ ${d} km`,
      })),
  ];
}

const recSelectOptions = RECOMMENDATION_OPTIONS.map((o) => ({
  value: o.value ?? "",
  label: o.label,
}));

export function FilterBar({ state, update, reset, radiusKm, resultCount, mobileExtra }: Props) {
  const active = activeFilterCount(state);
  const distOpts = distanceOptions(radiusKm);

  return (
    <>
      {/* Desktop: inline */}
      <div className="hidden flex-wrap items-center gap-2 lg:flex" role="search" aria-label="Chancen filtern">
        <SearchField value={state.query} onCommit={(q) => update({ query: q })} className="w-56 xl:w-72" />
        <div className="flex items-center gap-2">
          <span className="label-mono text-steel">Score</span>
          <Segmented
            label="Mindest-Score"
            options={MIN_SCORE_OPTIONS}
            value={state.minScore as (typeof MIN_SCORE_OPTIONS)[number]["value"]}
            onChange={(v) => update({ minScore: v })}
          />
        </div>
        <LabeledSelect
          label="Empf."
          value={state.recommendation ?? ""}
          options={recSelectOptions}
          onChange={(v) => update({ recommendation: (v || null) as Recommendation | null })}
          className="w-[10.25rem]"
        />
        <LabeledSelect
          label="Entf."
          value={state.maxDistanceKm ? String(state.maxDistanceKm) : ""}
          options={distOpts}
          onChange={(v) => update({ maxDistanceKm: v ? Number(v) : null })}
          className="w-[10.75rem]"
        />
        {active > 0 && (
          <button
            type="button"
            onClick={reset}
            className="text-ink-2 hover:text-ink ml-1 inline-flex h-8 items-center gap-1 px-1 text-[0.8125rem] underline decoration-rule underline-offset-4 hover:decoration-ink"
          >
            Zurücksetzen
          </button>
        )}
        <LabeledSelect
          label="Sort."
          value={state.sort}
          options={SORT_OPTIONS}
          onChange={(v) => update({ sort: v as MatchSort })}
          className="ml-auto w-[9.75rem]"
        />
      </div>

      {/* Mobile/Tablet: Suche + Sheet */}
      <div className="flex flex-col gap-2 lg:hidden">
        <SearchField value={state.query} onCommit={(q) => update({ query: q })} className="h-9 w-full" />
        <div className="flex items-center gap-2">
          <Sheet>
            <SheetTrigger asChild>
              <button
                type="button"
                className={cn(
                  "border-rule bg-card relative inline-flex h-8 items-center gap-1.5 rounded-[3px] border px-2.5 text-[0.8125rem] font-medium",
                  active > 0 && "border-ink",
                )}
              >
                <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                Filter
                {active > 0 && (
                  <span className="bg-mark-ink tabular grid h-4 min-w-4 place-items-center rounded-[2px] px-1 font-mono text-[0.625rem] text-white">
                    {active}
                  </span>
                )}
              </button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              showCloseButton={false}
              className="bg-paper max-h-[85dvh] gap-0 overflow-y-auto rounded-t-[4px] border-t border-rule p-0 pb-[env(safe-area-inset-bottom)] shadow-none"
            >
              <div className="border-rule flex items-center justify-between border-b px-4 py-3">
                <div>
                  <SheetTitle className="font-display text-xl font-semibold">Filter & Sortierung</SheetTitle>
                  <SheetDescription className="text-steel font-mono text-xs">
                    {resultCount === null ? "…" : `${resultCount} Treffer`}
                  </SheetDescription>
                </div>
                {active > 0 && (
                  <button type="button" onClick={reset} className="text-ink-2 text-sm underline underline-offset-4">
                    Zurücksetzen
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-5 px-4 py-4">
                <fieldset>
                  <legend className="label-mono text-steel mb-2">Mindest-Score</legend>
                  <Segmented
                    size="lg"
                    className="flex w-full"
                    label="Mindest-Score"
                    options={MIN_SCORE_OPTIONS}
                    value={state.minScore as (typeof MIN_SCORE_OPTIONS)[number]["value"]}
                    onChange={(v) => update({ minScore: v })}
                  />
                </fieldset>
                <fieldset>
                  <legend className="label-mono text-steel mb-2">Empfehlung</legend>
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
                  <legend className="label-mono text-steel mb-2">Max. Entfernung</legend>
                  <LabeledSelect
                    label="km"
                    value={state.maxDistanceKm ? String(state.maxDistanceKm) : ""}
                    options={distOpts}
                    onChange={(v) => update({ maxDistanceKm: v ? Number(v) : null })}
                    className="h-10 w-full"
                  />
                </fieldset>
                <fieldset>
                  <legend className="label-mono text-steel mb-2">Sortierung</legend>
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
              <div className="border-rule bg-paper sticky bottom-0 border-t px-4 py-3">
                <SheetClose asChild>
                  <button type="button" className="bg-ink text-paper h-11 w-full rounded-[3px] text-sm font-medium">
                    {resultCount === null ? "Anwenden" : `${resultCount} Treffer anzeigen`}
                  </button>
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>
          {mobileExtra}
          <span className="text-steel ml-auto truncate font-mono text-[0.6875rem]">
            {resultCount === null
              ? ""
              : `${resultCount} Treffer · ${SORT_OPTIONS.find((o) => o.value === state.sort)?.label}`}
          </span>
        </div>
      </div>
    </>
  );
}
