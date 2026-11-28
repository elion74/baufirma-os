"use client";

import { ArrowLeft, ChevronDown, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useApiQuery } from "@/shared/api/hooks";
import type { Match } from "@/shared/view-models";
import { scoreTier } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { CoverLetterSection } from "../cover-letter/cover-letter-editor";
import { RecommendationTag, ScoreBreakdownBars, ScoreRing, Unknown } from "../ui";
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

function ScoreStamp({ match }: { match: Match }) {
  const tier = scoreTier(match.score);
  return (
    <div className="flex h-full w-[13.5rem] flex-col items-center justify-center gap-3 px-5 py-5">
      <span className="label-mono text-steel self-stretch text-center">Eignung</span>
      <ScoreRing score={match.score} size="lg" />
      <span className={cn("label-mono", tier === "top" ? "text-mark-ink" : "text-steel")}>
        {tier === "none" ? "nicht bewertet" : "Score / 100"}
      </span>
      <RecommendationTag value={match.recommendation} />
    </div>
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
    <Link
      href={backHref}
      className="text-ink-2 hover:text-ink group inline-flex items-center gap-1.5 text-[0.8125rem]"
    >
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
    <div className="mx-auto max-w-[1440px] px-4 pt-4 pb-40 md:pb-16 lg:px-8 lg:pt-6">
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
          <TitleBlock match={m} aside={<ScoreStamp match={m} />} />

          {/* Mobile/Tablet: Score-Zusammenfassung */}
          <section aria-label="Bewertung" className="border-rule bg-card mt-4 border lg:hidden">
            <div className="flex items-center gap-4 px-4 py-3.5">
              <ScoreRing score={m.score} size="md" />
              <div className="min-w-0 flex-1">
                <p className="label-mono text-steel">Eignung · Score / 100</p>
                <div className="mt-1.5">
                  <RecommendationTag value={m.recommendation} />
                </div>
              </div>
            </div>
            <details className="group border-rule border-t">
              <summary className="text-ink-2 flex cursor-pointer list-none items-center justify-between px-4 py-2.5 text-[0.8125rem] [&::-webkit-details-marker]:hidden">
                Score-Aufschlüsselung
                <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="px-4 pb-4">
                <ScoreBreakdownBars breakdown={m.scoreBreakdown} />
              </div>
            </details>
          </section>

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
                    <p className="text-ink px-4 pt-8 pb-4 font-mono text-[0.8125rem] leading-[1.75] whitespace-pre-line lg:px-5">
                      {m.reasoning}
                    </p>
                  </div>
                ) : (
                  <p className="border-rule border border-dashed px-4 py-4 text-sm">
                    <Unknown>Für diese Ausschreibung liegt noch keine KI-Bewertung vor.</Unknown>
                  </p>
                )}
                {m.recommendationText && (
                  <div className="border-ink-2 bg-card mt-3 border-l-2 px-4 py-3">
                    <p className="label-mono text-steel flex items-center gap-2">
                      Empfehlung <RecommendationTag value={m.recommendation} className="h-5 font-sans normal-case tracking-normal" />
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

          {/* Mobile: Aktionsleiste über der Bottom-Navigation */}
          <div className="border-rule bg-paper/95 fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 border-t px-4 py-2.5 backdrop-blur-sm md:bottom-0 md:left-[232px] lg:hidden">
            <div className="flex items-center gap-2">
              <a
                href="#anschreiben"
                className="border-rule bg-card inline-flex h-11 shrink-0 items-center rounded-[3px] border px-3.5 text-sm font-medium"
              >
                Anschreiben
              </a>
              <TakeOverButton match={m} size="lg" />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
