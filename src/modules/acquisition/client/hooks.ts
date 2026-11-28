"use client";

import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ChecklistItem, Opportunity, OpportunityStatus } from "@/shared/view-models";
import { apiKey, useApiMutation, useApiQuery } from "@/shared/api/hooks";

import { BOARD_STATUSES, boardStatusOf, toContract, type BoardStatus } from "./status";

export * from "./status";

/* ───────────────────────── Spalten / Bauphasen ───────────────────────── */

const byPosition = (a: Opportunity, b: Opportunity) =>
  a.position - b.position || a.createdAt.localeCompare(b.createdAt);

export type Columns = Record<BoardStatus, Opportunity[]>;

/** Gruppiert nach Board-Phase, sortiert nach Position. */
export function groupByStatus(list: readonly Opportunity[]): Columns {
  const cols = Object.fromEntries(BOARD_STATUSES.map((s) => [s, [] as Opportunity[]])) as Columns;
  for (const o of list) cols[boardStatusOf(o)].push(o);
  for (const s of BOARD_STATUSES) cols[s].sort(byPosition);
  return cols;
}

/**
 * Fraktionale Position zwischen zwei Nachbarn – so genügt eine einzige `move`-Mutation,
 * die übrigen Karten behalten ihre Position.
 */
export function positionBetween(prev: number | undefined, next: number | undefined): number {
  if (prev === undefined && next === undefined) return 0;
  if (prev === undefined) return next! - 1;
  if (next === undefined) return prev + 1;
  return (prev + next) / 2;
}

/**
 * Positionen für einen Drop. `ordered` = gewünschte Reihenfolge der Zielspalte inkl. bewegter Karte.
 * Normalfall: nur die bewegte Karte bekommt eine fraktionale Position zwischen ihren Nachbarn.
 * Sind die Nachbarn nicht streng aufsteigend (Gleichstand, Altdaten, Genauigkeit erschöpft),
 * wird die ganze Spalte 0…n-1 neu nummeriert – nur geänderte Karten werden gesendet.
 */
export function planPositions(ordered: readonly Opportunity[], movedId: string): { id: string; position: number }[] {
  const idx = ordered.findIndex((o) => o.id === movedId);
  const others = ordered.filter((o) => o.id !== movedId);
  const strictlySorted = others.every((o, i) => i === 0 || others[i - 1].position < o.position);
  const prev = ordered[idx - 1]?.position;
  const next = ordered[idx + 1]?.position;
  const pos = positionBetween(prev, next);
  const fits = Number.isFinite(pos) && (prev === undefined || prev < pos) && (next === undefined || pos < next);
  if (strictlySorted && fits) return [{ id: movedId, position: pos }];
  return ordered.flatMap((o, i) => (o.id === movedId || o.position !== i ? [{ id: o.id, position: i }] : []));
}

/** Position am Ende einer Spalte (ohne die Karte selbst). */
export function endPosition(list: readonly Opportunity[] | undefined, status: BoardStatus, exceptId?: string) {
  const col = (list ?? []).filter((o) => boardStatusOf(o) === status && o.id !== exceptId).sort(byPosition);
  return positionBetween(col.at(-1)?.position, undefined);
}

/* ───────────────────────── Queries ───────────────────────── */

const LIST_KEY = apiKey("acquisition.list");
const getKey = (id: string) => apiKey("acquisition.get", { id });

/* ───────── Ausstehende Verschiebungen (überleben Reload) ─────────
 * Jede Verschiebung wird vor dem Senden in localStorage vorgemerkt und erst nach erfolgreichem
 * Speichern entfernt. Gelesene Daten werden mit den vorgemerkten Werten überlagert – ein Refetch
 * oder Reload vor dem Speichern zeigt also nie die alte Reihenfolge. Übrig gebliebene Einträge
 * (Reload/Tab geschlossen während des Speicherns) werden beim nächsten Laden nachgesendet.
 */
type PendingMove = { id: string; status: OpportunityStatus; position: number; seq: number };
const PENDING_KEY = "foresight.acquisition.pendingMoves.v1";

