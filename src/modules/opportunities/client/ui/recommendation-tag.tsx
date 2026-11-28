import type { Recommendation } from "@/shared/contracts";
import { RECOMMENDATION_LABEL } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

const STYLE: Record<Recommendation, { box: string; glyph: React.ReactNode }> = {
  pursue: {
    box: "border-ink text-ink [&_svg]:bg-ink [&_svg]:text-paper",
    glyph: <path d="M2.2 5.2 4.2 7.1 7.8 3" fill="none" stroke="currentColor" strokeWidth="1.4" />,
  },
  review: {
    box: "border-ink-2/60 text-ink",
    glyph: <circle cx="5" cy="5" r="3" fill="none" stroke="currentColor" strokeWidth="1.3" />,
  },
  skip: {
    box: "border-rule text-steel",
    glyph: <path d="M2 5h6" stroke="currentColor" strokeWidth="1.4" />,
  },
};

/** KI-Empfehlung als kompaktes Etikett. `null` → „ohne Empfehlung“. */
export function RecommendationTag({
  value,
  className,
}: {
  value: Recommendation | null | undefined;
  className?: string;
}) {
  if (!value) {
    return (
      <span
        className={cn(
          "text-steel inline-flex h-6 items-center rounded-[2px] border border-dashed border-rule px-1.5 text-xs italic",
          className,
        )}
      >
        ohne Empfehlung
      </span>
    );
  }
  const s = STYLE[value];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-[2px] border px-1.5 text-[0.75rem] font-medium whitespace-nowrap",
        s.box,
        className,
      )}
    >
      <svg viewBox="0 0 10 10" className="size-3 shrink-0 rounded-[1px]" aria-hidden="true">
        {s.glyph}
      </svg>
      {RECOMMENDATION_LABEL[value]}
    </span>
  );
}
