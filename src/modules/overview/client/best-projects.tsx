"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Match } from "@/shared/view-models";
import { formatDistance } from "@/shared/lib/format";
import { Skeleton } from "@/shared/ui/skeleton";
import { DeadlineStatus, Score } from "./ui/meta";

export function BestProjects({ matches }: { matches: Match[] }) {
  return (
    <ul className="bg-card divide-y rounded-lg border">
      {matches.map((m) => (
        <li key={m.id}>
          <Link
            href={`/opportunities/${m.id}`}
            className="group hover:bg-muted/60 grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3.5 transition-colors duration-150 first:rounded-t-lg sm:px-5 md:grid-cols-[2.25rem_minmax(0,1fr)_6rem_8.5rem_1rem]"
          >
            <Score score={m.score} />
            <span className="min-w-0">
              <span className="line-clamp-2 text-[0.9375rem] leading-snug font-medium md:line-clamp-1">
                {m.tender.title}
              </span>
              <span className="text-muted-foreground mt-0.5 block truncate text-[0.8125rem]">
                {m.tender.buyer ?? "Auftraggeber nicht angegeben"}
                <span className="md:hidden">
                  {" · "}
                  {formatDistance(m.distanceKm)}
                </span>
              </span>
              <DeadlineStatus
                deadline={m.tender.deadline}
                className="mt-1 md:hidden"
              />
            </span>
            <span className="text-muted-foreground hidden text-right text-[0.8125rem] tabular-nums md:block">
              {m.distanceKm === null
                ? "Unbekannt"
                : formatDistance(m.distanceKm)}
            </span>
            <DeadlineStatus
              deadline={m.tender.deadline}
              className="hidden md:inline-flex"
            />
            <ChevronRight
              aria-hidden="true"
              strokeWidth={1.75}
              className="text-muted-foreground/60 group-hover:text-foreground size-4 transition-colors"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function BestProjectsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul
      aria-busy="true"
      aria-label="Projekte werden geladen"
      className="bg-card divide-y rounded-lg border"
    >
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="h-4 w-8" />
          <span className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </span>
          <Skeleton className="hidden h-3 w-24 md:block" />
        </li>
      ))}
    </ul>
  );
}
