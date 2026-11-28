"use client";

import { ArrowLeft, ChevronDown, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useApiQuery } from "@/shared/api/hooks";
import type { Match } from "@/shared/view-models";
import { formatDistance, scoreTier } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { CoverLetterSection } from "../cover-letter/cover-letter-editor";
import { DeadlinePill, RecommendationTag, ScoreBreakdownBars, ScoreRing, Unknown } from "../ui";
import { NextStepsPanel, TakeOverButton } from "./next-steps";
import { TitleBlock } from "./title-block";

function SectionHead({ code, title, meta }: { code: string; title: string; meta?: React.ReactNode }) {
  return (
    <div className="border-ink mb-3 flex items-baseline justify-between gap-3 border-b pb-1.5">
      <h2 className="flex items-baseline gap-2.5">
        <span className="text-steel font-mono text-[0.6875rem]">{code}</span>
        <span className="label-mono text-ink text-[0.75rem]">{title}</span>
      </h2>
      {meta && <span className="text-steel font-mono text-[0.6875rem]">{meta}</span>}
    </div>
  );
}

const TIER_TEXT = {
  top: "Top-Treffer · ≥ 80",
  good: "guter Treffer · 60–79",
  fair: "mittel · 40–59",
  low: "gering · < 40",
  none: "nicht bewertet",
} as const;

/** Entscheidungsleiste direkt unter dem Schriftfeld: alles für „verfolgen ja/nein“ an einem Ort. */
function DecisionSummary({ match }: { match: Match }) {
  const tier = scoreTier(match.score);
  return (
    <section aria-label="Entscheidung" className="bg-paper">
      <div className="flex flex-col gap-3 px-3.5 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 lg:px-4">
        <div className="flex items-center gap-3">
          <ScoreRing score={match.score} size="md" />
          <div>
            <p className="label-mono text-steel">Eignung</p>
            <p
              className={cn(
                "text-sm font-medium",
                tier === "top" ? "text-mark-ink" : tier === "none" ? "text-steel" : "text-ink",
              )}
            >
              {TIER_TEXT[tier]}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-3 sm:flex sm:items-center sm:gap-6 sm:border-l sm:border-rule sm:pl-6">
          <div className="min-w-0">
            <dt className="label-mono text-steel">Empfehlung</dt>
            <dd className="mt-1 flex h-6 items-center">
              <RecommendationTag value={match.recommendation} />
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="label-mono text-steel">Frist</dt>
            <dd className="mt-1">
              <DeadlinePill deadline={match.tender.deadline} showDate={false} />
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="label-mono text-steel">Entfernung</dt>
            <dd className="text-ink tabular mt-1 flex h-6 items-center font-mono text-[0.8125rem]">
              {match.distanceKm === null ? <Unknown /> : formatDistance(match.distanceKm)}
            </dd>
          </div>
        </dl>
        <div className="sm:ml-auto sm:w-60">
          <TakeOverButton match={match} />
        </div>
      </div>
      <details className="group border-rule border-t lg:hidden">
        <summary className="text-ink-2 flex cursor-pointer list-none items-center justify-between px-3.5 py-2.5 text-[0.8125rem] [&::-webkit-details-marker]:hidden">
          Score-Aufschlüsselung
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="px-3.5 pb-4">
          <ScoreBreakdownBars breakdown={match.scoreBreakdown} />
        </div>
      </details>
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Ausschreibung wird geladen">
      <div className="border-rule bg-card h-64 animate-pulse border" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          <div className="bg-concrete h-4 w-40 animate-pulse rounded-[2px]" />
          <div className="bg-concrete/70 h-28 animate-pulse rounded-[2px]" />
          <div className="bg-concrete/70 h-20 animate-pulse rounded-[2px]" />
        </div>
        <div className="bg-concrete/60 h-72 animate-pulse rounded-[2px]" />
      </div>
    </div>
  );
}

