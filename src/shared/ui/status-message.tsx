import { cn } from "@/shared/lib/utils";

/** Neutrale Meldung für Fehler-, 404- und Ladezustände. Nur semantische Tokens. */
export function StatusMessage({
  code,
  title,
  children,
  actions,
  className,
  live = "polite",
}: {
  code?: string;
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  live?: "polite" | "assertive" | "off";
}) {
  return (
    <div className={cn("grid min-h-[70dvh] place-items-center px-4 py-12", className)}>
      <section aria-live={live} className="border-border bg-background w-full max-w-md rounded-lg border p-6">
        {code && <p className="text-muted-foreground text-sm">{code}</p>}
        <h1 className="text-foreground mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
        {children && <div className="text-muted-foreground mt-2 text-sm leading-relaxed">{children}</div>}
        {actions && <div className="mt-5 flex flex-wrap gap-2">{actions}</div>}
      </section>
    </div>
  );
}

const base =
  "inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2";
export const primaryAction = `${base} bg-primary text-primary-foreground hover:bg-primary/90`;
export const secondaryAction = `${base} border border-border bg-background text-foreground hover:bg-muted`;
