"use client";

import type { ImportRun, Match, MatchingState } from "@/shared/view-models";
import { daysUntil } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

const rtf = new Intl.RelativeTimeFormat("de-DE", { numeric: "auto" });

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "unbekannt";
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "gerade eben";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

function StatusDot({ tone }: { tone: "ok" | "busy" | "fail" | "idle" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block size-1.5 shrink-0 rounded-full",
        tone === "ok" && "bg-success",
        tone === "busy" && "bg-brand animate-pulse",
        tone === "fail" && "bg-danger",
        tone === "idle" && "ring-muted-foreground/50 ring-1 ring-inset",
      )}
    />
  );
}

/** Datenstand in einer ruhigen Zeile: TED-Import und Matching. */
export function ImportStatus({
  lastImport,
  matching,
  unavailable,
}: {
  lastImport: ImportRun | null;
  matching: MatchingState | null;
  /** Status konnte nicht geladen werden → ehrlich „unbekannt“ statt „kein Import“ */
  unavailable?: boolean;
}) {
  if (unavailable) {
    return (
      <p className="text-muted-foreground flex items-center gap-2 text-[0.8125rem]">
        <StatusDot tone="idle" /> Import- und Matching-Status unbekannt
      </p>
    );
  }
  const imp = lastImport;
  const impTone = !imp ? "idle" : imp.status === "succeeded" ? "ok" : imp.status === "running" ? "busy" : "fail";
  const mTone = !matching
    ? "idle"
    : matching.status === "done"
      ? "ok"
      : matching.status === "running"
        ? "busy"
        : matching.status === "failed"
          ? "fail"
          : "idle";
  const mLabel = !matching
    ? "–"
    : matching.status === "done"
      ? `${matching.scored ?? "?"} von ${matching.candidates ?? "?"} bewertet`
      : matching.status === "running"
        ? `läuft, ${matching.scored ?? 0} von ${matching.candidates ?? "?"}`
        : matching.status === "failed"
          ? "fehlgeschlagen"
          : "noch nicht gestartet";

  return (
    <dl className="text-muted-foreground flex flex-col gap-1 text-[0.8125rem] sm:flex-row sm:flex-wrap sm:gap-x-5 [&_dd]:min-w-0 [&_dd]:truncate [&_dt]:whitespace-nowrap">
      <div className="flex min-w-0 items-center gap-2">
        <StatusDot tone={impTone} />
        <dt>TED-Import</dt>
        <dd className="text-foreground/80">
          {!imp
            ? "noch kein Import"
            : imp.status === "failed"
              ? `fehlgeschlagen ${relativeTime(imp.startedAt)}`
              : imp.status === "running"
                ? "läuft …"
                : `${relativeTime(imp.finishedAt ?? imp.startedAt)}, ${imp.inserted} neu`}
        </dd>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <StatusDot tone={mTone} />
        <dt>Matching</dt>
        <dd className="text-foreground/80">{mLabel}</dd>
      </div>
    </dl>
  );
}

/** Eine ruhige Zählzeile statt KPI-Kacheln (Kennzahlen stehen auf der Übersicht). */
export function SummaryLine({
  all,
  shown,
  filtered,
  loading,
}: {
  all: Match[] | undefined;
  shown: number | null;
  filtered: boolean;
  loading: boolean;
}) {
  if (loading || !all) return <p className="text-muted-foreground text-[0.9375rem]">Treffer werden geladen …</p>;
  const total = all.length;
  const top = all.filter((m) => (m.score ?? -1) >= 80).length;
  const urgent = all.filter((m) => {
    const d = daysUntil(m.tender.deadline);
    return d !== null && d >= 0 && d <= 7;
  }).length;
  const parts: React.ReactNode[] = [
    filtered && shown !== null ? (
      <span key="n">
        <span className="text-foreground font-medium tabular-nums">{shown}</span> von {total} Ausschreibungen
      </span>
    ) : (
      <span key="n">
        <span className="text-foreground font-medium tabular-nums">{total}</span>{" "}
        {total === 1 ? "Ausschreibung" : "Ausschreibungen"} für Ihr Profil
      </span>
    ),
  ];
  if (top > 0)
    parts.push(
      <span key="t">
        <span className="text-brand font-medium tabular-nums">{top}</span> sehr passend
      </span>,
    );
  if (urgent > 0)
    parts.push(
      <span key="u">
        <span className="text-foreground font-medium tabular-nums">{urgent}</span> mit Frist in 7 Tagen
      </span>,
    );
  return (
    <p className="text-muted-foreground text-[0.9375rem]">
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && <span aria-hidden="true"> · </span>}
          {p}
        </span>
      ))}
    </p>
  );
}
