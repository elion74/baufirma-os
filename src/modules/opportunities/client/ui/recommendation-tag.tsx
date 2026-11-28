import type { Recommendation } from "@/shared/view-models";
import { RECOMMENDATION_LABEL } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

/**
 * KI-Empfehlung als Plan-Etikett: Rauten-Marker + Text, bewusst ohne Rahmen
 * (sieht nicht wie eine Checkbox oder ein Button aus).
 * Verfolgen = gefüllte Raute · Prüfen = offene Raute · Nicht verfolgen = Strich.
 */
const STYLE: Record<Recommendation, { text: string; marker: React.ReactNode }> = {
  pursue: {
    text: "text-ink font-semibold",
    marker: <path d="M5 1 9 5 5 9 1 5Z" fill="currentColor" />,
  },
  review: {
    text: "text-ink-2 font-medium",
    marker: <path d="M5 1.6 8.4 5 5 8.4 1.6 5Z" fill="none" stroke="currentColor" strokeWidth="1.3" />,
  },
  skip: {
    text: "text-steel",
    marker: <path d="M1.5 5h7" stroke="currentColor" strokeWidth="1.3" />,
  },
};

export function RecommendationTag({
  value,
  className,
}: {
  value: Recommendation | null | undefined;
  className?: string;
}) {
  if (!value) {
    return <span className={cn("text-steel inline-flex items-center text-xs italic", className)}>ohne Empfehlung</span>;
  }
  const s = STYLE[value];
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 text-[0.8125rem] whitespace-nowrap", s.text, className)}
      title={`KI-Empfehlung: ${RECOMMENDATION_LABEL[value]}`}
    >
      <svg viewBox="0 0 10 10" className="size-2.5 shrink-0" aria-hidden="true">
        {s.marker}
      </svg>
      <span>
        <span className="sr-only">Empfehlung: </span>
        {RECOMMENDATION_LABEL[value]}
      </span>
    </span>
  );
}