function readPending(): Record<string, PendingMove> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) ?? "{}") as Record<string, PendingMove>;
  } catch {
    return {};
  }
}
function writePending(p: Record<string, PendingMove>) {
  try {
    if (Object.keys(p).length) localStorage.setItem(PENDING_KEY, JSON.stringify(p));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    /* Private Mode – dann nur im Speicher */
  }
}
/** Eintrag entfernen, sofern er nicht inzwischen von einer neueren Verschiebung ersetzt wurde. */
function clearPending(entries: readonly PendingMove[]) {
  const p = readPending();
  for (const e of entries) if (p[e.id]?.seq === e.seq) delete p[e.id];
  writePending(p);
}

const overlay = <T extends Pick<Opportunity, "id" | "status" | "position">>(o: T, p: Record<string, PendingMove>): T =>
  p[o.id] ? { ...o, status: p[o.id].status, position: p[o.id].position } : o;
const selectList = (list: Opportunity[]) => {
  const p = readPending();
  return Object.keys(p).length ? list.map((o) => overlay(o, p)) : list;
};
const selectOne = (o: Opportunity) => overlay(o, readPending());

/** Alle Schreibvorgänge laufen nacheinander; neu geladen wird erst, wenn die Schlange leer ist. */
let seq = 0;
let queue: Promise<void> = Promise.resolve();
let inFlight = 0;
let staleFlushed = false;

function enqueue(qc: QueryClient, ids: readonly string[], job: () => Promise<void>) {
  inFlight++;
  queue = queue
    .then(job)
    .catch(() => undefined)
    .finally(() => {
      inFlight--;
      if (inFlight === 0) {
        void qc.invalidateQueries({ queryKey: LIST_KEY });
        for (const id of ids) void qc.invalidateQueries({ queryKey: getKey(id) });
      }
    });
}

export function useOpportunities() {
  const qc = useQueryClient();
  const m = useApiMutation("acquisition.move");
  // Beim ersten Laden: vorgemerkte, noch nicht gespeicherte Verschiebungen nachsenden
  useEffect(() => {
    if (staleFlushed) return;
    staleFlushed = true;
    const stale = Object.values(readPending()).sort((a, b) => a.seq - b.seq);
    if (!stale.length) return;
    seq = Math.max(seq, ...stale.map((e) => e.seq));
    enqueue(
      qc,
      stale.map((e) => e.id),
      async () => {
        for (const e of stale) {
          await m.mutateAsync({ id: e.id, status: e.status, position: e.position }).catch(() => undefined);
          clearPending([e]);
        }
      },
    );
  }, [qc, m]);
  return useApiQuery("acquisition.list", undefined, { select: selectList });
}

export function useOpportunity(id: string) {
  return useApiQuery("acquisition.get", { id }, { select: selectOne });
}

/* ───────────────────────── Mutationen ───────────────────────── */

type Patch = Partial<Pick<Opportunity, "status" | "position" | "checklist">>;
type Snapshot = { prevList?: Opportunity[]; prevOne?: Opportunity; id: string };

/**
 * Optimistisches Patchen in Liste und Detail-Cache – synchron, damit nach einem Drop
 * kein Frame mit der alten Reihenfolge aufblitzt. Laufende Fetches werden ohne Revert verworfen.
 */
function useOptimistic() {
  const qc = useQueryClient();
  const apply = (id: string, patch: Patch | ((o: Opportunity) => Patch)): Snapshot => {
    const prevList = qc.getQueryData<Opportunity[]>(LIST_KEY);
    const prevOne = qc.getQueryData<Opportunity>(getKey(id));
    const fn = typeof patch === "function" ? patch : () => patch;
    qc.setQueryData<Opportunity[]>(LIST_KEY, (old) => old?.map((o) => (o.id === id ? { ...o, ...fn(o) } : o)));
    qc.setQueryData<Opportunity>(getKey(id), (old) => (old ? { ...old, ...fn(old) } : old));
    void qc.cancelQueries({ queryKey: LIST_KEY }, { revert: false });
    void qc.cancelQueries({ queryKey: getKey(id) }, { revert: false });
    return { prevList, prevOne, id };
  };
  const rollback = (snap: Snapshot) => {
    qc.setQueryData(LIST_KEY, snap.prevList);
    qc.setQueryData(getKey(snap.id), snap.prevOne);
  };
  const settle = (id: string) =>
    Promise.all([qc.invalidateQueries({ queryKey: LIST_KEY }), qc.invalidateQueries({ queryKey: getKey(id) })]);
  return { apply, rollback, settle };
}

