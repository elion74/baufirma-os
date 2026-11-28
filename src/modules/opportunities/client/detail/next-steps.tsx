"use client";

import { ArrowRight, ArrowUpRight, Check, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useApiMutation } from "@/shared/api/hooks";
import type { Match } from "@/shared/view-models";
import { cn } from "@/shared/lib/utils";
import { btnBrand, btnSecondary } from "../ui/controls";

/** Übernahme in die Akquise-Pipeline. */
export function useTakeOver(match: Match) {
  const router = useRouter();
  const m = useApiMutation("acquisition.createFromMatch", {
    invalidate: ["opportunities.getMatch", "opportunities.listMatches", "acquisition.list"],
    onSuccess: (opp) =>
      toast.success("In Akquise übernommen", {
        description: "Die Ausschreibung liegt jetzt in der Spalte „Interessant“.",
        action: { label: "Ansehen", onClick: () => router.push(`/acquisition/${opp.id}`) },
      }),
    onError: () => toast.error("Übernahme fehlgeschlagen – bitte erneut versuchen."),
  });
  const opportunityId = match.opportunityId ?? m.data?.id ?? null;
  return { mutate: () => m.mutate({ matchId: match.id }), isPending: m.isPending, opportunityId };
}

export function TakeOverButton({ match, className }: { match: Match; className?: string }) {
  const t = useTakeOver(match);
  if (t.opportunityId) {
    return (
      <Link href={`/acquisition/${t.opportunityId}`} className={cn(btnSecondary, "h-10 px-4", className)}>
        <Check className="text-success size-4" aria-hidden="true" />
        In Akquise ansehen
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    );
  }
  return (
    <button type="button" onClick={t.mutate} disabled={t.isPending} className={cn(btnBrand, className)}>
      {!t.isPending && <Plus className="size-4" aria-hidden="true" />}
      {t.isPending ? "Wird übernommen …" : "In Akquise übernehmen"}
    </button>
  );
}

function Step({ done, children }: { done?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 py-2">
      <span
        className={cn(
          "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full",
          done ? "bg-success text-white" : "ring-border ring-1 ring-inset",
        )}
        aria-hidden="true"
      >
        {done && <Check className="size-2.5" strokeWidth={3} />}
      </span>
      <span className={cn("text-[0.8125rem] leading-snug", done && "text-muted-foreground line-through")}>
        <span className="sr-only">{done ? "Erledigt: " : "Offen: "}</span>
        {children}
      </span>
    </li>
  );
}

export function NextStepsPanel({ match, hasLetter }: { match: Match; hasLetter: boolean }) {
  const t = useTakeOver(match);
  return (
    <section aria-labelledby="next-steps">
      <h2 id="next-steps" className="text-foreground text-sm font-semibold">
        Nächste Schritte
      </h2>
      <ol className="mt-2">
        <Step>
          Vergabeunterlagen sichten{" "}
          {match.tender.sourceUrl ? (
            <a
              href={match.tender.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand inline-flex items-center hover:underline"
            >
              auf TED
              <ArrowUpRight className="size-3" aria-hidden="true" />
            </a>
          ) : (
            <span className="text-muted-foreground">(Quelle nicht verfügbar)</span>
          )}
        </Step>
        <Step done={!!t.opportunityId}>In die Akquise übernehmen</Step>
        <Step done={hasLetter}>
          <a href="#anschreiben" className="hover:text-brand underline decoration-border underline-offset-4">
            Anschreiben-Entwurf
          </a>{" "}
          erstellen und anpassen
        </Step>
      </ol>
    </section>
  );
}
