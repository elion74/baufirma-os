"use client";

import Link from "next/link";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { MATCHING_LIMIT, type PipelineView, type StepState } from "@/shared/api/live/pipeline";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

type Step = { key: string; title: string; detail: string; state: StepState };

function steps(p: PipelineView | null, shown: number): Step[] {
  const found = Math.max(shown, p?.evaluated ?? 0);
  const matchDetail = (s: StepState) =>
    s === "running"
      ? found > 0
        ? `${found} von bis zu ${MATCHING_LIMIT} bewertet – Ergebnisse erscheinen laufend.`
        : `Bis zu ${MATCHING_LIMIT} Ausschreibungen werden gegen Ihr Profil geprüft (ca. 1 Minute).`
      : s === "done"
        ? p?.evaluated != null
          ? `${p.evaluated} Ausschreibungen bewertet.`
          : "Bewertung abgeschlossen."
        : s === "error"
          ? "Bewertung nicht abgeschlossen."
          : s === "queued"
            ? "Startet nach dem Laden der Ausschreibungen."
            : "Noch nicht gestartet.";
  const list: Step[] = [{ key: "profile", title: "Profil bestätigt", detail: "Ihre Leistungen und Ihr Standort sind hinterlegt.", state: "done" }];
  if (p?.import === null) {
    // Server meldet Import und Bewertung gemeinsam
    list.push({
      key: "matching",
      title: "Ausschreibungen laden und bewerten",
      detail: p.matching === "queued" ? "In der Warteschlange – startet in Kürze." : matchDetail(p.matching),
      state: p.matching,
    });
  } else {
    const imp = p?.import ?? "idle";
    list.push({
      key: "import",
      title: "Aktuelle Ausschreibungen laden",
      detail: imp === "running" ? "Bekanntmachungen werden von TED abgerufen …" : imp === "done" ? "Ausschreibungen aus TED liegen vor." : imp === "error" ? "Laden fehlgeschlagen." : "Öffentliche Bauaufträge aus TED (EU-Amtsblatt).",
      state: imp,
    });
    list.push({ key: "matching", title: "Mit KI bewerten", detail: matchDetail(p?.matching ?? "idle"), state: p?.matching ?? "idle" });
  }
  return list;
}

function Marker({ state, n }: { state: StepState; n: number }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums transition-colors duration-200",
        state === "done"
          ? "bg-success/10 text-success"
          : state === "error"
            ? "bg-danger/10 text-danger"
            : state === "running"
              ? "bg-brand-50 text-brand"
              : "bg-muted text-muted-foreground",
      )}
    >
      {state === "done" ? (
        <Check className="size-3.5" strokeWidth={2.25} />
      ) : state === "running" ? (
        <span className="bg-brand size-1.5 rounded-full motion-safe:animate-pulse" />
      ) : (
        n
      )}
    </span>
  );
}

/**
 * Erststart: Fortschritt von Import und KI-Bewertung – oder ein ehrlicher Startpunkt, falls noch nichts lief.
 * Kein simulierter Fortschritt: Zustände stammen aus `usePipeline` (Server oder echter Browser-Ablauf).
 */
export function PipelineCard({
  pipeline,
  found,
  onStart,
  starting,
  startError,
  className,
  showListLink = true,
}: {
  pipeline: PipelineView | null;
  /** bereits sichtbare Treffer (wachsen während der Bewertung) */
  found: number;
  onStart: () => void;
  starting: boolean;
  startError: string | null;
  className?: string;
  /** Link „Zu den Ausschreibungen“ (auf der Ausschreibungsseite selbst aus) */
  showListLink?: boolean;
}) {
  const active = !!pipeline?.active || starting;
  const failed = !active && (pipeline?.matching === "error" || pipeline?.import === "error" || !!startError);
  const done = !active && !failed && pipeline?.matching === "done";
  // Start angefragt, Status noch nicht da: ersten Schritt als laufend zeigen (kein erfundener Fortschritt)
  const view: PipelineView | null =
    starting && pipeline && !pipeline.active
      ? { ...pipeline, active: true, import: pipeline.import === null ? null : "running", matching: "queued", error: null }
      : pipeline;
  const list = steps(view, found);

  const title = active
    ? "Wir suchen passende Ausschreibungen"
    : failed
      ? "Die Suche wurde unterbrochen"
      : done
        ? "Keine passenden Ausschreibungen gefunden"
        : "Bereit für die erste Suche";
  const lead = active
    ? "Foresight lädt aktuelle Bauaufträge und bewertet sie gegen Ihr Profil. Sie können die Seite verlassen – die Ergebnisse erscheinen automatisch."
    : failed
      ? (startError ?? pipeline?.error ?? "Ein Schritt ist fehlgeschlagen.")
      : done
        ? "Die bewerteten Ausschreibungen passen derzeit nicht zu Ihren Leistungen. Prüfen Sie Ihre Leistungen oder laden Sie später neue Ausschreibungen."
        : "Foresight lädt aktuelle Bauaufträge aus TED und bewertet sie mit KI gegen Ihre Leistungen.";

  return (
    <section
      aria-labelledby="pipeline-title"
      aria-live="polite"
      aria-busy={active}
      className={cn("bg-card rounded-xl border px-5 py-6 sm:px-8 sm:py-7", className)}
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
        <div className="max-w-md">
          <h2 id="pipeline-title" className="text-lg font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          <p className={cn("mt-1.5 text-[0.9375rem] leading-relaxed", failed ? "text-danger" : "text-muted-foreground")}>{lead}</p>
          {!active && (
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              {(failed || !done) && (
                <Button variant="brand" size="lg" className="px-4" onClick={onStart} disabled={starting}>
                  {failed && <RotateCcw strokeWidth={1.75} aria-hidden="true" />}
                  {failed ? "Erneut versuchen" : "Suche starten"}
                </Button>
              )}
              {done && (
                <Button asChild size="lg" variant="outline" className="px-4">
                  <Link href="/settings">Leistungen prüfen</Link>
                </Button>
              )}
              {showListLink && (
                <Link
                  href="/opportunities"
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm transition-colors"
                >
                  Zu den Ausschreibungen
                  <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </div>
        <ol className="flex min-w-0 flex-1 flex-col gap-4 lg:max-w-md">
          {list.map((s, i) => (
            <li key={s.key} className="flex gap-3">
              <Marker state={s.state} n={i + 1} />
              <div className="min-w-0 pt-0.5">
                <p className={cn("text-sm font-medium", s.state === "idle" || s.state === "queued" ? "text-muted-foreground" : "text-foreground")}>{s.title}</p>
                <p className={cn("mt-0.5 text-[0.8125rem] leading-snug", s.state === "error" ? "text-danger" : "text-muted-foreground")}>{s.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Schlanke Statuszeile, wenn schon Treffer da sind und weiter bewertet wird. */
export function PipelineInline({ found, className }: { found: number; className?: string }) {
  return (
    <p role="status" className={cn("text-muted-foreground flex items-center gap-2 text-[0.8125rem]", className)}>
      <span aria-hidden="true" className="bg-brand size-1.5 rounded-full motion-safe:animate-pulse" />
      Bewertung läuft – {found} von bis zu {MATCHING_LIMIT} bewertet. Neue Treffer erscheinen automatisch.
    </p>
  );
}
