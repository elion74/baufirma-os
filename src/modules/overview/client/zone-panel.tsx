"use client";

import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import {
  ZONE_LABEL,
  type ZoneHighlight,
  type ZoneId,
} from "@/modules/landing/client/scene/diorama";
import type { Match } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { DeadlineStatus, Score } from "./ui/meta";

type ZoneSelectProps = {
  /** Kategorien des Unternehmens (Reihenfolge wie CATEGORY_IDS) */
  zones: readonly ZoneId[];
  highlights: Partial<Record<ZoneId, ZoneHighlight>>;
  selected: ZoneId | null;
  onSelect: (z: ZoneId | null) => void;
};

const NO_HITS: ZoneHighlight = { count: 0, top: false };

/** Zonenliste (Desktop, im 3D-Rahmen) – barrierefreie Alternative zum Klicken in der 3D-Welt. */
export function ZoneList({ zones, highlights, selected, onSelect }: ZoneSelectProps) {
  return (
    <ul aria-label="Leistungsbereiche" className="flex flex-col gap-px">
      {zones.map((zone) => {
        const h = highlights[zone] ?? NO_HITS;
        const isSel = selected === zone;
        const empty = h.count === 0;
        return (
          <li key={zone}>
            <button
              type="button"
              aria-pressed={isSel}
              onClick={() => onSelect(isSel ? null : zone)}
              className={cn(
                "flex h-9 w-full items-center gap-3 rounded-md px-2.5 text-left text-sm transition-colors duration-150",
                isSel ? "bg-brand-50 text-foreground" : "hover:bg-muted",
                empty && !isSel && "text-muted-foreground",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 shrink-0 rounded-full border",
                  isSel
                    ? "border-brand bg-brand"
                    : empty
                      ? "border-border"
                      : "border-muted-foreground/60",
                )}
              />
              <span className={cn("flex-1 truncate", isSel && "font-medium")}>
                {ZONE_LABEL[zone]}
              </span>
              {h.top && (
                <span
                  className="text-brand text-xs"
                  title="Enthält Top-Treffer (Score ≥ 80)"
                >
                  Top
                </span>
              )}
              <span
                className={cn(
                  "min-w-6 text-right tabular-nums",
                  empty ? "text-muted-foreground text-xs" : "font-medium",
                )}
              >
                {empty ? "0 Treffer" : h.count}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Zonen als horizontal scrollbare Chips (Mobil/Tablet). */
export function ZoneChips({ zones, highlights, selected, onSelect }: ZoneSelectProps) {
  return (
    <ul
      aria-label="Leistungsbereiche"
      className="-mx-6 flex snap-x gap-2 overflow-x-auto px-6 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0"
    >
      {zones.map((zone) => {
        const h = highlights[zone] ?? NO_HITS;
        const isSel = selected === zone;
        const empty = h.count === 0;
        return (
          <li key={zone} className="shrink-0 snap-start">
            <button
              type="button"
              aria-pressed={isSel}
              onClick={() => onSelect(isSel ? null : zone)}
              className={cn(
                "flex h-9 items-center gap-2 rounded-md border px-3 text-sm whitespace-nowrap transition-colors duration-150",
                isSel
                  ? "border-brand bg-brand-50 text-foreground"
                  : "bg-card hover:bg-muted",
                empty && !isSel && "text-muted-foreground",
              )}
            >
              {ZONE_LABEL[zone]}
              <span
                className={cn(
                  "tabular-nums",
                  isSel ? "text-brand font-medium" : "text-muted-foreground",
                )}
              >
                {empty ? "0 Treffer" : h.count}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Ehrlicher Hinweis auf Treffer, die keiner gewählten Kategorie zugeordnet sind. */
export function OutsideNote({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <p className={cn("text-muted-foreground text-xs leading-relaxed", className)}>
      {count === 1 ? "1 weiterer Treffer passt" : `${count} weitere Treffer passen`} zu keinem Ihrer Bereiche.{" "}
      <Link href="/opportunities" className="text-foreground underline-offset-4 hover:underline">
        Alle anzeigen
      </Link>
    </p>
  );
}

function countText(n: number) {
  return n === 0
    ? "Keine passenden Ausschreibungen"
    : n === 1
      ? "1 passende Ausschreibung"
      : `${n} passende Ausschreibungen`;
}

/** Top-3 einer gewählten Zone. `bare`: ohne eigenen Rahmen (im 3D-Panel). */
export function ZonePreview({
  zone,
  matches,
  onClose,
  bare = false,
}: {
  zone: ZoneId;
  matches: Match[];
  onClose: () => void;
  bare?: boolean;
}) {
  const top = matches.slice(0, 3);
  return (
    <section
      aria-live="polite"
      aria-label={`Ausschreibungen im Bereich ${ZONE_LABEL[zone]}`}
      className={cn(!bare && "bg-card rounded-lg border")}
    >
      <header
        className={cn(
          "flex items-center justify-between gap-3 py-3",
          bare ? "px-2.5" : "border-b px-4",
        )}
      >
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{ZONE_LABEL[zone]}</h3>
          <p className="text-muted-foreground text-xs">
            {countText(matches.length)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Auswahl aufheben"
          className="text-muted-foreground hover:bg-muted hover:text-foreground -mr-1 inline-flex size-7 items-center justify-center rounded-md transition-colors"
        >
          <X className="size-4" strokeWidth={1.75} />
        </button>
      </header>

      {top.length === 0 ? (
        <p
          className={cn(
            "text-muted-foreground pb-4 text-sm",
            bare ? "px-2.5" : "px-4 pt-4",
          )}
        >
          In diesem Bereich wurde für Ihr Profil derzeit nichts gefunden.
        </p>
      ) : (
        <ul className={cn("divide-y", bare && "border-y")}>
          {top.map((m) => (
            <li key={m.id}>
              <Link
                href={`/opportunities/${m.id}`}
                className={cn(
                  "hover:bg-muted/60 flex items-start gap-3 py-3 transition-colors duration-150",
                  bare ? "px-2.5" : "px-4",
                )}
              >
                <Score score={m.score} className="pt-0.5" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm leading-snug font-medium">
                    {m.tender.title}
                  </span>
                  <span className="text-muted-foreground mt-0.5 block truncate text-[0.8125rem]">
                    {m.tender.buyer ?? "Auftraggeber nicht angegeben"}
                  </span>
                  <DeadlineStatus
                    deadline={m.tender.deadline}
                    className="mt-1.5"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {matches.length > 0 && (
        <div className={cn("py-3", bare ? "px-2.5" : "border-t px-4")}>
          <Link
            href={`/opportunities?zone=${zone}&min=60`}
            className="text-brand inline-flex items-center gap-1.5 text-sm font-medium hover:underline hover:underline-offset-4"
          >
            Alle in Ausschreibungen anzeigen
            <ArrowRight
              className="size-3.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </Link>
        </div>
      )}
    </section>
  );
}