/**
 * Karten verschieben (Board-Phase + Position). Mehrere Karten (Neu-Nummerierung einer Spalte) werden
 * gemeinsam optimistisch gesetzt, dauerhaft vorgemerkt und über eine globale Schlange nacheinander
 * gespeichert; neu geladen wird erst, wenn alle Schreibvorgänge durch sind. Fehler → Rollback + Toast.
 */
export function useMoveOpportunity() {
  const opt = useOptimistic();
  const qc = useQueryClient();
  const m = useApiMutation("acquisition.move");
  const moveMany = (status: BoardStatus, moves: { id: string; position: number }[]) => {
    if (!moves.length) return;
    const c = toContract(status);
    const entries = moves.map((mv) => ({ id: mv.id, status: c.status, position: mv.position, seq: ++seq }));
    writePending({ ...readPending(), ...Object.fromEntries(entries.map((e) => [e.id, e])) });
    const snaps = entries.map((e) => opt.apply(e.id, { status: e.status, position: e.position }));
    enqueue(
      qc,
      entries.map((e) => e.id),
      async () => {
        try {
          for (const e of entries) {
            await m.mutateAsync({ id: e.id, status: e.status, position: e.position });
            clearPending([e]);
          }
        } catch {
          clearPending(entries);
          // Rückwärts zurücksetzen: am Ende steht die Liste von vor dem Drop
          for (const s of [...snaps].reverse()) opt.rollback(s);
          toast.error("Status konnte nicht gespeichert werden", { description: "Die Karte wurde zurückgesetzt." });
        }
      },
    );
  };
  const move = (input: { id: string; status: BoardStatus; position: number }) =>
    moveMany(input.status, [{ id: input.id, position: input.position }]);
  return { move, moveMany, isPending: m.isPending };
}

export function useToggleChecklistItem() {
  const opt = useOptimistic();
  const m = useApiMutation("acquisition.toggleChecklistItem");
  const toggle = (input: { id: string; itemId: string; done: boolean }) => {
    const snap = opt.apply(input.id, (o) => ({
      checklist: o.checklist?.map((c: ChecklistItem) => (c.id === input.itemId ? { ...c, done: input.done } : c)) ?? null,
    }));
    m.mutate(input, {
      onError: () => {
        opt.rollback(snap);
        toast.error("Checkliste konnte nicht aktualisiert werden");
      },
      onSettled: () => opt.settle(input.id),
    });
  };
  return { toggle };
}

/** Mutationen, die Unterlisten erweitern: danach Liste + Detail neu laden. */
function useInvalidateOpp() {
  const qc = useQueryClient();
  return (id: string) =>
    Promise.all([qc.invalidateQueries({ queryKey: LIST_KEY }), qc.invalidateQueries({ queryKey: getKey(id) })]);
}

export function useAddNote() {
  const inv = useInvalidateOpp();
  return useApiMutation("acquisition.addNote", {
    onError: () => toast.error("Notiz konnte nicht gespeichert werden"),
    onSettled: (_d, _e, v) => inv(v.id),
  });
}

export function useAddContact() {
  const inv = useInvalidateOpp();
  return useApiMutation("acquisition.addContact", {
    onError: () => toast.error("Ansprechpartner konnte nicht gespeichert werden"),
    onSettled: (_d, _e, v) => inv(v.opportunityId),
  });
}

export function useAddDeadline() {
  const inv = useInvalidateOpp();
  return useApiMutation("acquisition.addDeadline", {
    onError: () => toast.error("Frist konnte nicht gespeichert werden"),
    onSettled: (_d, _e, v) => inv(v.opportunityId),
  });
}

export function useGenerateChecklist() {
  const inv = useInvalidateOpp();
  return useApiMutation("acquisition.generateChecklist", {
    onError: () => toast.error("Checkliste konnte nicht erstellt werden", { description: "Bitte erneut versuchen." }),
    onSettled: (_d, _e, v) => inv(v.id),
  });
}
