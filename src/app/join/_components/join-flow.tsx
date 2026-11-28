"use client";

import { ArrowRight, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCreateSession, useSession } from "@/modules/auth/client/use-session";
import { useCompanyProfile } from "@/modules/company/client/use-onboarding";
import { backend } from "@/shared/api/live/client";
import { ForesightLogo } from "@/shared/ui/logo";

type EventInfo = { accepting: boolean; title: string | null };

/** Fragt öffentlich ab, ob der Join-Token der Präsentation noch Teilnehmer annimmt. */
function useEventInfo(eventToken: string | null): EventInfo | "pending" | null {
  const [info, setInfo] = useState<EventInfo | "pending" | null>(eventToken ? "pending" : null);
  useEffect(() => {
    if (!eventToken) return;
    let cancelled = false;
    backend()
      .event.resolve.query({ token: eventToken })
      .then((result) => !cancelled && setInfo(result))
      .catch(() => !cancelled && setInfo(null));
    return () => {
      cancelled = true;
    };
  }, [eventToken]);
  return info;
}

type Phase = "connect" | "reserve" | "route" | "limit" | "error";

const PHASE_TEXT: Record<"connect" | "reserve" | "route", string> = {
  connect: "Verbindung wird hergestellt …",
  reserve: "Platz in der Live-Demo wird reserviert …",
  route: "Weiter zu Ihrem Unternehmensprofil …",
};

/**
 * @param eventToken Join-Token der Live-Präsentation aus `?event=` (QR-Code). Der Session-Aufruf hängt ihn an
 *   (`/api/session`), damit der Teilnehmer der Präsentation zugeordnet wird – auch mit bereits bestehender Session.
 */
export function JoinFlow({ eventToken = null }: { eventToken?: string | null }) {
  const router = useRouter();
  const session = useSession();
  const create = useCreateSession();
  const tried = useRef(false);
  const eventInfo = useEventInfo(eventToken);
  const [continueAnyway, setContinueAnyway] = useState(false);

  const state = create.data ?? session.data;
  const active = state?.status === "active";
  const company = useCompanyProfile(active);

  useEffect(() => {
    const status = session.data?.status;
    // Mit Event-Token auch bei bestehender Session einmal POST senden (idempotente Zuordnung)
    if (!tried.current && (status === "none" || (eventToken && status === "active"))) {
      tried.current = true;
      create.mutate();
    }
  }, [session.data?.status, create, eventToken]);

  const eventEnded = eventInfo !== null && eventInfo !== "pending" && !eventInfo.accepting;
  const attached = !eventToken || create.isSuccess || create.isError;
  const holdForEvent = eventInfo === "pending" || (eventEnded && !continueAnyway);

  const ready =
    !!company.data?.confirmed &&
    (company.data.profileStatus === "done" || company.data.profileStatus === "failed");
  const target =
    active && company.isSuccess && attached && !holdForEvent ? (ready ? "/overview" : "/onboarding") : null;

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

  if (phase === "limit" && state?.status === "limit_reached") return <LimitScreen max={state.maxActiveSessions} />;

  return (
    <main className="bg-background text-foreground flex min-h-dvh flex-col px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="mx-auto flex h-10 w-full max-w-[40rem] items-center">
        <ForesightLogo size="mobile" />
      </header>

      <section className="mx-auto flex w-full max-w-[40rem] flex-1 flex-col justify-center pb-16">
        <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.02em] text-balance sm:text-[2.5rem]">
          Passende Ausschreibungen für Ihr Unternehmen.
        </h1>
        <p className="text-muted-foreground mt-3 max-w-[30rem] text-[0.9375rem] leading-[1.55]">
          Öffentliche Bauaufträge aus TED, bewertet nach Ihren Leistungen und Ihrem Standort.
        </p>

        <div className="mt-10 min-h-24" aria-live="polite" aria-atomic="true">
          {eventEnded && !continueAnyway && phase !== "error" ? (
            <div>
              <p className="text-[0.9375rem] font-medium">Diese Präsentation ist bereits beendet.</p>
              <p className="text-muted-foreground mt-1 text-[0.9375rem]">
                Sie können Foresight trotzdem nutzen – Ihr Unternehmen erscheint dann nur nicht auf der Leinwand.
              </p>
              <button
                type="button"
                onClick={() => setContinueAnyway(true)}
                className="bg-brand hover:bg-brand-600 mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-md px-5 text-[0.9375rem] font-medium text-white transition-colors duration-150 sm:h-11 sm:w-auto"
              >
                Foresight trotzdem nutzen
                <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
              </button>
            </div>
          ) : phase === "error" ? (
            <div role="alert">
              <p className="text-[0.9375rem] font-medium">Keine Verbindung zum Server</p>
              <p className="text-muted-foreground mt-1 text-[0.9375rem]">Bitte versuchen Sie es in einem Moment noch einmal.</p>
              <button
                type="button"
                onClick={retry}
                className="bg-brand hover:bg-brand-600 mt-5 inline-flex h-12 w-full items-center justify-center rounded-md px-5 text-[0.9375rem] font-medium text-white transition-colors duration-150 sm:h-11 sm:w-auto"
              >
                Erneut versuchen
              </button>
            </div>
          ) : (
            <p className="text-muted-foreground flex items-center gap-3 text-[0.9375rem]" aria-busy="true">
              <span
                aria-hidden
                className="border-border border-t-brand inline-block size-4 shrink-0 rounded-full border-2 motion-safe:animate-spin"
              />
              {PHASE_TEXT[phase === "limit" ? "connect" : phase]}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

function LimitScreen({ max }: { max: number }) {
  return (
    <main className="dark bg-background text-foreground flex min-h-dvh flex-col px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="mx-auto flex h-10 w-full max-w-[40rem] items-center">
        <ForesightLogo size="mobile" />
      </header>
      <section className="mx-auto flex w-full max-w-[40rem] flex-1 flex-col justify-center pb-16" aria-live="polite">
        <p className="text-muted-foreground text-[0.8125rem] tabular-nums">
          {max} von {max} Plätzen belegt
        </p>
        <h1 className="mt-3 text-[2rem] leading-tight font-semibold tracking-[-0.02em] text-balance sm:text-[2.5rem]">
          Die Live-Demo ist gerade voll.
        </h1>
        <p className="text-muted-foreground mt-3 max-w-[30rem] text-[0.9375rem] leading-[1.55]">
          Auf der Leinwand sehen Sie live, welche Unternehmen analysiert werden und welche Ausschreibungen zu ihnen passen.
          Sobald ein Platz frei wird, können Sie es erneut versuchen.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="bg-primary text-primary-foreground hover:bg-primary/90 mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-md px-5 text-[0.9375rem] font-medium transition-colors duration-150 sm:h-11 sm:w-auto sm:self-start"
        >
          Erneut versuchen
          <RotateCw className="size-4" strokeWidth={1.75} aria-hidden />
        </button>
      </section>
    </main>
  );
}
