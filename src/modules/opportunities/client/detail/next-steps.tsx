"use client";

import { ArrowRight, ArrowUpRight, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useApiMutation } from "@/shared/api/hooks";
import type { Match } from "@/shared/contracts";
import { cn } from "@/shared/lib/utils";

/** Übernahme in die Akquise-Pipeline. */
export function useTakeOver(match: Match) {
  const router = useRouter();
  const m = useApiMutation("acquisition.createFromMatch", {
    invalidate: ["opportunities.getMatch", "opportunities.listMatches", "acquisition.list"],
    onSuccess: (opp) =>
      toast.success("In Akquise übernommen", {
        description: "Die Chance liegt jetzt in der Spalte „01 Neu“.",
        action: { label: "Ansehen", onClick: () => router.push(`/acquisition/${opp.id}`) },
      }),
    onError: () => toast.error("Übernahme fehlgeschlagen – bitte erneut versuchen."),
  });
  const opportunityId = match.opportunityId ?? m.data?.id ?? null;
  return { mutate: () => m.mutate({ matchId: match.id }), isPending: m.isPending, opportunityId };
}

export function TakeOverButton({
  match,
  className,
  size = "md",
}: {
  match: Match;
  className?: string;
  size?: "md" | "lg";
}) {
  const t = useTakeOver(match);
  const h = size === "lg" ? "h-11" : "h-10";
  if (t.opportunityId) {
    return (
      <Link
        href={`/acquisition/${t.opportunityId}`}
        className={cn(
          "border-ink text-ink hover:bg-concrete inline-flex w-full items-center justify-center gap-2 rounded-[3px] border px-4 text-sm font-medium",
          h,
          className,
        )}
      >
        In der Pipeline ansehen
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={t.mutate}
      disabled={t.isPending}
      className={cn(
        "bg-ink text-paper hover:bg-ink-2 inline-flex w-full items-center justify-center gap-2 rounded-[3px] px-4 text-sm font-medium transition-colors disabled:opacity-70",
        h,
        className,
      )}
    >
      {!t.isPending && <Plus className="size-4" aria-hidden="true" />}
      {t.isPending ? "Wird übernommen …" : "In Akquise übernehmen"}
    </button>
  );
}

function Step({ n, done, children }: { n: string; done?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 py-2">
      <span
        className={cn(
          "tabular grid size-5 shrink-0 place-items-center rounded-[2px] border font-mono text-[0.625rem]",
          done ? "border-ink bg-ink text-paper" : "border-rule text-steel",
        )}
        aria-hidden="true"
      >
        {done ? "✓" : n}
      </span>
      <span className={cn("text-[0.8125rem] leading-snug", done && "text-steel line-through decoration-rule")}>{children}</span>
    </li>
  );
}

export function NextStepsPanel({ match, hasLetter }: { match: Match; hasLetter: boolean }) {
  const t = useTakeOver(match);
  return (
    <section aria-labelledby="next-steps" className="border-rule bg-card border">
      <div className="border-rule flex items-center justify-between border-b px-4 py-2">
        <h2 id="next-steps" className="label-mono text-ink-2">
          Nächste Schritte
        </h2>
      </div>
      <div className="px-4 pt-2 pb-4">
        <ol className="divide-rule divide-y">
          <Step n="1">
            Vergabeunterlagen sichten{" "}
            {match.tender.sourceUrl ? (
              <a
                href={match.tender.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center underline underline-offset-4"
              >
                auf TED
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </a>
            ) : (
              <span className="text-steel italic">(Quelle nicht verfügbar)</span>
            )}
          </Step>
          <Step n="2" done={!!t.opportunityId}>
            In die Akquise-Pipeline übernehmen
          </Step>
          <Step n="3" done={hasLetter}>
            <a href="#anschreiben" className="underline decoration-rule underline-offset-4 hover:decoration-ink">
              Anschreiben-Entwurf
            </a>{" "}
            erstellen und anpassen
          </Step>
        </ol>
        <div className="mt-3">
          <TakeOverButton match={match} />
        </div>
      </div>
    </section>
  );
}
