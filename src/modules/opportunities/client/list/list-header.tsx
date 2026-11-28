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
        "inline-block size-1.5 shrink-0",
        tone === "ok" && "bg-deadline-ok",
        tone === "busy" && "bg-mark animate-pulse",
        tone === "fail" && "bg-deadline-urgent",
        tone === "idle" && "border-steel border",
      )}
    />
  );
}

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
      <p className="text-steel flex items-center gap-2 font-mono text-[0.71875rem]">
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
    ? "—"
    : matching.status === "done"
      ? `abgeschlossen · ${matching.scored ?? "?"}/${matching.candidates ?? "?"} bewertet`
      : matching.status === "running"
        ? `läuft · ${matching.scored ?? 0}/${matching.candidates ?? "?"}`
        : matching.status === "failed"
          ? "fehlgeschlagen"
          : "noch nicht gestartet";

  return (
    <dl className="text-ink-2 flex flex-col gap-1 font-mono text-[0.71875rem] sm:flex-row sm:flex-wrap sm:gap-x-5 [&_dd]:min-w-0 [&_dd]:truncate [&_dt]:whitespace-nowrap">
      <div className="flex min-w-0 items-center gap-2">
        <StatusDot tone={impTone} />
        <dt className="text-steel">TED-Import</dt>
        <dd>
          {!imp
            ? "noch kein Import"
            : imp.status === "failed"
              ? `fehlgeschlagen ${relativeTime(imp.startedAt)}`
              : imp.status === "running"
                ? "läuft …"
                : `${relativeTime(imp.finishedAt ?? imp.startedAt)} · ${imp.fetched} abgerufen · ${imp.inserted} neu`}
        </dd>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <StatusDot tone={mTone} />
        <dt className="text-steel">Matching</dt>
        <dd>{mLabel}</dd>
      </div>
    </dl>
  );
}

export function KpiRow({
  all,
  radiusKm,
  loading,
}: {
  all: Match[] | undefined;
  radiusKm: number | null;
  loading: boolean;
}) {
  const items = all ?? [];
  const top = items.filter((m) => (m.score ?? -1) >= 80).length;
  const urgent = items.filter((m) => {
    const d = daysUntil(m.tender.deadline);
    return d !== null && d >= 0 && d <= 7;
  }).length;
  const inRadius =
    radiusKm === null ? null : items.filter((m) => m.distanceKm !== null && m.distanceKm <= radiusKm).length;
  const inPipeline = items.filter((m) => m.opportunityId).length;

  const kpis = [
    { label: "Top-Treffer", sub: "Score ≥ 80", value: top, accent: top > 0 },
    { label: "Fristen", sub: "≤ 7 Tage", value: urgent, urgent: urgent > 0 },
    {
      label: "Im Radius",
      sub: radiusKm === null ? "Radius unbekannt" : `≤ ${radiusKm} km`,
      value: inRadius,
    },
    { label: "In Akquise", sub: "übernommen", value: inPipeline },
  ];

  const n = (v: number | null) => (loading ? "··" : v === null ? "—" : String(v).padStart(2, "0"));

  return (
    <>
      {/* Mobile: eine kompakte Zeile – zwei Leitzahlen, Rest inline */}
      <div className="border-rule bg-card flex items-center gap-4 border px-3 py-2 sm:hidden" aria-label="Kennzahlen">
        <p className="flex items-baseline gap-1.5">
          <span className={cn("font-display tabular text-2xl leading-none font-semibold", top > 0 && "text-mark-ink")}>
            {n(top)}
          </span>
          <span className="text-ink text-xs font-medium leading-tight">
            Top-
            <br />
            Treffer
          </span>
        </p>
        <p className="flex items-baseline gap-1.5">
          <span
            className={cn(
              "font-display tabular text-2xl leading-none font-semibold",
              urgent > 0 && "text-deadline-urgent",
            )}
          >
            {n(urgent)}
          </span>
          <span className="text-ink text-xs font-medium leading-tight">
            Fristen
            <br />≤ 7 Tage
          </span>
        </p>
        <p className="text-steel ml-auto text-right font-mono text-[0.6875rem] leading-snug">
          {n(inRadius)} im Radius
          <br />
          {n(inPipeline)} in Akquise
        </p>
      </div>
      <dl className="border-rule bg-card hidden grid-cols-2 border sm:grid lg:grid-cols-4">
        {kpis.map((k, i) => (
          <div
            key={k.label}
            className={cn(
              "border-rule flex items-end justify-between gap-3 px-3.5 py-2.5",
              i % 2 === 1 && "border-l",
              i >= 2 && "border-t lg:border-t-0",
              i === 2 && "lg:border-l",
            )}
          >
            <div className="min-w-0">
              <dt className="text-ink text-[0.8125rem] font-medium">{k.label}</dt>
              <p className="text-steel truncate font-mono text-[0.6875rem]">{k.sub}</p>
            </div>
            <dd
              className={cn(
                "font-display tabular text-[1.875rem] leading-[0.9] font-semibold",
                k.accent && "text-mark-ink",
                k.urgent && "text-deadline-urgent",
                loading && "text-rule animate-pulse",
              )}
            >
              {loading ? "00" : k.value === null ? "—" : String(k.value).padStart(2, "0")}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
