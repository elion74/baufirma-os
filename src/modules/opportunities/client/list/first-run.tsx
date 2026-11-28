"use client";

import { MoreHorizontal, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useApiMutation, type ApiError } from "@/shared/api/hooks";
import type { usePipeline } from "@/modules/company/client/use-pipeline";
import { PipelineCard } from "@/modules/overview/client/pipeline-card";
import { cn } from "@/shared/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";

export const MATCHING_HINT = "Bewertet bis zu 10 Kandidaten mit KI – dauert ca. 20–60 s.";

function errorText(e: ApiError | null | undefined) {
  if (!e) return "Unbekannter Fehler.";
  if (e.code === "NETWORK") return "Server nicht erreichbar.";
  return e.message || "Unbekannter Fehler.";
}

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

/**
 * Erstlauf: Ohne Import und Bewertung gibt es keine Treffer. Startet über `matching.autoStart`
 * (Fallback: manueller Ablauf im Browser) und zeigt den echten Fortschritt – kein Fake-Fortschritt.
 */
export function FirstRunPanel({ pipe }: { pipe: ReturnType<typeof usePipeline> }) {
  return (
    <section className="flex justify-center py-6 sm:py-10">
      <PipelineCard
        className="w-full max-w-3xl"
        pipeline={pipe.status}
        found={0}
        onStart={() => pipe.start.mutate({ forceImport: pipe.status?.import === "error" })}
        starting={pipe.start.isPending}
        startError={pipe.start.error?.message ?? null}
        showListLink={false}
      />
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
