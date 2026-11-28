"use client";

import { AlertTriangle, ArrowLeft, ArrowUpRight, Check, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useApiQuery } from "@/shared/api/hooks";
import type { Match } from "@/shared/view-models";
import { deadlineTier, formatDate, formatDeadline, formatDistance, formatMoney } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { CoverLetterSection } from "../cover-letter/cover-letter-editor";
import {
  CpvChip,
  MatchScore,
  RecommendationTag,
  SCORE_LABEL,
  ScoreBreakdownBars,
  scoreTone,
  Unknown,
} from "../ui";
import { btnPrimary, btnSecondary } from "../ui/controls";
import { NextStepsPanel, TakeOverButton } from "./next-steps";

function Section({
  id,
  title,
  meta,
  children,
  className,
}: {
  id: string;
  title: string;
  meta?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("scroll-mt-20", className)}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-foreground text-lg font-semibold tracking-[-0.01em] lg:text-xl">
          {title}
        </h2>
        {meta && <span className="text-muted-foreground text-[0.8125rem]">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

/** Welche Angaben fehlen in der Bekanntmachung bzw. Bewertung? Nichts wird geschätzt. */
function missingFields(m: Match): string[] {
  const t = m.tender;
  const out: string[] = [];
  if (!t.deadline) out.push("Angebotsfrist");
  if (!t.locationLabel) out.push("Leistungsort");
  if (m.distanceKm === null) out.push("Entfernung zum Firmensitz");
  if (!t.estimatedValue) out.push("Geschätzter Auftragswert");
  if (!t.description) out.push("Leistungsbeschreibung");
  if (!t.buyer) out.push("Auftraggeber");
  if (!t.publicationDate) out.push("Veröffentlichungsdatum");
  if (!t.cpvCodes.length) out.push("CPV-Codes");
  if (!t.sourceUrl) out.push("Link zur Originalausschreibung");
  if (m.score === null) out.push("Match-Score");
  if (!m.scoreBreakdown) out.push("Score-Aufschlüsselung");
  return out;
}

const DEADLINE_DOT = {
  urgent: "bg-danger",
  soon: "bg-warning",
  ok: "bg-muted-foreground/50",
  expired: "bg-muted-foreground/40",
  unknown: "ring-1 ring-inset ring-muted-foreground/50",
} as const;

/** Kopf: Titel, Auftraggeber, Score, Frist, primäre Aktion. */
function Header({ m }: { m: Match }) {
  const t = m.tender;
  const tier = deadlineTier(t.deadline);
  const tone = scoreTone(m.score);
  return (
    <header>
      <p className="text-muted-foreground text-[0.9375rem]">{t.buyer ?? "Auftraggeber nicht angegeben"}</p>
      <h1 className="text-foreground mt-1.5 max-w-[44ch] text-[1.625rem] leading-[1.15] font-semibold tracking-[-0.02em] text-balance lg:text-[2rem]">
        {t.title}
      </h1>

      <div className="border-border bg-card mt-6 grid grid-cols-2 rounded-lg border sm:grid-cols-[auto_1fr_1fr] lg:grid-cols-[auto_1fr_1fr_auto]">
        {/* Score */}
        <div className="border-border col-span-2 flex items-center gap-4 border-b px-5 py-4 sm:col-span-1 sm:border-r sm:border-b-0">
          <MatchScore score={m.score} size="md" />
          <div>
            <p className="text-muted-foreground text-xs font-medium">Match</p>
            <p className={cn("text-[0.9375rem] font-medium", tone === "high" ? "text-brand" : "text-foreground")}>
              {SCORE_LABEL[tone]}
            </p>
            <RecommendationTag value={m.recommendation} className="text-xs" />
          </div>
        </div>
        {/* Frist */}
        <div className="border-border border-r px-5 py-4">
          <p className="text-muted-foreground text-xs font-medium">Bis wann reagieren?</p>
          {t.deadline ? (
            <>
              <p className={cn("mt-1 text-lg font-semibold tabular-nums", tier === "expired" && "line-through")}>
                {formatDate(t.deadline)}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[0.8125rem]">
                <span className={cn("size-1.5 rounded-full", DEADLINE_DOT[tier])} aria-hidden="true" />
                <span className={tier === "urgent" || tier === "soon" ? "text-foreground" : "text-muted-foreground"}>
                  {formatDeadline(t.deadline)}
                </span>
              </p>
            </>
          ) : (
            <p className="text-muted-foreground mt-1 text-[0.9375rem]">Frist nicht angegeben</p>
          )}
        </div>
        {/* Ort */}
        <div className="px-5 py-4">
          <p className="text-muted-foreground text-xs font-medium">Leistungsort</p>
          <p className="mt-1 text-[0.9375rem] font-medium">{t.locationLabel ?? <Unknown>Nicht angegeben</Unknown>}</p>
          <p className="text-muted-foreground mt-0.5 text-[0.8125rem] tabular-nums">
            {m.distanceKm === null ? "Entfernung unbekannt" : `${formatDistance(m.distanceKm)} Luftlinie`}
          </p>
        </div>
        {/* Aktionen */}
        <div className="border-border col-span-2 flex flex-col gap-2 border-t px-5 py-4 sm:col-span-3 sm:flex-row lg:col-span-1 lg:flex-col lg:justify-center lg:border-t-0 lg:border-l">
          <TakeOverButton match={m} className="sm:flex-1 lg:flex-none" />
          {t.sourceUrl ? (
            <a
              href={t.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(btnSecondary, "h-10 sm:flex-1 lg:flex-none")}
            >
              Originalausschreibung
              <ArrowUpRight className="size-4" aria-hidden="true" />
              <span className="sr-only">(TED, öffnet in neuem Tab)</span>
            </a>
          ) : (
            <p className="text-muted-foreground py-2 text-center text-[0.8125rem]">Quelle nicht verfügbar</p>
          )}
        </div>
      </div>
    </header>
  );
}

function DetailsBlock({ m }: { m: Match }) {
  const t = m.tender;
  const rows: [string, React.ReactNode][] = [
    ["TED-Nr.", t.externalId ? <span className="font-mono text-xs">{t.externalId}</span> : <Unknown>Nicht angegeben</Unknown>],
    ["Veröffentlicht", t.publicationDate ? formatDate(t.publicationDate) : <Unknown>Nicht angegeben</Unknown>],
    ["Auftragswert", t.estimatedValue ? formatMoney(t.estimatedValue) : <Unknown>Nicht angegeben</Unknown>],
    [
      "CPV",
      t.cpvCodes.length ? (
        <span className="flex flex-col gap-1">
          {t.cpvCodes.map((c) => (
            <CpvChip key={c.code} cpv={c} withLabel />
          ))}
        </span>
      ) : (
        <Unknown>Nicht angegeben</Unknown>
      ),
    ],
    ["Quelle", "TED (Tenders Electronic Daily)"],
  ];
  return (
    <section aria-labelledby="details">
      <h2 id="details" className="text-foreground text-sm font-semibold">
        Details
      </h2>
      <dl className="mt-2 space-y-2.5">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 text-[0.8125rem]">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="text-foreground min-w-0 tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Ausschreibung wird geladen">
      <div className="bg-muted h-4 w-48 animate-pulse rounded" />
      <div className="bg-muted h-8 w-3/4 animate-pulse rounded" />
      <div className="bg-muted h-28 animate-pulse rounded-lg" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-3">
          <div className="bg-muted h-5 w-40 animate-pulse rounded" />
          <div className="bg-muted h-24 animate-pulse rounded" />
        </div>
        <div className="bg-muted h-48 animate-pulse rounded-lg" />
      </div>
    </div>
  );
}

export function MatchDetail({ matchId, backHref }: { matchId: string; backHref: string }) {
  const q = useApiQuery("opportunities.getMatch", { id: matchId });
  const letter = useApiQuery("coverLetter.get", { matchId });
  const m = q.data;

  const back = (
    <Link
      href={backHref}
      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-[0.8125rem] transition-colors"
    >
      <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
      Zurück zu den Ausschreibungen
    </Link>
  );

  if (q.isError) {
    const notFound = q.error.code === "NOT_FOUND";
    return (
      <div className="mx-auto max-w-[1120px] px-4 py-6 md:px-8 lg:py-10">
        {back}
        <div className="grid min-h-[50dvh] place-items-center">
          <div className="border-border bg-card max-w-md rounded-lg border p-6 text-center">
            <p className="text-foreground text-lg font-semibold">
              {notFound ? "Ausschreibung nicht gefunden" : "Ausschreibung konnte nicht geladen werden"}
            </p>
            <p className="text-muted-foreground mt-2 text-sm">
              {notFound
                ? "Die Bekanntmachung ist nicht (mehr) in Ihren Treffern enthalten."
                : "Der Server hat nicht geantwortet."}
            </p>
            {!notFound && (
              <button type="button" onClick={() => q.refetch()} className={cn(btnPrimary, "mt-5")}>
                <RotateCcw className={cn("size-3.5", q.isFetching && "animate-spin")} aria-hidden="true" />
                Erneut versuchen
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const missing = m ? missingFields(m) : [];
  const services = m?.matchingServices ?? [];
  const servicesReported = m?.matchingServices !== undefined;

  return (
    <div className="mx-auto max-w-[1120px] px-4 pt-5 pb-16 md:px-8 lg:pt-8">
      <div className="mb-5">{back}</div>

      {!m ? (
        <DetailSkeleton />
      ) : (
        <>
          <Header m={m} />

          <div className="mt-10 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="min-w-0 space-y-10">
              <Section id="warum" title="Warum passt es?">
                {m.reasoning ? (
                  <p className="text-foreground max-w-[68ch] text-[0.9375rem] leading-[1.65] whitespace-pre-line">
                    {m.reasoning}
                  </p>
                ) : (
                  <p className="text-muted-foreground text-[0.9375rem]">
                    Für diese Ausschreibung liegt noch keine KI-Bewertung vor.
                  </p>
                )}
                {m.recommendationText && (
                  <div className="bg-muted mt-4 max-w-[68ch] rounded-lg px-4 py-3">
                    <p className="text-muted-foreground text-xs font-medium">
                      Empfehlung: <RecommendationTag value={m.recommendation} className="text-xs" />
                    </p>
                    <p className="text-foreground mt-1 text-sm leading-relaxed">{m.recommendationText}</p>
                  </div>
                )}
                <p className="text-muted-foreground mt-3 text-xs">
                  Automatisch erstellt. Vor einer Angebotsentscheidung fachlich prüfen.
                </p>
              </Section>

              <Section id="anforderungen" title="Welche Anforderungen werden erfüllt?">
                <div className="grid gap-8 md:grid-cols-2">
                  <div>
                    <h3 className="text-muted-foreground mb-2 text-xs font-medium">Passende Leistungen</h3>
                    {services.length ? (
                      <ul className="space-y-2">
                        {services.map((sv) => (
                          <li key={sv} className="flex items-start gap-2 text-[0.9375rem]">
                            <Check className="text-brand mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                            {sv}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted-foreground text-[0.8125rem]">
                        {servicesReported
                          ? "Das Matching hat keine übereinstimmenden Leistungen benannt."
                          : "Keine Einzelaufstellung vorhanden – siehe Begründung oben."}
                      </p>
                    )}
                  </div>
                  <div>
                    <h3 className="text-muted-foreground mb-2 text-xs font-medium">Bewertung nach Kriterien</h3>
                    <ScoreBreakdownBars breakdown={m.scoreBreakdown} />
                  </div>
                </div>
              </Section>

              <Section
                id="fehlt"
                title="Welche Informationen fehlen?"
                meta={missing.length ? `${missing.length} offen` : undefined}
              >
                {missing.length ? (
                  <ul className="border-border divide-border max-w-[68ch] divide-y border-y">
                    {missing.map((f) => (
                      <li key={f} className="flex items-center justify-between gap-3 py-2.5 text-[0.9375rem]">
                        <span>{f}</span>
                        <span className="text-muted-foreground text-[0.8125rem]">Nicht angegeben</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-[0.9375rem]">Alle wesentlichen Angaben liegen vor.</p>
                )}
              </Section>

              <Section id="risiken" title="Risiken" meta={m.risks.length ? `${m.risks.length} erkannt` : undefined}>
                {m.risks.length ? (
                  <ul className="max-w-[68ch] space-y-2.5">
                    {m.risks.map((r, i) => (
                      <li key={i} className="flex gap-2.5 text-[0.9375rem] leading-relaxed">
                        <AlertTriangle
                          className="text-warning mt-1 size-4 shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        {r}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-[0.9375rem]">Keine besonderen Risiken erkannt.</p>
                )}
              </Section>

              <Section id="beschreibung" title="Leistungsbeschreibung">
                {m.tender.description ? (
                  <p className="text-foreground max-w-[68ch] text-[0.9375rem] leading-[1.65]">{m.tender.description}</p>
                ) : (
                  <p className="text-muted-foreground text-[0.9375rem]">
                    Die Bekanntmachung enthält keine Leistungsbeschreibung.
                  </p>
                )}
              </Section>

              <div id="anschreiben" className="scroll-mt-20">
                <Section id="anschreiben-titel" title="Anschreiben" meta="Interessenbekundung">
                  <CoverLetterSection matchId={m.id} />
                </Section>
              </div>
            </div>

            <aside className="space-y-8 lg:sticky lg:top-8 lg:self-start">
              <NextStepsPanel match={m} hasLetter={!!letter.data} />
              <div className="border-border border-t pt-6">
                <DetailsBlock m={m} />
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
