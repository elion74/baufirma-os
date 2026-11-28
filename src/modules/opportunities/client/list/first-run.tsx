"use client";

import { Check, MoreHorizontal, RefreshCw, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useApiMutation, type ApiError } from "@/shared/api/hooks";
import type { ImportRun, MatchingState } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { btnPrimary, btnSecondary } from "../ui/controls";
import { relativeTime } from "./list-header";

export const MATCHING_HINT = "Bewertet bis zu 10 Kandidaten mit KI – dauert ca. 20–60 s.";

function errorText(e: ApiError | null | undefined) {
  if (!e) return "Unbekannter Fehler.";
  if (e.code === "NETWORK") return "Server nicht erreichbar.";
  return e.message || "Unbekannter Fehler.";
}

/** KI auf dem Server nicht verfügbar (z. B. GEMINI_API_KEY fehlt) – kein Nutzerfehler. */
function isAiUnavailable(e: ApiError | null | undefined) {
  return !!e && e.code === "PRECONDITION_FAILED" && /gemini|ki|api[_ ]?key/i.test(e.message);
}

const countText = (n: number) => `${n} offene ${n === 1 ? "Ausschreibung" : "Ausschreibungen"}`;

/** Import (TED) und Matching (KI) auslösen – gemeinsam für Erstlauf-Panel und Menü. */
export function usePipelineActions() {
  const importRun = useApiMutation("imports.trigger", {
    invalidate: ["opportunities.listMatches", "imports.latest"],
  });
  const matching = useApiMutation("opportunities.runMatching", {
    invalidate: ["opportunities.listMatches"],
  });
  return { importRun, matching, busy: importRun.isPending || matching.isPending };
}

function Spinner() {
  return <span className="bg-brand inline-block size-1.5 shrink-0 animate-pulse rounded-full" aria-hidden="true" />;
}

function StepRow({
  n,
  title,
  body,
  state,
  status,
  action,
}: {
  n: string;
  title: string;
  body: string;
  state: "open" | "running" | "done" | "error";
  status: React.ReactNode;
  action: React.ReactNode;
}) {
  return (
    <li className="border-border grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 border-t py-5 sm:grid-cols-[2rem_minmax(0,1fr)_auto] sm:items-center">
      <span
        className={cn(
          "row-span-2 grid size-7 place-items-center rounded-full text-[0.8125rem] font-semibold tabular-nums sm:row-span-1",
          state === "done"
            ? "bg-success/10 text-success"
            : state === "error"
              ? "bg-danger/10 text-danger"
              : state === "running"
                ? "bg-brand-50 text-brand"
                : "bg-muted text-foreground",
        )}
        aria-hidden="true"
      >
        {state === "done" ? <Check className="size-3.5" strokeWidth={2.25} /> : n}
      </span>
      <div className="min-w-0">
        <p className="text-foreground text-[0.9375rem] font-medium">
          <span className="sr-only">Schritt {n}: </span>
          {title}
        </p>
        <p className="text-muted-foreground mt-0.5 text-[0.8125rem] leading-snug">{body}</p>
        <div className="mt-2 text-[0.8125rem]" aria-live="polite">
          {status}
        </div>
      </div>
      <div className="col-start-2 mt-3 sm:col-start-3 sm:mt-0">{action}</div>
    </li>
  );
}

/**
 * Erstlauf: Ohne Import und Matching gibt es im Live-Betrieb keine Treffer.
 * Ehrliche Schritte statt leerem Zustand – kein Fake-Fortschritt.
 */
