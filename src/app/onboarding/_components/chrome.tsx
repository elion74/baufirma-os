"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { ForesightLogo } from "@/shared/ui/logo";
import { cn } from "@/shared/lib/utils";

export const STEP_LABELS = ["Ihr Unternehmen", "Analyse", "Profil bestätigen"] as const;

/** Seitenrahmen: schlanke Kopfzeile, eine zentrierte Spalte. */
export function Shell({
  step,
  backHref,
  children,
}: {
  /** 1–3; `null` blendet die Schrittanzeige aus (Bearbeiten, Laden) */
  step: 1 | 2 | 3 | null;
  backHref?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-background text-foreground flex min-h-dvh flex-col">
      <header className="bg-background/95 sticky top-0 z-30 border-b">
        <div className="mx-auto flex h-14 max-w-[40rem] items-center justify-between gap-4 px-6">
          <Link href="/" aria-label="Foresight – Startseite" className="-mx-1 rounded-md px-1 py-1">
            <ForesightLogo size="mobile" />
          </Link>
          {backHref ? (
            <Link
              href={backHref}
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
            >
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
              Zur Übersicht
            </Link>
          ) : step ? (
            <StepIndicator step={step} />
          ) : null}
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[40rem] flex-1 flex-col px-6 pt-8 sm:pt-14">{children}</main>
    </div>
  );
}

function StepIndicator({ step }: { step: 1 | 2 | 3 }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-muted-foreground text-[0.8125rem] tabular-nums">
        Schritt {step} von 3
      </span>
      <ol className="flex gap-1" aria-hidden>
        {[1, 2, 3].map((n) => (
          <li
            key={n}
            className={cn(
              "h-1 w-5 rounded-full transition-colors duration-200",
              n <= step ? "bg-brand" : "bg-border",
            )}
          />
        ))}
      </ol>
    </div>
  );
}

export function PageTitle({ title, text }: { title: string; text?: React.ReactNode }) {
  return (
    <div>
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] sm:text-[2rem]">{title}</h1>
      {text && <p className="text-muted-foreground mt-2 text-[0.9375rem] leading-[1.55]">{text}</p>}
    </div>
  );
}

/**
 * Aktionsleiste. Mobil: nur die Hauptaktion klebt am unteren Rand, die Nebenaktion steht
 * davor im Fluss. Ab sm: beide nebeneinander unter dem Inhalt.
 */
export function ActionBar({ primary, secondary }: { primary: React.ReactNode; secondary?: React.ReactNode }) {
  return (
    <>
      {secondary ? (
        <div className="mt-6 flex justify-center sm:hidden">{secondary}</div>
      ) : (
        <div aria-hidden className="h-6 shrink-0 sm:hidden" />
      )}
      <div
        className={cn(
          "bg-background sticky bottom-0 z-20 -mx-6 mt-auto border-t px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          "sm:static sm:mx-0 sm:mt-10 sm:border-t-0 sm:px-0 sm:pt-0 sm:pb-16",
        )}
      >
        <div className="flex items-center gap-2">
          {primary}
          {secondary && <div className="max-sm:hidden">{secondary}</div>}
        </div>
      </div>
    </>
  );
}

export function PrimaryButton({ children, className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={cn(
        "bg-brand hover:bg-brand-600 inline-flex h-12 w-full items-center justify-center gap-2 rounded-md px-5 text-[0.9375rem] font-medium whitespace-nowrap text-white transition-colors duration-150 disabled:opacity-60 sm:h-11 sm:w-auto",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({ children, className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={cn(
        "text-muted-foreground hover:text-foreground hover:bg-muted inline-flex h-11 items-center justify-center gap-2 rounded-md px-3 text-[0.9375rem] transition-colors duration-150 disabled:opacity-50",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  optional,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline gap-2">
        <label htmlFor={htmlFor} className="text-foreground text-[0.8125rem] font-medium">
          {label}
        </label>
        {optional && <span className="text-muted-foreground text-[0.8125rem]">optional</span>}
      </div>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} role="alert" className="text-danger mt-1.5 text-[0.8125rem]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-muted-foreground mt-1.5 text-[0.8125rem]">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "bg-card placeholder:text-muted-foreground focus:border-ring h-11 w-full rounded-md border px-3 text-base outline-none transition-colors duration-150 aria-invalid:border-danger sm:text-[0.9375rem]";

/** Kleiner Kreis-Spinner; bei reduzierter Bewegung statisch. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "border-border border-t-brand inline-block size-4 shrink-0 rounded-full border-2 motion-safe:animate-spin",
        className,
      )}
    />
  );
}

/** Fokussiert ein Feld (oder die erste Schaltfläche einer Gruppe) und scrollt es mittig ins Bild. */
export function focusField(id: string) {
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (!el) return;
    const target = el.matches("input, button, textarea") ? el : el.querySelector<HTMLElement>("input, button");
    (target ?? el).focus({ preventScroll: true });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  });
}
