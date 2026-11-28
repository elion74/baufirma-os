"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import type { Opportunity } from "@/shared/view-models";
import { deadlineTier } from "@/shared/lib/format";
import { Skeleton } from "@/shared/ui/skeleton";
import { endPosition, useMoveOpportunity, useOpportunities } from "../hooks";
import {
  BOARD_STATUS_CODE as STATUS_CODE,
  BOARD_STATUSES as STATUS_ORDER,
  boardStatusOf,
  RESULT_STATUSES,
  statusFull,
  statusLabel,
  type BoardStatus,
} from "../status";
import { cn } from "@/shared/lib/utils";
import dynamic from "next/dynamic";
import { ColumnHeader } from "./column-header";

// Desktop-Board (mit @dnd-kit) nur auf großen Bildschirmen und erst bei Bedarf laden.
const DesktopBoard = dynamic(() => import("./desktop-board").then((m) => m.DesktopBoard), {
  ssr: false,
  loading: () => <Skeleton className="h-[60dvh] w-full rounded-[3px]" />,
});
import { MobileBoard } from "./mobile-board";
import { tenderDeadline } from "./parts";
import { toast } from "sonner";

const MQ = "(min-width: 768px)";
function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(MQ);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(MQ).matches,
    () => true,
  );
}

export function AcquisitionBoard() {
  const q = useOpportunities();
  const { move } = useMoveOpportunity();
  const isDesktop = useIsDesktop();
  const items = useMemo(() => q.data ?? [], [q.data]);

  const commit = (opp: Opportunity, status: BoardStatus, position: number) => {
    const from = boardStatusOf(opp);
    move({ id: opp.id, status, position });
    if (status !== from) toast(`Verschoben nach ${statusFull(status)}`, { duration: 2200 });
  };
  const moveTo = (opp: Opportunity, status: BoardStatus) => {
    if (status === boardStatusOf(opp)) return;
    commit(opp, status, endPosition(items, status, opp.id));
  };

  return (
    <div className="px-4 pt-5 pb-10 md:px-6 md:pt-7">
      <BoardHeader items={items} loading={q.isPending} />
      <div className="mt-5">
        {q.isPending ? (
          <BoardSkeleton />
        ) : q.isError ? (
          <div className="border-rule bg-card rounded-[3px] border p-6" role="alert">
            <p className="label-mono text-deadline-urgent">Fehler · Akquise</p>
            <p className="mt-2">Die Pipeline konnte nicht geladen werden.</p>
            <p className="text-steel mt-1 font-mono text-xs">{q.error.message}</p>
            <button
              type="button"
              onClick={() => q.refetch()}
              className="bg-ink text-paper mt-4 h-8 rounded-[2px] px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--mark-ink)] focus-visible:ring-offset-2"
            >
              Erneut versuchen
            </button>
          </div>
        ) : items.length === 0 ? (
          <EmptyState />
        ) : isDesktop ? (
          <DesktopBoard items={items} onCommit={commit} onMove={moveTo} />
        ) : (
          <MobileBoard items={items} onMove={moveTo} />
        )}
      </div>
    </div>
  );
}

