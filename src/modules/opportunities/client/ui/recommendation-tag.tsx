import type { Recommendation } from "@/shared/view-models";
import { RECOMMENDATION_LABEL } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

const TONE: Record<Recommendation, string> = {
  pursue: "text-foreground font-medium",
  review: "text-muted-foreground",
  skip: "text-muted-foreground/80",
};

/** KI-Empfehlung als ruhiger Text. */
export function RecommendationTag({
  value,
  className,
}: {
  value: Recommendation | null | undefined;
  className?: string;
}) {
  if (!value) {
    return <span className={cn("text-muted-foreground text-[0.8125rem]", className)}>Keine Empfehlung</span>;
  }
  return (
    <span
      className={cn("text-[0.8125rem] whitespace-nowrap", TONE[value], className)}
      title={`KI-Empfehlung: ${RECOMMENDATION_LABEL[value]}`}
    >
      <span className="sr-only">Empfehlung: </span>
      {RECOMMENDATION_LABEL[value]}
    </span>
  );
}
