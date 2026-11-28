"use client";

import { useMemo, useState } from "react";
import {
  closestCorners,
  pointerWithin,
  type CollisionDetection,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Opportunity } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { groupByStatus, positionBetween, type Columns } from "../hooks";
import {
  BOARD_STATUS_CODE as STATUS_CODE,
  BOARD_STATUSES as STATUS_ORDER,
  boardStatusOf,
  isBoardStatus as isStatus,
  RESULT_STATUSES,
  statusFull,
  statusLabel,
  type BoardStatus as OpportunityStatus,
} from "../status";
import { OpportunityCard, SortableCard } from "./opportunity-card";

type IdCols = Record<OpportunityStatus, string[]>;

/** Zeiger zuerst (präzise bei Maus/Touch), sonst nächstgelegene Ecken (Tastatur). */
const collision: CollisionDetection = (args) => {
  if (args.pointerCoordinates) {
    const hits = pointerWithin(args);
    if (hits.length) {
      // Karte bevorzugen, sonst Spalte
      const card = hits.find((h) => !isStatus(h.id));
      if (card) return [card];
      const col = hits[0];
      const inCol = closestCorners({
        ...args,
        droppableContainers: args.droppableContainers.filter((c) => c.data.current?.status === col.id),
      });
      return inCol.length ? [inCol[0]] : [col];
    }
  }
  return closestCorners(args);
};

const toIdCols = (cols: Columns): IdCols =>
  Object.fromEntries(STATUS_ORDER.map((s) => [s, cols[s].map((o) => o.id)])) as IdCols;

function findContainer(cols: IdCols, id: UniqueIdentifier): OpportunityStatus | null {
  if (isStatus(id)) return id;
  return STATUS_ORDER.find((s) => cols[s].includes(String(id))) ?? null;
}