function BoardHeader({ items, loading }: { items: Opportunity[]; loading: boolean }) {
  const active = items.filter((o) => !RESULT_STATUSES.includes(boardStatusOf(o)));
  const urgent = active.filter((o) => deadlineTier(tenderDeadline(o)) === "urgent").length;
  const won = items.filter((o) => boardStatusOf(o) === "won").length;
  const stats = [
    { label: "In Bearbeitung", value: active.length },
    { label: "Frist ≤ 7 Tage", value: urgent, alert: urgent > 0 },
    { label: "Gewonnen", value: won },
  ];
  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="label-mono text-steel">02 · Akquise</p>
        <h1 className="font-display mt-1 text-[2rem] leading-none font-semibold md:text-[2.5rem]">Akquise-Pipeline</h1>
        <p className="text-ink-2 mt-2 max-w-prose text-sm">
          Übernommene Chancen von der Prüfung bis zum Zuschlag.
          {items.length > 0 && (
            <>
              {" "}
              <span className="hidden md:inline">Karten ziehen oder über „Status ändern“ verschieben.</span>
              <span className="md:hidden">Phase wählen, Karten über „Status ändern“ verschieben.</span>
            </>
          )}
        </p>
      </div>
      {!loading && items.length > 0 && (
        <dl className="border-rule bg-card grid grid-cols-3 rounded-[3px] border md:max-w-md lg:min-w-[22rem]">
          {stats.map((s, i) => (
            <div key={s.label} className={i > 0 ? "border-rule border-l px-3 py-2" : "px-3 py-2"}>
              <dt className="label-mono text-steel !text-[0.625rem] whitespace-nowrap">{s.label}</dt>
              <dd
                className={
                  "font-display mt-0.5 text-2xl leading-none font-semibold tabular-nums " +
                  (s.alert ? "text-deadline-urgent" : "text-ink")
                }
              >
                {s.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}

/** Leere Pipeline: die sechs Phasen bleiben sichtbar, Phase 01 trägt die einzige Einladung. */
function EmptyState() {
  const invite = (
    <>
      <p className="text-ink text-sm leading-snug">
        Übernehmen Sie Chancen aus der Liste – sie erscheinen hier in Phase {STATUS_CODE.interesting}.
      </p>
      <Link
        href="/opportunities"
        className="text-ink mt-2 inline-flex items-center gap-1.5 text-sm font-medium underline decoration-[var(--mark)] decoration-2 underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-[var(--mark-ink)]"
      >
        Zu den Chancen <span aria-hidden="true">→</span>
      </Link>
    </>
  );
  return (
    <section aria-label="Pipeline ist leer">
      <h2 className="sr-only">Noch keine Chancen übernommen</h2>
      {/* Tablet/Desktop: Phasenraster */}
      <div className="hidden overflow-x-auto pb-2 md:block lg:overflow-visible">
        <div className="grid min-w-max grid-cols-[repeat(4,12rem)_repeat(2,10rem)] lg:min-w-0 lg:grid-cols-[repeat(4,minmax(0,1fr))_repeat(2,minmax(0,0.92fr))]">
          <p className="label-mono text-steel col-span-4 flex items-center gap-2 pb-1.5 !text-[0.625rem]" aria-hidden="true">
            <span>Phasen 01–04</span>
            <span className="bg-rule h-px flex-1" />
          </p>
          <p className="label-mono text-steel col-span-2 flex items-center gap-2 pb-1.5 pl-3 !text-[0.625rem]" aria-hidden="true">
            <span>Ergebnis</span>
            <span className="bg-rule h-px flex-1" />
          </p>
          {STATUS_ORDER.map((s, i) => (
            <div
              key={s}
              className={cn(
                "border-rule flex min-h-[19rem] flex-col border-r",
                i === 0 && "border-l",
                RESULT_STATUSES.includes(s) && "bg-[color-mix(in_srgb,var(--concrete)_45%,transparent)]",
                s === "won" && "ml-3 border-l",
              )}
            >
              <ColumnHeader status={s} count={0} />
              <div className="flex flex-1 flex-col p-2">
                {i === 0 ? (
                  <div className="rounded-[3px] border border-dashed border-[color-mix(in_srgb,var(--mark)_55%,transparent)] bg-card px-3 py-3">
                    {invite}
                  </div>
                ) : (
                  <div className="border-rule/70 h-24 rounded-[3px] border border-dashed" aria-hidden="true" />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Mobile: Einladung + Phasenliste */}
      <div className="md:hidden">
        <div className="bg-card rounded-[3px] border border-dashed border-[color-mix(in_srgb,var(--mark)_55%,transparent)] px-4 py-3">
          {invite}
        </div>
        <ol className="border-rule mt-4 border-t" aria-label="Phasen der Pipeline">
          {STATUS_ORDER.map((s) => (
            <li key={s} className="border-rule flex items-center gap-3 border-b py-2">
              <span className="font-display text-steel w-7 text-xl leading-none font-semibold tabular-nums">{STATUS_CODE[s]}</span>
              <span className="text-ink-2 flex-1 text-sm">{statusLabel(s)}</span>
              <span className="text-steel font-mono text-[0.6875rem] tabular-nums">0</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function BoardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Pipeline wird geladen">
      <div className="hidden grid-cols-6 md:grid">
        {STATUS_ORDER.map((s, i) => (
          <div key={s} className={"border-rule border-r " + (i === 0 ? "border-l" : "")}>
            <div className="border-rule flex items-end gap-2 border-y border-t-[3px] border-t-[var(--rule)] px-3 pt-3 pb-2">
              <span className="font-display text-rule text-[2rem] leading-[0.85] font-semibold">{STATUS_CODE[s]}</span>
              <Skeleton className="bg-concrete mb-1 h-2.5 w-16 rounded-[2px]" />
            </div>
            <div className="flex flex-col gap-2 p-2">
              {Array.from({ length: 3 - (i % 3) }, (_, k) => (
                <Skeleton key={k} className="bg-concrete h-[5.5rem] rounded-[3px]" />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2 md:hidden">
        <Skeleton className="bg-concrete h-11 rounded-[2px]" />
        {Array.from({ length: 3 }, (_, k) => (
          <Skeleton key={k} className="bg-concrete h-[6.5rem] rounded-[3px]" />
        ))}
      </div>
    </div>
  );
}
