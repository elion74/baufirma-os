"use client";

import Link from "next/link";
import { SurveyMark } from "@/modules/company/client/components/survey-mark";
import { cn } from "@/shared/lib/utils";

export const STEPS = [
  { n: 1, code: "01", label: "Unternehmen" },
  { n: 2, code: "02", label: "Standort & Radius" },
  { n: 3, code: "03", label: "Leistungen" },
  { n: 4, code: "04", label: "Analyse" },
] as const;

export function TopBar({ step, editHref }: { step: number; editHref?: string }) {
  return (
    <header className="border-rule bg-paper sticky top-0 z-30 border-b">
      <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-4 px-5 lg:px-10">
        <Link href="/" className="flex items-center gap-2.5">
          <SurveyMark className="text-mark-ink size-[18px]" />
          <span className="font-display text-xl font-semibold tracking-tight">Foresight</span>
        </Link>
        <div className="flex items-center gap-5">
          {editHref && (
            <Link href={editHref} className="text-ink-2 hidden text-sm underline-offset-4 hover:underline sm:inline">
              Zurück zu den Chancen
            </Link>
          )}
          <span className="label-mono text-steel tabular">
            <span className="text-ink mr-2 sm:hidden">{STEPS[step - 1]?.label}</span>
            <span className="max-sm:hidden">Blatt </span><span className="text-ink">{String(step).padStart(2, "0")}</span> / 04
          </span>
        </div>
      </div>
      <Stepper step={step} />
    </header>
  );
}

function Stepper({ step }: { step: number }) {
  return (
    <nav aria-label="Fortschritt" className="mx-auto max-w-[1320px] px-5 lg:px-10">
      <ol className="grid grid-cols-4 gap-1.5 pb-3 sm:gap-3">
        {STEPS.map((s) => {
          const state = s.n < step ? "done" : s.n === step ? "current" : "todo";
          return (
            <li key={s.n} aria-current={state === "current" ? "step" : undefined} className="min-w-0">
              <span
                className={cn(
                  "block h-[3px] rounded-[1px]",
                  state === "done" && "bg-ink",
                  state === "current" && "bg-mark",
                  state === "todo" && "bg-rule",
                )}
              />
              <span
                className={cn(
                  "mt-1.5 flex items-baseline gap-1.5 truncate font-mono text-[0.6875rem] tracking-[0.06em] uppercase",
                  state === "todo" ? "text-steel" : "text-ink",
                  "max-sm:[&>.l]:hidden",
                )}
              >
                <span className={state === "current" ? "text-mark-ink" : undefined}>{s.code}</span>
                <span className="l truncate">{s.label}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Aktionsleiste: auf Mobil sticky am unteren Rand, auf Desktop im Fluss. */
export function ActionBar({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "border-rule bg-paper/95 sticky bottom-0 z-20 -mx-5 mt-6 border-t sm:mt-10 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm",
        "lg:static lg:mx-0 lg:mt-12 lg:border-t lg:bg-transparent lg:px-0 lg:pt-6 lg:pb-0 lg:backdrop-blur-none",
        className,
      )}
    >
      <div className="flex items-center gap-3">{children}</div>
    </div>
  );
}

export function PrimaryButton({
  children,
  className,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      {...props}
      className={cn(
        "bg-ink text-paper hover:bg-ink-2 inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[3px] px-5 whitespace-nowrap text-base font-medium transition-colors disabled:opacity-60 lg:flex-none lg:min-w-[12rem]",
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
        "border-rule text-ink hover:border-ink inline-flex h-12 items-center justify-center gap-2 rounded-[3px] border px-4 text-base transition-colors disabled:opacity-50",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function StepIntro({ code, title, text }: { code: string; title: string; text: React.ReactNode }) {
  return (
    <div>
      <p className="label-mono text-mark-ink">Schritt {code}</p>
      <h1 className="font-display mt-1.5 text-[2rem] leading-[0.95] font-semibold tracking-tight sm:mt-2 sm:text-[2.5rem] lg:text-[3rem]">
        {title}
      </h1>
      <p className="text-ink-2 mt-2 max-w-[34rem] text-[0.9375rem] leading-relaxed sm:mt-3">{text}</p>
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  optional,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: React.ReactNode;
  optional?: boolean;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 sm:mb-2">
        <label htmlFor={htmlFor} className="label-mono text-ink">
          {label}
        </label>
        {optional && <span className="label-mono text-steel">optional</span>}
      </div>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} role="alert" className="text-deadline-urgent mt-2 text-sm">
          {error}
        </p>
      ) : hint ? (
        <p className="text-steel mt-1.5 text-[0.8125rem] sm:mt-2 sm:text-sm">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "border-rule focus:border-ink placeholder:text-steel h-11 w-full rounded-[3px] sm:h-12 border bg-[#fbfaf7] px-3.5 text-base outline-none transition-colors aria-invalid:border-deadline-urgent";
