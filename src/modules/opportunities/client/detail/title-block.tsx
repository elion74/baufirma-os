import { ArrowUpRight } from "lucide-react";
import type { Match } from "@/shared/view-models";
import { formatDate, formatDistance, formatMoney } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { CpvChip, DeadlinePill, Unknown } from "../ui";

function Cell({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("border-rule min-w-0 px-3.5 py-2.5", className)}>
      <dt className="label-mono text-steel">{label}</dt>
      <dd className="mt-1 min-w-0 text-[0.8125rem] leading-snug">{children}</dd>
    </div>
  );
}

/**
 * „Schriftfeld“ wie auf einem Bauplan: Projekt, Auftraggeber, Kennungen, Daten.
 * Fehlende Angaben werden als solche ausgewiesen – nie geschätzt.
 */
export function TitleBlock({
  match,
  aside,
  summary,
}: {
  match: Match;
  aside?: React.ReactNode;
  /** Entscheidungsleiste direkt unter dem Projekttitel */
  summary?: React.ReactNode;
}) {
  const t = match.tender;
  return (
    <section aria-labelledby="schriftfeld-titel" className="border-ink bg-card border">
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          {/* Kopfzeile */}
          <div className="border-rule flex items-center justify-between gap-3 border-b px-3.5 py-1.5">
            <span className="label-mono text-steel">
              Schriftfeld<span className="hidden sm:inline"> · Ausschreibung</span>
            </span>
            <span className="label-mono text-steel tabular">
              <span className="hidden sm:inline">Blatt </span>
              {t.externalId ?? "—"}
            </span>
          </div>
          <div className="border-rule border-b px-3.5 pt-3 pb-3.5">
            <p className="label-mono text-steel">Projekt</p>
            <h1
              id="schriftfeld-titel"
              className="font-display mt-1 text-[1.75rem] leading-[1.05] font-semibold tracking-tight text-balance lg:text-[2.25rem]"
            >
              {t.title}
            </h1>
          </div>
          {summary && <div className="border-ink border-b">{summary}</div>}
          <dl className="grid grid-cols-2 lg:grid-cols-4">
            <Cell label="Auftraggeber" className="col-span-2 border-b lg:col-span-2 lg:border-r">
              {t.buyer ?? <Unknown />}
            </Cell>
            <Cell label="TED-Nr." className="border-r border-b">
              {t.externalId ? <span className="tabular font-mono">{t.externalId}</span> : <Unknown />}
            </Cell>
            <Cell label="Quelle" className="border-b">
              {t.sourceUrl ? (
                <a
                  href={t.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-ink decoration-rule hover:decoration-ink inline-flex items-center gap-0.5 font-medium underline underline-offset-4"
                >
                  TED öffnen
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">(öffnet in neuem Tab)</span>
                </a>
              ) : (
                <Unknown>Quelle nicht verfügbar</Unknown>
              )}
            </Cell>
            <Cell label="Veröffentlicht" className="border-r border-b">
              {t.publicationDate ? (
                <span className="tabular font-mono">{formatDate(t.publicationDate)}</span>
              ) : (
                <Unknown />
              )}
            </Cell>
            <Cell label="Angebotsfrist" className="border-b lg:border-r">
              <span className="flex flex-col items-start gap-1">
                {t.deadline && <span className="tabular font-mono">{formatDate(t.deadline)}</span>}
                <DeadlinePill deadline={t.deadline} showDate={false} />
              </span>
            </Cell>
            <Cell label="Leistungsort" className="border-r border-b">
              {t.locationLabel ?? <Unknown />}
              <span className="text-steel tabular block font-mono text-[0.71875rem]">
                {match.distanceKm === null ? "Entfernung unbekannt" : `${formatDistance(match.distanceKm)} Luftlinie`}
              </span>
            </Cell>
            <Cell label="Gesch. Auftragswert" className="border-b">
              {t.estimatedValue ? (
                <span className="tabular font-mono">{formatMoney(t.estimatedValue)}</span>
              ) : (
                <Unknown>nicht angegeben</Unknown>
              )}
            </Cell>
            <Cell label="CPV" className="col-span-2 lg:col-span-4">
              {t.cpvCodes.length ? (
                <span className="flex flex-wrap gap-1.5">
                  {t.cpvCodes.map((c) => (
                    <CpvChip key={c.code} cpv={c} withLabel />
                  ))}
                </span>
              ) : (
                <Unknown>keine CPV-Codes angegeben</Unknown>
              )}
            </Cell>
          </dl>
        </div>
        {aside && <div className="border-ink hidden border-l lg:block">{aside}</div>}
      </div>
    </section>
  );
}
