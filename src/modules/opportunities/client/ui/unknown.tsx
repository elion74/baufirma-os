import { cn } from "@/shared/lib/utils";

/** Ehrlicher Platzhalter für fehlende Daten – niemals Werte erfinden. */
export function Unknown({ children = "Unbekannt", className }: { children?: React.ReactNode; className?: string }) {
  return <span className={cn("text-muted-foreground", className)}>{children}</span>;
}
