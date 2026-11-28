"use client";

import { MoreHorizontal, RefreshCw, RotateCcw } from "lucide-react";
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
  return <span className="bg-mark-ink inline-block size-1.5 shrink-0 animate-pulse" aria-hidden="true" />;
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
    <li className="border-rule grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 border-t px-4 py-4 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto] sm:items-center sm:gap-x-5 sm:px-6">
      <span
        className={cn(
          "font-display tabular row-span-2 text-[2.25rem] leading-none font-semibold sm:row-span-1",
          state === "done" ? "text-steel" : state === "error" ? "text-deadline-urgent" : "text-ink",
        )}
        aria-hidden="true"
      >
        {state === "done" ? "✓" : n}
      </span>
      <div className="min-w-0">
        <p className="text-[0.9375rem] font-medium">
          <span className="sr-only">Schritt {n}: </span>
          {title}
        </p>
        <p className="text-ink-2 mt-0.5 text-[0.8125rem] leading-snug">{body}</p>
        <div className="mt-2 font-mono text-[0.71875rem]" aria-live="polite">
          {status}
        </div>
      </div>
      <div className="col-start-2 mt-3 sm:col-start-3 sm:mt-0">{action}</div>
    </li>
  );
}

const btn =
  "inline-flex h-9 items-center justify-center gap-2 rounded-[3px] px-4 text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed";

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
    <section
      aria-labelledby="first-run-title"
      className="bg-plan-grid border-rule flex justify-center border-t px-3 py-8 sm:px-6 sm:py-12"
    >
      <div className="border-ink bg-paper w-full max-w-2xl border">
        <div className="border-rule flex items-center justify-between border-b px-4 py-1.5 sm:px-6">
          <span className="label-mono text-steel">Inbetriebnahme · Erster Lauf</span>
          <span className="label-mono text-steel">Blatt 0/2</span>
        </div>
        <div className="px-4 pt-4 pb-5 sm:px-6">
          <h2 id="first-run-title" className="font-display text-[1.75rem] leading-tight font-semibold">
            Noch keine Bewertungen für Ihr Profil
          </h2>
          <p className="text-ink-2 mt-1.5 max-w-[56ch] text-sm leading-relaxed">
            Foresight holt aktuelle Bekanntmachungen von TED und bewertet sie anschließend mit KI gegen Ihr
            Leistungsprofil. Beide Schritte laufen auf dem Server.
          </p>
        </div>
        <ol>
          <StepRow
            n="1"
            title="TED-Ausschreibungen importieren"
            body="Aktuelle Bau-Bekanntmachungen aus Deutschland abrufen."
            state={importState}
            status={
              importRun.isPending ? (
                <span className="text-ink-2 flex items-center gap-2">
                  <Spinner /> Import läuft – Bekanntmachungen werden abgerufen …
                </span>
              ) : importRun.isError ? (
                <span className="text-deadline-urgent">Fehler: {errorText(importRun.error)}</span>
              ) : imp ? (
                <span className="text-ink-2">
                  {imp.status === "running"
                    ? `Import gestartet ${relativeTime(imp.startedAt)} …`
                    : imp.status === "failed"
                      ? `Letzter Import fehlgeschlagen${imp.error ? `: ${imp.error}` : ""}`
                      : `${imp.fetched} abgerufen · ${imp.inserted} neu · ${imp.duplicates} Duplikate · ${relativeTime(imp.finishedAt ?? imp.startedAt)}`}
                  {stock !== null && imp.status === "succeeded" && ` · ${countText(stock)} im Bestand`}
                </span>
              ) : stock ? (
                <span className="text-ink-2">{countText(stock)} im Bestand.</span>
              ) : (
                <span className="text-steel">Noch kein Import erfolgt.</span>
              )
            }
            action={
              <button
                type="button"
                disabled={busy}
                onClick={() => importRun.mutate(undefined)}
                className={cn(
                  btn,
                  importDone && !importRun.isError
                    ? "border-rule hover:border-steel/60 border bg-transparent disabled:opacity-50"
                    : "bg-ink text-paper hover:bg-ink-2 disabled:opacity-60",
                )}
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
                <span className="text-ink-2 flex items-center gap-2">
                  <Spinner /> Matching läuft. {MATCHING_HINT}
                </span>
              ) : isAiUnavailable(matching.error) ? (
                <span className="text-deadline-urgent block">
                  {stock ? `${countText(stock)} importiert – ` : ""}Bewertung benötigt KI, auf dem Server ist sie nicht
                  verfügbar (Gemini-Schlüssel fehlt).
                  <span className="text-steel mt-1 block">Server: {errorText(matching.error)}</span>
                </span>
              ) : matching.isError ? (
                <span className="text-deadline-urgent">Fehler: {errorText(matching.error)}</span>
              ) : matchingState.status === "failed" ? (
                <span className="text-deadline-urgent">Letzter Matching-Lauf ist fehlgeschlagen.</span>
              ) : (
                <span className="text-steel">
                  {stock ? `Bereit – ${countText(stock)} warten auf Bewertung.` : importDone ? "Bereit." : "Empfohlen nach Schritt 1."}
                </span>
              )
            }
            action={
              <button
                type="button"
                disabled={busy || matchingRunning}
                onClick={() => matching.mutate(undefined)}
                className={cn(btn, "bg-ink text-paper hover:bg-ink-2 disabled:opacity-60", !importDone && "bg-ink-2")}
              >
                {matching.isError && <RotateCcw className="size-3.5" aria-hidden="true" />}
                {matchingRunning ? "Bewertet …" : matching.isError ? "Erneut versuchen" : "Matching starten"}
              </button>
            }
          />
        </ol>
        <p className="border-rule text-steel border-t px-4 py-2.5 font-mono text-[0.6875rem] sm:px-6">
          Bewertungen sind KI-gestützt und vorläufig · Gewichtung nicht validiert
        </p>
      </div>
    </section>
  );
}

/** Kompaktes Überlaufmenü im Listenkopf: TED aktualisieren / Neu bewerten. */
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
            "border-rule bg-card hover:border-steel/60 text-ink-2 grid size-8 place-items-center rounded-[3px] border",
            busy && "text-mark-ink",
            className,
          )}
        >
          {busy ? <RefreshCw className="size-3.5 animate-spin" aria-hidden="true" /> : <MoreHorizontal className="size-4" aria-hidden="true" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="bg-paper border-rule w-64 rounded-[3px] border p-1 shadow-none ring-0"
      >
        <DropdownMenuLabel className="label-mono text-steel px-2 py-1.5 font-normal">Datenbestand</DropdownMenuLabel>
        <DropdownMenuItem
          disabled={busy}
          onSelect={runImport}
          className="flex-col items-start gap-0 rounded-[2px] px-2 py-1.5"
        >
          <span className="text-[0.8125rem] font-medium">TED aktualisieren</span>
          <span className="text-steel text-xs">Neue Bekanntmachungen abrufen</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-rule" />
        <DropdownMenuItem
          disabled={busy}
          onSelect={runMatching}
          className="flex-col items-start gap-0 rounded-[2px] px-2 py-1.5"
        >
          <span className="text-[0.8125rem] font-medium">Neu bewerten</span>
          <span className="text-steel text-xs">KI-Matching erneut ausführen (20–60 s)</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
