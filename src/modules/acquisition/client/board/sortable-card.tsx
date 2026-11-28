"use client";

/** Ziehbare Karte – eigenes Modul, damit @dnd-kit nur mit dem Desktop-Board geladen wird. */
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Opportunity } from "@/shared/view-models";
import { boardStatusOf } from "../status";
import { OpportunityCard, type CardProps } from "./opportunity-card";

export function SortableCard({ opp, onMove }: { opp: Opportunity; onMove: CardProps["onMove"] }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: opp.id,
    data: { type: "card", status: boardStatusOf(opp) },
    // Andere Karten machen zügig, aber weich Platz
    transition: { duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" },
  });
  return (
    <OpportunityCard
      ref={setNodeRef}
      opp={opp}
      onMove={onMove}
      ghost={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-roledescription="verschiebbare Karte"
    />
  );
}
