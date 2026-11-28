import { cn } from "@/shared/lib/utils";

/**
 * Gemeinsamer Aufbau für Fehler-/404-Zustände: kleine Kennung, eine Zeile Titel,
 * ein Satz Erklärung, Aktionen. Ruhig, ohne Illustration.
 */
export function StateScreen({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid min-h-[60dvh] place-items-center px-6 py-16", className)}>
      <div className="w-full max-w-md">
        {eyebrow && <p className="text-[0.8125rem] font-medium text-muted-foreground tabular-nums">{eyebrow}</p>}
        <h1 className="mt-2 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-balance">{title}</h1>
        {description && <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">{description}</p>}
        {actions && <div className="mt-6 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}
