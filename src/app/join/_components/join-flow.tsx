"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useCreateSession, useSession } from "@/modules/auth/client/use-session";
import { SurveyMark } from "@/modules/company/client/components/survey-mark";
import { useCompanyProfile } from "@/modules/company/client/use-onboarding";
import { cn } from "@/shared/lib/utils";

type Phase = "connect" | "reserve" | "route" | "limit" | "error";

export function JoinFlow() {
  const router = useRouter();
  const session = useSession();
  const create = useCreateSession();
  const tried = useRef(false);

  const state = create.data ?? session.data;
  const active = state?.status === "active";
  const company = useCompanyProfile(active);

  useEffect(() => {
    if (session.data?.status === "none" && !tried.current) {
      tried.current = true;
      create.mutate();
    }
  }, [session.data?.status, create]);

  const target =
    active && company.isSuccess
      ? company.data && company.data.confirmed && company.data.profileStatus === "done"
        ? "/opportunities"
        : "/onboarding"
      : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  const phase: Phase =
    session.isError || create.isError || company.isError
      ? "error"
      : state?.status === "limit_reached"
        ? "limit"
        : target
          ? "route"
          : active || create.isPending
            ? "reserve"
            : "connect";

  const retry = () => {
    if (create.isError) create.mutate();
    else if (session.isError) void session.refetch();
    else void company.refetch();
  };

  return (
    <main className="bg-night text-chalk bg-plan-grid-dark relative flex min-h-dvh flex-col overflow-hidden">
      <Corners />
      <header className="relative z-10 flex items-center justify-between px-8 pt-[max(2rem,env(safe-area-inset-top))] sm:px-12 sm:pt-10">
        <span className="label-mono text-[#9aa2a9]">Live-Demo</span>
        <span className="label-mono text-[#9aa2a9]">49.01° N · 12.10° E</span>
      </header>

      {phase === "limit" && state?.status === "limit_reached" ? (
        <LimitScreen max={state.maxActiveSessions} />
      ) : (
        <section className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
          <MarkHero pulsing={phase !== "error"} />
          <h1 className="font-display mt-8 text-[3.5rem] leading-[0.9] font-semibold tracking-tight sm:text-7xl lg:text-8xl">
            Foresight
          </h1>
          <p className="mt-4 max-w-[20rem] text-lg leading-snug text-[#d9d5cb]">
            In 60 Sekunden zu Ihren passenden Ausschreibungen.
          </p>

          <div className="mt-10 border-t border-[#2e3236] pt-5" aria-live="polite" aria-atomic="true">
            {phase === "error" ? (
              <div>
                <p className="label-mono text-mark">Verbindung fehlgeschlagen</p>
                <p className="mt-2 text-[0.9375rem] text-[#d9d5cb]">
                  Der Server ist gerade nicht erreichbar. Bitte versuchen Sie es noch einmal.
                </p>
                <button
                  type="button"
                  onClick={retry}
                  className="bg-chalk text-night mt-5 inline-flex h-12 w-full items-center justify-center rounded-[3px] text-base font-medium sm:w-auto sm:px-6"
                >
                  Erneut versuchen
                </button>
              </div>
            ) : (
              <ol className="space-y-2.5">
                <Step label="Verbindung" state={phase === "connect" ? "active" : "done"} />
                <Step label="Platz in der Live-Demo reservieren" state={phase === "connect" ? "waiting" : phase === "reserve" ? "active" : "done"} />
                <Step label="Weiter zum Unternehmensprofil" state={phase === "route" ? "active" : "waiting"} />
              </ol>
            )}
          </div>
        </section>
      )}

      <footer className="relative z-10 flex items-center justify-between gap-4 px-8 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-12 sm:pb-10">
        <span className="label-mono text-[#6b747c]">Öffentliche Ausschreibungen · TED</span>
        <span className="label-mono text-[#6b747c]">Blatt 00</span>
      </footer>
    </main>
  );
}

