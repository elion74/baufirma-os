"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  closestCorners,
  defaultDropAnimationSideEffects,
  pointerWithin,
  type CollisionDetection,
  DndContext,
  DragOverlay,
  type DropAnimation,
  KeyboardSensor,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Opportunity } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { groupByStatus, planPositions, type Columns } from "../hooks";
import {
  BOARD_STATUSES as STATUS_ORDER,
  boardStatusOf,
  isBoardStatus as isStatus,
  RESULT_STATUSES,
  statusFull,
  type BoardStatus as OpportunityStatus,
} from "../status";
import { OpportunityCard } from "./opportunity-card";
import { SortableCard } from "./sortable-card";
import { ColumnHeader } from "./column-header";
export { ColumnHeader };

type IdCols = Record<OpportunityStatus, string[]>;
type Drag = { id: string; from: OpportunityStatus; cols: IdCols; width?: number; origin: string };

const EASE = "cubic-bezier(0.2, 0, 0, 1)";
const LIFT = 1.02;

/**
 * Drop: Overlay gleitet an den Zielplatz und senkt sich dabei (Maß/Schatten zurück);
 * die echte Karte bleibt bis zur Landung unsichtbar – kein Doppelbild.
 */
const dropAnimation: DropAnimation = {
  duration: 200,
  easing: EASE,
  sideEffects: (args) => {
    const card = args.dragOverlay.node.firstElementChild as HTMLElement | null;
    // Größe gleicht dnd-kit selbst an (Wrapper-Scale auf das Zielmaß) – hier nur den Schatten absenken
    card?.animate([{}, { boxShadow: "none" }], {
      duration: 200,
      easing: EASE,
      fill: "forwards",
    });
    return defaultDropAnimationSideEffects({ styles: { active: { opacity: "0" } } })(args);
  },
};

const toIdCols = (cols: Columns): IdCols =>
  Object.fromEntries(STATUS_ORDER.map((s) => [s, cols[s].map((o) => o.id)])) as IdCols;

function findContainer(cols: IdCols, id: UniqueIdentifier): OpportunityStatus | null {
  if (isStatus(id)) return id;
  return STATUS_ORDER.find((s) => cols[s].includes(String(id))) ?? null;
}

/** Portal-Ziel erst nach dem Mount (SSR-sicher). */
const noop = () => () => {};
const useMounted = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

