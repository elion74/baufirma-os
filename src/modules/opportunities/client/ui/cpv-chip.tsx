import type { CpvCode } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";

/** CPV-Code als schlichter Kleintext; Label optional. */
export function CpvChip({
  cpv,
  withLabel = false,
  className,
}: {
  cpv: CpvCode;
  withLabel?: boolean;
  className?: string;
}) {
  return (
    <span
      title={cpv.label ? `CPV ${cpv.code} – ${cpv.label}` : `CPV ${cpv.code}`}
      className={cn("text-muted-foreground inline-flex max-w-full items-baseline gap-1.5 text-[0.8125rem]", className)}
    >
      <span className="text-foreground font-mono text-xs tabular-nums">{cpv.code}</span>
      {withLabel && cpv.label && <span className="line-clamp-2">{cpv.label}</span>}
    </span>
  );
}
