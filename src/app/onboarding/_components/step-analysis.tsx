"use client";

import { ArrowRight, Check, RotateCcw } from "lucide-react";
import type { CompanyProfile } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { ActionBar, PageTitle, PrimaryButton, SecondaryButton, Spinner } from "./chrome";

type Props = {
  /** `null` direkt nach dem Absenden, bis das Profil geladen ist */
  profile: CompanyProfile | null;
  onContinue: () => void;
  onRetry: () => void;
  retrying: boolean;
};

type RowState = "waiting" | "active" | "done";

/** Schritt 2: zeigt ausschließlich den echten `profileStatus` – kein simulierter Fortschritt. */
export function StepAnalysis({ profile, onContinue, onRetry, retrying }: Props) {
  const status = profile?.profileStatus ?? "pending";
  const failed = status === "failed";
  const hasWebsite = !!profile?.website;

  const created: RowState = status === "pending" ? "active" : "done";
  const evaluated: RowState = status === "pending" ? "waiting" : status === "running" ? "active" : "done";
  const evalLabel = hasWebsite ? "Website und Leistungen werden ausgewertet" : "Leistungen werden ausgewertet";

  const live = failed
    ? "Die automatische Auswertung ist fehlgeschlagen."
    : status === "pending"
      ? "Profil wird angelegt."
      : status === "running"
        ? `${evalLabel}.`
        : "Auswertung abgeschlossen.";

  return (
    <>
      <div className="space-y-8">
        <PageTitle
          title={failed ? "Auswertung nicht möglich" : "Ihr Profil wird erstellt"}
          text={
            failed
              ? "Die automatische Auswertung konnte gerade nicht abgeschlossen werden. Ihre Angaben reichen für die Suche trotzdem aus."
              : "Lassen Sie diese Seite geöffnet. Sobald die Auswertung fertig ist, geht es automatisch weiter."
          }
        />
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {live}
        </p>

        {!failed && (
          <ol className="bg-card divide-y rounded-lg border" aria-label="Status der Auswertung">
            <Row state={created} label={created === "done" ? "Profil angelegt" : "Profil wird angelegt"} />
            <Row state={evaluated} label={evaluated === "done" ? "Ausgewertet" : evalLabel} />
          </ol>
        )}

        {profile && <Summary profile={profile} />}
      </div>

      {failed && (
        <ActionBar
          primary={
            <PrimaryButton type="button" onClick={onContinue}>
              Mit Ihren Angaben fortfahren
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
            </PrimaryButton>
          }
          secondary={
            <SecondaryButton type="button" onClick={onRetry} disabled={retrying}>
              <RotateCcw className="size-4" strokeWidth={1.75} aria-hidden />
              {retrying ? "Wird neu gestartet …" : "Erneut versuchen"}
            </SecondaryButton>
          }
        />
      )}
    </>
  );
}

function Row({ state, label }: { state: RowState; label: string }) {
  return (
    <li className="flex h-14 items-center gap-3 px-4">
      <span className="grid size-5 shrink-0 place-items-center" aria-hidden>
        {state === "active" ? (
          <Spinner />
        ) : state === "done" ? (
          <span className="bg-brand grid size-[1.125rem] place-items-center rounded-full text-white motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:fade-in">
            <Check className="size-3" strokeWidth={2.5} />
          </span>
        ) : (
          <span className="border-border size-[1.125rem] rounded-full border" />
        )}
      </span>
      <span
        className={cn(
          "text-[0.9375rem] transition-colors duration-200",
          state === "waiting" ? "text-muted-foreground" : "text-foreground",
          state === "active" && "font-medium",
        )}
      >
        {label}
      </span>
      <span className="sr-only">
        {state === "done" ? "– erledigt" : state === "active" ? "– läuft" : "– ausstehend"}
      </span>
    </li>
  );
}

function Summary({ profile }: { profile: CompanyProfile }) {
  const rows: [string, string][] = [
    ["Firma", profile.name],
    ["Ort", profile.location.label],
    ["Tätigkeitsbereiche", profile.services.join(", ") || "Nicht angegeben"],
  ];
  if (profile.website) rows.push(["Website", profile.website.replace(/^https?:\/\//, "").replace(/\/$/, "")]);
  return (
    <section aria-labelledby="summary-h">
      <h2 id="summary-h" className="text-muted-foreground mb-2 text-[0.8125rem] font-medium">
        Ihre Angaben
      </h2>
      <dl className="space-y-2.5">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 text-[0.9375rem] max-sm:grid-cols-1 max-sm:gap-0">
            <dt className="text-muted-foreground max-sm:text-[0.8125rem]">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