export function MatchDetail({ matchId, backHref }: { matchId: string; backHref: string }) {
  const q = useApiQuery("opportunities.getMatch", { id: matchId });
  const letter = useApiQuery("coverLetter.get", { matchId });
  const m = q.data;

  const back = (
    <Link href={backHref} className="text-ink-2 hover:text-ink group inline-flex items-center gap-1.5 text-[0.8125rem]">
      <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
      Zurück zu den Chancen
    </Link>
  );

  if (q.isError) {
    const notFound = q.error.code === "NOT_FOUND";
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-5 lg:px-8 lg:py-7">
        {back}
        <div className="bg-plan-grid border-rule mt-5 grid min-h-[50dvh] place-items-center border">
          <div className="bg-paper border-rule max-w-md border px-6 py-5 text-center">
            <p className="label-mono text-steel">{notFound ? "404 · nicht gefunden" : "Fehler · Verbindung"}</p>
            <p className="font-display mt-1.5 text-2xl font-semibold">
              {notFound ? "Ausschreibung nicht gefunden" : "Ausschreibung konnte nicht geladen werden"}
            </p>
            <p className="text-ink-2 mt-2 text-sm">
              {notFound
                ? "Die Bekanntmachung ist nicht (mehr) in Ihren Treffern enthalten."
                : "Der Server hat nicht geantwortet."}
            </p>
            {!notFound && (
              <button
                type="button"
                onClick={() => q.refetch()}
                className="bg-ink text-paper mt-4 inline-flex h-9 items-center gap-2 rounded-[3px] px-4 text-sm font-medium"
              >
                <RotateCcw className={cn("size-3.5", q.isFetching && "animate-spin")} aria-hidden="true" />
                Erneut versuchen
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-4 pb-12 md:pb-16 lg:px-8 lg:pt-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        {back}
        <span className="text-steel hidden font-mono text-[0.6875rem] sm:inline">
          01 · Chancen / {m?.tender.externalId ?? "…"}
        </span>
      </div>

      {!m ? (
        <DetailSkeleton />
      ) : (
        <>
          <TitleBlock match={m} summary={<DecisionSummary match={m} />} />

          <div className="mt-6 grid gap-x-8 gap-y-8 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-9">
              {/* Befund */}
              <section aria-labelledby="befund">
                <SectionHead code="A" title="Analyse · KI-Bewertung" meta="Quelle: Bekanntmachung + Firmenprofil" />
                <h3 id="befund" className="sr-only">
                  Befund
                </h3>
                {m.reasoning ? (
                  <div className="border-rule bg-card relative border">
                    <span className="label-mono text-steel border-rule absolute top-0 left-0 border-r border-b px-2 py-0.5 text-[0.625rem]">
                      Befund
                    </span>
                    <p className="text-ink max-w-[72ch] px-4 pt-8 pb-4 text-[0.9375rem] leading-relaxed whitespace-pre-line lg:px-5">
                      {m.reasoning}
                    </p>
                    {m.matchingServices && m.matchingServices.length > 0 && (
                      <div className="border-rule flex flex-wrap items-center gap-1.5 border-t px-4 py-2.5 lg:px-5">
                        <span className="label-mono text-steel mr-1">Passende Leistungen</span>
                        {m.matchingServices.map((sv) => (
                          <span key={sv} className="bg-concrete text-ink rounded-[2px] px-1.5 py-0.5 text-xs">
                            {sv}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="border-rule border border-dashed px-4 py-4 text-sm">
                    <Unknown>Für diese Ausschreibung liegt noch keine KI-Bewertung vor.</Unknown>
                  </p>
                )}
                {m.recommendationText && (
                  <div className="border-ink-2 bg-card mt-3 border-l-2 px-4 py-3">
                    <p className="label-mono text-steel flex items-center gap-2">
                      Empfehlung{" "}
                      <RecommendationTag value={m.recommendation} className="font-sans tracking-normal normal-case" />
                    </p>
                    <p className="text-ink mt-1.5 text-sm leading-relaxed">{m.recommendationText}</p>
                  </div>
                )}
                <p className="text-steel mt-2 text-xs">
                  Automatisch erstellt – vor einer Angebotsentscheidung fachlich prüfen.
                </p>
              </section>

              {/* Risiken */}
              <section aria-labelledby="risiken">
                <SectionHead code="B" title="Risiken" meta={`${m.risks.length} erkannt`} />
                <h3 id="risiken" className="sr-only">
                  Risiken
                </h3>
                {m.risks.length ? (
                  <ol className="divide-rule border-rule divide-y border-y">
                    {m.risks.map((r, i) => (
                      <li key={i} className="flex gap-3 py-2.5">
                        <span className="text-deadline-urgent tabular w-6 shrink-0 font-mono text-[0.75rem] leading-6">
                          R{String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="text-sm leading-6">{r}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-ink-2 text-sm">Keine besonderen Risiken erkannt.</p>
                )}
              </section>

              {/* Beschreibung */}
              <section aria-labelledby="beschreibung">
                <SectionHead code="C" title="Leistungsbeschreibung" meta="laut Bekanntmachung" />
                <h3 id="beschreibung" className="sr-only">
                  Leistungsbeschreibung
                </h3>
                {m.tender.description ? (
                  <p className="text-ink max-w-[72ch] text-[0.9375rem] leading-relaxed">{m.tender.description}</p>
                ) : (
                  <p className="text-sm">
                    <Unknown>Die Bekanntmachung enthält keine Leistungsbeschreibung.</Unknown>
                  </p>
                )}
              </section>

              {/* Anschreiben */}
              <section aria-labelledby="anschreiben-titel" id="anschreiben" className="scroll-mt-20">
                <SectionHead code="D" title="Anschreiben" meta="Interessenbekundung" />
                <h3 id="anschreiben-titel" className="sr-only">
                  Anschreiben
                </h3>
                <CoverLetterSection matchId={m.id} />
              </section>
            </div>

            <aside className="hidden space-y-4 lg:block">
              <div className="sticky top-6 space-y-4">
                <section aria-labelledby="aufschluesselung" className="border-rule bg-card border">
                  <div className="border-rule border-b px-4 py-2">
                    <h2 id="aufschluesselung" className="label-mono text-ink-2">
                      Score-Aufschlüsselung
                    </h2>
                  </div>
                  <div className="px-4 pt-3 pb-4">
                    <ScoreBreakdownBars breakdown={m.scoreBreakdown} />
                  </div>
                </section>
                <NextStepsPanel match={m} hasLetter={!!letter.data} />
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
