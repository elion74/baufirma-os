import type { CpvCode } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";

/** CPV-Code als Mono-Etikett; Label optional ausgeschrieben. */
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
      className={cn(
        "border-rule bg-paper text-ink-2 inline-flex h-6 max-w-full items-center gap-1.5 rounded-[2px] border px-1.5 text-xs",
        className,
      )}
    >
      <span className="tabular font-mono text-[0.71875rem] tracking-tight">{cpv.code}</span>
      {withLabel && cpv.label && <span className="text-steel truncate">{cpv.label}</span>}
    </span>
  );
}
