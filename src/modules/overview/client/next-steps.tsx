"use client";

import Link from "next/link";
import type { Match } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { DeadlineStatus, Score } from "./ui/meta";
import { nextDeadlineMatch, recommendation } from "./stats";

/** Ein datenbasierter Handlungssatz mit verlinktem Titel. */
export function RecommendationLine({
  matches,
  className,
}: {
  matches: Match[];
  className?: string;
}) {
  const rec = recommendation(matches);
  if (!rec) return null;
  return (
    <p className={cn("text-[0.8125rem] leading-relaxed", className)}>
      <span className="text-muted-foreground">{rec.lead} </span>
      <Link
        href={`/opportunities/${rec.match.id}`}
        className="text-foreground decoration-border hover:decoration-foreground font-medium underline underline-offset-[3px] transition-colors"
      >
        {rec.match.tender.title}
      </Link>
    </p>
  );
}

/**
 * „Als Nächstes“ – füllt das Bereichs-Panel, solange keine Zone gewählt ist:
 * Empfehlung, nächste Frist, Top 3. Alles aus echten Treffern.
 */
export function NextSteps({ matches }: { matches: Match[] }) {
  const next = nextDeadlineMatch(matches);
  const top3 = matches.slice(0, 3);
  if (matches.length === 0) return null;
  return (
    <div className="flex flex-col gap-3 px-2.5 py-3">
      <section aria-labelledby="ov-next">
        <h3
          id="ov-next"
          className="text-muted-foreground mb-1 text-xs font-medium"
        >
          Als Nächstes
        </h3>
        <RecommendationLine matches={matches} />
      </section>

      {next && (
        <section aria-labelledby="ov-deadline">
          <h3
            id="ov-deadline"
            className="text-muted-foreground mb-1 text-xs font-medium"
          >
            Nächste Frist
          </h3>
          <Link
            href={`/opportunities/${next.id}`}
            title={next.tender.title}
            className="hover:bg-muted/60 -mx-2.5 flex items-baseline gap-3 rounded-md px-2.5 py-1 transition-colors"
          >
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {next.tender.title}
            </span>
            <DeadlineStatus
              deadline={next.tender.deadline}
              className="shrink-0 text-xs"
            />
          </Link>
        </section>
      )}

      <section aria-labelledby="ov-top3">
        <h3
          id="ov-top3"
          className="text-muted-foreground mb-1 text-xs font-medium"
        >
          Relevanteste Ausschreibungen
        </h3>
        <ul className="-mx-2.5 flex flex-col">
          {top3.map((m) => (
            <li key={m.id}>
              <Link
                href={`/opportunities/${m.id}`}
                title={m.tender.title}
                className="hover:bg-muted/60 flex items-center gap-3 rounded-md px-2.5 py-0.5 transition-colors"
              >
                <Score score={m.score} />
                <span className="line-clamp-1 min-w-0 flex-1 text-sm leading-snug">
                  {m.tender.title}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