export function DesktopBoard({
  items,
  onCommit,
  onMove,
}: {
  items: Opportunity[];
  /** Drop abgeschlossen: neuer Status + Positionen (Karte selbst und ggf. neu nummerierte Nachbarn) */
  onCommit: (opp: Opportunity, status: OpportunityStatus, positions: { id: string; position: number }[]) => void;
  onMove: (opp: Opportunity, status: OpportunityStatus) => void;
}) {
  const mounted = useMounted();
  const byId = useMemo(() => new Map(items.map((o) => [o.id, o])), [items]);
  const cols = useMemo(() => groupByStatus(items), [items]);
  const [drag, setDrag] = useState<Drag | null>(null);
  /**
   * Reihenfolge direkt nach dem Drop, bis die (optimistisch gepatchten) Daten ankommen. React Query
   * benachrichtigt asynchron – ohne diese Brücke rendert ein Frame die alte Spalte, die Karte springt
   * zurück und die Drop-Animation fliegt zur Ausgangsposition.
   */
  const [landed, setLanded] = useState<{ cols: IdCols; items: Opportunity[] } | null>(null);
  const idCols = drag?.cols ?? (landed && landed.items === items ? landed.cols : toIdCols(cols));
  const overStatus = drag ? findContainer(drag.cols, drag.id) : null;

  // Aktuelle Spaltenbelegung während des Ziehens – für Kollision und Tastatur-Koordinatengeber
  const colsRef = useRef<IdCols | null>(null);
  useEffect(() => {
    colsRef.current = drag?.cols ?? null;
  }, [drag]);

  // Während des Ziehens: Greif-Cursor überall, keine Textauswahl
  const dragging = !!drag;
  useEffect(() => {
    if (!dragging) return;
    const s = document.body.style;
    const prev = [s.cursor, s.userSelect] as const;
    s.cursor = "grabbing";
    s.userSelect = "none";
    return () => {
      s.cursor = prev[0];
      s.userSelect = prev[1];
    };
  }, [dragging]);

  /**
   * Treffer am Zeiger (Maus/Touch) bzw. – bei Tastatur – am oberen Bereich der gezogenen Karte.
   * Karte vor Spalte. Im Leerraum einer Spalte zählt die nächstgelegene Karte (unterhalb der letzten
   * → letzte Karte), damit der Platzhalter dort erscheint, wo die Karte landet. Leere Spalte → Spalte.
   */
  const collision: CollisionDetection = useCallback((args) => {
    const r = args.collisionRect;
    const point = args.pointerCoordinates ?? { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 24) };
    const hits = pointerWithin({ ...args, pointerCoordinates: point });
    const card = hits.find((h) => !isStatus(h.id));
    if (card) return [card];
    const colHit = hits.find((h) => isStatus(h.id));
    if (!colHit) return closestCorners(args);
    const ids = colsRef.current?.[colHit.id as OpportunityStatus] ?? [];
    let best: { id: string; d: number } | null = null;
    for (const id of ids) {
      const rect = args.droppableRects.get(id);
      if (!rect) continue;
      const d = point.y < rect.top ? rect.top - point.y : point.y > rect.bottom ? point.y - rect.bottom : 0;
      if (!best || d < best.d) best = { id, d };
    }
    const hit = best ? args.droppableContainers.find((c) => c.id === best.id) : undefined;
    return hit && best ? [{ id: hit.id, data: { droppableContainer: hit, value: best.d } }] : [colHit];
  }, []);

  /**
   * ←/→ springt in die Nachbarspalte (auch wenn sie leer ist), ↑/↓ bewegt innerhalb der Spalte.
   * `sortableKeyboardCoordinates` kennt nur sortierbare Karten und erreicht leere Spalten nicht.
   */
  const keyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
    const dir = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
    if (!dir) return sortableKeyboardCoordinates(event, args);
    const { active, collisionRect, droppableRects } = args.context;
    const current = colsRef.current && active ? findContainer(colsRef.current, active.id) : null;
    if (!current || !collisionRect) return undefined;
    const target = STATUS_ORDER[STATUS_ORDER.indexOf(current) + dir];
    if (!target) return undefined;
    const rect = droppableRects.get(target);
    if (!rect) return undefined;
    event.preventDefault();
    // Karte an den Kopf der Zielspalte setzen (unterhalb des Spaltenkopfs)
    return { x: rect.left + 8, y: rect.top + 44 };
  };

  // Maus statt Pointer: Touch-Pointer würden sonst die Long-Press-Verzögerung umgehen
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates }),
  );

  const titleOf = (id: UniqueIdentifier) => byId.get(String(id))?.match.tender.title ?? "Karte";
  const describe = (id: UniqueIdentifier, overId: UniqueIdentifier | undefined) => {
    if (!drag || overId === undefined) return "";
    const s = findContainer(drag.cols, overId);
    if (!s) return "";
    const list = drag.cols[s];
    // Innerhalb der Spalte zeigt die Karte unter dem Ziel die künftige Position an
    const overIdx = isStatus(overId) ? -1 : list.indexOf(String(overId));
    const idx = overIdx >= 0 ? overIdx : list.indexOf(String(id));
    const n = list.length;
    return `Spalte ${statusFull(s)}, Position ${idx < 0 ? n + 1 : idx + 1} von ${Math.max(n, 1)}.`;
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => `„${titleOf(active.id)}“ aufgenommen. Mit den Pfeiltasten verschieben, Leertaste zum Ablegen, Escape zum Abbrechen.`,
    onDragOver: ({ active, over }) => (over ? `„${titleOf(active.id)}“ über ${describe(active.id, over.id)}` : `„${titleOf(active.id)}“ befindet sich über keiner Spalte.`),
    onDragEnd: ({ active, over }) => (over ? `„${titleOf(active.id)}“ abgelegt: ${describe(active.id, over.id)}` : `„${titleOf(active.id)}“ abgelegt.`),
    onDragCancel: ({ active }) => `Verschieben abgebrochen. „${titleOf(active.id)}“ ist zurück an der Ausgangsposition.`,
  };

  const onDragStart = ({ active, activatorEvent }: DragStartEvent) => {
    const base = toIdCols(cols);
    const from = findContainer(base, active.id);
    if (!from) return;
    const rect = active.rect.current.initial;
    // Anheben um den Greifpunkt – die Karte bleibt exakt unter Finger/Zeiger
    const pt =
      activatorEvent && "touches" in activatorEvent
        ? (activatorEvent as TouchEvent).touches[0]
        : activatorEvent && "clientX" in activatorEvent
          ? (activatorEvent as MouseEvent)
          : null;
    const origin = rect && pt ? `${pt.clientX - rect.left}px ${pt.clientY - rect.top}px` : "50% 50%";
    colsRef.current = base;
    setDrag({ id: String(active.id), from, cols: base, width: rect?.width, origin });
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    setDrag((d) => {
      if (!d) return d;
      const a = findContainer(d.cols, active.id);
      const b = findContainer(d.cols, over.id);
      if (!a || !b || a === b) return d;
      const fromList = d.cols[a].filter((x) => x !== String(active.id));
      const toList = d.cols[b].filter((x) => x !== String(active.id));
      const overIdx = toList.indexOf(String(over.id));
      let insertAt = toList.length;
      if (!isStatus(over.id) && overIdx >= 0) {
        // Unterhalb der Mitte der Zielkarte → danach einfügen
        const t = active.rect.current.translated;
        const below = t ? t.top + t.height / 2 > over.rect.top + over.rect.height / 2 : false;
        insertAt = overIdx + (below ? 1 : 0);
      }
      toList.splice(insertAt, 0, String(active.id));
      const next = { ...d, cols: { ...d.cols, [a]: fromList, [b]: toList } };
      colsRef.current = next.cols;
      return next;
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
    const opp = byId.get(String(active.id));
    if (!opp) return;
    const from = boardStatusOf(opp);
    if (status === from && cols[from].map((o) => o.id).join() === list.join()) return; // nichts geändert
    const ordered = list.map((id) => byId.get(id)).filter((o): o is Opportunity => !!o);
    setLanded({ cols: { ...d.cols, [status]: list }, items });
    onCommit(opp, status, planPositions(ordered, opp.id));
  };

  const active = drag ? byId.get(drag.id) : null;

  const overlay = (
    <DragOverlay dropAnimation={dropAnimation} zIndex={60}>
      {active ? (
        <OpportunityCard
          opp={active}
          onMove={() => {}}
          overlay
          data-testid="drag-overlay"
          className="animate-in zoom-in-[0.98] duration-150"
          style={{ width: drag?.width, scale: String(LIFT), transformOrigin: drag?.origin }}
        />
      ) : null}
    </DragOverlay>
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      autoScroll={{ threshold: { x: 0.15, y: 0.12 }, acceleration: 12 }}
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
      {/* Fluides Raster mit Mindestbreiten; reicht der Platz nicht (1024/1280, Seitenleiste), scrollt nur das Board horizontal. */}
      <div className="-mx-4 overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 pb-2 md:-mx-8 md:px-8">
        <div
          className="grid grid-cols-[repeat(4,minmax(11.5rem,1fr))_repeat(2,minmax(10rem,0.9fr))] gap-3"
          role="list"
          aria-label="Akquise-Pipeline"
        >
          {STATUS_ORDER.map((s) => (
            <Column
              key={s}
              status={s}
              result={RESULT_STATUSES.includes(s)}
              ids={idCols[s]}
              byId={byId}
              onMove={onMove}
              dragging={dragging}
              highlighted={dragging && overStatus === s && drag?.from !== s}
            />
          ))}
        </div>
      </div>
      {/* Portal: Vorfahren mit transform (Seitenübergang im Shell) würden das fixierte Overlay sonst versetzen. */}
      {mounted ? createPortal(overlay, document.body) : null}
    </DndContext>
  );
}

function Column({
  status,
  ids,
  byId,
  onMove,
  highlighted,
  dragging,
  result,
}: {
  status: OpportunityStatus;
  ids: string[];
  byId: Map<string, Opportunity>;
  onMove: (opp: Opportunity, status: OpportunityStatus) => void;
  highlighted: boolean;
  dragging: boolean;
  result: boolean;
}) {
  // Ganze Spalte (Kopf + Leerraum) ist Ablagefläche
  const { setNodeRef } = useDroppable({ id: status, data: { type: "column" } });
  return (
    <section
      ref={setNodeRef}
      role="listitem"
      aria-label={`${statusFull(status)}, ${ids.length} ${ids.length === 1 ? "Ausschreibung" : "Ausschreibungen"}`}
      className={cn(
        "flex min-h-[calc(100dvh-14rem)] min-w-0 flex-col rounded-lg p-1.5 transition-colors duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
        highlighted ? "bg-brand-50" : result ? "bg-muted/60" : "bg-muted",
      )}
    >
      <ColumnHeader status={status} count={ids.length} active={highlighted} />
      <SortableContext id={status} items={ids} strategy={verticalListSortingStrategy}>
        <div className="flex flex-1 flex-col gap-2 p-0.5">
          {ids.map((id) => {
            const o = byId.get(id);
            return o ? <SortableCard key={id} opp={o} onMove={onMove} /> : null;
          })}
          {ids.length === 0 && (
            <div
              className={cn(
                "grid min-h-24 place-items-center rounded-lg border border-dashed px-3 text-center text-xs transition-colors",
                highlighted ? "border-brand/50 text-brand" : "text-muted-foreground border-border",
              )}
            >
              {highlighted || dragging
                ? "Hier ablegen"
                : status === "won"
                  ? "Noch kein Zuschlag"
                  : status === "lost"
                    ? "Keine Absagen"
                    : "Leer"}
            </div>
          )}
        </div>
      </SortableContext>
    </section>
  );
}
