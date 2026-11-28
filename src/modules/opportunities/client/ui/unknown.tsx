import { cn } from "@/shared/lib/utils";

/** Ehrlicher Platzhalter für fehlende Daten – niemals Werte erfinden. */
export function Unknown({ children = "unbekannt", className }: { children?: React.ReactNode; className?: string }) {
  return <span className={cn("text-steel/90 font-sans italic", className)}>{children}</span>;
}