export function DesktopBoard({
  items,
  onCommit,
  onMove,
}: {
  items: Opportunity[];
  /** Drop abgeschlossen: neuer Status + fraktionale Position */
  onCommit: (opp: Opportunity, status: OpportunityStatus, position: number) => void;
  onMove: (opp: Opportunity, status: OpportunityStatus) => void;
}) {
  const byId = useMemo(() => new Map(items.map((o) => [o.id, o])), [items]);
  const cols = useMemo(() => groupByStatus(items), [items]);
  const [drag, setDrag] = useState<{ id: string; from: OpportunityStatus; cols: IdCols; width?: number } | null>(null);
  const idCols = drag?.cols ?? toIdCols(cols);
  const overStatus = drag ? findContainer(drag.cols, drag.id) : null;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const titleOf = (id: UniqueIdentifier) => byId.get(String(id))?.match.tender.title ?? "Karte";
  const describe = (id: UniqueIdentifier, overId: UniqueIdentifier | undefined) => {
    if (!drag || overId === undefined) return "";
    const s = findContainer(drag.cols, overId);
    if (!s) return "";
    const idx = drag.cols[s].indexOf(String(id));
    const n = drag.cols[s].length;
    return `Spalte ${statusFull(s)}, Position ${idx < 0 ? n + 1 : idx + 1} von ${Math.max(n, 1)}.`;
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => `„${titleOf(active.id)}“ aufgenommen. Mit den Pfeiltasten verschieben, Leertaste zum Ablegen, Escape zum Abbrechen.`,
    onDragOver: ({ active, over }) => (over ? `„${titleOf(active.id)}“ über ${describe(active.id, over.id)}` : `„${titleOf(active.id)}“ befindet sich über keiner Spalte.`),
    onDragEnd: ({ active, over }) => (over ? `„${titleOf(active.id)}“ abgelegt: ${describe(active.id, over.id)}` : `„${titleOf(active.id)}“ abgelegt.`),
    onDragCancel: ({ active }) => `Verschieben abgebrochen. „${titleOf(active.id)}“ ist zurück an der Ausgangsposition.`,
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    const base = toIdCols(cols);
    const from = findContainer(base, active.id);
    if (from) setDrag({ id: String(active.id), from, cols: base, width: active.rect.current.initial?.width });
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !drag) return;
    const a = findContainer(drag.cols, active.id);
    const b = findContainer(drag.cols, over.id);
    if (!a || !b || a === b) return;
    setDrag((d) => {
      if (!d) return d;
      const fromList = d.cols[a].filter((x) => x !== String(active.id));
      const toList = [...d.cols[b]];
      const overIdx = toList.indexOf(String(over.id));
      const insertAt = isStatus(over.id) || overIdx < 0 ? toList.length : overIdx;
      toList.splice(insertAt, 0, String(active.id));
      return { ...d, cols: { ...d.cols, [a]: fromList, [b]: toList } };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const d = drag;
    setDrag(null);
    if (!d || !over) return;
    const status = findContainer(d.cols, active.id);
    if (!status) return;
    let list = d.cols[status];
    const oldIdx = list.indexOf(String(active.id));
    const overIdx = isStatus(over.id) ? list.length - 1 : list.indexOf(String(over.id));
    if (overIdx >= 0 && oldIdx !== overIdx) list = arrayMove(list, oldIdx, overIdx);
    const idx = list.indexOf(String(active.id));
    const opp = byId.get(String(active.id));
    if (!opp) return;
    const from = boardStatusOf(opp);
    const original = cols[from].map((o) => o.id);
    if (status === from && original.indexOf(opp.id) === idx) return; // nichts geändert
    const prev = list[idx - 1] ? byId.get(list[idx - 1])?.position : undefined;
    const next = list[idx + 1] ? byId.get(list[idx + 1])?.position : undefined;
    onCommit(opp, status, positionBetween(prev, next));
  };

  const active = drag ? byId.get(drag.id) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDrag(null)}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Zum Aufnehmen einer Karte Leertaste oder Eingabetaste drücken. Mit den Pfeiltasten zwischen Spalten und Positionen bewegen, erneut Leertaste zum Ablegen, Escape zum Abbrechen. Alternativ das Menü „Status ändern“ verwenden.",
        },
      }}
    >
      <div className="overflow-x-auto overscroll-x-contain pb-2 lg:overflow-visible">
        <div className="grid min-w-max grid-cols-[repeat(4,17rem)_repeat(2,13.5rem)] lg:min-w-0 lg:grid-cols-[repeat(4,minmax(0,1fr))_repeat(2,minmax(0,0.92fr))]">
          {/* Legende wie im Planrand: laufende Phasen | Ergebnis */}
          <p className="label-mono text-steel col-span-4 flex items-center gap-2 pb-1.5 !text-[0.625rem]" aria-hidden="true">
            <span>Phasen 01–04</span>
            <span className="bg-rule h-px flex-1" />
          </p>
          <p className="label-mono text-steel col-span-2 flex items-center gap-2 pb-1.5 pl-3 !text-[0.625rem]" aria-hidden="true">
            <span>Ergebnis</span>
            <span className="bg-rule h-px flex-1" />
          </p>
          <div className="col-span-6 grid grid-cols-subgrid" role="list" aria-label="Akquise-Pipeline">
            {STATUS_ORDER.map((s, i) => (
              <Column
                key={s}
                status={s}
                first={i === 0}
                result={RESULT_STATUSES.includes(s)}
                ids={idCols[s]}
                byId={byId}
                onMove={onMove}
                highlighted={!!drag && overStatus === s && drag.from !== s}
              />
            ))}
          </div>
        </div>
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.215, 0.61, 0.355, 1)" }}>
        {active ? <OpportunityCard opp={active} onMove={() => {}} overlay style={{ width: drag?.width }} /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function Column({
  status,
  ids,
  byId,
  onMove,
  highlighted,
  first,
  result,
}: {
  status: OpportunityStatus;
  ids: string[];
  byId: Map<string, Opportunity>;
  onMove: (opp: Opportunity, status: OpportunityStatus) => void;
  highlighted: boolean;
  first: boolean;
  result: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status, data: { type: "column" } });
  const active = highlighted || (isOver && ids.length === 0);
  return (
    <section
      role="listitem"
      aria-label={`${statusFull(status)}, ${ids.length} ${ids.length === 1 ? "Chance" : "Chancen"}`}
      className={cn(
        "border-rule flex min-h-[calc(100dvh-15rem)] flex-col border-r",
        first && "border-l",
        result && "bg-[color-mix(in_srgb,var(--concrete)_45%,transparent)]",
        status === "won" && "ml-3 border-l",
      )}
    >
      <ColumnHeader status={status} count={ids.length} active={active} />
      <SortableContext id={status} items={ids} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={cn(
            "flex flex-1 flex-col gap-2 p-2 transition-colors duration-150",
            active && "bg-[color-mix(in_srgb,var(--mark)_4%,transparent)]",
          )}
        >
          {ids.map((id) => {
            const o = byId.get(id);
            return o ? <SortableCard key={id} opp={o} onMove={onMove} /> : null;
          })}
          {ids.length === 0 && (
            <div
              className={cn(
                "text-steel grid min-h-24 place-items-center rounded-[3px] border border-dashed text-center font-mono text-[0.6875rem]",
                active ? "border-[var(--mark)] text-[var(--mark-ink)]" : "border-rule",
              )}
            >
              {active ? "Hier ablegen" : status === "won" ? "Noch kein Zuschlag" : status === "lost" ? "Keine Absagen" : "Keine Chancen in dieser Phase"}
            </div>
          )}
        </div>
      </SortableContext>
    </section>
  );
}

export function ColumnHeader({ status, count, active }: { status: OpportunityStatus; count: number; active?: boolean }) {
  return (
    <header className="border-rule bg-paper relative flex h-[3.25rem] items-center gap-2.5 border-y px-3 pt-0.5">
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 -top-px h-[3px] transition-colors duration-150",
          active ? "bg-[var(--mark)]" : status === "lost" ? "bg-steel" : "bg-ink",
        )}
      />
      <span className="font-display text-ink text-[2rem] leading-[0.85] font-semibold tabular-nums">{STATUS_CODE[status]}</span>
      <span className="text-ink-2 line-clamp-2 flex-1 text-[0.8125rem] leading-[1.15] font-medium">{statusLabel(status)}</span>
      <span
        className={cn(
          "inline-flex h-5 min-w-5 items-center justify-center rounded-[2px] px-1 font-mono text-[0.6875rem] tabular-nums",
          count > 0 ? "bg-ink text-paper" : "border-rule text-steel border",
        )}
        aria-label={`${count} Chancen`}
      >
        {count}
      </span>
    </header>
  );
}
