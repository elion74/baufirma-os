import { cn } from "@/shared/lib/utils";

/** Messpunkt-Signatur: Kreuz im Kreis (identisch zur App-Shell). */
export function SurveyMark({ className, strokeWidth = 1.6 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth={strokeWidth} />
      <path d="M12 2v20M2 12h20" stroke="currentColor" strokeWidth={strokeWidth} />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}
