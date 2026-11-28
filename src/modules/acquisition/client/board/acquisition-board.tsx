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
  type BoardStatus,
} from "../status";
import { DesktopBoard } from "./desktop-board";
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
          Übernommene Chancen von der Prüfung bis zum Zuschlag.{" "}
          <span className="hidden md:inline">Karten ziehen oder über „Status ändern“ verschieben.</span>
          <span className="md:hidden">Phase wählen, Karten über „Status ändern“ verschieben.</span>
        </p>
      </div>
      <dl className="border-rule bg-card grid grid-cols-3 rounded-[3px] border md:max-w-md lg:min-w-[22rem]" aria-busy={loading}>
        {stats.map((s, i) => (
          <div key={s.label} className={i > 0 ? "border-rule border-l px-3 py-2" : "px-3 py-2"}>
            <dt className="label-mono text-steel !text-[0.625rem] whitespace-nowrap">{s.label}</dt>
            <dd
              className={
                "font-display mt-0.5 text-2xl leading-none font-semibold tabular-nums " +
                (s.alert ? "text-deadline-urgent" : "text-ink")
              }
            >
              {loading ? "–" : s.value}
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}

function EmptyState() {
  return (
    <div className="border-rule bg-plan-grid relative grid min-h-[22rem] place-items-center overflow-hidden rounded-[3px] border border-dashed px-6 text-center">
      <div className="bg-paper border-rule max-w-sm rounded-[3px] border px-6 py-6">
        <p className="label-mono text-steel">Pipeline · leer</p>
        <h2 className="font-display mt-2 text-2xl font-semibold">Noch keine Chancen übernommen</h2>
        <p className="text-ink-2 mt-2 text-sm">
          Übernehmen Sie passende Ausschreibungen aus der Chancen-Liste. Sie erscheinen dann hier in Phase {STATUS_CODE.interesting}.
        </p>
        <Link
          href="/opportunities"
          className="bg-ink text-paper mt-5 inline-flex h-9 items-center gap-2 rounded-[2px] px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--mark-ink)] focus-visible:ring-offset-2"
        >
          Zu den Chancen <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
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
