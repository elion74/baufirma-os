"use client";

import { Loader2 } from "lucide-react";
import { cn } from "@/shared/lib/utils";

export const inputClass = cn(
  "bg-card placeholder:text-muted-foreground h-10 w-full rounded-md border px-3 text-base transition-colors outline-none sm:text-sm",
  "focus-visible:border-ring focus-visible:ring-ring/25 focus-visible:ring-2",
  "aria-invalid:border-danger",
);

/** Abschnitt: Überschrift + kurze Beschreibung, darunter eine Karte mit Zeilen. */
export function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20 lg:scroll-mt-10">
      <div className="mb-4">
        <h2 id={`${id}-h`} className="text-xl font-semibold tracking-[-0.01em]">
          {title}
        </h2>
        {description && <p className="text-muted-foreground mt-1 max-w-[62ch] text-[0.9375rem] leading-[1.55]">{description}</p>}
      </div>
      <div className="bg-card divide-border divide-y rounded-lg border">{children}</div>
    </section>
  );
}

export function Row({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("px-5 py-5 sm:px-6", className)}>{children}</div>;
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  aside,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const errId = htmlFor ? `${htmlFor}-error` : undefined;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-[0.8125rem] font-medium">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {error ? (
        <p id={errId} role="alert" className="text-danger mt-1.5 text-[0.8125rem]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-muted-foreground mt-1.5 text-[0.8125rem] leading-[1.5]">{hint}</p>
      ) : null}
    </div>
  );
}

/** Dezenter Hinweis, dass ein Wert nur im Browser liegt (Live-Modus). */
export function LocalNote({ children = "Wird lokal in diesem Browser gespeichert." }: { children?: React.ReactNode }) {
  return <span className="text-muted-foreground text-[0.75rem]">{children}</span>;
}

/** Herkunft eines Eintrags im Chip */
export function DetectedTag() {
  return (
    <span className="text-muted-foreground ml-1.5 shrink-0 text-[0.6875rem]" title="Automatisch erkannt">
      erkannt
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("size-4 animate-spin motion-reduce:animate-none", className)} strokeWidth={1.75} aria-hidden />;
}