function Step({ label, state }: { label: string; state: "waiting" | "active" | "done" }) {
  return (
    <li className="flex items-center gap-3">
      <span
        className={cn(
          "grid size-4 shrink-0 place-items-center rounded-full border",
          state === "done" && "border-chalk bg-chalk",
          state === "active" && "border-mark",
          state === "waiting" && "border-[#3a3f44]",
        )}
        aria-hidden
      >
        {state === "active" && <span className="bg-mark size-1.5 rounded-full motion-safe:animate-pulse" />}
        {state === "done" && <span className="bg-night size-1.5 rounded-full" />}
      </span>
      <span
        className={cn(
          "font-mono text-[0.8125rem]",
          state === "waiting" ? "text-[#6b747c]" : state === "active" ? "text-chalk" : "text-[#9aa2a9]",
        )}
      >
        {label}
        {state === "active" && <span className="motion-safe:animate-pulse"> …</span>}
      </span>
    </li>
  );
}

function MarkHero({ pulsing }: { pulsing: boolean }) {
  return (
    <div className="relative size-24" aria-hidden>
      <svg viewBox="0 0 96 96" className="absolute inset-0 size-full text-[#3a3f44]">
        <circle cx="48" cy="48" r="46" fill="none" stroke="currentColor" strokeDasharray="2 4" />
        <circle cx="48" cy="48" r="32" fill="none" stroke="currentColor" />
      </svg>
      {pulsing && (
        <span className="border-mark/60 absolute inset-[18px] rounded-full border motion-safe:animate-ping" style={{ animationDuration: "2.4s" }} />
      )}
      <SurveyMark className="text-mark absolute inset-[22px] size-[52px]" strokeWidth={1.3} />
    </div>
  );
}

/** Plan-Ecken als Rahmen */
function Corners() {
  const c = "absolute size-5 border-[#3a3f44]";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-3 sm:inset-5">
      <span className={cn(c, "top-0 left-0 border-t border-l")} />
      <span className={cn(c, "top-0 right-0 border-t border-r")} />
      <span className={cn(c, "bottom-0 left-0 border-b border-l")} />
      <span className={cn(c, "right-0 bottom-0 border-r border-b")} />
    </div>
  );
}

function LimitScreen({ max }: { max: number }) {
  return (
    <section className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12 lg:max-w-xl" aria-live="polite">
      <div className="flex items-center gap-3">
        <SurveyMark className="text-mark size-7" />
        <span className="font-display text-2xl font-semibold">Foresight</span>
      </div>
      <p className="label-mono text-mark mt-10">Kapazität erreicht · {max} / {max}</p>
      <h1 className="font-display mt-3 text-[2.75rem] leading-[0.95] font-semibold tracking-tight sm:text-6xl">
        Alle Plätze der Live-Demo sind belegt.
      </h1>
      <p className="mt-5 text-lg leading-snug text-[#d9d5cb]">
        Schauen Sie auf die große Leinwand – dort sehen Sie live, welche Unternehmen gerade analysiert werden und welche
        Ausschreibungen zu ihnen passen.
      </p>
      <SeatGrid max={max} />
      <Link
        href="/present"
        className="border-chalk/80 hover:bg-chalk hover:text-night mt-8 inline-flex h-12 w-full items-center justify-center rounded-[3px] border text-base font-medium transition-colors sm:w-auto sm:px-6"
      >
        Live-Ansicht öffnen
      </Link>
      <p className="mt-4 font-mono text-xs text-[#6b747c]">Nur lesend · verbraucht keinen Platz</p>
    </section>
  );
}

function SeatGrid({ max }: { max: number }) {
  const n = Math.min(max, 40);
  return (
    <div className="mt-8" aria-hidden>
      <div className="grid grid-cols-10 gap-1.5">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className="bg-chalk/80 h-2.5 rounded-[1px]" />
        ))}
      </div>
      {max > n && <p className="mt-2 font-mono text-[0.6875rem] text-[#6b747c]">+ {max - n} weitere belegt</p>}
    </div>
  );
}