export function FirstRunPanel({ lastImport, matchingState }: { lastImport: ImportRun | null; matchingState: MatchingState }) {
  const { importRun, matching, busy } = usePipelineActions();
  const imp = importRun.data ?? lastImport;
  /** Offene Ausschreibungen im Bestand (Kandidatenpool fürs Matching); null = unbekannt */
  const stock = matchingState.candidates;
  const importDone = (!!imp && imp.status !== "failed") || (stock ?? 0) > 0;
  const matchingRunning = matching.isPending || matchingState.status === "running";

  const importState = importRun.isPending ? "running" : importRun.isError ? "error" : importDone ? "done" : "open";
  const matchState = matchingRunning ? "running" : matching.isError || matchingState.status === "failed" ? "error" : "open";

  return (
    <section aria-labelledby="first-run-title" className="flex justify-center py-6 sm:py-10">
      <div className="border-border bg-card w-full max-w-2xl rounded-lg border px-5 pt-6 sm:px-8 sm:pt-8">
        <p className="text-muted-foreground text-[0.8125rem]">Erster Lauf</p>
        <h2 id="first-run-title" className="text-foreground mt-1 text-xl font-semibold tracking-tight sm:text-2xl">
          Noch keine Bewertungen für Ihr Profil
        </h2>
        <p className="text-muted-foreground mt-2 max-w-[56ch] text-[0.9375rem] leading-relaxed">
          Foresight holt aktuelle Bekanntmachungen von TED und bewertet sie anschließend mit KI gegen Ihr
          Leistungsprofil. Beide Schritte laufen auf dem Server.
        </p>
        <ol className="mt-6">
          <StepRow
            n="1"
            title="TED-Ausschreibungen importieren"
            body="Aktuelle Bau-Bekanntmachungen aus Deutschland abrufen."
            state={importState}
            status={
              importRun.isPending ? (
                <span className="text-foreground flex items-center gap-2">
                  <Spinner /> Import läuft – Bekanntmachungen werden abgerufen …
                </span>
              ) : importRun.isError ? (
                <span className="text-danger">Fehler: {errorText(importRun.error)}</span>
              ) : imp ? (
                <span className="text-muted-foreground">
                  {imp.status === "running"
                    ? `Import gestartet ${relativeTime(imp.startedAt)} …`
                    : imp.status === "failed"
                      ? `Letzter Import fehlgeschlagen${imp.error ? `: ${imp.error}` : ""}`
                      : `${imp.fetched} abgerufen · ${imp.inserted} neu · ${imp.duplicates} Duplikate · ${relativeTime(imp.finishedAt ?? imp.startedAt)}`}
                  {stock !== null && imp.status === "succeeded" && ` · ${countText(stock)} im Bestand`}
                </span>
              ) : stock ? (
                <span className="text-muted-foreground">{countText(stock)} im Bestand.</span>
              ) : (
                <span className="text-muted-foreground">Noch kein Import erfolgt.</span>
              )
            }
            action={
              <button
                type="button"
                disabled={busy}
                onClick={() => importRun.mutate(undefined)}
                className={importDone && !importRun.isError ? btnSecondary : btnPrimary}
              >
                {importRun.isError && <RotateCcw className="size-3.5" aria-hidden="true" />}
                {importRun.isPending
                  ? "Importiert …"
                  : importRun.isError
                    ? "Erneut versuchen"
                    : importDone
                      ? "Erneut importieren"
                      : "Import starten"}
              </button>
            }
          />
          <StepRow
            n="2"
            title="Matching starten"
            body="KI bewertet passende Ausschreibungen nach Leistung, Entfernung, Eignung, Kapazität und Frist."
            state={matchState}
            status={
              matchingRunning ? (
                <span className="text-foreground flex items-center gap-2">
                  <Spinner /> Matching läuft. {MATCHING_HINT}
                </span>
              ) : isAiUnavailable(matching.error) ? (
                <span className="text-danger block">
                  {stock ? `${countText(stock)} importiert – ` : ""}Bewertung benötigt KI, auf dem Server ist sie nicht
                  verfügbar (Gemini-Schlüssel fehlt).
                  <span className="text-muted-foreground mt-1 block">Server: {errorText(matching.error)}</span>
                </span>
              ) : matching.isError ? (
                <span className="text-danger">Fehler: {errorText(matching.error)}</span>
              ) : matchingState.status === "failed" ? (
                <span className="text-danger">Letzter Matching-Lauf ist fehlgeschlagen.</span>
              ) : (
                <span className="text-muted-foreground">
                  {stock
                    ? `Bereit – ${countText(stock)} warten auf Bewertung.`
                    : importDone
                      ? "Bereit."
                      : "Empfohlen nach Schritt 1."}
                </span>
              )
            }
            action={
              <button
                type="button"
                disabled={busy || matchingRunning}
                onClick={() => matching.mutate(undefined)}
                className={importDone ? btnPrimary : btnSecondary}
              >
                {matching.isError && <RotateCcw className="size-3.5" aria-hidden="true" />}
                {matchingRunning ? "Bewertet …" : matching.isError ? "Erneut versuchen" : "Matching starten"}
              </button>
            }
          />
        </ol>
        <p className="border-border text-muted-foreground -mx-5 mt-1 border-t px-5 py-3 text-xs sm:-mx-8 sm:px-8">
          Bewertungen sind KI-gestützt und vorläufig. Die Gewichtung ist nicht validiert.
        </p>
      </div>
    </section>
  );
}

/** Überlaufmenü im Seitenkopf: TED aktualisieren / Neu bewerten. */
export function PipelineMenu({ className }: { className?: string }) {
  const { importRun, matching, busy } = usePipelineActions();

  const runImport = () =>
    importRun.mutate(undefined, {
      onSuccess: (r) =>
        toast.success("TED-Import ausgeführt", {
          description: r.status === "running" ? "Import läuft im Hintergrund." : `${r.fetched} abgerufen · ${r.inserted} neu`,
        }),
      onError: (e) => toast.error("TED-Import fehlgeschlagen", { description: errorText(e) }),
    });
  const runMatching = () => {
    const id = toast.loading("Matching läuft …", { description: MATCHING_HINT });
    matching.mutate(undefined, {
      onSuccess: (r) =>
        toast.success("Neu bewertet", { id, description: `${r.scored ?? "?"} von ${r.candidates ?? "?"} Kandidaten bewertet` }),
      onError: (e) => toast.error("Matching fehlgeschlagen", { id, description: errorText(e) }),
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Weitere Aktionen"
          className={cn(
            "border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground grid size-9 place-items-center rounded-md border transition-colors",
            busy && "text-brand",
            className,
          )}
        >
          {busy ? (
            <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <MoreHorizontal className="size-4" aria-hidden="true" />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="bg-popover border-border w-64 rounded-lg border p-1 shadow-sm ring-0">
        <DropdownMenuLabel className="text-muted-foreground px-2 py-1.5 text-xs font-medium">Datenbestand</DropdownMenuLabel>
        <DropdownMenuItem disabled={busy} onSelect={runImport} className="flex-col items-start gap-0 rounded-md px-2 py-2">
          <span className="text-[0.8125rem] font-medium">TED aktualisieren</span>
          <span className="text-muted-foreground text-xs">Neue Bekanntmachungen abrufen</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-border" />
        <DropdownMenuItem disabled={busy} onSelect={runMatching} className="flex-col items-start gap-0 rounded-md px-2 py-2">
          <span className="text-[0.8125rem] font-medium">Neu bewerten</span>
          <span className="text-muted-foreground text-xs">KI-Matching erneut ausführen (20–60 s)</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
