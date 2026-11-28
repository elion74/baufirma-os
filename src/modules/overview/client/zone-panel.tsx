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
import { ZONE_ORDER } from "./zones";
import { DeadlineStatus, Score } from "./ui/meta";

/** Zonenliste – barrierefreie Alternative zum Klicken in der 3D-Welt. */
export function ZoneLegend({
  highlights,
  selected,
  onSelect,
}: {
  highlights: Record<ZoneId, ZoneHighlight>;
  selected: ZoneId | null;
  onSelect: (z: ZoneId | null) => void;
}) {
  return (
    <div>
      <div
        aria-hidden="true"
        className="text-muted-foreground flex items-center justify-between px-3 pb-2 text-xs font-medium"
      >
        <span>Bereich</span>
        <span>Treffer</span>
      </div>
      <ul
        aria-label="Leistungsbereiche"
        className="flex flex-col border-t pt-1"
      >
        {ZONE_ORDER.map((zone) => {
          const h = highlights[zone];
          const isSel = selected === zone;
          const empty = h.count === 0;
          return (
            <li key={zone}>
              <button
                type="button"
                aria-pressed={isSel}
                onClick={() => onSelect(isSel ? null : zone)}
                className={cn(
                  "group flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-sm transition-colors duration-150",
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
                    Top-Treffer
                  </span>
                )}
                <span
                  className={cn(
                    "w-6 text-right tabular-nums",
                    empty ? "text-muted-foreground" : "font-medium",
                  )}
                >
                  {h.count}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Vorschau der Top-3 einer gewählten Zone. */
export function ZonePreview({
  zone,
  matches,
  onClose,
}: {
  zone: ZoneId;
  matches: Match[];
  onClose: () => void;
}) {
  const top = matches.slice(0, 3);
  return (
    <section
      aria-live="polite"
      aria-label={`Ausschreibungen im Bereich ${ZONE_LABEL[zone]}`}
      className="bg-card rounded-lg border"
    >
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{ZONE_LABEL[zone]}</h3>
          <p className="text-muted-foreground text-xs">
            {matches.length === 0
              ? "Keine passenden Ausschreibungen"
              : matches.length === 1
                ? "1 passende Ausschreibung"
                : `${matches.length} passende Ausschreibungen`}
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
        <p className="text-muted-foreground px-4 py-5 text-sm">
          In diesem Bereich wurde für Ihr Profil derzeit nichts gefunden.
        </p>
      ) : (
        <ul className="divide-y">
          {top.map((m) => (
            <li key={m.id}>
              <Link
                href={`/opportunities/${m.id}`}
                className="hover:bg-muted/60 flex items-start gap-3 px-4 py-3 transition-colors duration-150"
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
                    className="mt-1"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="border-t px-4 py-2.5">
        <Link
          href="/opportunities"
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
    </section>
  );
}
