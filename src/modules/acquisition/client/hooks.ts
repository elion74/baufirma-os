"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { ChecklistItem, Opportunity } from "@/shared/view-models";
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

/** Position am Ende einer Spalte (ohne die Karte selbst). */
export function endPosition(list: readonly Opportunity[] | undefined, status: BoardStatus, exceptId?: string) {
  const col = (list ?? []).filter((o) => boardStatusOf(o) === status && o.id !== exceptId).sort(byPosition);
  return positionBetween(col.at(-1)?.position, undefined);
}

/* ───────────────────────── Queries ───────────────────────── */

const LIST_KEY = apiKey("acquisition.list");
const getKey = (id: string) => apiKey("acquisition.get", { id });

export function useOpportunities() {
  return useApiQuery("acquisition.list", undefined);
}

export function useOpportunity(id: string) {
  return useApiQuery("acquisition.get", { id });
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

/** Karte verschieben (Board-Phase + Position). Optimistisch, Rollback + Toast bei Fehler. */
export function useMoveOpportunity() {
  const opt = useOptimistic();
  const m = useApiMutation("acquisition.move");
  const move = (input: { id: string; status: BoardStatus; position: number }) => {
    const c = toContract(input.status);
    const snap = opt.apply(input.id, { status: c.status, position: input.position });
    m.mutate(
      { id: input.id, status: c.status, position: input.position },
      {
        onError: () => {
          opt.rollback(snap);
          toast.error("Status konnte nicht gespeichert werden", { description: "Die Karte wurde zurückgesetzt." });
        },
        onSettled: () => opt.settle(input.id),
      },
    );
  };
  return { move, isPending: m.isPending };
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
