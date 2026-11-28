"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight } from "lucide-react";
import { useMemo, useSyncExternalStore } from "react";
import { toast } from "sonner";
import type { Opportunity } from "@/shared/view-models";
import { deadlineTier } from "@/shared/lib/format";
import { PageHeader } from "@/shared/ui/page-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { endPosition, useMoveOpportunity, useOpportunities } from "../hooks";
import {
  BOARD_STATUSES as STATUS_ORDER,
  boardStatusOf,
  RESULT_STATUSES,
  statusFull,
  statusLabel,
  type BoardStatus,
} from "../status";
import { MobileBoard } from "./mobile-board";
import { tenderDeadline } from "./parts";

// Desktop-Board (mit @dnd-kit) nur auf großen Bildschirmen und erst bei Bedarf laden.
const DesktopBoard = dynamic(() => import("./desktop-board").then((m) => m.DesktopBoard), {
  ssr: false,
  loading: () => <BoardSkeleton />,
});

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

const btnPrimary =
  "bg-primary text-primary-foreground hover:bg-primary/85 focus-visible:ring-ring/60 inline-flex h-9 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-1";

export function AcquisitionBoard() {
  const q = useOpportunities();
  const { moveMany } = useMoveOpportunity();
  const isDesktop = useIsDesktop();
  const items = useMemo(() => q.data ?? [], [q.data]);

  const commit = (opp: Opportunity, status: BoardStatus, positions: { id: string; position: number }[]) => {
    const from = boardStatusOf(opp);
    moveMany(status, positions);
    if (status !== from) toast(`Verschoben nach „${statusFull(status)}“`, { duration: 2200 });
  };
  const moveTo = (opp: Opportunity, status: BoardStatus) => {
    if (status === boardStatusOf(opp)) return;
    commit(opp, status, [{ id: opp.id, position: endPosition(items, status, opp.id) }]);
  };

  return (
    <div className="px-4 pt-6 pb-12 md:px-8 lg:pt-10">
      <PageHeader title="Akquise" description={<BoardSummary items={items} loading={q.isPending} />} />
      <div className="mt-6">
        {q.isPending ? (
          <BoardSkeleton />
        ) : q.isError ? (
          <div className="border-border bg-card max-w-lg rounded-lg border p-6" role="alert">
            <p className="text-foreground font-medium">Die Pipeline konnte nicht geladen werden.</p>
            <p className="text-muted-foreground mt-1 text-[0.8125rem]">{q.error.message}</p>
            <button type="button" onClick={() => q.refetch()} className={`${btnPrimary} mt-4`}>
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

function BoardSummary({ items, loading }: { items: Opportunity[]; loading: boolean }) {
  if (loading) return <>Pipeline wird geladen …</>;
  if (items.length === 0) return <>Übernommene Ausschreibungen von der Prüfung bis zum Zuschlag.</>;
  const active = items.filter((o) => !RESULT_STATUSES.includes(boardStatusOf(o)));
  const urgent = active.filter((o) => deadlineTier(tenderDeadline(o)) === "urgent").length;
  const won = items.filter((o) => boardStatusOf(o) === "won").length;
  return (
    <>
      <span className="text-foreground font-medium tabular-nums">{active.length}</span> in Bearbeitung
      {urgent > 0 && (
        <>
          {" · "}
          <span className="text-foreground font-medium tabular-nums">{urgent}</span> mit Frist in 7 Tagen
        </>
      )}
      {" · "}
      <span className="text-foreground font-medium tabular-nums">{won}</span> gewonnen
      <span className="hidden md:inline">. Karten ziehen oder über das Menü verschieben.</span>
    </>
  );
}

/** Leere Pipeline: eine ruhige Einladung, die Phasen als leise Vorschau. */
function EmptyState() {
  return (
    <section aria-label="Pipeline ist leer" className="bg-muted rounded-lg px-6 py-14 text-center">
      <h2 className="text-foreground text-lg font-semibold tracking-tight">Noch keine Ausschreibungen in der Akquise</h2>
      <p className="text-muted-foreground mx-auto mt-2 max-w-[46ch] text-[0.9375rem] leading-relaxed">
        Übernehmen Sie passende Ausschreibungen aus der Liste. Sie erscheinen hier in der Phase „
        {statusLabel("interesting")}“.
      </p>
      <Link href="/opportunities" className={`${btnPrimary} mt-6`}>
        Zu den Ausschreibungen
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
      <ol className="text-muted-foreground mt-10 flex flex-wrap justify-center gap-x-2 gap-y-1 text-[0.8125rem]" aria-label="Phasen der Pipeline">
        {STATUS_ORDER.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden="true">›</span>}
            {statusLabel(s)}
          </li>
        ))}
      </ol>
    </section>
  );
}

function BoardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Pipeline wird geladen">
      <div className="hidden grid-cols-6 gap-3 md:grid">
        {STATUS_ORDER.map((s, i) => (
          <div key={s} className="bg-muted rounded-lg p-2">
            <Skeleton className="bg-border/60 m-2 h-3 w-20 rounded" />
            <div className="mt-2 flex flex-col gap-2">
              {Array.from({ length: 3 - (i % 3) }, (_, k) => (
                <Skeleton key={k} className="bg-card h-24 rounded-lg" />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2 md:hidden">
        <Skeleton className="bg-muted h-10 rounded-lg" />
        {Array.from({ length: 3 }, (_, k) => (
          <Skeleton key={k} className="bg-muted h-28 rounded-lg" />
        ))}
      </div>
    </div>
  );
}
